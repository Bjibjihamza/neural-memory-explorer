import { useEffect, useRef, useState } from "react";
import { loadQuestions, type Outcome } from "../api/client";
import { outcomeName } from "../labels";
import { useLoaded, type View } from "../state";

const PAGE = 50;

/** List of the questions behind the current filter. */
export function Browse({ view, onChoose, onClose }: { view: View; onChoose: (index: number) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState(0);
  const { index: _, ...selection } = view;
  const { data, error } = useLoaded(JSON.stringify([selection, page]), (signal) => loadQuestions(view, view.outcome, page * PAGE, PAGE, signal));
  useEffect(() => dialog.current?.showModal(), []);
  const pages = data ? Math.ceil(data.total / PAGE) : 1;
  const bagOfWords = view.model === "BoW";
  return (
    <dialog ref={dialog} className="browse" onClose={onClose} onClick={(e) => e.target === dialog.current && dialog.current.close()} aria-labelledby="browse-title">
      <header>
        <h2 id="browse-title">{view.task} test questions</h2>
        <button className="button" onClick={() => dialog.current?.close()}>Close</button>
      </header>
      <p>{view.outcome ? outcomeName(view.outcome, bagOfWords) : "All questions"}, seed {view.seed}, {view.level} distractors</p>
      {error && <p role="alert">{error}</p>}
      <ul>
        {data?.items.map((q) => (
          <li key={q.index}>
            <button aria-current={q.index === view.index || undefined} onClick={() => { onChoose(q.index); dialog.current?.close(); }}>
              <span className="number">{q.index}</span>
              <span className="text">{q.question}</span>
              <span className="extra">{q.sentences} sentences</span>
              <i className={`swatch ${q.outcome}`} title={outcomeName(q.outcome as Outcome, bagOfWords)} />
            </button>
          </li>
        ))}
      </ul>
      <footer>
        <button className="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page + 1} of {pages}</span>
        <button className="button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</button>
      </footer>
    </dialog>
  );
}
