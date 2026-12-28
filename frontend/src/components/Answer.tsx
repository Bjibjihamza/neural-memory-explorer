import type { Condition, Trace } from "../api/client";
import { conditionName, conditionText, percent } from "../labels";

type Run = Pick<Trace, "prediction" | "correct" | "top_words"> & { answer: string };

export const Answer = ({ condition, level, trace, hasAges }: { condition: Condition; level: number; trace: Trace | null; hasAges: boolean }) => (
  <AnswerCard look={condition} title={conditionName(condition, level)} text={conditionText(condition, level, hasAges)} trace={trace} />
);

/** What one model answers to one version of the story. */
export function AnswerCard({ look, title, text, trace }: { look: string; title: string; text: string; trace: Run | null }) {
  return (
    <section className={`answer ${look}`}>
      <header>
        <h3>{title}</h3>
        <p className="what">{text}</p>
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
