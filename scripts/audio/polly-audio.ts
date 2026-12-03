// Speech clip generation for `npm run content:audio` (docs/CONTENT_GUIDE.md
// §4.1, ADR 0006, ADR 0008). Ported from the owner's dtp-manny `tools/tts`
// pipeline. Synthesis and file access are injected, so the planning and
// bookkeeping rules are tested without AWS. Runs on a developer machine only:
// the client never calls Polly and never holds credentials.
import { createHash } from 'node:crypto';
import type { AudioClipRecord } from '../../src/content/schema.js';

export interface VoiceSettings {
  voice: string;
  engine: string;
  language: string;
  format: 'mp3';
  sampleRate: string;
}

export const DEFAULT_VOICE: VoiceSettings = { voice: 'Zhiyu', engine: 'neural', language: 'cmn-CN', format: 'mp3', sampleRate: '24000' };

export type AudioManifest = Record<string, AudioClipRecord>;

/** One audio asset of the catalog: its ID, the Mandarin text and its path under `public/`. */
export interface AudioJob {
  id: string;
  text: string;
  path: string;
}

export interface Synthesizer {
  synthesize(text: string, settings: VoiceSettings): Promise<Uint8Array>;
}

export interface ClipFiles {
  read(publicPath: string): Uint8Array | undefined;
  /** Writes atomically (temporary file, then rename). */
  write(publicPath: string, data: Uint8Array): void;
}

/** A dtp-manny style manifest: entries keyed by card ID, files relative to `read`. */
export interface ReuseSource {
  label: string;
  entries: Readonly<Record<string, { hanzi: string; file: string; voice: string; engine: string; language: string; format: string }>>;
  read(file: string): Uint8Array | undefined;
}

export type Action = 'skip' | 'skip-unrecorded' | 'generate' | 'regenerate-stale' | 'regenerate-broken' | 'force';

export interface Outcome {
  job: AudioJob;
  action: Action;
  result: 'skipped' | 'generated' | 'reused' | 'planned' | 'failed';
  detail?: string;
}

const sha256 = (data: Uint8Array | string) => createHash('sha256').update(data).digest('hex');

/** Hash of every synthesis input; a different hash means the clip is stale. */
export function requestHash(text: string, s: VoiceSettings): string {
  return sha256(JSON.stringify({ text, textType: 'text', voice: s.voice, engine: s.engine, language: s.language, format: s.format, sampleRate: s.sampleRate }));
}

const MPEG_RATES: Record<number, readonly number[]> = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

/** Sample rate of the first MPEG audio frame, or null when the data is not an MP3. */
export function mp3SampleRate(data: Uint8Array): number | null {
  let offset = 0;
  if (data.length >= 10 && data[0] === 0x49 && data[1] === 0x44 && data[2] === 0x33) {
    // ID3v2 header: 10 bytes plus a synchsafe size.
    offset = 10 + ((data[6] & 0x7f) << 21) + ((data[7] & 0x7f) << 14) + ((data[8] & 0x7f) << 7) + (data[9] & 0x7f);
  }
  if (offset + 4 > data.length || data[offset] !== 0xff || (data[offset + 1] & 0xe0) !== 0xe0) return null;
  const version = (data[offset + 1] >> 3) & 0x3;
  const layer = (data[offset + 1] >> 1) & 0x3;
  const rateIndex = (data[offset + 2] >> 2) & 0x3;
  if (layer !== 1 || rateIndex === 3 || !MPEG_RATES[version]) return null;
  return MPEG_RATES[version][rateIndex];
}

export function decide(job: AudioJob, manifest: AudioManifest, settings: VoiceSettings, files: ClipFiles, force: boolean): Action {
  if (force) return 'force';
  const entry = manifest[job.id];
  const data = files.read(job.path);
  if (!entry) return data ? 'skip-unrecorded' : 'generate';
  if (!data || entry.file !== job.path || sha256(data) !== entry.sha256) return 'regenerate-broken';
  if (entry.text !== job.text || entry.requestHash !== requestHash(job.text, settings)) return 'regenerate-stale';
  return 'skip';
}

