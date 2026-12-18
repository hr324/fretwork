import { choicesFor, enabledChoices, type Mode, type Settings } from '../domain/music';
import { Icon } from '../components/Icon';

interface Props {
  mode: Mode;
  settings: Settings;
  locked: boolean;
  onChange: (settings: Settings) => void;
  onEnd: () => void;
}

/** Reusable radio-style segmented controls with native keyboard interaction. */
function Segments<T extends string>({ name, value, items, change, disabled }: {
  name: string; value: T; items: readonly { value: T; label: string }[];
  change: (value: T) => void; disabled: boolean;
}) {
  return <div className="segments">
    {items.map(item => <label key={item.value} className={value === item.value ? 'selected' : ''}>
      <input type="radio" name={name} value={item.value} checked={value === item.value} onChange={() => change(item.value)} disabled={disabled} />
      <span>{item.label}</span>
    </label>)}
  </div>;
}

/** Exercise configuration is fixed during a session, while volume remains adjustable. */
export function SettingsPanel({ mode, settings, locked, onChange, onEnd }: Props) {
  const options = choicesFor(mode);
  const selectionKey = mode === 'interval' ? 'intervalIds' : 'chordIds';
  const selected = settings[selectionKey];
  const count = enabledChoices(mode, settings).length;
  const toggle = (id: string) => onChange({ ...settings, [selectionKey]: selected.includes(id) ? selected.filter(v => v !== id) : [...selected, id] });
  const pick = (ids: string[]) => onChange({ ...settings, [selectionKey]: ids });
  return <section className="panel settings-panel" aria-labelledby="settings-title">
    <div className="panel-heading">
      <div className="panel-title"><Icon name="settings" /><h2 id="settings-title">Exercise settings</h2></div>
      {locked && <span className="lock-note"><Icon name="lock" width="14" height="14" /> In session</span>}
    </div>
    <fieldset disabled={locked}>
      <legend>Sound</legend>
      <Segments name="instrument" value={settings.instrument} items={[{value:'piano',label:'Piano'},{value:'guitar',label:'Guitar'}]} change={instrument => onChange({...settings,instrument})} disabled={locked} />
    </fieldset>
    <fieldset disabled={locked}>
      <legend>{mode === 'interval' ? 'Note playback' : 'Chord playback'}</legend>
      {mode === 'interval' ? <Segments name="direction" value={settings.direction} items={[
        {value:'ascending',label:'Ascending'}, {value:'descending',label:'Descending'},
        {value:'harmonic',label:'Together'}, {value:'mixed',label:'Mixed'},
      ]} change={direction => onChange({...settings,direction})} disabled={locked} /> : <Segments name="chord-presentation" value={settings.chordPresentation} items={[
        {value:'harmonic',label:'Together'}, {value:'arpeggiated',label:'Arpeggiated'}, {value:'mixed',label:'Mixed'},
      ]} change={chordPresentation => onChange({...settings,chordPresentation})} disabled={locked} />}
      <p className="field-help">{mode === 'interval' ? 'Together plays both notes at once. Mixed randomly chooses all three modes.' : 'Root-position chords, with a new random root each question.'}</p>
    </fieldset>
    <fieldset disabled={locked} className="choice-field">
      <legend>{mode === 'interval' ? 'Intervals' : 'Chord qualities'} <span className="selection-count">{count} selected</span></legend>
      <div className="quick-actions">
        <button className="small-text" onClick={() => pick(options.map(c => c.id))} disabled={locked}>Select all</button>
        <button className="small-text" onClick={() => pick([])} disabled={locked}>Clear</button>
        <button className="small-text" onClick={() => pick(mode === 'interval' ? ['2','3','4','5','7','12'] : ['major','minor','diminished','augmented'])} disabled={locked}>Default</button>
      </div>
      <div className={'option-list ' + (mode === 'interval' ? 'interval-options' : '')}>
        {options.map(c => <label className={'check-row ' + (selected.includes(c.id) ? 'checked' : '')} key={c.id}>
          <input type="checkbox" checked={selected.includes(c.id)} onChange={() => toggle(c.id)} />
          <span>{c.label}</span><span className="option-abbr">{c.short}</span>
        </label>)}
      </div>
    </fieldset>
    <div className="volume-control">
      <label htmlFor="volume"><Icon name="volume" width="18" height="18" /> Volume</label>
      <span className="volume-value">{settings.volume}%</span>
      <input id="volume" type="range" min="0" max="100" value={settings.volume} onChange={e => onChange({...settings,volume:Number(e.target.value)})} />
    </div>
    {locked && <button className="button secondary full" onClick={onEnd}>End session & edit settings</button>}
  </section>;
}
