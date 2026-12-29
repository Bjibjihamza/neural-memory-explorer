import type { Condition, Sentence, Trace } from "../api/client";
import { attentionColor, attentionInk, weight } from "../labels";
import { useWidth } from "../useWidth";

export type Traces = Record<Condition, Trace>;

/** One version of the story: its sentences with their ages, the attention, and the answer. */
export interface Memory {
  key: string;
  name: string;
  trace: { sentences: Sentence[]; attention: number[][]; prediction: string; correct: boolean };
}
/** What happens between two versions. "move": a line for every sentence. "keep": dotted lines for the supporting facts. */
export interface Link {
  text: string;
  kind: "move" | "keep";
  strong?: (s: Sentence) => boolean;
}

const HATCH = "url(#hatch)";

/** Filled diamond: anchor. Open diamond: other supporting fact. The signs of the article. */
export const Diamond = ({ x, y, open, size = 5 }: { x: number; y: number; open: boolean; size?: number }) => (
  <path d={`M${x} ${y - size}l${size} ${size}l${-size} ${size}l${-size} ${-size}z`} fill={open ? "#fff" : "#1a1a1a"} stroke="#1a1a1a" strokeWidth="1.4" />
);

/**
 * Versions of one story on one axis of sentence ages. Same place, same age: the reader sees which sentences move
 * to older ages. Darker cells receive more attention.
 */
export function MemoryFigure(props: {
  rows: Memory[]; links: Link[]; label: string; active: string | null; onPoint: (id: string | null) => void; onPin: (id: string | null) => void;
}) {
  const { rows, links, active } = props;
  const [ref, width] = useWidth();
  const hops = rows[0].trace.attention.length;
  const oldest = Math.max(...rows.flatMap((r) => r.trace.sentences.map((s) => s.age)));
  const narrow = width < 760;
  const left = narrow ? 14 : 208;
  const right = 10;
  const step = Math.min((width - left - right) / (oldest + 1), 44);
  const gap = step > 9 ? 2 : step > 5 ? 1 : 0.5;
  const row = narrow ? 18 : 22;
  const head = narrow ? 44 : 22; // the marks of the sentences; the name is above them on a phone
  const block = head + hops * row;
  const between = hops === 1 ? 64 : 42; // one row leaves less room for the names on the left
  const x = (age: number) => width - right - (age + 1) * step;
  const top = (n: number) => 4 + n * (block + between);
  const bottom = top(rows.length - 1) + block;
  const height = bottom + 24;
  const ticks = Array.from({ length: Math.floor(oldest / 5) + 1 }, (_, i) => 5 * i).filter((t) => step >= 9 || t % 10 === 0);

  const point = (s: Sentence) => ({
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && props.onPoint(s.id),
    onClick: () => props.onPin(s.id),
  });

  return (
    <div ref={ref} className="memory-figure" onPointerLeave={() => props.onPoint(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={props.label}>
          <defs>
            <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="5" height="5" fill="#fff" /><rect width="1.6" height="5" fill="#4a4f5a" />
            </pattern>
          </defs>

          {links.map(({ text, kind, strong = (s) => s.supporting }, n) => {
            const next = new Map(rows[n + 1].trace.sentences.map((s) => [s.id, s.age]));
            const y0 = top(n) + block + 3, y1 = top(n + 1) + head - 19, middle = (y0 + y1) / 2;
            return (
              <g key={text}>
                {rows[n].trace.sentences.map((s) => {
                  const from = x(s.age) + step / 2, to = x(next.get(s.id)!) + step / 2, thick = strong(s) || s.id === active;
                  if (kind === "keep") return s.supporting && <line key={s.id} className="move" x1={from} x2={from} y1={y0} y2={y1} strokeWidth="2.2" strokeDasharray="2 4" />;
                  return <path key={s.id} className="move" d={`M${from} ${y0}C${from} ${middle} ${to} ${middle} ${to} ${y1}`} strokeWidth={thick ? 2.2 : 1} opacity={thick ? 1 : 0.28} />;
                })}
                {!narrow && <text className={kind === "keep" ? "between content" : "between"} x={left - 22} y={top(n + 1) - between / 2 + 4} textAnchor="end">{text}</text>}
              </g>
            );
          })}

          {rows.map(({ key, name, trace }, n) => {
            const y = top(n), used = new Set(trace.sentences.map((s) => s.age));
            const longest = n === 0 ? Math.max(...used) : oldest;
            return (
              <g key={key}>
                <text className="name" x={narrow ? left : 0} y={y + (narrow ? 14 : head + 14)}>{name}</text>
                {narrow
                  ? <text className="result" x={width - right} y={y + 14} textAnchor="end">{trace.prediction}{width > 330 && (trace.correct ? ", correct" : ", incorrect")}</text>
                  : <text className="result" x={0} y={y + head + 33}>{trace.prediction}, {trace.correct ? "correct" : "incorrect"}</text>}
                {!narrow && Array.from({ length: hops }, (_, h) => (
                  <text key={h} className="hop" x={left - 8} y={y + head + h * row + row / 2 + 4} textAnchor="end">{hops === 1 ? "" : `hop ${h + 1}`}</text>
                ))}
                {Array.from({ length: longest + 1 }, (_, age) => !used.has(age) && (
                  <line key={age} className="empty" x1={x(age) + gap} x2={x(age) + step - gap} y1={y + head + (hops * row) / 2} y2={y + head + (hops * row) / 2} />
                ))}
                {trace.sentences.map((s, k) => (
                  <g key={s.id} {...point(s)} className="sentence">
                    <rect x={x(s.age)} y={y + head - 18} width={step} height={hops * row + 18} fill="transparent" />
                    {s.supporting
                      ? <Diamond x={x(s.age) + step / 2} y={y + head - 9} open={!s.anchor} size={Math.min(5.5, step / 2 + 1.5)} />
                      : s.distractor
                        ? <rect x={x(s.age) + gap / 2} y={y + head - 12} width={step - gap} height="7" fill={HATCH} />
                        : <rect x={x(s.age) + gap / 2} y={y + head - 6.5} width={step - gap} height="2" fill="#8c8c8c" />}
                    {trace.attention.map((weights, h) => {
                      const p = weights[k];
                      return (
                        <g key={h}>
                          <rect x={x(s.age) + gap / 2} y={y + head + h * row + 1} width={step - gap} height={row - 2} fill={attentionColor(p)} stroke="#c9cfda" strokeWidth={step > 9 ? 0.8 : 0.4} />
                          {step >= 24 && p >= 0.1 && <text className="cell" x={x(s.age) + step / 2} y={y + head + h * row + row / 2 + 4} style={{ fill: attentionInk(p) }}>{weight(p)}</text>}
                        </g>
                      );
                    })}
                  </g>
                ))}
                {trace.sentences.filter((s) => s.id === active).map((s) => <rect key="ring" x={x(s.age) - 1} y={y + head - 1} width={step + 2} height={hops * row + 2} className="ring" />)}
              </g>
            );
          })}

          {ticks.map((t) => <text key={t} className="tick" x={x(t) + step / 2} y={bottom + 18}>{t}</text>)}
        </svg>
      )}
      <p className="axis">Sentence age: number of positions between the sentence and the question, at the right. Empty positions count too.</p>
    </div>
  );
}
