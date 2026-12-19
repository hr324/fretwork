import { useState } from 'react';
import { breakdown, sessions, summarize, type PracticeData } from '../domain/history';
import { filterAttempts, type Period, type PlaybackFilter } from '../domain/analytics';
import type { Mode } from '../domain/music';
import { Icon } from '../components/Icon';
import { SessionTrend } from '../components/SessionTrend';
import { ConfusionMatrix } from '../components/ConfusionMatrix';

interface Props { data: PracticeData; onClear: () => void }

/** Export the complete versioned local record, independently of active filters. */
function exportData(data: PracticeData) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'fretwork-history.json';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Format the end of a historical session in the user's local time. */
function sessionDate(timestamp: number) {
  return new Date(timestamp).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/** Show filtered practice statistics and trends using the existing versioned history. */
export function History({ data, onClear }: Props) {
  const [mode, setMode] = useState<Mode>('interval');
  const [confirm, setConfirm] = useState(false);
  const [filter, setFilter] = useState<PlaybackFilter>('all');
  const [period, setPeriod] = useState<Period>('all');
  const [sessionId, setSessionId] = useState('');
  const attempts = filterAttempts(data.attempts, mode, period, filter);
  const stats = summarize(attempts);
  const rows = breakdown(mode, attempts);
  const recent = sessions(attempts);
  const selected = recent.find(s => s.id === sessionId) ?? recent[0];
  const sessionAttempts = selected ? attempts.filter(a => a.sessionId === selected.id) : [];

  /** Playback choices differ by exercise; reset incompatible selections on a tab change. */
  function changeMode(nextMode: Mode) {
    setMode(nextMode);
    setFilter('all');
    setSessionId('');
  }

  return <div className="history-page">
    <div className="page-header"><div><div className="eyebrow">Your practice</div><h1>Progress</h1><p>See what you know and what needs more time.</p></div>
      <button className="button secondary" onClick={() => exportData(data)}><Icon name="download" /> Export history</button></div>
    <div className="history-toolbar">
      <div className="history-tabs" role="group" aria-label="History mode">
        <button className={mode === 'interval' ? 'active' : ''} aria-pressed={mode === 'interval'} onClick={() => changeMode('interval')}>Intervals</button>
        <button className={mode === 'chord' ? 'active' : ''} aria-pressed={mode === 'chord'} onClick={() => changeMode('chord')}>Chords</button>
      </div>
      <div className="history-filters">
        <label className="filter-label">Period <select value={period} onChange={e => {setPeriod(e.target.value as Period);setSessionId('')}}>
          <option value="day">Last 24 hours</option><option value="week">Last 7 days</option><option value="month">Last 30 days</option><option value="all">All time</option>
        </select></label>
        <label className="filter-label">Playback <select value={filter} onChange={e => {setFilter(e.target.value as PlaybackFilter);setSessionId('')}}>
          <option value="all">All modes</option><option value="harmonic">Together</option>
          {mode === 'interval' ? <><option value="ascending">Ascending</option><option value="descending">Descending</option></> : <option value="arpeggiated">Arpeggiated</option>}
        </select></label>
      </div>
    </div>
    <div className="stat-row">
      <div className="stat panel"><span>Answers</span><strong>{stats.total}</strong></div>
      <div className="stat panel"><span>Correct</span><strong>{stats.correct}</strong></div>
      <div className="stat panel"><span>Accuracy</span><strong>{stats.accuracy === null ? '—' : stats.accuracy+'%'}</strong></div>
    </div>
    <section className="panel history-panel">
      <div className="panel-heading"><div><h2>Accuracy by {mode === 'interval' ? 'interval' : 'chord'}</h2><p>All recorded attempts matching your filters.</p></div></div>
      <div className="table-scroll"><table><thead><tr><th>Quality</th><th>Attempts</th><th>Accuracy</th></tr></thead><tbody>
        {rows.map(r => <tr key={r.id}><td>{r.label}</td><td>{r.total}</td><td><div className="bar-cell"><div className="accuracy-bar" aria-hidden="true"><span style={{width: (r.accuracy ?? 0)+'%', background: r.accuracy !== null && r.accuracy < 50 ? 'var(--amber)' : 'var(--accent)'}} /></div><span>{r.accuracy === null ? '—' : r.accuracy+'%'}</span></div></td></tr>)}
      </tbody></table></div>
    </section>
    <ConfusionMatrix mode={mode} attempts={attempts} />
    <section className="panel history-panel">
      <div className="panel-heading"><div><h2>Within-session accuracy</h2><p>Accuracy in consecutive groups of 10 matching answers.</p></div>
        {selected && <label className="filter-label session-filter">Session <select value={selected.id} onChange={e => setSessionId(e.target.value)}>
          {recent.map(s => <option key={s.id} value={s.id}>{sessionDate(s.timestamp)} · {s.total} answers</option>)}
        </select></label>}
      </div>
      <SessionTrend attempts={sessionAttempts} />
    </section>
    <section className="panel history-panel">
      <div className="panel-heading"><div><h2>Recent sessions</h2><p>Session results matching your filters.</p></div></div>
      {recent.length === 0 ? <div className="empty-history"><Icon name="history" width="32" height="32" /><strong>{data.attempts.length ? 'No matching practice' : 'No practice yet'}</strong><p>{data.attempts.length ? 'Try another exercise, period or playback filter.' : 'Complete a few questions to see your sessions here.'}</p></div> :
        <div className="table-scroll"><table><thead><tr><th>When</th><th>Exercise</th><th>Answers</th><th>Accuracy</th></tr></thead><tbody>
          {recent.slice(0, 20).map(s => <tr key={s.id}><td>{sessionDate(s.timestamp)}</td><td>{s.mode === 'interval' ? 'Intervals' : 'Chords'} · {s.instrument}</td><td>{s.total}</td><td>{s.accuracy}%</td></tr>)}
        </tbody></table></div>}
      {recent.length > 20 && <p className="field-help">Showing 20 most recent sessions. Choose any matching session in the chart above.</p>}
    </section>
    <div className="history-footer"><span><Icon name="lock" /> Your data stays in this browser.</span>
      {confirm ? <div className="confirm-row"><span>Delete all attempts, including those outside the filters?</span><button className="button danger" onClick={()=>{onClear();setConfirm(false)}}>Delete history</button><button className="button secondary" onClick={()=>setConfirm(false)}>Cancel</button></div>
        : <button className="small-text danger-text" disabled={!data.attempts.length} onClick={()=>setConfirm(true)}>Clear history</button>}
    </div>
  </div>;
}
