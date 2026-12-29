import type { Task, Training } from "../api/client";
import { useWidth } from "../useWidth";
import { contrastSeeds, KINDS, kindId, learned, mean, noiseName, points, TASK_LIST, type Kind, type ResultsData } from "./data";
import { MarkerIcon } from "./Marker";
import { MODELS } from "../labels";
import { More } from "../components/More";

const FROM = -3, TO = 40;

function Bars({ age, content }: { age: number[]; content: number[] }) {
  const [ref, width] = useWidth();
  const x = (v: number) => 4 + ((100 * v - FROM) / (TO - FROM)) * (width - 10);
  const lane = (values: number[], y: number, fill: string, color: string) => (
    <g>
      <rect x={Math.min(x(0), x(mean(values)))} y={y} width={Math.abs(x(mean(values)) - x(0))} height="15" fill={fill} stroke={color} strokeWidth="1" />
      {values.map((v, k) => <circle key={k} cx={x(v)} cy={y + 7.5} r="3.6" fill="#fff" stroke={color} strokeWidth="1.6"><title>{`Seed ${42 + k}: ${points(v)} points`}</title></circle>)}
    </g>
  );
  return (
    <div ref={ref}>
      {width > 0 && (
        <svg width={width} height="50" role="img" aria-label={`Five seeds. Ages: ${age.map(points).join(", ")}. Content: ${content.map(points).join(", ")}.`}>
          <defs><pattern id="bar-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#fff" /><rect width="1.6" height="5" fill="#4a4f5a" /></pattern></defs>
          {[0, 10, 20, 30, 40].map((t) => <line key={t} x1={x(t / 100)} x2={x(t / 100)} y1="0" y2="50" stroke={t ? "#e3e3e3" : "#1a1a1a"} />)}
          {lane(age, 7, "#00907f", "#00695c")}
          {lane(content, 28, "url(#bar-hatch)", "#4a4f5a")}
        </svg>
      )}
    </div>
  );
}

function Axis() {
  const [ref, width] = useWidth();
  const x = (t: number) => 4 + ((t - FROM) / (TO - FROM)) * (width - 10);
  return <div ref={ref}>{width > 0 && <svg width={width} height="20" aria-hidden="true">{(width < 80 ? [0, 40] : width < 130 ? [0, 20, 40] : [0, 10, 20, 30, 40]).map((t) => <text key={t} x={x(t)} y="14" textAnchor={t === 40 ? "end" : "middle"}>{t}</text>)}</svg>}</div>;
}

/** The loss in two steps: first only the ages change, then the distractors are added. */
export function ContrastsView({ data, level, training }: { data: ResultsData; level: number; training: Training }) {
  const rows = TASK_LIST.flatMap((task) =>
    KINDS.filter((k) => k.training === training && k.model !== "BoW" && learned(data.accuracy, task, k)).flatMap((k) => {
      const values = contrastSeeds(data, task, k, level);
      return values ? [{ task, k, ...values }] : [];
    }),
  ) as { task: Task; k: Kind; age: number[]; content: number[] }[];
  const noise = training === "standard" ? "Without age noise" : `With ${noiseName(training)}`;
  const always = rows.every((r) => r.age.every((a, i) => a > r.content[i]));
  return (
    <section className="panel">
      <p className="finding">
        {always
          ? `${noise}, the ages cost more than the content in every seed of ${rows.length === 1 ? "this experiment" : `all ${rows.length} experiments`}.`
          : `${noise}, the order is not the same in every seed. ${training === "random_age" ? "Both losses are small." : ""}`}
      </p>
      <ul className="legend spaced">
        <li><i className="patch lost_with_ages" /> age contrast: from the clean story to changed ages</li>
        <li><i className="patch lost_with_content" /> content contrast: from changed ages to added distractors</li>
        <li>circles: one seed each</li>
      </ul>
      <table className="numbers-table contrast-table">
        <caption>Accuracy lost with {level} distractors, in percentage points. Only models that learned their task.</caption>
        <thead><tr><th scope="col">Experiment</th><th scope="col"><span className="hidden">Each seed</span><Axis /></th><th scope="col">Ages</th><th scope="col">Content</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.task + kindId(r.k)}>
              <th scope="row"><MarkerIcon kind={r.k} /><b>{r.task}</b>, {MODELS[r.k.model]}</th>
              <td className="chart"><Bars age={r.age} content={r.content} /></td>
              <td className="age-value">{points(mean(r.age))}</td>
              <td>{points(mean(r.content))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="small">The two contrasts are steps of one test in a fixed order, not independent causes.</p>
      <More label="How far this goes">This comparison was not one of the planned hypotheses. The experiments share questions, distractors and models, so they are not independent successes, and there is no p-value.</More>
    </section>
  );
}
