import type { AccuracyRow, Selection } from "../api/client";
import { MODEL_COLORS, MODELS, TRAININGS } from "../labels";
import { contrastCertainty, interval, points, roundingShows, type Certainty, type Hypothesis, type OriginalNoise } from "../results/data";
import { Link } from "../router";
import { useWidth } from "../useWidth";
import { More } from "./More";

const LEVELS = [0, 5, 10, 20];
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/** Published accuracy of the chosen experiment on all test questions, five seeds. Always in view, and apart from the single question. */
export function Averages({ rows, hypotheses, original, view, questions }: { rows: AccuracyRow[]; hypotheses: Hypothesis[]; original: OriginalNoise[]; view: Selection; questions: number }) {
  const [ref, W] = useWidth();
  const own = rows.filter((r) => r.task === view.task && r.model === view.model && r.training === view.training);
  const at = (condition: AccuracyRow["condition"], level: number) => own.filter((r) => r.condition === condition && r.level === level);
  const average = (condition: AccuracyRow["condition"], level: number) => mean(at(condition, level).map((r) => r.accuracy));
  const ages = view.model !== "BoW";
  const clean = average("distractors", 0), added = average("distractors", view.level), only = ages ? average("age_shift", view.level) : null;
  const bySeed = (condition: AccuracyRow["condition"], level: number) => at(condition, level).sort((a, b) => a.seed - b.seed).map((r) => r.accuracy);
  const lost = (from: number[], to: number[]) => from.map((v, k) => v - to[k]);
  const color = MODEL_COLORS[view.model];

  const H = 172, L = 30, R = 6, T = 10, B = 38;
  const x = (n: number) => L + 12 + (n / 20) * (W - L - R - 24);
  const y = (a: number) => T + (1 - a) * (H - T - B);
  const line = (condition: AccuracyRow["condition"]) => LEVELS.map((n, i) => `${i ? "L" : "M"}${x(n)} ${y(average(condition, n))}`).join("");
  const conditions = ages ? (["age_shift", "distractors"] as const) : (["distractors"] as const);

  return (
    <aside className="averages panel" aria-labelledby="averages-title">
      <header>
        <h2 id="averages-title">Published accuracy</h2>
        <p>Mean of five seeds, {questions.toLocaleString("en")} questions</p>
        <p className="which">{view.task}, {MODELS[view.model].toLowerCase()}{ages && `, ${view.training === "standard" ? "no" : TRAININGS[view.training].toLowerCase()} age noise`}</p>
      </header>
      <dl>
        <div><dt>Clean story</dt><dd>{points(clean)}%</dd></div>
        {only !== null && <div className="ages"><dt>Age-only control</dt><dd>{points(only)}%</dd></div>}
        <div><dt>{view.level} distractors</dt><dd>{points(added)}%</dd></div>
      </dl>
      <figure>
        <div ref={ref}>{W > 0 && <svg width={W} height={H} role="img" aria-label={`Accuracy with 0, 5, 10 and 20 distractors: ${LEVELS.map((n) => `${points(average("distractors", n))}%`).join(", ")}`}>
          <rect x={x(view.level) - 11} y={T - 6} width="22" height={H - T - B + 12} fill="#e6e9ef" />
          {[0, 0.5, 1].map((a) => (
            <g key={a}>
              <line x1={L} x2={W - R} y1={y(a)} y2={y(a)} stroke="#d9dce2" />
              <text x={L - 6} y={y(a) + 4} textAnchor="end">{100 * a}</text>
            </g>
          ))}
          {LEVELS.map((n) => <text key={n} x={x(n)} y={H - B + 18} textAnchor="middle" className={n === view.level ? "chosen" : undefined}>{n}</text>)}
          <text x={W - R} y={H - 4} textAnchor="end">number of distractors</text>
          {conditions.map((c) => (
            <g key={c} stroke={color} fill={color}>
              <path d={line(c)} fill="none" strokeWidth="1.8" strokeDasharray={c === "age_shift" ? "5 3" : undefined} />
              {LEVELS.map((n) => at(c, n).map((r) => (
                <line key={`${n}-${r.seed}`} x1={x(n) - 8} x2={x(n) + 8} y1={y(r.accuracy)} y2={y(r.accuracy)} strokeWidth={r.seed === view.seed ? 1.8 : 0.9} opacity={r.seed === view.seed ? 1 : 0.35}>
                  <title>{`Seed ${r.seed}, ${n} distractors: ${points(r.accuracy)}%`}</title>
                </line>
              )))}
              {LEVELS.map((n) => <circle key={n} cx={x(n)} cy={y(average(c, n))} r={c === "age_shift" ? 5 : 3} fill={c === "age_shift" ? "#fff" : color} strokeWidth="1.6" />)}
            </g>
          ))}
        </svg>}</div>
        <figcaption>
          {ages && <span><svg width="28" height="12" aria-hidden="true"><path d="M0 6H28" stroke={color} strokeWidth="1.8" strokeDasharray="5 3" /><circle cx="14" cy="6" r="4.5" fill="#fff" stroke={color} strokeWidth="1.6" /></svg>ages only</span>}
          <span><svg width="28" height="12" aria-hidden="true"><path d="M0 6H28" stroke={color} strokeWidth="1.8" /><circle cx="14" cy="6" r="3" fill={color} /></svg>distractors</span>
          <span><svg width="16" height="12" aria-hidden="true"><path d="M0 6H16" stroke={color} strokeWidth="1.8" /></svg>seed {view.seed}</span>
        </figcaption>
      </figure>
      {only !== null && (
        <div className="contrasts">
          <Contrast name="age contrast" value={clean - only} tint certainty={contrastCertainty(hypotheses, original, view, "age", lost(bySeed("distractors", 0), bySeed("age_shift", view.level)))} />
          <Contrast name="content contrast" value={only - added} certainty={contrastCertainty(hypotheses, original, view, "content", lost(bySeed("age_shift", view.level), bySeed("distractors", view.level)))} />
          <p className="note">Sequential contrasts, not independent causes.{(roundingShows(clean, only) || roundingShows(only, added)) && " Differences are computed before rounding."}</p>
          <More label="Status and uncertainty">
            A 95% interval shows the uncertainty about the mean effect, not the range of a single new training run. Where no interval was published, the lowest and the highest of the five seeds are shown. <Link to="/about#evidence">What planned, exploratory and follow-up mean</Link>
          </More>
        </div>
      )}
    </aside>
  );
}

const Contrast = ({ name, value, certainty: c, tint }: { name: string; value: number; certainty: Certainty; tint?: boolean }) => (
  <p className="contrast">
    <b className={tint ? "tint-age" : undefined}>{points(value)} <abbr title="percentage points">pp</abbr></b>
    <span>{name}<small>{c.status}, {c.interval ? `95% interval ${interval(c.low, c.high, 0.05)}` : `seeds ${points(c.low)} to ${points(c.high)}`}</small></span>
  </p>
);
