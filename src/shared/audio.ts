// Local audio playback for the 2D client (Web Audio API). One voice at a time:
// starting a clip stops the previous one so prompts never overlap. The context
// is created and resumed lazily from a user gesture (no autoplay).

export type AudioState = 'idle' | 'loading' | 'playing' | 'error';

export class AudioService {
  private context: AudioContext | null = null;
  private gain: GainNode | null = null;
  private current: AudioBufferSourceNode | null = null;
  private readonly buffers = new Map<string, Promise<AudioBuffer>>();
  private volume = 1;

  constructor(private readonly onState: (state: AudioState) => void = () => {}) {}

  setVolume(volume: number): void {
    this.volume = Math.min(1, Math.max(0, volume));
    if (this.gain) this.gain.gain.value = this.volume;
  }

  /** Call from a user gesture. Resolves when playback has started. */
  async play(url: string): Promise<void> {
    const context = this.ensureContext();
    this.stop();
    this.onState('loading');
    try {
      if (context.state === 'suspended') await context.resume();
      const buffer = await this.load(context, url);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(this.gain!);
      source.onended = () => {
        if (this.current === source) {
          this.current = null;
          this.onState('idle');
        }
      };
      this.current = source;
      source.start();
      this.onState('playing');
    } catch (error) {
      this.buffers.delete(url);
      this.onState('error');
      throw error;
    }
  }

  stop(): void {
    const source = this.current;
    this.current = null;
    if (source) {
      source.onended = null;
      try {
        source.stop();
      } catch {
        // Already stopped.
      }
      source.disconnect();
      this.onState('idle');
    }
  }

  async dispose(): Promise<void> {
    this.stop();
    this.buffers.clear();
    const context = this.context;
    this.context = null;
    this.gain = null;
    await context?.close();
  }

  private ensureContext(): AudioContext {
    if (!this.context) {
      this.context = new AudioContext();
      this.gain = this.context.createGain();
      this.gain.gain.value = this.volume;
      this.gain.connect(this.context.destination);
    }
    return this.context;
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
