import { describe, expect, it } from 'vitest';
import { decodeLine, SPAWN_MS } from '../../src/clients/web/text-spawn.js';

describe('text spawn (ADR 0026)', () => {
  it('settles letters from the left and ends on the text', () => {
    const settled = (elapsed: number) => {
      const line = decodeLine('你好吗', elapsed);
      return [...'你好吗'].filter((c, i) => [...line][i] === c).length;
    };
    expect([0, 0.3, 0.55, 0.8, 1].map((t) => settled(t * SPAWN_MS))).toEqual([0, 1, 2, 3, 3]);
  });

  it('decodes a single character too', () => {
    expect(decodeLine('水', 0)).toMatch(/^[0-9A-Za-z]$/);
    expect(decodeLine('水', SPAWN_MS * 0.6)).toBe('水');
  });

  it('never shows a Chinese character that is not in the text, and keeps spaces', () => {
    for (let t = -200; t <= SPAWN_MS; t += 7) {
      expect(decodeLine('亻 人', t)).toMatch(/^[亻0-9A-Za-z] [人0-9A-Za-z]$/);
    }
  });
});
