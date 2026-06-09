"""
Session management — tracks conversation state, history, and coordinates turn storage.
"""
import logging
from datetime import datetime
from typing import Optional
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from app.models.database import Session, Turn, Scene
from app.config import settings

logger = logging.getLogger(__name__)

# In-memory session state (survives between WS messages)
_session_state: dict[int, dict] = {}


class SessionService:
    """Manage conversation sessions."""

    def __init__(self):
        self._engine = create_async_engine(settings.database_url, echo=False)
        self._session_factory = async_sessionmaker(self._engine, expire_on_commit=False)

    async def _get_db(self) -> AsyncSession:
        async with self._session_factory() as session:
            return session

    def get_scene_id(self, session_id: int) -> int:
        """Get scene_id from in-memory state."""
        state = _session_state.get(session_id, {})
        return state.get("scene_id", 0)

    def get_history(self, session_id: int) -> list[dict]:
        """Get conversation history from in-memory state."""
        state = _session_state.get(session_id, {})
        return state.get("history", [])

    async def init_session(self, session_id: int, scene_id: int) -> None:
        """Initialize in-memory state for a new session."""
        # Load scene for the system prompt
        async with self._session_factory() as db:
            result = await db.execute(select(Scene).where(Scene.id == scene_id))
            scene = result.scalar_one_or_none()

        system_prompt = scene.system_prompt if scene else "You are a helpful English conversation partner."

        _session_state[session_id] = {
            "scene_id": scene_id,
            "system_prompt": system_prompt,
            "history": [],
            "turn_count": 0,
            "started_at": datetime.utcnow(),
        }
        logger.info(f"Session {session_id} initialized with scene {scene_id}")

    async def save_turn(
        self,
        session_id: int,
        role: str,
        text: str,
        pronunciation_score: Optional[float] = None,
        grammar_errors: list[dict] | None = None,
    ) -> None:
        """Save a conversation turn to the database and in-memory history."""
        state = _session_state.get(session_id)
        if not state:
            logger.warning(f"Session {session_id} not found in memory, initializing")
            state = {"history": [], "turn_count": 0, "scene_id": 0, "system_prompt": ""}
            _session_state[session_id] = state

        turn_index = state["turn_count"]
        state["turn_count"] += 1

        # Update in-memory history for LLM context
        if role == "user":
            state["history"].append({"role": "user", "content": text})
        else:
            state["history"].append({"role": "assistant", "content": text})

        # Keep only last 20 turns for context window
        if len(state["history"]) > 40:
            state["history"] = state["history"][-40:]

        # Persist to database
        try:
            async with self._session_factory() as db:
                turn = Turn(
                    session_id=session_id,
                    turn_index=turn_index,
                    role=role,
                    text=text,
                    pronunciation_score=pronunciation_score,
                    grammar_errors_json=grammar_errors or [],
                )
                db.add(turn)

                # Update session stats
                if role == "user":
                    await db.execute(
                        update(Session)
                        .where(Session.id == session_id)
                        .values(turns_count=Session.turns_count + 1)
                    )

                await db.commit()
        except Exception as e:
            logger.exception(f"Failed to save turn for session {session_id}")

    async def end_session(self, session_id: int) -> dict:
        """End a session and compute final stats."""
        state = _session_state.pop(session_id, {})

        async with self._session_factory() as db:
            result = await db.execute(select(Session).where(Session.id == session_id))
            session = result.scalar_one_or_none()

            if not session:
                return {"error": "Session not found"}

            started_at = state.get("started_at", session.started_at)
            now = datetime.utcnow()
            duration = int((now - started_at).total_seconds()) if started_at else 0

            # Compute scores from turns
            turns_result = await db.execute(
                select(Turn).where(
                    Turn.session_id == session_id, Turn.role == "user"
                )
            )
            user_turns = turns_result.scalars().all()

            pron_scores = [t.pronunciation_score for t in user_turns if t.pronunciation_score]
            avg_pron = sum(pron_scores) / len(pron_scores) if pron_scores else 0

            # Count grammar errors
            total_errors = 0
            error_types = {}
            for t in user_turns:
                errors = t.grammar_errors_json or []
                total_errors += len(errors)
                for e in errors:
                    err_type = e.get("explanation", "other")[:30]
                    error_types[err_type] = error_types.get(err_type, 0) + 1

            grammar_score = max(0, 100 - (total_errors * 5)) if user_turns else 0

            session.ended_at = now
            session.duration_seconds = duration
            session.turns_count = state.get("turn_count", 0)
            session.pronunciation_score = round(avg_pron, 1) if avg_pron else None
            session.grammar_score = round(grammar_score, 1)
            session.overall_score = round((avg_pron + grammar_score) / 2, 1) if avg_pron else round(grammar_score, 1)

            await db.commit()

            from app.services.analytics_service import AnalyticsService
            analytics = AnalyticsService(db)
            report = await analytics.generate_session_report(session)
            await analytics.update_progress_snapshot()

            return report.model_dump() if hasattr(report, 'model_dump') else report
