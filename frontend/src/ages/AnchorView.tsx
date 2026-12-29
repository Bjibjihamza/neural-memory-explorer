import type { Task } from "../api/client";
import { Icon } from "../components/Icon";
import { More } from "../components/More";
import { Standing } from "../components/Standing";
import { mean, points } from "../results/data";
import { useWidth } from "../useWidth";
import { countAges, OLDEST, SOURCES, type AgesData } from "./data";

const ROWS = [
  { source: SOURCES.standard, name: "Training, no age noise", color: "#8f99ad" },
  { source: SOURCES.random_age, name: "Training, extended age noise", color: "#c3c9d5" },
  { source: SOURCES.test, name: "Test, 20 distractors", color: "#00907f" },
];
const AGES = Array.from({ length: OLDEST + 1 }, (_, i) => i);

function Counts({ data, task, age, onAge }: { data: AgesData; task: Task; age: number; onAge: (age: number) => void }) {
  const [ref, width] = useWidth();
  const L = 34, R = 10, H = 92, HEAD = 25;
  const step = (width - L - R) / AGES.length;
  const counts = ROWS.map((r) => ({ ...r, ...countAges(data, task, r.source) }));
  const highest = Math.max(...counts.flatMap((c) => AGES.map((a) => c.at(a) / c.total)));
  const scale = Math.ceil(highest * 10) / 10;
  const limit = counts[0].oldest;
  const x = (a: number) => L + a * step;
  const height = counts.length * (H + HEAD) + 22;
  return (
    <div ref={ref} className="plot">
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`${task}: age of the anchor. ${counts.map((c) => `${c.name}: ages 0 to ${c.oldest}`).join("; ")}. Use the slider below to read each age.`}>
          <rect x={x(age)} y="0" width={step} height={height - 22} fill="#e6e9ef" />
          {counts.map((c, n) => {
            const bottom = (n + 1) * (H + HEAD) - 4, y = (share: number) => bottom - (share / scale) * (H - 6);
            return (
              <g key={c.source}>
                <line x1={L} x2={width - R} y1={y(scale)} y2={y(scale)} stroke="#e3e3e3" />
                <text x={L - 6} y={y(scale) + 4} textAnchor="end">{Math.round(100 * scale)}%</text>
                <text x={L - 6} y={bottom + 1} textAnchor="end">0</text>
                {AGES.map((a) => c.at(a) > 0 && <rect key={a} x={x(a) + 1} width={Math.max(step - 2, 1)} y={y(c.at(a) / c.total)} height={bottom - y(c.at(a) / c.total)} fill={c.color} />)}
                <line x1={L} x2={width - R} y1={bottom} y2={bottom} stroke="#8c8c8c" />
                <text className="row-label" x={width - R} y={bottom - H + 22} textAnchor="end">{c.name}</text>
              </g>
            );
          })}
          <line x1={x(limit + 1)} x2={x(limit + 1)} y1="0" y2={height - 22} stroke="#1a1a1a" strokeWidth="1.6" />
          <text className="limit" x={x(limit + 1) + 6} y="13">{width > 420 ? "no anchor is older in training without age noise" : "none older without noise"}</text>
          {AGES.map((a) => (a % 5 === 0 || a === age) && (step > 20 || a === age || Math.abs(a - age) > 1) && <text key={a} className={a === age ? "tick chosen" : "tick"} x={x(a) + step / 2} y={height - 5} textAnchor="middle">{a}</text>)}
          {AGES.map((a) => <rect key={a} x={x(a)} y="0" width={step} height={height} fill="transparent" className="pick" onClick={() => onAge(a)} />)}
        </svg>
      )}
      <label className="slider">
        <span>Age of the anchor</span>
        <input type="range" min="0" max={OLDEST} value={age} onChange={(e) => onAge(Number(e.target.value))} />
        <output>{age}</output>
      </label>
    </div>
  );
}

/** Same colors and markers as in the article: a darker line is a longer gap. */
const LINES = [
  { gap: 1, color: "#7cc9bd", mark: (x: number, y: number) => <circle cx={x} cy={y} r="4.6" /> },
  { gap: 2, color: "#35a896", mark: (x: number, y: number) => <rect x={x - 4.2} y={y - 4.2} width="8.4" height="8.4" /> },
  { gap: 3, color: "#007a6b", mark: (x: number, y: number) => <path d={`M${x} ${y - 5.8}l5.8 5.8l-5.8 5.8l-5.8 -5.8z`} /> },
  { gap: 5, color: "#00443b", mark: (x: number, y: number) => <path d={`M${x} ${y + 5}l5.4 -9.6h-10.8z`} /> },
];

