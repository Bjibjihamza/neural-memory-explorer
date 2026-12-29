import { useEffect, useState } from "react";
import { runGaps, type GapAnswer, type Gaps, type Task } from "../api/client";
import { AnswerCard, DetailsButton } from "../components/Answer";
import { MemoryFigure } from "../components/MemoryFigure";
import { More } from "../components/More";
import { agesOf, QuestionBar } from "../components/QuestionBar";
import { Ramp } from "../components/Ramp";
import { Standing } from "../components/Standing";
import { percent, weight } from "../labels";
import { mean, points, roundingShows } from "../results/data";
import { useLoaded } from "../state";
import { useWidth } from "../useWidth";
import { countAges, GAPS, gapSeeds, SEEDS, SOURCES, type AgesData, type Noise } from "./data";

interface Case { task: Task; training: Noise; seed: number; gap: number; question: number }
const attentions = (a: GapAnswer, k: number) => a.attention.map((w) => (w[k] < 0.01 ? "< .01" : weight(w[k]))).join(" / ");

/** Published accuracy after a gap at each place. Same signs as in the article: filled is after, open is before. */
function Published({ data, task, training, seed, gap, onGap }: { data: AgesData; onGap: (gap: number) => void } & Omit<Case, "question">) {
  const [ref, W] = useWidth();
  const H = 180, L = 30, R = 6, T = 10, B = 38, amounts = [0, ...GAPS];
  const x = (n: number) => L + 12 + (n / 10) * (W - L - R - 24), y = (a: number) => T + (1 - a) * (H - T - B);
  const at = (where: "before" | "after", n: number) => gapSeeds(data, task, training, where, n);
  const differences = at("before", gap).map((b, k) => b - at("after", gap)[k]);
  return (
    <aside className="averages panel" aria-labelledby="averages-title">
      <header>
        <h2 id="averages-title">Published accuracy</h2>
        <Standing>mean of five seeds, {countAges(data, task, SOURCES.clean).total.toLocaleString("en")} questions</Standing>
      </header>
      <dl>
        <div><dt>Normal ages</dt><dd>{points(mean(at("after", 0)))}%</dd></div>
        <div><dt>Gap of {gap} before</dt><dd>{points(mean(at("before", gap)))}%</dd></div>
        <div className="ages"><dt>Gap of {gap} after</dt><dd>{points(mean(at("after", gap)))}%</dd></div>
      </dl>
      <figure>
        <div ref={ref}>{W > 0 && <svg width={W} height={H} role="img" aria-label={`Accuracy with gaps of 0, 1, 2, 3, 5 and 10. Before the anchor: ${amounts.map((n) => points(mean(at("before", n)))).join(", ")}. After the anchor: ${amounts.map((n) => points(mean(at("after", n)))).join(", ")} percent.`}>
          <rect x={x(gap) - 9} y={T - 6} width="18" height={H - T - B + 12} fill="#e6e9ef" />
          {[0, 0.5, 1].map((a) => <g key={a}><line x1={L} x2={W - R} y1={y(a)} y2={y(a)} stroke="#d9dce2" /><text x={L - 6} y={y(a) + 4} textAnchor="end">{100 * a}</text></g>)}
          {amounts.map((n) => <text key={n} x={x(n)} y={H - B + 18} textAnchor="middle" className={n === gap ? "chosen" : undefined}>{n}</text>)}
          <text x={W - R} y={H - 4} textAnchor="end">empty ages in the gap</text>
          {(["before", "after"] as const).map((where) => (
            <g key={where} stroke="#00907f" fill="#00907f">
              <path d={amounts.map((n, i) => `${i ? "L" : "M"}${x(n)} ${y(mean(at(where, n)))}`).join("")} fill="none" strokeWidth="1.8" strokeDasharray={where === "before" ? "4 3" : undefined} />
              {amounts.map((n) => at(where, n).map((a, k) => <line key={`${n}-${k}`} x1={x(n) - 7} x2={x(n) + 7} y1={y(a)} y2={y(a)} strokeWidth={SEEDS[k] === seed ? 1.8 : 0.9} opacity={SEEDS[k] === seed ? 1 : 0.4} />))}
              {amounts.map((n) => <path key={n} d={`M${x(n)} ${y(mean(at(where, n))) - 5}l5 5l-5 5l-5 -5z`} fill={where === "before" ? "#fff" : "#00907f"} strokeWidth="1.5" />)}
            </g>
          ))}
          {GAPS.map((n) => <rect key={n} x={x(n) - 10} y="0" width="20" height={H - 14} fill="transparent" stroke="none" className="pick" onClick={() => onGap(n)} />)}
        </svg>}</div>
        <figcaption>
          <span><svg width="28" height="12" aria-hidden="true"><path d="M0 6H28" stroke="#00907f" strokeWidth="1.8" /><path d="M14 1l5 5l-5 5l-5 -5z" fill="#00907f" /></svg>gap after</span>
          <span><svg width="28" height="12" aria-hidden="true"><path d="M0 6H28" stroke="#00907f" strokeWidth="1.8" strokeDasharray="4 3" /><path d="M14 1l5 5l-5 5l-5 -5z" fill="#fff" stroke="#00907f" strokeWidth="1.5" /></svg>gap before</span>
        </figcaption>
      </figure>
      <div className="contrasts">
        <p><b className="tint-age">{points(mean(differences))} <abbr title="percentage points">pp</abbr></b> between the two places</p>
        <p className="note">From {points(Math.min(...differences))} to {points(Math.max(...differences))} between seeds.{roundingShows(mean(at("before", gap)), mean(at("after", gap))) && " Computed before rounding."}</p>
        <More label="May overstate the effect of the new age">A gap before the anchor also separates it from older sentences, which may help the model.</More>
      </div>
    </aside>
  );
}

