import { useState, type ReactNode } from "react";
import { Link } from "../router";

export const ARTICLE = "https://doi.org/10.5281/zenodo.25701679";
export const PACKAGE = "https://doi.org/10.5281/zenodo.25701730";
export const CODE = "https://github.com/Bjibjihamza/neural-memory-reasoning";

export type Page = "Explorer" | "Results" | "Which ages matter" | "About";

/** Navigation bar, column of controls, and work area. */
export function Shell({ page, sidebar, children }: { page: Page; sidebar: ReactNode; children: ReactNode }) {
  const link = (name: Page, to: string) => <Link to={to} aria-current={page === name ? "page" : undefined}>{name}</Link>;
  return (
    <>
      <a className="skip" href="#content">Skip to the content</a>
      <header className="bar">
        <Link className="brand" to="/">Neural Memory <span>Research Explorer</span></Link>
        <nav className="pages" aria-label="Pages">
          {link("Explorer", "/")}
          {link("Results", "/results")}
          {link("Which ages matter", "/ages")}
          {link("About", "/about")}
        </nav>
        <nav className="links" aria-label="Publication">
          <a href={ARTICLE}>Article</a>
          <a href={PACKAGE}>Data</a>
          <a href={CODE}>Code</a>
        </nav>
      </header>
      <div className="shell">
        <aside className="sidebar" aria-label="Choices">{sidebar}</aside>
        <main id="content" tabIndex={-1}>{children}</main>
      </div>
    </>
  );
}

/** Controls of a page. On a small screen they are folded into one line that says what is chosen. */
export function Setup({ name, summary, children }: { name: string; summary: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="setup" aria-expanded={open} onClick={() => setOpen(!open)}><span><b>{name}</b> {summary}</span></button>
      <div className={`sidebar-body ${open ? "open" : ""}`}>{children}</div>
    </>
  );
}

export const Footer = () => (
  <footer className="colophon">
    Models, test questions and results come from the <a href={PACKAGE}>published package</a> of <a href={ARTICLE}>When Does Neural Memory Fail?</a> by Hamza Bjibji. Nothing here is simulated or trained again. Story sentences: bAbI, CC BY 3.0.
  </footer>
);
