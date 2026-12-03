// 2D input capabilities used to pick the right interaction demo
// (docs/V1_IMPLEMENTATION.md §2.1 step 2). Pen support is only known once a
// pen event arrives, so `penSeen` updates at runtime.

import { reactive } from 'vue';

export interface Capabilities {
  touch: boolean;
  finePointer: boolean;
  penSeen: boolean;
}

export function detectCapabilities(win: Window = window): Capabilities {
  const caps = reactive<Capabilities>({
    touch: win.navigator.maxTouchPoints > 0,
    finePointer: win.matchMedia?.('(any-pointer: fine)').matches ?? true,
    penSeen: false,
  });
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType === 'pen') {
      caps.penSeen = true;
      win.removeEventListener('pointerdown', onPointer, true);
    }
  };
  win.addEventListener('pointerdown', onPointer, true);
  return caps;
}
