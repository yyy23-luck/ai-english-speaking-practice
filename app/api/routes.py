"""
REST API endpoints for scenes, sessions, and reports.
"""
from datetime import datetime, date
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import APIRouter, Depends, HTTPException

from app.config import settings
from app.models.database import (
    Scene, Session, Turn, ProgressSnapshot, init_db, Base
)
from app.models.schemas import (
    SceneOut, SessionOut, SessionCreate, SessionReport, ProgressTrend,
)
from app.services.scene_service import SceneService

router = APIRouter()


# ── Dependency: get DB session ─────────────────────────────

async def get_db() -> AsyncSession:
    """Create a new async DB session per request."""
    from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
    from app.config import settings

    engine = create_async_engine(settings.database_url, echo=settings.DEBUG)
    async_session = async_sessionmaker(engine, expire_on_commit=False)
    async with async_session() as session:
        try:
            yield session
        finally:
            await session.close()


# ── System Status ──────────────────────────────────────────

@router.get("/api/status")
async def system_status():
    """Get system status including STT model readiness."""
    from app.engines.stt_engine import _stt_model

    stt_status = "not_loaded"
    if _stt_model is None:
        stt_status = "downloading"
    elif _stt_model is False:
        stt_status = "failed"
    else:
        stt_status = "ready"

    return {
        "stt_model": stt_status,
        "stt_model_size": settings.WHISPER_MODEL_SIZE,
        "llm_provider": settings.LLM_PROVIDER,
        "version": "1.0.0",
    }


# ── Scenes ─────────────────────────────────────────────────

@router.get("/api/scenes", response_model=list[SceneOut])
async def list_scenes(db: AsyncSession = Depends(get_db)):
    """List all available practice scenes."""
    result = await db.execute(select(Scene).order_by(Scene.category, Scene.name))
    scenes = result.scalars().all()
    # If no scenes in DB, seed defaults
    if not scenes:
        scene_service = SceneService(db)
        scenes = await scene_service.seed_default_scenes()
    return [SceneOut.model_validate(s) for s in scenes]


@router.get("/api/scenes/{scene_id}", response_model=SceneOut)
async def get_scene(scene_id: int, db: AsyncSession = Depends(get_db)):
    """Get a single scene by ID."""
    result = await db.execute(select(Scene).where(Scene.id == scene_id))
    scene = result.scalar_one_or_none()
    if not scene:
        raise HTTPException(status_code=404, detail="Scene not found")
    return SceneOut.model_validate(scene)


# ── Sessions ───────────────────────────────────────────────

@router.post("/api/sessions", response_model=SessionOut)
async def create_session(req: SessionCreate, db: AsyncSession = Depends(get_db)):
    """Start a new practice session."""
    # Verify scene exists
    result = await db.execute(select(Scene).where(Scene.id == req.scene_id))
    scene = result.scalar_one_or_none()
    if not scene:
        raise HTTPException(status_code=404, detail="Scene not found")

    session = Session(scene_id=req.scene_id, started_at=datetime.utcnow())
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return SessionOut.model_validate(session)


@router.get("/api/sessions", response_model=list[SessionOut])
async def list_sessions(db: AsyncSession = Depends(get_db)):
    """List all practice sessions (most recent first)."""
    result = await db.execute(
        select(Session).order_by(Session.started_at.desc()).limit(50)
    )
    return [SessionOut.model_validate(s) for s in result.scalars().all()]


@router.get("/api/sessions/{session_id}", response_model=SessionOut)
async def get_session(session_id: int, db: AsyncSession = Depends(get_db)):
    """Get a single session by ID."""
    result = await db.execute(select(Session).where(Session.id == session_id))
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return SessionOut.model_validate(session)


@router.get("/api/sessions/{session_id}/turns", response_model=list[dict])
async def get_session_turns(session_id: int, db: AsyncSession = Depends(get_db)):
    """Get all conversation turns for a session."""
    result = await db.execute(
        select(Turn).where(Turn.session_id == session_id).order_by(Turn.turn_index)
    )
    turns = result.scalars().all()
    return [
        {
            "id": t.id,
            "turn_index": t.turn_index,
            "role": t.role,
            "text": t.text,
            "pronunciation_score": t.pronunciation_score,
            "grammar_errors": t.grammar_errors_json or [],
        }
        for t in turns
    ]


# ── Reports ────────────────────────────────────────────────

@router.get("/api/sessions/{session_id}/report", response_model=SessionReport)
async def get_session_report(session_id: int, db: AsyncSession = Depends(get_db)):
    """Generate a post-session report."""
    from app.services.analytics_service import AnalyticsService

    result = await db.execute(select(Session).where(Session.id == session_id))
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")

    analytics = AnalyticsService(db)
    report = await analytics.generate_session_report(session)
    return report


@router.get("/api/progress", response_model=ProgressTrend)
async def get_progress_trends(db: AsyncSession = Depends(get_db)):
    """Get progress trends over time."""
    result = await db.execute(
        select(ProgressSnapshot).order_by(ProgressSnapshot.date.asc()).limit(90)
    )
    snapshots = result.scalars().all()

    return ProgressTrend(
        dates=[str(s.date) for s in snapshots],
        pronunciation=[s.avg_pronunciation for s in snapshots],
        grammar=[s.avg_grammar for s in snapshots],
        fluency=[s.avg_fluency for s in snapshots],
        practice_minutes=[s.total_practice_minutes for s in snapshots],
    )
