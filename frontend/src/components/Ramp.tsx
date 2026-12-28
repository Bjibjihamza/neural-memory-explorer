import { attentionColor } from "../labels";

/** Scale of the attention colors. */
export const Ramp = () => <i className="ramp" style={{ background: `linear-gradient(90deg, ${[0, 0.25, 0.5, 0.75, 1].map(attentionColor).join(",")})` }} />;
