import { useEffect, useRef, useState } from 'react';
import { Icon } from '../components/Icon';
import { Metronome } from '../audio/metronome';
import {
  BEAT_COUNTS, MIN_BPM, MAX_BPM, QUALITIES, STRING_SETS, TRIAD_STORAGE_KEY,
  clampBpm, defaultTriadSettings, drawTriad, loadTriadSettings, nextTriad, promptMatches, tapTempo, triadBeat,
  type BeatCount, type TriadPractice, type TriadSettings,
} from '../domain/triads';

/** Read separate triad preferences even when browser storage is blocked. */
function initialSettings() {
  try { return loadTriadSettings(window.localStorage); }
  catch { return defaultTriadSettings(); }
}

/** Manual and typed tempo entry, with an editable draft for three-digit BPM values. */
function TempoInput({ bpm, onChange }: { bpm: number; onChange: (bpm: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);

  /** Commit on blur or Enter, avoiding premature clamping while typing. */
  function commit() {
    if (draft !== null && draft.trim() && Number.isFinite(Number(draft))) onChange(clampBpm(Number(draft)));
    setDraft(null);
  }

  return <div className="tempo-stepper">
    <button className="button secondary tempo-step" aria-label="Decrease tempo by 5 BPM" disabled={bpm <= MIN_BPM} onClick={() => onChange(clampBpm(bpm - 5))}>−</button>
    <label className="tempo-number">
      <input type="number" inputMode="numeric" aria-label="Tempo in BPM" min={MIN_BPM} max={MAX_BPM}
        value={draft ?? bpm} onChange={e => setDraft(e.target.value)} onBlur={commit}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
      <span>BPM</span>
    </label>
    <button className="button secondary tempo-step" aria-label="Increase tempo by 5 BPM" disabled={bpm >= MAX_BPM} onClick={() => onChange(clampBpm(bpm + 5))}>+</button>
  </div>;
}

/** Self-assessed fretboard drills, with a metronome independent of the prompt cadence. */
export function TriadTrainer() {
  const [settings, setSettings] = useState(initialSettings);
  const [practice, setPractice] = useState<TriadPractice>(() => ({ prompt: drawTriad(settings), number: 1, beatInPrompt: 0, beat: -1 }));
  const [status, setStatus] = useState<'paused' | 'starting' | 'playing'>('paused');
  const [audioError, setAudioError] = useState('');
  const [saveError, setSaveError] = useState(false);
  const settingsRef = useRef(settings);
  const metronome = useRef<Metronome | null>(null);
  if (!metronome.current) metronome.current = new Metronome();
  const request = useRef(0);
  const taps = useRef<number[]>([]);

  // Triad preferences are stored separately; scored intervals/chords stay untouched.
  useEffect(() => {
    try {
      window.localStorage.setItem(TRIAD_STORAGE_KEY, JSON.stringify(settings));
      setSaveError(false);
    } catch { setSaveError(true); }
  }, [settings]);

  // Leaving this screen must never leave scheduled clicks or prompt changes active.
  useEffect(() => () => {
    request.current++;
    metronome.current?.dispose();
  }, []);

  /** Change a setting live and discard a prompt only if it no longer matches the drill. */
  function change(patch: Partial<TriadSettings>) {
    const previous = settingsRef.current;
    const updated = { ...previous, ...patch };
    settingsRef.current = updated;
    setSettings(updated);
    if (updated.bpm !== previous.bpm) metronome.current!.setTempo(updated.bpm);
    if (updated.volume !== previous.volume) metronome.current!.setVolume(updated.volume);
    const random = Math.random();
    setPractice(state => {
      if (!promptMatches(state.prompt, updated)) return nextTriad(state, updated, random);
      if (updated.automatic !== previous.automatic || updated.beatsPerPrompt !== previous.beatsPerPrompt) {
        return { ...state, beatInPrompt: 0 };
      }
      return state;
    });
  }

  /** Advance on demand, leaving the audio clock uninterrupted. */
  function next() {
    const current = settingsRef.current;
    const random = Math.random();
    setPractice(state => nextTriad(state, current, random));
  }

  /** Pause retains the chord; resuming restarts that prompt's beat count. */
  function pause() {
    request.current++;
    metronome.current!.stop();
    setStatus('paused');
    setPractice(state => ({ ...state, beat: -1, beatInPrompt: 0 }));
  }

  /** Begin clicks on a user gesture and advance automatic prompts in sync with the beat. */
  async function start() {
    const id = ++request.current;
    const current = settingsRef.current;
    setAudioError('');
    setStatus('starting');
    try {
      await metronome.current!.start(current.bpm, current.volume, beat => {
        const config = settingsRef.current;
        const random = Math.random();
        setPractice(state => triadBeat(state, config, beat, random));
      });
      if (id === request.current) setStatus('playing');
    } catch {
      if (id === request.current) {
        pause();
        setAudioError('Metronome could not start. Check your audio output and try again.');
      }
    }
  }

  /** Reset the drill to a fresh random prompt and stop the metronome. */
  function reset() {
    pause();
    setAudioError('');
    const current = settingsRef.current;
    const random = Math.random();
    setPractice(state => ({ prompt: drawTriad(current, state.prompt, random), number: 1, beat: -1, beatInPrompt: 0 }));
  }

  /** Estimate tempo from repeated taps and apply it live. */
  function tap() {
    const result = tapTempo(taps.current, performance.now());
    taps.current = result.taps;
    if (result.bpm !== null) change({ bpm: result.bpm });
  }

  // N advances even while stopped; Space toggles the metronome outside interactive controls.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target?.matches('input, select, textarea, [contenteditable="true"]')) return;
      if (event.key.toLowerCase() === 'n') { event.preventDefault(); next(); }
      if (event.code === 'Space' && !target?.closest('button, a')) {
        event.preventDefault();
        if (status === 'paused') void start(); else pause();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const prompt = practice.prompt;
  const strings = STRING_SETS.find(set => set.id === prompt.stringSet)!.strings;
  const running = status !== 'paused';
  return <div className="triad-page">
    <div className="page-header">
      <div><div className="eyebrow">Fretboard practice</div><h1>Triad trainer</h1><p>Find each chord on the specified strings.</p></div>
      <button className="button secondary" onClick={reset}><Icon name="replay" /> Reset drill</button>
    </div>
    {audioError && <div className="notice" role="alert">{audioError}</div>}
    {saveError && <div className="notice" role="alert">Triad settings could not be saved in this browser.</div>}
    <div className="practice-layout triad-layout">
      <div className="trainer-column">
        <section className="panel triad-prompt" aria-labelledby="triad-title">
          <div className="practice-heading"><span className="eyebrow">Prompt {practice.number}</span><span className="status-pill">{settings.automatic ? 'Automatic' : 'Manual'}</span></div>
          <div className="triad-prompt-body" aria-live="polite" aria-atomic="true">
            <h2 id="triad-title">{prompt.root} <span>{prompt.quality}</span></h2>
            <div className="triad-strings" aria-label="String set">{strings.map(s => <span key={s}>{s}</span>)}</div>
            <p className="triad-inversion">{prompt.inversion ?? 'All three inversions'}</p>
          </div>
          <div className="triad-prompt-footer">
            {settings.automatic ? <div className="prompt-timing">
              <span>{practice.beatInPrompt} / {settings.beatsPerPrompt} beats</span>
              <div className="prompt-progress" role="progressbar" aria-label="Beats in current prompt" aria-valuemin={0} aria-valuemax={settings.beatsPerPrompt} aria-valuenow={practice.beatInPrompt}>
                <div style={{width: Math.min(100, practice.beatInPrompt / settings.beatsPerPrompt * 100) + '%'}} />
              </div>
            </div> : <p className="field-help">Advance whenever you're ready.</p>}
            <button className="button primary next-triad" onClick={next}>Next prompt <kbd>N</kbd><Icon name="arrow" /></button>
          </div>
        </section>
        <section className="panel metronome-panel" aria-labelledby="metronome-title">
          <div className="panel-heading"><div className="panel-title"><Icon name="metronome" /><h2 id="metronome-title">Metronome</h2></div>
            <div className="metronome-beats" role="img" aria-label={running && practice.beat >= 0 ? 'Beat ' + (practice.beat + 1) + ' of 4' : 'Stopped'}>
              {[0, 1, 2, 3].map(i => <span key={i} className={(i === 0 ? 'downbeat ' : '') + (running && practice.beat === i ? 'on' : '')} />)}
            </div>
          </div>
          <div className="tempo-row">
            <TempoInput bpm={settings.bpm} onChange={bpm => change({ bpm })} />
            <button className="button secondary tap-tempo" onClick={tap}>Tap tempo</button>
          </div>
          <input className="tempo-slider" aria-label="Metronome tempo" type="range" min={MIN_BPM} max={MAX_BPM} value={settings.bpm} onChange={e => change({bpm:Number(e.target.value)})} />
          <div className="tempo-range"><span>{MIN_BPM}</span><span>{MAX_BPM} BPM</span></div>
          <div className="metronome-bottom">
            <button className={'button ' + (running ? 'secondary' : 'primary')} onClick={() => running ? pause() : void start()}>
              <Icon name={running ? 'pause' : 'play'} />{running ? 'Pause' : 'Start metronome'} <kbd>Space</kbd>
            </button>
            <label className="click-volume"><Icon name="volume" width="18" height="18"/><span>Volume</span>
              <input type="range" aria-label="Metronome volume" min="0" max="100" value={settings.volume} onChange={e => change({volume:Number(e.target.value)})} />
            </label>
          </div>
        </section>
      </div>
      <section className="panel settings-panel triad-settings" aria-labelledby="triad-settings-title">
        <div className="panel-heading"><div className="panel-title"><Icon name="settings" /><h2 id="triad-settings-title">Drill settings</h2></div></div>
        <fieldset>
          <legend>Chord qualities</legend>
          <div className="option-list triad-options">
            {QUALITIES.map(quality => <label className={'check-row ' + (settings.qualities.includes(quality) ? 'checked' : '')} key={quality}>
              <input type="checkbox" checked={settings.qualities.includes(quality)} disabled={settings.qualities.includes(quality) && settings.qualities.length === 1}
                onChange={() => change({ qualities: settings.qualities.includes(quality) ? settings.qualities.filter(q => q !== quality) : [...settings.qualities, quality] })} />
              {quality === 'major' ? 'Major' : 'Minor'}
            </label>)}
          </div>
        </fieldset>
        <fieldset>
          <legend>String sets <span className="selection-count">{settings.stringSets.length} selected</span></legend>
          <div className="option-list triad-options">
            {STRING_SETS.map(set => <label className={'check-row ' + (settings.stringSets.includes(set.id) ? 'checked' : '')} key={set.id}>
              <input type="checkbox" checked={settings.stringSets.includes(set.id)} disabled={settings.stringSets.includes(set.id) && settings.stringSets.length === 1}
                onChange={() => change({ stringSets: settings.stringSets.includes(set.id) ? settings.stringSets.filter(id => id !== set.id) : [...settings.stringSets, set.id] })} />
              {set.strings.join(' – ')}
            </label>)}
          </div>
        </fieldset>
        <fieldset>
          <legend>Prompt options</legend>
          <div className="option-list">
            <label className={'check-row ' + (settings.specifyInversion ? 'checked' : '')}>
              <input type="checkbox" checked={settings.specifyInversion} onChange={e => change({specifyInversion:e.target.checked})} /> Specify inversion
            </label>
            <label className={'check-row ' + (settings.automatic ? 'checked' : '')}>
              <input type="checkbox" checked={settings.automatic} onChange={e => change({automatic:e.target.checked})} /> Automatically change prompts
            </label>
          </div>
          {settings.automatic && <label className="triad-beat-select">Beats per prompt <select value={settings.beatsPerPrompt} onChange={e => change({beatsPerPrompt:Number(e.target.value) as BeatCount})}>
            {BEAT_COUNTS.map(count => <option key={count} value={count}>{count} beats ({count / 4} {count === 4 ? 'bar' : 'bars'})</option>)}
          </select></label>}
        </fieldset>
        <p className="field-help">All twelve roots are included. Keep at least one chord quality and string set selected.</p>
      </section>
    </div>
  </div>;
}
