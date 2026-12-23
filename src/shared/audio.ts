// Shared local audio service for both clients (Web Audio API). Two channels,
// `effect` and `voice`, each playing one clip at a time so prompts never
// overlap. Gains follow the settings: master × channel volume. The context is
// created and resumed lazily from a user gesture (no autoplay); `suspend()`
// stops everything on interruption (page hidden, session end).

export type AudioState = 'idle' | 'loading' | 'playing' | 'error';
export type AudioChannel = 'effect' | 'voice';

export interface AudioVolumes {
  masterVolume: number;
  effectsVolume: number;
  voiceVolume: number;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Effective linear gain for a channel. */
export function channelGain(volumes: AudioVolumes, channel: AudioChannel): number {
  const part = channel === 'voice' ? volumes.voiceVolume : volumes.effectsVolume;
  return clamp01(volumes.masterVolume) * clamp01(part);
}

export class AudioService {
  private context: AudioContext | null = null;
  private readonly gains = new Map<AudioChannel, GainNode>();
  private readonly current = new Map<AudioChannel, AudioBufferSourceNode>();
  /** The clip each channel is loading. Stopping, or a newer clip, removes it, so it never starts late. */
  private readonly loading = new Map<AudioChannel, object>();
  private readonly endHandlers = new Map<AudioBufferSourceNode, () => void>();
  private readonly buffers = new Map<string, Promise<AudioBuffer>>();
  private volumes: AudioVolumes = { masterVolume: 1, effectsVolume: 1, voiceVolume: 1 };
  private stateValue: AudioState = 'idle';
  private readonly listeners = new Set<(state: AudioState) => void>();

  get state(): AudioState {
    return this.stateValue;
  }

  subscribe(listener: (state: AudioState) => void): () => void {
    this.listeners.add(listener);
    listener(this.stateValue);
    return () => this.listeners.delete(listener);
  }

  private onState(state: AudioState): void {
    this.stateValue = state;
    for (const listener of this.listeners) listener(state);
  }

  setVolumes(volumes: AudioVolumes): void {
    this.volumes = { ...volumes };
    for (const [channel, gain] of this.gains) {
      gain.gain.value = channelGain(this.volumes, channel);
    }
  }

  /** Call from a user gesture. Resolves when playback has started. */
  play(url: string, channel: AudioChannel = 'effect'): Promise<void> {
    return this.start(url, channel);
  }

  /** Like `play`, but resolves when the clip ends or is stopped. */
  async playToEnd(url: string, channel: AudioChannel = 'voice'): Promise<void> {
    let finished: () => void = () => undefined;
    const ended = new Promise<void>((resolve) => (finished = resolve));
    await this.start(url, channel, finished);
    return ended;
  }

  private async start(url: string, channel: AudioChannel, onEnd?: () => void): Promise<void> {
    const context = this.ensureContext();
    this.stopChannel(channel);
    const request = {};
    const dropped = () => this.loading.get(channel) !== request;
    this.loading.set(channel, request);
    this.onState('loading');
    try {
      if (context.state === 'suspended') await context.resume();
      const buffer = await this.load(context, url);
      if (dropped()) return onEnd?.();
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(this.gain(context, channel));
      if (onEnd) this.endHandlers.set(source, onEnd);
      source.onended = () => {
        this.finish(source);
        if (this.current.get(channel) === source) {
          this.current.delete(channel);
          if (!this.busy) this.onState('idle');
        }
      };
      this.current.set(channel, source);
      source.start();
      this.loading.delete(channel);
      this.onState('playing');
    } catch (error) {
      this.buffers.delete(url);
      if (dropped()) return onEnd?.();
      this.stopChannel(channel);
      this.onState('error');
      throw error;
    }
  }

  /** Stops one channel, or every channel when none is given. */
  stop(channel?: AudioChannel): void {
    const busy = this.busy;
    for (const each of channel ? [channel] : [...this.current.keys(), ...this.loading.keys()]) this.stopChannel(each);
    if (busy && !this.busy) this.onState('idle');
  }

  private get busy(): boolean {
    return this.current.size > 0 || this.loading.size > 0;
  }

  /** Interruption: stop playback and suspend the context until the next play. */
  suspend(): void {
    this.stop();
    if (this.context?.state === 'running') void this.context.suspend().catch(() => undefined);
  }

  async dispose(): Promise<void> {
    this.stop();
    this.buffers.clear();
    const context = this.context;
    this.context = null;
    this.gains.clear();
    await context?.close();
  }

  private stopChannel(channel: AudioChannel): void {
    this.loading.delete(channel);
    const source = this.current.get(channel);
    this.current.delete(channel);
    if (!source) return;
    source.onended = null;
    this.finish(source);
    try {
      source.stop();
    } catch {
      // Already stopped.
    }
    source.disconnect();
  }

  private finish(source: AudioBufferSourceNode): void {
    const handler = this.endHandlers.get(source);
    this.endHandlers.delete(source);
    handler?.();
  }

  private ensureContext(): AudioContext {
    if (!this.context) this.context = new AudioContext();
    return this.context;
  }

  private gain(context: AudioContext, channel: AudioChannel): GainNode {
    let gain = this.gains.get(channel);
    if (!gain) {
      gain = context.createGain();
      gain.gain.value = channelGain(this.volumes, channel);
      gain.connect(context.destination);
      this.gains.set(channel, gain);
    }
    return gain;
  }

  private load(context: AudioContext, url: string): Promise<AudioBuffer> {
    let buffer = this.buffers.get(url);
    if (!buffer) {
      buffer = fetch(url)
        .then((response) => {
          if (!response.ok) throw new Error(`Audio ${url}: ${response.status}`);
          return response.arrayBuffer();
        })
        .then((data) => context.decodeAudioData(data));
      this.buffers.set(url, buffer);
    }
    return buffer;
  }
}
