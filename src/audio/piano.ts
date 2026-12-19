/** Real Salamander Grand Piano recordings, spaced every three semitones (C3–F#5).
 * See public/audio/piano/ATTRIBUTION.md for the source and sample licence. */
const PIANO_SAMPLES = [
  { midi: 48, file: 'C3.mp3' }, { midi: 51, file: 'Ds3.mp3' },
  { midi: 54, file: 'Fs3.mp3' }, { midi: 57, file: 'A3.mp3' },
  { midi: 60, file: 'C4.mp3' }, { midi: 63, file: 'Ds4.mp3' },
  { midi: 66, file: 'Fs4.mp3' }, { midi: 69, file: 'A4.mp3' },
  { midi: 72, file: 'C5.mp3' }, { midi: 75, file: 'Ds5.mp3' },
  { midi: 78, file: 'Fs5.mp3' },
] as const;

/** Pick the nearest recorded note and pitch-shift by at most a semitone in the exercise range. */
export function pianoSample(midi: number) {
  const nearest = PIANO_SAMPLES.reduce((best, sample) =>
    Math.abs(sample.midi - midi) < Math.abs(best.midi - midi) ? sample : best);
  return { ...nearest, rate: 2 ** ((midi - nearest.midi) / 12) };
}

/** Load from the local server only, then keep just the useful attack and sustain in memory. */
export async function loadPianoSample(context: AudioContext, file: string): Promise<AudioBuffer> {
  const response = await fetch('/audio/piano/' + file);
  if (!response.ok) throw new Error('Piano sample unavailable: ' + file);
  const decoded = await context.decodeAudioData(await response.arrayBuffer());
  const length = Math.min(decoded.length, Math.ceil(decoded.sampleRate * 2.5));
  const buffer = context.createBuffer(decoded.numberOfChannels, length, decoded.sampleRate);
  // Normalise peaks across pitches without altering the attack or decay characteristics.
  let peak = 0;
  for (let c = 0; c < decoded.numberOfChannels; c++) {
    const source = decoded.getChannelData(c);
    for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(source[i]));
  }
  if (!Number.isFinite(peak) || peak < 0.001) throw new Error('Invalid piano sample: ' + file);
  const gain = 0.6 / peak;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const source = decoded.getChannelData(c);
    const target = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) target[i] = source[i] * gain;
  }
  return buffer;
}
