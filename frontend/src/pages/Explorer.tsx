import { useEffect, useState } from "react";
import { loadAccuracy, loadQuestion, loadQuestions, runTrace, type Models, type Sentence } from "../api/client";
import { Answer } from "../components/Answer";
import { Averages } from "../components/Averages";
import { Browse } from "../components/Browse";
import { Controls } from "../components/Controls";
import { MemoryFigure, type Traces } from "../components/MemoryFigure";
import { Outcomes } from "../components/Outcomes";
import { Footer, Setup, Shell } from "../components/Shell";
import { Ramp } from "../components/Ramp";
import { StoryTable } from "../components/StoryTable";
import { conditionName, CONDITIONS, MODELS, TRAININGS, weight } from "../labels";
import { closest, findConfiguration, useLoaded, useView, type View } from "../state";

/** The question, and one live run in each condition that exists for this model. */
async function run(view: View, models: Models, signal: AbortSignal) {
  const { task, model, training, seed, level, index } = view;
  const conditions = CONDITIONS.filter((c) => findConfiguration(models, view)!.conditions.includes(c));
  const [detail, ...answers] = await Promise.all([
    loadQuestion(task, index, level, signal),
    ...conditions.map((condition) => runTrace({ task, model, training, seed, index, condition, level: (condition === "clean" ? 0 : level) as 0 | 5 | 10 | 20 }, signal)),
  ]);
  return { view, detail, traces: Object.fromEntries(conditions.map((c, i) => [c, answers[i]])) as Partial<Traces> };
}

/** One line under the figure instead of a box over it. */
function Readout({ id, sentences, traces }: { id: string | null; sentences: Sentence[]; traces: Traces }) {
  const sentence = sentences.find((s) => s.id === id);
  if (!sentence) return <p className="readout idle">Select a cell to read its sentence and exact values.</p>;
  return (
    <p className="readout">
      <strong>{sentence.text}</strong>
      {CONDITIONS.map((c) => {
        const k = traces[c].sentences.findIndex((s) => s.id === id);
        if (k < 0) return null;
        const name = { clean: "clean", age_shift: "ages only", distractors: "distractors" }[c];
        return <span key={c}>{name}: <b className="age-value">age {traces[c].sentences[k].age}</b>, attention {traces[c].attention!.map((w) => (w[k] < 0.01 ? "< .01" : weight(w[k]))).join(" / ")}</span>;
      })}
    </p>
  );
}

