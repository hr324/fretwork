import { nearestSample } from './sampler';

/** FreePats FSBS jazz electric guitar recordings. See public/audio/guitar/ATTRIBUTION.md. */
const GUITAR_SAMPLES = [
  { midi: 48, file: 'C3.mp3' }, { midi: 50, file: 'D3.mp3' },
  { midi: 52, file: 'E3.mp3' }, { midi: 55, file: 'G3.mp3' },
  { midi: 59, file: 'B3.mp3' }, { midi: 61, file: 'Cs4.mp3' },
  { midi: 64, file: 'E4.mp3' }, { midi: 67, file: 'G4.mp3' },
  { midi: 71, file: 'B4.mp3' }, { midi: 74, file: 'D5.mp3' },
  { midi: 77, file: 'F5.mp3' }, { midi: 80, file: 'Gs5.mp3' },
] as const;

/** Cover C3–G5 with recorded notes no more than two semitones from the target. */
export function guitarSample(midi: number) {
  return nearestSample(GUITAR_SAMPLES, midi);
}
