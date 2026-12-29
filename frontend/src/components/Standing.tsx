import { Link } from "../router";

/** Says how a part of the page came about. The label leads to its explanation on the About page. */
export const Standing = ({ live, tag = "Post-hoc", children }: { live?: boolean; tag?: string; children: React.ReactNode }) => (
  <p className="standing"><Link to="/about#evidence" className={live ? "tag live-tag" : "tag"} title="What this label means">{live ? "Live inference" : tag}</Link> {children}</p>
);
