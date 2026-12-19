import type { Instrument } from '../domain/music';

interface Sample {
  readonly midi: number;
  readonly file: string;
}

/** Select the closest recording, then calculate the equal-tempered playback rate. */
export function nearestSample(samples: readonly Sample[], midi: number) {
  const nearest = samples.reduce((best, sample) =>
    Math.abs(sample.midi - midi) < Math.abs(best.midi - midi) ? sample : best);
  return { ...nearest, rate: 2 ** ((midi - nearest.midi) / 12) };
}

/** Load a bundled recording locally and retain the useful attack and sustain in memory. */
export async function loadSample(context: AudioContext, instrument: Instrument, file: string): Promise<AudioBuffer> {
  const response = await fetch('/audio/' + instrument + '/' + file);
  if (!response.ok) throw new Error('Sample unavailable: ' + instrument + '/' + file);
  const decoded = await context.decodeAudioData(await response.arrayBuffer());
  const length = Math.min(decoded.length, Math.ceil(decoded.sampleRate * 2.5));
  const buffer = context.createBuffer(decoded.numberOfChannels, length, decoded.sampleRate);
  // Normalise peaks without altering the recorded waveform or decay.
  let peak = 0;
  for (let c = 0; c < decoded.numberOfChannels; c++) {
    const source = decoded.getChannelData(c);
    for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(source[i]));
  }
  if (!Number.isFinite(peak) || peak < 0.001) throw new Error('Invalid sample: ' + instrument + '/' + file);
  const gain = 0.6 / peak;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const source = decoded.getChannelData(c);
    const target = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) target[i] = source[i] * gain;
  }
  return buffer;
}
