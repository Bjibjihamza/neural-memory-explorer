import { loadTable, type AccuracyRow, type Model, type Task, type Training } from "../api/client";
import { MODELS, TRAININGS } from "../labels";

export type Verdict = "supported" | "not supported" | "inconclusive";
type Interval = { seed_low: number; seed_high: number; story_low: number; story_high: number };

export interface Hypothesis extends Interval {
  hypothesis: string; predicted_minimum: number; mean: number; values: number[]; p: number; p_holm: number | null; verdict: Verdict;
}
export interface NewDraws extends Interval {
  quantity: string; mean: number; values: number[]; crossed_low: number; crossed_high: number; averaged_label: Verdict | null;
  draws_with_lab09_label: number; stability: string; sd_seed: number; sd_draw: number;
}
export interface EachDraw { quantity: string; draw: number; mean: number; verdict: Verdict }
export interface OriginalNoise extends Interval {
  question: string; task: Task; text: string; mean: number; values: number[]; answer: string | null; p_holm: number | null; distractors: string;
}
export interface Contrast { task: Task; model: Model; training: Training; seed: number; level: number; age_part: number | null; content_part: number | null }
export interface OtherQuestion {
  task: Task; model: Model; training: Training; questions_in_group: number; follows_new: number; keeps_old: number; other: number; clean_accuracy_in_group: number; reading: string;
}
export interface WithoutSeed { "without seed": number; mean: number; low: number; high: number }
type AccuracyWithTraining = AccuracyRow & { converged: boolean };

export async function loadResults() {
  const [accuracy, contrasts, hypotheses, newDraws, eachDraw, originalNoise, otherQuestions, withoutSeed] = await Promise.all([
    loadTable<AccuracyWithTraining>("accuracy_by_seed"), loadTable<Contrast>("contrasts_by_seed"), loadTable<Hypothesis>("hypotheses"),
    loadTable<NewDraws>("new_draws"), loadTable<EachDraw>("each_draw"), loadTable<OriginalNoise>("original_noise"),
    loadTable<OtherQuestion>("other_questions"), loadTable<WithoutSeed>("primary_without_one_seed"),
  ]);
  return { accuracy, contrasts, hypotheses, newDraws, eachDraw, originalNoise, otherQuestions, withoutSeed };
}
export type ResultsData = Awaited<ReturnType<typeof loadResults>>;

export interface Kind { model: Model; training: Training }
/** The eight kinds of experiments, in the order of every table. */
export const KINDS: Kind[] = [
  { model: "BoW", training: "standard" }, { model: "1-hop", training: "standard" }, { model: "1-hop", training: "random_age" },
  { model: "2-hop", training: "standard" }, { model: "2-hop", training: "random_age" },
  { model: "3-hop", training: "standard" }, { model: "3-hop", training: "original_rn" }, { model: "3-hop", training: "random_age" },
];
export const kindId = (k: Kind) => `${k.model} ${k.training}`;
export const noiseName = (t: Training) => (t === "standard" ? "no age noise" : `${TRAININGS[t].toLowerCase()} age noise`);
export const kindName = (k: Kind) => (k.model === "BoW" ? "Bag of words" : `${MODELS[k.model]}, ${noiseName(k.training)}`);

export const TASK_LIST: Task[] = ["QA1", "QA2", "QA3"];
export const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/** 0.0538 -> "5.4", with a true minus sign and never "-0.0". */
export function points(value: number) {
  const text = (100 * value).toFixed(1);
  return Number(text) === 0 ? "0.0" : text.replace("-", "\u2212");
}
/** Limits of an interval. A limit that rounds to the ``minimum`` of the rule keeps two decimals: 4.99 is below 5, and "5.0" would hide it. */
export function interval(low: number, high: number, minimum?: number) {
  const show = (v: number) => (minimum !== undefined && v !== minimum && points(v) === points(minimum) ? (100 * v).toFixed(2) : points(v));
  return `[${show(low)}, ${show(high)}]`;
}

/** True if the difference of two shown accuracies does not give the shown difference. Both are rounded correctly. */
export const roundingShows = (a: number, b: number) => {
  const shown = (v: number) => Number((100 * v).toFixed(1));
  return (shown(a) - shown(b)).toFixed(1).replace("-0.0", "0.0") !== (100 * (a - b)).toFixed(1).replace("-0.0", "0.0");
};

