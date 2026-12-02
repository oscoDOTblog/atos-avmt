import { describe, expect, it } from 'vitest';
import { PointerArbiter } from '../../src/clients/web/input/pointer-arbiter';

const down = (pointerId: number, pointerType: string, buttons = 1) => ({
  pointerId,
  pointerType,
  buttons,
});

describe('PointerArbiter', () => {
  it('allows only one active drawing pointer', () => {
    const a = new PointerArbiter();
    expect(a.claim(down(1, 'touch'))).toBe(true);
    expect(a.claim(down(2, 'touch'))).toBe(false);
    expect(a.release(2)).toBe(false);
    expect(a.release(1)).toBe(true);
    expect(a.claim(down(2, 'touch'))).toBe(true);
  });

  it('ignores pen hover (no buttons pressed)', () => {
    const a = new PointerArbiter();
    expect(a.claim(down(1, 'pen', 0))).toBe(false);
    expect(a.activePointerId).toBeNull();
  });

  it('prefers pen once seen and ignores touch contacts', () => {
    const a = new PointerArbiter();
    a.claim(down(1, 'pen', 0));
    expect(a.claim(down(2, 'touch'))).toBe(false);
    expect(a.claim(down(3, 'pen'))).toBe(true);
  });

  it('accepts mouse', () => {
    expect(new PointerArbiter().claim(down(1, 'mouse'))).toBe(true);
  });
});
