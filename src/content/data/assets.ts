// Asset records for the Foundations catalog. Speech is generated with
// Amazon Polly (cmn-CN, Zhiyu) by `npm run content:audio` on the owner's
// machine; a clip is present once `audio-manifest.json` records it for the
// asset's current text, and stays draft until the owner reviews it. Object
// models will come from Poly Pizza (CC0 or CC-BY, author and source recorded
// on download); demonstrations are original. See ADR 0006 and ADR 0008.
import type { AssetRecord, AudioClipRecord, ImportedImageRecord } from '../schema.js';
import AUDIO_MANIFEST from './audio-manifest.json';
import IMAGE_MANIFEST from './image-manifest.json';
import { VOCABULARY } from './vocabulary.js';

const CLIPS = AUDIO_MANIFEST as Readonly<Record<string, AudioClipRecord>>;
const IMAGES = IMAGE_MANIFEST as Readonly<Record<string, ImportedImageRecord>>;
const MANNY_REPO = 'https://github.com/oscodotblog/dtp-manny/blob';

const DRAFT = { status: 'draft' } as const;
const key = (id: string) => id.slice(id.indexOf('.') + 1);

const speech = VOCABULARY.map<AssetRecord>((v) => {
  const path = `assets/audio/zh/${key(v.audioId)}.mp3`;
  const clip = CLIPS[v.audioId];
  const text = v.spokenText ?? v.hanzi;
  const present = clip?.text === text && clip.file === path;
  return {
    id: v.audioId,
    kind: 'audio',
    path,
    status: present ? 'present' : 'planned',
    licenseId: 'AWS-Polly-output',
    source: { provider: 'amazon-polly', ...(present ? { title: `${clip.voice} ${clip.engine}` } : {}) },
    text,
    review: present && clip.origin ? { ...DRAFT, notes: `Reused from ${clip.origin}` } : DRAFT,
  };
});

// Pictures from the owner's dtp-manny flashcards (`npm run content:images`).
const images = VOCABULARY.filter((v) => v.imageId).map<AssetRecord>((v) => {
  const id = v.imageId as string;
  const path = `assets/images/${key(id)}.webp`;
  const image = IMAGES[id];
  const present = image?.file === path;
  const commit = present ? image.origin.slice(image.origin.indexOf('@') + 1, image.origin.indexOf(':')) : '';
  return {
    id,
    kind: 'image',
    path,
    status: present ? 'present' : 'planned',
    licenseId: 'Owner-generated',
    source: { provider: 'dtp-manny', ...(present ? { url: `${MANNY_REPO}/${commit}/${image.sourcePath}`, title: image.origin } : {}) },
    review: DRAFT,
  };
});

const models = VOCABULARY.filter((v) => v.modelId).map<AssetRecord>((v) => ({
  id: v.modelId as string,
  kind: 'model',
  path: `assets/models/${key(v.modelId as string)}.glb`,
  status: 'planned',
  source: { provider: 'poly-pizza' },
  review: DRAFT,
}));

const demonstrations = VOCABULARY.filter((v) => v.demonstrationId).map<AssetRecord>((v) => ({
  id: v.demonstrationId as string,
  kind: 'demonstration',
  path: `assets/demos/${key(v.demonstrationId as string)}.json`,
  status: 'planned',
  licenseId: 'AVMT-original',
  source: { provider: 'avmt' },
  review: DRAFT,
}));

export const ASSETS: readonly AssetRecord[] = [...speech, ...images, ...models, ...demonstrations];
