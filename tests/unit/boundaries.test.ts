// Import-boundary rules (docs/ARCHITECTURE.md §1.1).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const src = join(__dirname, '../../src');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return ['.ts', '.vue'].includes(extname(name)) ? [path] : [];
  });
}

const IMPORT = /(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|import\s+['"]([^'"]+)['"]/g;

function imports(path: string): { spec: string; typeOnly: boolean }[] {
  const text = readFileSync(path, 'utf8');
  return [...text.matchAll(IMPORT)].map((m) => ({
    spec: m[1] ?? m[2] ?? m[3],
    typeOnly: /^(?:import|export)\s+type\s/.test(m[0]),
  }));
}

function violations(dir: string, forbidden: RegExp, allowTypeOnly = false): string[] {
  return files(join(src, dir)).flatMap((path) =>
    imports(path)
      .filter(({ spec, typeOnly }) => forbidden.test(spec) && !(allowTypeOnly && typeOnly))
      .map(({ spec }) => `${relative(src, path)} -> ${spec}`),
  );
}

describe('import boundaries', () => {
  it('core imports no framework, SDK, client or browser adapter', () => {
    expect(
      violations('core', /^(vue|three|@iwsdk\/|@pmndrs\/|virtual:)|\/(clients|shared|app|content)\//),
    ).toEqual([]);
  });

  it('content imports only core contracts', () => {
    expect(
      violations('content', /^(vue|three|@iwsdk\/|@pmndrs\/|virtual:)|\/(clients|shared|app)\//),
    ).toEqual([]);
  });

  it('core uses no browser globals', () => {
    const globals = /\b(window|document|navigator|indexedDB|localStorage|performance)\./;
    const offenders = [...files(join(src, 'core')), ...files(join(src, 'content'))].filter((p) => globals.test(readFileSync(p, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('the web client never imports the AR client or the XR engine', () => {
    // Three.js alone is allowed in the 3D object viewer (ADR 0021).
    const viewer = 'clients/web/viewer/object-viewer.ts';
    const found = violations('clients/web', /clients\/ar|\.\.\/ar\/|^(three|@iwsdk\/|virtual:iwsdk)/);
    expect(found.filter((line) => !line.startsWith(`${viewer} -> three`))).toEqual([]);
  });

  it('the 3D object viewer is only ever loaded dynamically', () => {
    const importers = files(src).filter((path) => /object-viewer\.js/.test(readFileSync(path, 'utf8')));
    expect(importers.map((path) => relative(src, path))).toEqual(['clients/web/viewer/ObjectStage.vue', 'clients/web/viewer/ObjectView.vue']);
    const lines = importers.flatMap((path) => readFileSync(path, 'utf8').split('\n')).filter((line) => line.includes('object-viewer.js'));
    expect(lines.every((line) => /^import type /.test(line) || /await import\(/.test(line)), lines.join('\n')).toBe(true);
  });

  it('the AR client never imports the web client', () => {
    expect(violations('clients/ar', /clients\/web|\.\.\/web\/|^vue$/)).toEqual([]);
  });

  it('the composition root loads the AR client only dynamically', () => {
    const text = readFileSync(join(src, 'index.ts'), 'utf8');
    expect(text).not.toMatch(/^import[^;]*clients\/ar/m);
    expect(text).toMatch(/import\(\s*'\.\/clients\/ar\/mount\.js'\s*\)/);
    expect(text).not.toMatch(/@iwsdk\/core|virtual:iwsdk-project/);
  });

  it('app and shared import no client at runtime', () => {
    expect(violations('app', /clients\//, true)).toEqual([]);
    expect(violations('shared', /clients\/|^(vue|three|@iwsdk\/)/, true)).toEqual([]);
  });
});
