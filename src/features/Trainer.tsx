import { SessionTrend } from '../components/SessionTrend';
import { Icon } from '../components/Icon';
import { answerLabel, noteName, presentationLabel, type Choice, type Mode, type Question } from '../domain/music';
import { summarize, type Attempt } from '../domain/history';

interface Props {
  mode: Mode;
  options: Choice[];
  question: Question | null;
  guess: string | null;
  playing: boolean;
  attempts: Attempt[];
  onStart: () => void;
  onReplay: () => void;
  onAnswer: (id: string) => void;
  onNext: () => void;
}

const keyLabel = (i: number) => i < 9 ? String(i+1) : i === 9 ? '0' : null;

/** Main practice surface. Answers are locked after submission until the user advances. */
export function Trainer({ mode, options, question, guess, playing, attempts, onStart, onReplay, onAnswer, onNext }: Props) {
  const stats = summarize(attempts);
  const answered = guess !== null;
  const correct = answered && question?.answer === guess;
  const ready = options.length > 0;
  const choices = question?.options ?? options;
  const streak = (() => {
    let count = 0;
    for (let i = attempts.length - 1; i >= 0 && attempts[i].answer === attempts[i].guess; i--) count++;
    return count;
  })();
  return <div className="trainer-column">
    <div className="stat-row" aria-label="Current session statistics">
      <div className="stat panel"><span>Answered</span><strong>{stats.total}</strong></div>
      <div className="stat panel"><span>Accuracy</span><strong>{stats.accuracy === null ? '—' : stats.accuracy+'%'}</strong></div>
      <div className="stat panel"><span>Current streak</span><strong>{streak}</strong></div>
    </div>
    <section className="panel practice-panel" aria-labelledby="practice-title">
      <div className="practice-heading">
        <span className="eyebrow">{question ? 'Question '+ (stats.total + (answered ? 0 : 1)) : 'Practice session'}</span>
        {question && <span className="status-pill">{presentationLabel(question.presentation)}</span>}
      </div>
      <div className="listen-area">
        <div className={'sound-visual ' + (playing ? ' is-playing' : '')} aria-hidden="true">
          {[20, 36, 56, 30, 66, 44, 25, 51, 30, 16].map((h, i) => <span key={i} style={{height: h, animationDelay: (i * 65)+'ms'}} />)}
        </div>
        <h2 id="practice-title">{question ? (mode === 'interval' ? 'Which interval did you hear?' : 'Which chord did you hear?') : 'Ready to listen?'}</h2>
        <p>{question ? 'Listen, then choose your answer below.' : 'Choose your exercise settings and start when you’re ready.'}</p>
        <button className="button primary listen-button" onClick={question ? onReplay : onStart} disabled={!question && !ready}>
          <Icon name={question ? 'replay' : 'play'} />
          {question ? (playing ? 'Restart sound' : 'Replay sound') : 'Start session'}
          {question && <kbd>R</kbd>}
        </button>
        {!ready && !question && <p className="error-text">Select at least one answer to start.</p>}
      </div>
      <div className="answer-section">
        <div className="answer-heading"><h3>{mode === 'interval' ? 'Intervals' : 'Chord qualities'}</h3><span>{choices.length} options</span></div>
        <div className="answer-grid">
          {choices.map((c, i) => {
            const isCorrect = answered && question?.answer === c.id;
            const isWrong = answered && guess === c.id && !isCorrect;
            return <button key={c.id} className={'answer ' + (isCorrect ? 'correct' : isWrong ? 'incorrect' : '')} disabled={!question || answered}
              onClick={() => onAnswer(c.id)} aria-label={c.label + (isCorrect ? ', correct answer' : isWrong ? ', incorrect choice' : '')}>
              <span><strong>{c.label}</strong><small>{c.short}</small></span>
              {isCorrect ? <Icon name="check" /> : isWrong ? <Icon name="x" /> : keyLabel(i) && <kbd>{keyLabel(i)}</kbd>}
            </button>;
          })}
        </div>
        {answered && question && <div className={'feedback ' + (correct ? 'positive' : 'negative')} role="status">
          <div className="feedback-copy"><Icon name={correct ? 'check' : 'x'} /><div>
            <strong>{correct ? 'Correct!' : 'Not quite — ' + answerLabel(mode, question.answer)}</strong>
            <p>{question.notes.map(noteName).join(' – ')}{mode === 'interval' ? ' · ' + question.answer + ' semitone' + (question.answer === '1' ? '' : 's') : ''}</p>
          </div></div>
          <button className="button primary" onClick={onNext}>Next <kbd>N</kbd><Icon name="arrow" /></button>
        </div>}
      </div>
    </section>
    <div className="keyboard-hints"><span>Keyboard shortcuts</span><span><kbd>1</kbd>–<kbd>9</kbd> / <kbd>0</kbd> Answer</span><span><kbd>R</kbd> Replay</span><span><kbd>N</kbd> Next</span></div>
    {attempts.length > 0 && <section className="panel history-panel live-trend"><div className="panel-heading"><div><h2>Session accuracy</h2><p>Consecutive groups of 10 answers.</p></div></div><SessionTrend attempts={attempts} /></section>}
  </div>;
}
