import type { Trace } from "../api/client";
import { percent } from "../labels";

type Run = Pick<Trace, "prediction" | "correct" | "top_words" | "probability_of_correct"> & { answer: string };
const SHORT = 3;

/** What one model answers to one version of the story. The three most probable words, and always the correct one. */
export function AnswerCard({ look, title, text, trace, details }: { look: string; title: string; text: string; trace: Run | null; details: boolean }) {
  const words = trace ? trace.top_words.slice(0, details ? undefined : SHORT) : [];
  if (trace && !words.some((w) => w.word === trace.answer)) words.push({ word: trace.answer, probability: trace.probability_of_correct });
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
            <span className="verdict">{trace.correct ? "Correct" : "Incorrect"}</span>
          </p>
          <ol className="words" aria-label="Most probable words, and the correct answer">
            {words.map((w) => (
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

export const DetailsButton = ({ open, onToggle }: { open: boolean; onToggle: () => void }) => (
  <button className="text-button" aria-expanded={open} onClick={onToggle}>{open ? "Show fewer words" : "Show more words"}</button>
);
