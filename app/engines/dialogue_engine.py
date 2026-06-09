"""
Dialogue engine — generates natural conversation responses using LLM APIs.
"""
import logging
from app.config import settings

logger = logging.getLogger(__name__)

# Cache for scene system prompts
_scene_prompts: dict[int, str] = {}


class DialogueEngine:
    """
    LLM-powered dialogue generation for English speaking practice.

    Supports OpenAI and Anthropic as backends.
    Uses scene-specific system prompts to role-play naturally.
    """

    def __init__(self):
        self.provider = settings.LLM_PROVIDER
        self.openai_model = settings.OPENAI_MODEL
        self.anthropic_model = settings.ANTHROPIC_MODEL

    async def generate_response(
        self,
        user_text: str,
        scene_id: int = 0,
        history: list[dict] | None = None,
    ) -> str:
        """
        Generate an AI conversation response.

        Args:
            user_text: The user's latest message.
            scene_id: ID of the active scene (for system prompt).
            history: Previous conversation turns.

        Returns:
            AI response text.
        """
        system_prompt = await self._get_system_prompt(scene_id)

        messages = [{"role": "system", "content": system_prompt}]
        if history:
            messages.extend(history[-20:])  # last 10 exchanges
        messages.append({"role": "user", "content": user_text})

        try:
            if self.provider == "anthropic":
                return await self._call_anthropic(messages)
            else:
                return await self._call_openai(messages)
        except Exception as e:
            logger.error(f"LLM call failed: {e}")
            return self._fallback_response(user_text)

    async def _get_system_prompt(self, scene_id: int) -> str:
        """Load (and cache) the system prompt for a scene."""
        if scene_id in _scene_prompts:
            return _scene_prompts[scene_id]

        try:
            from sqlalchemy import select
            from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
            from app.models.database import Scene

            engine = create_async_engine(settings.database_url, echo=False)
            async_session = async_sessionmaker(engine, expire_on_commit=False)
            async with async_session() as db:
                result = await db.execute(select(Scene).where(Scene.id == scene_id))
                scene = result.scalar_one_or_none()
                if scene:
                    _scene_prompts[scene_id] = scene.system_prompt
                    return scene.system_prompt
        except Exception as e:
            logger.warning(f"Could not load scene {scene_id} from DB: {e}")

        # Default prompt
        default = (
            "You are a friendly English conversation partner helping a learner practice English. "
            "Keep your responses natural, concise (2-4 sentences), and appropriate for the context. "
            "Correct any major errors gently by modeling the correct form in your response. "
            "Encourage the learner and keep the conversation flowing naturally."
        )
        _scene_prompts[scene_id] = default
        return default

    async def _call_openai(self, messages: list[dict]) -> str:
        """Call OpenAI Chat Completion API."""
        import openai
        import httpx

        # Build client kwargs with optional proxy and base_url
        client_kwargs = {"api_key": settings.OPENAI_API_KEY, "timeout": 30.0}

        if settings.OPENAI_BASE_URL:
            client_kwargs["base_url"] = settings.OPENAI_BASE_URL

        # Configure proxy if set
        http_client = None
        proxy_url = settings.HTTPS_PROXY or settings.HTTP_PROXY
        if proxy_url:
            http_client = httpx.AsyncClient(proxy=proxy_url, timeout=30.0)
            client_kwargs["http_client"] = http_client

        client = openai.AsyncOpenAI(**client_kwargs)
        try:
            response = await client.chat.completions.create(
                model=self.openai_model,
                messages=messages,
                max_tokens=200,
                temperature=0.7,
            )
            return response.choices[0].message.content.strip()
        finally:
            if http_client:
                await http_client.aclose()

    async def _call_anthropic(self, messages: list[dict]) -> str:
        """Call Anthropic Claude API."""
        import anthropic

        client = anthropic.AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)

        # Extract system message
        system = ""
        anthropic_messages = []
        for m in messages:
            if m["role"] == "system":
                system = m["content"]
            else:
                anthropic_messages.append(m)

        response = await client.messages.create(
            model=self.anthropic_model,
            system=system,
            messages=anthropic_messages,
            max_tokens=200,
            temperature=0.7,
        )
        return response.content[0].text.strip()

    def _fallback_response(self, user_text: str) -> str:
        """Generate a scene-aware rule-based fallback when the LLM is unavailable."""
        import random

        text_lower = user_text.lower()

        # ── Greetings ────────────────────────────────────────
        if any(w in text_lower for w in ["hello", "hi", "hey", "good morning", "good afternoon"]):
            return random.choice([
                "Hello! Nice to meet you. How are you doing today?",
                "Hi there! Thanks for coming in. How has your day been so far?",
                "Good to see you! Please, have a seat. How can I help you today?",
            ])

        # ── Self-introduction patterns ───────────────────────
        if any(w in text_lower for w in ["my name is", "i am", "i'm"]) and len(text_lower.split()) < 15:
            return random.choice([
                "Nice to meet you! Could you tell me a bit more about yourself?",
                "Great, thanks for introducing yourself. What brings you here today?",
                "Wonderful to meet you. So, what would you like to talk about?",
            ])

        # ── Thanks ───────────────────────────────────────────
        if any(w in text_lower for w in ["thank", "thanks", "appreciate"]):
            return random.choice([
                "You're very welcome! Happy to help.",
                "No problem at all. Is there anything else you'd like to know?",
                "My pleasure! Feel free to ask me anything.",
            ])

        # ── Questions ────────────────────────────────────────
        if "?" in user_text:
            return random.choice([
                "That's a good question! Let me share my thoughts on that. I think it depends on the specific situation, but generally speaking, communication and preparation are key. What do you think?",
                "Interesting question. From my perspective, it's important to consider both sides. What has been your experience with this?",
                "Great question. I believe there are several factors to consider here. Can you tell me what you think first?",
            ])

        # ── Scenario-aware responses ─────────────────────────
        # Try to detect the scene context from the text
        interview_keywords = ["job", "interview", "experience", "resume", "skill", "position", "company", "hire"]
        restaurant_keywords = ["food", "menu", "order", "dish", "drink", "meal", "restaurant", "spicy", "bill", "check"]
        meeting_keywords = ["project", "deadline", "meeting", "budget", "proposal", "team", "report", "plan"]
        travel_keywords = ["hotel", "flight", "travel", "room", "reservation", "visit", "tour", "trip", "direction"]
        health_keywords = ["sick", "pain", "doctor", "symptom", "medicine", "appointment", "feel", "ache"]

        if any(w in text_lower for w in interview_keywords):
            return random.choice([
                "That's impressive! Can you give me a specific example of how you handled that?",
                "I see. And how did that experience prepare you for this role?",
                "Interesting. What would you say is your greatest professional strength?",
            ])
        elif any(w in text_lower for w in restaurant_keywords):
            return random.choice([
                "Excellent choice! Would you like any sides or drinks with that?",
                "Sure! Is there anything else you'd like to add to your order?",
                "Great. How would you like that prepared?",
            ])
        elif any(w in text_lower for w in meeting_keywords):
            return random.choice([
                "That's a valid point. How does the rest of the team feel about this approach?",
                "I understand your perspective. What timeline are you thinking for this?",
                "Good suggestion. Let's discuss how we can implement that efficiently.",
            ])
        elif any(w in text_lower for w in travel_keywords):
            return random.choice([
                "Of course! Let me check availability for you. What dates are you looking at?",
                "That's a great area! Would you like some recommendations for local attractions?",
                "Sure, I can help with that. Do you have any preferences for location?",
            ])
        elif any(w in text_lower for w in health_keywords):
            return random.choice([
                "I understand. How long have you been experiencing these symptoms?",
                "Let me check that for you. Have you taken any medication for it?",
                "I see. Let me ask a few more questions to better understand your situation.",
            ])

        # ── Generic follow-ups ───────────────────────────────
        return random.choice([
            "That's interesting! Could you tell me more about that?",
            "I see. How does that make you feel?",
            "Good point! What else would you like to discuss?",
            "I understand. Let me ask you a follow-up: what would you do differently?",
            "That sounds great! Could you elaborate on that?",
            "Right, that makes sense. What happened next?",
            "That's a unique perspective. Can you give me an example?",
        ])
