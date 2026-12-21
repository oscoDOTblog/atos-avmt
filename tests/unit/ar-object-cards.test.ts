import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadCardImage, pictureArt } from '../../src/clients/ar/activities/card-art';
import { CONTENT } from '../../src/content/catalog';
import { createRegistry } from '../../src/content/registry';

const registry = createRegistry(CONTENT);
const resolve = (path: string) => '/test' + path;

describe('AR vocabulary objects', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('pairs each rendered picture with its model and respects explicit quantity prompts', () => {
    const tea = registry.exercise('vocab.tea');
    expect(pictureArt(tea, resolve)).toEqual({ kind: 'image', url: '/test/assets/cards/tea.png', modelKey: 'tea' });
    expect(pictureArt(tea, resolve, 3)).toEqual({ kind: 'dots', count: 3 });
  });

  it('falls back to the imported picture and then the emoji on image errors', async () => {
    vi.stubGlobal('Image', class {
      onerror?: () => void;
      set src(_url: string) { this.onerror?.(); }
    });
    const water = registry.exercise('vocab.water');
    for (const path of ['/assets/cards/water.png', '/assets/images/water.webp']) {
      expect(pictureArt(water, resolve)).toEqual({ kind: 'image', url: resolve(path), modelKey: 'water' });
      await expect(loadCardImage(resolve(path))).rejects.toThrow('card image failed');
    }
    expect(pictureArt(water, resolve)).toEqual({ kind: 'emoji', text: '💧' });
  });
});
