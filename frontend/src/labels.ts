import type { Condition, Model, Outcome, Task, Training } from "./api/client";

export const CONDITIONS: Condition[] = ["clean", "age_shift", "distractors"];
export const OUTCOMES: Outcome[] = ["correct", "lost_with_ages", "lost_with_content", "wrong_on_clean"];

export const TASKS: Record<Task, { name: string; hint: string }> = {
  QA1: { name: "QA1", hint: "one supporting fact" },
  QA2: { name: "QA2", hint: "two supporting facts" },
  QA3: { name: "QA3", hint: "three supporting facts" },
};
export const MODELS: Record<Model, string> = { BoW: "Bag of words", "1-hop": "1 hop", "2-hop": "2 hops", "3-hop": "3 hops" };
export const TRAININGS: Record<Training, string> = { standard: "None", original_rn: "Original", random_age: "Extended" };
/** Empty ages placed at random in the training stories (Section 4 of the article). */
export const noiseHint = (model: Model, training: Training, task: Task) =>
  model === "BoW" ? "this model has no ages"
    : { standard: "normal ages", original_rn: task === "QA1" ? "at most 1 empty age" : "at most 5 empty ages", random_age: "0 to 20 empty ages" }[training];
/** Colors of the models in the article. */
export const MODEL_COLORS: Record<Model, string> = { BoW: "#e0722a", "1-hop": "#2e80d8", "2-hop": "#b02c68", "3-hop": "#4a3aa7" };

export const conditionName = (condition: Condition, level: number) =>
  ({ clean: "Clean story", age_shift: "Only the ages change", distractors: `${level} distractors added` })[condition];

export const conditionText = (condition: Condition, level: number, hasAges: boolean) =>
  ({
    clean: "The original story, with its normal ages.",
    age_shift: `The same sentences, as old as they would be among ${level} distractors.`,
    distractors: hasAges ? `The same ages, with ${level} unrelated sentences in the gaps.` : `The original story, with ${level} unrelated sentences.`,
  })[condition];

export const outcomeName = (outcome: Outcome, bagOfWords: boolean) =>
  ({
    correct: "Correct everywhere",
    lost_with_ages: "Lost when only the ages change",
    lost_with_content: bagOfWords ? "Lost with the distractors" : "Lost only with the distractors",
    wrong_on_clean: "Wrong on the clean story",
  })[outcome];

/** 0.9997 -> "> 99.9%": a rounded 100% would hide that it is not certain. */
export function percent(p: number) {
  if (p > 0.999 && p < 1) return "> 99.9%";
  if (p > 0 && p < 0.001) return "< 0.1%";
  return `${(100 * p).toFixed(1)}%`;
}

/** Attention weight, short: .96, or a point when it is below .01. */
export const weight = (p: number) => (p >= 0.995 ? "1.0" : p < 0.01 ? "·" : p.toFixed(2).slice(1));

/** Attention colors of the article, from white to dark blue-gray. */
const STOPS = [[255, 255, 255], [201, 207, 218], [125, 136, 156], [61, 71, 92], [20, 26, 40]];
export function attentionColor(p: number) {
  const x = Math.min(Math.max(p, 0), 1) * (STOPS.length - 1);
  const i = Math.min(Math.floor(x), STOPS.length - 2);
  return `rgb(${STOPS[i].map((c, k) => Math.round(c + (x - i) * (STOPS[i + 1][k] - c))).join(" ")})`;
}
export const attentionInk = (p: number) => (p > 0.42 ? "#fff" : "#1a1a1a");
