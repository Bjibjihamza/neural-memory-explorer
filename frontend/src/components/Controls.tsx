import { useState } from "react";
import type { Model, Models, Selection, Task, Training } from "../api/client";
import { MODELS, noiseHint, TASKS, TRAININGS } from "../labels";
import { closest, findConfiguration } from "../state";
import { Choice } from "./Choice";

const ORDER: Model[] = ["1-hop", "2-hop", "3-hop", "BoW"]; // the baseline last

export function Controls({ models, value, onChange }: { models: Models; value: Selection; onChange: (s: Selection) => void }) {
  const [note, setNote] = useState("");
  const has = (part: Partial<Selection>) => !!findConfiguration(models, { ...value, ...part });
  const hasModel = (model: Model) => models.configurations.some((c) => c.task === value.task && c.model === model);

  function choose(part: Partial<Selection>) {
    const asked = { ...value, ...part };
    const next = closest(models, asked);
    const changed = [
      next.model !== asked.model && `The model with ${MODELS[asked.model]} was not run on ${asked.task}, so the choice is now ${MODELS[next.model]}.`,
      next.training !== asked.training && `This model was not trained with ${TRAININGS[asked.training].toLowerCase()} age noise, so the training is now without age noise.`,
    ];
    setNote(changed.filter(Boolean).join(" "));
    onChange(next);
  }

  const some = (Object.keys(MODELS) as Model[]).some((m) => !hasModel(m)) || (Object.keys(TRAININGS) as Training[]).some((t) => !has({ training: t }));

  return (
    <form className="controls" aria-label="Experiment" onSubmit={(e) => e.preventDefault()}>
      <Choice<Task> legend="Task" hint={TASKS[value.task].hint} name="task" value={value.task} onChange={(task) => choose({ task })}
        options={(Object.keys(TASKS) as Task[]).map((t) => ({ value: t, label: t }))} />
      <Choice<Model> legend="Model" name="model" value={value.model} onChange={(model) => choose({ model })}
        options={ORDER.map((m) => ({ value: m, label: MODELS[m], missing: hasModel(m) ? undefined : `${MODELS[m]}: run only on QA2` }))} />
      <Choice<Training> legend="Age noise" hint={noiseHint(value.model, value.training, value.task)} name="training" value={value.training} onChange={(training) => choose({ training })}
        options={(Object.keys(TRAININGS) as Training[]).map((t) => ({
          value: t, label: TRAININGS[t],
          missing: has({ training: t }) ? undefined : value.model === "BoW" ? "Bag of words has no ages" : "Original age noise: run only with 3 hops",
        }))} />
      <Choice<number> legend="Distractors" name="level" value={value.level} onChange={(level) => choose({ level })}
        options={[5, 10, 20].map((n) => ({ value: n, label: String(n) }))} />
      <Choice<number> legend="Training seed" name="seed" value={value.seed} onChange={(seed) => choose({ seed })}
        options={[42, 43, 44, 45, 46].map((n) => ({ value: n, label: String(n) }))} />
      <p className="note" role="status">{note || (some && "Crossed-out options were not tested.")}</p>
    </form>
  );
}
