import { useState } from "react";
import validation from "../../../data/validation.json";
import type { Condition, QuestionDetail } from "../api/client";
import { ARTICLE, CODE, Footer, PACKAGE, Shell } from "../components/Shell";
import { CONDITIONS, conditionName } from "../labels";
import { interval, mean, points, seeds, type ResultsData } from "../results/data";
import { Link } from "../router";

const SECTIONS = { research: "The research", method: "How it was done", evidence: "How to read the results", limits: "Limits", explorer: "This application", resources: "Publication and citation" };

const CITATION = "Bjibji, H. (2026). When Does Neural Memory Fail? Investigating Distractors in Multi-Hop Reasoning. Zenodo. https://doi.org/10.5281/zenodo.25701679";
const BIBTEX = `@misc{bjibji2026neural,
  author    = {Bjibji, Hamza},
  title     = {When Does Neural Memory Fail? Investigating Distractors in Multi-Hop Reasoning},
  year      = {2026},
  publisher = {Zenodo},
  doi       = {10.5281/zenodo.25701679},
  note      = {Preprint, not peer reviewed}
}`;

function Copy({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState("");
  const copy = () => navigator.clipboard.writeText(text).then(() => setState("Copied"), () => setState("Select the text to copy it"));
  return <p className="copy"><button className="button" onClick={copy}>{label}</button> <span role="status">{state}</span></p>;
}

/** The three versions of a real test story, by sentence age. */
function Versions({ story }: { story: QuestionDetail }) {
  const oldest = story.stories.distractors!.length;
  const text: Record<Condition, string> = {
    clean: "The original story. Each sentence has an age: the number of sentences after it.",
    age_shift: "The same sentences, with the ages that they would have among the distractors. Nothing is added.",
    distractors: `The ${story.level} distractors fill the empty ages. The words and ages of the other sentences do not change again.`,
  };
  return (
    <div className="versions">
      {CONDITIONS.map((c) => (
        <div key={c}>
          <p><b className={c === "age_shift" ? "age-value" : undefined}>{conditionName(c, story.level)}</b> {text[c]}</p>
          <ol style={{ gridTemplateColumns: `repeat(${oldest}, minmax(0, 1fr))` }}>
            {story.stories[c]!.map((s) => (
              <li key={s.id} title={`${s.text} Age ${s.age}`} className={s.distractor ? "lost_with_content" : s.supporting ? "fact" : undefined} style={{ gridColumn: oldest - s.age }}>{!s.distractor && s.age}</li>
            ))}
          </ol>
        </div>
      ))}
      <p className="small">A real test question: “{story.question}” with {story.level} distractors. The numbers are ages, the most recent sentence is at the right, and the dark cells are the facts needed for the answer.</p>
    </div>
  );
}

export function About({ data }: { data: ResultsData & { story: QuestionDetail } }) {
  const three = { model: "3-hop", training: "standard" } as const;
  const at = (condition: "distractors" | "age_shift", level: number) => mean(seeds(data.accuracy, "QA2", three, condition, level));
  const clean = at("distractors", 0), ages = at("age_shift", 20);
  const P = data.hypotheses.find((h) => h.hypothesis === "P")!;
  const original = data.originalNoise.find((r) => r.question === "O1" && r.task === "QA2" && r.distractors === "draw 42")!;
  const extended = { model: "3-hop", training: "random_age" } as const;
  const left = mean(seeds(data.accuracy, "QA2", extended, "distractors", 0)) - mean(seeds(data.accuracy, "QA2", extended, "age_shift", 20));
  const number = (n: number) => n.toLocaleString("en");

  return (
    <Shell page="About" sidebar={<nav className="views" aria-label="On this page">{Object.entries(SECTIONS).map(([id, name]) => <a key={id} href={`#${id}`}>{name}</a>)}</nav>}>
      <article className="about">
        <section id="research">
          <h1>When a story gets longer, its facts also get older</h1>
          <p className="lead">
            When unrelated sentences are added to a story, a memory network answers fewer questions correctly. It is natural to blame the added content. But each added sentence also makes the earlier ones older, and these models learn a separate vector for every sentence age. This work measures the two changes one after the other.
          </p>
          <dl className="facts">
            <div className="ages"><dt>lost when only the ages change</dt><dd>{points(clean - ages)}<span> points</span></dd></div>
            <div><dt>lost further when 20 distractors are added, 95% interval for the mean {interval(P.seed_low, P.seed_high)}</dt><dd>{points(P.mean)}<span> points</span></dd></div>
            <div><dt>lost from ages with the original noise in training</dt><dd>{points(original.mean)}<span> points</span></dd></div>
            <div><dt>lost from ages with extended noise in training</dt><dd>{points(left)}<span> points</span></dd></div>
          </dl>
          <p className="small">Task QA2, model with 3 hops, 20 distractors, mean of five seeds. The first two values are without noise in training.</p>
          <p>The larger part of the loss appears before a single distractor is added. We had not predicted this. The content has a further cost, which supports our primary hypothesis but leaves its size uncertain. Whether more hops make the memory more robust, our original question, remains open. <Link to="/results?view=open">See what failed and what is open</Link></p>
        </section>

        <section id="method">
          <h2>How it was done</h2>
          <h3>One question, three versions of its story</h3>
          <Versions story={data.story} />
          <p>The loss from the first version to the second is the <b className="age-value">age contrast</b>. The further loss to the third is the <b>content contrast</b>. They are two steps of one test in a fixed order, not independent causes.</p>
          <div className="columns">
            <div>
              <h3>Questions</h3>
              <p>Three bAbI tasks in English. QA1 needs one fact, QA2 two and QA3 three. The test uses 1,000, 1,000 and 959 questions: those whose story contains a person unrelated to the question.</p>
              <h3>Distractors</h3>
              <p>5, 10 or 20 sentences about the movements of unrelated people, at random places. A separate program verified that the correct answer never changes.</p>
            </div>
            <div>
              <h3>Models</h3>
              <p>End-to-end memory networks with 1, 2 or 3 hops, written from scratch in PyTorch, and a bag-of-words baseline. {validation.models} trained models in total, five seeds for each kind. The model with 2 hops was run on QA2 only.</p>
              <h3>Noise in training</h3>
              <p>None, the small noise of the original training recipe (3 hops only), or extended noise of 0 to 20 empty ages, the range of the largest test.</p>
            </div>
          </div>
        </section>

        <section id="evidence">
          <h2>How to read the results</h2>
          <p>Not all results have the same standing. Each part of the Results page says which of these words applies.</p>
          <table className="numbers-table text-table">
            <thead><tr><th scope="col">Word</th><th scope="col">When it was decided</th><th scope="col">What it can support</th></tr></thead>
            <tbody>
              <tr><th scope="row">Planned</th><td>Hypothesis and rule fixed before the first formal test</td><td>A verdict: supported, not supported or inconclusive</td></tr>
              <tr><th scope="row">Exploratory</th><td>Other comparisons in the same test</td><td>An observation about these models</td></tr>
              <tr><th scope="row">Post-hoc</th><td>Analysis chosen after seeing the results</td><td>A possible explanation, to be tested</td></tr>
              <tr><th scope="row">Follow-up</th><td>After the first results, with rules fixed before running</td><td>An answer to a new question under a fixed rule</td></tr>
            </tbody>
          </table>
          <p>All of them use the same test questions, so no later result is an independent replication of an earlier one. “Supported” compares the mean with the predicted size and the intervals with zero. It does not establish a mean effect of at least that size. The 95% intervals show the uncertainty about a mean effect, not the range in which a single new training run is expected to fall. <Link to="/results?view=certainty">See each rule applied</Link></p>
        </section>

        <section id="limits">
          <h2>Limits</h2>
          <dl className="limits">
            <div><dt>Few seeds, one data split</dt><dd>Each kind of model has five training seeds, and the size of the primary effect depends strongly on them. The intervals probably understate the total uncertainty.</dd></div>
            <div><dt>Not the original recipe</dt><dd>The reference condition leaves out the original noise, and the implementation differs from the published one in other ways. Only one embedding size was used.</dd></div>
            <div><dt>Synthetic stories</dt><dd>In bAbI, the decisive fact stands in a narrow range of positions. This may itself create much of the effect. The results do not represent very long stories.</dd></div>
            <div><dt>One type of distractor</dt><dd>The small content contrasts hold for movements of unrelated people. Sentences about the same person or object may do much more harm.</dd></div>
            <div><dt>Contrasts, not causes</dt><dd>The two changes were measured in one order only, and they may interact.</dd></div>
            <div><dt>An incomplete explanation</dt><dd>The analysis of which ages do harm was chosen after the results. It leaves several findings open, above all on QA3. <Link to="/ages?view=meaning">What it explains</Link></dd></div>
            <div><dt>Attention is not reasoning</dt><dd>Neither high accuracy, nor a reaction to the question, nor attention weights show that a model follows the intended steps.</dd></div>
            <div><dt>No public registration</dt><dd>The hypotheses are recorded in the history of our own repository. No other person has repeated the work yet.</dd></div>
          </dl>
        </section>

        <section id="explorer">
          <h2>This application</h2>
          <p>The Explorer and the gap experiment run the published models live on the published test questions. Such results are marked as computed now. All other values come from the published tables. The application computes no new statistics, except means over five published seeds. Nothing is simulated or trained again.</p>
          <p>Before release, all {validation.models} models answered every test question in every condition with the program of this application: {number(validation.predictions)} answers, {validation.different_predictions} different from the published ones. The largest difference in a probability was {validation.largest_probability_difference.toFixed(6)}. The gap experiments were checked in the same way: {number(validation.gap_answers)} answers gave the {validation.gap_accuracies + validation.anchor_age_accuracies} published accuracies exactly. This check ran on the author’s computer. It is not an independent verification.</p>
        </section>

        <section id="resources">
          <h2>Publication and citation</h2>
          <ul className="resources">
            <li><a href={ARTICLE}>Article and supplement</a><span>Preprint, not peer reviewed. DOI 10.5281/zenodo.25701679</span></li>
            <li><a href={PACKAGE}>Data, models and checks</a><span>Reproducibility package. DOI 10.5281/zenodo.25701730</span></li>
            <li><a href={CODE}>Source code</a><span>Research repository on GitHub</span></li>
          </ul>
          <h3>Cite the article</h3>
          <p className="citation">{CITATION}</p>
          <Copy text={CITATION} label="Copy citation" />
          <details><summary>BibTeX</summary><pre tabIndex={0} role="region" aria-label="BibTeX entry">{BIBTEX}</pre><Copy text={BIBTEX} label="Copy BibTeX" /></details>
          <div className="columns">
            <div>
              <h3>Author</h3>
              <p>Hamza Bjibji, ENSA Tétouan, Abdelmalek Essaâdi University, Morocco. <a href="https://orcid.org/0009-0006-5906-9805">ORCID 0009-0006-5906-9805</a></p>
              <p>The work began as a group project of the course CS 351, Natural Language Processing. Original project members: Hamza Bjibji and Elbouk Abderrahimane.</p>
              <h3>Licenses</h3>
              <p>Original code: MIT. Article, models, results and figures: CC BY 4.0. The test stories are changed versions of the bAbI data, CC BY 3.0, Facebook, Inc.</p>
            </div>
            <div>
              <h3>AI assistance</h3>
              <p>ChatGPT (OpenAI) and Claude (Anthropic) were used as research and technical assistants to support methodological development, hypothesis and protocol drafting, software implementation, experimental execution, data analysis, visualization, literature research, and manuscript preparation. The author directed the research, made methodological decisions, approved the experimental protocols, and retains responsibility for the scientific content and conclusions.</p>
            </div>
          </div>
        </section>
      </article>
      <Footer />
    </Shell>
  );
}
