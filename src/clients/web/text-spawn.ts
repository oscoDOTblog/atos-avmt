// `v-spawn`: text decodes out of random letters while it slides into place,
// as the menu of the atos.to site does (ADR 0026). The value is the element's
// place in a staggered group; without one the text just appears.
//
// The element keeps its real text throughout. theme.css hides it and draws the
// decoding line from `data-spawn` on top, so layout, Vue's text updates and
// screen readers never see the random letters. Put it on elements that hold
// only text.
import type { Directive } from 'vue';
import { hashSeed } from '../../core/random.js';
import type { ReducedMotion } from '../../shared/storage/settings.js';
import { prefersReducedMotion } from '../../shared/ui/reduced-motion.js';

/** Latin letters and digits, never Chinese: a learner must not be shown a wrong character. */
const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
export const SPAWN_MS = 460;
const STAGGER_MS = 80;
const GLYPH_MS = 42;

/** The line `elapsed` ms into its spawn: letters settle from the left, evenly spaced. */
export function decodeLine(text: string, elapsed: number): string {
  const letters = [...text];
  const settled = Math.floor((Math.max(0, elapsed) / SPAWN_MS) * (letters.length + 1));
  const tick = Math.floor(elapsed / GLYPH_MS);
  return letters.map((letter, i) => (i < settled || letter === ' ' ? letter : GLYPHS[hashSeed(i, tick) % GLYPHS.length])).join('');
}

const running = new WeakMap<HTMLElement, number>();
const shown = new WeakMap<HTMLElement, string>();

function stop(el: HTMLElement): void {
  cancelAnimationFrame(running.get(el) ?? 0);
  running.delete(el);
  delete el.dataset.spawn;
}

function spawn(el: HTMLElement, order: number | undefined): void {
  const text = el.textContent?.trim() ?? '';
  if (shown.get(el) === text) return;
  shown.set(el, text);
  stop(el);
  // App.vue writes the learner's setting to <html data-motion>; absent means "system".
  const setting = (document.documentElement.dataset.motion ?? 'system') as ReducedMotion;
  if (order === undefined || !text || prefersReducedMotion(setting)) return;

  const delay = order * STAGGER_MS;
  const start = performance.now() + delay;
  el.style.setProperty('--spawn-delay', `${delay}ms`);
  const frame = (now: number): void => {
    const elapsed = now - start;
    if (elapsed >= SPAWN_MS) return stop(el);
    el.dataset.spawn = decodeLine(text, elapsed);
    running.set(el, requestAnimationFrame(frame));
  };
  frame(performance.now());
}

export const vSpawn: Directive<HTMLElement, number | undefined> = {
  mounted: (el, { value }) => spawn(el, value),
  updated: (el, { value }) => spawn(el, value),
  beforeUnmount: stop,
};
