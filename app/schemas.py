from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app import config

Language = Literal["en", "hi", "hinglish", "mr", "ta", "bn"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Cited(Strict):
    text: str
    lines: list[int]


class Result(Strict):
    name: str
    simple_name: str
    value: str
    unit: str | None
    reference: str | None
    lab_flag: str | None
    what_it_measures: str
    lines: list[int]


class Word(Strict):
    term: str
    meaning: str


class ReportAnalysis(Strict):
    is_medical_report: bool
    title: str
    key_points: list[Cited]
    results: list[Result]
    findings: list[Cited]
    words: list[Word]
    doctor_questions: list[Cited]
    suggested_questions: list[str]


class Answer(Strict):
    status: Literal["answered", "partly_answered", "not_in_report", "word_meaning", "needs_doctor"]
    text: str
    lines: list[int]


class AnalyzeRequest(Strict):
    text: str = Field(max_length=config.MAX_INPUT_CHARS)
    language: Language


class CompareRequest(Strict):
    before: str = Field(max_length=config.MAX_INPUT_CHARS)
    now: str = Field(max_length=config.MAX_INPUT_CHARS)


class Turn(Strict):
    question: str = Field(max_length=500)
    answer: str = Field(max_length=1500)


class AskRequest(Strict):
    text: str = Field(max_length=config.MAX_INPUT_CHARS)
    question: str = Field(min_length=1, max_length=500)
    language: Language
    history: list[Turn] = Field(default_factory=list, max_length=2)
    partial: bool = False
