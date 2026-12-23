import { expect, test } from 'vitest';
import {
  ARPEGGIO_STORAGE_KEY, DIRECTIONS, STARTING_STRINGS, arpeggioMatches, defaultArpeggioSettings,
  drawArpeggio, loadArpeggioSettings, type ArpeggioPrompt,
} from '../src/domain/arpeggios';
import { CHORDS } from '../src/domain/music';
import { BEAT_COUNTS, ROOTS, drillBeat, nextPrompt, type DrillPractice } from '../src/domain/drill';
import { TRIAD_STORAGE_KEY, defaultTriadSettings, loadTriadSettings } from '../src/domain/triads';
import { STORAGE_KEY, emptyData, loadData } from '../src/domain/history';

test('defaults are manual with unrestricted direction, all nine qualities and only E, A and D', () => {
  const settings = defaultArpeggioSettings();
  expect(settings).toMatchObject({ automatic: false, specifyDirection: false, bpm: 80, startingStrings: ['E','A','D'] });
  expect(settings.qualities).toEqual(CHORDS.map(chord => chord.id));
  expect(drawArpeggio(settings, undefined, 0)).toEqual({ root: 'C', quality: 'major', startingString: 'E', direction: null });
});

test('every combination is equally reachable, including both optional directions', () => {
  for (const specifyDirection of [false, true]) {
    const settings = { ...defaultArpeggioSettings(), specifyDirection };
    const count = ROOTS.length * CHORDS.length * STARTING_STRINGS.length * (specifyDirection ? DIRECTIONS.length : 1);
    const prompts = Array.from({ length: count }, (_, i) => drawArpeggio(settings, undefined, (i + 0.5) / count));
    expect(new Set(prompts.map(p => JSON.stringify(p))).size).toBe(count);
    expect(new Set(prompts.map(p => p.root))).toEqual(new Set(ROOTS));
    expect(new Set(prompts.map(p => p.quality))).toEqual(new Set(settings.qualities));
    expect(new Set(prompts.map(p => p.startingString))).toEqual(new Set(STARTING_STRINGS));
    expect(new Set(prompts.map(p => p.direction))).toEqual(new Set(specifyDirection ? DIRECTIONS : [null]));
  }
});

test('filters are respected and identical consecutive prompts are excluded even with one selected quality and string', () => {
  const settings = { ...defaultArpeggioSettings(), qualities: ['halfdim'], startingStrings: ['D'] as ['D'] };
  let prompt = drawArpeggio(settings, undefined, 0);
  for (let i = 0; i < 40; i++) {
    const next = drawArpeggio(settings, prompt, i / 40);
    expect(next).toMatchObject({ quality: 'halfdim', startingString: 'D', direction: null });
    expect(next).not.toEqual(prompt);
    expect(arpeggioMatches(next, settings)).toBe(true);
    prompt = next;
  }
  expect(arpeggioMatches(prompt, { ...settings, specifyDirection: true })).toBe(false);
  expect(arpeggioMatches(prompt, { ...settings, startingStrings: ['A'] })).toBe(false);
  expect(arpeggioMatches(prompt, { ...settings, qualities: ['maj7'] })).toBe(false);
});

test('direction toggling changes prompt eligibility in both directions', () => {
  const settings = defaultArpeggioSettings();
  const unrestricted = drawArpeggio(settings, undefined, 0);
  const directed = drawArpeggio({ ...settings, specifyDirection: true }, unrestricted, 0);
  expect(directed.direction).toBe('Ascending');
  expect(arpeggioMatches(directed, settings)).toBe(false);
  expect(arpeggioMatches(unrestricted, { ...settings, specifyDirection: true })).toBe(false);
});

test('manual beat progression is independent of Next; automatic advancement happens after the selected beat count', () => {
  const settings = defaultArpeggioSettings();
  const initial: DrillPractice<ArpeggioPrompt> = { prompt: drawArpeggio(settings, undefined, 0), number: 1, beat: -1, beatInPrompt: 0 };
  let state = initial;
  for (let i = 0; i < 40; i++) state = drillBeat(state, settings, drawArpeggio, i % 4, 0);
  expect(state).toMatchObject({ prompt: initial.prompt, number: 1, beat: 3, beatInPrompt: 0 });
  expect(nextPrompt(state, settings, drawArpeggio, 0)).toMatchObject({ number: 2, beat: 3, beatInPrompt: 0 });
  for (const beatsPerPrompt of BEAT_COUNTS) {
    const automatic = { ...settings, automatic: true, beatsPerPrompt };
    state = initial;
    for (let i = 0; i < beatsPerPrompt; i++) state = drillBeat(state, automatic, drawArpeggio, i % 4, 0);
    expect(state).toMatchObject({ prompt: initial.prompt, number: 1, beatInPrompt: beatsPerPrompt });
    state = drillBeat(state, automatic, drawArpeggio, 0, 0);
    expect(state).toMatchObject({ number: 2, beat: 0, beatInPrompt: 1 });
    expect(state.prompt).not.toEqual(initial.prompt);
    state = nextPrompt(state, automatic, drawArpeggio, 0);
    expect(state.beatInPrompt).toBe(0);
  }
});

test('saved settings are validated, including malformed and empty selections; prior stores stay intact', () => {
  const history = emptyData();
  const triads = { ...defaultTriadSettings(), bpm: 115, specifyInversion: true };
  const store = new Map([
    [STORAGE_KEY, JSON.stringify(history)],
    [TRIAD_STORAGE_KEY, JSON.stringify(triads)],
    [ARPEGGIO_STORAGE_KEY, JSON.stringify({
      qualities: ['maj7','maj7','invalid'], startingStrings: ['D','G','D'], specifyDirection: true, bpm: 500,
      volume: -10, automatic: true, beatsPerPrompt: 8,
    })],
  ]);
  const storage = { getItem: (key: string) => store.get(key) ?? null };
  expect(loadArpeggioSettings(storage)).toEqual({
    qualities: ['maj7'], startingStrings: ['D'], specifyDirection: true, bpm: 240, volume: 0, automatic: true, beatsPerPrompt: 8,
  });
  expect(loadTriadSettings(storage)).toEqual(triads);
  expect(loadData(storage).data).toEqual(history);
  expect(store.get(STORAGE_KEY)).toBe(JSON.stringify(history));
  expect(store.get(TRIAD_STORAGE_KEY)).toBe(JSON.stringify(triads));
  for (const raw of ['{bad', 'null', '{}', '{"qualities":[],"startingStrings":["G"],"beatsPerPrompt":5}']) {
    expect(loadArpeggioSettings({ getItem: () => raw })).toEqual(defaultArpeggioSettings());
  }
});
