import { useState } from "react";
import type { AccuracyRow } from "../api/client";
import { Forest, ForestKey, type ForestRow } from "./Forest";
import { interval, KINDS, kindId, kindName, mean, points, seeds, TASK_LIST, type OriginalNoise, type ResultsData } from "./data";
import { Lines } from "./Lines";
import { MarkerIcon } from "./Marker";

const THREE = KINDS.filter((k) => k.model === "3-hop");
const row = (r: OriginalNoise): ForestRow => ({ id: r.question + r.task, label: r.task, mean: r.mean, values: r.values, low: r.seed_low, high: r.seed_high, story: [r.story_low, r.story_high] });

/** The model with 3 hops after the three kinds of training. */
export function NoiseView({ data, condition, level, onLevel }: { data: ResultsData; condition: AccuracyRow["condition"]; level: number; onLevel: (n: number) => void }) {
  const [active, setActive] = useState<string | null>(null);
  const extended = data.hypotheses.filter((h) => h.hypothesis.startsWith("H4"));
  const original = (question: string) => data.originalNoise.filter((r) => r.question === question && r.distractors === "draw 42");
  return (
    <>
      <div className="three">
        {TASK_LIST.map((task) => <Lines key={task} data={data} task={task} kinds={THREE} condition={condition} level={level} active={active} onLevel={onLevel} onActive={setActive} />)}
      </div>
      <table className="numbers-table models">
        <caption>Accuracy in percent of the model with 3 hops, {level ? condition === "distractors" ? `${level} distractors` : `ages of ${level} distractors` : "clean stories"}, mean of five seeds</caption>
        <thead><tr><th scope="col">Noise in training</th>{TASK_LIST.map((t) => <th key={t} scope="col">{t}</th>)}</tr></thead>
        <tbody onPointerLeave={() => setActive(null)}>
          {THREE.map((k) => (
            <tr key={kindId(k)} className={active === kindId(k) ? "active" : undefined} onPointerEnter={() => setActive(kindId(k))}>
              <th scope="row"><MarkerIcon kind={k} />{kindName(k)}</th>
              {TASK_LIST.map((t) => <td key={t}>{points(mean(seeds(data.accuracy, t, k, condition, level)))}</td>)}
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="part">Effects with 20 distractors</h2>
      <ForestKey />
      <div className="three effects">
        <section>
          <h3>Accuracy gained with extended noise</h3>
          <p className="status">Planned, H4a to H4c. All supported.</p>
          <Forest label="Accuracy gained with extended noise" domain={[-2, 38]} compact rows={extended.map((h) => ({ id: h.hypothesis, label: h.hypothesis, mean: h.mean, values: h.values, low: h.seed_low, high: h.seed_high, story: [h.story_low, h.story_high], minimum: h.predicted_minimum }))} />
          <Values rows={extended.map((h, i) => [TASK_LIST[i], h.mean, h.seed_low, h.seed_high])} />
        </section>
        <section>
          <h3>Age contrast that remains with original noise</h3>
          <p className="status">Follow-up. At least 5 points on QA1 and QA2, inconclusive on QA3, where the seed interval starts just below 5.</p>
          <Forest label="Age contrast that remains with original noise" domain={[-2, 38]} compact rows={original("O1").sort(byTask).map((r) => ({ ...row(r), minimum: 0.05 }))} />
          <Values rows={original("O1").sort(byTask).map((r) => [r.task, r.mean, r.seed_low, r.seed_high, r.answer!])} />
        </section>
        <section>
          <h3>Reduction of the age contrast by original noise</h3>
          <p className="status">Follow-up. Smaller on every task and in every seed.</p>
          <Forest label="Reduction of the age contrast by original noise" domain={[-2, 38]} compact rows={original("O2").sort(byTask).map(row)} />
          <Values rows={original("O2").sort(byTask).map((r) => [r.task, r.mean, r.seed_low, r.seed_high])} />
        </section>
      </div>
      <p className="small">Original noise adds at most one empty age to a QA1 story and at most five in QA2 and QA3. Extended noise adds 0 to 20, the range of the largest test. Nothing is known beyond this range. Adding noise to positions in training is an idea of earlier work.</p>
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
