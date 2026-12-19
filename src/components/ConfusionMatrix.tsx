import { confusionMatrix } from '../domain/analytics';
import type { Attempt } from '../domain/history';
import type { Mode } from '../domain/music';

/** Render count-based cells; colour intensity is normalised per actual answer. */
export function ConfusionMatrix({ mode, attempts }: { mode: Mode; attempts: readonly Attempt[] }) {
  const { choices, rows } = confusionMatrix(mode, attempts);
  return <section className="panel history-panel">
    <div className="panel-heading"><div><h2>Confusion matrix</h2><p>Rows are what you heard; columns are what you answered. Each cell is a count.</p></div></div>
    {!choices.length ? <div className="empty-history"><p>No matching answers yet.</p></div> : <>
      <div className="matrix-key"><span><i className="matrix-swatch good" /> Correct</span><span><i className="matrix-swatch mistake" /> Mistake</span><span>Darker = greater share of the row</span></div>
      <div className="table-scroll"><table className="confusion-table" aria-label="Actual answers versus your guesses">
        <thead><tr><th scope="col">Heard ↓ / Guessed →</th>{choices.map(c => <th key={c.id} scope="col" title={c.label}>{c.short}</th>)}<th scope="col">Total</th></tr></thead>
        <tbody>{rows.map(row => <tr key={row.actual.id}>
          <th scope="row" title={row.actual.label}>{row.actual.short}</th>
          {row.cells.map((count, i) => {
            const correct = row.actual.id === choices[i].id;
            const intensity = count && row.total ? count / row.total : 0;
            const description = row.actual.label + ' heard; ' + choices[i].label + ' guessed: ' + count + (row.total ? ' (' + Math.round(intensity * 100) + '%)' : '');
            return <td key={choices[i].id} title={description} aria-label={description}
              className={count ? 'matrix-value' : 'matrix-zero'}
              style={count ? { backgroundColor: correct ? 'rgba(52,107,80,' + (.12 + .55 * intensity) + ')' : 'rgba(211,125,51,' + (.13 + .52 * intensity) + ')' } : undefined}>{count || '–'}</td>;
          })}
          <td className="matrix-total">{row.total}</td>
        </tr>)}</tbody>
      </table></div>
    </>}
  </section>;
}