export interface Certainty { status: "Planned" | "Exploratory" | "Follow-up"; low: number; high: number; interval: boolean }
/** Status of the two contrasts of one experiment. An interval only if one was published for it, otherwise the lowest and the highest seed. */
export function contrastCertainty(hypotheses: Hypothesis[], original: OriginalNoise[], s: { task: Task; model: Model; training: Training; level: number }, part: "age" | "content", values: number[]): Certainty {
  if (part === "content" && s.task === "QA2" && s.model === "3-hop" && s.training === "standard" && s.level === 20) {
    const P = hypotheses.find((h) => h.hypothesis === "P")!;
    return { status: "Planned", low: P.seed_low, high: P.seed_high, interval: true };
  }
  const row = s.training === "original_rn" && original.find((r) => r.distractors === "draw 42" && r.task === s.task && r.text === `${part} contrast, original RN, N=${s.level}`);
  if (row) return { status: "Follow-up", low: row.seed_low, high: row.seed_high, interval: true };
  return { status: "Exploratory", low: Math.min(...values), high: Math.max(...values), interval: false };
}

/** Accuracy of the five seeds. Empty if the experiment was not run. */
export const seeds = (rows: AccuracyRow[], task: Task, k: Kind, condition: AccuracyRow["condition"], level: number) =>
  rows.filter((r) => r.task === task && r.model === k.model && r.training === k.training && r.condition === condition && r.level === level).map((r) => r.accuracy);

export const learned = (rows: AccuracyWithTraining[], task: Task, k: Kind) =>
  rows.some((r) => r.task === task && r.model === k.model && r.training === k.training && r.converged);

/** Loss of each seed when the ages change, then when the distractors are added. */
export function contrastSeeds(data: ResultsData, task: Task, k: Kind, level: number) {
  if (k.training === "original_rn") {
    const get = (part: string) => data.originalNoise.find((r) => r.distractors === "draw 42" && r.task === task && r.text === `${part} contrast, original RN, N=${level}`)?.values;
    const age = get("age"), content = get("content");
    return age && content ? { age, content } : null;
  }
  const rows = data.contrasts.filter((r) => r.task === task && r.model === k.model && r.training === k.training && r.level === level && r.age_part !== null);
  return rows.length ? { age: rows.map((r) => r.age_part!), content: rows.map((r) => r.content_part!) } : null;
}

/** What each hypothesis predicted, in words. The minimum is in the table. */
export const PREDICTIONS: Record<string, { short: string; long: string; seen?: true }> = {
  P: { short: "Cost of the content, QA2", long: "The content of 20 distractors costs at least 5 points beyond the change of ages (QA2, 3 hops, no age noise)." },
  H1a: { short: "3 hops above 1 hop, clean QA2", long: "On clean QA2 stories, 3 hops are at least 20 points more accurate than 1 hop.", seen: true },
  H1b: { short: "3 hops above 1 hop, clean QA3", long: "On clean QA3 stories, 3 hops are at least 20 points more accurate than 1 hop.", seen: true },
  H2a: { short: "Total loss, QA2", long: "With 20 distractors, the model with 3 hops loses at least 5 points on QA2." },
  H2b: { short: "Total loss, QA3", long: "With 20 distractors, the model with 3 hops loses at least 5 points on QA3." },
  H3: { short: "Ages cost more on QA1 than on QA2", long: "The change of ages costs at least 10 points more on QA1 than on QA2 (3 hops, no age noise)." },
  H4a: { short: "Gain from extended noise, QA1", long: "Extended age noise makes the model with 3 hops at least 5 points more accurate on QA1 with 20 distractors.", seen: true },
  H4b: { short: "Gain from extended noise, QA2", long: "Extended age noise makes the model with 3 hops at least 5 points more accurate on QA2 with 20 distractors." },
  H4c: { short: "Gain from extended noise, QA3", long: "Extended age noise makes the model with 3 hops at least 5 points more accurate on QA3 with 20 distractors." },
  H5: { short: "2 hops lose more than 3 hops, QA2", long: "With 20 distractors, the model with 2 hops loses at least 5 points more than the model with 3 hops on QA2." },
};
