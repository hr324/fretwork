import { expect, test } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ArpeggioTrainer } from '../src/features/ArpeggioTrainer';
import { TriadTrainer } from '../src/features/TriadTrainer';
import { App } from '../src/App';

test('the arpeggio trainer renders the default controls and all supported qualities', () => {
  const html = renderToStaticMarkup(<ArpeggioTrainer />);
  expect(html).toContain('<h1>Arpeggio trainer</h1>');
  expect(html).toContain('Either direction');
  expect(html).toContain('Specify ascending / descending');
  expect(html).toContain('Starting strings');
  expect(html).toContain('Half-diminished 7th');
  expect(html).toContain('Start metronome');
  expect(html).toContain('Tap tempo');
  expect(html).not.toContain('Specify inversion');
  expect(html.match(/type="checkbox"/g)).toHaveLength(14);
});

test('the triad trainer retains inversion prompts and adjacency options after sharing the UI', () => {
  const html = renderToStaticMarkup(<TriadTrainer />);
  expect(html).toContain('<h1>Triad trainer</h1>');
  expect(html).toContain('All three inversions');
  expect(html).toContain('Specify inversion');
  expect(html).toContain('String sets');
  expect(html).toContain('Start metronome');
  expect(html).not.toContain('Specify ascending / descending');
  expect(html.match(/type="checkbox"/g)).toHaveLength(8);
});

test('both trainers appear in the application navigation', () => {
  const html = renderToStaticMarkup(<App />);
  expect(html).toContain('Triad trainer');
  expect(html).toContain('Arpeggio trainer');
  expect(html).toContain('v0.4.0');
});
