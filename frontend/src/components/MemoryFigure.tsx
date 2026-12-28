import { useEffect, useRef, useState } from "react";
import type { Condition, Sentence, Trace } from "../api/client";
import { attentionColor, attentionInk, CONDITIONS, conditionName, weight } from "../labels";

export type Traces = Record<Condition, Trace>;

const HATCH = "url(#hatch)";

/** Filled diamond: anchor. Open diamond: other supporting fact. The signs of the article. */
export const Diamond = ({ x, y, open, size = 5 }: { x: number; y: number; open: boolean; size?: number }) => (
  <path d={`M${x} ${y - size}l${size} ${size}l${-size} ${size}l${-size} ${-size}z`} fill={open ? "#fff" : "#1a1a1a"} stroke="#1a1a1a" strokeWidth="1.4" />
);

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * The three memories on one axis of sentence ages. Same place, same age: the reader sees that the clean sentences move
 * to older ages, and that the distractors then fill the empty ages. Darker cells receive more attention.
 */
export function MemoryFigure(props: {
  traces: Traces; level: number; active: string | null; onPoint: (id: string | null) => void; onPin: (id: string | null) => void;
}) {
  const { traces, level, active } = props;
  const [ref, width] = useWidth();
  const hops = traces.clean.attention!.length;
  const oldest = Math.max(...traces.distractors.sentences.map((s) => s.age));
  const narrow = width < 760;
  const left = narrow ? 14 : 226;
  const right = 10;
  const step = Math.min((width - left - right) / (oldest + 1), 36);
  const gap = step > 9 ? 2 : step > 5 ? 1 : 0.5;
  const row = narrow ? 18 : 22;
  const head = narrow ? 44 : 22; // the marks of the sentences; the name is above them on a phone
  const block = head + hops * row;
  const between = hops === 1 ? 64 : 42; // one row leaves less room for the names on the left
  const x = (age: number) => width - right - (age + 1) * step;
  const top = (n: number) => 4 + n * (block + between);
  const bottom = top(2) + block;
  const height = bottom + 24;
  const ticks = Array.from({ length: Math.floor(oldest / 5) + 1 }, (_, i) => 5 * i).filter((t) => step >= 9 || t % 10 === 0);
  const place = (condition: Condition) => new Map(traces[condition].sentences.map((s) => [s.id, s]));
  const control = place("age_shift");

  const point = (s: Sentence) => ({
    onPointerEnter: (e: React.PointerEvent) => e.pointerType === "mouse" && props.onPoint(s.id),
    onClick: () => props.onPin(s.id),
  });

  return (
    <div ref={ref} className="memory-figure" onPointerLeave={() => props.onPoint(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Attention of each hop on each sentence, placed by sentence age, in the three conditions. The table below gives the same values.">
          <defs>
            <pattern id="hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="5" height="5" fill="#fff" /><rect width="1.6" height="5" fill="#4a4f5a" />
            </pattern>
          </defs>

          {/* from the clean age to the age among distractors */}
          {traces.clean.sentences.map((s) => {
            const from = x(s.age) + step / 2, to = x(control.get(s.id)!.age) + step / 2;
            const y0 = top(0) + block + 3, y1 = top(1) + head - 19;
            const strong = s.supporting || s.id === active;
            return <path key={s.id} className="move" d={`M${from} ${y0}C${from} ${(y0 + y1) / 2} ${to} ${(y0 + y1) / 2} ${to} ${y1}`} strokeWidth={strong ? 2.2 : 1} opacity={strong ? 1 : 0.28} />;
          })}
          {!narrow && <text className="between" x={left - 22} y={top(1) - between / 2 + 4} textAnchor="end">ages move</text>}
          {!narrow && <text className="between content" x={left - 22} y={top(2) - between / 2 + 4} textAnchor="end">same ages, gaps filled</text>}
          {traces.age_shift.sentences.filter((s) => s.supporting).map((s) => {
            const at = x(s.age) + step / 2;
            return <line key={s.id} className="move" x1={at} x2={at} y1={top(1) + block + 3} y2={top(2) + head - 19} strokeWidth="2.2" strokeDasharray="2 4" />;
          })}

          {CONDITIONS.map((condition, n) => {
            const y = top(n), trace = traces[condition], used = new Set(trace.sentences.map((s) => s.age));
            const longest = condition === "clean" ? trace.sentences.length - 1 : oldest;
            return (
              <g key={condition}>
                <text className="name" x={narrow ? left : 0} y={y + (narrow ? 14 : head + 14)}>{conditionName(condition, level)}</text>
                {narrow
                  ? <text className="result" x={width - right} y={y + 14} textAnchor="end">{trace.prediction}, {trace.correct ? "correct" : "wrong"}</text>
                  : <text className="result" x={0} y={y + head + 33}>{trace.prediction}, {trace.correct ? "correct" : "wrong"}</text>}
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
                    {trace.attention!.map((weights, h) => {
                      const p = weights[k];
                      return (
                        <g key={h}>
                          <rect x={x(s.age) + gap / 2} y={y + head + h * row + 1} width={step - gap} height={row - 2} fill={attentionColor(p)} stroke="#c9cfda" strokeWidth={step > 9 ? 0.8 : 0.4} />
                          {step >= 26 && p >= 0.1 && <text className="cell" x={x(s.age) + step / 2} y={y + head + h * row + row / 2 + 4} style={{ fill: attentionInk(p) }}>{weight(p)}</text>}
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
      <p className="axis">Sentence age: number of sentences that come after it. The question is asked at the right.</p>
    </div>
  );
}
