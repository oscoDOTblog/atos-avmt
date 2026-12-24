/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { MOTIONS, motionPath } from './content/data/motion.js';
import objects from './content/data/object-manifest.json';
import { AssetType, defineAssets } from '@iwsdk/core';
import {
  createGallerySet,
  createSideboardSet,
} from './scene-assets/decor.scene-asset.js';
import {
  createGraphiteCube,
  createGraphiteGem,
  createGraphiteKnot,
  createGraphiteRing,
  createPlinth,
  createStage,
  createStudioFloor,
} from './scene-assets/studio.scene-asset.js';

const publicAssetUrl = (filePath: string): string =>
  `${import.meta.env.BASE_URL}${filePath.replace(/^\/+/u, '')}`;
const uikitml = (fileName: string, name: string) => ({
  url: publicAssetUrl(`ui/${fileName}`),
  type: AssetType.UIKitML,
  name,
});

const vocabularyModels = Object.fromEntries(Object.keys(objects).map((key) => [
  `model.${key}`,
  { url: publicAssetUrl(`assets/models/${key}.glb`), type: AssetType.GLTF, priority: 'lazy' as const },
]));

export default defineAssets({
  ...vocabularyModels,
  ...Object.fromEntries(Object.values(MOTIONS).map(({ key }) => [
    `motion.${key}`,
    { url: publicAssetUrl(motionPath(key)), type: AssetType.GLTF, priority: 'lazy' as const },
  ])),
  'studio-floor': createStudioFloor(),
  stage: createStage(),
  plinth: createPlinth(),
  'graphite-cube': createGraphiteCube(),
  'graphite-gem': createGraphiteGem(),
  'graphite-knot': createGraphiteKnot(),
  'graphite-ring': createGraphiteRing(),
  'gallery-set': createGallerySet(),
  'sideboard-set': createSideboardSet(),
  'welcome-panel': uikitml('welcome.uikitml', 'Welcome Panel'),
  'label-grab': uikitml('label-grab.uikitml', 'Grab Label'),
  'label-select': uikitml('label-select.uikitml', 'Select Label'),
  'label-spin': uikitml('label-spin.uikitml', 'Spin Label'),
  'avmt-workstation-panel': uikitml('avmt-workstation.uikitml', 'AVMT Workstation Panel'),
});
