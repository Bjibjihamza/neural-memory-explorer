import { More } from "./More";

const TERMS = {
  "Memory network": "A small neural network that stores each sentence of a story as one memory. It answers a question by giving attention to these memories.",
  Hop: "One reading of the memories. With 3 hops the model reads three times, and each reading can build on the one before.",
  "Supporting fact": "A sentence that is needed for the answer. The one about the object of the question is called the anchor.",
  "Sentence age": "The number of positions between a sentence and the question. In a normal story, this is the number of sentences after it. In the age-only control and the gap experiments, some positions are empty, and they count too. The model learns a separate vector for each age.",
  Distractor: "An added sentence about a person who is unrelated to the question. The correct answer does not change.",
  "Age noise": "Empty positions (empty ages) placed at random in the stories during training, so that the model also meets older ages.",
  "Training seed": "The random start of one training run. Each kind of model was trained five times, with seeds 42 to 46.",
  "Bag of words": "A simple comparison model that mixes all words of the story. It has no memories, hops or ages.",
};

export const Terms = () => (
  <More label="New here? The terms in plain words">
    <dl className="terms">{Object.entries(TERMS).map(([term, text]) => <div key={term}><dt>{term}</dt><dd>{text}</dd></div>)}</dl>
  </More>
);
