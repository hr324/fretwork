import { sessionTrend } from '../domain/analytics';
import type { Attempt } from '../domain/history';

/** Show accuracy in consecutive groups of ten answers, not diluted lifetime averages. */
export function SessionTrend({ attempts }: { attempts: readonly Attempt[] }) {
  const blocks = sessionTrend(attempts);
  if (!blocks.length) return <p className="field-help">No matching answers in this session.</p>;
  return <div className="trend">
    <div className="trend-axis" aria-hidden="true"><span>100%</span><span>50%</span><span>0%</span></div>
    <div className="trend-scroll">
      <div className="trend-bars" role="list" aria-label="Accuracy by consecutive group of ten answers">
        {blocks.map(b => {
          const label = b.from === b.to ? String(b.from) : b.from + '–' + b.to;
          return <div className="trend-block" role="listitem" key={b.from}
            aria-label={'Answers ' + label + ': ' + b.correct + ' of ' + b.total + ' correct (' + b.accuracy + '%)'}
            title={b.correct + ' of ' + b.total + ' correct'}>
            <div className="trend-track"><div className="trend-fill" style={{ height: b.accuracy + '%' }} /><strong style={{bottom: 'min(82%, ' + b.accuracy + '%)'}}>{b.accuracy}%</strong></div>
            <span className="trend-label">{label}</span>
          </div>;
        })}
      </div>
    </div>
  </div>;
}
