"""
SQLAlchemy database models for the speaking practice tool.
"""
import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Text, DateTime, ForeignKey, JSON, create_engine
)
from sqlalchemy.orm import DeclarativeBase, relationship, Mapped, mapped_column
from app.config import settings


class Base(DeclarativeBase):
    pass


class Scene(Base):
    """Predefined conversation scenario."""
    __tablename__ = "scenes"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    category: Mapped[str] = mapped_column(String(64), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(32), default="intermediate")
    description: Mapped[str] = mapped_column(Text, default="")
    icon: Mapped[str] = mapped_column(String(32), default="🗣️")
    system_prompt: Mapped[str] = mapped_column(Text, nullable=False)
    ai_role: Mapped[str] = mapped_column(String(64), default="assistant")
    user_role: Mapped[str] = mapped_column(String(64), default="user")
    key_vocabulary: Mapped[str | None] = mapped_column(JSON, default=list)
    key_phrases: Mapped[str | None] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime, default=datetime.datetime.utcnow
    )

    sessions: Mapped[list["Session"]] = relationship(back_populates="scene")


class Session(Base):
    """A single practice session."""
    __tablename__ = "sessions"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    scene_id: Mapped[int] = mapped_column(ForeignKey("scenes.id"), nullable=False)
    started_at: Mapped[datetime.datetime] = mapped_column(
        DateTime, default=datetime.datetime.utcnow
    )
    ended_at: Mapped[datetime.datetime | None] = mapped_column(DateTime, nullable=True)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=0)
    turns_count: Mapped[int] = mapped_column(Integer, default=0)
    overall_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    pronunciation_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    grammar_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    fluency_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    vocabulary_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    summary_json: Mapped[str | None] = mapped_column(JSON, nullable=True)

    scene: Mapped["Scene"] = relationship(back_populates="sessions")
    turns: Mapped[list["Turn"]] = relationship(
        back_populates="session", order_by="Turn.turn_index"
    )


class Turn(Base):
    """A single conversation turn within a session."""
    __tablename__ = "turns"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("sessions.id"), nullable=False)
    turn_index: Mapped[int] = mapped_column(Integer, nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False)  # 'user' or 'assistant'
    text: Mapped[str] = mapped_column(Text, nullable=False)
    pronunciation_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    grammar_errors_json: Mapped[str | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime.datetime] = mapped_column(
        DateTime, default=datetime.datetime.utcnow
    )

    session: Mapped["Session"] = relationship(back_populates="turns")
    pronunciation_details: Mapped[list["PronunciationDetail"]] = relationship(
        back_populates="turn"
    )


class PronunciationDetail(Base):
    """Per-phoneme pronunciation analysis for a turn."""
    __tablename__ = "pronunciation_details"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    turn_id: Mapped[int] = mapped_column(ForeignKey("turns.id"), nullable=False)
    phoneme: Mapped[str] = mapped_column(String(16), nullable=False)
    expected: Mapped[str] = mapped_column(String(32), default="")
    actual: Mapped[str] = mapped_column(String(32), default="")
    score: Mapped[float] = mapped_column(Float, default=0.0)

    turn: Mapped["Turn"] = relationship(back_populates="pronunciation_details")


class ProgressSnapshot(Base):
    """Daily/weekly aggregated progress metrics."""
    __tablename__ = "progress_snapshots"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    date: Mapped[datetime.date] = mapped_column(nullable=False)
    avg_pronunciation: Mapped[float] = mapped_column(Float, default=0.0)
    avg_grammar: Mapped[float] = mapped_column(Float, default=0.0)
    avg_fluency: Mapped[float] = mapped_column(Float, default=0.0)
    total_practice_minutes: Mapped[int] = mapped_column(Integer, default=0)
    sessions_count: Mapped[int] = mapped_column(Integer, default=0)


def init_db():
    """Create all tables in the database."""
    engine = create_engine(settings.sync_database_url, echo=settings.DEBUG)
    Base.metadata.create_all(engine)
    return engine
