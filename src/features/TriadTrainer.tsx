import {
  QUALITIES, STRING_SETS, TRIAD_STORAGE_KEY, defaultTriadSettings, drawTriad, loadTriadSettings, promptMatches,
  type TriadPrompt, type TriadSettings,
} from '../domain/triads';
import { DrillOptions, FretboardDrill, type DrillDefinition } from './FretboardDrill';

const definition: DrillDefinition<TriadSettings, TriadPrompt> = {
  title: 'Triad trainer',
  description: 'Find each chord on the specified strings.',
  storageKey: TRIAD_STORAGE_KEY,
  defaults: defaultTriadSettings,
  load: loadTriadSettings,
  draw: drawTriad,
  matches: promptMatches,
  renderPrompt: prompt => <>
    <h2 id="triad-title">{prompt.root} <span>{prompt.quality}</span></h2>
    <div className="triad-strings" aria-label="String set">
      {STRING_SETS.find(set => set.id === prompt.stringSet)!.strings.map(s => <span key={s}>{s}</span>)}
    </div>
    <p className="triad-inversion">{prompt.inversion ?? 'All three inversions'}</p>
  </>,
  renderOptions: (settings, change) => <>
    <DrillOptions legend="Chord qualities" options={QUALITIES.map(id => ({ id, label: id === 'major' ? 'Major' : 'Minor' }))}
      selected={settings.qualities} onChange={qualities => change({qualities})} />
    <DrillOptions legend="String sets" options={STRING_SETS.map(set => ({ id: set.id, label: set.strings.join(' – ') }))}
      selected={settings.stringSets} onChange={stringSets => change({stringSets})} />
  </>,
  renderPromptOption: (settings, change) => <label className={'check-row ' + (settings.specifyInversion ? 'checked' : '')}>
    <input type="checkbox" checked={settings.specifyInversion} onChange={e => change({specifyInversion:e.target.checked})} /> Specify inversion
  </label>,
  help: 'All twelve roots are included. Keep at least one chord quality and string set selected.',
};

/** Triads use the shared drill controls with string-set and inversion prompts. */
export function TriadTrainer() {
  return <FretboardDrill definition={definition} />;
}
