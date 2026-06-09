"""
WebSocket handler for real-time voice conversation.
"""
import json
import logging
import asyncio
import base64
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from app.config import settings

logger = logging.getLogger(__name__)

router = APIRouter()


class ConnectionManager:
    """Manage WebSocket connections."""

    def __init__(self):
        self.active_connections: dict[str, WebSocket] = {}

    async def connect(self, websocket: WebSocket, client_id: str):
        await websocket.accept()
        self.active_connections[client_id] = websocket
        logger.info(f"Client connected: {client_id}")

    def disconnect(self, client_id: str):
        self.active_connections.pop(client_id, None)
        logger.info(f"Client disconnected: {client_id}")

    async def send_message(self, client_id: str, msg_type: str, payload: dict):
        """Send a JSON message to a specific client."""
        ws = self.active_connections.get(client_id)
        if ws:
            try:
                await ws.send_json({"type": msg_type, "payload": payload})
            except Exception:
                self.disconnect(client_id)

    async def send_audio(self, client_id: str, audio_bytes: bytes):
        """Send audio bytes to a client."""
        ws = self.active_connections.get(client_id)
        if ws:
            try:
                b64 = base64.b64encode(audio_bytes).decode("ascii")
                await ws.send_json({"type": "audio", "payload": {"data": b64}})
            except Exception:
                self.disconnect(client_id)


manager = ConnectionManager()


@router.websocket("/ws/{client_id}")
async def websocket_endpoint(websocket: WebSocket, client_id: str):
    """
    Main WebSocket endpoint for real-time voice conversation.

    Message types (client → server):
      - "audio": { "data": "<base64 audio>" } — audio chunk from browser
      - "start_turn": { "session_id": 1 } — user starts speaking
      - "end_turn": { "session_id": 1 } — user finishes speaking
      - "text_input": { "session_id": 1, "text": "..." } — fallback text input
      - "end_session": { "session_id": 1 } — end the session

    Message types (server → client):
      - "status": { "state": "listening"|"processing"|"speaking"|"idle" }
      - "transcript": { "text": "...", "role": "user"|"assistant" }
      - "audio": { "data": "<base64 mp3>" } — AI speech audio
      - "feedback": { "pronunciation": {...}, "grammar": [...] }
      - "error": { "message": "..." }
    """
    await manager.connect(websocket, client_id)

    # Import engines lazily to avoid loading models at import time
    from app.engines.stt_engine import STTEngine
    from app.engines.tts_engine import TTSEngine
    from app.engines.dialogue_engine import DialogueEngine
    from app.engines.pronunciation import PronunciationEvaluator
    from app.engines.grammar_checker import GrammarChecker
    from app.services.session_service import SessionService

    # Initialize engines
    stt = STTEngine()
    tts = TTSEngine()
    dialogue = DialogueEngine()
    pronunciation = PronunciationEvaluator()
    grammar = GrammarChecker()

    session_service = SessionService()

    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type", "")
            payload = data.get("payload", {})

            if msg_type == "start_session":
                session_id = payload.get("session_id", 0)
                scene_id = payload.get("scene_id", 0)
                await session_service.init_session(session_id, scene_id)
                await manager.send_message(
                    client_id, "status",
                    {"state": "listening", "message": "Session started. Start speaking!"}
                )

            elif msg_type == "audio":
                await _handle_audio(
                    client_id, payload, stt, dialogue, tts,
                    pronunciation, grammar, session_service,
                )

            elif msg_type == "text_input":
                await _handle_text_input(
                    client_id, payload, dialogue, tts,
                    pronunciation, grammar, session_service,
                )

            elif msg_type == "end_session":
                await _handle_end_session(client_id, payload, session_service)

            else:
                await manager.send_message(
                    client_id, "error",
                    {"message": f"Unknown message type: {msg_type}"}
                )

    except WebSocketDisconnect:
        manager.disconnect(client_id)
    except Exception as e:
        logger.exception(f"WebSocket error for client {client_id}")
        manager.disconnect(client_id)


