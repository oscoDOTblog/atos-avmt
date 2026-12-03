import { createApp, ref, shallowRef } from 'vue';
import type { ArSessionController } from '../../app/ar-session.js';
import type { LocalData } from '../../app/local-data.js';
import type { AppUpdate } from '../../pwa/register.js';
import type { AudioService } from '../../shared/audio.js';
import type { PromptAudio } from '../../shared/prompt-audio.js';
import App from './App.vue';
import { WEB_CONTEXT, type WebContext } from './context.js';
import { detectCapabilities } from './input/capabilities.js';
import { createRouter } from './router.js';
import './theme.css';

export interface WebClientDeps {
  ar: ArSessionController;
  data: LocalData;
  audio: AudioService;
  prompts: PromptAudio;
  updates: AppUpdate;
  assetUrl: (path: string) => string;
  debug: boolean;
  autoPreloadAr: boolean;
}

export function mountWebClient(element: HTMLElement, deps: WebClientDeps) {
  const context: WebContext = {
    ar: deps.ar,
    arState: shallowRef(deps.ar.snapshot),
    data: deps.data,
    dataState: shallowRef(deps.data.snapshot),
    audio: deps.audio,
    audioState: ref(deps.audio.state),
    prompts: deps.prompts,
    router: createRouter(),
    capabilities: detectCapabilities(),
    assetUrl: deps.assetUrl,
    debug: deps.debug,
  };
  const unsubscribe = [
    deps.ar.subscribe((state) => (context.arState.value = state)),
    deps.data.subscribe((state) => (context.dataState.value = state)),
    deps.audio.subscribe((state) => (context.audioState.value = state)),
  ];
  const app = createApp(App, { updates: deps.updates, autoPreloadAr: deps.autoPreloadAr });
  app.provide(WEB_CONTEXT, context);
  app.mount(element);
  return () => {
    app.unmount();
    unsubscribe.forEach((stop) => stop());
    context.router.dispose();
  };
}
