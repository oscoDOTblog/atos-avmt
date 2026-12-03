// Starts the AR client's fonts downloading while the learner is still in 2D,
// on devices that can enter AR, so spatial text is ready on entry. Light on
// purpose: no IWSDK import, so it does not pull the AR bundle into 2D.
import { loadCardFont } from './activities/card-art.js';
import { loadArFont } from './ui/spatial-font.js';

export function preloadArFonts(assetUrl: (path: string) => string): void {
  loadArFont().catch((error: unknown) => console.warn('[AVMT] AR font preload failed', error));
  loadCardFont(assetUrl('fonts/avmt-sc-subset.otf')).catch((error: unknown) => console.warn('[AVMT] card font preload failed', error));
}
