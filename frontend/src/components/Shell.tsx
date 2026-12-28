import type { ReactNode } from "react";

export const ARTICLE = "https://doi.org/10.5281/zenodo.25701679";
export const PACKAGE = "https://doi.org/10.5281/zenodo.25701730";
export const CODE = "https://github.com/Bjibjihamza/neural-memory-reasoning";

const NEXT = ["Results", "Which ages matter", "About"]; // pages of the next phases

/** Navigation bar, column of controls, and work area. */
export function Shell({ sidebar, children }: { sidebar: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className="bar">
        <a className="brand" href="/">Neural Memory <span>Research Explorer</span></a>
        <nav className="pages" aria-label="Pages">
          <a href="/" aria-current="page">Explorer</a>
          {NEXT.map((page) => <span key={page} aria-disabled="true" title="This page is not built yet">{page}</span>)}
        </nav>
        <nav className="links" aria-label="Publication">
          <a href={ARTICLE}>Article</a>
          <a href={PACKAGE}>Data</a>
          <a href={CODE}>Code</a>
        </nav>
      </header>
      <div className="shell">
        <aside className="sidebar">{sidebar}</aside>
        <main>{children}</main>
      </div>
    </>
  );
}