/** The live answers of this question at every gap. A column is also a choice. */
function EveryGap({ result, gap, onGap }: { result: Gaps; gap: number; onGap: (gap: number) => void }) {
  const at = (where: "before" | "after", amount: number) => result.answers.find((a) => (amount ? a.where === where && a.amount === amount : a.where === "none"))!;
  return (
    <table className="every-gap">
      <caption>Answer, and probability of the correct answer “{result.answer}”</caption>
      <thead><tr><th scope="col">Empty ages</th><th scope="col">Before the anchor</th><th scope="col">After the anchor</th></tr></thead>
      <tbody>
        {[0, ...GAPS].map((n) => (
          <tr key={n} className={n === gap ? "chosen" : undefined}>
            <th scope="row">{n === 0 ? <span>0</span> : <button aria-pressed={n === gap} aria-label={`Show a gap of ${n}`} onClick={() => onGap(n)}>{n}</button>}</th>
            {(["before", "after"] as const).map((where) => {
              const a = at(where, n);
              return (
                <td key={where}>
                  <span className={a.correct ? "said" : "said wrong"}>{a.prediction}{!a.correct && <span className="hidden">, incorrect</span>}</span>
                  <span className="track" aria-hidden="true"><i style={{ width: `${100 * a.probability_of_correct}%` }} /></span>
                  <small>{percent(a.probability_of_correct)}</small>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Readout({ id, versions }: { id: string | null; versions: [string, GapAnswer][] }) {
  const k = versions[0][1].sentences.findIndex((s) => s.id === id);
  if (k < 0) return <p className="readout idle">Select a sentence to read it with its exact values.</p>;
  return (
    <p className="readout">
      <strong>{versions[0][1].sentences[k].text}</strong>
      {versions.map(([name, a]) => <span key={name}>{name}: <b className="age-value">age {a.sentences[k].age}</b>, attention {attentions(a, k)}</span>)}
    </p>
  );
}

export function GapView({ data, value, isExample, onChange }: { data: AgesData; value: Case; isExample: boolean; onChange: (part: Partial<Case>) => void }) {
  const { task, training, seed, gap, question } = value;
  const total = countAges(data, task, SOURCES.clean).total;
  const { data: loaded, fresh, error, retry } = useLoaded(JSON.stringify([task, training, seed, question]), async (signal) => ({ result: await runGaps({ task, training, seed, index: question }, signal), task, seed, question }));
  const [words, setWords] = useState(false);
  const [pointed, setPointed] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  useEffect(() => { setPointed(null); setPinned(null); }, [task, question]);
  const onGap = (n: number) => onChange({ gap: n });

  const result = loaded?.result;
  const find = (where: GapAnswer["where"], amount: number) => result!.answers.find((a) => a.where === where && a.amount === amount)!;
  const versions: [string, GapAnswer][] = result ? [["normal", find("none", 0)], ["gap before", find("before", gap)], ["gap after", find("after", gap)]] : [];
  const anchorAges = versions.map(([, a]) => a.sentences.find((s) => s.anchor)!.age);
  const cards = [
    { look: "clean", title: "Normal ages", text: `The anchor has age ${anchorAges[0]}` },
    { look: "gap-before", title: "Gap before the anchor", text: `Older sentences move, the anchor keeps age ${anchorAges[1]}` },
    { look: "age_shift", title: "Gap after the anchor", text: `The anchor moves too, from age ${anchorAges[0]} to age ${anchorAges[2]}` },
  ];
  const active = pointed ?? pinned;
  const pin = (id: string | null) => setPinned((old) => (old === id ? null : id));

  return (
    <>
      {error && <p className="message" role="alert">{error} <button className="button" onClick={retry}>Try again</button></p>}
      {loaded && result && (
        <div className={`result ${fresh ? "" : "loading"}`} aria-busy={!fresh}>
          <QuestionBar question={result.question} answer={result.answer} index={loaded.question} place={`${(loaded.question + 1).toLocaleString("en")} of ${total.toLocaleString("en")}`}
            story={versions[0][1].sentences} moved={{ ages: agesOf(versions[2][1].sentences), name: `with a gap of ${gap} after the anchor` }}
            onMove={(by) => onChange({ question: (question + total + by) % total })} onRandom={() => onChange({ question: Math.floor(Math.random() * total) })} />
          <div className="compare">
            <section className="run" aria-label="Answers">
              <div className="panels">
                {cards.map((card, n) => <AnswerCard key={card.look} {...card} trace={{ ...versions[n][1], answer: result.answer }} details={words} />)}
              </div>
              <div className="live">
                <div role="status">
                  <span className="hidden">{result.question} {versions.map(([, a], n) => `${cards[n].title}: ${a.prediction}, ${a.correct ? "correct" : "incorrect"}.`).join(" ")}</span>
                  <Standing live>computed now. {result.matches_published ? "With normal ages, the answer equals the published one." : "With normal ages, the answer differs from the published one."}</Standing>
                </div>
                <DetailsButton open={words} onToggle={() => setWords(!words)} />
              </div>
              {isExample && (
                <div className="same-result">
                  <p><span><b>Chosen example.</b> This question was chosen to show the effect with these settings. It is not typical.</span></p>
                  <More label="How it was chosen">It is the first QA2 test question with at most 10 sentences that seed 42 without age noise answers correctly with normal ages and with a gap of five before the anchor, and wrongly with the same gap after it.</More>
                </div>
              )}
            </section>
            <Published data={data} task={task} training={training} seed={seed} gap={gap} onGap={onGap} />
          </div>

          <section className="figure panel" aria-labelledby="figure-title">
            <header className="panel-head">
              <h2 id="figure-title">One sentence makes the difference</h2>
              <p>Attention shows where the model reads. It is not proof of reasoning.</p>
            </header>
            <MemoryFigure label="Attention of each hop on each sentence, placed by sentence age, with normal ages, with a gap before the anchor, and with a gap after it. The table below gives the same values."
              rows={versions.map(([key, trace], n) => ({ key, name: cards[n].title, trace }))}
              links={[{ text: `gap of ${gap}`, kind: "move", strong: (s) => s.anchor }, { text: "only the anchor moves", kind: "move", strong: (s) => s.anchor }]}
              active={active} onPoint={setPointed} onPin={pin} />
            <Readout id={active} versions={versions} />
            <ul className="legend panel-foot">
              <li>Attention 0 <Ramp /> 1</li><li>◆ Anchor</li>{task !== "QA1" && <li>◇ Other supporting fact</li>}<li><i className="mark line-age" /> Change of age</li>
            </ul>
          </section>

          <details className="sentences panel">
            <summary><h2>This question at every gap</h2><span>live answers with 0 to 10 empty ages</span></summary>
            <EveryGap result={result} gap={gap} onGap={onGap} />
            <p className="small">One question is an illustration. The average over all test questions is the published result.</p>
          </details>

          <details id="story" className="sentences panel">
            <summary><h2>Full story</h2><span>{versions[0][1].sentences.length} sentences, with exact ages and attention</span></summary>
            {result.sentences_removed > 0 && <p className="small">The memory keeps the last 50 sentences. {result.sentences_removed} older sentences of this story are not seen by any model.</p>}
            <div className="scroll" tabIndex={0} role="region" aria-label="Table of sentences">
              <table className="numbers-table gap-table">
                <thead>
                  <tr><th scope="col">Sentence</th>{cards.map((c) => <th key={c.look} scope="col">{c.title}<small>age; attention of hops 1 / 2 / 3</small></th>)}</tr>
                </thead>
                <tbody>
                  {versions[0][1].sentences.map((s, k) => (
                    <tr key={s.id} className={active === s.id ? "active" : undefined}>
                      <th scope="row">{s.supporting && <span aria-hidden="true">{s.anchor ? "◆ " : "◇ "}</span>}{s.text}{s.supporting && <span className="hidden">{s.anchor ? " (anchor)" : " (supporting fact)"}</span>}</th>
                      {versions.map(([name, a]) => <td key={name}><b className="age-value">{a.sentences[k].age}</b> {attentions(a, k)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      )}
    </>
  );
}
