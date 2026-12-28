import { Fragment, useState } from "react";
import type { Condition, Sentence } from "../api/client";
import { attentionColor, attentionInk, CONDITIONS, conditionName, weight } from "../labels";
import type { Traces } from "./MemoryFigure";

const Mark = ({ s }: { s: Sentence }) =>
  s.supporting ? <span className="mark" title={s.anchor ? "Anchor: the supporting fact about the object" : "Supporting fact"}>{s.anchor ? "◆" : "◇"}</span>
    : s.distractor ? <span className="mark hatched" title="Distractor" /> : <span className="mark" />;

/** The same values as the figure, sentence by sentence. Rows are the sentences of the longest story. */
export function StoryTable(props: {
  traces: Traces; sentences: Sentence[]; level: number; active: string | null; pinned: string | null;
  onPoint: (id: string | null) => void; onPin: (id: string | null) => void;
}) {
  const { traces, level } = props;
  const [all, setAll] = useState(false);
  const [phone, setPhone] = useState<Condition>("age_shift");
  const hops = traces.clean.attention?.length ?? 0;
  const position = Object.fromEntries(CONDITIONS.map((c) => [c, new Map(traces[c]?.sentences.map((s, k) => [s.id, k]))])) as Record<Condition, Map<string, number>>;

  const cells = (c: Condition, id: string) => {
    const k = position[c].get(id);
    if (k === undefined) return <td key={c} className={`none col-${c}`} colSpan={hops + 1} />;
    return (
      <Fragment key={c}>
        <td className={`age col-${c}`}>{traces[c].sentences[k].age}</td>
        {traces[c].attention!.map((weights, h) => (
          <td key={h} className={`weight col-${c}`} title={weights[k].toFixed(4)} style={{ background: attentionColor(weights[k]), color: weights[k] < 0.01 ? "#8c8c8c" : attentionInk(weights[k]) }}>
            {weight(weights[k])}
          </td>
        ))}
      </Fragment>
    );
  };

  // distractors that follow each other become one row until the reader opens them
  const rows: Sentence[][] = [];
  for (const s of props.sentences) {
    const last = rows.at(-1);
    if (!all && s.distractor && last?.[0].distractor) last.push(s);
    else rows.push([s]);
  }

  return (
    <div className={`story show-${phone}`}>
      <div className="story-tools">
        {hops > 0 && (
          <div className="phone-tabs" role="group" aria-label="Condition">
            {CONDITIONS.map((c) => <button key={c} aria-pressed={phone === c} onClick={() => setPhone(c)}>{c === "clean" ? "Clean" : c === "age_shift" ? "Ages only" : "Distractors"}</button>)}
          </div>
        )}
        <label className="check"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> Show the {level} distractor sentences</label>
      </div>
      <table>
        {hops > 0 && (
          <thead>
            <tr>
              <th rowSpan={2} scope="col">Story</th>
              {CONDITIONS.map((c) => <th key={c} className={`group col-${c}`} colSpan={hops + 1} scope="colgroup">{conditionName(c, level)}</th>)}
            </tr>
            <tr>
              {CONDITIONS.map((c) => (
                <Fragment key={c}>
                  <th className={`age col-${c}`} scope="col">age</th>
                  {Array.from({ length: hops }, (_, h) => <th key={h} className={`weight col-${c}`} scope="col">hop {h + 1}</th>)}
                </Fragment>
              ))}
            </tr>
          </thead>
        )}
        <tbody onPointerLeave={() => props.onPoint(null)}>
          {rows.map(([s, ...more]) =>
            s.distractor && !all ? (
              <tr key={s.id} className="folded">
                <th scope="row"><button onClick={() => setAll(true)}><span className="mark hatched" />{more.length + 1} distractor{more.length ? "s" : ""}</button></th>
                {hops > 0 && (
                  <>
                    <td className="none col-clean" colSpan={hops + 1} />
                    <td className="none col-age_shift" colSpan={hops + 1} />
                    <td className="age col-distractors" />
                    {traces.distractors.attention!.map((weights, h) => {
                      const sum = [s, ...more].reduce((total, d) => total + weights[position.distractors.get(d.id)!], 0);
                      return <td key={h} className="weight col-distractors" title={`${sum.toFixed(4)} on these sentences together`} style={{ background: attentionColor(sum), color: sum < 0.01 ? "#8c8c8c" : attentionInk(sum) }}>{weight(sum)}</td>;
                    })}
                  </>
                )}
              </tr>
            ) : (
              <tr key={s.id} className={`${s.distractor ? "distractor" : ""} ${s.supporting ? "supporting" : ""} ${props.active === s.id ? "active" : ""}`}
                onPointerEnter={(e) => e.pointerType === "mouse" && props.onPoint(s.id)}>
                <th scope="row">
                  <button aria-pressed={hops > 0 ? props.pinned === s.id : undefined} onClick={() => props.onPin(s.id)}><Mark s={s} />{s.text}</button>
                </th>
                {hops > 0 && CONDITIONS.map((c) => cells(c, s.id))}
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}
