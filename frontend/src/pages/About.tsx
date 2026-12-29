import { useEffect, useState } from "react";
import validation from "../../../data/validation.json";
import type { Condition, QuestionDetail } from "../api/client";
import { Icon, type IconName } from "../components/Icon";
import { More } from "../components/More";
import { ARTICLE, CODE, Footer, PACKAGE, Shell } from "../components/Shell";
import { CONDITIONS, conditionName } from "../labels";
import { interval, mean, points, seeds, type ResultsData } from "../results/data";
import { Link } from "../router";

const SECTIONS: Record<string, { name: string; icon: IconName }> = {
  research: { name: "The research", icon: "page" }, method: { name: "How it was done", icon: "flask" }, evidence: { name: "How to read the results", icon: "book" },
  limits: { name: "Limits", icon: "alert" }, explorer: { name: "This application", icon: "window" }, resources: { name: "Publication and citation", icon: "quote" },
};

/** The section that the reader is looking at. */
function useSection() {
  const [current, setCurrent] = useState("research");
  useEffect(() => {
    const find = () => {
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const passed = Object.keys(SECTIONS).filter((id) => document.getElementById(id)!.getBoundingClientRect().top < window.innerHeight * 0.35);
      setCurrent(end ? "resources" : passed.at(-1) ?? "research");
    };
    if (window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    find();
    window.addEventListener("scroll", find, { passive: true });
    return () => window.removeEventListener("scroll", find);
  }, []);
  return current;
}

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
    clean: "Each sentence has an age: the number of positions between it and the question.",
    age_shift: "The same sentences, with the ages that they would have among the distractors. Empty positions count too.",
    distractors: "Unrelated sentences fill the empty ages. The other sentences do not change again.",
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
      <p className="small">A real test question: “{story.question}” The numbers are ages. The dark cells are the facts needed for the answer.</p>
    </div>
  );
}

