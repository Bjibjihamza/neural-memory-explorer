import { loadTable, type Task } from "../api/client";

export type Noise = "standard" | "random_age"; // trainings with published gap experiments
export const GAPS = [1, 2, 3, 5, 10];
export const SEEDS = [42, 43, 44, 45, 46];
export const OLDEST = 24; // oldest age of an anchor in the published counts

export interface AnchorAge { task: Task; source: string; age: number; questions: number }
export interface GapRow { task: Task; training: Noise; seed: number; where: "all" | "before" | "after"; amount: number; accuracy: number }
export interface AgeAccuracy { seed: number; gap: number; "anchor age": number; questions: number; accuracy: number }
export interface AgeScore { task: Task; training: Noise; seed: number; hop: number; age: number; score: number }

export async function loadAges() {
  const [anchors, gaps, byAge, scores] = await Promise.all([
    loadTable<AnchorAge>("anchor_ages"), loadTable<GapRow>("gaps"), loadTable<AgeAccuracy>("anchor_age_accuracy"), loadTable<AgeScore>("age_scores"),
  ]);
  return { anchors, gaps, byAge, scores };
}
export type AgesData = Awaited<ReturnType<typeof loadAges>>;

export const SOURCES = {
  standard: "training, no-RN", random_age: "training, extended-RN", test: "test, N=20", clean: "test, N=0",
} as const;

/** Questions for each age of the anchor, and their total. */
export function countAges(data: AgesData, task: Task, source: string) {
  const rows = data.anchors.filter((r) => r.task === task && r.source === source);
  const at = new Map(rows.map((r) => [r.age, r.questions]));
  const total = rows.reduce((sum, r) => sum + r.questions, 0);
  return { total, at: (age: number) => at.get(age) ?? 0, oldest: Math.max(...rows.filter((r) => r.questions > 0).map((r) => r.age)) };
}

/** Accuracy of the five seeds after a gap. A gap of 0 is the normal story. */
export const gapSeeds = (data: AgesData, task: Task, training: Noise, where: "before" | "after", amount: number) =>
  data.gaps.filter((r) => r.task === task && r.training === training && r.where === where && r.amount === amount)
    .sort((a, b) => a.seed - b.seed).map((r) => r.accuracy);

/** Oldest age of any sentence in the training stories without noise (Section 8 of the article). */
export const OLDEST_IN_TRAINING: Record<Task, number> = { QA1: 9, QA2: 49, QA3: 49 };
