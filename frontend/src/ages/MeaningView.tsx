import { Standing } from "../components/Standing";
import { mean, points } from "../results/data";
import { countAges, gapSeeds, SOURCES, type AgesData } from "./data";

/** What these analyses show, what they suggest, and what they leave open. */
export function MeaningView({ data, onGap }: { data: AgesData; onGap: () => void }) {
  const after = (task: "QA1" | "QA2" | "QA3", n: number, training: "standard" | "random_age" = "standard") => points(mean(gapSeeds(data, task, training, "after", n)));
  const before = (task: "QA1" | "QA2" | "QA3", n: number) => points(mean(gapSeeds(data, task, "standard", "before", n)));
  const five = (gap: number) => points(mean(data.byAge.filter((r) => r.gap === gap && r["anchor age"] === 5).map((r) => r.accuracy)));
  const older = countAges(data, "QA2", SOURCES.test);
  const share = Array.from({ length: 25 }, (_, a) => a).filter((a) => a > 4).reduce((sum, a) => sum + older.at(a), 0) / older.total;
  return (
    <div className="meaning">
      <Standing>analyses chosen after the test results. Seven claims were written down from validation questions, then checked on the test questions, and all held. This does not make them planned tests.</Standing>
      <section className="panel">
        <h2>Observed</h2>
        <ul>
          <li>In training without age noise, the anchor is never older than age 4. With 20 distractors, it is older in {points(share)}% of the QA2 test questions.</li>
          <li>Moving the anchor changes many answers while all other sentences keep their words and ages. With a gap of five on QA2, accuracy is {after("QA2", 5)}% after the anchor and {before("QA2", 5)}% before it.</li>
          <li>An age that was never trained is not always the worst. On QA1, a gap of five after the anchor ({after("QA1", 5)}%) does more harm than a gap of ten ({after("QA1", 10)}%).</li>
        </ul>
      </section>
      <section className="panel">
        <h2>Proposed</h2>
        <p>Training without age noise may teach the model that sentences at certain ages are not the relevant ones, because in training they never were. This agrees with QA1 and QA2. It has not been tested directly.</p>
      </section>
      <section className="panel">
        <h2>Not explained</h2>
        <ul>
          <li>A gap of ten before the anchor leaves its age unchanged, and accuracy still falls: from {before("QA2", 0)}% to {before("QA2", 10)}% on QA2, and from {before("QA3", 0)}% to {before("QA3", 10)}% on QA3.</li>
          <li>An anchor at the same new age gives different results. At age 5 on QA2, accuracy is {five(2)}% after a gap of two and {five(5)}% after a gap of five. These are different questions.</li>
          <li>QA3 fits less well: its scores fall more gradually, and its seeds differ more.</li>
          <li>Extended age noise does not remove every loss: with a gap of ten after the anchor, {after("QA2", 10, "random_age")}% on QA2 and {after("QA3", 10, "random_age")}% on QA3.</li>
        </ul>
      </section>
      <button className="button primary" onClick={onGap}>Try the gap experiment</button>
    </div>
  );
}
