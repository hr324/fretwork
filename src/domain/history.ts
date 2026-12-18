import { choicesFor, DEFAULT_SETTINGS, type Mode, type Settings, type Question } from './music';

export interface Attempt {
  id: string;
  timestamp: number;
  sessionId: string;
  mode: Mode;
  answer: string;
  guess: string;
  instrument: Question['instrument'];
  presentation: Question['presentation'];
}

export interface PracticeData {
  version: 1;
  settings: Settings;
  attempts: Attempt[];
}
export const STORAGE_KEY = 'fretwork.practice.v1';
export const emptyData = (): PracticeData => ({
  version: 1,
  settings: { ...DEFAULT_SETTINGS, intervalIds: [...DEFAULT_SETTINGS.intervalIds], chordIds: [...DEFAULT_SETTINGS.chordIds] },
  attempts: [],
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Merge saved preferences with safe defaults, discarding unknown choices. */
function parseSettings(value: unknown): Settings {
  if (!isObject(value)) return emptyData().settings;
  const ids = (mode: Mode, input: unknown, fallback: string[]) =>
    Array.isArray(input) ? choicesFor(mode).filter(c => input.includes(c.id)).map(c => c.id) : fallback;
  return {
    intervalIds: ids('interval', value.intervalIds, [...DEFAULT_SETTINGS.intervalIds]),
    chordIds: ids('chord', value.chordIds, [...DEFAULT_SETTINGS.chordIds]),
    direction: ['ascending', 'descending', 'harmonic', 'mixed'].includes(String(value.direction))
      ? value.direction as Settings['direction'] : DEFAULT_SETTINGS.direction,
    chordPresentation: ['harmonic', 'arpeggiated', 'mixed'].includes(String(value.chordPresentation))
      ? value.chordPresentation as Settings['chordPresentation'] : DEFAULT_SETTINGS.chordPresentation,
    instrument: value.instrument === 'guitar' ? 'guitar' : 'piano',
    volume: typeof value.volume === 'number' && Number.isFinite(value.volume)
      ? Math.min(100, Math.max(0, value.volume)) : DEFAULT_SETTINGS.volume,
  };
}

/** Validate stored attempts rather than trusting browser storage blindly. */
function validAttempt(value: unknown): value is Attempt {
  if (!isObject(value) || (value.mode !== 'interval' && value.mode !== 'chord')) return false;
  const choices = choicesFor(value.mode);
  return typeof value.id === 'string' && typeof value.sessionId === 'string'
    && typeof value.timestamp === 'number' && Number.isFinite(value.timestamp)
    && choices.some(c => c.id === value.answer) && choices.some(c => c.id === value.guess)
    && ['piano', 'guitar'].includes(String(value.instrument))
    && (value.mode === 'interval' ? ['ascending', 'descending', 'harmonic'] : ['harmonic', 'arpeggiated'])
      .includes(String(value.presentation));
}

/** Parse one versioned data record. Unsupported/corrupt files are not silently accepted. */
export function parseData(raw: string): PracticeData {
  const value: unknown = JSON.parse(raw);
  if (!isObject(value) || value.version !== 1 || !Array.isArray(value.attempts)) {
    throw new Error('Unsupported practice data format.');
  }
  return { version: 1, settings: parseSettings(value.settings), attempts: value.attempts.filter(validAttempt) };
}

/** Load local progress, reporting read failures separately to avoid overwriting old data. */
export function loadData(storage: Pick<Storage, 'getItem'>): { data: PracticeData; error: string | null } {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    return { data: raw ? parseData(raw) : emptyData(), error: null };
  } catch {
    return { data: emptyData(), error: 'Saved data could not be read. Existing browser data will not be overwritten.' };
  }
}

/** Store the entire small, versioned record locally. No network is used. */
export function saveData(storage: Pick<Storage, 'setItem'>, data: PracticeData): void {
  storage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function summarize(attempts: readonly Attempt[]) {
  const correct = attempts.filter(a => a.answer === a.guess).length;
  return { total: attempts.length, correct, accuracy: attempts.length ? Math.round(100 * correct / attempts.length) : null };
}

export function breakdown(mode: Mode, attempts: readonly Attempt[]) {
  return choicesFor(mode).map(choice => ({
    ...choice, ...summarize(attempts.filter(a => a.mode === mode && a.answer === choice.id)),
  }));
}

/** Group history by session rather than by calendar day, keeping the latest first. */
export function sessions(attempts: readonly Attempt[]) {
  const grouped = new Map<string, Attempt[]>();
  for (const a of attempts) {
    const group = grouped.get(a.sessionId) ?? [];
    group.push(a);
    grouped.set(a.sessionId, group);
  }
  return [...grouped.entries()].map(([id, group]) => ({
    id, mode: group[0].mode, instrument: group[0].instrument,
    timestamp: Math.max(...group.map(a => a.timestamp)), ...summarize(group),
  })).sort((a, b) => b.timestamp - a.timestamp);
}
