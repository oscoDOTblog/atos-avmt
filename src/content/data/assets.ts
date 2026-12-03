// Asset records for Days 1–3. Everything is `planned`: speech will be
// generated with Amazon Polly (cmn-CN, Zhiyu) from the owner's machine and
// reviewed clip by clip; object models will come from Poly Pizza (CC0 or
// CC-BY, author and source recorded on download); demonstrations are
// original. See docs/adr/0006-m2-content-sources.md.
import type { AssetRecord } from '../schema.js';
import { VOCABULARY } from './vocabulary.js';

const DRAFT = { status: 'draft' } as const;
const key = (id: string) => id.slice(id.indexOf('.') + 1);

const speech = VOCABULARY.map<AssetRecord>((v) => ({
  id: v.audioId,
  kind: 'audio',
  path: `assets/audio/zh/${key(v.audioId)}.mp3`,
  status: 'planned',
  licenseId: 'AWS-Polly-output',
  source: { provider: 'amazon-polly' },
  text: v.hanzi,
  review: DRAFT,
}));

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

export const ASSETS: readonly AssetRecord[] = [...speech, ...models, ...demonstrations];
