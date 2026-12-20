import { expect, test } from 'vitest';
import {
  BEAT_COUNTS, INVERSIONS, QUALITIES, ROOTS, STRING_SETS, TRIAD_STORAGE_KEY,
  clampBpm, defaultTriadSettings, drawTriad, loadTriadSettings, nextTriad, promptMatches,
  tapTempo, triadBeat, type TriadPractice,
} from '../src/domain/triads';
import { STORAGE_KEY, emptyData, loadData } from '../src/domain/history';

test('default drill is manual, covers both qualities and the top two string sets', () => {
  const settings = defaultTriadSettings();
  expect(settings).toMatchObject({automatic:false, specifyInversion:false, stringSets:['DGB','GBe'], qualities:['major','minor']});
  expect(drawTriad(settings, undefined, 0)).toEqual({root:'C',quality:'major',stringSet:'DGB',inversion:null});
});

test('all roots, enabled qualities, string sets and inversions are reachable', () => {
  const settings = { ...defaultTriadSettings(), stringSets: STRING_SETS.map(s => s.id),
    qualities: [...QUALITIES], specifyInversion:true };
  const count = ROOTS.length * QUALITIES.length * STRING_SETS.length * INVERSIONS.length;
  const prompts = Array.from({length:count}, (_, i) => drawTriad(settings, undefined, (i+.5)/count));
  expect(new Set(prompts.map(p=>JSON.stringify(p))).size).toBe(count);
  expect(new Set(prompts.map(p=>p.root))).toEqual(new Set(ROOTS));
  expect(new Set(prompts.map(p=>p.inversion))).toEqual(new Set(INVERSIONS));
});

test('filters and inversion setting apply, and next never repeats the same full prompt', () => {
  const settings = {...defaultTriadSettings(), stringSets:['ADG'] as const, qualities:['minor'] as const};
  const config = {...settings,stringSets:[...settings.stringSets],qualities:[...settings.qualities]};
  const first = drawTriad(config, undefined, 0);
  const second = drawTriad(config, first, 0);
  expect(first).toMatchObject({root:'C',quality:'minor',stringSet:'ADG',inversion:null});
  expect(second).toMatchObject({root:'C♯',quality:'minor',stringSet:'ADG',inversion:null});
  expect(promptMatches(first, config)).toBe(true);
  expect(promptMatches(first, {...config,specifyInversion:true})).toBe(false);
  expect(promptMatches(first, defaultTriadSettings())).toBe(false);
});

test('manual mode never auto-advances; Next preserves the metronome beat', () => {
  const settings = defaultTriadSettings();
  const initial: TriadPractice = {prompt:drawTriad(settings,undefined,0),number:1,beatInPrompt:0,beat:-1};
  let state = initial;
  for (let i=0;i<40;i++) state = triadBeat(state, settings, i%4, 0);
  expect(state).toMatchObject({prompt:initial.prompt,number:1,beatInPrompt:0,beat:3});
  const next = nextTriad(state, settings, 0);
  expect(next.number).toBe(2);
  expect(next.prompt).not.toEqual(initial.prompt);
  expect(next.beat).toBe(3);
});

test('automatic mode advances exactly on beat N+1 and restarts count after a manual skip', () => {
  for (const beatsPerPrompt of BEAT_COUNTS) {
    const settings = {...defaultTriadSettings(), automatic:true, beatsPerPrompt};
    const initial: TriadPractice = {prompt:drawTriad(settings,undefined,0),number:1,beatInPrompt:0,beat:-1};
    let state = initial;
    for (let i=0;i<beatsPerPrompt;i++) state = triadBeat(state, settings, i%4, 0);
    expect(state).toMatchObject({prompt:initial.prompt,number:1,beatInPrompt:beatsPerPrompt});
    state = triadBeat(state, settings, 0, 0);
    expect(state).toMatchObject({number:2,beat:0,beatInPrompt:1});
    expect(state.prompt).not.toEqual(initial.prompt);
    state = nextTriad(state,settings,0);
    expect(state.beatInPrompt).toBe(0);
    expect(triadBeat(state,settings,1,0)).toMatchObject({number:3,beatInPrompt:1});
  }
});

test('tap tempo averages recent taps, clamps tempo and resets after a long gap', () => {
  expect(tapTempo([], 0)).toEqual({taps:[0],bpm:null});
  expect(tapTempo([0],500).bpm).toBe(120);
  expect(tapTempo([0,500,1000],1500).bpm).toBe(120);
  expect(tapTempo([0,500,1000,1500,2000],2500).taps).toEqual([500,1000,1500,2000,2500]);
  expect(tapTempo([0,500],4000)).toEqual({taps:[4000],bpm:null});
  expect(clampBpm(500)).toBe(240);
  expect(clampBpm(1)).toBe(30);
  expect(clampBpm(NaN)).toBe(80);
});

test('triad settings are validated and stored independently of old ear-training history', () => {
  const old = emptyData();
  const store = new Map([[STORAGE_KEY,JSON.stringify(old)], [TRIAD_STORAGE_KEY,JSON.stringify({
    stringSets:['DGB','invalid'], qualities:['minor'], bpm:105, volume:200, automatic:true,
    specifyInversion:true, beatsPerPrompt:8,
  })]]);
  const storage = {getItem:(key:string)=>store.get(key)??null};
  expect(loadTriadSettings(storage)).toEqual({stringSets:['DGB'],qualities:['minor'],bpm:105,volume:100,
    automatic:true,specifyInversion:true,beatsPerPrompt:8});
  expect(loadData(storage).data).toEqual(old);
  expect(store.get(STORAGE_KEY)).toBe(JSON.stringify(old));
  expect(loadTriadSettings({getItem:()=>'{broken'})).toEqual(defaultTriadSettings());
  expect(loadTriadSettings({getItem:()=>JSON.stringify({stringSets:[],qualities:[],beatsPerPrompt:7})})).toEqual(defaultTriadSettings());
});
