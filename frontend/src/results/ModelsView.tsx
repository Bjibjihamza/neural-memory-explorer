import { useState } from "react";
import type { AccuracyRow, Task, Training } from "../api/client";
import { Link } from "../router";
import { KINDS, kindId, kindName, learned, mean, points, seeds, TASK_LIST, type ResultsData } from "./data";
import { Lines } from "./Lines";
import { MarkerIcon, MarkerKey } from "./Marker";

/** Every published accuracy: three charts and one table that answer to each other. */
export function ModelsView(props: { data: ResultsData; condition: AccuracyRow["condition"]; level: number; training: Training | "all"; onLevel: (n: number) => void }) {
  const { data, condition, level, training } = props;
  const [pointed, setPointed] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [ranges, setRanges] = useState(false); // lowest and highest seed of each value
  const kinds = KINDS.filter((k) => (training === "all" || k.training === training) && (condition === "distractors" || k.model !== "BoW"));
  const active = kinds.some((k) => kindId(k) === (pointed ?? pinned)) ? (pointed ?? pinned) : null;

  const cell = (task: Task, k: (typeof KINDS)[number]) => {
    const values = seeds(data.accuracy, task, k, condition, level);
    if (!values.length) return <td key={task} className="not-run">not run</td>;
    const known = learned(data.accuracy, task, k);
    return (
      <td key={task} className={known ? undefined : "unlearned"}>
        <Link to={`/?task=${task}&model=${k.model}&training=${k.training}&seed=42&level=${level || 20}&question=0`} title="Open this experiment in the Explorer">{points(mean(values))}</Link>
        {ranges && <small>{points(Math.min(...values))} to {points(Math.max(...values))}</small>}{!known && <small>not learned</small>}
      </td>
    );
  };

  return (
    <>
      <div className="three">
        {TASK_LIST.map((task) => <Lines key={task} data={data} task={task} kinds={kinds} condition={condition} level={level} active={active} onLevel={props.onLevel} onActive={setPointed} />)}
      </div>
      <MarkerKey bagOfWords={condition === "distractors"} />
      <section className="panel" aria-labelledby="table-title">
      <header className="panel-head">
        <h2 id="table-title">Mean accuracy {level ? condition === "distractors" ? `with ${level} distractors` : `with the ages of ${level} distractors` : "on clean stories"}</h2>
        <button className="text-button" aria-pressed={ranges} onClick={() => setRanges(!ranges)}>{ranges ? "Hide seed ranges" : "Show seed ranges"}</button>
      </header>
      <table className="numbers-table models">
        <caption>Percent of the test questions, mean of five seeds{ranges && ", then the lowest and the highest seed"}. Select a number to open the experiment.</caption>
        <thead><tr><th scope="col">Model and age noise</th>{TASK_LIST.map((t) => <th key={t} scope="col">{t}</th>)}</tr></thead>
        <tbody onPointerLeave={() => setPointed(null)}>
          {kinds.map((k) => (
            <tr key={kindId(k)} className={active === kindId(k) ? "active" : undefined} onPointerEnter={(e) => e.pointerType === "mouse" && setPointed(kindId(k))}>
              <th scope="row"><button aria-pressed={pinned === kindId(k)} onClick={() => setPinned(pinned === kindId(k) ? null : kindId(k))}><MarkerIcon kind={k} />{kindName(k)}</button></th>
              {TASK_LIST.map((t) => cell(t, k))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small">Not learned: fewer than 60% of the clean training questions correct. Such a model has little to lose, so a small loss is not robustness.</p>
      </section>
    </>
  );
}
