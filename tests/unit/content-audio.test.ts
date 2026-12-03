import { describe, expect, it } from 'vitest';
import { DEFAULT_VOICE, decide, mp3SampleRate, requestHash, runAudio, serializeManifest, type AudioJob, type AudioManifest, type ReuseSource, type Synthesizer } from '../../scripts/audio/polly-audio';

/** One MPEG-2 layer III frame header at 24 kHz, optionally behind an ID3v2 tag. */
function mp3(seed: number, id3 = false): Uint8Array {
  const frame = [0xff, 0xf3, 0x64, 0xc4, seed, seed, seed, seed];
  return new Uint8Array(id3 ? [0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 2, 0, 0, ...frame] : frame);
}

function memoryFiles(initial: Record<string, Uint8Array> = {}) {
  const store = new Map(Object.entries(initial));
  return { store, read: (p: string) => store.get(p), write: (p: string, d: Uint8Array) => void store.set(p, d) };
}

function fakePolly() {
  const calls: string[] = [];
  const synthesizer: Synthesizer = {
    async synthesize(text) {
      calls.push(text);
      return mp3(calls.length);
    },
  };
  return { calls, synthesizer };
}

const cat: AudioJob = { id: 'audio.cat', text: '猫', path: 'assets/audio/zh/cat.mp3' };
const dog: AudioJob = { id: 'audio.dog', text: '狗', path: 'assets/audio/zh/dog.mp3' };

describe('content:audio', () => {
  it('reads the sample rate of MP3 frames and rejects other data', () => {
    expect(mp3SampleRate(mp3(1))).toBe(24000);
    expect(mp3SampleRate(mp3(1, true))).toBe(24000);
    expect(mp3SampleRate(new TextEncoder().encode('<Error>AccessDenied</Error>'))).toBeNull();
    expect(mp3SampleRate(new Uint8Array())).toBeNull();
  });

  it('hashes every synthesis input', () => {
    const base = requestHash('猫', DEFAULT_VOICE);
    expect(requestHash('猫', DEFAULT_VOICE)).toBe(base);
    expect(requestHash('狗', DEFAULT_VOICE)).not.toBe(base);
    expect(requestHash('猫', { ...DEFAULT_VOICE, engine: 'standard' })).not.toBe(base);
    expect(requestHash('猫', { ...DEFAULT_VOICE, sampleRate: '16000' })).not.toBe(base);
  });

  it('generates missing clips, records them, then skips them', async () => {
    const files = memoryFiles();
    const manifest: AudioManifest = {};
    const polly = fakePolly();
    const first = await runAudio([cat, dog], { manifest, settings: DEFAULT_VOICE, files, synthesizer: () => polly.synthesizer });
    expect(first.map((o) => o.result)).toEqual(['generated', 'generated']);
    expect(polly.calls.sort()).toEqual(['狗', '猫']);
    expect(manifest['audio.cat']).toMatchObject({ text: '猫', file: cat.path, voice: 'Zhiyu', engine: 'neural', language: 'cmn-CN', bytes: 8 });
    const second = await runAudio([cat, dog], { manifest, settings: DEFAULT_VOICE, files, synthesizer: () => polly.synthesizer });
    expect(second.map((o) => o.action)).toEqual(['skip', 'skip']);
    expect(polly.calls).toHaveLength(2);
  });

  it('regenerates stale and broken clips, and never overwrites an unrecorded file without force', async () => {
    const files = memoryFiles();
    const manifest: AudioManifest = {};
    await runAudio([cat, dog], { manifest, settings: DEFAULT_VOICE, files, synthesizer: () => fakePolly().synthesizer });
    expect(decide({ ...cat, text: '小猫' }, manifest, DEFAULT_VOICE, files, false)).toBe('regenerate-stale');
    expect(decide(cat, manifest, { ...DEFAULT_VOICE, voice: 'Hiujin' }, files, false)).toBe('regenerate-stale');
    files.store.set(dog.path, mp3(9));
    expect(decide(dog, manifest, DEFAULT_VOICE, files, false)).toBe('regenerate-broken');
    files.store.delete(dog.path);
    expect(decide(dog, manifest, DEFAULT_VOICE, files, false)).toBe('regenerate-broken');
    const tea: AudioJob = { id: 'audio.tea', text: '茶', path: 'assets/audio/zh/tea.mp3' };
    files.store.set(tea.path, mp3(7));
    expect(decide(tea, manifest, DEFAULT_VOICE, files, false)).toBe('skip-unrecorded');
    expect(decide(tea, manifest, DEFAULT_VOICE, files, true)).toBe('force');
  });

  it('records nothing for a failed or invalid synthesis', async () => {
    const files = memoryFiles();
    const manifest: AudioManifest = {};
    const bad: Synthesizer = { synthesize: async (text) => (text === '猫' ? new Uint8Array([1, 2, 3]) : Promise.reject(new Error('throttled'))) };
    const outcomes = await runAudio([cat, dog], { manifest, settings: DEFAULT_VOICE, files, synthesizer: () => bad });
    expect(outcomes.map((o) => o.result)).toEqual(['failed', 'failed']);
    expect(manifest).toEqual({});
    expect(files.store.size).toBe(0);
  });

  it('dry runs and reuse-only runs never create a synthesizer', async () => {
    const files = memoryFiles();
    const never = () => {
      throw new Error('AWS must not be touched');
    };
    const dry = await runAudio([cat], { manifest: {}, settings: DEFAULT_VOICE, files, synthesizer: never, dryRun: true });
    expect(dry[0]).toMatchObject({ result: 'planned', detail: 'needs synthesis' });
    const reuseOnly = await runAudio([cat], { manifest: {}, settings: DEFAULT_VOICE, files, synthesizer: never, reuseOnly: true });
    expect(reuseOnly[0].result).toBe('planned');
    expect(files.store.size).toBe(0);
  });

  it('reuses a clip with the same text and voice settings from another manifest', async () => {
    const files = memoryFiles();
    const manifest: AudioManifest = {};
    const entry = { voice: 'Zhiyu', engine: 'neural', language: 'cmn-CN', format: 'mp3' };
    const reuse: ReuseSource = {
      label: 'dtp-manny@824ed93',
      entries: {
        'animals-02': { ...entry, hanzi: '猫', file: 'audio/animals-02.mp3' },
        'radicals-01': { ...entry, hanzi: '人（亻）', file: 'audio/radicals-01.mp3' },
        'animals-01': { ...entry, engine: 'standard', hanzi: '狗', file: 'audio/animals-01.mp3' },
      },
      read: (file) => (file.endsWith('.mp3') ? mp3(5) : undefined),
    };
    const person: AudioJob = { id: 'audio.person', text: '人', path: 'assets/audio/zh/person.mp3' };
    const outcomes = await runAudio([cat, dog, person], { manifest, settings: DEFAULT_VOICE, files, reuse, reuseOnly: true, synthesizer: () => fakePolly().synthesizer });
    expect(outcomes.map((o) => o.result)).toEqual(['reused', 'planned', 'planned']);
    expect(manifest['audio.cat']).toMatchObject({ origin: 'dtp-manny@824ed93:animals-02', requestHash: requestHash('猫', DEFAULT_VOICE) });
    expect(decide(cat, manifest, DEFAULT_VOICE, files, false)).toBe('skip');
  });

  it('serializes the manifest with sorted keys', () => {
    const json = serializeManifest({ b: { text: 'b' }, a: { text: 'a' } } as unknown as AudioManifest);
    expect(Object.keys(JSON.parse(json))).toEqual(['a', 'b']);
    expect(json.endsWith('\n')).toBe(true);
  });
});
