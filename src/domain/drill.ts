/** Shared timing, transposition and persistence helpers for self-assessed fretboard drills. */
export const ROOTS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const;
export const BEAT_COUNTS = [4, 8, 12, 16, 24, 32] as const;
export const MIN_BPM = 30;
export const MAX_BPM = 240;
export type BeatCount = typeof BEAT_COUNTS[number];

export interface DrillTiming {
  automatic: boolean;
  beatsPerPrompt: BeatCount;
  bpm: number;
  volume: number;
}
export interface DrillPractice<P> {
  prompt: P;
  number: number;
  beatInPrompt: number;
  beat: number; // -1 until the metronome starts
}
export type DrawPrompt<S, P> = (settings: S, previous?: P, random?: number) => P;

export const DEFAULT_TIMING: DrillTiming = { automatic: false, beatsPerPrompt: 12, bpm: 80, volume: 55 };

/** Clamp tempo to a useful musical range. */
export function clampBpm(value: number): number {
  return Number.isFinite(value) ? Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(value))) : DEFAULT_TIMING.bpm;
}

/** Restore only supported selections, in the order defined by the exercise. */
export function loadSelections<T>(allowed: readonly T[], saved: unknown, defaults: T[]): T[] {
  const valid = allowed.filter(value => Array.isArray(saved) && saved.includes(value));
  return valid.length ? valid : defaults;
}

/** Validate timing preferences independently of the exercise's musical options. */
export function loadTiming(saved: Partial<DrillTiming>): DrillTiming {
  return {
    automatic: saved.automatic === true,
    beatsPerPrompt: BEAT_COUNTS.includes(saved.beatsPerPrompt as BeatCount) ? saved.beatsPerPrompt! : DEFAULT_TIMING.beatsPerPrompt,
    bpm: typeof saved.bpm === 'number' ? clampBpm(saved.bpm) : DEFAULT_TIMING.bpm,
    volume: typeof saved.volume === 'number' && Number.isFinite(saved.volume)
      ? Math.min(100, Math.max(0, saved.volume)) : DEFAULT_TIMING.volume,
  };
}

/** Select a uniformly distributed prompt from the already filtered options. */
export function pickPrompt<P>(options: readonly P[], random: number): P {
  if (!options.length) throw new Error('Choose at least one option in each group.');
  return options[Math.min(options.length - 1, Math.floor(random * options.length))]!;
}

/** Advance without changing the metronome's bar accent. */
export function nextPrompt<S, P>(state: DrillPractice<P>, settings: S, draw: DrawPrompt<S, P>, random: number): DrillPractice<P> {
  return { ...state, prompt: draw(settings, state.prompt, random), number: state.number + 1, beatInPrompt: 0 };
}

/** In automatic mode, the next prompt starts on beat N+1; manual mode never advances here. */
export function drillBeat<S extends DrillTiming, P>(state: DrillPractice<P>, settings: S, draw: DrawPrompt<S, P>, beat: number, random: number): DrillPractice<P> {
  if (!settings.automatic) return { ...state, beat, beatInPrompt: 0 };
  const current = state.beatInPrompt >= settings.beatsPerPrompt ? nextPrompt(state, settings, draw, random) : state;
  return { ...current, beat, beatInPrompt: current.beatInPrompt + 1 };
}

/** Calculate tempo from the last few taps; a long gap starts a new tap sequence. */
export function tapTempo(previous: readonly number[], now: number): { taps: number[]; bpm: number | null } {
  const taps = previous.length && now - previous[previous.length - 1] <= 2500 && now > previous[previous.length - 1]
    ? [...previous, now].slice(-5) : [now];
  return { taps, bpm: taps.length > 1 ? clampBpm(60000 * (taps.length - 1) / (now - taps[0])) : null };
}
