import { interval, points, PREDICTIONS, type Hypothesis, type ResultsData, type Verdict } from "./data";
import { Forest, ForestKey } from "./Forest";
import { useWidth } from "../useWidth";
import { More } from "../components/More";

export const Chip = ({ verdict }: { verdict: Verdict }) => <span className={`chip ${verdict.replace(" ", "-")}`}>{verdict}</span>;

/** Means of the 20 new draws. Filled: same verdict as the original draw. */
function Draws({ data, h }: { data: ResultsData; h: Hypothesis }) {
  const [ref, width] = useWidth();
  const draws = data.eachDraw.filter((d) => d.quantity === h.hypothesis);
  const all = data.newDraws.find((d) => d.quantity === h.hypothesis);
  if (!all || !draws.length) return <p className="small">This prediction is about clean stories, so new distractors do not change it.</p>;
  const values = [...draws.map((d) => d.mean), h.mean, h.predicted_minimum];
  const from = Math.min(...values) - 0.004, to = Math.max(...values) + 0.004;
  const x = (v: number) => 10 + ((v - from) / (to - from)) * (width - 20);
  const placed: { x: number; row: number }[] = [];
  const dots = [...draws].sort((a, b) => a.mean - b.mean).map((d) => {
    let row = 0;
    while (placed.some((p) => p.row === row && Math.abs(p.x - x(d.mean)) < 11)) row++;
    placed.push({ x: x(d.mean), row });
    return { ...d, row };
  });
  const height = 34 + 11 * Math.max(...dots.map((d) => d.row));
  return (
    <>
      <p>
        <b>{all.draws_with_lab09_label} of 20</b> new draws of distractors give the same verdict. Their average is {points(all.mean)} points {interval(all.seed_low, all.seed_high)}: {all.averaged_label}.
      </p>
      <div ref={ref}>
        {width > 0 && (
          <svg width={width} height={height + 22} role="img" aria-label={`Means of the 20 draws, from ${points(all.mean && Math.min(...draws.map((d) => d.mean)))} to ${points(Math.max(...draws.map((d) => d.mean)))} points`}>
            <line x1="0" x2={width} y1={height - 8} y2={height - 8} stroke="#8c8c8c" />
            <line x1={x(h.predicted_minimum)} x2={x(h.predicted_minimum)} y1="0" y2={height - 8} stroke="#1a1a1a" strokeWidth="1.6" strokeDasharray="2 3" />
            {dots.map((d) => <circle key={d.draw} cx={x(d.mean)} cy={height - 17 - 11 * d.row} r="4.4" fill={d.verdict === h.verdict ? "#1a1a1a" : "#fff"} stroke="#1a1a1a" strokeWidth="1.4"><title>{`Draw ${d.draw}: ${points(d.mean)} points, ${d.verdict}`}</title></circle>)}
            {[Math.min(...draws.map((d) => d.mean)), Math.max(...draws.map((d) => d.mean))].map((v, k) => <text key={k} x={x(v)} y={height + 10} textAnchor={k ? "end" : "start"}>{points(v)}</text>)}
          </svg>
        )}
      </div>
      <p className="small">Filled: same verdict. Dotted: predicted minimum. The spread between training seeds is {points(all.sd_seed)} points, between draws {points(all.sd_draw)}.</p>
    </>
  );
}

