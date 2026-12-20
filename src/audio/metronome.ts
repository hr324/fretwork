import { clampBpm } from '../domain/triads';

const LOOKAHEAD = 0.1; // Schedule audio on the Web Audio clock, not the UI timer.
const TICK_MS = 25;
const CLICK_DURATION = 0.055;

/** Metronome with audio-clock scheduling and cancellable beat notifications. */
export class Metronome {
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private bpm = 80;
  private volume = 55;
  private sequence = 0;
  private timer: ReturnType<typeof setInterval> | undefined;
  private notifications = new Set<ReturnType<typeof setTimeout>>();
  private clicks = new Set<OscillatorNode>();
  private nextBeatTime = 0;
  private lastBeatTime: number | null = null;
  private beat = 0;

  /** Change tempo without restarting the prompt or producing an extra click. */
  setTempo(bpm: number): void {
    this.bpm = clampBpm(bpm);
    if (this.context && this.timer !== undefined && this.lastBeatTime !== null) {
      this.nextBeatTime = Math.max(this.context.currentTime + 0.015, this.lastBeatTime + 60 / this.bpm);
    }
  }

  /** Set the click level independently of the ear-training audio. */
  setVolume(volume: number): void {
    this.volume = Math.min(100, Math.max(0, volume));
    if (this.context && this.output) {
      this.output.gain.setTargetAtTime(this.volume / 100 * 0.32, this.context.currentTime, 0.01);
    }
  }

  /** Start or resume in a user gesture; invalidate pending resumes when paused or unmounted. */
  async start(bpm: number, volume: number, onBeat: (beat: number) => void): Promise<void> {
    this.stop();
    const sequence = this.sequence;
    this.bpm = clampBpm(bpm);
    this.volume = volume;
    if (!this.context) {
      this.context = new AudioContext();
      this.output = this.context.createGain();
      this.output.connect(this.context.destination);
    }
    const context = this.context;
    await context.resume();
    if (sequence !== this.sequence) return;
    this.setVolume(this.volume);
    this.nextBeatTime = context.currentTime + 0.045;
    this.lastBeatTime = null;
    this.beat = 0;
    this.schedule(sequence, onBeat);
    this.timer = setInterval(() => this.schedule(sequence, onBeat), TICK_MS);
  }

  /** Schedule every upcoming click ahead of real time and emit its visual beat at playback. */
  private schedule(sequence: number, onBeat: (beat: number) => void): void {
    if (!this.context || !this.output || sequence !== this.sequence) return;
    const now = this.context.currentTime;
    // A suspended/backgrounded tab must not play a burst of missed clicks on return.
    if (this.nextBeatTime < now) this.nextBeatTime = now + 0.02;
    while (this.nextBeatTime < now + LOOKAHEAD) {
      const when = this.nextBeatTime;
      const beat = this.beat;
      this.scheduleClick(when, beat === 0);
      const notification = setTimeout(() => {
        this.notifications.delete(notification);
        if (sequence === this.sequence) onBeat(beat);
      }, Math.max(0, (when - this.context.currentTime) * 1000));
      this.notifications.add(notification);
      this.lastBeatTime = when;
      this.nextBeatTime = when + 60 / this.bpm;
      this.beat = (beat + 1) % 4;
    }
  }

  /** Make a brief, pitched click with a soft decay; accent the first beat of each bar. */
  private scheduleClick(when: number, accent: boolean): void {
    const context = this.context!;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = accent ? 1550 : 1050;
    envelope.gain.setValueAtTime(0.001, when);
    envelope.gain.exponentialRampToValueAtTime(accent ? 0.85 : 0.52, when + 0.002);
    envelope.gain.exponentialRampToValueAtTime(0.001, when + CLICK_DURATION);
    oscillator.connect(envelope).connect(this.output!);
    this.clicks.add(oscillator);
    oscillator.onended = () => {
      this.clicks.delete(oscillator);
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(when);
    oscillator.stop(when + CLICK_DURATION);
  }

  /** Stop pending clicks and callbacks, including those already scheduled a little ahead. */
  stop(): void {
    this.sequence++;
    clearInterval(this.timer);
    this.timer = undefined;
    for (const notification of this.notifications) clearTimeout(notification);
    this.notifications.clear();
    for (const click of this.clicks) {
      try { click.stop(); } catch { /* The oscillator may already have ended. */ }
    }
    this.clicks.clear();
    this.lastBeatTime = null;
  }

  /** Release the context when leaving the drill; start() lazily recreates it if needed. */
  dispose(): void {
    this.stop();
    if (this.context) void this.context.close().catch(() => {});
    this.context = null;
    this.output = null;
  }
}
