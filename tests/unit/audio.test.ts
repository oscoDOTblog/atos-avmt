import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioService, channelGain } from '../../src/shared/audio';

describe('audio channel gain', () => {
  it('multiplies master and channel volume, clamped to [0, 1]', () => {
    const volumes = { masterVolume: 0.8, effectsVolume: 0.5, voiceVolume: 1 };
    expect(channelGain(volumes, 'effect')).toBeCloseTo(0.4);
    expect(channelGain(volumes, 'voice')).toBeCloseTo(0.8);
    expect(channelGain({ masterVolume: 2, effectsVolume: -1, voiceVolume: 1 }, 'effect')).toBe(0);
  });
});

describe('clips that are still loading', () => {
  /** Clips sounding now, by URL. */
  let sounding: string[];
  /** Answers the download of a URL. */
  let arrive: Map<string, (ok: boolean) => void>;

  beforeEach(() => {
    sounding = [];
    arrive = new Map();
    class FakeSource {
      buffer: unknown = null;
      onended: (() => void) | null = null;
      connect() {}
      disconnect() {}
      start() {
        sounding.push(this.buffer as string);
      }
      stop() {
        sounding = sounding.filter((url) => url !== this.buffer);
      }
    }
    vi.stubGlobal('AudioContext', class {
      state = 'running';
      createBufferSource = () => new FakeSource();
      createGain = () => ({ gain: { value: 1 }, connect() {} });
      decodeAudioData = async (url: unknown) => url;
      suspend = async () => undefined;
      close = async () => undefined;
    });
    vi.stubGlobal('fetch', (url: string) =>
      new Promise((resolve) => arrive.set(url, (ok) => resolve({ ok, status: ok ? 200 : 404, arrayBuffer: async () => url }))),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  const settle = () => new Promise((resolve) => setTimeout(resolve));

  it('never start after a newer clip on the same channel, in either order of arrival', async () => {
    for (const order of [['a', 'b'], ['b', 'a']]) {
      sounding = [];
      const audio = new AudioService();
      const first = audio.playToEnd('a');
      void audio.playToEnd('b');
      for (const url of order) {
        arrive.get(url)?.(true);
        await settle();
      }
      await first; // Counts as stopped.
      expect(sounding, order.join()).toEqual(['b']);
      expect(audio.state).toBe('playing');
      audio.stop('voice');
      expect(sounding).toEqual([]);
      expect(audio.state).toBe('idle');
    }
  });

  it('stay silent once stopped or interrupted, and still settle', async () => {
    for (const interrupt of [(a: AudioService) => a.stop('voice'), (a: AudioService) => a.suspend(), (a: AudioService) => void a.dispose()]) {
      const audio = new AudioService();
      const played = audio.playToEnd('a');
      await settle();
      interrupt(audio);
      expect(audio.state).toBe('idle');
      arrive.get('a')?.(true);
      await played;
      expect(sounding).toEqual([]);
      expect(audio.state).toBe('idle');
    }
  });

  it('play beside a clip on the other channel', async () => {
    const audio = new AudioService();
    void audio.play('chime', 'effect');
    void audio.playToEnd('word');
    arrive.get('chime')?.(true);
    arrive.get('word')?.(true);
    await settle();
    expect(sounding.sort()).toEqual(['chime', 'word']);
  });

  it('report a failed download, but not one that was already replaced', async () => {
    const audio = new AudioService();
    const failed = audio.playToEnd('a');
    arrive.get('a')?.(false);
    await expect(failed).rejects.toThrow('404');
    expect(audio.state).toBe('error');

    const replaced = audio.playToEnd('a');
    void audio.playToEnd('b');
    arrive.get('a')?.(false);
    arrive.get('b')?.(true);
    await replaced;
    await settle();
    expect(sounding).toEqual(['b']);
    expect(audio.state).toBe('playing');
  });
});
