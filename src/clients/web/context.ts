// Services and reactive state shared by the 2D screens via provide/inject.

import { inject, type InjectionKey, type Ref, type ShallowRef } from 'vue';
import type { ArSessionController, ArSessionState } from '../../app/ar-session.js';
import type { LocalData, LocalDataState } from '../../app/local-data.js';
import type { AudioService, AudioState } from '../../shared/audio.js';
import type { PromptAudio } from '../../shared/prompt-audio.js';
import type { Capabilities } from './input/capabilities.js';
import type { Router } from './router.js';

export interface WebContext {
  ar: ArSessionController;
  arState: ShallowRef<Readonly<ArSessionState>>;
  data: LocalData;
  dataState: ShallowRef<Readonly<LocalDataState>>;
  audio: AudioService;
  audioState: Ref<AudioState>;
  prompts: PromptAudio;
  router: Router;
  capabilities: Capabilities;
  assetUrl: (path: string) => string;
  debug: boolean;
}

export const WEB_CONTEXT: InjectionKey<WebContext> = Symbol('avmt-web');

export function useWeb(): WebContext {
  const context = inject(WEB_CONTEXT);
  if (!context) throw new Error('AVMT web context missing');
  return context;
}

/** Provided by App: loads the AR client into the scene host (first AR click). */
export const PREPARE_AR: InjectionKey<() => void> = Symbol('avmt-prepare-ar');