function Steps({ data, age, onAge }: { data: AgesData; age: number; onAge: (age: number) => void }) {
  const [ref, width] = useWidth();
  const L = 34, R = 10, T = 10, B = 40, H = 270, last = 9;
  const step = (width - L - R) / (last + 1);
  const x = (a: number) => L + (a + 0.5) * step, y = (v: number) => T + (1 - v) * (H - T - B);
  const group = (gap: number, a: number) => data.byAge.filter((r) => r.gap === gap && r["anchor age"] === a);
  return (
    <div className="with-values">
      <div ref={ref} className="plot">
        {width > 0 && (
          <svg width={width} height={H} role="img" aria-label="Accuracy on QA2 by the new age of the anchor, after gaps of 1, 2, 3 and 5 empty ages. The table gives the values at the chosen age.">
            {age <= last && <rect x={x(age) - step / 2} y="0" width={step} height={H - B + 6} fill="#e6e9ef" />}
            {[0, 0.25, 0.5, 0.75, 1].map((v) => <g key={v}><line x1={L} x2={width - R} y1={y(v)} y2={y(v)} stroke="#e3e3e3" /><text x={L - 6} y={y(v) + 4} textAnchor="end">{100 * v}</text></g>)}
            <line x1={L + 5 * step} x2={L + 5 * step} y1="0" y2={H - B + 6} stroke="#1a1a1a" strokeWidth="1.6" />
            {LINES.map(({ gap, color, mark }) => {
              const ages = [0, 1, 2, 3, 4].map((a) => a + gap);
              return (
                <g key={gap} stroke={color} fill={color}>
                  <path d={ages.map((a, k) => `${k ? "L" : "M"}${x(a)} ${y(mean(group(gap, a).map((r) => r.accuracy)))}`).join("")} fill="none" strokeWidth="2.1" />
                  {ages.map((a) => {
                    const v = group(gap, a).map((r) => r.accuracy);
                    return <g key={a}><line x1={x(a)} x2={x(a)} y1={y(Math.min(...v))} y2={y(Math.max(...v))} strokeWidth="1.4" />{mark(x(a), y(mean(v)))}</g>;
                  })}
                </g>
              );
            })}
            {Array.from({ length: last + 1 }, (_, a) => <text key={a} className={a === age ? "tick chosen" : "tick"} x={x(a)} y={H - B + 22} textAnchor="middle">{a}</text>)}
            <text x={width - R} y={H - 3} textAnchor="end">new age of the anchor</text>
            {Array.from({ length: last + 1 }, (_, a) => <rect key={a} x={x(a) - step / 2} y="0" width={step} height={H} fill="transparent" className="pick" onClick={() => onAge(a)} />)}
          </svg>
        )}
      </div>
      <table className="numbers-table steps-table">
        <caption>Accuracy when the anchor stands at age {age}, mean of five seeds, then the lowest and the highest</caption>
        <thead><tr><th scope="col">Gap</th><th scope="col">Age before</th><th scope="col">Accuracy</th></tr></thead>
        <tbody>
          {LINES.map(({ gap, color, mark }) => {
            const v = group(gap, age).map((r) => r.accuracy);
            return (
              <tr key={gap}>
                <th scope="row"><svg className="icon" width="16" height="16" aria-hidden="true"><g fill={color}>{mark(8, 8)}</g></svg>{gap}</th>
                {v.length ? <><td>{age - gap}</td><td><b>{points(mean(v))}%</b> <small>{points(Math.min(...v))} to {points(Math.max(...v))}, {group(gap, age)[0].questions} questions</small></td></> : <td colSpan={2} className="not-run">not reached</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Where the decisive fact stood in training, and what happens when it moves. */
export function AnchorView({ data, task, age, onAge, onTry }: { data: AgesData; task: Task; age: number; onAge: (age: number) => void; onTry: () => void }) {
  const counts = ROWS.map((r) => ({ ...r, ...countAges(data, task, r.source) }));
  return (
    <>
      <section className="panel" aria-labelledby="ages-title">
        <h2 id="ages-title">Ages of the anchor in {task}</h2>
        <Standing>published counts of the clean training stories and of the test stories with distractors</Standing>
        <Counts data={data} task={task} age={age} onAge={onAge} />
        <dl className="at-age" aria-live="polite">
          {counts.map((c) => (
            <div key={c.source}><dt><i style={{ background: c.color }} />{c.name}</dt><dd>{points(c.at(age) / c.total)}% <small>{c.at(age).toLocaleString("en")} of {c.total.toLocaleString("en")} questions at age {age}</small></dd></div>
          ))}
        </dl>
        <More label="About extended age noise">Extended age noise draws new ages for every training story each time. The figure counts one draw for each question.</More>
      </section>
      <section className="panel" aria-labelledby="steps-title">
        <h2 id="steps-title">Does accuracy fall at this boundary?</h2>
        <Standing>published test accuracy, QA2, 3 hops, no age noise</Standing>
        <p>A gap of empty ages after the anchor makes it older. The questions are then grouped by the new age.</p>
        <Steps data={data} age={age} onAge={onAge} />
        <div className="closing">
          <p className="small">The points of a line contain different questions, which could differ in difficulty. The age alone does not decide: at age 5, accuracy depends on the gap that led there. The next experiment uses the same questions twice.</p>
          <button className="button primary" onClick={onTry}>Explore gap placement<Icon name="right" size={16} /></button>
        </div>
      </section>
    </>
  );
}