/** The parts of the rule fixed before the test. backend/tests check that they lead to the published verdicts. */
function Rule({ h }: { h: Hypothesis }) {
  const minimum = String(Math.round(100 * h.predicted_minimum));
  const parts: [string, boolean, string][] = [
    [`Mean at least ${minimum} points`, h.mean >= h.predicted_minimum, points(h.mean)],
    ["Same direction in every seed", h.values.every((v) => v > 0), `${h.values.filter((v) => v > 0).length} of 5`],
    ["Seed interval above zero", h.seed_low > 0, interval(h.seed_low, h.seed_high)],
    ["Story interval above zero", h.story_low > 0, interval(h.story_low, h.story_high)],
  ];
  if (h.hypothesis !== "P") parts.push(["Corrected p below 0.05", h.p_holm! < 0.05, h.p_holm! < 0.001 ? "< 0.001" : h.p_holm!.toFixed(3)]);
  return (
    <>
      <table className="rule">
        <tbody>{parts.map(([name, met, value]) => <tr key={name}><th scope="row">{name}</th><td>{value}</td><td className={met ? "met" : "unmet"}>{met ? "met" : "not met"}</td></tr>)}</tbody>
      </table>
      {h.verdict === "not supported" && <p className="small">The whole seed interval lies below the predicted {minimum} points, so the verdict is “not supported” and not “inconclusive”.</p>}
      {h.verdict === "supported" && h.seed_low < h.predicted_minimum && (
        <p className="small"><b>Supported does not mean at least {minimum} points in general.</b> The seed interval starts at {points(h.seed_low)}, so a mean effect well below {minimum} points is also compatible with these results.</p>
      )}
    </>
  );
}

export function CertaintyView({ data, verdict, selected, onSelect }: { data: ResultsData; verdict: Verdict | "all"; selected: string; onSelect: (id: string) => void }) {
  const shown = data.hypotheses.filter((h) => verdict === "all" || h.verdict === verdict);
  const h = shown.find((r) => r.hypothesis === selected) ?? shown[0];
  return (
    <>
      <div className="with-detail">
        <section className="panel" aria-labelledby="forest-title">
          <header className="panel-head"><h2 id="forest-title">Predictions and measured effects</h2></header>
          <ForestKey />
          <Forest label="Planned hypotheses" domain={[-5, 65]} selected={h.hypothesis} onSelect={onSelect}
            rows={shown.map((r) => ({ id: r.hypothesis, tag: r.hypothesis, label: PREDICTIONS[r.hypothesis].short, mean: r.mean, values: r.values, low: r.seed_low, high: r.seed_high, story: [r.story_low, r.story_high], minimum: r.predicted_minimum }))} />
          <div className="row-picker" role="group" aria-label="Hypothesis">
            {shown.map((r) => <button key={r.hypothesis} aria-pressed={r.hypothesis === h.hypothesis} onClick={() => onSelect(r.hypothesis)}>{r.hypothesis}</button>)}
          </div>
          <p className="small">The intervals show the uncertainty about the mean effect. They are not the range in which a single new training run is expected to fall.</p>
          <More label="What the intervals include">The seed interval is wide because only five models were trained, the story interval because only some test stories were used. The range of a single new training run would be wider than the seed interval. Neither interval includes the data split or the draw of distractors.</More>
        </section>
        <aside className="detail panel" aria-live="polite">
          <header><h2>{h.hypothesis === "P" ? "Primary hypothesis" : `Hypothesis ${h.hypothesis}`}</h2><Chip verdict={h.verdict} /></header>
          <p>{PREDICTIONS[h.hypothesis].long}</p>
          {PREDICTIONS[h.hypothesis].seen && <p className="small">This repeats an effect that was already seen on validation questions.</p>}
          <h3>The rule, fixed before the test</h3>
          <Rule h={h} />
          <h3>With other distractors</h3>
          <Draws data={data} h={h} />
          {h.hypothesis === "P" && (
            <>
              <h3>Without one of the seeds <small>post-hoc</small></h3>
              <Forest label="Primary hypothesis without one seed" domain={[-3, 13]} rows={data.withoutSeed.map((r) => ({ id: String(r["without seed"]), label: String(r["without seed"]), mean: r.mean / 100, low: r.low / 100, high: r.high / 100, minimum: 0.05 }))} compact />
              <p className="small">From top to bottom: without seed 42, 43, 44, 45, 46. Without seed 44, 45 or 46, the interval includes zero.</p>
            </>
          )}
        </aside>
      </div>
    </>
  );
}
