/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { iwsdkDev } from '@iwsdk/vite-plugin-dev';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';
import { artGallery } from './scripts/gallery/plugin.mjs';
import { appShellServiceWorker } from './src/pwa/build-plugin';

export default defineConfig({
  plugins: [vue(), iwsdkDev(), artGallery(), appShellServiceWorker('src/pwa/service-worker.js')],
  // Prefer 8083; if it is taken, Vite tries 8084, 8085, … The IWSDK plugin
  // defaults strictPort to true for a configured port, so opt out explicitly.
  server: { host: '0.0.0.0', port: 8083, strictPort: false, open: false },
  build: {
    outDir: 'dist',
    sourcemap: process.env.NODE_ENV !== 'production',
    target: 'esnext',
    // Used by tests/e2e to prove the AR chunk is not fetched at 2D startup.
    manifest: true,
    rollupOptions: { input: './index.html' },
  },
  esbuild: { target: 'esnext' },
  // @drawcall/uikitml otherwise pulls a second three/@pmndrs/uikit graph
  // (its own three vs the app's super-three alias). Duplicate Component classes break
  // instanceof checks → "Only pmndrs/uikit components can be added as children".
  resolve: {
    dedupe: [
      'three',
      '@pmndrs/uikit',
      '@pmndrs/uikit-horizon',
      '@pmndrs/uikit-lucide',
    ],
  },
  optimizeDeps: {
    exclude: ['@babylonjs/havok'],
    include: [
      'three',
      // The 2D object viewer loads on demand; bundling these up front avoids a reload in dev.
      'three/addons/controls/OrbitControls.js',
      'three/addons/loaders/GLTFLoader.js',
      '@pmndrs/uikit',
      '@pmndrs/uikit-horizon',
      '@pmndrs/uikit-lucide',
      '@drawcall/uikitml',
    ],
    esbuildOptions: { target: 'esnext' },
  },
  publicDir: 'public',
  base: './',
});
