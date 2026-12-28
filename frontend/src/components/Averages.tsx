import type { AccuracyRow, Selection } from "../api/client";
import { describeModel, MODEL_COLORS } from "../labels";

const LEVELS = [0, 5, 10, 20];
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const points = (value: number) => (100 * value).toFixed(1);

/** Published accuracy of the chosen model on all test questions, five seeds. Kept apart from the single question above. */
export function Averages({ rows, view, questions }: { rows: AccuracyRow[]; view: Selection; questions: number }) {
  const own = rows.filter((r) => r.task === view.task && r.model === view.model && r.training === view.training);
  const at = (condition: AccuracyRow["condition"], level: number) => own.filter((r) => r.condition === condition && r.level === level);
  const average = (condition: AccuracyRow["condition"], level: number) => mean(at(condition, level).map((r) => r.accuracy));
  const ages = view.model !== "BoW";
  const clean = average("distractors", 0), added = average("distractors", view.level), only = ages ? average("age_shift", view.level) : null;
  const color = MODEL_COLORS[view.model];

  const W = 560, H = 280, L = 44, R = 12, T = 14, B = 50;
  const x = (n: number) => L + 14 + (n / 20) * (W - L - R - 28);
  const y = (a: number) => T + (1 - a) * (H - T - B);
  const line = (condition: AccuracyRow["condition"]) => LEVELS.map((n, i) => `${i ? "L" : "M"}${x(n)} ${y(average(condition, n))}`).join("");
  const conditions = ages ? (["age_shift", "distractors"] as const) : (["distractors"] as const);

  return (
    <div className="averages">
      <div className="averages-text">
        <h2>The published average</h2>
        <p>
          One question can mislead. This is the accuracy of the same experiment ({view.task}, {describeModel(view.model, view.training)}) on
          all {questions.toLocaleString("en")} test questions, mean of five training seeds.
        </p>
        <dl>
          <div><dt>Clean story</dt><dd>{points(clean)}%</dd></div>
          {only !== null && <div className="ages"><dt>Only the ages change</dt><dd>{points(only)}%</dd></div>}
          <div><dt>{view.level} distractors added</dt><dd>{points(added)}%</dd></div>
        </dl>
        {only !== null && (
          <p className="small">
            The age contrast is {points(clean - only)} points and the content contrast is {points(only - added)} points. They describe two steps of
            the test. They are not independent causes.
          </p>
        )}
      </div>
      <figure>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Accuracy with 0, 5, 10 and 20 distractors: ${LEVELS.map((n) => `${points(average("distractors", n))}%`).join(", ")}`}>
          <rect x={x(view.level) - 15} y={T - 6} width="30" height={H - T - B + 12} fill="#eceef2" />
          {[0, 0.25, 0.5, 0.75, 1].map((a) => (
            <g key={a}>
              <line x1={L} x2={W - R} y1={y(a)} y2={y(a)} stroke="#e3e3e3" />
              <text x={L - 8} y={y(a) + 4} textAnchor="end">{100 * a}</text>
            </g>
          ))}
          {LEVELS.map((n) => <text key={n} x={x(n)} y={H - B + 20} textAnchor="middle" className={n === view.level ? "chosen" : undefined}>{n}</text>)}
          <text x={W - R} y={H - 3} textAnchor="end">number of distractors</text>
          {conditions.map((c) => (
            <g key={c} stroke={color} fill={color}>
              <path d={line(c)} fill="none" strokeWidth="2" strokeDasharray={c === "age_shift" ? "6 4" : undefined} />
              {LEVELS.map((n) => at(c, n).map((r) => (
                <line key={`${n}-${r.seed}`} x1={x(n) - 9} x2={x(n) + 9} y1={y(r.accuracy)} y2={y(r.accuracy)} strokeWidth={r.seed === view.seed ? 2 : 1} opacity={r.seed === view.seed ? 1 : 0.35}>
                  <title>{`Seed ${r.seed}, ${n} distractors: ${points(r.accuracy)}%`}</title>
                </line>
              )))}
              {LEVELS.map((n) => <circle key={n} cx={x(n)} cy={y(average(c, n))} r={c === "age_shift" ? 6 : 3.6} fill={c === "age_shift" ? "#fff" : color} strokeWidth="1.8" />)}
            </g>
          ))}
        </svg>
        <figcaption>
          {ages && <span><svg width="34" height="12" aria-hidden="true"><path d="M0 6H34" stroke={color} strokeWidth="2" strokeDasharray="6 4" /><circle cx="17" cy="6" r="5" fill="#fff" stroke={color} strokeWidth="1.8" /></svg>only the ages change</span>}
          <span><svg width="34" height="12" aria-hidden="true"><path d="M0 6H34" stroke={color} strokeWidth="2" /><circle cx="17" cy="6" r="3.6" fill={color} /></svg>distractors added</span>
          <span><svg width="20" height="12" aria-hidden="true"><path d="M0 6H20" stroke={color} strokeWidth="2" /></svg>seed {view.seed}; thinner: other seeds</span>
        </figcaption>
      </figure>
    </div>
  );
}
