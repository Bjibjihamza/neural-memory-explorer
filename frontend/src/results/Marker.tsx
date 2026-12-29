import type { ReactNode } from "react";
import type { Kind } from "./data";
import { MODEL_COLORS, MODELS, TRAININGS } from "../labels";

/** Signs of the article: the shape is the model; a darker fill means more age noise in training. */
export function Marker({ kind, x, y, size = 5 }: { kind: Kind; x: number; y: number; size?: number }) {
  const color = MODEL_COLORS[kind.model];
  if (kind.model === "BoW") return <path d={`M${x - size} ${y - size}l${2 * size} ${2 * size}m0 ${-2 * size}l${-2 * size} ${2 * size}`} stroke={color} strokeWidth="2.4" fill="none" />;
  const paint = { stroke: color, strokeWidth: 1.7, fill: kind.training === "standard" ? "#fff" : color, fillOpacity: kind.training === "original_rn" ? 0.45 : 1 };
  const back = kind.training === "original_rn"; // white below a light fill, so that lines do not show through
  const shape = (extra: object) =>
    kind.model === "1-hop" ? <circle cx={x} cy={y} r={size} {...extra} />
      : kind.model === "2-hop" ? <rect x={x - size * 0.9} y={y - size * 0.9} width={size * 1.8} height={size * 1.8} {...extra} />
        : <path d={`M${x} ${y - size * 1.15}l${size * 1.15} ${size * 2}h${-size * 2.3}z`} {...extra} />;
  return <>{back && shape({ fill: "#fff" })}{shape(paint)}</>;
}
export const MarkerIcon = ({ kind }: { kind: Kind }) => <svg className="icon" width="18" height="16" aria-hidden="true"><Marker kind={kind} x={9} y={8} /></svg>;

/** What shape and fill mean, for the charts above a table. */
export function MarkerKey({ bagOfWords, noiseOnly, children }: { bagOfWords?: boolean; noiseOnly?: boolean; children?: ReactNode }) {
  const models = (["BoW", "1-hop", "2-hop", "3-hop"] as const).filter((m) => bagOfWords || m !== "BoW");
  return (
    <div className="key panel">
      {!noiseOnly && <ul className="legend" aria-label="Models">
        {models.map((model) => <li key={model}><MarkerIcon kind={{ model, training: "standard" }} />{MODELS[model]}</li>)}
      </ul>}
      <ul className="legend" aria-label="Fill of the sign">
        <li>Age noise:</li>
        {(["standard", "original_rn", "random_age"] as const).map((training) => <li key={training}><MarkerIcon kind={{ model: "3-hop", training }} />{TRAININGS[training].toLowerCase()}</li>)}
        {!noiseOnly && <li><svg width="26" height="12" aria-hidden="true"><path d="M0 6H26" stroke="#4a3aa7" /></svg>thin line: not learned</li>}
      </ul>
      {children}
    </div>
  );
}
