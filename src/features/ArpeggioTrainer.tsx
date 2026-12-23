import { CHORDS } from '../domain/music';
import {
  ARPEGGIO_STORAGE_KEY, STARTING_STRINGS, defaultArpeggioSettings, drawArpeggio,
  loadArpeggioSettings, arpeggioMatches, type ArpeggioSettings, type ArpeggioPrompt,
} from '../domain/arpeggios';
import { DrillOptions, FretboardDrill, type DrillDefinition } from './FretboardDrill';

const definition: DrillDefinition<ArpeggioSettings, ArpeggioPrompt> = {
  title: 'Arpeggio trainer',
  description: 'Play each arpeggio from its specified root string.',
  storageKey: ARPEGGIO_STORAGE_KEY,
  defaults: defaultArpeggioSettings,
  load: loadArpeggioSettings,
  draw: drawArpeggio,
  matches: arpeggioMatches,
  renderPrompt: prompt => <>
    <h2 id="triad-title">{prompt.root} <span>{CHORDS.find(chord => chord.id === prompt.quality)!.label.toLowerCase()}</span></h2>
    <div className="triad-strings" aria-label="Starting string"><span>{prompt.startingString}</span></div>
    <p className="field-help arpeggio-root-label">Root on {prompt.startingString === 'E' ? 'low E' : prompt.startingString} string</p>
    <p className="triad-inversion">{prompt.direction ?? 'Either direction'}</p>
  </>,
  renderOptions: (settings, change) => <>
    <DrillOptions legend="Arpeggio qualities" options={CHORDS} selected={settings.qualities}
      onChange={qualities => change({qualities})} />
    <DrillOptions legend="Starting strings" options={STARTING_STRINGS.map(id => ({ id, label: id === 'E' ? 'Low E' : id }))}
      selected={settings.startingStrings} onChange={startingStrings => change({startingStrings})} />
  </>,
  renderPromptOption: (settings, change) => <label className={'check-row ' + (settings.specifyDirection ? 'checked' : '')}>
    <input type="checkbox" checked={settings.specifyDirection} onChange={e => change({specifyDirection:e.target.checked})} /> Specify ascending / descending
  </label>,
  help: 'All twelve roots are included. For descending prompts, play down to the root on the specified string.',
};

/** Arpeggios use independent preferences and the same timing controls as triads. */
export function ArpeggioTrainer() {
  return <FretboardDrill definition={definition} />;
}
