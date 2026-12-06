"""
schemas.py — the exact SHAPE of data that Gemini must return and the API sends out.

WHY: We pass these Pydantic classes to Gemini as `response_schema`, so Gemini is
forced to answer in valid JSON with these fields (no free text to parse). The same
classes document the API for the frontend team.

RULE FOR GEMINI MODELS (the *AI classes): no default values, no free-form dicts,
no recursion — Gemini's schema support is limited, so we keep them flat.

FLOW: gemini.py sends LectureAI / NidanAI as schema -> lecture.py / nidan.py turn
the result into plain dicts -> main.py returns them as JSON.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, HttpUrl

# ---------------------------------------------------------------------------
# Request bodies (what the frontend sends)
# ---------------------------------------------------------------------------

Language = Literal["english", "hinglish", "hindi"]


class LectureRequest(BaseModel):
    url: HttpUrl  # validated as a real URL; youtube.py checks it is YouTube
    language: Language = "english"
    refresh: bool = False  # True = ignore cache and ask Gemini again
    demo: bool = False  # True = return sample data (no AI call)


# ---------------------------------------------------------------------------
# Lecture Lens — what Gemini returns for a YouTube lecture
# ---------------------------------------------------------------------------


class NoteSectionAI(BaseModel):
    timestamp_sec: int = Field(description="Second in the video where this section starts")
    heading: str
    points: list[str]


class ConceptAI(BaseModel):
    term: str
    explanation: str


class QuizQuestionAI(BaseModel):
    question: str
    options: list[str] = Field(description="Exactly 4 options")
    answer_index: int = Field(description="0-based index of the correct option")
    explanation: str
    concept: str = Field(description="Which key concept this question tests")
    timestamp_sec: int = Field(description="Second in the video where this is taught")


class MindmapBranchAI(BaseModel):
    label: str
    children: list[str]


class SimParamAI(BaseModel):
    name: str
    value: float


class SimulationAI(BaseModel):
    template_id: str = Field(description='One template id from the catalog, or "none"')
    title: str
    explanation: str = Field(description="How this simulation shows the lecture's concept")
    try_this: list[str] = Field(description="2-4 small experiments the student can try with the sliders")
    params: list[SimParamAI]


class LectureAI(BaseModel):
    title: str
    subject: str
    summary: str
    notes: list[NoteSectionAI]
    key_concepts: list[ConceptAI]
    quiz: list[QuizQuestionAI]
    mindmap_root: str
    mindmap: list[MindmapBranchAI]
    simulation: SimulationAI


class TopicRequest(BaseModel):
    topic_id: str = Field(max_length=120)
    language: Language = "english"
    refresh: bool = False


class DoubtRequest(BaseModel):
    lesson_id: str = Field(max_length=200)
    question: str = Field(min_length=3, max_length=400)
    language: Language = "english"


class DoubtAI(BaseModel):
    answer: str = Field(description="Clear answer in 3-6 sentences, using the lecture's own explanation")
    timestamp_sec: int = Field(description="Second in the video where this is best explained, or -1 if not in the video")
    follow_up: str = Field(description="One short follow-up question to check understanding")


# ---------------------------------------------------------------------------
# NIDAN — what Gemini returns for a photo of a child's worksheet
# ---------------------------------------------------------------------------


class NidanItemAI(BaseModel):
    question: str = Field(description="The problem or word as printed/asked")
    child_answer: str = Field(description="What the child actually wrote/read")
    correct_answer: str
    is_correct: bool
    error_type: str = Field(description="snake_case error category, or 'none' if correct")
    explanation: str = Field(description="Why the child likely made this mistake")


class NidanPatternAI(BaseModel):
    error_type: str
    count: int
    description: str


class PracticeAI(BaseModel):
    question: str
    answer: str
    hint: str


class NidanAI(BaseModel):
    detected_subject: str = Field(description="subtraction, addition, reading_hindi, reading_english, or other")
    transcription: str = Field(description="Plain-text transcription of the worksheet")
    items: list[NidanItemAI]
    error_patterns: list[NidanPatternAI]
    learning_level: str = Field(description="Short level label, e.g. 'Can subtract without borrowing'")
    root_cause: str
    practice: list[PracticeAI]
    teacher_tip: str
    parent_message_hindi: str = Field(description="2-3 simple Hindi sentences for the parent, in Roman script")
