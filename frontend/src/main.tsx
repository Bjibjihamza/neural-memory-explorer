import "@fontsource-variable/ibm-plex-sans/wght.css";
import "@fontsource-variable/stix-two-text/wght.css";
import "@fontsource-variable/stix-two-text/wght-italic.css";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { loadModels, type Models } from "./api/client";
import { Explorer } from "./pages/Explorer";
import "./styles.css";

function App() {
  const [models, setModels] = useState<Models | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => {
    setError(null);
    loadModels().then(setModels, (reason: Error) => setError(reason.message));
  };
  useEffect(load, []);
  if (models) return <Explorer models={models} />;
  return (
    <main className="starting">
      {error ? (
        <>
          <h1>The model service does not answer</h1>
          <p>{error}</p>
          <button className="button" onClick={load}>Try again</button>
        </>
      ) : (
        <p>Loading…</p>
      )}
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
