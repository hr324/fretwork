/** Musical definitions, independent of the interface and sound engine. */
export type Mode = 'interval' | 'chord';
export type Instrument = 'piano' | 'guitar';
export type Presentation = 'ascending' | 'descending' | 'harmonic';
export type Direction = Presentation | 'mixed';
export type ChordPresentation = 'harmonic' | 'arpeggiated' | 'mixed';
export type Choice = { id: string; label: string; short: string; offsets: readonly number[] };

const interval = (id: number, label: string, short: string): Choice =>
  ({ id: String(id), label, short, offsets: [0, id] });

export const INTERVALS: readonly Choice[] = [
  interval(0, 'Unison', 'P1'), interval(1, 'Minor 2nd', 'm2'),
  interval(2, 'Major 2nd', 'M2'), interval(3, 'Minor 3rd', 'm3'),
  interval(4, 'Major 3rd', 'M3'), interval(5, 'Perfect 4th', 'P4'),
  interval(6, 'Tritone', 'TT'), interval(7, 'Perfect 5th', 'P5'),
  interval(8, 'Minor 6th', 'm6'), interval(9, 'Major 6th', 'M6'),
  interval(10, 'Minor 7th', 'm7'), interval(11, 'Major 7th', 'M7'),
  interval(12, 'Octave', 'P8'),
];

export const CHORDS: readonly Choice[] = [
  { id: 'major', label: 'Major', short: 'Maj', offsets: [0, 4, 7] },
  { id: 'minor', label: 'Minor', short: 'min', offsets: [0, 3, 7] },
  { id: 'diminished', label: 'Diminished', short: 'dim', offsets: [0, 3, 6] },
  { id: 'augmented', label: 'Augmented', short: 'aug', offsets: [0, 4, 8] },
  { id: 'maj7', label: 'Major 7th', short: 'maj7', offsets: [0, 4, 7, 11] },
  { id: 'min7', label: 'Minor 7th', short: 'm7', offsets: [0, 3, 7, 10] },
  { id: 'dom7', label: 'Dominant 7th', short: '7', offsets: [0, 4, 7, 10] },
  { id: 'halfdim', label: 'Half-diminished 7th', short: 'm7♭5', offsets: [0, 3, 6, 10] },
  { id: 'dim7', label: 'Diminished 7th', short: 'dim7', offsets: [0, 3, 6, 9] },
];

export interface Settings {
  intervalIds: string[];
  chordIds: string[];
  direction: Direction;
  chordPresentation: ChordPresentation;
  instrument: Instrument;
  volume: number;
}

export const DEFAULT_SETTINGS: Settings = {
  intervalIds: ['2', '3', '4', '5', '7', '12'],
  chordIds: ['major', 'minor', 'diminished', 'augmented'],
  direction: 'ascending',
  chordPresentation: 'harmonic',
  instrument: 'piano',
  volume: 65,
};

export type Question = {
  mode: Mode;
  answer: string;
  notes: number[];
  presentation: Presentation | 'arpeggiated';
  options: Choice[];
  instrument: Instrument;
};

export const choicesFor = (mode: Mode) => mode === 'interval' ? INTERVALS : CHORDS;

/** Convert a MIDI note to concert pitch in hertz (A4 = 440 Hz). */
export function frequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Name a MIDI note for feedback only; note names never appear before answering. */
export function noteName(midi: number): string {
  return ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'][midi % 12]
    + String(Math.floor(midi / 12) - 1);
}

/** Return the enabled choices in a stable order for consistent keyboard shortcuts. */
export function enabledChoices(mode: Mode, settings: Settings): Choice[] {
  const ids = mode === 'interval' ? settings.intervalIds : settings.chordIds;
  return choicesFor(mode).filter(c => ids.includes(c.id));
}

/** Choose an item uniformly using a supplied random function for deterministic tests. */
function pick<T>(items: readonly T[], rng: () => number): T {
  if (!items.length) throw new Error('Select at least one answer.');
  return items[Math.floor(rng() * items.length)]!;
}

/** Generate a uniformly chosen quality and a random transposition in a comfortable register.
 * Mixed interval mode includes ascending, descending and simultaneous presentations.
 * Chords are close-position, root-position voicings so quality can be learned consistently. */
export function makeQuestion(mode: Mode, settings: Settings, rng = Math.random): Question {
  const options = enabledChoices(mode, settings);
  const choice = pick(options, rng);
  const root = 48 + Math.floor(rng() * 20); // C3–G4; upper notes remain below G5.
  let presentation: Question['presentation'];
  if (mode === 'interval') {
    presentation = settings.direction === 'mixed'
      ? pick(['ascending', 'descending', 'harmonic'] as const, rng)
      : settings.direction;
  } else {
    presentation = settings.chordPresentation === 'mixed'
      ? pick(['harmonic', 'arpeggiated'] as const, rng)
      : settings.chordPresentation;
  }
  const notes = choice.offsets.map(offset => root + offset);
  if (presentation === 'descending') notes.reverse();
  return { mode, answer: choice.id, notes, presentation, options, instrument: settings.instrument };
}

/** Resolve a stable display label for stored answers. */
export function answerLabel(mode: Mode, id: string): string {
  return choicesFor(mode).find(c => c.id === id)?.label ?? id;
}

export const presentationLabel = (p: Question['presentation']) => ({
  ascending: 'Ascending', descending: 'Descending', harmonic: 'Together', arpeggiated: 'Arpeggiated',
})[p];
