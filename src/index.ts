// Composition root. Boots the 2D (Vue) client only; the IWSDK AR client is a
// separate chunk loaded on demand when the user prepares spatial mode. Both
// clients share the local data service and audio service created here.

import type { ArClientContext } from './app/ar-context.js';
import {
  ArSessionController,
  isImmersiveArSupported,
} from './app/ar-session.js';
import { LESSONS } from './app/lesson-runs.js';
import { LocalData } from './app/local-data.js';
import { mountWebClient } from './clients/web/mount.js';
import { NO_UPDATES, registerServiceWorker } from './pwa/register.js';
import { AudioService } from './shared/audio.js';
import { PromptAudio } from './shared/prompt-audio.js';
import { openLocalStore } from './shared/storage/local-store.js';

const params = new URLSearchParams(window.location.search);
const debug = import.meta.env.DEV || params.get('debug') === '1';
const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;

const data = new LocalData({
  openStore: () => openLocalStore(),
  now: () => new Date(),
  uuid: () => crypto.randomUUID(),
  lessonIds: LESSONS.map((lesson) => lesson.id),
});
const audio = new AudioService();
data.subscribe((state) => audio.setVolumes(state.settings.shared));
const prompts = new PromptAudio(audio, () => data.snapshot.settings.shared);

const arContext: ArClientContext = {
  settings: () => data.snapshot.settings,
  updateArSettings: (patch) => data.updateSettings('ar', patch),
  updateDisplaySettings: (patch) => data.updateSettings('shared', patch),
  tutorial: () => data.snapshot.onboarding.ar,
  setTutorial: (record) => void data.setOnboarding('ar', record),
  play: (url, channel) =>
    void audio.play(url, channel).catch((error) => console.error('[AVMT] audio failed', error)),
  say: (prompt) => prompts.say(prompt),
  stopPrompt: () => prompts.stop(),
  profileId: () => data.snapshot.profile?.id ?? 'temporary',
  lessonProgress: (lessonId) => data.lessonProgress(lessonId),
  completeStep: (lesson, stepId, introduced) => void data.completeStep(lesson, stepId, introduced),
  recordIntroduced: (lessonId, introduced) => void data.recordIntroduced(lessonId, introduced),
  beginRun: (stepId, date) => data.beginRun(stepId, date),
  recordRun: (stepId, date, result) => void data.recordRun(stepId, date, result),
  assetUrl,
  debug,
};

const ar = new ArSessionController({
  isSupported: isImmersiveArSupported,
  load: async (container, callbacks) => {
    const { mountArClient } = await import('./clients/ar/mount.js');
    return mountArClient(container, callbacks, arContext);
  },
});

// Once AR is known to be available, fetch its fonts in the background so the
// spatial panel and cards show Chinese text as soon as the session starts.
let fontPreloadStarted = false;
const stopFontPreload = ar.subscribe((state) => {
  if (state.phase !== 'available' || fontPreloadStarted) return;
  fontPreloadStarted = true;
  queueMicrotask(() => stopFontPreload());
  const start = () => void import('./clients/ar/preload.js').then((m) => m.preloadArFonts(assetUrl));
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 3000 });
  else setTimeout(start, 1000);
});

// Interruption handling: hidden page or closing tab stops audio and writes
// pending settings. Activity-level cancellation lives in each client.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    // Some browsers hide the page while an immersive session presents; AR
    // handles its own interruptions through the XR visibility state.
    if (ar.snapshot.phase !== 'active' && ar.snapshot.phase !== 'entering') {
      prompts.stop();
      audio.suspend();
    }
    void data.flush();
  }
});
window.addEventListener('pagehide', () => void data.flush());

const updates = import.meta.env.PROD
  ? registerServiceWorker(assetUrl('sw.js'))
  : NO_UPDATES;

mountWebClient(document.getElementById('app') as HTMLElement, {
  ar,
  data,
  audio,
  prompts,
  updates,
  assetUrl,
  debug,
  // Explicit opt-in for development/automation (managed emulator, MCP tools):
  // prepares the AR world without requesting a session.
  autoPreloadAr: params.get('ar') === 'preload',
});
void data.init();