export function Explorer({ models }: { models: Models }) {
  const [view, change] = useView(models);
  const [browsing, setBrowsing] = useState(false);
  const [details, setDetails] = useState(false); // sentence table
  const [pointed, setPointed] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const { index, outcome, ...selection } = view;
  const bagOfWords = view.model === "BoW";

  const list = useLoaded(JSON.stringify([selection, outcome]), (signal) => loadQuestions(view, outcome, 0, 1, signal));
  const result = useLoaded(JSON.stringify([selection, index]), (signal) => run(view, models, signal));
  const accuracy = useLoaded("accuracy", loadAccuracy);

  // the question must belong to the filter
  const indices = list.fresh ? list.data!.indices : null;
  useEffect(() => {
    if (!indices || indices.includes(index)) return;
    if (indices.length) change({ index: indices[0] });
    else change({ outcome: null });
  }, [indices, index, change]);
  useEffect(() => { setPinned(null); setPointed(null); }, [view.task, index]);

  const shown = result.data;
  const position = list.data ? list.data.indices.indexOf(index) : -1;
  const move = (by: number) => list.data && change({ index: list.data.indices[(position + by + list.data.total) % list.data.total] });
  const random = () => list.data && change({ index: list.data.indices[Math.floor(Math.random() * list.data.total)] });
  const pin = (id: string | null) => setPinned((old) => (old === id ? null : id));

  const traces = shown?.traces;
  const complete = traces?.age_shift?.attention ? (traces as Traces) : null;
  const present = traces ? CONDITIONS.flatMap((c) => traces[c] ?? []) : [];
  const learned = findConfiguration(models, view)!.learned[view.seed];
  const { rule, ...example } = models.example;
  const isDefault = (Object.keys(example) as (keyof typeof example)[]).every((k) => example[k] === view[k]);
  const error = result.error ?? list.error;

  const noise = view.model === "BoW" ? "" : `, ${view.training === "standard" ? "no" : TRAININGS[view.training].toLowerCase()} noise`;
  const sidebar = (
    <Setup name="Experiment" summary={`${view.task}, ${MODELS[view.model].toLowerCase()}${noise}, ${view.level} distractors, seed ${view.seed}`}>
      <Controls models={models} value={selection} onChange={(next) => change({ ...closest(models, next), ...(next.task !== view.task ? { index: 0, outcome: null } : {}) })} />
      {list.data && <Outcomes questions={list.data} bagOfWords={bagOfWords} value={outcome} onChange={(next) => change({ outcome: next })} />}
    </Setup>
  );

  return (
    <Shell page="Explorer" sidebar={sidebar}>
      <div className="title">
        <h1>When does neural memory fail?</h1>
        <p>One question, three versions of its story. Only the ages change, then unrelated sentences are added.</p>
      </div>

      {error && <p className="message" role="alert">{error} <button className="button" onClick={() => { result.retry(); list.retry(); }}>Try again</button></p>}
      {!learned && (
        <p className="message"><strong>Task not learned.</strong> This model answers fewer than 60% of its clean training questions correctly. Its answers here say little about distractors.</p>
      )}

      {shown && (
        <div className={`result ${result.fresh ? "" : "loading"}`} aria-busy={!result.fresh}>
          <div className="compare">
            <section className="run" aria-label="Question and answers">
              <div className="question">
                <p className="count">
                  Test question {shown.view.index}{position >= 0 && <span> ({(position + 1).toLocaleString("en")} of {list.data!.total.toLocaleString("en")})</span>}
                </p>
                <div className="pager">
                  <button className="button" onClick={() => move(-1)} aria-label="Previous question">←</button>
                  <button className="button" onClick={() => move(1)} aria-label="Next question">→</button>
                  <button className="button" onClick={random}>Random</button>
                  <button className="button" onClick={() => setBrowsing(true)}>Browse</button>
                </div>
                <h2>{shown.detail.question}</h2>
                <p className="truth">Correct answer <strong>{shown.detail.answer}</strong></p>
              </div>
              <div className="panels">
                {CONDITIONS.map((c) => <Answer key={c} condition={c} level={shown.view.level} trace={traces![c] ?? null} hasAges={!!traces!.age_shift} />)}
              </div>
              <div className="live">
                <p role="status">
                  <span className="hidden">{shown.detail.question} {CONDITIONS.flatMap((c) => traces![c] ? `${conditionName(c, shown.view.level)}: ${traces![c].prediction}, ${traces![c].correct ? "correct" : "wrong"}.` : []).join(" ")} </span>
                  {present.every((t) => t.matches_published)
                    ? `Computed now with seed ${shown.view.seed}. Equal to the published answers.`
                    : "Computed now. At least one answer differs from the published one."}
                </p>
                {isDefault && <details><summary>Why this question?</summary><p>{rule}</p></details>}
              </div>
            </section>
            {accuracy.data && list.data && <Averages rows={accuracy.data} view={view} questions={Object.values(list.data.counts).reduce((a, b) => a + b, 0)} />}
          </div>

          {complete ? (
            <section className="figure" aria-labelledby="figure-title">
              <div className="figure-head">
                <h2 id="figure-title">Where the model looks</h2>
                <ul className="legend">
                  <li>◆ anchor{shown.view.task !== "QA1" && ", the fact about the object"}</li>
                  {shown.view.task !== "QA1" && <li>◇ other supporting fact</li>}
                  <li><i className="mark hatched" /> distractor</li>
                  <li>attention 0 <Ramp /> 1</li>
                </ul>
              </div>
              <MemoryFigure rows={CONDITIONS.map((c) => ({ key: c, name: conditionName(c, shown.view.level), trace: { ...complete[c], attention: complete[c].attention! } }))}
                links={[{ text: "ages move", kind: "move" }, { text: "same ages, gaps filled", kind: "keep" }]}
                label="Attention of each hop on each sentence, placed by sentence age, in the three conditions. The table below gives the same values."
                active={pointed ?? pinned} onPoint={setPointed} onPin={pin} />
              <Readout id={pointed ?? pinned} sentences={shown.detail.stories.distractors!} traces={complete} />
              <p className="small">Attention shows where the model reads. It does not prove how it reasons.</p>
            </section>
          ) : (
            <p className="message">Bag of words mixes all words of the story. It has no ages and no attention to show.</p>
          )}

          <details className="sentences" open={details} onToggle={(e) => setDetails(e.currentTarget.open)}>
            <summary>
              <h2>Sentence by sentence</h2>
              <span>{shown.detail.stories.clean!.length} original sentences and {shown.view.level} distractors{complete && ", with exact ages and attention"}</span>
            </summary>
            {shown.detail.sentences_removed > 0 && (
              <p className="small">The memory keeps the last 50 original sentences. {shown.detail.sentences_removed} older sentences of this story are not seen by any model.</p>
            )}
            <StoryTable traces={(complete ?? { clean: { ...traces!.clean, attention: null } }) as Traces} sentences={shown.detail.stories.distractors!} level={shown.view.level}
              active={pointed ?? pinned} pinned={pinned} onPoint={setPointed} onPin={pin} />
          </details>
        </div>
      )}

      <Footer />

      {browsing && <Browse view={view} onChoose={(i) => change({ index: i })} onClose={() => setBrowsing(false)} />}
    </Shell>
  );
}
