import { useEffect, useState } from "react";
import { loadAccuracy, loadQuestion, loadQuestions, loadTable, runTrace, type Models, type Outcome, type Sentence } from "../api/client";
import { AnswerCard, DetailsButton } from "../components/Answer";
import { Averages } from "../components/Averages";
import { Browse } from "../components/Browse";
import { Controls } from "../components/Controls";
import { MemoryFigure, type Traces } from "../components/MemoryFigure";
import { More } from "../components/More";
import { Outcomes } from "../components/Outcomes";
import { agesOf, QuestionBar } from "../components/QuestionBar";
import { Footer, Setup, Shell } from "../components/Shell";
import { Ramp } from "../components/Ramp";
import { Standing } from "../components/Standing";
import { StoryTable } from "../components/StoryTable";
import { Terms } from "../components/Terms";
import type { Hypothesis, OriginalNoise } from "../results/data";
import { Link } from "../router";
import { conditionName, CONDITIONS, conditionText, MODELS, outcomeName, TRAININGS, weight } from "../labels";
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
  const [words, setWords] = useState(false); // more words in the answers
  const [pointed, setPointed] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const { index, outcome, ...selection } = view;
  const bagOfWords = view.model === "BoW";

  const list = useLoaded(JSON.stringify([selection, outcome]), (signal) => loadQuestions(view, outcome, 0, 1, signal));
  const result = useLoaded(JSON.stringify([selection, index]), (signal) => run(view, models, signal));
  const accuracy = useLoaded("published", async () => ({ rows: await loadAccuracy(), hypotheses: await loadTable<Hypothesis>("hypotheses"), original: await loadTable<OriginalNoise>("original_noise") }));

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
  const kind: Outcome | null = !traces ? null : !traces.clean!.correct ? "wrong_on_clean" : traces.age_shift && !traces.age_shift.correct ? "lost_with_ages" : !traces.distractors!.correct ? "lost_with_content" : "correct";
  const questions = list.data ? Object.values(list.data.counts).reduce((a, b) => a + b, 0) : 0;
  const learned = findConfiguration(models, view)!.learned[view.seed];
  const { rule, ...example } = models.example;
  const isDefault = (Object.keys(example) as (keyof typeof example)[]).every((k) => example[k] === view[k]);
  const error = result.error ?? list.error;

  const noise = view.model === "BoW" ? "" : `, ${view.training === "standard" ? "no" : TRAININGS[view.training].toLowerCase()} age noise`;
  const sidebar = (
    <Setup name="Experiment setup" summary={`${view.task}, ${MODELS[view.model].toLowerCase()}${noise}, ${view.level} distractors, seed ${view.seed}`}>
      <h2 className="setup-title">Experiment setup</h2>
      <Controls models={models} value={selection} onChange={(next) => change({ ...closest(models, next), ...(next.task !== view.task ? { index: 0, outcome: null } : {}) })} />
      {list.data && <Outcomes questions={list.data} bagOfWords={bagOfWords} value={outcome} onChange={(next) => change({ outcome: next })} />}
    </Setup>
  );

  return (
    <Shell page="Explorer" sidebar={sidebar}>
      <div className="title">
        <h1>When does neural memory fail?</h1>
        <p>
          Unrelated sentences add content to a story, and they make its facts older. In the models that learned their task without age noise, most of the lost accuracy already appears when only the ages change. <Link to="/results?view=contrasts">See the evidence</Link>
        </p>
        <Terms />
      </div>

      {error && <p className="message" role="alert">{error} <button className="button" onClick={() => { result.retry(); list.retry(); }}>Try again</button></p>}
      {!learned && (
        <p className="message"><strong>Task not learned.</strong> This model answers fewer than 60% of its clean training questions correctly. Its answers here say little about distractors.</p>
      )}

      {shown && (
        <div className={`result ${result.fresh ? "" : "loading"}`} aria-busy={!result.fresh}>
          <QuestionBar question={shown.detail.question} answer={shown.detail.answer} index={shown.view.index}
            place={position >= 0 ? `${(position + 1).toLocaleString("en")} of ${list.data!.total.toLocaleString("en")}` : null}
            story={shown.detail.stories.clean!} moved={traces!.age_shift ? { ages: agesOf(shown.detail.stories.age_shift!), name: `among ${shown.view.level} distractors` } : null}
            onMove={move} onRandom={random} onBrowse={() => setBrowsing(true)} />
          <div className="compare">
            <section className="run" aria-label="Answers">
              <div className="panels">
                {CONDITIONS.map((c) => (
                  <AnswerCard key={c} look={c} title={conditionName(c, shown.view.level)} text={conditionText(c, shown.view.level, !!traces!.age_shift)} trace={traces![c] ?? null} details={words} />
                ))}
              </div>
              <div className="live">
                <div role="status">
                  <span className="hidden">{shown.detail.question} {CONDITIONS.flatMap((c) => traces![c] ? `${conditionName(c, shown.view.level)}: ${traces![c].prediction}, ${traces![c].correct ? "correct" : "incorrect"}.` : []).join(" ")} </span>
                  <Standing live>
                    {present.every((t) => t.matches_published)
                      ? `computed now (seed ${shown.view.seed}), equal to the published answers`
                      : "computed now. At least one answer differs from the published one."}
                  </Standing>
                </div>
                <DetailsButton open={words} onToggle={() => setWords(!words)} />
              </div>
              {result.fresh && list.fresh && (
                <div className="same-result">
                  <p><i className={`swatch ${kind}`} /><span><b>{outcomeName(kind!, bagOfWords)}.</b> {list.data!.counts[kind!]!.toLocaleString("en")} of {questions.toLocaleString("en")} questions have this result with this model and seed.{isDefault && " This one is a chosen example."}</span></p>
                  {isDefault && <More label="How it was chosen">{rule}</More>}
                </div>
              )}
            </section>
            {accuracy.data && list.data && <Averages {...accuracy.data} view={view} questions={questions} />}
          </div>

          {complete ? (
            <section className="figure panel" aria-labelledby="figure-title">
              <header className="panel-head">
                <h2 id="figure-title">Attention over memory</h2>
                <p>Attention shows where the model reads. It is not proof of reasoning.</p>
              </header>
              <MemoryFigure rows={CONDITIONS.map((c) => ({ key: c, name: conditionName(c, shown.view.level), trace: { ...complete[c], attention: complete[c].attention! } }))}
                links={[{ text: "ages move", kind: "move" }, { text: "same ages, gaps filled", kind: "keep" }]}
                label="Attention of each hop on each sentence, placed by sentence age, in the three conditions. The table below gives the same values."
                active={pointed ?? pinned} onPoint={setPointed} onPin={pin} />
              <Readout id={pointed ?? pinned} sentences={shown.detail.stories.distractors!} traces={complete} />
              <ul className="legend panel-foot">
                <li>Attention 0 <Ramp /> 1</li>
                <li>◆ Anchor{shown.view.task !== "QA1" && ", the fact about the object"}</li>
                {shown.view.task !== "QA1" && <li>◇ Other supporting fact</li>}
                <li><i className="mark hatched" /> Distractor</li>
                <li><i className="mark line-age" /> Change of age</li>
              </ul>
            </section>
          ) : (
            <p className="message">Bag of words mixes all words of the story. It has no ages and no attention to show.</p>
          )}

          <details id="story" className="sentences panel" open={details} onToggle={(e) => setDetails(e.currentTarget.open)}>
            <summary>
              <h2>Full story</h2>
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
