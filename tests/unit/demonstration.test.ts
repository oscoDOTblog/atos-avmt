// Demonstration files (ADR 0017): every present one is valid, and its motion
// is sampled the same way for both clients.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadCardDemonstration, pictureArt } from '../../src/clients/ar/activities/card-art';
import { CONTENT } from '../../src/content/catalog';
import { isDemonstration, sampleTrack, type Demonstration } from '../../src/content/demonstration';
import { createRegistry } from '../../src/content/registry';

const read = (path: string): unknown => JSON.parse(readFileSync(join(process.cwd(), 'public', path), 'utf8'));
const hello = () => read('assets/demos/hello.json') as Demonstration;

describe('demonstrations', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('ships a valid file for every present demonstration', () => {
    const present = CONTENT.assets.filter((a) => a.kind === 'demonstration' && a.status === 'present');
    expect(present.map((a) => a.id)).toEqual(['demo.hello']);
    for (const asset of present) expect(isDemonstration(read(asset.path)), asset.id).toBe(true);
  });

  it('rejects malformed files', () => {
    const broken = (change: (d: Record<string, unknown> & { nodes: Record<string, unknown>[] }) => void) => {
      const demo = structuredClone(hello()) as never;
      change(demo);
      return isDemonstration(demo);
    };
    expect(broken(() => {})).toBe(true);
    expect(broken((d) => (d.schemaVersion = 2))).toBe(false);
    expect(broken((d) => (d.nodes = []))).toBe(false);
    expect(broken((d) => (d.nodes[1].x = [[1, 0], [0.5, 1]]))).toBe(false); // out of order
    expect(broken((d) => (d.nodes[1].x = [[0, 0], [99, 1]]))).toBe(false); // after the end
    expect(broken((d) => (d.nodes[1].rotate = [[0, 10]]))).toBe(false); // no pivot
    expect(broken((d) => (d.nodes[0].shapes = [{ d: 'M0 0H1' }]))).toBe(false); // invisible
    expect(broken((d) => (d.nodes[0].shapes = [{ d: 'url(x)', fill: '#000000' }]))).toBe(false);
  });

  it('eases between keyframes and holds the ends', () => {
    const track = [[1, 10], [2, 20]] as const;
    expect([0, 1, 1.5, 2, Infinity].map((t) => sampleTrack(track, t, 0))).toEqual([10, 10, 15, 20, 20]);
    expect(sampleTrack(undefined, 1, 7)).toBe(7);
  });

  it('你好 ends with both people greeting, so the last frame works alone', () => {
    const [, first, second] = hello().nodes;
    for (const person of [first, second]) {
      const arm = person.children?.find((n) => n.rotate);
      expect(sampleTrack(arm?.rotate, 0, 0)).toBeLessThan(-90);
      expect(sampleTrack(arm?.rotate, Infinity, 0)).toBe(0);
      expect(sampleTrack(person.children?.at(-1)?.opacity, Infinity, 1)).toBe(1);
    }
  });

  it('is the AR referent for 你好 and falls back to the emoji when it cannot load', async () => {
    const concept = createRegistry(CONTENT).exercise('vocab.hello');
    const resolve = (path: string) => `/test${path}`;
    const url = '/test/assets/demos/hello.json';
    expect(pictureArt(concept, resolve)).toEqual({ kind: 'demonstration', url });
    vi.stubGlobal('fetch', async () => new Response('missing', { status: 404 }));
    await expect(loadCardDemonstration(url)).rejects.toThrow('HTTP 404');
    expect(pictureArt(concept, resolve)).toEqual({ kind: 'emoji', text: '👋' });
  });
});
