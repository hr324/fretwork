import { CHORDS } from './music';
import { DEFAULT_TIMING, ROOTS, loadSelections, loadTiming, pickPrompt, type DrillTiming } from './drill';

export const STARTING_STRINGS = ['E', 'A', 'D'] as const;
export const DIRECTIONS = ['Ascending', 'Descending'] as const;
export const ARPEGGIO_STORAGE_KEY = 'fretwork.arpeggios.v1';
type StartingString = typeof STARTING_STRINGS[number];
type Direction = typeof DIRECTIONS[number];

export interface ArpeggioSettings extends DrillTiming {
  qualities: string[];
  startingStrings: StartingString[];
  specifyDirection: boolean;
}
export interface ArpeggioPrompt {
  root: typeof ROOTS[number];
  quality: string;
  startingString: StartingString;
  direction: Direction | null;
}

/** Start with the full chord vocabulary, all three root strings, and manual untimed prompts. */
export function defaultArpeggioSettings(): ArpeggioSettings {
  return { qualities: CHORDS.map(chord => chord.id), startingStrings: [...STARTING_STRINGS],
    specifyDirection: false, ...DEFAULT_TIMING };
}

/** Restore valid preferences without modifying triad settings or ear-training history. */
export function loadArpeggioSettings(storage: Pick<Storage, 'getItem'>): ArpeggioSettings {
  const defaults = defaultArpeggioSettings();
  try {
    const raw = storage.getItem(ARPEGGIO_STORAGE_KEY);
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Partial<ArpeggioSettings>;
    return {
      qualities: loadSelections(CHORDS.map(chord => chord.id), saved.qualities, defaults.qualities),
      startingStrings: loadSelections(STARTING_STRINGS, saved.startingStrings, defaults.startingStrings),
      specifyDirection: saved.specifyDirection === true,
      ...loadTiming(saved),
    };
  } catch { return defaults; }
}

/** Match the whole prompt to distinguish repeats from a change of direction or string. */
function equalPrompt(a: ArpeggioPrompt, b: ArpeggioPrompt): boolean {
  return a.root === b.root && a.quality === b.quality && a.startingString === b.startingString && a.direction === b.direction;
}

/** Uniformly sample a root, quality, root string and optional direction, excluding the previous prompt. */
export function drawArpeggio(settings: ArpeggioSettings, previous?: ArpeggioPrompt, random = Math.random()): ArpeggioPrompt {
  const options: ArpeggioPrompt[] = [];
  const directions = settings.specifyDirection ? DIRECTIONS : [null] as const;
  for (const root of ROOTS) for (const quality of settings.qualities) {
    for (const startingString of settings.startingStrings) for (const direction of directions) {
      const prompt = { root, quality, startingString, direction };
      if (!previous || !equalPrompt(prompt, previous)) options.push(prompt);
    }
  }
  return pickPrompt(options, random);
}

/** Keep a prompt only while it satisfies all active filters. */
export function arpeggioMatches(prompt: ArpeggioPrompt, settings: ArpeggioSettings): boolean {
  return settings.qualities.includes(prompt.quality) && settings.startingStrings.includes(prompt.startingString)
    && settings.specifyDirection === (prompt.direction !== null);
}
