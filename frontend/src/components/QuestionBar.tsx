import type { Sentence } from "../api/client";
import { Icon } from "./Icon";

/** Open the table of sentences below the figure and go there. */
function openStory() {
  const story = document.getElementById("story") as HTMLDetailsElement;
  story.open = true;
  story.scrollIntoView();
  story.querySelector("summary")!.focus({ preventScroll: true });
}

/** The question on screen, its answer, the facts that it needs, and the way to other questions. */
export function QuestionBar(props: {
  question: string; answer: string; index: number; place: string | null;
  story: Sentence[]; moved: { ages: Map<string, number>; name: string } | null; // ages of the facts after the change, if the model has ages
  onMove: (by: number) => void; onRandom: () => void; onBrowse?: () => void;
}) {
  const facts = props.story.filter((s) => s.supporting);
  return (
    <section className="question panel" aria-label="Question">
      <h2>{props.question}</h2>
      <div className="truth">
        <p>Correct answer: <strong>{props.answer}</strong></p>
        <p className="count">Question {props.index}{props.place && <span> ({props.place})</span>}</p>
      </div>
      <div className="pager">
        <button className="button" onClick={() => props.onMove(-1)}><Icon name="left" size={16} />Previous<span className="hidden"> question</span></button>
        <button className="button" onClick={() => props.onMove(1)}>Next<span className="hidden"> question</span><Icon name="right" size={16} /></button>
        <button className="button" onClick={props.onRandom}><Icon name="random" />Random<span className="hidden"> question</span></button>
        {props.onBrowse && <button className="button" onClick={props.onBrowse}>Browse<span className="hidden"> questions</span><Icon name="down" size={16} /></button>}
      </div>
      <div className="facts-needed">
        <h3>{facts.length > 1 ? "Supporting facts" : "Supporting fact"}{props.moved && <small>age in the clean story → {props.moved.name}</small>}</h3>
        <ul>
          {facts.map((s) => (
            <li key={s.id}>
              <span aria-hidden="true">{s.anchor ? "◆" : "◇"}</span> {s.text}
              {props.moved && <b className="age-value"> {s.age} <span aria-hidden="true">→</span><span className="hidden">then</span> {props.moved.ages.get(s.id)}</b>}
            </li>
          ))}
        </ul>
        <button className="text-button" onClick={openStory}>View full story</button>
      </div>
    </section>
  );
}
export const agesOf = (sentences: Sentence[]) => new Map(sentences.map((s) => [s.id, s.age]));
