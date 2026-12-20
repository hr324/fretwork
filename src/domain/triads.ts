/** Triad drills are self-assessed and independent of scored ear-training history. */
export const STRING_SETS = [
  { id: 'EAD', strings: ['E', 'A', 'D'] },
  { id: 'ADG', strings: ['A', 'D', 'G'] },
  { id: 'DGB', strings: ['D', 'G', 'B'] },
  { id: 'GBe', strings: ['G', 'B', 'e'] },
] as const;
export const ROOTS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'] as const;
export const QUALITIES = ['major', 'minor'] as const;
export const INVERSIONS = ['Root position', '1st inversion', '2nd inversion'] as const;
export const BEAT_COUNTS = [4, 8, 12, 16, 24, 32] as const;
export const MIN_BPM = 30;
export const MAX_BPM = 240;

type StringSet = typeof STRING_SETS[number]['id'];
type Quality = typeof QUALITIES[number];
type Inversion = typeof INVERSIONS[number];
export type BeatCount = typeof BEAT_COUNTS[number];

export interface TriadSettings {
  stringSets: StringSet[];
  qualities: Quality[];
  specifyInversion: boolean;
  automatic: boolean;
  beatsPerPrompt: BeatCount;
  bpm: number;
  volume: number;
}
export interface TriadPrompt {
  root: typeof ROOTS[number];
  quality: Quality;
  stringSet: StringSet;
  inversion: Inversion | null;
}
export interface TriadPractice {
  prompt: TriadPrompt;
  number: number;
  beatInPrompt: number;
  beat: number; // -1 until the metronome starts
}

export const TRIAD_STORAGE_KEY = 'fretwork.triads.v1';

/** Defaults target the string sets the player is learning now. */
export function defaultTriadSettings(): TriadSettings {
  return { stringSets: ['DGB', 'GBe'], qualities: ['major', 'minor'], specifyInversion: false,
    automatic: false, beatsPerPrompt: 12, bpm: 80, volume: 55 };
}

/** Clamp tempo to a useful musical range. */
export function clampBpm(value: number): number {
  return Number.isFinite(value) ? Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(value))) : 80;
}

/** Read and validate independent settings without touching the ear-training store. */
export function loadTriadSettings(storage: Pick<Storage, 'getItem'>): TriadSettings {
  const defaults = defaultTriadSettings();
  try {
    const raw = storage.getItem(TRIAD_STORAGE_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Partial<TriadSettings>;
    const strings = STRING_SETS.map(s => s.id).filter(id => Array.isArray(saved.stringSets) && saved.stringSets.includes(id));
    const qualities = QUALITIES.filter(q => Array.isArray(saved.qualities) && saved.qualities.includes(q));
    return {
      stringSets: strings.length ? strings : defaults.stringSets,
      qualities: qualities.length ? qualities : defaults.qualities,
      specifyInversion: saved.specifyInversion === true,
      automatic: saved.automatic === true,
      beatsPerPrompt: BEAT_COUNTS.includes(saved.beatsPerPrompt as BeatCount) ? saved.beatsPerPrompt! : defaults.beatsPerPrompt,
      bpm: typeof saved.bpm === 'number' ? clampBpm(saved.bpm) : defaults.bpm,
      volume: typeof saved.volume === 'number' && Number.isFinite(saved.volume)
        ? Math.min(100, Math.max(0, saved.volume)) : defaults.volume,
    };
  } catch { return defaults; }
}

/** Compare complete prompts so immediate repeats are excluded, even in inversion mode. */
function equalPrompt(a: TriadPrompt, b: TriadPrompt): boolean {
  return a.root === b.root && a.quality === b.quality && a.stringSet === b.stringSet && a.inversion === b.inversion;
}

/** Uniformly choose a valid prompt, with no immediate identical prompt. */
export function drawTriad(settings: TriadSettings, previous?: TriadPrompt, random = Math.random()): TriadPrompt {
  const options: TriadPrompt[] = [];
  const inversions = settings.specifyInversion ? INVERSIONS : [null] as const;
  for (const root of ROOTS) for (const quality of settings.qualities) {
    for (const stringSet of settings.stringSets) for (const inversion of inversions) {
      const prompt = { root, quality, stringSet, inversion };
      if (!previous || !equalPrompt(prompt, previous)) options.push(prompt);
    }
  }
  if (!options.length) throw new Error('Choose at least one quality and string set.');
  return options[Math.min(options.length - 1, Math.floor(random * options.length))]!;
}

/** Check whether a previously shown prompt still matches changed drill settings. */
export function promptMatches(prompt: TriadPrompt, settings: TriadSettings): boolean {
  return settings.stringSets.includes(prompt.stringSet) && settings.qualities.includes(prompt.quality)
    && settings.specifyInversion === (prompt.inversion !== null);
}

/** Advance manually, without affecting the running metronome or its bar accent. */
export function nextTriad(state: TriadPractice, settings: TriadSettings, random: number): TriadPractice {
  return { ...state, prompt: drawTriad(settings, state.prompt, random), number: state.number + 1, beatInPrompt: 0 };
}

/** Count the beats of a prompt. In auto mode only, the next prompt starts on beat N+1. */
export function triadBeat(state: TriadPractice, settings: TriadSettings, beat: number, random: number): TriadPractice {
  if (!settings.automatic) return { ...state, beat, beatInPrompt: 0 };
  const current = state.beatInPrompt >= settings.beatsPerPrompt ? nextTriad(state, settings, random) : state;
  return { ...current, beat, beatInPrompt: current.beatInPrompt + 1 };
}

/** Calculate tempo from the last few taps; a long gap starts a new tap sequence. */
export function tapTempo(previous: readonly number[], now: number): { taps: number[]; bpm: number | null } {
  const taps = previous.length && now - previous[previous.length - 1] <= 2500 && now > previous[previous.length - 1]
    ? [...previous, now].slice(-5) : [now];
  return { taps, bpm: taps.length > 1 ? clampBpm(60000 * (taps.length - 1) / (now - taps[0])) : null };
}