export function About({ data }: { data: ResultsData & { story: QuestionDetail } }) {
  const section = useSection();
  const three = { model: "3-hop", training: "standard" } as const;
  const at = (condition: "distractors" | "age_shift", level: number) => mean(seeds(data.accuracy, "QA2", three, condition, level));
  const clean = at("distractors", 0), ages = at("age_shift", 20);
  const P = data.hypotheses.find((h) => h.hypothesis === "P")!;
  const original = data.originalNoise.find((r) => r.question === "O1" && r.task === "QA2" && r.distractors === "draw 42")!;
  const extended = { model: "3-hop", training: "random_age" } as const;
  const left = mean(seeds(data.accuracy, "QA2", extended, "distractors", 0)) - mean(seeds(data.accuracy, "QA2", extended, "age_shift", 20));
  const number = (n: number) => n.toLocaleString("en");

  return (
    <Shell page="About" sidebar={<nav className="views" aria-label="On this page">{Object.entries(SECTIONS).map(([id, { name, icon }]) => <a key={id} href={`#${id}`} aria-current={section === id || undefined}><Icon name={icon} size={20} />{name}</a>)}</nav>}>
      <article className="about">
        <section id="research">
          <h1>When a story gets longer, its facts also get older</h1>
          <p className="lead">
            Unrelated sentences lower the accuracy of a memory network. They add content, but they also make every earlier sentence older, and these models learn a separate vector for each sentence age. This work measures the two changes one after the other.
          </p>
          <dl className="facts panel">
            <div className="ages"><dt>lost when only the ages change<small>Exploratory</small></dt><dd>{points(clean - ages)}<span> points</span></dd></div>
            <div><dt>lost further when 20 distractors are added<small>Planned, 95% interval {interval(P.seed_low, P.seed_high)}</small></dt><dd>{points(P.mean)}<span> points</span></dd></div>
            <div><dt>lost from ages after training with the original age noise<small>Follow-up, 95% interval {interval(original.seed_low, original.seed_high)}</small></dt><dd>{points(original.mean)}<span> points</span></dd></div>
            <div><dt>lost from ages after training with extended age noise<small>Exploratory</small></dt><dd>{points(left)}<span> points</span></dd></div>
          </dl>
          <p className="small">QA2, 3 hops, 20 distractors, mean of five seeds. The first two values are without age noise.</p>
          <p>We had not predicted that most of the loss would appear before a single distractor is added. The content has a further cost, which supports our primary hypothesis but leaves its size uncertain. Whether more hops make the memory more robust, our original question, remains open. <Link to="/results?view=open">See what failed and what is open</Link></p>
        </section>

        <section id="method" className="panel">
          <h2>How it was done</h2>
          <h3>One question, three versions of its story</h3>
          <Versions story={data.story} />
          <p>The loss from the first version to the second is the <b className="age-value">age contrast</b>. The further loss to the third is the <b>content contrast</b>. They are two steps of one test in a fixed order, not independent causes.</p>
          <div className="columns">
            <div>
              <h3>Questions and distractors</h3>
              <p>Three bAbI tasks in English, with one, two and three supporting facts, and 2,959 test questions. The distractors are 5, 10 or 20 sentences about the movements of unrelated people, at random places. A separate program verified that the correct answer never changes.</p>
            </div>
            <div>
              <h3>Models</h3>
              <p>End-to-end memory networks with 1, 2 or 3 hops, written from scratch in PyTorch. A hop is one reading of the memories, and each can build on the one before. With a bag-of-words baseline, {validation.models} trained models in total, five seeds for each kind.</p>
            </div>
          </div>
          <More label="More about the experiments">
            <p>The test uses 1,000 questions of QA1, 1,000 of QA2 and 959 of QA3: those whose story contains a person unrelated to the question. The model with 2 hops was run on QA2 only.</p>
            <p>Age noise places empty ages in the training stories: none, the small noise of the original training recipe (3 hops only), or extended noise of 0 to 20 empty ages, the range of the largest test.</p>
          </More>
        </section>

        <section id="evidence" className="panel">
          <h2>How to read the results</h2>
          <p>Not all results have the same standing. These labels appear beside them.</p>
          <table className="numbers-table text-table">
            <thead><tr><th scope="col">Label</th><th scope="col">When it was decided</th><th scope="col">What it can support</th></tr></thead>
            <tbody>
              <tr><th scope="row">Planned</th><td>Hypothesis and rule fixed before the first formal test</td><td>A verdict: supported, not supported or inconclusive</td></tr>
              <tr><th scope="row">Exploratory</th><td>Other comparisons in the same test</td><td>An observation about these models</td></tr>
              <tr><th scope="row">Post-hoc</th><td>Analysis chosen after seeing the results</td><td>A possible explanation, to be tested</td></tr>
              <tr><th scope="row">Follow-up</th><td>After the first results, with rules fixed before running</td><td>An answer to a new question under a fixed rule</td></tr>
              <tr><th scope="row">Live inference</th><td>Computed when you open the page, with a published model</td><td>An illustration with one question</td></tr>
            </tbody>
          </table>
          <p>“Supported” does not establish an effect of at least the predicted size. The 95% intervals show the uncertainty about a mean effect, not the range of a single new training run. <Link to="/results?view=certainty">See each rule applied</Link></p>
          <More label="More about the verdicts">All results use the same test questions, so no later result is an independent replication of an earlier one. The rule for “supported” compares the mean with the predicted size, and the intervals with zero.</More>
        </section>

        <section id="limits" className="panel">
          <h2>Limits</h2>
          <dl className="limits">
            <div><dt>Few seeds, one data split</dt><dd>Each kind of model has five training seeds, and the size of the primary effect depends strongly on them. The intervals probably understate the total uncertainty.</dd></div>
            <div><dt>Synthetic stories</dt><dd>In bAbI, the decisive fact stands in a narrow range of positions. This may itself create much of the effect. The results do not represent very long stories.</dd></div>
            <div><dt>One type of distractor</dt><dd>The small content contrasts hold for movements of unrelated people. Sentences about the same person or object may do much more harm.</dd></div>
            <div><dt>Contrasts, not causes</dt><dd>The two changes were measured in one order only, and they may interact.</dd></div>
          </dl>
          <More label="Four more limits">
          <dl className="limits">
            <div><dt>Attention is not reasoning</dt><dd>Neither high accuracy, nor a reaction to the question, nor attention weights show that a model follows the intended steps.</dd></div>
            <div><dt>An incomplete explanation</dt><dd>The analysis of which ages do harm was chosen after the results. It leaves several findings open, above all on QA3. <Link to="/ages?view=meaning">What it explains</Link></dd></div>
            <div><dt>Not the original recipe</dt><dd>The reference condition leaves out the original age noise, and the implementation differs from the published one in other ways. Only one embedding size was used.</dd></div>
            <div><dt>No public registration</dt><dd>The hypotheses are recorded in the history of our own repository.</dd></div>
          </dl>
          </More>
        </section>

        <section id="explorer" className="panel">
          <h2>This application</h2>
          <p>The Explorer and the gap experiment run the published models live on the published test questions. All other values come from the published tables, and nothing is simulated or trained again.</p>
          <More label="How the application was checked">
            <p>The application computes no new statistics, except means, differences and ranges over the five published seeds. Before release, all {validation.models} models answered every test question in every condition with its program: {number(validation.predictions)} answers, {validation.different_predictions} different from the published ones. The largest difference in a probability was {validation.largest_probability_difference.toFixed(6)}.</p>
            <p>The gap experiments were checked in the same way: {number(validation.gap_answers)} answers gave the {validation.gap_accuracies + validation.anchor_age_accuracies} published accuracies exactly. This check ran on the author’s computer. It is not an independent verification.</p>
          </More>
        </section>

        <section id="resources" className="panel">
          <h2>Publication and citation</h2>
          <p className="disclosure"><b>Preprint, not peer reviewed.</b> No other person has repeated the work yet.</p>
          <ul className="resources">
            <li><a href={ARTICLE}>Article and supplement</a><span>DOI 10.5281/zenodo.25701679</span></li>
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
