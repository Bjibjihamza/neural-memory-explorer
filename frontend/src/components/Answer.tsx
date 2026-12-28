import type { Condition, Trace } from "../api/client";
import { conditionName, conditionText, percent } from "../labels";

export function Answer({ condition, level, trace, hasAges }: { condition: Condition; level: number; trace: Trace | null; hasAges: boolean }) {
  return (
    <section className={`answer ${condition}`}>
      <header>
        <h3>{conditionName(condition, level)}</h3>
        <p className="what">{conditionText(condition, level, hasAges)}</p>
      </header>
      {trace ? (
        <>
          <p className={`predicted ${trace.correct ? "right" : "wrong"}`}>
            <span className="word">{trace.prediction}</span>
            <span className="verdict">{trace.correct ? "correct" : "wrong"}</span>
          </p>
          <ol className="words" aria-label="Five most probable words">
            {trace.top_words.map((w) => (
              <li key={w.word} className={w.word === trace.answer ? "is-answer" : undefined}>
                <span>{w.word}</span>
                <span className="track"><i style={{ width: `${100 * w.probability}%` }} /></span>
                <span className="number">{percent(w.probability)}</span>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="absent">Bag of words has no sentence ages, so this control does not exist for it.</p>
      )}
    </section>
  );
}
