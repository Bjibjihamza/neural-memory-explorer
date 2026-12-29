import type { AccuracyRow, Task, Training } from "../api/client";
import { Choice } from "../components/Choice";
import { Footer, Setup, Shell, Views } from "../components/Shell";
import { TASKS, TRAININGS } from "../labels";
import { CertaintyView } from "../results/CertaintyView";
import { ContrastsView } from "../results/ContrastsView";
import { Standing } from "../components/Standing";
import { interval, PREDICTIONS, points, type ResultsData, type Verdict } from "../results/data";
import { ModelsView } from "../results/ModelsView";
import { NoiseView } from "../results/NoiseView";
import { OpenView } from "../results/OpenView";
import { useChoices } from "../state";

const VIEWS = {
  models: { name: "Models", icon: "layers", title: "How much accuracy is lost?", tag: "Planned in part", status: "the total loss with 3 hops on QA2 and QA3 (H2a, H2b). Otherwise descriptive" },
  contrasts: { name: "Ages or content", icon: "split", title: "Is it the ages or the content?", tag: "Exploratory", status: "this comparison was not planned" },
  noise: { name: "Age noise", icon: "wave", title: "Does age noise in training help?", tag: "Planned and follow-up", status: "extended age noise was planned (H4a to H4c), original age noise is a follow-up" },
  certainty: { name: "How certain", icon: "bars", title: "How certain are the results?", tag: "Planned", status: "ten hypotheses, checked again on new distractors in a follow-up" },
  open: { name: "Failed and open", icon: "alert", title: "What failed, and what is still open?", tag: "Planned and follow-up", status: "predictions that did not hold, and open questions" },
} as const;
type ViewName = keyof typeof VIEWS;

type Choices = {
  view: ViewName;
  condition: AccuracyRow["condition"];
  level: number;
  training: Training | "all";
  verdict: Verdict | "all";
  hypothesis: string;
  task: Task;
};
const START: Choices = { view: "models", condition: "distractors", level: 20, training: "all", verdict: "all", hypothesis: "P", task: "QA2" };
const ALLOWED = {
  view: Object.keys(VIEWS), condition: ["distractors", "age_shift"], level: [0, 5, 10, 20], training: ["all", ...Object.keys(TRAININGS)],
  verdict: ["all", "supported", "not supported", "inconclusive"], hypothesis: Object.keys(PREDICTIONS), task: Object.keys(TASKS),
};

export function Results({ data }: { data: ResultsData }) {
  const [c, change] = useChoices("/results", START, ALLOWED);
  const open = (view: ViewName, part: Partial<Choices> = {}) => { change({ view, ...part }); window.scrollTo(0, 0); };

  const view = VIEWS[c.view];
  const level = c.view === "contrasts" && c.level === 0 ? 20 : c.level; // contrasts need distractors
  const training: Training = c.training === "all" ? "standard" : c.training;
  const H = (id: string) => data.hypotheses.find((h) => h.hypothesis === id)!;
  const count = (v: Verdict) => data.hypotheses.filter((h) => h.verdict === v).length;

  const lead: Record<ViewName, string> = {
    models: `With 20 distractors, the model with 3 hops and no age noise loses ${points(H("H2a").mean)} points on QA2 and ${points(H("H2b").mean)} on QA3. Choose “Age-only control” to see how much is lost without any distractor.`,
    contrasts: "Distractors do two things: they add content, and they make every earlier sentence older. The age-only control shows the second change alone.",
    noise: `Extended age noise covers the tested ages and removes most of the loss: ${points(H("H4b").mean)} points gained on QA2. The original age noise of the model helps less.`,
    certainty: `${count("supported")} of 10 predictions were supported, ${count("not supported")} was not, and ${count("inconclusive")} is inconclusive. The primary effect is ${points(H("P").mean)} points, with a 95% interval for the mean of ${interval(H("P").seed_low, H("P").seed_high)}.`,
    open: "Results against our predictions, and questions that these experiments cannot answer.",
  };

  const levels = (allowed: number[]) => (
    <Choice<number> legend="Distractors" name="level" value={level} onChange={(n) => change({ level: n })} options={allowed.map((n) => ({ value: n, label: String(n) }))} />
  );
  const condition = (
    <Choice<AccuracyRow["condition"]> legend="Test" name="condition" value={c.condition} onChange={(v) => change({ condition: v })}
      options={[{ value: "distractors", label: "Distractors added" }, { value: "age_shift", label: "Age-only control" }]} />
  );
  const controls: Record<ViewName, { summary: string; body: React.ReactNode } | null> = {
    models: {
      summary: `${c.condition === "distractors" ? "distractors added" : "age-only control"}, ${level} distractors, ${c.training === "all" ? "all trainings" : TRAININGS[c.training].toLowerCase()}`,
      body: <>{condition}{levels([0, 5, 10, 20])}
        <Choice<Training | "all"> legend="Age noise" name="training-filter" value={c.training} onChange={(v) => change({ training: v })}
          options={[{ value: "all", label: "All" }, ...(Object.keys(TRAININGS) as Training[]).map((t) => ({ value: t, label: TRAININGS[t] }))]} /></>,
    },
    contrasts: {
      summary: `${level} distractors, age noise: ${TRAININGS[training].toLowerCase()}`,
      body: <>{levels([5, 10, 20])}
        <Choice<Training> legend="Age noise" name="training" value={training} onChange={(v) => change({ training: v })} options={(Object.keys(TRAININGS) as Training[]).map((t) => ({ value: t, label: TRAININGS[t] }))} /></>,
    },
    noise: { summary: `${c.condition === "distractors" ? "distractors added" : "age-only control"}, ${level} distractors`, body: <>{condition}{levels([0, 5, 10, 20])}</> },
    certainty: {
      summary: `verdict: ${c.verdict}`,
      body: <Choice<Verdict | "all"> legend="Verdict" name="verdict-filter" value={c.verdict} onChange={(v) => change({ verdict: v })}
        options={[{ value: "all", label: "All 10" }, { value: "supported", label: `Supported (${count("supported")})` }, { value: "not supported", label: `Not supported (${count("not supported")})` }, { value: "inconclusive", label: `Inconclusive (${count("inconclusive")})` }]} />,
    },
    open: null,
  };

  const shown = controls[c.view];
  const sidebar = (
    <>
      <Views<ViewName> label="Results" views={VIEWS} current={c.view} onOpen={open} />
      {shown && <Setup name="Show" summary={shown.summary}><form className="controls" onSubmit={(e) => e.preventDefault()}>{shown.body}</form></Setup>}
    </>
  );

  return (
    <Shell page="Results" sidebar={sidebar}>
      <div className="view-head">
        <h1>{view.title}</h1>
        <p className="lead">{lead[c.view]}</p>
        <Standing tag={view.tag}>{view.status}</Standing>
      </div>
      {c.view === "models" && <ModelsView data={data} condition={c.condition} level={level} training={c.training} onLevel={(n) => change({ level: n })} />}
      {c.view === "contrasts" && <ContrastsView data={data} level={level} training={training} />}
      {c.view === "noise" && <NoiseView data={data} condition={c.condition} level={level} onLevel={(n) => change({ level: n })} onValues={() => open("models", { training: "all" })} />}
      {c.view === "certainty" && <CertaintyView data={data} verdict={c.verdict} selected={c.hypothesis} onSelect={(id) => change({ hypothesis: id })} />}
      {c.view === "open" && <OpenView data={data} task={c.task} onTask={(task) => change({ task })} onSelect={(id) => open("certainty", { hypothesis: id, verdict: "all" })} />}
      <Footer />
    </Shell>
  );
}
