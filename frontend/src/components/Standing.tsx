/** Says whether a part of the page is computed now or comes from the published analyses. */
export const Standing = ({ live, children }: { live?: boolean; children: React.ReactNode }) => (
  <p className="standing"><b className={live ? "live-tag" : undefined}>{live ? "Live inference" : "Post-hoc"}</b> {children}</p>
);
