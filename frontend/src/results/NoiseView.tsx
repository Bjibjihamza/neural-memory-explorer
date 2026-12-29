import { useState } from "react";
import type { AccuracyRow } from "../api/client";
import { Forest, ForestKey, type ForestRow } from "./Forest";
import { interval, KINDS, points, TASK_LIST, type OriginalNoise, type ResultsData } from "./data";
import { Lines } from "./Lines";
import { MarkerKey } from "./Marker";
import { More } from "../components/More";

const THREE = KINDS.filter((k) => k.model === "3-hop");
const row = (r: OriginalNoise): ForestRow => ({ id: r.question + r.task, label: r.task, mean: r.mean, values: r.values, low: r.seed_low, high: r.seed_high, story: [r.story_low, r.story_high] });

/** The model with 3 hops after the three kinds of training. */
export function NoiseView({ data, condition, level, onLevel, onValues }: { data: ResultsData; condition: AccuracyRow["condition"]; level: number; onLevel: (n: number) => void; onValues: () => void }) {
  const [active, setActive] = useState<string | null>(null);
  const extended = data.hypotheses.filter((h) => h.hypothesis.startsWith("H4"));
  const original = (question: string) => data.originalNoise.filter((r) => r.question === question && r.distractors === "draw 42");
  return (
    <>
      <div className="three">
        {TASK_LIST.map((task) => <Lines key={task} data={data} task={task} kinds={THREE} condition={condition} level={level} active={active} onLevel={onLevel} onActive={setActive} />)}
      </div>
      <MarkerKey noiseOnly><button className="text-button" onClick={onValues}>Exact values on the Models view</button></MarkerKey>

      <section className="panel" aria-labelledby="effects-title">
      <header className="panel-head"><h2 id="effects-title">Effects with 20 distractors</h2></header>
      <ForestKey />
      <div className="three effects">
        <section>
          <h3>Accuracy gained with extended age noise</h3>
          <p className="status">Planned, H4a to H4c. All supported.</p>
          <Forest label="Accuracy gained with extended age noise" domain={[-2, 38]} compact rows={extended.map((h) => ({ id: h.hypothesis, label: h.hypothesis, mean: h.mean, values: h.values, low: h.seed_low, high: h.seed_high, story: [h.story_low, h.story_high], minimum: h.predicted_minimum }))} />
          <Values rows={extended.map((h, i) => [TASK_LIST[i], h.mean, h.seed_low, h.seed_high])} />
        </section>
        <section>
          <h3>Age contrast that remains with original age noise</h3>
          <p className="status">Follow-up. At least 5 points on QA1 and QA2, inconclusive on QA3, where the seed interval starts just below 5.</p>
          <Forest label="Age contrast that remains with original age noise" domain={[-2, 38]} compact rows={original("O1").sort(byTask).map((r) => ({ ...row(r), minimum: 0.05 }))} />
          <Values rows={original("O1").sort(byTask).map((r) => [r.task, r.mean, r.seed_low, r.seed_high, r.answer!])} />
        </section>
        <section>
          <h3>Reduction of the age contrast by original age noise</h3>
          <p className="status">Follow-up. Smaller on every task and in every seed.</p>
          <Forest label="Reduction of the age contrast by original age noise" domain={[-2, 38]} compact rows={original("O2").sort(byTask).map(row)} />
          <Values rows={original("O2").sort(byTask).map((r) => [r.task, r.mean, r.seed_low, r.seed_high])} />
        </section>
      </div>
      <p className="small">Extended age noise covers 0 to 20 empty ages, the range of the largest test. Nothing is known beyond this range.</p>
      <More label="The two kinds of noise">Original age noise adds at most one empty age to a QA1 story and at most five in QA2 and QA3. Extended age noise adds 0 to 20. Adding noise to positions in training is an idea of earlier work.</More>
      </section>
    </>
  );
}

const byTask = (a: OriginalNoise, b: OriginalNoise) => a.task.localeCompare(b.task);

/** Rows in the same order as the figure above. */
const Values = ({ rows }: { rows: [string, number, number, number, string?][] }) => (
  <ol className="values">
    {rows.map(([task, value, low, high, answer]) => <li key={task}><b>{task}</b> {points(value)} <span>{interval(low, high, answer ? 0.05 : undefined)}</span>{answer === "inconclusive" && <i>inconclusive</i>}</li>)}
  </ol>
);
