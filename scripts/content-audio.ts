// Speech clips for the content catalog (ADR 0008), run with vite-node on a
// developer machine only:
//
//   npm run content:audio -- --dry-run            report what would be produced
//   npm run content:audio                         synthesize every missing or stale clip
//   npm run content:audio -- --day 4              only clips used by the Day 4 lesson
//   npm run content:audio -- --id audio.cat,audio.dog [--force]
//   npm run content:audio -- --reuse ../dtp-manny/tools/tts/tts-manifest.json \
//                            --reuse-root ../dtp-manny/app/src/main/assets [--reuse-only]
//                            [--reuse-label dtp-manny@<commit>]
//
// Voice settings: --voice/POLLY_VOICE (Zhiyu), --engine/POLLY_ENGINE (neural),
// --language/POLLY_LANGUAGE (cmn-CN), --region/POLLY_REGION (AWS default;
// neural Zhiyu works in us-east-1 and is rejected in us-east-2).
// AWS credentials come from the standard AWS credential chain (environment,
// ~/.aws, SSO, IAM role), never from this repository. New clips are draft
// until the owner reviews them.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { CONTENT } from '../src/content/catalog.js';
import { stepConcepts } from '../src/app/lesson-runs.js';
import { DEFAULT_VOICE, runAudio, serializeManifest, type AudioJob, type AudioManifest, type ReuseSource, type Synthesizer, type VoiceSettings } from './audio/polly-audio.js';

const MANIFEST = join(process.cwd(), 'src/content/data/audio-manifest.json');
const PUBLIC = join(process.cwd(), 'public');

function parseArgs(argv: string[]) {
  const flags = new Map<string, string | true>();
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) throw new Error(`unexpected argument ${arg}`);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      flags.set(arg.slice(2), next);
      i++;
    } else flags.set(arg.slice(2), true);
  }
  const text = (name: string, env?: string) => {
    const value = flags.get(name);
    if (value === true) throw new Error(`--${name} needs a value`);
    return value ?? (env ? process.env[env] : undefined);
  };
  const known = ['dry-run', 'reuse-only', 'force', 'day', 'id', 'voice', 'engine', 'language', 'region', 'reuse', 'reuse-root', 'reuse-label', 'concurrency'];
  for (const name of flags.keys()) if (!known.includes(name)) throw new Error(`unknown option --${name}`);
  return { flags, text };
}

function selectJobs(day?: string, ids?: string): AudioJob[] {
  let jobs: AudioJob[] = CONTENT.assets
    .filter((a) => a.kind === 'audio' && a.source.provider === 'amazon-polly')
    .map((a) => ({ id: a.id, text: a.text as string, path: a.path }));
  if (day !== undefined) {
    const lesson = CONTENT.lessons.find((l) => String(l.day) === day);
    if (!lesson) throw new Error(`no lesson for day ${day}`);
    const audioIds = new Set([
      ...lesson.steps.flatMap(stepConcepts).map((id) => [...CONTENT.vocabulary, ...CONTENT.phrases].find((v) => v.id === id)?.audioId),
      ...lesson.steps.flatMap((s) => s.orders ?? []).map((id) => CONTENT.orders.find((o) => o.id === id)?.audioId),
    ]);
    jobs = jobs.filter((j) => audioIds.has(j.id));
  }
  if (ids !== undefined) {
    const wanted = ids.split(',').map((s) => s.trim());
    for (const id of wanted) if (!jobs.some((j) => j.id === id)) throw new Error(`unknown or unselected audio asset ${id}`);
    jobs = jobs.filter((j) => wanted.includes(j.id));
  }
  return jobs;
}

const files = {
  read(publicPath: string) {
    const path = join(PUBLIC, publicPath);
    return existsSync(path) ? new Uint8Array(readFileSync(path)) : undefined;
  },
  write(publicPath: string, data: Uint8Array) {
    const path = join(PUBLIC, publicPath);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(`${path}.tmp`, data);
    renameSync(`${path}.tmp`, path);
  },
};

