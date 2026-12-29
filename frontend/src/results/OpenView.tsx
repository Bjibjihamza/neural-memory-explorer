import type { Task } from "../api/client";
import { Choice } from "../components/Choice";
import { Standing } from "../components/Standing";
import { TASKS } from "../labels";
import { Chip } from "./CertaintyView";
import { interval, kindId, KINDS, kindName, learned, mean, points, seeds, TASK_LIST, type ResultsData, type Verdict } from "./data";
import { Forest, ForestKey, type ForestRow } from "./Forest";
import { MarkerIcon } from "./Marker";
import { More } from "../components/More";

/** Predictions that failed, questions without an answer, and what the clean accuracy hides. */
export function OpenView({ data, task, onTask, onSelect }: { data: ResultsData; task: Task; onTask: (task: Task) => void; onSelect: (hypothesis: string) => void }) {
  const h = (id: string) => data.hypotheses.find((r) => r.hypothesis === id)!;
  const draws = (id: string) => data.newDraws.find((r) => r.quantity === id)!;
  const rest = data.originalNoise.find((r) => r.question === "O1" && r.task === "QA3" && r.distractors === "draw 42")!;
  const row = (id: string): ForestRow => { const r = h(id); return { id, label: id, mean: r.mean, values: r.values, low: r.seed_low, high: r.seed_high, story: [r.story_low, r.story_high], minimum: r.predicted_minimum }; };
  const oneHop = (t: Task) => points(mean(seeds(data.accuracy, t, { model: "1-hop", training: "standard" }, "distractors", 0)));
  const [H3, H5, P] = [h("H3"), h("H5"), h("P")];

  const items: { title: string; verdict: Verdict; text: string; row: ForestRow; link?: string }[] = [
    {
      title: "Ages cost more on QA2 than we expected", verdict: "not supported", row: row("H3"), link: "H3",
      text: `Distractors give far more sentences an age never seen in training on QA1 than on QA2, so we predicted that ages would cost at least 10 points more on QA1. The difference was ${points(H3.mean)} ${interval(H3.seed_low, H3.seed_high)}. The count of unfamiliar ages was a poor guide. The two tasks also differ in story length, so this does not isolate the role of unfamiliar ages.`,
    },
    {
      title: "Whether more hops help is still open", verdict: "inconclusive", row: row("H5"), link: "H5",
      text: `This was our original question. The model with 2 hops lost ${points(H5.mean)} points more than the model with 3 hops, but the interval ${interval(H5.seed_low, H5.seed_high)} includes zero and one seed goes the other way. Averaged over 20 new draws: ${points(draws("H5").mean)} ${interval(draws("H5").seed_low, draws("H5").seed_high)}. We conclude neither that a third hop helps nor that it does not.`,
    },
    {
      title: "Original age noise on QA3 gives no clear answer", verdict: "inconclusive",
      row: { id: "O1", label: "O1", mean: rest.mean, values: rest.values, low: rest.seed_low, high: rest.seed_high, story: [rest.story_low, rest.story_high], minimum: 0.05 },
      text: `With original age noise, the ages still cost ${points(rest.mean)} points on QA3. The follow-up rule asked for both intervals above 5 points, and the seed interval ${interval(rest.seed_low, rest.seed_high, 0.05)} starts just below it. The cost is positive in every seed, but its size is open.`,
    },
    {
      title: "The size of our main effect is poorly known", verdict: "supported", row: row("P"), link: "P",
      text: `The primary hypothesis met its rule, with a mean of ${points(P.mean)} points. The five models lost between ${points(Math.min(...P.values))} and ${points(Math.max(...P.values))}, and only ${draws("P").draws_with_lab09_label} of 20 new draws give the same verdict, exactly the number we had required. More distractors cannot settle its size. New training runs could.`,
    },
  ];
  const questions = KINDS.flatMap((k) => data.otherQuestions.filter((q) => q.task === task && q.model === k.model && q.training === k.training).map((q) => ({ k, q })));

  return (
    <>
      <div className="key panel"><ForestKey /></div>
      <div className="open-list">
        {items.map((item) => (
          <article key={item.title} className="panel">
            <div>
              <h2>{item.title}</h2>
              <p className="tags"><Chip verdict={item.verdict} />{item.link && <button className="text-button" onClick={() => onSelect(item.link!)}>See the rule and the new draws</button>}</p>
              <p>{item.text}</p>
            </div>
            <Forest label={item.title} domain={[-3, 14]} rows={[item.row]} compact />
          </article>
        ))}
        <article className="wide panel">
          <div>
            <h2>One hop did not learn two of the tasks</h2>
            <p>With one hop, the model stays near {oneHop("QA2")}% on clean QA2 stories and {oneHop("QA3")}% on QA3. It cannot tell us anything about robustness there. For tasks that need several facts, only one comparison between numbers of hops remained: 2 against 3 hops on QA2.</p>
          </div>
        </article>
      </div>

      <section className="other-questions panel">
        <h2>High accuracy did not mean that the question is always used</h2>
        <Standing tag="Follow-up">rules fixed before running</Standing>
        <p>We kept each clean {task} story ({TASKS[task].hint}) and asked another question whose answer in the story is different. A model that uses the question should give the new answer.</p>
        <Choice<Task> legend="Stories of the task" name="task" value={task} onChange={onTask} options={TASK_LIST.map((t) => ({ value: t, label: t }))} />
        <ul className="legend spaced">
          <li><i className="patch dark" /> new, correct answer</li><li><i className="patch mid" /> keeps the old answer</li><li><i className="patch light" /> another word</li>
        </ul>
        <table className="numbers-table questions-table">
          <thead><tr><th scope="col">{task}</th><th scope="col">Answers to the new question</th><th scope="col">New</th><th scope="col">Usual test</th></tr></thead>
          <tbody>
            {questions.map(({ k, q }) => (
              <tr key={kindId(k)}>
                <th scope="row"><MarkerIcon kind={k} />{kindName(k)}{!learned(data.accuracy, task, k) && <small>not learned</small>}</th>
                <td className="chart">
                  <div className="stack" role="img" aria-label={`New ${points(q.follows_new)}%, old ${points(q.keeps_old)}%, other ${points(q.other)}%`}>
                    <i className="dark" style={{ width: `${100 * q.follows_new}%` }} /><i className="mid" style={{ width: `${100 * q.keeps_old}%` }} /><i className="light" style={{ width: `${100 * q.other}%` }} />
                  </div>
                </td>
                <td>{points(q.follows_new)}%</td>
                <td>{points(q.clean_accuracy_in_group)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="small">“Usual test” is the accuracy on the original questions of the same stories. This does not show that the models do not reason.</p>
        <More label="How far this goes">On average {questions[0].q.questions_in_group.toFixed(0)} {task} questions in each of five random sets can show the difference. bAbI asks its questions at particular moments, and the new pairs are unusual inputs.</More>
      </section>
    </>
  );
}
