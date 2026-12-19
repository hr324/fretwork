import { summarize, type Attempt } from './history';
import { choicesFor, type Mode, type Question } from './music';

export type Period = 'day' | 'week' | 'month' | 'all';
export type PlaybackFilter = Question['presentation'] | 'all';
const DAY_MS = 24 * 60 * 60 * 1000;
const PERIOD_DAYS = { day: 1, week: 7, month: 30 };

/** Apply the same rolling time window and actual playback filter to every statistic. */
export function filterAttempts(attempts: readonly Attempt[], mode: Mode, period: Period,
  playback: PlaybackFilter, now = Date.now()): Attempt[] {
  const cutoff = period === 'all' ? -Infinity : now - PERIOD_DAYS[period] * DAY_MS;
  return attempts.filter(a => a.mode === mode && a.timestamp >= cutoff
    && (playback === 'all' || a.presentation === playback));
}

/** Count actual answers (rows) versus guesses (columns), including correct answers on the diagonal. */
export function confusionMatrix(mode: Mode, attempts: readonly Attempt[]) {
  const matching = attempts.filter(a => a.mode === mode);
  const used = new Set(matching.flatMap(a => [a.answer, a.guess]));
  const choices = choicesFor(mode).filter(c => used.has(c.id));
  const counts = new Map<string, Map<string, number>>();
  for (const { answer, guess } of matching) {
    const row = counts.get(answer) ?? new Map<string, number>();
    row.set(guess, (row.get(guess) ?? 0) + 1);
    counts.set(answer, row);
  }
  const rows = choices.map(actual => {
    const cells = choices.map(guess => counts.get(actual.id)?.get(guess.id) ?? 0);
    return { actual, cells, total: cells.reduce((sum, count) => sum + count, 0) };
  });
  return { choices, rows };
}

/** Divide a session into non-overlapping chronological blocks; the last block can be partial. */
export function sessionTrend(attempts: readonly Attempt[]) {
  const ordered = [...attempts].sort((a, b) => a.timestamp - b.timestamp);
  const blocks = [];
  for (let i = 0; i < ordered.length; i += 10) {
    const group = ordered.slice(i, i + 10);
    blocks.push({ from: i + 1, to: i + group.length, ...summarize(group) });
  }
  return blocks;
}
