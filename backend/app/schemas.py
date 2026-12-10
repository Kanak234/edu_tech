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

from pydantic import BaseModel, Field

# ---------------------------------------------------------------------------
# Request bodies (what the frontend sends)
# ---------------------------------------------------------------------------

Language = Literal["english", "hinglish", "hindi"]


# ---------------------------------------------------------------------------
# Lecture Lens — what Gemini returns for a YouTube lecture
# ---------------------------------------------------------------------------


class NoteSectionAI(BaseModel):
    timestamp_sec: int = Field(description="Always 0 (lessons have no video)")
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
    timestamp_sec: int = Field(description="Always 0 (lessons have no video)")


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


class VisualCueAI(BaseModel):
    """VISUAL MEMORY cue (see visual.py): one per key idea."""
    icon: str = Field(description="1-2 emojis that SHOW the idea (e.g. 🧲 for magnets)")
    picture: str = Field(description="A vivid, funny, concrete scene the student can imagine, using everyday Indian objects (max 25 words)")
    remember: str = Field(description="The exact fact this picture stands for (max 15 words)")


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
    visual_memory: list[VisualCueAI] = Field(description="4-6 picture cues, one per key idea (visual memory / memory palace)")
    memory_hook: str = Field(description="One short mnemonic, rhyme or acronym for the whole chapter")


class TopicRequest(BaseModel):
    topic_id: str = Field(max_length=120)
    language: Language = "english"
    refresh: bool = False
    offline: bool = False  # True = skip AI, return the instant offline pack (used after a timeout)


class DoubtRequest(BaseModel):
    lesson_id: str = Field(max_length=200)
    question: str = Field(min_length=3, max_length=400)
    language: Language = "english"
    # "guided" = Seekho mode (idea from Gemini Guided Learning / Khanmigo): the AI gives the first
    # step + a hint question instead of the full answer, so the student thinks before reading it.
    mode: Literal["answer", "guided"] = "answer"


class DoubtAI(BaseModel):
    answer: str = Field(description="Clear answer in 3-6 sentences, using the lecture's own explanation")
    timestamp_sec: int = Field(description="Always -1 (lessons have no video)")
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


class RegionRequest(BaseModel):
    """Time Map: a tapped region (name from the map data) and the era being shown."""
    name: str = Field(max_length=120)
    ruler: str = Field(default="", max_length=120)
    era: str = Field(max_length=20)
    era_note: str = Field(default="", max_length=400)


class ActivityRequest(BaseModel):
    """One student activity (no AI). sid = random id made in the browser — not a phone/email."""
    sid: str = Field(pattern=r"^[a-z0-9]{8,40}$")
    event: Literal["open", "quiz", "hello"]
    name: str = Field(default="", max_length=40)
    cls: int | None = Field(default=None, ge=1, le=12)
    topic_id: str = Field(default="", max_length=120)
    title: str = Field(default="", max_length=140)
    score: int = Field(default=0, ge=0, le=50)
    total: int = Field(default=0, ge=0, le=50)


class RecheckRequest(BaseModel):
    """
    NIDAN "Gap Fix" result: after the diagnosis, the child solves the 5 targeted practice
    questions on screen. This is the AFTER score that is saved next to the worksheet's BEFORE score.
    WHY: it closes the loop Diagnose -> Fix -> Verify, so the teacher sees whether the gap is closing.
    Limits are small on purpose (NIDAN makes 5 practice questions; 20 leaves room, blocks junk).
    FLOW: GapFix.jsx -> api.recheck() -> POST /api/nidan/reports/{id}/recheck -> nidan.save_recheck().
    """
    correct: int = Field(ge=0, le=20)
    total: int = Field(ge=1, le=20)
    first_try: int = Field(default=0, ge=0, le=20)  # solved without the hint = surer learning


class LoginRequest(BaseModel):
    """Login screen -> server. id_token = Firebase ID token (verified on the server, see users.py).
    sid = this browser's random study id (optional, links login to study activity)."""
    id_token: str = Field(min_length=20, max_length=4096)
    role: Literal["student", "teacher"] = "student"   # chosen on the login screen (RBAC, see accounts.py)
    sid: str = Field(default="", pattern=r"^([a-z0-9]{8,40})?$")


class RosterStudentRequest(BaseModel):
    """Teacher adds a student to the class list (+ parent contact for messages / calls)."""
    name: str = Field(min_length=1, max_length=60)
    cls: int = Field(ge=1, le=12)
    roll: str = Field(default="", max_length=20)
    parent_name: str = Field(default="", max_length=60)
    # Indian mobile: 10 digits starting 6-9, optional +91 / 0 in front (cleaned on the server)
    parent_phone: str = Field(default="", max_length=16, pattern=r"^(\+?91|0)?[6-9][0-9]{9}$|^$")
    contact: Literal["sms", "call", "whatsapp"] = "sms"   # how the parent prefers to be reached
    village: str = Field(default="", max_length=60)


class TeacherSignupRequest(BaseModel):
    """New teacher account in VIDYA's own teacher database (accounts.py). Password is hashed, never stored."""
    name: str = Field(min_length=1, max_length=60)
    email: str = Field(min_length=5, max_length=120, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=6, max_length=100)
    school: str = Field(default="", max_length=80)


class TeacherLoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=120)
    password: str = Field(min_length=1, max_length=100)


class StudentSignupRequest(BaseModel):
    """Student registration in VIDYA's own student database (accounts.py)."""
    name: str = Field(min_length=1, max_length=60)
    username: str = Field(min_length=3, max_length=40)
    password: str = Field(min_length=6, max_length=100)
    cls: int = Field(ge=1, le=12)
    roll: str = Field(default="", max_length=20)
    school: str = Field(default="", max_length=80)


class StudentLoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=40)
    password: str = Field(min_length=1, max_length=100)


class AdminLoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=40)
    password: str = Field(min_length=1, max_length=100)


class PasswordChangeRequest(BaseModel):
    """Change your OWN password (token from login). Admins must do this on first login."""
    old_password: str = Field(min_length=1, max_length=100)
    new_password: str = Field(min_length=8, max_length=100)


class AdminStatusRequest(BaseModel):
    status: Literal["active", "disabled"]


class AdminResetRequest(BaseModel):
    new_password: str = Field(min_length=6, max_length=100)


class ForgotPasswordRequest(BaseModel):
    """Forgot password: role + username/email (+ optional note like "Class 8 B, roll 12")."""
    role: Literal["student", "teacher", "admin"]
    ident: str = Field(min_length=1, max_length=120)
    note: str = Field(default="", max_length=120)
