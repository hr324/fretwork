import { frequency, type Instrument, type Question } from '../domain/music';
import { loadPianoSample, pianoSample } from './piano';

/** Make a short, deterministic noise source for a plucked-string attack. */
function noise(seed: number) {
  let n = seed | 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) | 0;
    return n / 2147483648;
  };
}

/** Render the original synthetic plucked-string guitar voice offline. */
export function synthesizeGuitarNote(midi: number, sampleRate: number): Float32Array {
  const f = frequency(midi);
  const duration = 1.8;
  const data = new Float32Array(Math.ceil(sampleRate * duration));
  const partials = [1, 0.55, 0.24, 0.14, 0.09, 0.07, 0.045, 0.03, 0.02];
  const rand = noise(41 + midi * 17);
  for (let i = 0; i < data.length; i++) {
    const t = i / sampleRate;
    let signal = 0;
    // Higher harmonics decay more quickly to imitate a darkening plucked string.
    for (let h = 1; h <= partials.length; h++) {
      const hz = f * h;
      if (hz >= sampleRate / 2) break;
      signal += partials[h - 1] * Math.exp(-(2.0 + h * 0.63) * t) * Math.sin(2 * Math.PI * hz * t + h * 0.22);
    }
    const attack = Math.min(1, t / 0.004);
    const transient = rand() * Math.exp(-t * 110) * 0.075;
    const tail = Math.min(1, (duration - t) / 0.075);
    data[i] = Math.tanh((signal * attack + transient * attack) * 0.54) * tail * 0.62;
  }
  return data;
}

export interface ScheduledNote { midi: number; offset: number }

/** Schedule simultaneous or sequential notes with identical timing across replays.
 * A harmonic unison uses one sound: two identical pitches have no audible pitch separation. */
export function noteSchedule(question: Question): ScheduledNote[] {
  if (question.presentation === 'harmonic') {
    return [...new Set(question.notes)].map(midi => ({ midi, offset: 0 }));
  }
  return question.notes.map((midi, index) => ({ midi, offset: index * (question.mode === 'interval' ? 0.73 : 0.42) }));
}

/** Own the browser's audio context, per-note cache and cancellable active playback. */
export class AudioEngine {
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private sources: AudioBufferSourceNode[] = [];
  private guitarCache = new Map<number, AudioBuffer>();
  private pianoCache = new Map<string, Promise<AudioBuffer>>();
  private sequence = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** Cancel old notes so rapid replays cannot overlap. */
  stop(): void {
    this.sequence++;
    clearTimeout(this.timer);
    if (this.context) {
      const now = this.context.currentTime;
      for (const source of this.sources) {
        try { source.stop(now); } catch { /* a note may already have ended */ }
      }
    }
    this.sources = [];
  }

  /** Set volume even during playback, with a short smoothing ramp. */
  setVolume(volume: number): void {
    if (this.context && this.output) {
      this.output.gain.setTargetAtTime(Math.max(0, Math.min(1, volume / 100)) * 0.75, this.context.currentTime, 0.025);
    }
  }

  /** Share decoded recordings across nearby pitches, and retry a failed fetch on replay. */
  private async soundFor(ctx: AudioContext, midi: number, instrument: Instrument) {
    if (instrument === 'piano') {
      const sample = pianoSample(midi);
      let pending = this.pianoCache.get(sample.file);
      if (!pending) {
        pending = loadPianoSample(ctx, sample.file).catch(error => {
          this.pianoCache.delete(sample.file);
          throw error;
        });
        this.pianoCache.set(sample.file, pending);
      }
      return { buffer: await pending, rate: sample.rate };
    }
    let buffer = this.guitarCache.get(midi);
    if (!buffer) {
      const data = synthesizeGuitarNote(midi, ctx.sampleRate);
      buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buffer.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
      this.guitarCache.set(midi, buffer);
    }
    return { buffer, rate: 1 };
  }

  /** Lazily initialise audio in a user gesture, and schedule one complete question. */
  async play(question: Question, volume: number, onEnd: () => void): Promise<void> {
    this.stop();
    const sequence = this.sequence;
    if (!this.context) {
      this.context = new AudioContext();
      this.output = this.context.createGain();
      const compressor = this.context.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.ratio.value = 3;
      this.output.connect(compressor).connect(this.context.destination);
    }
    const ctx = this.context;
    await ctx.resume();
    if (sequence !== this.sequence) return;
    this.setVolume(volume);
    const schedule = noteSchedule(question);
    // Prepare every sample before scheduling, including when switching questions quickly.
    const sounds = await Promise.all(schedule.map(({ midi }) => this.soundFor(ctx, midi, question.instrument)));
    if (sequence !== this.sequence) return;
    const start = ctx.currentTime + 0.045;
    const simultaneous = question.presentation === 'harmonic';
    schedule.forEach(({ offset }, i) => {
      const source = ctx.createBufferSource();
      source.buffer = sounds[i].buffer;
      source.playbackRate.value = sounds[i].rate;
      const gain = ctx.createGain();
      const when = start + offset;
      const length = question.presentation === 'harmonic' ? 1.45 : (question.mode === 'interval' ? 0.62 : 0.40);
      const level = simultaneous ? 0.9 / Math.sqrt(schedule.length) : 0.9;
      gain.gain.setValueAtTime(level, when);
      gain.gain.setValueAtTime(level, when + length - 0.1);
      gain.gain.linearRampToValueAtTime(0, when + length);
      source.connect(gain).connect(this.output!);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start(when);
      source.stop(when + length);
      this.sources.push(source);
    });
    const end = schedule.at(-1)!.offset + (simultaneous ? 1.45 : question.mode === 'interval' ? 0.62 : 0.40);
    this.timer = setTimeout(() => {
      if (sequence === this.sequence) { this.sources = []; onEnd(); }
    }, (end + 0.06) * 1000);
  }
}
