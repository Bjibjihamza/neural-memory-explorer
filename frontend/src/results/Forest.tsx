import { useWidth } from "../useWidth";
import { interval, points } from "./data";

export interface ForestRow {
  id: string;
  label: string;
  tag?: string;
  mean: number;
  values?: number[];
  low: number;
  high: number;
  story?: [number, number];
  minimum?: number;
  strong?: boolean;
}

/** Differences in percentage points: black diamond and line for the seeds, gray band for the stories, dotted line for the predicted minimum. */
export function Forest(props: { rows: ForestRow[]; domain: [number, number]; label: string; selected?: string; onSelect?: (id: string) => void; compact?: boolean }) {
  const [ref, width] = useWidth();
  const [from, to] = props.domain;
  const narrow = width < 620;
  const left = props.compact ? 8 : narrow ? 8 : 268, right = narrow || props.compact ? 10 : 128;
  const row = narrow && !props.compact ? 62 : 38;
  const height = props.rows.length * row + 40;
  const x = (v: number) => left + ((100 * v - from) / (to - from)) * (width - left - right);
  const step = to - from > 40 ? 10 : 5;
  const ticks = Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => Math.ceil(from / step) * step + i * step).filter((t) => t <= to);
  return (
    <div ref={ref} className="forest">
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={`${props.label}: ${props.rows.map((r) => `${r.label} ${points(r.mean)} ${interval(r.low, r.high, r.minimum)}`).join("; ")}`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={x(t / 100)} x2={x(t / 100)} y1={2} y2={height - 36} stroke={t === 0 ? "#1a1a1a" : "#e6e8ec"} />
              <text x={x(t / 100)} y={height - 20} textAnchor="middle">{String(t).replace("-", "\u2212")}</text>
            </g>
          ))}
          <text x={width - right} y={height - 3} textAnchor="end">percentage points</text>
          {props.rows.map((r, n) => {
            const top = n * row, y = top + (narrow && !props.compact ? 44 : row / 2);
            const chosen = r.id === props.selected;
            return (
              <g key={r.id} className={props.onSelect ? "pick" : undefined} onClick={() => props.onSelect?.(r.id)}>
                <rect x="0" y={top + 1} width={width} height={row - 2} fill={chosen ? "#e6e9ef" : "transparent"} opacity=".75" />
                {!props.compact && <text className="row-label" style={width < 330 ? { fontSize: 12 } : undefined} x="8" y={narrow ? top + 19 : y + 5}>{r.tag && <tspan fontWeight="700">{r.tag}  </tspan>}{r.label}</text>}
                {r.story && <line x1={x(r.story[0])} x2={x(r.story[1])} y1={y} y2={y} stroke="#b4bac6" strokeWidth="11" />}
                {r.minimum !== undefined && <line x1={x(r.minimum)} x2={x(r.minimum)} y1={y - 13} y2={y + 13} stroke="#1a1a1a" strokeWidth="1.6" strokeDasharray="2 3" />}
                <line x1={x(r.low)} x2={x(r.high)} y1={y} y2={y} stroke="#1a1a1a" strokeWidth="1.8" />
                {r.values?.map((v, k) => <circle key={k} cx={x(v)} cy={y} r="3.4" fill="#fff" stroke="#4a3aa7" strokeWidth="1.5"><title>{`Seed ${42 + k}: ${points(v)}`}</title></circle>)}
                <path d={`M${x(r.mean)} ${y - 7}l6 7l-6 7l-6 -7z`} fill="#1a1a1a" />
                {!narrow && !props.compact && <text x={width - 8} y={y + 5} textAnchor="end" className="numbers"><tspan fontWeight="700">{points(r.mean)}</tspan>  {interval(r.low, r.high, r.minimum)}</text>}
                {narrow && !props.compact && <text x={width - 8} y={top + 19} textAnchor="end" className="numbers" fontWeight="700">{points(r.mean)}</text>}
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}

export const ForestKey = ({ minimum = true, seeds = true }: { minimum?: boolean; seeds?: boolean }) => (
  <ul className="legend">
    <li><svg width="34" height="14" aria-hidden="true"><path d="M0 7H34" stroke="#1a1a1a" strokeWidth="1.8" /><path d="M17 1l6 6l-6 6l-6 -6z" /></svg>mean, and 95% interval for the mean (seeds)</li>
    <li><svg width="26" height="14" aria-hidden="true"><path d="M0 7H26" stroke="#b4bac6" strokeWidth="10" /></svg>95% interval for the mean (stories)</li>
    {seeds && <li><svg width="12" height="14" aria-hidden="true"><circle cx="6" cy="7" r="3.4" fill="#fff" stroke="#4a3aa7" strokeWidth="1.5" /></svg>one seed</li>}
    {minimum && <li><svg width="6" height="16" aria-hidden="true"><path d="M3 0V16" stroke="#1a1a1a" strokeWidth="1.6" strokeDasharray="2 3" /></svg>predicted minimum</li>}
  </ul>
);
