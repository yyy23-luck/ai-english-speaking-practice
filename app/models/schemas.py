"""
Pydantic schemas for API request/response validation.
"""
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


# ── Scene ──────────────────────────────────────────────────

class SceneOut(BaseModel):
    id: int
    name: str
    category: str
    difficulty: str
    description: str
    icon: str
    ai_role: str
    user_role: str
    key_vocabulary: list[str] = []
    key_phrases: list[str] = []

    model_config = {"from_attributes": True}


# ── Session ────────────────────────────────────────────────

class SessionCreate(BaseModel):
    scene_id: int


class SessionOut(BaseModel):
    id: int
    scene_id: int
    started_at: datetime
    ended_at: Optional[datetime] = None
    duration_seconds: int = 0
    turns_count: int = 0
    overall_score: Optional[float] = None
    pronunciation_score: Optional[float] = None
    grammar_score: Optional[float] = None
    fluency_score: Optional[float] = None
    vocabulary_score: Optional[float] = None

    model_config = {"from_attributes": True}


class SessionEndRequest(BaseModel):
    session_id: int


# ── Turn ───────────────────────────────────────────────────

class GrammarError(BaseModel):
    position: int = 0
    offset: int = 0
    length: int = 0
    original: str = ""
    suggestion: str = ""
    explanation: str = ""
    severity: str = "low"  # low / medium / high


class TurnOut(BaseModel):
    id: int
    session_id: int
    turn_index: int
    role: str
    text: str
    pronunciation_score: Optional[float] = None
    grammar_errors: list[GrammarError] = []

    model_config = {"from_attributes": True}


# ── WebSocket Messages ─────────────────────────────────────

class WSMessage(BaseModel):
    """Base WebSocket message."""
    type: str
    payload: dict = {}


# ── Report ─────────────────────────────────────────────────

class SessionReport(BaseModel):
    session_id: int
    scene_name: str
    duration_seconds: int
    turns_count: int
    overall_score: float
    pronunciation_score: float
    grammar_score: float
    fluency_score: float
    vocabulary_score: float
    strengths: list[str] = []
    weaknesses: list[str] = []
    suggestions: list[str] = []
    grammar_error_summary: dict = {}  # error type -> count
    pronunciation_highlights: list[dict] = []


class ProgressTrend(BaseModel):
    dates: list[str] = []
    pronunciation: list[float] = []
    grammar: list[float] = []
    fluency: list[float] = []
    practice_minutes: list[int] = []
