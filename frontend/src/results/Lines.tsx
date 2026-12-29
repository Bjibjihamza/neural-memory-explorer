import type { AccuracyRow, Task } from "../api/client";
import { MODEL_COLORS, TASKS } from "../labels";
import { useWidth } from "../useWidth";
import { kindId, kindName, learned, mean, points, seeds, type Kind, type ResultsData } from "./data";
import { Marker } from "./Marker";

const LEVELS = [0, 5, 10, 20];

/** Accuracy against the number of distractors for one task. A click on a column chooses that number of distractors. */
export function Lines(props: {
  data: ResultsData; task: Task; kinds: Kind[]; condition: AccuracyRow["condition"]; level: number; active: string | null;
  onLevel: (level: number) => void; onActive: (id: string | null) => void;
}) {
  const [ref, width] = useWidth();
  const { data, task, condition, level, active } = props;
  const H = 264, L = 34, R = 14, T = 12, B = 40;
  const x = (n: number) => L + 12 + (n / 20) * (width - L - R - 18);
  const y = (a: number) => T + (1 - a) * (H - T - B);
  const lines = props.kinds.flatMap((kind) => {
    const values = LEVELS.map((n) => seeds(data.accuracy, task, kind, condition, n));
    return values[0].length ? [{ kind, id: kindId(kind), values, thin: !learned(data.accuracy, task, kind) }] : [];
  });
  const nearest = (e: React.PointerEvent<SVGRectElement>, n: number) => {
    const at = e.clientY - e.currentTarget.ownerSVGElement!.getBoundingClientRect().top;
    const k = LEVELS.indexOf(n);
    const best = lines.reduce((a, b) => (Math.abs(y(mean(b.values[k])) - at) < Math.abs(y(mean(a.values[k])) - at) ? b : a));
    props.onActive(best.id);
  };
  const shown = lines.find((l) => l.id === active);
  return (
    <figure className="lines panel">
      <figcaption><b>{task}</b> {TASKS[task].hint}</figcaption>
      <div ref={ref}>
        {width > 0 && (
          <svg width={width} height={H} role="img" aria-label={`${task}: ${lines.map((l) => `${kindName(l.kind)} ${l.values.map((v) => points(mean(v))).join(", ")}`).join("; ")} percent with 0, 5, 10 and 20 distractors`} onPointerLeave={() => props.onActive(null)}>
            <rect x={x(level) - 12} y={T - 8} width="24" height={H - T - B + 16} fill="#e6e9ef" />
            {[0, 0.25, 0.5, 0.75, 1].map((a) => (
              <g key={a}><line x1={L} x2={width - R} y1={y(a)} y2={y(a)} stroke="#e3e3e3" /><text x={L - 7} y={y(a) + 4} textAnchor="end">{100 * a}</text></g>
            ))}
            {LEVELS.map((n) => <text key={n} x={x(n)} y={H - B + 22} textAnchor="middle" className={n === level ? "chosen" : undefined}>{n}</text>)}
            <text x={width - R + 6} y={H - 3} textAnchor="end">distractors</text>
            {lines.map(({ kind, id, values, thin }) => (
              <g key={id} opacity={active && active !== id ? 0.18 : 1}>
                <path d={values.map((v, k) => `${k ? "L" : "M"}${x(LEVELS[k])} ${y(mean(v))}`).join("")} fill="none" stroke={MODEL_COLORS[kind.model]} strokeWidth={thin ? 1 : 2.1} />
                {active === id && values.map((v, k) => <line key={k} x1={x(LEVELS[k])} x2={x(LEVELS[k])} y1={y(Math.min(...v))} y2={y(Math.max(...v))} stroke={MODEL_COLORS[kind.model]} strokeWidth="5" opacity=".35" />)}
                {values.map((v, k) => <Marker key={k} kind={kind} x={x(LEVELS[k])} y={y(mean(v))} size={thin ? 3.6 : 4.8} />)}
              </g>
            ))}
            {LEVELS.map((n) => (
              <rect key={n} x={x(n) - 24} y={0} width="48" height={H - 16} fill="transparent" style={{ cursor: "pointer" }} onPointerMove={(e) => nearest(e, n)} onClick={() => props.onLevel(n)} />
            ))}
          </svg>
        )}
      </div>
      <p className="value" aria-live="polite">
        {shown ? <><b>{points(mean(shown.values[LEVELS.indexOf(level)]))}%</b> {kindName(shown.kind)}{shown.thin && ", not learned"}</> : active ? "not run on this task" : "\u00a0"}
      </p>
    </figure>
  );
}
