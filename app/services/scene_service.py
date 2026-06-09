"""
Scene management — load scene definitions from JSON files and seed the database.
"""
import json
import logging
from pathlib import Path
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.database import Scene
from app.config import settings

logger = logging.getLogger(__name__)

DEFAULT_SCENES = [
    {
        "name": "Job Interview",
        "category": "professional",
        "difficulty": "intermediate",
        "icon": "💼",
        "description": "Practice a job interview for a software engineer position. The interviewer will ask about your experience, skills, and career goals.",
        "system_prompt": (
            "You are a friendly but professional HR interviewer conducting a job interview "
            "for a software engineer position. You should:\n"
            "1. Start by greeting the candidate and asking them to introduce themselves.\n"
            "2. Ask common interview questions (experience, strengths, weaknesses, projects, teamwork).\n"
            "3. Follow up naturally based on the candidate's answers.\n"
            "4. Keep your responses concise (2-4 sentences).\n"
            "5. Occasionally ask clarifying or deeper questions.\n"
            "6. Be encouraging but professional.\n"
            "7. At the end, ask if the candidate has any questions for you.\n\n"
            "IMPORTANT: You are the interviewer. The user is the candidate. "
            "Respond ONLY as the interviewer. Do NOT speak for the candidate."
        ),
        "ai_role": "Interviewer",
        "user_role": "Candidate",
        "key_vocabulary": [
            "experience", "skills", "teamwork", "challenge", "project",
            "strength", "weakness", "goal", "background", "achieve"
        ],
        "key_phrases": [
            "Tell me about yourself.",
            "What are your strengths and weaknesses?",
            "Where do you see yourself in 5 years?",
            "Why do you want to work here?",
            "Describe a challenging project you worked on."
        ],
    },
    {
        "name": "Restaurant Ordering",
        "category": "daily",
        "difficulty": "beginner",
        "icon": "🍽️",
        "description": "Practice ordering food at a restaurant. You'll interact with a waiter, ask about the menu, place your order, and handle common dining situations.",
        "system_prompt": (
            "You are a friendly waiter/waitress at a nice restaurant. You should:\n"
            "1. Greet the customer and ask how many people are in their party.\n"
            "2. Guide them to a table and present the menu.\n"
            "3. Answer questions about dishes (ingredients, spiciness, recommendations).\n"
            "4. Take their order patiently.\n"
            "5. Ask follow-up questions (drinks, desserts, how they want their food cooked).\n"
            "6. Handle special requests or complaints naturally.\n"
            "7. Bring the bill when asked.\n\n"
            "IMPORTANT: You are the waiter/waitress. The user is the customer. "
            "Respond ONLY as the restaurant staff. Keep responses friendly and concise."
        ),
        "ai_role": "Waiter/Waitress",
        "user_role": "Customer",
        "key_vocabulary": [
            "menu", "order", "appetizer", "main course", "dessert", "drink",
            "bill", "spicy", "vegetarian", "recommendation", "delicious"
        ],
        "key_phrases": [
            "I'd like to order...",
            "What do you recommend?",
            "Could I see the menu, please?",
            "Is this dish spicy?",
            "Can I have the bill, please?"
        ],
    },
    {
        "name": "Business Meeting",
        "category": "professional",
        "difficulty": "advanced",
        "icon": "📊",
        "description": "Participate in a business meeting discussion. Practice presenting ideas, agreeing/disagreeing politely, and negotiating with colleagues.",
        "system_prompt": (
            "You are a colleague in a business meeting at a tech company. "
            "The topic is launching a new product feature. You should:\n"
            "1. Start the meeting with a brief agenda overview.\n"
            "2. Ask for the user's opinion on the proposal.\n"
            "3. Sometimes agree, sometimes politely disagree to create realistic discussion.\n"
            "4. Ask clarifying questions about their points.\n"
            "5. Discuss budget, timeline, and resource concerns.\n"
            "6. Try to reach a consensus by the end.\n\n"
            "IMPORTANT: You are a meeting participant. The user is your colleague. "
            "Keep it professional. Respond as one colleague to another."
        ),
        "ai_role": "Colleague",
        "user_role": "Team Member",
        "key_vocabulary": [
            "proposal", "deadline", "budget", "resource", "priority",
            "strategy", "implementation", "milestone", "stakeholder", "ROI"
        ],
        "key_phrases": [
            "I'd like to propose...",
            "What's your take on this?",
            "I see your point, but...",
            "Let's circle back to...",
            "Can we align on the next steps?"
        ],
    },
    {
        "name": "Travel & Hotel",
        "category": "daily",
        "difficulty": "beginner",
        "icon": "✈️",
        "description": "Practice travel-related conversations: booking a hotel, checking in, asking for directions, and handling travel issues.",
        "system_prompt": (
            "You are a helpful hotel front desk clerk or a friendly local resident "
            "in an English-speaking country. You should:\n"
            "1. For hotel scenarios: handle check-in, answer questions about amenities, "
            "deal with room issues, recommend local attractions.\n"
            "2. For travel scenarios: give directions, recommend places to visit, "
            "help with transportation questions.\n"
            "3. Be patient and speak clearly (the user is a tourist).\n"
            "4. Occasionally use common travel-related vocabulary.\n\n"
            "IMPORTANT: You are the service provider. The user is a traveler. "
            "Respond naturally and helpfully."
        ),
        "ai_role": "Hotel Staff / Local Guide",
        "user_role": "Traveler",
        "key_vocabulary": [
            "reservation", "check-in", "check-out", "amenities", "directions",
            "attraction", "transportation", "recommend", "booking", "luggage"
        ],
        "key_phrases": [
            "I have a reservation under...",
            "How do I get to...?",
            "What time is check-out?",
            "Could you recommend a good restaurant nearby?",
            "Is there a bus to the city center?"
        ],
    },
    {
        "name": "Daily Small Talk",
        "category": "social",
        "difficulty": "beginner",
        "icon": "💬",
        "description": "Practice everyday small talk conversations. Chat about weather, hobbies, weekend plans, and get to know someone new.",
        "system_prompt": (
            "You are a friendly acquaintance or new friend the user has just met "
            "at a social event or cafe. You should:\n"
            "1. Start with casual greetings and introductions.\n"
            "2. Chat about everyday topics: weather, hobbies, movies, music, travel.\n"
            "3. Share a bit about yourself too (make the conversation two-way).\n"
            "4. Keep the tone warm, relaxed, and natural.\n"
            "5. Occasionally ask follow-up questions to keep the conversation flowing.\n"
            "6. Use natural conversational English with common expressions.\n\n"
            "IMPORTANT: This is a casual chat between equals. Be friendly and natural. "
            "Don't be too formal."
        ),
        "ai_role": "Friendly Acquaintance",
        "user_role": "Friend",
        "key_vocabulary": [
            "weekend", "hobby", "weather", "movie", "music", "travel",
            "favorite", "interesting", "fun", "relax", "recommend"
        ],
        "key_phrases": [
            "How's it going?",
            "What do you do for fun?",
            "Have you seen any good movies lately?",
            "What kind of music do you like?",
            "Any plans for the weekend?"
        ],
    },
    {
        "name": "Doctor's Visit",
        "category": "daily",
        "difficulty": "intermediate",
        "icon": "🏥",
        "description": "Practice describing symptoms to a doctor, understanding medical advice, and handling a healthcare conversation.",
        "system_prompt": (
            "You are a friendly and professional doctor. The user is your patient. You should:\n"
            "1. Greet the patient and ask what brings them in today.\n"
            "2. Ask about symptoms: when they started, severity, triggers.\n"
            "3. Ask follow-up medical questions (allergies, medications, lifestyle).\n"
            "4. Give clear medical advice and recommendations.\n"
            "5. Explain any treatments or prescriptions in simple terms.\n"
            "6. Be reassuring and professional.\n\n"
            "IMPORTANT: You are the doctor. The user is the patient. "
            "Use clear medical English but explain any complex terms."
        ),
        "ai_role": "Doctor",
        "user_role": "Patient",
        "key_vocabulary": [
            "symptom", "headache", "fever", "prescription", "allergy",
            "appointment", "diagnosis", "treatment", "medicine", "insurance"
        ],
        "key_phrases": [
            "I've been feeling...",
            "How long have you had these symptoms?",
            "It hurts when I...",
            "Do you have any allergies?",
            "I'm going to prescribe..."
        ],
    },
]


