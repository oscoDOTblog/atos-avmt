import { describe, expect, it } from 'vitest';
import { createRng, hashSeed, shuffle } from '../../src/core/random';

describe('seeded random source', () => {
  it('hashes the same parts to the same seed and different parts apart', () => {
    expect(hashSeed('profile', '2026-12-02', '2d')).toBe(hashSeed('profile', '2026-12-02', '2d'));
    expect(hashSeed('a', 'bc')).not.toBe(hashSeed('ab', 'c'));
  });

  it('repeats the same sequence for the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const seqA = Array.from({ length: 5 }, a);
    expect(Array.from({ length: 5 }, b)).toEqual(seqA);
    expect(seqA.every((n) => n >= 0 && n < 1)).toBe(true);
    expect(Array.from({ length: 5 }, createRng(43))).not.toEqual(seqA);
  });

  it('shuffles into a new permutation without touching the input', () => {
    const input = [1, 2, 3, 4, 5, 6];
    const out = shuffle(input, createRng(7));
    expect(input).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...out].sort()).toEqual(input);
    expect(shuffle(input, createRng(7))).toEqual(out);
  });
});
