import { useCallback, useEffect, useState } from "react";
import type { Configuration, Models, Outcome, Selection, Task } from "./api/client";
import { OUTCOMES } from "./labels";

/** Everything the reader chose. It is kept in the address, so a view can be shared. */
export interface View extends Selection {
  index: number;
  outcome: Outcome | null;
}

export const findConfiguration = (models: Models, s: Pick<Selection, "task" | "model" | "training">): Configuration | undefined =>
  models.configurations.find((c) => c.task === s.task && c.model === s.model && c.training === s.training);

/** The closest experiment that exists: same task, then same model, then same training. */
export function closest(models: Models, s: Selection): Selection {
  if (findConfiguration(models, s)) return s;
  const sameTask = models.configurations.filter((c) => c.task === s.task);
  const model = sameTask.some((c) => c.model === s.model) ? s.model : "3-hop";
  const trainings = sameTask.filter((c) => c.model === model).map((c) => c.training);
  return { ...s, model, training: trainings.includes(s.training) ? s.training : "standard" };
}

function readAddress(models: Models): View {
  const { rule: _, ...example } = models.example;
  const query = new URLSearchParams(window.location.search);
  const asked = {
    task: query.get("task") as Task, model: query.get("model"), training: query.get("training"),
    seed: Number(query.get("seed")), level: Number(query.get("level")), index: Number(query.get("question")),
  } as View;
  const known = findConfiguration(models, asked);
  if (!known?.seeds.includes(asked.seed) || ![5, 10, 20].includes(asked.level) || !Number.isInteger(asked.index) || asked.index < 0)
    return { ...example, outcome: null };
  const outcome = query.get("show") as Outcome;
  return { ...asked, outcome: OUTCOMES.includes(outcome) ? outcome : null };
}

export function useView(models: Models) {
  const [view, setView] = useState<View>(() => readAddress(models));
  useEffect(() => {
    const { index, outcome, ...rest } = view;
    const query = new URLSearchParams(Object.entries({ ...rest, question: index }).map(([k, v]) => [k, String(v)]));
    if (outcome) query.set("show", outcome);
    if (window.location.pathname === "/") window.history.replaceState(null, "", `?${query}`);
  }, [view]);
  const change = useCallback((part: Partial<View>) => setView((old) => ({ ...old, ...part })), []);
  return [view, change] as const;
}

/** Load something again each time ``key`` changes. The last result stays visible while the next one loads. */
export function useLoaded<T>(key: string, load: (signal: AbortSignal) => Promise<T>) {
  const [state, setState] = useState<{ key: string; data: T } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    load(abort.signal).then(
      (data) => {
        if (abort.signal.aborted) return;
        setState({ key, data });
        setError(null);
      },
      (reason: Error) => {
        if (!abort.signal.aborted) setError(reason.message);
      },
    );
    return () => abort.abort();
    // ``load`` depends only on ``key``
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);
  return { data: state?.data ?? null, fresh: state?.key === key, error, retry: () => setAttempt((n) => n + 1) };
}

type Value = string | number;
/** Choices of a page, kept in its address. A value that is not allowed becomes the start value. */
export function useChoices<T extends { [K in keyof T]: Value } & { view: Value }>(path: string, start: T, allowed: { [K in keyof T]: readonly Value[] | ((value: Value) => boolean) }) {
  const keys = Object.keys(start) as (keyof T & string)[];
  const [choices, set] = useState<T>(() => {
    const query = new URLSearchParams(window.location.search);
    return Object.fromEntries(keys.map((key) => {
      const text = query.get(key), value: Value | null = text && typeof start[key] === "number" ? Number(text) : text;
      const rule = allowed[key];
      const good = value !== null && (typeof rule === "function" ? rule(value) : rule.includes(value));
      return [key, good ? value : start[key]];
    })) as T;
  });
  useEffect(() => {
    const shown = keys.filter((k) => k === "view" || choices[k] !== start[k]).map((k) => [k, String(choices[k])]);
    if (window.location.pathname === path) window.history.replaceState(null, "", `?${new URLSearchParams(shown)}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choices]);
  const change = useCallback((part: Partial<T>) => set((old) => ({ ...old, ...part })), []);
  return [choices, change] as const;
}
