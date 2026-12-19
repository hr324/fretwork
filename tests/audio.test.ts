import { afterEach, expect, test, vi } from 'vitest';
import { AudioEngine } from '../src/audio/engine';
import { DEFAULT_SETTINGS, makeQuestion } from '../src/domain/music';

/** Minimal AudioBuffer double for testing recorded-note normalisation and scheduling. */
function buffer(channels: number, length: number, sampleRate: number) {
  const data = Array.from({length:channels}, () => new Float32Array(length).fill(.2));
  return { numberOfChannels: channels, length, sampleRate, getChannelData: (i: number) => data[i],
    copyToChannel: (samples: Float32Array, i: number) => data[i].set(samples) };
}

/** Simulate the Web Audio API while keeping scheduling and cancellation observable. */
function audioFixture() {
  const sources: ReturnType<typeof source>[] = [];
  function source() {
    return { buffer: null, playbackRate: {value:1}, connect: vi.fn((target: unknown) => target), disconnect: vi.fn(),
      start: vi.fn(), stop: vi.fn(), onended: null };
  }
  const gain = () => ({
    gain: { setTargetAtTime: vi.fn(), setValueAtTime: vi.fn(), linearRampToValueAtTime:vi.fn() },
    connect: vi.fn((target: unknown) => target), disconnect:vi.fn(),
  });
  const context = {
    currentTime: 5, sampleRate: 12000, destination: {}, resume: vi.fn(async () => {}),
    createGain: gain,
    createDynamicsCompressor: () => ({threshold:{value:0},ratio:{value:0},connect: vi.fn()}),
    createBuffer: buffer,
    decodeAudioData: vi.fn(async () => buffer(2, 36000, 12000)),
    createBufferSource: () => { const n = source(); sources.push(n); return n; },
  };
  vi.stubGlobal('AudioContext', class { constructor() { return context; } });
  const fetch = vi.fn(async (_url: string) => ({ok: true, arrayBuffer: async() => new ArrayBuffer(1)}));
  vi.stubGlobal('fetch', fetch);
  return { sources, context, fetch };
}

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

test('recordings are loaded locally, cached, transposed and scheduled, then replayed without new downloads', async () => {
  vi.useFakeTimers();
  const {sources, fetch, context} = audioFixture();
  const engine = new AudioEngine();
  const q = makeQuestion('interval', {...DEFAULT_SETTINGS,intervalIds:['3']}, () => 0);
  q.notes = [49, 52]; // Both are a semitone above their respective recorded notes.
  const ended = vi.fn();
  await engine.play(q, 65, ended);
  expect(fetch.mock.calls.map(c=>c[0])).toEqual(['/audio/piano/C3.mp3','/audio/piano/Ds3.mp3']);
  expect(sources.map(s=>s.playbackRate.value)).toEqual([2**(1/12),2**(1/12)]);
  expect(sources[0].start).toHaveBeenCalledWith(5.045);
  expect(context.decodeAudioData).toHaveBeenCalledTimes(2);
  await engine.play(q, 65, ended);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(sources[0].stop).toHaveBeenCalledTimes(2); // Scheduled stop, then cancelled replay.
  await vi.advanceTimersByTimeAsync(2000);
  expect(ended).toHaveBeenCalledTimes(1);
});

test('stopping during a pending sample load prevents the old question from playing', async () => {
  vi.useFakeTimers();
  const {sources, context} = audioFixture();
  let resolve!: (value: ReturnType<typeof buffer>)=>void;
  context.decodeAudioData.mockImplementation(()=>new Promise(r=>{resolve=r}));
  const q = makeQuestion('interval',{...DEFAULT_SETTINGS,intervalIds:['0'],direction:'harmonic'},()=>0);
  const engine = new AudioEngine();
  const ended = vi.fn();
  const playing = engine.play(q,65,ended);
  await vi.waitFor(()=>expect(context.decodeAudioData).toHaveBeenCalled());
  engine.stop();
  resolve(buffer(2,36000,12000));
  await playing;
  expect(sources).toHaveLength(0);
  expect(ended).not.toHaveBeenCalled();
});


test('guitar uses separate recordings and shares its own cache across replays', async () => {
  vi.useFakeTimers();
  const {sources, fetch, context} = audioFixture();
  const engine = new AudioEngine();
  const question = makeQuestion('interval', {...DEFAULT_SETTINGS, intervalIds:['2']}, () => 0);
  question.notes = [48, 50];
  await engine.play(question, 65, vi.fn());
  const guitar = {...question, instrument: 'guitar' as const};
  await engine.play(guitar, 65, vi.fn());
  expect(fetch.mock.calls.map(c => c[0])).toEqual([
    '/audio/piano/C3.mp3', '/audio/piano/Ds3.mp3',
    '/audio/guitar/C3.mp3', '/audio/guitar/D3.mp3',
  ]);
  expect(sources.slice(-2).map(s => s.playbackRate.value)).toEqual([1, 1]);
  expect(context.decodeAudioData).toHaveBeenCalledTimes(4);
  await engine.play(guitar, 65, vi.fn());
  expect(fetch).toHaveBeenCalledTimes(4);
  engine.stop();
});

test('failed guitar sample downloads can be retried, rather than caching an error', async () => {
  vi.useFakeTimers();
  const {fetch} = audioFixture();
  const engine = new AudioEngine();
  const guitar = makeQuestion('interval', {...DEFAULT_SETTINGS, instrument:'guitar', intervalIds:['0'], direction:'harmonic'}, () => 0);
  fetch.mockResolvedValueOnce({ok:false, arrayBuffer:async () => new ArrayBuffer(1)});
  await expect(engine.play(guitar, 65, vi.fn())).rejects.toThrow('Sample unavailable');
  await expect(engine.play(guitar, 65, vi.fn())).resolves.toBeUndefined();
  expect(fetch).toHaveBeenCalledTimes(2);
  engine.stop();
});
