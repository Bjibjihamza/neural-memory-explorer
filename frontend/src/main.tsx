import "@fontsource-variable/ibm-plex-sans/wght.css";
import "@fontsource-variable/stix-two-text/wght.css";
import "@fontsource-variable/stix-two-text/wght-italic.css";
import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { loadModels, loadQuestion } from "./api/client";
import { loadAges } from "./ages/data";
import { About } from "./pages/About";
import { Ages } from "./pages/Ages";
import { Explorer } from "./pages/Explorer";
import { Results } from "./pages/Results";
import { loadResults } from "./results/data";
import { usePath } from "./router";
import { useLoaded } from "./state";
import "./styles.css";

const PAGES = { "/": "Explorer", "/results": "Results", "/ages": "Which ages matter", "/about": "About" } as const;

const loaders = {
  Explorer: loadModels,
  Results: loadResults,
  "Which ages matter": loadAges,
  About: async () => ({ ...(await loadResults()), story: await loadQuestion("QA2", 3, 5) }),
};

let opened = false; // the first page keeps the focus of the browser

function Loader<T>({ name, load, children }: { name: string; load: () => Promise<T>; children: (data: T) => React.ReactNode }) {
  const { data, error, retry } = useLoaded(name, load);
  const ready = data !== null;
  // after a change of page, the keyboard and the screen reader start at the new content
  useEffect(() => {
    if (!ready) return;
    if (opened) document.getElementById("content")?.focus({ preventScroll: true });
    opened = true;
  }, [ready]);
  if (data) return children(data);
  return (
    <main className="starting" id="content" tabIndex={-1}>
      {error ? <><h1>The page cannot be loaded</h1><p>{error}</p><button className="button" onClick={retry}>Try again</button></> : <p role="status">Loading…</p>}
    </main>
  );
}

function App() {
  const page = PAGES[usePath() as keyof typeof PAGES] ?? "Explorer";
  useEffect(() => { document.title = page === "Explorer" ? "Neural Memory Research Explorer" : `${page} | Neural Memory Research Explorer`; }, [page]);
  if (page === "Results") return <Loader key={page} name={page} load={loaders.Results}>{(data) => <Results data={data} />}</Loader>;
  if (page === "Which ages matter") return <Loader key={page} name={page} load={loaders[page]}>{(data) => <Ages data={data} />}</Loader>;
  if (page === "About") return <Loader key={page} name={page} load={loaders.About}>{(data) => <About data={data} />}</Loader>;
  return <Loader key={page} name={page} load={loaders.Explorer}>{(models) => <Explorer models={models} />}</Loader>;
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
