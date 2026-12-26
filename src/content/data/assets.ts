// Asset records for the Foundations catalog. Speech is generated with
// Amazon Polly (cmn-CN, Zhiyu) by `npm run content:audio` on the owner's
// machine; a clip is present once `audio-manifest.json` records it for the
// asset's current text, and stays draft until the owner reviews it. Object
// models and cards are built together offline (ADR 0015).
import { MOTIONS, motionPath } from './motion.js';
import CARDS from './card-manifest.json';
import OBJECTS from './object-manifest.json';
import type { AssetRecord, AudioClipRecord, ImportedImageRecord, StrokeDataRecord } from '../schema.js';
import AUDIO_MANIFEST from './audio-manifest.json';
import { CHARACTERS } from './characters.js';
import IMAGE_MANIFEST from './image-manifest.json';
import STROKE_MANIFEST from './stroke-manifest.json';
import { ORDERS } from './orders.js';
import { PHRASES, REPLY_PICTURES } from './phrases.js';
import { VOCABULARY } from './vocabulary.js';

const CLIPS = AUDIO_MANIFEST as Readonly<Record<string, AudioClipRecord>>;
const IMAGES = IMAGE_MANIFEST as Readonly<Record<string, ImportedImageRecord>>;
const STROKES = STROKE_MANIFEST as Readonly<Record<string, StrokeDataRecord>>;
const MANNY_REPO = 'https://github.com/oscodotblog/dtp-manny/blob';

const DRAFT = { status: 'draft' } as const;
const key = (id: string) => id.slice(id.indexOf('.') + 1);

const spoken = [...VOCABULARY.map((v) => ({ audioId: v.audioId, text: v.spokenText ?? v.hanzi })), ...[...ORDERS, ...PHRASES].map((o) => ({ audioId: o.audioId, text: o.hanzi }))];
const speech = spoken.map<AssetRecord>(({ audioId, text }) => {
  const path = `assets/audio/zh/${key(audioId)}.mp3`;
  const clip = CLIPS[audioId];
  const present = clip?.text === text && clip.file === path;
  return {
    id: audioId,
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

const words = VOCABULARY.flatMap((v) => (v.modelId && v.cardId ? [{ modelId: v.modelId, cardId: v.cardId }] : []));
// A phrase and a reply may share a scene, so each is listed once.
const scenes = [...new Set([...PHRASES.map((p) => key(p.modelId)), ...Object.values(REPLY_PICTURES).flatMap(({ yes, no }) => [yes, no])])];
const objects = [...words, ...scenes.map((slug) => ({ modelId: `model.${slug}`, cardId: `image.card.${slug}` }))].flatMap<AssetRecord>((v) => {
  const slug = key(v.modelId);
  const common = {
    status: Object.hasOwn(OBJECTS, slug) ? 'present' : 'planned',
    licenseId: 'AVMT-original',
    source: { provider: 'avmt', title: 'AVMT Foundations · Astra-assisted Blender recipes' },
    review: DRAFT,
  } as const;
  return [
    { ...common, id: v.modelId, kind: 'model', path: `assets/models/${slug}.glb` },
    { ...common, id: v.cardId, kind: 'image', path: `assets/cards/${slug}.png` },
  ];
});

// Cards without a model: colours, and scenes that must not be turned (ADR 0024).
const cards = VOCABULARY.filter((v) => v.cardId && !v.modelId).map<AssetRecord>((v) => {
  const slug = key(v.cardId as string).replace(/^card\./, '');
  return {
    id: v.cardId as string,
    kind: 'image',
    path: `assets/cards/${slug}.png`,
    status: Object.hasOwn(CARDS, slug) ? 'present' : 'planned',
    licenseId: 'AVMT-original',
    source: { provider: 'avmt', title: 'AVMT Foundations' },
    review: DRAFT,
  };
});

// Authored by hand in `public/assets/demos/` (ADR 0017); draft until reviewed.
const AUTHORED_DEMONSTRATIONS = new Set(['demo.hello']);

const demonstrations = VOCABULARY.filter((v) => v.demonstrationId).map<AssetRecord>((v) => ({
  id: v.demonstrationId as string,
  kind: 'demonstration',
  path: `assets/demos/${key(v.demonstrationId as string)}.json`,
  status: AUTHORED_DEMONSTRATIONS.has(v.demonstrationId as string) ? 'present' : 'planned',
  licenseId: 'AVMT-original',
  source: { provider: 'avmt', title: 'AVMT Foundations · hand-authored vector scene' },
  review: DRAFT,
}));

// Stroke medians and outlines from the pinned hanzi-writer-data package
// (`npm run content:strokes`, ADR 0011); draft until the owner reviews them.
const strokes = CHARACTERS.filter((c) => c.strokeAssetId).map<AssetRecord>((c) => {
  const id = c.strokeAssetId as string;
  const path = `assets/strokes/${key(id)}.json`;
  const data = STROKES[id];
  const present = data?.file === path && data.character === c.hanzi;
  return {
    id,
    kind: 'strokes',
    path,
    status: present ? 'present' : 'planned',
    licenseId: 'Arphic-PL',
    source: {
      provider: 'hanzi-writer-data',
      ...(present
        ? {
            url: `https://www.npmjs.com/package/${data.origin.replace('@', '/v/')}`,
            author: 'Arphic Technology (AR PL fonts); Make Me a Hanzi; hanzi-writer-data by David Chanin',
            title: data.origin,
          }
        : {}),
    },
    ...(present ? { strokeCount: data.strokeCount } : {}),
    review: DRAFT,
  };
});

const motions = Object.values(MOTIONS).map<AssetRecord>(({ key }) => ({
  id: `model.motion-${key}`, kind: 'model', path: motionPath(key), status: 'present',
  licenseId: 'AVMT-original', source: { provider: 'avmt', title: 'AVMT action studies' }, review: DRAFT,
}));

const marketPictures = ['stall', 'vendor', 'basket'].map<AssetRecord>((key) => ({
  id: `image.market-${key}`, kind: 'image', path: `assets/market/${key}.png`, status: 'present',
  licenseId: 'AVMT-original', source: { provider: 'avmt', title: 'Mandarin Market' }, review: DRAFT,
}));

export const ASSETS: readonly AssetRecord[] = [...marketPictures, ...motions, ...speech, ...images, ...objects, ...cards, ...demonstrations, ...strokes];
