import type { Outcome, Questions } from "../api/client";
import { OUTCOMES, outcomeName } from "../labels";

/** What one model does with every test question. Each part is also a filter for the question on screen. */
export function Outcomes(props: { questions: Questions; bagOfWords: boolean; value: Outcome | null; onChange: (outcome: Outcome | null) => void }) {
  const { counts } = props.questions;
  const present = OUTCOMES.filter((o) => counts[o] !== undefined);
  const total = present.reduce((sum, o) => sum + counts[o]!, 0);
  return (
    <section className="outcomes" aria-labelledby="outcomes-title">
      <h2 id="outcomes-title">Test questions</h2>
      <div className="outcome-bar" aria-hidden="true">
        {present.map((o) => counts[o]! > 0 && (
          <div key={o} className={`${o} ${props.value && props.value !== o ? "dim" : ""}`} style={{ flexGrow: counts[o] }} onClick={() => props.onChange(o)} />
        ))}
      </div>
      <div className="filters" role="group" aria-label="Show questions">
        <button aria-pressed={props.value === null} onClick={() => props.onChange(null)}>
          <i className="swatch" /><span>All questions</span> <b>{total.toLocaleString("en")}</b>
        </button>
        {present.map((o) => (
          <button key={o} aria-pressed={props.value === o} disabled={counts[o] === 0} onClick={() => props.onChange(o)}>
            <i className={`swatch ${o}`} /><span>{outcomeName(o, props.bagOfWords)}</span> <b>{counts[o]!.toLocaleString("en")}</b>
          </button>
        ))}
      </div>
    </section>
  );
}
