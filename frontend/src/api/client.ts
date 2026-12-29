import type { components } from "./schema";

type Schemas = components["schemas"];
export type Models = Schemas["Models"];
export type Configuration = Schemas["Configuration"];
export type Questions = Schemas["Questions"];
export type QuestionDetail = Schemas["QuestionDetail"];
export type Sentence = Schemas["Sentence"];
export type Trace = Schemas["Trace"];
export type TraceRequest = Schemas["TraceRequest"];
export type Gaps = Schemas["Gaps"];
export type GapAnswer = Schemas["GapAnswer"];
export type GapRequest = Schemas["GapRequest"];
export type Task = Configuration["task"];
export type Model = Configuration["model"];
export type Training = Configuration["training"];
export type Condition = Configuration["conditions"][number];
export type Outcome = Schemas["QuestionItem"]["outcome"];

/** One row of the published table accuracy_by_seed.json. */
export interface AccuracyRow {
  task: Task;
  model: Model;
  training: Training;
  seed: number;
  condition: "distractors" | "age_shift";
  level: number;
  accuracy: number;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const answer = await fetch(url, init).catch((reason: Error) => {
    if (reason.name === "AbortError") throw reason;
    throw new Error("The model service cannot be reached.");
  });
  if (!answer.ok) {
    if (answer.status === 429) throw new Error("Too many requests in a short time. Wait a few seconds.");
    const body = await answer.json().catch(() => null);
    throw new Error(typeof body?.detail === "string" ? body.detail : `The model service answered with error ${answer.status}`);
  }
  return answer.json() as Promise<T>;
}

const get = <T,>(url: string, signal?: AbortSignal) => request<T>(url, { signal });

export interface Selection {
  task: Task;
  model: Model;
  training: Training;
  seed: number;
  level: number;
}

export const loadModels = () => get<Models>("/api/models");

/** Rows of one published table, made by data/build_data.py. */
export const loadTable = <T,>(name: string) => get<{ rows: T[] }>(`/data/results/${name}.json`).then((table) => table.rows);

export const loadAccuracy = () => loadTable<AccuracyRow>("accuracy_by_seed");

export function loadQuestions(s: Selection, outcome: Outcome | null, offset: number, limit: number, signal?: AbortSignal) {
  const query = new URLSearchParams({
    task: s.task, model: s.model, training: s.training, seed: String(s.seed), level: String(s.level),
    offset: String(offset), limit: String(limit),
  });
  if (outcome) query.set("outcome", outcome);
  return get<Questions>(`/api/questions?${query}`, signal);
}

export const loadQuestion = (task: Task, index: number, level: number, signal?: AbortSignal) =>
  get<QuestionDetail>(`/api/questions/${task}/${index}?level=${level}`, signal);

const post = <T,>(url: string, body: unknown, signal?: AbortSignal) =>
  request<T>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });

export const runTrace = (body: TraceRequest, signal?: AbortSignal) => post<Trace>("/api/trace", body, signal);

/** One question with normal ages and with every published gap. */
export const runGaps = (body: GapRequest, signal?: AbortSignal) => post<Gaps>("/api/gap", body, signal);
