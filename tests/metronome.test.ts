import { afterEach, expect, test, vi } from 'vitest';
import { Metronome } from '../src/audio/metronome';

/** Simulate an audio clock that advances with Vitest's fake timers. */
function audioClock() {
  const origin = Date.now();
  function oscillator() {
    return {type:'sine',frequency:{value:0},connect:vi.fn((node:unknown)=>node),disconnect:vi.fn(),
      start:vi.fn(),stop:vi.fn(),onended:null};
  }
  const oscillators: ReturnType<typeof oscillator>[] = [];
  const ctx = {
    get currentTime() { return (Date.now()-origin)/1000; },
    destination:{},
    resume:vi.fn(async()=>{}),
    close:vi.fn(async()=>{}),
    createGain:()=>({connect:vi.fn((node:unknown)=>node),disconnect:vi.fn(),
      gain:{setTargetAtTime:vi.fn(),setValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()}}),
    createOscillator:()=>{const node=oscillator();oscillators.push(node);return node;},
  };
  vi.stubGlobal('AudioContext',class {constructor(){return ctx;}});
  return {ctx,oscillators};
}

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});

test('metronome schedules stable tempo and accents every fourth beat', async()=>{
  vi.useFakeTimers();
  const {oscillators}=audioClock();
  const metronome=new Metronome();
  const beat=vi.fn();
  await metronome.start(120,55,beat);
  await vi.advanceTimersByTimeAsync(2100);
  expect(beat.mock.calls.map(c=>c[0])).toEqual([0,1,2,3,0]);
  const times=oscillators.map(o=>o.start.mock.calls[0][0] as number);
  expect(times).toHaveLength(5);
  for(let i=1;i<times.length;i++) expect(times[i]-times[i-1]).toBeCloseTo(.5,8);
  expect(oscillators.map(o=>o.frequency.value)).toEqual([1550,1050,1050,1050,1550]);
  metronome.stop();
});

test('changing tempo mid-run changes the next unscheduled beat without dropping the bar count',async()=>{
  vi.useFakeTimers();
  const {oscillators}=audioClock();
  const metronome=new Metronome();
  const beat=vi.fn();
  await metronome.start(60,55,beat);
  await vi.advanceTimersByTimeAsync(200);
  metronome.setTempo(120);
  await vi.advanceTimersByTimeAsync(1000);
  expect(beat.mock.calls.map(c=>c[0])).toEqual([0,1,2]);
  expect(oscillators[1].start.mock.calls[0][0]).toBeCloseTo(.545,8);
  expect(oscillators[2].start.mock.calls[0][0]).toBeCloseTo(1.045,8);
  metronome.stop();
});

test('pause cancels queued audio and callbacks, restart starts a new bar, dispose closes context',async()=>{
  vi.useFakeTimers();
  const {ctx,oscillators}=audioClock();
  const metronome=new Metronome();
  const first=vi.fn(), second=vi.fn();
  await metronome.start(120,55,first);
  metronome.stop();
  await vi.advanceTimersByTimeAsync(1000);
  expect(first).not.toHaveBeenCalled();
  expect(oscillators[0].stop).toHaveBeenCalledTimes(2);
  await metronome.start(120,55,second);
  await vi.advanceTimersByTimeAsync(600);
  expect(second.mock.calls.map(c=>c[0])).toEqual([0,1]);
  metronome.dispose();
  await vi.advanceTimersByTimeAsync(2000);
  expect(second).toHaveBeenCalledTimes(2);
  expect(ctx.close).toHaveBeenCalledTimes(1);
});

test('leaving the screen during audio resume prevents the old metronome from starting',async()=>{
  vi.useFakeTimers();
  const {ctx,oscillators}=audioClock();
  let resume!:()=>void;
  ctx.resume.mockImplementation(()=>new Promise<void>(r=>{resume=r;}));
  const metronome=new Metronome(), beat=vi.fn();
  const starting=metronome.start(80,55,beat);
  metronome.dispose();
  resume();
  await starting;
  await vi.advanceTimersByTimeAsync(1000);
  expect(oscillators).toHaveLength(0);
  expect(beat).not.toHaveBeenCalled();
});
