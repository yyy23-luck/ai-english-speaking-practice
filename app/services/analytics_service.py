"""
Analytics service — generate session reports and track progress over time.
"""
import logging
from datetime import date, datetime
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.database import Session, Turn, ProgressSnapshot, Scene, PronunciationDetail
from app.models.schemas import SessionReport

logger = logging.getLogger(__name__)


class AnalyticsService:
    """Generate reports and track progress."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def generate_session_report(self, session: Session) -> SessionReport:
        """Generate a comprehensive post-session report."""
        # Load scene name
        scene_result = await self.db.execute(
            select(Scene).where(Scene.id == session.scene_id)
        )
        scene = scene_result.scalar_one_or_none()

        # Load all user turns
        turns_result = await self.db.execute(
            select(Turn).where(
                Turn.session_id == session.id,
                Turn.role == "user",
            ).order_by(Turn.turn_index)
        )
        user_turns = turns_result.scalars().all()

        # ── Compute scores ─────────────────────────────────
        pron_scores = [t.pronunciation_score for t in user_turns if t.pronunciation_score]
        avg_pron = sum(pron_scores) / len(pron_scores) if pron_scores else 70.0

        # Grammar analysis
        total_errors = 0
        error_type_counts: dict[str, int] = {}
        all_errors = []
        for t in user_turns:
            errors = t.grammar_errors_json or []
            total_errors += len(errors)
            for e in errors:
                cat = e.get("explanation", "Other")[:50]
                error_type_counts[cat] = error_type_counts.get(cat, 0) + 1
                all_errors.append(e)

        grammar_score = max(0, min(100, 100 - (total_errors * 3)))
        if not user_turns:
            grammar_score = 75.0

        # Fluency: based on response count and session duration
        duration_min = max(1, (session.duration_seconds or 60)) / 60
        turns_per_min = len(user_turns) / duration_min if duration_min > 0 else 0
        fluency_score = min(100, turns_per_min * 20 + 50)  # ~2.5 turns/min = 100

        # Vocabulary diversity
        all_words = " ".join(t.text for t in user_turns).lower().split()
        unique_words = len(set(all_words))
        total_words = len(all_words) or 1
        vocab_diversity = unique_words / total_words
        vocab_score = min(100, vocab_diversity * 200)  # 0.5 diversity = 100

        overall_score = (avg_pron * 0.3 + grammar_score * 0.3 + fluency_score * 0.2 + vocab_score * 0.2)

        # ── Strengths & weaknesses ──────────────────────────
        strengths = []
        weaknesses = []

        if avg_pron >= 75:
            strengths.append("Pronunciation is clear and understandable")
        else:
            weaknesses.append("Pronunciation needs more practice — focus on individual sounds")

        if grammar_score >= 75:
            strengths.append("Grammar usage is generally correct")
        else:
            weaknesses.append(f"Grammar errors detected ({total_errors} issues) — review error patterns")

        if fluency_score >= 75:
            strengths.append("Good conversation flow and response speed")
        else:
            weaknesses.append("Try to respond more quickly and with fewer pauses")

        if vocab_score >= 75:
            strengths.append("Good vocabulary range and word variety")
        else:
            weaknesses.append("Expand vocabulary — try using more diverse expressions")

        # ── Suggestions ────────────────────────────────────
        suggestions = []

        if avg_pron < 75:
            suggestions.append("Practice shadowing native speakers for 10 minutes daily")
            suggestions.append("Record yourself and compare with native pronunciation")

        if grammar_score < 75:
            top_error = max(error_type_counts, key=error_type_counts.get) if error_type_counts else ""
            if top_error:
                suggestions.append(f"Focus on fixing: {top_error} (most common error type)")

        if fluency_score < 75:
            suggestions.append("Practice thinking in English instead of translating")
            suggestions.append("Try the 4-3-2 technique: speak about a topic for 4 min, then 3 min, then 2 min")

        if vocab_score < 75:
            suggestions.append("Learn 5 new words/phrases per day and use them in conversation")
            suggestions.append("Read English articles in your field to build topic-specific vocabulary")

        # Always add these
        suggestions.append("Continue practicing in different scenarios to build confidence")
        suggestions.append("Review the key phrases from this scenario before your next session")

        return SessionReport(
            session_id=session.id,
            scene_name=scene.name if scene else "Unknown",
            duration_seconds=session.duration_seconds or 0,
            turns_count=len(user_turns),
            overall_score=round(overall_score, 1),
            pronunciation_score=round(avg_pron, 1),
            grammar_score=round(grammar_score, 1),
            fluency_score=round(fluency_score, 1),
            vocabulary_score=round(vocab_score, 1),
            strengths=strengths,
            weaknesses=weaknesses,
            suggestions=suggestions,
            grammar_error_summary=error_type_counts,
            pronunciation_highlights=[
                {"text": t.text[:100], "score": t.pronunciation_score or 0}
                for t in user_turns[:5]
            ],
        )

    async def update_progress_snapshot(self) -> None:
        """Create or update today's progress snapshot."""
        today = date.today()

        # Get today's sessions
        today_start = datetime.combine(today, datetime.min.time())
        result = await self.db.execute(
            select(Session).where(
                Session.started_at >= today_start,
                Session.ended_at.isnot(None),
            )
        )
        sessions = result.scalars().all()

        if not sessions:
            return

        total_minutes = sum(s.duration_seconds or 0 for s in sessions) // 60
        avg_pron = sum(s.pronunciation_score or 0 for s in sessions) / len(sessions)
        avg_grammar = sum(s.grammar_score or 0 for s in sessions) / len(sessions)
        avg_fluency = sum(s.fluency_score or 0 for s in sessions) / len(sessions)

        # Upsert
        snap_result = await self.db.execute(
            select(ProgressSnapshot).where(ProgressSnapshot.date == today)
        )
        snap = snap_result.scalar_one_or_none()

        if snap:
            snap.avg_pronunciation = round(avg_pron, 1)
            snap.avg_grammar = round(avg_grammar, 1)
            snap.avg_fluency = round(avg_fluency, 1)
            snap.total_practice_minutes = total_minutes
            snap.sessions_count = len(sessions)
        else:
            snap = ProgressSnapshot(
                date=today,
                avg_pronunciation=round(avg_pron, 1),
                avg_grammar=round(avg_grammar, 1),
                avg_fluency=round(avg_fluency, 1),
                total_practice_minutes=total_minutes,
                sessions_count=len(sessions),
            )
            self.db.add(snap)

        await self.db.commit()
        logger.info(f"Updated progress snapshot for {today}")
