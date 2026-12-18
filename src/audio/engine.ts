import { frequency, type Instrument, type Question } from '../domain/music';

/** Make a short, deterministic noise source for a plucked-string attack. */
function noise(seed: number) {
  let n = seed | 0;
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) | 0;
    return n / 2147483648;
  };
}

/** Render an offline note sample using decaying harmonics; no external recordings are needed.
 * Piano has a bright hammer attack and slightly stretched partials; guitar has a plucked,
 * rapidly darkening string envelope. The fundamental stays at the exact target frequency. */
export function synthesizeNote(midi: number, instrument: Instrument, sampleRate: number): Float32Array {
  const f = frequency(midi);
  const duration = instrument === 'piano' ? 2.25 : 1.8;
  const data = new Float32Array(Math.ceil(sampleRate * duration));
  const partials = instrument === 'piano'
    ? [1, 0.57, 0.34, 0.19, 0.12, 0.08, 0.045, 0.025]
    : [1, 0.55, 0.24, 0.14, 0.09, 0.07, 0.045, 0.03, 0.02];
  const rand = noise(41 + midi * 17);
  for (let i = 0; i < data.length; i++) {
    const t = i / sampleRate;
    let signal = 0;
    // Faster decay of high partials produces the natural darkening of a struck string.
    for (let h = 1; h <= partials.length; h++) {
      const stretch = instrument === 'piano' ? Math.sqrt(1 + 0.00012 * (h * h - 1)) : 1;
      const hz = f * h * stretch;
      if (hz >= sampleRate / 2) break;
      const decay = instrument === 'piano' ? 1.25 + h * 0.48 : 2.0 + h * 0.63;
      signal += partials[h - 1] * Math.exp(-decay * t) * Math.sin(2 * Math.PI * hz * t + (instrument === 'guitar' ? h * 0.22 : 0));
    }
    const attack = Math.min(1, t / (instrument === 'piano' ? 0.009 : 0.004));
    const transient = rand() * Math.exp(-t * 110) * (instrument === 'piano' ? 0.035 : 0.075);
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
  private cache = new Map<string, AudioBuffer>();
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
    // Generate/cache samples before setting start time so slower machines stay in sync.
    const buffers = schedule.map(({ midi }) => {
      const key = `${question.instrument}:${midi}`;
      let buffer = this.cache.get(key);
      if (!buffer) {
        const data = synthesizeNote(midi, question.instrument, ctx.sampleRate);
        buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
        buffer.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
        this.cache.set(key, buffer);
      }
      return buffer;
    });
    const start = ctx.currentTime + 0.045;
    const simultaneous = question.presentation === 'harmonic';
    schedule.forEach(({ offset }, i) => {
      const source = ctx.createBufferSource();
      source.buffer = buffers[i];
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
