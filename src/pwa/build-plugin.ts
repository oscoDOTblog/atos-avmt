// Vite build plugin: emits `sw.js` with the 2D app-shell precache list
// (docs/ARCHITECTURE.md §4.2). The list is the entry chunk, its static
// imports, their CSS/assets and the public files the 2D shell uses. Anything
// reachable only through dynamic imports (the AR client) is left out, so 2D
// devices never download the XR engine through the service worker either.

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { OutputBundle, OutputChunk } from 'rollup';
import type { Plugin } from 'vite';

/** Public (non-hashed) files required by the 2D shell. */
export const SHELL_PUBLIC_FILES = [
  'index.html',
  'gallery-offline.html',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png',
  'fonts/avmt-sc-subset.otf',
  'audio/chime.mp3',
];

interface ChunkMeta {
  importedCss?: Set<string>;
  importedAssets?: Set<string>;
}

export function shellFiles(bundle: OutputBundle): string[] {
  const chunks = Object.values(bundle).filter((item): item is OutputChunk => item.type === 'chunk');
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const files = new Set<string>();
  const visit = (chunk: OutputChunk) => {
    if (files.has(chunk.fileName)) return;
    files.add(chunk.fileName);
    const meta = (chunk as OutputChunk & { viteMetadata?: ChunkMeta }).viteMetadata;
    meta?.importedCss?.forEach((file) => files.add(file));
    meta?.importedAssets?.forEach((file) => files.add(file));
    for (const dep of chunk.imports) {
      const next = byName.get(dep);
      if (next) visit(next);
    }
  };
  chunks.filter((chunk) => chunk.isEntry).forEach(visit);
  return [...files].sort();
}

export function appShellServiceWorker(templatePath: string): Plugin {
  return {
    name: 'avmt-app-shell-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      const precache = [...SHELL_PUBLIC_FILES, ...shellFiles(bundle)];
      const template = readFileSync(templatePath, 'utf8');
      const version = createHash('sha256')
        .update(template)
        .update(precache.join('\n'))
        .digest('hex')
        .slice(0, 12);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: template
          .replace("'__AVMT_SW_VERSION__'", JSON.stringify(version))
          .replace('__AVMT_SW_PRECACHE__', JSON.stringify(precache, null, 2)),
      });
    },
  };
}
