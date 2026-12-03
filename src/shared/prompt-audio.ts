// Spoken prompts for activities, shared by both clients. Plays the generated
// clip when it is present (draft until the owner reviews it, ADR 0008).
// While a clip is still missing (ADR 0006) it falls back to the browser's own Mandarin voice as a clearly
// temporary placeholder; release validation rejects content without clips,
// so the placeholder can never ship as the real voice. When neither is
// available the caller is told, so the answer is not counted as independent.
import { channelGain, type AudioService, type AudioVolumes } from './audio.js';

export type PromptOutcome = 'clip' | 'placeholder-voice' | 'unavailable';

export interface SpokenPrompt {
  /** Resolved URL of the reviewed clip, when present. */
  url?: string;
  /** Mandarin text, used only by the placeholder voice. */
  text: string;
}

/** Upper bound for a placeholder utterance, in case `end` never fires. */
const SPEECH_TIMEOUT_MS = 6000;
const VOICE_WAIT_MS = 600;

export class PromptAudio {
  private voice: Promise<SpeechSynthesisVoice | null> | null = null;
  private token = 0;

  constructor(
    private readonly audio: AudioService,
    private readonly volumes: () => AudioVolumes,
    private readonly synth: SpeechSynthesis | undefined = globalThis.speechSynthesis,
  ) {}

  /** Speaks a prompt; resolves when it has finished, was stopped or failed. */
  async say(prompt: SpokenPrompt): Promise<PromptOutcome> {
    this.stop();
    const token = ++this.token;
    if (prompt.url) {
      try {
        await this.audio.playToEnd(prompt.url, 'voice');
        return 'clip';
      } catch (error) {
        console.warn('[AVMT] prompt clip failed', error);
        if (token !== this.token) return 'unavailable';
      }
    }
    const voice = await this.findVoice();
    if (!voice || !this.synth || token !== this.token) return 'unavailable';
    return this.speak(prompt.text, voice);
  }

  /** Stops the spoken prompt; effects keep playing. */
  stop(): void {
    this.token++;
    this.audio.stop('voice');
    this.synth?.cancel();
  }

  private speak(text: string, voice: SpeechSynthesisVoice): Promise<PromptOutcome> {
    const synth = this.synth as SpeechSynthesis;
    return new Promise((resolve) => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = voice.lang;
      utterance.voice = voice;
      utterance.rate = 0.8;
      utterance.volume = channelGain(this.volumes(), 'voice');
      const timer = setTimeout(() => done('placeholder-voice'), SPEECH_TIMEOUT_MS);
      const done = (outcome: PromptOutcome) => {
        clearTimeout(timer);
        utterance.onend = utterance.onerror = null;
        resolve(outcome);
      };
      utterance.onend = () => done('placeholder-voice');
      utterance.onerror = (event) => done(event.error === 'interrupted' || event.error === 'canceled' ? 'placeholder-voice' : 'unavailable');
      synth.speak(utterance);
    });
  }

  /** A Mandarin (Mainland) voice, preferring zh-CN; null when the browser has none. */
  private findVoice(): Promise<SpeechSynthesisVoice | null> {
    if (!this.synth) return Promise.resolve(null);
    this.voice ??= new Promise((resolve) => {
      const synth = this.synth as SpeechSynthesis;
      const pick = () => {
        const voices = synth.getVoices();
        return voices.find((v) => /^zh[-_]CN/i.test(v.lang)) ?? voices.find((v) => /^cmn|^zh/i.test(v.lang)) ?? null;
      };
      const found = pick();
      if (found || synth.getVoices().length > 0) return resolve(found);
      const timer = setTimeout(() => resolve(pick()), VOICE_WAIT_MS);
      synth.addEventListener('voiceschanged', () => {
        clearTimeout(timer);
        resolve(pick());
      }, { once: true });
    });
    return this.voice;
  }
}