function reuseSource(manifestPath: string, root?: string, label = 'dtp-manny'): ReuseSource {
  const base = resolve(root ?? dirname(manifestPath));
  return {
    label,
    entries: JSON.parse(readFileSync(manifestPath, 'utf8')),
    read(file) {
      const path = resolve(base, file);
      if (!path.startsWith(`${base}/`)) return undefined;
      return existsSync(path) ? new Uint8Array(readFileSync(path)) : undefined;
    },
  };
}

async function pollySynthesizer(region?: string): Promise<Synthesizer> {
  const { PollyClient, SynthesizeSpeechCommand } = await import('@aws-sdk/client-polly');
  // The SDK retries throttling and transient errors with backoff.
  const client = new PollyClient({ maxAttempts: 4, ...(region ? { region } : {}) });
  return {
    async synthesize(text: string, s: VoiceSettings) {
      const response = await client.send(
        new SynthesizeSpeechCommand({
          Text: text,
          TextType: 'text',
          VoiceId: s.voice as never,
          Engine: s.engine as never,
          LanguageCode: s.language as never,
          OutputFormat: s.format,
          SampleRate: s.sampleRate,
        }),
      );
      if (!response.AudioStream) throw new Error('Polly returned no audio');
      return response.AudioStream.transformToByteArray();
    },
  };
}

async function main(): Promise<number> {
  const { flags, text } = parseArgs(process.argv.slice(2).filter((a) => a !== '--'));
  const settings: VoiceSettings = {
    ...DEFAULT_VOICE,
    voice: text('voice', 'POLLY_VOICE') ?? DEFAULT_VOICE.voice,
    engine: text('engine', 'POLLY_ENGINE') ?? DEFAULT_VOICE.engine,
    language: text('language', 'POLLY_LANGUAGE') ?? DEFAULT_VOICE.language,
  };
  const region = text('region', 'POLLY_REGION');
  const reuse = text('reuse');
  const jobs = selectJobs(text('day'), text('id'));
  const manifest: AudioManifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};
  const before = serializeManifest(manifest);
  let synthesizer: Promise<Synthesizer> | undefined;
  const outcomes = await runAudio(jobs, {
    manifest,
    settings,
    files,
    reuse: reuse ? reuseSource(reuse, text('reuse-root'), text('reuse-label')) : undefined,
    force: flags.has('force'),
    dryRun: flags.has('dry-run'),
    reuseOnly: flags.has('reuse-only'),
    concurrency: Number(text('concurrency') ?? 3),
    synthesizer: () => ({ synthesize: async (t, s) => (await (synthesizer ??= pollySynthesizer(region))).synthesize(t, s) }),
  });

  const counts = new Map<string, number>();
  for (const o of outcomes) {
    const label = o.result === 'skipped' ? (o.action === 'skip' ? 'skipped' : 'skipped (file without manifest entry)') : o.result;
    counts.set(label, (counts.get(label) ?? 0) + 1);
    if (o.result !== 'skipped') console.log(`  ${o.result.padEnd(9)} ${o.job.id} ${o.job.text} (${o.action}${o.detail ? `: ${o.detail}` : ''})`);
  }
  const after = serializeManifest(manifest);
  if (after !== before) writeFileSync(MANIFEST, after);
  console.log(`\n${settings.voice} ${settings.engine} ${settings.language} ${settings.format} ${settings.sampleRate} Hz${flags.has('dry-run') ? ' (dry run, nothing written)' : ''}`);
  for (const [label, n] of counts) console.log(`${label}: ${n}`);
  const unknownFiles = outcomes.filter((o) => o.action === 'skip-unrecorded').map((o) => o.job.id);
  if (unknownFiles.length) console.log(`Not overwritten without --force: ${unknownFiles.join(', ')}`);
  return outcomes.some((o) => o.result === 'failed') ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(`content:audio: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  },
);
