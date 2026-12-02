// Composition root. Boots the 2D (Vue) client only; the IWSDK AR client is a
// separate chunk loaded on demand when the user prepares spatial mode.

import {
  ArSessionController,
  isImmersiveArSupported,
} from './app/ar-session.js';
import { mountWebClient } from './clients/web/mount.js';
import { openLocalStore } from './shared/storage/local-store.js';

const ar = new ArSessionController({
  isSupported: isImmersiveArSupported,
  load: async (container, callbacks) => {
    const { mountArClient } = await import('./clients/ar/mount.js');
    return mountArClient(container, callbacks);
  },
});

const params = new URLSearchParams(window.location.search);

mountWebClient(document.getElementById('app') as HTMLElement, {
  ar,
  openStore: () => openLocalStore(),
  chimeUrl: `${import.meta.env.BASE_URL}audio/chime.mp3`,
  // Explicit opt-in for development/automation (managed emulator, MCP tools):
  // prepares the AR world without requesting a session.
  autoPreloadAr: params.get('ar') === 'preload',
});
