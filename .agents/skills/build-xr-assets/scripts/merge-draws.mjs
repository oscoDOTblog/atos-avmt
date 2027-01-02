#!/usr/bin/env node
// Merge a GLB's plain-colored materials into one small palette texture, then join the meshes that share a material.
// Fewer draw calls, same look. Keeps SOCKET_ and other empty nodes, and any part that has its own parent node.
//
// Usage: node merge-draws.mjs in.glb out.glb
// Needs @gltf-transform/core, @gltf-transform/extensions and @gltf-transform/functions in the folder you run it from.

import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [ input, output ] = process.argv.slice( 2 );
const stop = ( message ) => { console.error( `merge-draws: ${ message }` ); process.exit( 2 ); };
if ( ! input || ! output ) stop( 'usage: node merge-draws.mjs in.glb out.glb' );
if ( ! existsSync( input ) ) stop( `${ input } doesn't exist` );
if ( resolve( input ) === resolve( output ) ) stop( 'write to a new file, so the original stays editable' );

const require = createRequire( resolve( 'package.json' ) );
const load = async ( name ) => {
	try {
		return await import( pathToFileURL( require.resolve( `@gltf-transform/${ name }` ) ) );
	} catch {
		stop( `can't find @gltf-transform/${ name }. Run: npm i -D @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions` );
	}
};
const { NodeIO, Logger } = await load( 'core' );
const { ALL_EXTENSIONS } = await load( 'extensions' );
const { palette, join, dedup, prune } = await load( 'functions' );

const document = await new NodeIO().registerExtensions( ALL_EXTENSIONS ).read( input );
document.setLogger( new Logger( Logger.Verbosity.WARN ) );
const root = document.getRoot();
const placed = () => root.listNodes().filter( ( node ) => node.getMesh() );
const draws = () => placed().reduce( ( sum, node ) => sum + node.getMesh().listPrimitives().length, 0 );
const empties = () => root.listNodes().filter( ( node ) => ! node.getMesh() && node.getName() ).map( ( node ) => node.getName() );
const before = { draws: draws(), materials: root.listMaterials().length, empties: empties() };

// Texture coordinates on a part without textures do nothing, and would keep it from joining the others.
const plain = ( m ) => ! m.listExtensions().length && ! m.getBaseColorTexture() && ! m.getMetallicRoughnessTexture()
	&& ! m.getNormalTexture() && ! m.getOcclusionTexture() && ! m.getEmissiveTexture();
const stripPlain = () => {
	for ( const mesh of root.listMeshes() ) for ( const part of mesh.listPrimitives() ) {
		if ( ! part.getMaterial() || ! plain( part.getMaterial() ) ) continue;
		for ( const name of part.listSemantics() ) if ( /^(TEXCOORD|TANGENT)/.test( name ) ) part.setAttribute( name, null );
	}
};

const had = new Set( placed() );
await document.transform(
	dedup(),
	stripPlain,
	palette( { min: 2, cleanup: false } ),
	join( { cleanup: false } ), // joins siblings only, so a part with its own parent stays separate
	prune( { keepLeaves: true, keepAttributes: true } )
);

for ( const node of had ) if ( ! node.getMesh() && ! node.listChildren().length ) node.dispose(); // joined into another mesh

const lost = before.empties.filter( ( name ) => ! empties().includes( name ) );
if ( lost.length ) stop( `would lose ${ lost.join( ', ' ) }, so nothing was written` );
await new NodeIO().registerExtensions( ALL_EXTENSIONS ).write( output, document );
console.log( `${ output }: ${ before.draws } to ${ draws() } draw calls, ${ before.materials } to ${ root.listMaterials().length } materials` );
