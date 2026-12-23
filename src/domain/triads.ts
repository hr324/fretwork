import { DEFAULT_TIMING, ROOTS, drillBeat, loadSelections, loadTiming, nextPrompt, pickPrompt, type DrillPractice, type DrillTiming } from './drill';
export { ROOTS, BEAT_COUNTS, MIN_BPM, MAX_BPM, clampBpm, tapTempo, type BeatCount } from './drill';

/** Triad drills are self-assessed and independent of scored ear-training history. */
export const STRING_SETS = [
  { id: 'EAD', strings: ['E', 'A', 'D'] },
  { id: 'ADG', strings: ['A', 'D', 'G'] },
  { id: 'DGB', strings: ['D', 'G', 'B'] },
  { id: 'GBe', strings: ['G', 'B', 'e'] },
] as const;
export const QUALITIES = ['major', 'minor'] as const;
export const INVERSIONS = ['Root position', '1st inversion', '2nd inversion'] as const;

type StringSet = typeof STRING_SETS[number]['id'];
type Quality = typeof QUALITIES[number];
type Inversion = typeof INVERSIONS[number];

export interface TriadSettings extends DrillTiming {
  stringSets: StringSet[];
  qualities: Quality[];
  specifyInversion: boolean;
}
export interface TriadPrompt {
  root: typeof ROOTS[number];
  quality: Quality;
  stringSet: StringSet;
  inversion: Inversion | null;
}
export type TriadPractice = DrillPractice<TriadPrompt>;

export const TRIAD_STORAGE_KEY = 'fretwork.triads.v1';

/** Defaults target the string sets the player is learning now. */
export function defaultTriadSettings(): TriadSettings {
  return { stringSets: ['DGB', 'GBe'], qualities: ['major', 'minor'], specifyInversion: false,
    ...DEFAULT_TIMING };
}

/** Read and validate independent settings without touching the ear-training store. */
export function loadTriadSettings(storage: Pick<Storage, 'getItem'>): TriadSettings {
  const defaults = defaultTriadSettings();
  try {
    const raw = storage.getItem(TRIAD_STORAGE_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Partial<TriadSettings>;
    return {
      stringSets: loadSelections(STRING_SETS.map(s => s.id), saved.stringSets, defaults.stringSets),
      qualities: loadSelections(QUALITIES, saved.qualities, defaults.qualities),
      specifyInversion: saved.specifyInversion === true,
      ...loadTiming(saved),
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
  return pickPrompt(options, random);
}

/** Check whether a previously shown prompt still matches changed drill settings. */
export function promptMatches(prompt: TriadPrompt, settings: TriadSettings): boolean {
  return settings.stringSets.includes(prompt.stringSet) && settings.qualities.includes(prompt.quality)
    && settings.specifyInversion === (prompt.inversion !== null);
}

/** Advance manually, without affecting the running metronome or its bar accent. */
export function nextTriad(state: TriadPractice, settings: TriadSettings, random: number): TriadPractice {
  return nextPrompt(state, settings, drawTriad, random);
}

/** Count the beats of a prompt. In auto mode only, the next prompt starts on beat N+1. */
export function triadBeat(state: TriadPractice, settings: TriadSettings, beat: number, random: number): TriadPractice {
  return drillBeat(state, settings, drawTriad, beat, random);
}
