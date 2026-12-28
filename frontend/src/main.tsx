import "@fontsource-variable/ibm-plex-sans/wght.css";
import "@fontsource-variable/stix-two-text/wght.css";
import "@fontsource-variable/stix-two-text/wght-italic.css";
import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { loadModels, loadQuestion } from "./api/client";
import { About } from "./pages/About";
import { Explorer } from "./pages/Explorer";
import { Results } from "./pages/Results";
import { loadResults } from "./results/data";
import { usePath } from "./router";
import { useLoaded } from "./state";
import "./styles.css";

const PAGES = { "/": "Explorer", "/results": "Results", "/about": "About" } as const;

const loaders = {
  Explorer: loadModels,
  Results: loadResults,
  About: async () => ({ ...(await loadResults()), story: await loadQuestion("QA2", 3, 5) }),
};

function Loader<T>({ name, load, children }: { name: string; load: () => Promise<T>; children: (data: T) => React.ReactNode }) {
  const { data, error, retry } = useLoaded(name, load);
  if (data) return children(data);
  return (
    <main className="starting">
      {error ? <><h1>The page cannot be loaded</h1><p>{error}</p><button className="button" onClick={retry}>Try again</button></> : <p>Loading…</p>}
    </main>
  );
}

function App() {
  const page = PAGES[usePath() as keyof typeof PAGES] ?? "Explorer";
  useEffect(() => { document.title = page === "Explorer" ? "Neural Memory Research Explorer" : `${page} | Neural Memory Research Explorer`; }, [page]);
  if (page === "Results") return <Loader key={page} name={page} load={loaders.Results}>{(data) => <Results data={data} />}</Loader>;
  if (page === "About") return <Loader key={page} name={page} load={loaders.About}>{(data) => <About data={data} />}</Loader>;
  return <Loader key={page} name={page} load={loaders.Explorer}>{(models) => <Explorer models={models} />}</Loader>;
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
