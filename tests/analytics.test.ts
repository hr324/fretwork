import { expect, test } from 'vitest';
import { confusionMatrix, filterAttempts, sessionTrend } from '../src/domain/analytics';
import { emptyData, loadData, saveData, STORAGE_KEY, type Attempt } from '../src/domain/history';

const DAY = 86400000;
const now = Date.UTC(2026, 11, 19, 12);
const base: Attempt = {
  id: 'a', sessionId: 'session', timestamp: now, mode: 'chord', answer: 'min7',
  guess: 'min7', instrument: 'piano', presentation: 'arpeggiated',
};

/** Use a version-1 history record with the exact schema from the initial release. */
test('old browser history survives new analytics and a save round trip unchanged', () => {
  const original = { ...emptyData(), attempts: [
    base, { ...base, id: 'b', answer: 'halfdim', guess: 'dim7', timestamp: now - DAY * 3 },
  ] };
  const key = 'fretwork.practice.v1';
  expect(STORAGE_KEY).toBe(key);
  const storage = new Map([[key, JSON.stringify(original)]]);
  const loaded = loadData({getItem: k => storage.get(k) ?? null});
  expect(loaded.error).toBeNull();
  const selected = filterAttempts(loaded.data.attempts, 'chord', 'day', 'all', now);
  expect(selected).toEqual([base]);
  expect(confusionMatrix('chord', loaded.data.attempts).rows).toHaveLength(3);
  saveData({setItem: (k, v) => storage.set(k, v)}, loaded.data);
  expect(JSON.parse(storage.get(key)!)).toEqual(original);
});

test('time filters use inclusive rolling boundaries, exercise type and actual playback', () => {
  const records: Attempt[] = [
    base,
    {...base,id:'day',timestamp:now-DAY},
    {...base,id:'older-day',timestamp:now-DAY-1},
    {...base,id:'week',timestamp:now-7*DAY,presentation:'harmonic'},
    {...base,id:'month',timestamp:now-30*DAY},
    {...base,id:'older-month',timestamp:now-30*DAY-1},
    {...base,id:'interval',mode:'interval',answer:'3',guess:'3',presentation:'ascending'},
  ];
  const ids = (period: 'day'|'week'|'month'|'all') => filterAttempts(records,'chord',period,'all',now).map(a => a.id);
  expect(ids('day')).toEqual(['a','day']);
  expect(ids('week')).toEqual(['a','day','older-day','week']);
  expect(ids('month')).toEqual(['a','day','older-day','week','month']);
  expect(ids('all')).toHaveLength(6);
  expect(filterAttempts(records,'chord','week','harmonic',now).map(a=>a.id)).toEqual(['week']);
  expect(filterAttempts(records,'interval','day','ascending',now).map(a=>a.id)).toEqual(['interval']);
});

test('confusion rows represent actual qualities, guesses form columns, zero observations stay empty', () => {
  const records = [base,{...base,id:'b',guess:'halfdim'},{...base,id:'c',guess:'halfdim'},
    {...base,id:'d',answer:'halfdim',guess:'min7'},{...base,id:'e',mode:'interval' as const,answer:'3',guess:'4'}];
  const matrix = confusionMatrix('chord', records);
  expect(matrix.choices.map(c => c.id)).toEqual(['min7','halfdim']);
  expect(matrix.rows.map(r=>({cells:r.cells,total:r.total}))).toEqual([
    {cells:[1,2],total:3},{cells:[1,0],total:1},
  ]);
  expect(confusionMatrix('chord', []).rows).toEqual([]);
});

test('session trend sorts chronologically and keeps partial final blocks separate', () => {
  const records = Array.from({length:23}, (_, i) => ({
    ...base, id: String(i), timestamp: now+i, guess: i<10 ? 'dom7' : 'min7',
  })).reverse();
  const trend = sessionTrend(records);
  expect(trend).toEqual([
    {from:1,to:10,total:10,correct:0,accuracy:0},
    {from:11,to:20,total:10,correct:10,accuracy:100},
    {from:21,to:23,total:3,correct:3,accuracy:100},
  ]);
  expect(records[0].id).toBe('22');
  expect(sessionTrend([])).toEqual([]);
});
