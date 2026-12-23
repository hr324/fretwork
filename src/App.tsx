import { useEffect, useRef, useState } from 'react';
import { AudioEngine } from './audio/engine';
import { Icon } from './components/Icon';
import { SettingsPanel } from './features/SettingsPanel';
import { Trainer } from './features/Trainer';
import { History } from './features/History';
import { TriadTrainer } from './features/TriadTrainer';
import { ArpeggioTrainer } from './features/ArpeggioTrainer';
import { emptyData, loadData, saveData, type Attempt } from './domain/history';
import { enabledChoices, makeQuestion, type Mode, type Question, type Settings } from './domain/music';

type Page = Mode | 'history' | 'triads' | 'arpeggios';

/** Handle browsers where localStorage is unavailable even when accessed. */
function initialData() {
  try { return loadData(window.localStorage); }
  catch { return { data: emptyData(), error: 'Browser storage is unavailable. Progress cannot be saved.' }; }
}

/** Application shell and practice-session lifecycle. Features share a single versioned store. */
export function App() {
  const [initial] = useState(initialData);
  const [data, setData] = useState(initial.data);
  const [storageError, setStorageError] = useState(initial.error);
  const [page, setPage] = useState<Page>('interval');
  const [question, setQuestion] = useState<Question | null>(null);
  const [guess, setGuess] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [audioError, setAudioError] = useState('');
  const [session, setSession] = useState<string | null>(null);
  const engine = useRef<AudioEngine | null>(null);
  if (!engine.current) engine.current = new AudioEngine();
  const answerLock = useRef(false);
  const audioRequest = useRef(0);

  // Local storage is updated after each answer or settings change.
  useEffect(() => {
    if (initial.error) return; // Do not overwrite an unreadable record.
    try { saveData(window.localStorage, data); setStorageError(null); }
    catch { setStorageError('Could not save progress. Export your history before closing the app.'); }
  }, [data, initial.error]);

  // Stop active playback on component unmount.
  useEffect(() => () => { engine.current?.stop(); }, []);

  /** Stop sound and invalidate async callbacks from an earlier playback. */
  function stopAudio() {
    audioRequest.current++;
    engine.current!.stop();
    setPlaying(false);
  }

  /** Replay uses the exact same notes; it never changes the answer or starts a new question. */
  async function play(q: Question) {
    const request = ++audioRequest.current;
    setAudioError('');
    setPlaying(true);
    try {
      await engine.current!.play(q, data.settings.volume, () => {
        if (request === audioRequest.current) setPlaying(false);
      });
    } catch {
      if (request === audioRequest.current) {
        setPlaying(false);
        setAudioError('Audio could not start. Check your sound output and try Replay.');
      }
    }
  }

  /** Start a new question and immediately play it within the user's click/key gesture. */
  function next(mode: Mode) {
    const q = makeQuestion(mode, data.settings);
    answerLock.current = false;
    setGuess(null);
    setQuestion(q);
    void play(q);
  }

  /** Begin an unlimited practice session with the currently selected settings. */
  function start() {
    if (page === 'history' || page === 'triads' || page === 'arpeggios' || !enabledChoices(page, data.settings).length) return;
    setSession(crypto.randomUUID());
    next(page);
  }

  /** Submit at most one attempt per question, even if keys or clicks are repeated. */
  function answer(id: string) {
    if (!session || !question || answerLock.current || !question.options.some(c => c.id === id)) return;
    answerLock.current = true;
    setGuess(id);
    const attempt: Attempt = {
      id: crypto.randomUUID(), sessionId: session, timestamp: Date.now(), mode: question.mode,
      answer: question.answer, guess: id, instrument: question.instrument, presentation: question.presentation,
    };
    setData(previous => ({ ...previous, attempts: [...previous.attempts, attempt] }));
  }

  /** End the active session (submitted attempts remain saved). */
  function end() {
    stopAudio();
    setQuestion(null);
    setGuess(null);
    setSession(null);
    setAudioError('');
    answerLock.current = false;
  }

  /** Switching modes ends the current exercise; history is never discarded. */
  function navigate(target: Page) {
    if (target === page) return;
    end();
    setPage(target);
  }

  /** Persist settings while preventing configuration changes from mutating a live question. */
  function changeSettings(settings: Settings) {
    engine.current!.setVolume(settings.volume);
    setData(previous => ({ ...previous, settings }));
  }

  // Global keyboard controls avoid intercepting typing, radio controls and sliders.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (page === 'history' || page === 'triads' || page === 'arpeggios' || event.ctrlKey || event.altKey || event.metaKey || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target?.matches('input, select, textarea, [contenteditable="true"]')) return;
      if (event.key.toLowerCase() === 'r' && question) { event.preventDefault(); void play(question); }
      else if (event.key.toLowerCase() === 'n' && question && guess !== null) { event.preventDefault(); next(page); }
      else if (/^[0-9]$/.test(event.key) && question && guess === null) {
        const i = event.key === '0' ? 9 : Number(event.key)-1;
        if (question.options[i]) { event.preventDefault(); answer(question.options[i].id); }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const sessionAttempts = session ? data.attempts.filter(a => a.sessionId === session) : [];
  return <div className="app">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Icon name="music" width="24" height="24" /></div><div><strong>fretwork</strong><span>Guitar practice</span></div></div>
      <nav aria-label="Main navigation">
        <span className="nav-label">EAR TRAINING</span>
        <button className={page === 'interval' ? 'nav-item active' : 'nav-item'} aria-current={page === 'interval' ? 'page' : undefined} onClick={() => navigate('interval')}><Icon name="ear" /> Intervals</button>
        <button className={page === 'chord' ? 'nav-item active' : 'nav-item'} aria-current={page === 'chord' ? 'page' : undefined} onClick={() => navigate('chord')}><Icon name="chord" /> Chord qualities</button>
        <span className="nav-label progress-label">FRETBOARD</span>
        <button className={page === 'triads' ? 'nav-item active' : 'nav-item'} aria-current={page === 'triads' ? 'page' : undefined} onClick={() => navigate('triads')}><Icon name="fretboard" /> Triad trainer</button>
        <button className={page === 'arpeggios' ? 'nav-item active' : 'nav-item'} aria-current={page === 'arpeggios' ? 'page' : undefined} onClick={() => navigate('arpeggios')}><Icon name="fretboard" /> Arpeggio trainer</button>
        <span className="nav-label progress-label">TRACKING</span>
        <button className={page === 'history' ? 'nav-item active' : 'nav-item'} aria-current={page === 'history' ? 'page' : undefined} onClick={() => navigate('history')}><Icon name="history" /> Progress</button>
      </nav>
      <div className="sidebar-footer"><span className="local-dot" /> Local & offline<span className="version">v0.4.0</span></div>
    </aside>
    <main className="main">
      {storageError && <div className="notice" role="alert">{storageError}</div>}
      {page === 'triads' ? <TriadTrainer /> : page === 'arpeggios' ? <ArpeggioTrainer /> : page === 'history' ? <History data={data} onClear={()=>setData(prev=>({...prev,attempts:[]}))} /> :
        <>
          <div className="page-header">
            <div><div className="eyebrow">Ear training</div><h1>{page === 'interval' ? 'Interval recognition' : 'Chord recognition'}</h1>
              <p>{page === 'interval' ? 'Train your relative pitch, one interval at a time.' : 'Learn to hear the character of different chords.'}</p></div>
            {session && <button className="button secondary end-button" onClick={end}>End session</button>}
          </div>
          {audioError && <div className="notice" role="alert">{audioError}</div>}
          <div className="practice-layout">
            <Trainer mode={page} options={enabledChoices(page,data.settings)} question={question} guess={guess} playing={playing}
              attempts={sessionAttempts} onStart={start} onReplay={()=>question && void play(question)} onAnswer={answer} onNext={()=>next(page)} />
            <SettingsPanel mode={page} settings={data.settings} locked={!!session} onChange={changeSettings} onEnd={end} />
          </div>
        </>}
    </main>
  </div>;
}