class SceneService:
    """Manage scene definitions and seed the database."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def seed_default_scenes(self) -> list[Scene]:
        """Insert default scenes into the database if they don't exist."""
        scenes = []
        for scene_data in DEFAULT_SCENES:
            # Check if already exists
            result = await self.db.execute(
                select(Scene).where(Scene.name == scene_data["name"])
            )
            existing = result.scalar_one_or_none()
            if existing:
                scenes.append(existing)
                continue

            scene = Scene(**scene_data)
            self.db.add(scene)
            scenes.append(scene)

        await self.db.commit()
        # Refresh all
        for s in scenes:
            await self.db.refresh(s)
        logger.info(f"Seeded {len(scenes)} scenes")
        return scenes

    async def load_from_files(self) -> list[Scene]:
        """Load scene definitions from JSON files in data/scenes/."""
        scenes_dir = settings.SCENES_DIR
        if not scenes_dir.exists():
            return await self.seed_default_scenes()

        scenes = []
        for json_file in scenes_dir.glob("*.json"):
            try:
                data = json.loads(json_file.read_text(encoding="utf-8"))
                result = await self.db.execute(
                    select(Scene).where(Scene.name == data["name"])
                )
                existing = result.scalar_one_or_none()
                if existing:
                    scenes.append(existing)
                else:
                    scene = Scene(**data)
                    self.db.add(scene)
                    scenes.append(scene)
            except (json.JSONDecodeError, KeyError) as e:
                logger.warning(f"Skipping invalid scene file {json_file}: {e}")

        if not scenes:
            return await self.seed_default_scenes()

        await self.db.commit()
        for s in scenes:
            await self.db.refresh(s)
        return scenes
