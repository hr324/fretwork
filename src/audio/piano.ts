import { nearestSample } from './sampler';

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

/** Pick the nearest recording and pitch-shift by at most a semitone in the exercise range. */
export function pianoSample(midi: number) {
  return nearestSample(PIANO_SAMPLES, midi);
}