function record(job: AudioJob, data: Uint8Array, settings: VoiceSettings, origin?: string): AudioClipRecord {
  return {
    text: job.text,
    file: job.path,
    provider: 'amazon-polly',
    voice: settings.voice,
    engine: settings.engine,
    language: settings.language,
    format: settings.format,
    sampleRate: settings.sampleRate,
    requestHash: requestHash(job.text, settings),
    sha256: sha256(data),
    bytes: data.length,
    ...(origin ? { origin } : {}),
  };
}

/** A clip from another manifest with the same text and voice settings, checked to be an MP3 at the same rate. */
function findReusable(job: AudioJob, settings: VoiceSettings, source: ReuseSource): { data: Uint8Array; origin: string } | undefined {
  for (const [key, e] of Object.entries(source.entries)) {
    if (e.hanzi !== job.text || e.voice !== settings.voice || e.engine !== settings.engine) continue;
    if (e.language !== settings.language || e.format !== settings.format) continue;
    const data = source.read(e.file);
    if (data && mp3SampleRate(data) === Number(settings.sampleRate)) return { data, origin: `${source.label}:${key}` };
  }
  return undefined;
}

export interface RunOptions {
  manifest: AudioManifest;
  settings: VoiceSettings;
  files: ClipFiles;
  /** Created on first use, so a dry run or a reuse-only run never needs AWS. */
  synthesizer: () => Synthesizer;
  reuse?: ReuseSource;
  force?: boolean;
  dryRun?: boolean;
  /** Copy reusable clips only; never synthesize. */
  reuseOnly?: boolean;
  concurrency?: number;
}

/**
 * Plans and produces clips. The manifest is updated in place only for clips
 * whose file was written and verified; existing valid clips are never
 * rewritten without `force`.
 */
export async function runAudio(jobs: readonly AudioJob[], options: RunOptions): Promise<Outcome[]> {
  const { manifest, settings, files } = options;
  const outcomes: Outcome[] = jobs.map((job) => ({ job, action: decide(job, manifest, settings, files, options.force ?? false), result: 'skipped' }));
  const todo = outcomes.filter((o) => o.action !== 'skip' && o.action !== 'skip-unrecorded');
  let synthesizer: Synthesizer | undefined;
  let next = 0;
  const worker = async () => {
    while (next < todo.length) {
      const outcome = todo[next++];
      const { job } = outcome;
      const reused = options.reuse ? findReusable(job, settings, options.reuse) : undefined;
      if (options.dryRun || (options.reuseOnly && !reused)) {
        outcome.result = 'planned';
        outcome.detail = reused ? `reuse ${reused.origin}` : 'needs synthesis';
        continue;
      }
      try {
        let data = reused?.data;
        if (!data) {
          synthesizer ??= options.synthesizer();
          data = await synthesizer.synthesize(job.text, settings);
        }
        const rate = mp3SampleRate(data);
        if (rate !== Number(settings.sampleRate)) throw new Error(`not an MP3 at ${settings.sampleRate} Hz (got ${rate ?? 'no MPEG frame'})`);
        files.write(job.path, data);
        manifest[job.id] = record(job, data, settings, reused?.origin);
        outcome.result = reused ? 'reused' : 'generated';
        if (reused) outcome.detail = reused.origin;
      } catch (error) {
        outcome.result = 'failed';
        outcome.detail = error instanceof Error ? error.message : String(error);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, options.concurrency ?? 3) }, worker));
  return outcomes;
}

/** Manifest JSON with sorted keys, so regeneration produces stable diffs. */
export function serializeManifest(manifest: AudioManifest): string {
  const sorted = Object.fromEntries(Object.keys(manifest).sort().map((k) => [k, manifest[k]]));
  return `${JSON.stringify(sorted, null, 2)}\n`;
}
