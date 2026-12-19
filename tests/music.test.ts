import { describe, expect, test } from 'vitest';
import { CHORDS, DEFAULT_SETTINGS, INTERVALS, frequency, makeQuestion, noteName } from '../src/domain/music';
import { noteSchedule } from '../src/audio/engine';
import { pianoSample } from '../src/audio/piano';
import { guitarSample } from '../src/audio/guitar';

describe('music and question generation', () => {
  test('all thirteen interval distances are represented', () => {
    expect(INTERVALS.map(c => c.offsets[1])).toEqual(Array.from({length:13},(_,i)=>i));
  });
  test('each interval presentation uses the correct note distances and ordering', () => {
    for (const direction of ['ascending','descending','harmonic'] as const) {
      for (const c of INTERVALS) {
        const q = makeQuestion('interval', {...DEFAULT_SETTINGS, intervalIds:[c.id],direction},()=>0.4);
        expect(q.answer).toBe(c.id);
        expect(q.notes[1]-q.notes[0]).toBe(direction==='descending'&&c.id!=='0'?-Number(c.id):Number(c.id));
        expect(q.presentation).toBe(direction);
        expect(q.options.map(o=>o.id)).toEqual([c.id]);
      }
    }
  });
  test('mixed chooses all interval presentations and both chord presentations', () => {
    const generate = (mode: 'interval'|'chord', value: number) => makeQuestion(mode, {...DEFAULT_SETTINGS,direction:'mixed',chordPresentation:'mixed'},()=>value);
    expect([0.1,0.45,0.9].map(v=>generate('interval',v).presentation)).toEqual(['ascending','descending','harmonic']);
    expect([0.1,0.9].map(v=>generate('chord',v).presentation)).toEqual(['harmonic','arpeggiated']);
  });
  test('all chord qualities produce the declared voicing', () => {
    const expected = [[0,4,7],[0,3,7],[0,3,6],[0,4,8],[0,4,7,11],[0,3,7,10],[0,4,7,10],[0,3,6,10],[0,3,6,9]];
    CHORDS.forEach((c,i)=>{
      const q=makeQuestion('chord',{...DEFAULT_SETTINGS,chordIds:[c.id]},()=>0.3);
      expect(q.notes.map(n=>n-q.notes[0])).toEqual(expected[i]);
    });
  });
  test('random root and answer vary but stay in bounds', () => {
    const settings={...DEFAULT_SETTINGS,intervalIds:INTERVALS.map(c=>c.id)};
    const low=makeQuestion('interval',settings,()=>0);
    const high=makeQuestion('interval',settings,()=>0.999);
    expect(low.notes).toEqual([48,48]);
    expect(high.notes).toEqual([67,79]);
  });
  test('empty choices are rejected; pitch conversion and display are exact', () => {
    expect(()=>makeQuestion('interval',{...DEFAULT_SETTINGS,intervalIds:[]})).toThrow();
    expect(frequency(69)).toBe(440);
    expect(frequency(57)).toBe(220);
    expect(noteName(60)).toBe('C4');
  });
});

describe('audio scheduling and recorded instruments', () => {
  test('together notes align; melodic notes are separated; harmonic unison does not double volume', () => {
    const settings={...DEFAULT_SETTINGS,intervalIds:['7']};
    expect(noteSchedule(makeQuestion('interval',{...settings,direction:'harmonic'},()=>0)).map(n=>n.offset)).toEqual([0,0]);
    expect(noteSchedule(makeQuestion('interval',{...settings,direction:'ascending'},()=>0)).map(n=>n.offset)).toEqual([0,0.73]);
    expect(noteSchedule(makeQuestion('interval',{...settings,intervalIds:['0'],direction:'harmonic'},()=>0))).toHaveLength(1);
    expect(noteSchedule(makeQuestion('chord',{...DEFAULT_SETTINGS,chordIds:['maj7'],chordPresentation:'arpeggiated'},()=>0)).map(n=>n.offset)).toEqual([0,.42,.84,1.26]);
  });
  test('recorded guitar covers the entire exercise range, with at most two semitones of transposition', () => {
    for (let midi = 48; midi <= 79; midi++) {
      const sample = guitarSample(midi);
      expect(Math.abs(sample.midi - midi)).toBeLessThanOrEqual(2);
      expect(frequency(sample.midi) * sample.rate).toBeCloseTo(frequency(midi), 8);
    }
    expect(guitarSample(64)).toEqual({ midi: 64, file: 'E4.mp3', rate: 1 });
  });
  test('recorded piano covers the entire exercise range with at most a semitone shift', () => {
    for (let midi = 48; midi <= 79; midi++) {
      const sample = pianoSample(midi);
      expect(Math.abs(sample.midi - midi)).toBeLessThanOrEqual(1);
      expect(frequency(sample.midi) * sample.rate).toBeCloseTo(frequency(midi), 8);
    }
    expect(pianoSample(60)).toEqual({ midi: 60, file: 'C4.mp3', rate: 1 });
  });
});
