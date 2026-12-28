"""Input and output of the API. Every input is a fixed choice or a question number, never free text."""
from enum import IntEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Task = Literal["QA1", "QA2", "QA3"]
Model = Literal["BoW", "1-hop", "2-hop", "3-hop"]
Training = Literal["standard", "original_rn", "random_age"]
Condition = Literal["clean", "age_shift", "distractors"]
Outcome = Literal["correct", "lost_with_ages", "lost_with_content", "wrong_on_clean"]


class Level(IntEnum):
    """Number of distractors."""
    none = 0
    five = 5
    ten = 10
    twenty = 20


class AddedLevel(IntEnum):
    """Number of distractors, at least one."""
    five = 5
    ten = 10
    twenty = 20


class Health(BaseModel):
    status: Literal["ok"]
    models: int
    questions: dict[Task, int]
    package_doi: str
    article_doi: str
    commit: str


class Configuration(BaseModel):
    """One experiment that exists, with its five seeds."""
    task: Task
    model: Model
    training: Training
    seeds: list[int]
    conditions: list[Condition]
    attention: bool
    learned: dict[int, bool] = Field(description="For each seed: at least 60% correct on the clean training questions (rule of the protocol)")


class Example(BaseModel):
    task: Task
    model: Model
    training: Training
    seed: int
    level: Level
    index: int
    rule: str


class Models(BaseModel):
    configurations: list[Configuration]
    levels: list[int]
    labels: dict[str, str]
    example: Example


class QuestionItem(BaseModel):
    index: int
    question: str
    answer: str
    sentences: int = Field(description="Sentences of the clean story that the models see")
    outcome: Outcome


class Questions(BaseModel):
    total: int = Field(description="Questions with the chosen outcome")
    counts: dict[Outcome, int] = Field(description="Questions with each outcome, for this model and number of distractors")
    indices: list[int] = Field(description="Numbers of all these questions")
    items: list[QuestionItem]


class Sentence(BaseModel):
    id: str = Field(description="Line number in bAbI, or d1, d2, ... for a distractor")
    text: str
    age: int
    supporting: bool
    anchor: bool = Field(description="The supporting fact about the object. In QA1, the only supporting fact")
    distractor: bool


class QuestionDetail(BaseModel):
    task: Task
    index: int
    level: Level
    source_story: str
    question_id: str
    question: str
    answer: str
    sentences_removed: int = Field(description="Older sentences of the story that no model sees (memory limit)")
    stories: dict[Condition, list[Sentence]]


class TraceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    task: Task
    model: Model
    training: Training
    seed: int
    index: int = Field(ge=0)
    condition: Condition
    level: Level = Field(description="0 for the clean story; 5, 10 or 20 for the two other conditions")


class GapRequest(BaseModel):
    """The 3-hop model: the only one with published results for gaps."""
    model_config = ConfigDict(extra="forbid")
    task: Task
    training: Literal["standard", "random_age"]
    seed: int
    index: int = Field(ge=0)


class Word(BaseModel):
    word: str
    probability: float


class SavedAnswer(BaseModel):
    prediction: str
    probability_of_correct: float


class Trace(BaseModel):
    prediction: str
    correct: bool
    answer: str
    probability_of_correct: float
    top_words: list[Word]
    sentences: list[Sentence]
    attention: list[list[float]] | None = Field(description="One list for each hop, one weight for each sentence. None for bag of words")
    published: SavedAnswer
    matches_published: bool = Field(description="Same prediction, and probability within 0.0001")


class GapAnswer(BaseModel):
    where: Literal["none", "before", "after"] = Field(description="Place of the gap: just before or just after the anchor, in story order")
    amount: int = Field(description="Empty ages in the gap")
    prediction: str
    correct: bool
    probability_of_correct: float
    top_words: list[Word]
    sentences: list[Sentence]
    attention: list[list[float]]


class Gaps(BaseModel):
    question: str
    answer: str
    sentences_removed: int
    answers: list[GapAnswer] = Field(description="Normal ages, then every published gap size before and after the anchor")
    matches_published: bool = Field(description="Normal ages: same prediction, and probability within 0.0001. "
                                                "Single answers with a gap are not in the published package")
