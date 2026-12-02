import { createApp, ref } from 'vue';
import type { ArSessionController } from '../../app/ar-session.js';
import { AudioService, type AudioState } from '../../shared/audio.js';
import type { LocalStore } from '../../shared/storage/local-store.js';
import App from './App.vue';
import './theme.css';

export interface WebClientDeps {
  ar: ArSessionController;
  openStore: () => Promise<LocalStore>;
  chimeUrl: string;
  autoPreloadAr: boolean;
}

export function mountWebClient(element: HTMLElement, deps: WebClientDeps) {
  const audioState = ref<AudioState>('idle');
  const audio = new AudioService((state) => (audioState.value = state));
  const app = createApp(App, { ...deps, audio, audioState });
  app.mount(element);
  return app;
}
