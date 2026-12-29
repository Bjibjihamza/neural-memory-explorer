import type { Task } from "../api/client";
import { More } from "../components/More";
import { Standing } from "../components/Standing";
import { mean } from "../results/data";
import { useWidth } from "../useWidth";
import { countAges, OLDEST_IN_TRAINING, SEEDS, SOURCES, type AgesData, type Noise } from "./data";

const LAST = 30;
const number = (v: number) => v.toFixed(1).replace("-", "\u2212");

/** Part of the attention logit (before the softmax) that comes only from the age of a sentence. Not an attention probability. */
export function ScoresView({ data, task, training, hop, age, onAge }: { data: AgesData; task: Task; training: Noise; hop: number; age: number; onAge: (age: number) => void }) {
  const [ref, width] = useWidth();
  const rows = data.scores.filter((r) => r.task === task && r.training === training && r.hop === hop);
  const table = SEEDS.map((seed) => { const own = new Map(rows.filter((r) => r.seed === seed).map((r) => [r.age, r.score])); return Array.from({ length: LAST + 1 }, (_, a) => own.get(a)!); });
  const at = (a: number) => table.map((s) => s[a]);
  const anchors = countAges(data, task, SOURCES[training]);
  const range = (from: number, to: number) => mean(Array.from({ length: to - from + 1 }, (_, i) => mean(at(from + i))));

  const low = Math.floor(Math.min(...table.flat()) / 5) * 5, high = Math.ceil(Math.max(...table.flat()) / 5) * 5;
  const L = 38, R = 10, T = 10, B = 40, H = 330;
  const step = (width - L - R) / (LAST + 1), every = high - low > 40 ? 10 : 5;
  const x = (a: number) => L + (a + 0.5) * step, y = (v: number) => T + ((high - v) / (high - low)) * (H - T - B);
  const ticks = Array.from({ length: Math.floor((high - low) / every) + 1 }, (_, i) => Math.ceil(low / every) * every + i * every).filter((t) => t <= high);
  const known = training === "standard" ? OLDEST_IN_TRAINING[task] : null;
  const zone = (from: number, to: number) => ({ x: L + from * step, width: (Math.min(to, LAST) - from + 1) * step });
  const chosen = at(age);

  return (
    <section className="panel">
      <p className="finding">
        {hop > 1 ? "The scores of later hops are averages over what the model has already read, and they are harder to interpret."
          : training === "random_age" ? `With extended age noise, the score at age 5 is ${number(mean(at(5)))}, against ${number(mean(at(4)))} at age 4.`
            : task === "QA1" ? `Familiar ages without an anchor score lower (${number(range(5, 9))} on average for ages 5 to 9) than ages that were never trained (${number(range(10, 29))} for ages 10 to 29).`
              : `The score falls from ${number(mean(at(4)))} at age 4, the last age of the anchor in training, to ${number(mean(at(5)))} at age 5.`}
      </p>
      <Standing>published scores on validation questions, 3 hops</Standing>
      <ul className="legend spaced">
        <li><i className="patch anchor-zone" /> the anchor stood at these ages in training</li>
        {known !== null && <li><i className="patch other-zone" /> trained, but never with the anchor</li>}
        {known !== null && known < LAST && <li><i className="patch never-zone" /> never in training</li>}
        <li><svg width="26" height="12" aria-hidden="true"><path d="M0 6H26" stroke="#4a3aa7" strokeWidth="2.6" /></svg>mean</li>
        <li><svg width="26" height="12" aria-hidden="true"><path d="M0 6H26" stroke="#4a3aa7" opacity=".5" /></svg>one seed</li>
      </ul>
      <div ref={ref} className="plot">
        {width > 0 && (
          <svg width={width} height={H} role="img" aria-label={`Age score, a component of the attention logit, of hop ${hop} on ${task} for ages 0 to ${LAST}, five seeds and their mean. Use the slider below to read each age.`}>
            <rect {...zone(0, anchors.oldest)} y={T} height={H - T - B} fill="#ddf0ed" />
            {known !== null && known < LAST && <rect {...zone(known + 1, LAST)} y={T} height={H - T - B} fill="#e6e8ed" />}
            <rect x={x(age) - step / 2} y={T} width={step} height={H - T - B} fill="#141a28" opacity=".12" />
            {ticks.map((t) => <g key={t}><line x1={L} x2={width - R} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#8c8c8c" : "#dcdfe5"} /><text x={L - 6} y={y(t) + 4} textAnchor="end">{String(t).replace("-", "\u2212")}</text></g>)}
            {table.map((s, k) => <path key={k} d={s.map((v, a) => `${a ? "L" : "M"}${x(a)} ${y(v)}`).join("")} fill="none" stroke="#4a3aa7" strokeWidth="1" opacity=".4" />)}
            <path d={table[0].map((_, a) => `${a ? "L" : "M"}${x(a)} ${y(mean(at(a)))}`).join("")} fill="none" stroke="#4a3aa7" strokeWidth="2.6" />
            <circle cx={x(age)} cy={y(mean(chosen))} r="5" fill="#4a3aa7" stroke="#fff" strokeWidth="1.5" />
            {Array.from({ length: LAST + 1 }, (_, a) => a).filter((a) => a % 5 === 0).map((a) => <text key={a} x={x(a)} y={H - B + 20} textAnchor="middle" className="tick">{a}</text>)}
            <text x={width - R} y={H - 3} textAnchor="end">sentence age</text>
            <text x={L} y={H - 3}>{width < 290 ? "logit component" : "vertical: logit component"}</text>
            {Array.from({ length: LAST + 1 }, (_, a) => <rect key={a} x={x(a) - step / 2} y="0" width={step} height={H} fill="transparent" className="pick" onClick={() => onAge(a)} />)}
          </svg>
        )}
        <label className="slider"><span>Sentence age</span><input type="range" min="0" max={LAST} value={age} onChange={(e) => onAge(Number(e.target.value))} /><output>{age}</output></label>
      </div>
      <dl className="at-age" aria-live="polite">
        <div><dt>Age score at age {age} (logit component)</dt><dd>{number(mean(chosen))} <small>{number(Math.min(...chosen))} to {number(Math.max(...chosen))} between seeds</small></dd></div>
        <div><dt>Anchor at this age in training</dt><dd>{anchors.at(age).toLocaleString("en")} <small>of {anchors.total.toLocaleString("en")} questions</small></dd></div>
        {known !== null && <div><dt>Any sentence at this age in training</dt><dd>{age <= known ? "yes" : "never"}</dd></div>}
      </dl>
      <p className="small">An age score is one component of an attention logit, not an attention probability. It can be negative, and the scores do not sum to 1.</p>
      <More label="How to read a score">A higher score raises the logit of a sentence only because of its age. The attention that the sentence receives also depends on its words and on the logits of all other sentences. In hop 1, the two components are separated exactly. Scales differ between tasks and trainings.</More>
    </section>
  );
}