async def _handle_audio(
    client_id: str,
    payload: dict,
    stt, dialogue, tts, pronunciation, grammar, session_service,
):
    """Process an audio chunk from the client."""
    session_id = payload.get("session_id", 0)
    audio_b64 = payload.get("data", "")
    is_final = payload.get("is_final", False)

    if not audio_b64:
        return

    try:
        audio_bytes = base64.b64decode(audio_b64)
    except Exception:
        await manager.send_message(client_id, "error", {"message": "Invalid audio data"})
        return

    # Get actual sample rate from browser (may differ from our default)
    actual_sample_rate = payload.get("sample_rate", settings.AUDIO_SAMPLE_RATE)
    duration_ms = len(audio_bytes) / (actual_sample_rate * 2) * 1000
    logger.info(f"Audio received: {len(audio_bytes)} bytes ({duration_ms:.0f}ms), rate={actual_sample_rate}Hz")

    if not is_final:
        return

    # ── Final utterance: STT → Dialogue → TTS ──────────────
    await manager.send_message(client_id, "status", {"state": "processing"})

    try:
        # 1. Speech-to-Text (pass actual sample rate for resampling)
        user_text = await asyncio.to_thread(
            stt.transcribe, audio_bytes, actual_sample_rate
        )

        # Check for transcription errors
        if not user_text or not user_text.strip():
            await manager.send_message(client_id, "status", {"state": "listening"})
            await manager.send_message(client_id, "error", {
                "message": "Could not detect speech. Please try speaking again, or type your message.",
                "code": "no_speech_detected"
            })
            return

        if user_text.startswith("[Voice transcription"):
            await manager.send_message(client_id, "status", {"state": "listening"})
            await manager.send_message(client_id, "error", {
                "message": "Speech recognition is not available. The Whisper model may still be downloading (~140MB). Please use text input for now, or wait and try again.",
                "code": "stt_unavailable"
            })
            # Still show the error as a transcript so user knows what happened
            await manager.send_message(
                client_id, "transcript", {"text": user_text, "role": "system"}
            )
            return

        await manager.send_message(
            client_id, "transcript", {"text": user_text, "role": "user"}
        )

        # 2. Parallel: pronunciation + grammar + dialogue
        async def run_pronunciation():
            return await asyncio.to_thread(
                pronunciation.evaluate, audio_bytes, user_text
            )

        async def run_grammar():
            return await asyncio.to_thread(grammar.check, user_text)

        async def run_dialogue():
            return await dialogue.generate_response(
                user_text=user_text,
                scene_id=session_service.get_scene_id(session_id),
                history=session_service.get_history(session_id),
            )

        # Launch all three in parallel
        pron_task = asyncio.create_task(run_pronunciation())
        grammar_task = asyncio.create_task(run_grammar())
        dialogue_task = asyncio.create_task(run_dialogue())

        # Wait for dialogue + grammar (pronunciation can take longer)
        grammar_errors = await grammar_task
        ai_response = await dialogue_task

        # Save turn to DB
        await session_service.save_turn(
            session_id=session_id,
            role="user",
            text=user_text,
            pronunciation_score=None,
            grammar_errors=grammar_errors,
        )

        # 3. Send feedback (grammar) to client
        await manager.send_message(client_id, "feedback", {
            "grammar": grammar_errors,
            "target_text": user_text,
        })

        # 4. TTS the AI response
        await manager.send_message(client_id, "status", {"state": "speaking"})
        await manager.send_message(
            client_id, "transcript", {"text": ai_response, "role": "assistant"}
        )

        audio_out = await tts.synthesize(ai_response)
        await manager.send_audio(client_id, audio_out)

        # 5. Save AI turn
        await session_service.save_turn(
            session_id=session_id,
            role="assistant",
            text=ai_response,
            pronunciation_score=None,
            grammar_errors=[],
        )

        # 6. Get pronunciation result and send it
        pron_result = await pron_task
        await manager.send_message(client_id, "feedback", {
            "pronunciation": {
                "overall_score": pron_result.get("overall_score", 0),
                "phoneme_score": pron_result.get("phoneme_score", 0),
                "prosody_score": pron_result.get("prosody_score", 0),
                "fluency_score": pron_result.get("fluency_score", 0),
                "stress_score": pron_result.get("stress_score", 0),
                "details": pron_result.get("details", []),
            },
        })

        await manager.send_message(client_id, "status", {"state": "listening"})

    except Exception as e:
        logger.exception(f"Error processing audio for client {client_id}")
        await manager.send_message(client_id, "error", {"message": str(e)})
        await manager.send_message(client_id, "status", {"state": "listening"})


async def _handle_text_input(
    client_id: str,
    payload: dict,
    dialogue, tts, pronunciation, grammar, session_service,
):
    """Process text input (fallback when voice is unavailable)."""
    session_id = payload.get("session_id", 0)
    user_text = payload.get("text", "").strip()

    if not user_text:
        return

    await manager.send_message(client_id, "status", {"state": "processing"})
    await manager.send_message(
        client_id, "transcript", {"text": user_text, "role": "user"}
    )

    try:
        # Grammar check
        grammar_errors = await asyncio.to_thread(grammar.check, user_text)

        await manager.send_message(client_id, "feedback", {
            "grammar": grammar_errors,
            "target_text": user_text,
        })

        # Dialogue
        ai_response = await dialogue.generate_response(
            user_text=user_text,
            scene_id=session_service.get_scene_id(session_id),
            history=session_service.get_history(session_id),
        )

        # Save turns
        await session_service.save_turn(
            session_id=session_id, role="user", text=user_text,
            pronunciation_score=None, grammar_errors=grammar_errors,
        )
        await session_service.save_turn(
            session_id=session_id, role="assistant", text=ai_response,
            pronunciation_score=None, grammar_errors=[],
        )

        # TTS
        await manager.send_message(client_id, "status", {"state": "speaking"})
        await manager.send_message(
            client_id, "transcript", {"text": ai_response, "role": "assistant"}
        )

        audio_out = await tts.synthesize(ai_response)
        await manager.send_audio(client_id, audio_out)

        await manager.send_message(client_id, "status", {"state": "listening"})

    except Exception as e:
        logger.exception(f"Error processing text for client {client_id}")
        await manager.send_message(client_id, "error", {"message": str(e)})


async def _handle_end_session(
    client_id: str, payload: dict, session_service
):
    """End the current session and generate a report."""
    session_id = payload.get("session_id", 0)
    try:
        report = await session_service.end_session(session_id)
        await manager.send_message(client_id, "session_end", report)
    except Exception as e:
        logger.exception(f"Error ending session {session_id}")
        await manager.send_message(client_id, "error", {"message": str(e)})
