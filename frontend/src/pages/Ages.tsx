import type { Task } from "../api/client";
import { AnchorView } from "../ages/AnchorView";
import { countAges, GAPS, OLDEST, SEEDS, SOURCES, type AgesData, type Noise } from "../ages/data";
import { GapView } from "../ages/GapView";
import { MeaningView } from "../ages/MeaningView";
import { ScoresView } from "../ages/ScoresView";
import { Choice } from "../components/Choice";
import { Footer, Setup, Shell } from "../components/Shell";
import { TASKS, TRAININGS } from "../labels";
import { useChoices } from "../state";

const VIEWS = {
  anchor: { name: "Age of the anchor", title: "Where was the answer in training?", lead: "The anchor is the supporting fact about the object: the last time that it was taken or dropped. In QA1, it is the only supporting fact. Choose an age and compare training with test." },
  gap: { name: "Place a gap", title: "The same gap at two places", lead: "Put empty ages just before or just after the anchor. Both stories keep every word. They differ in the age of one sentence, the anchor." },
  scores: { name: "Age scores", title: "How does the model treat an age?", lead: "Before the softmax, each sentence has an attention logit. It is a sum of a part for its words and a part for its age. The age score is this second part. It is not an attention probability." },
  meaning: { name: "What it explains", title: "What do these ages explain?", lead: "The age of the anchor is one part of the account, and not all of it." },
} as const;
type ViewName = keyof typeof VIEWS;
type Choices = { view: ViewName; task: Task; training: Noise; seed: number; gap: number; question: number; age: number; hop: number };

const EXAMPLE = { task: "QA2", training: "standard", seed: 42, gap: 5, question: 3 } as const;
const START: Choices = { view: "anchor", ...EXAMPLE, age: 5, hop: 1 };
const whole = (max: number) => (v: string | number) => Number.isInteger(v) && Number(v) >= 0 && Number(v) <= max;
const ALLOWED = {
  view: Object.keys(VIEWS), task: Object.keys(TASKS), training: ["standard", "random_age"], seed: SEEDS, gap: GAPS, question: whole(999), age: whole(30), hop: [1, 2, 3],
};

export function Ages({ data }: { data: AgesData }) {
  const [c, change] = useChoices<Choices>("/ages", START, ALLOWED);
  const view = VIEWS[c.view];
  const open = (name: ViewName) => { change({ view: name }); window.scrollTo(0, 0); };
  const question = Math.min(c.question, countAges(data, c.task, SOURCES.clean).total - 1);
  const isExample = Object.entries(EXAMPLE).every(([k, v]) => c[k as keyof Choices] === v);

  const task = (
    <Choice<Task> legend="Task" hint={TASKS[c.task].hint} name="task" value={c.task} onChange={(v) => change({ task: v, question: v === EXAMPLE.task ? EXAMPLE.question : 0 })}
      options={(Object.keys(TASKS) as Task[]).map((t) => ({ value: t, label: t }))} />
  );
  const training = (
    <Choice<Noise> legend="Age noise" hint={c.training === "standard" ? "normal ages" : "0 to 20 empty ages"} name="training" value={c.training} onChange={(v) => change({ training: v })}
      options={(["standard", "random_age"] as const).map((t) => ({ value: t, label: TRAININGS[t] }))} />
  );
  const noise = c.training === "standard" ? "no noise" : "extended noise";
  const controls: Record<ViewName, { summary: string; body: React.ReactNode } | null> = {
    anchor: { summary: c.task, body: task },
    gap: {
      summary: `${c.task}, ${noise}, gap of ${c.gap}, seed ${c.seed}`,
      body: <>
        <Choice<number> legend="Empty ages in the gap" name="gap" value={c.gap} onChange={(v) => change({ gap: v })} options={GAPS.map((n) => ({ value: n, label: String(n) }))} />
        {task}{training}
        <Choice<number> legend="Training seed" name="seed" value={c.seed} onChange={(v) => change({ seed: v })} options={SEEDS.map((n) => ({ value: n, label: String(n) }))} />
        <p className="note">Always 3 hops: the published gap experiments use this model.</p>
      </>,
    },
    scores: {
      summary: `${c.task}, ${noise}, hop ${c.hop}`,
      body: <>{task}{training}<Choice<number> legend="Hop" name="hop" value={c.hop} onChange={(v) => change({ hop: v })} options={[1, 2, 3].map((n) => ({ value: n, label: String(n) }))} /></>,
    },
    meaning: null,
  };
  const shown = controls[c.view];

  const sidebar = (
    <>
      <nav className="views" aria-label="Which ages matter">
        {(Object.keys(VIEWS) as ViewName[]).map((name) => <button key={name} aria-current={c.view === name || undefined} onClick={() => open(name)}>{VIEWS[name].name}</button>)}
      </nav>
      {shown && <Setup name="Show" summary={shown.summary}><form className="controls" aria-label="Experiment" onSubmit={(e) => e.preventDefault()}>{shown.body}</form></Setup>}
    </>
  );

  return (
    <Shell page="Which ages matter" sidebar={sidebar}>
      <div className="view-head">
        <h1>{view.title}</h1>
        <p className="lead">{view.lead}</p>
      </div>
      {c.view === "anchor" && <AnchorView data={data} task={c.task} age={Math.min(c.age, OLDEST)} onAge={(age) => change({ age })} onTry={() => open("gap")} />}
      {c.view === "gap" && <GapView data={data} value={{ task: c.task, training: c.training, seed: c.seed, gap: c.gap, question }} isExample={isExample} onChange={change} />}
      {c.view === "scores" && <ScoresView data={data} task={c.task} training={c.training} hop={c.hop} age={c.age} onAge={(age) => change({ age })} />}
      {c.view === "meaning" && <MeaningView data={data} onGap={() => open("gap")} />}
      <Footer />
    </Shell>
  );
}
