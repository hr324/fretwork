import { useState } from 'react';
import { breakdown, sessions, summarize, type PracticeData } from '../domain/history';
import type { Mode } from '../domain/music';
import { Icon } from '../components/Icon';

interface Props { data: PracticeData; onClear: () => void }

/** Export the versioned local record for backup or external analysis. */
function exportData(data: PracticeData) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'fretwork-history.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Show lifetime statistics, weak areas and dated sessions without exposing private data. */
export function History({ data, onClear }: Props) {
  const [mode, setMode] = useState<Mode>('interval');
  const [confirm, setConfirm] = useState(false);
  const [filter, setFilter] = useState('all');
  const attempts = data.attempts.filter(a => a.mode === mode && (filter === 'all' || a.presentation === filter));
  const stats = summarize(attempts);
  const rows = breakdown(mode, attempts);
  const recent = sessions(data.attempts);
  return <div className="history-page">
    <div className="page-header"><div><div className="eyebrow">Your practice</div><h1>Progress</h1><p>See what you know and what needs more time.</p></div>
      <button className="button secondary" onClick={() => exportData(data)}><Icon name="download" /> Export history</button></div>
    <div className="history-tabs" role="group" aria-label="History mode">
      <button className={mode === 'interval' ? 'active' : ''} onClick={() => {setMode('interval');setFilter('all')}}>Intervals</button>
      <button className={mode === 'chord' ? 'active' : ''} onClick={() => {setMode('chord');setFilter('all')}}>Chords</button>
    </div>
    <div className="stat-row">
      <div className="stat panel"><span>Answers</span><strong>{stats.total}</strong></div>
      <div className="stat panel"><span>Correct</span><strong>{stats.correct}</strong></div>
      <div className="stat panel"><span>Accuracy</span><strong>{stats.accuracy === null ? '—' : stats.accuracy+'%'}</strong></div>
    </div>
    <section className="panel history-panel">
      <div className="panel-heading"><div><h2>Accuracy by {mode === 'interval' ? 'interval' : 'chord'}</h2><p>All recorded attempts matching your filter.</p></div>
      <label className="filter-label">Playback <select value={filter} onChange={e=>setFilter(e.target.value)}>
        <option value="all">All modes</option><option value="harmonic">Together</option>
        {mode === 'interval' ? <><option value="ascending">Ascending</option><option value="descending">Descending</option></> : <option value="arpeggiated">Arpeggiated</option>}
      </select></label></div>
      <div className="table-scroll"><table><thead><tr><th>Quality</th><th>Attempts</th><th>Accuracy</th></tr></thead><tbody>
        {rows.map(r => <tr key={r.id}><td>{r.label}</td><td>{r.total}</td><td><div className="bar-cell"><div className="accuracy-bar" aria-hidden="true"><span style={{width: (r.accuracy ?? 0)+'%', background: r.accuracy !== null && r.accuracy < 50 ? 'var(--amber)' : 'var(--accent)'}} /></div><span>{r.accuracy === null ? '—' : r.accuracy+'%'}</span></div></td></tr>)}
      </tbody></table></div>
    </section>
    <section className="panel history-panel">
      <div className="panel-heading"><div><h2>Recent sessions</h2><p>Automatically saved after every answer.</p></div></div>
      {recent.length === 0 ? <div className="empty-history"><Icon name="history" width="32" height="32" /><strong>No practice yet</strong><p>Complete a few questions to see your sessions here.</p></div> :
        <div className="table-scroll"><table><thead><tr><th>When</th><th>Exercise</th><th>Answers</th><th>Accuracy</th></tr></thead><tbody>
          {recent.slice(0, 20).map(s => <tr key={s.id}><td>{new Date(s.timestamp).toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})}</td><td>{s.mode === 'interval' ? 'Intervals' : 'Chords'} · {s.instrument}</td><td>{s.total}</td><td>{s.accuracy}%</td></tr>)}
        </tbody></table></div>}
      {recent.length > 20 && <p className="field-help">Showing 20 most recent sessions. Export history for all attempts.</p>}
    </section>
    <div className="history-footer"><span><Icon name="lock" /> Your data stays in this browser.</span>
      {confirm ? <div className="confirm-row"><span>Delete all attempts?</span><button className="button danger" onClick={()=>{onClear();setConfirm(false)}}>Delete history</button><button className="button secondary" onClick={()=>setConfirm(false)}>Cancel</button></div>
        : <button className="small-text danger-text" disabled={!data.attempts.length} onClick={()=>setConfirm(true)}>Clear history</button>}
    </div>
  </div>;
}
