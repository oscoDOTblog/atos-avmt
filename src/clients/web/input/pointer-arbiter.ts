// Chooses the single active drawing pointer (docs/ARCHITECTURE.md §3.1):
// one active pointer at a time, pen preferred once seen, pen hover is not ink.
// No universal palm rejection is promised; this only ignores extra contacts.
// `penOnly` (2D setting) additionally ignores every touch contact.

export type PointerKind = 'mouse' | 'touch' | 'pen';

export interface PointerSample {
  pointerId: number;
  pointerType: string;
  /** PointerEvent.buttons; 0 means hovering (no contact). */
  buttons: number;
}

export function pointerKind(pointerType: string): PointerKind {
  return pointerType === 'pen' || pointerType === 'touch'
    ? pointerType
    : 'mouse';
}

export class PointerArbiter {
  private activeId: number | null = null;
  private penSeen = false;
  penOnly = false;

  get activePointerId(): number | null {
    return this.activeId;
  }

  /** Returns true when this pointerdown should start a stroke. */
  claim(sample: PointerSample): boolean {
    const kind = pointerKind(sample.pointerType);
    if (kind === 'pen') this.penSeen = true;
    if (this.activeId !== null) return false;
    if (sample.buttons === 0) return false;
    if ((this.penSeen || this.penOnly) && kind === 'touch') return false;
    this.activeId = sample.pointerId;
    return true;
  }

  owns(pointerId: number): boolean {
    return this.activeId === pointerId;
  }

  release(pointerId: number): boolean {
    if (this.activeId !== pointerId) return false;
    this.activeId = null;
    return true;
  }

  reset(): void {
    this.activeId = null;
  }
}
