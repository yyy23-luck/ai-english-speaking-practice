"""
Text-to-Speech engine using edge-tts (free, high-quality).
"""
import logging
import asyncio
import tempfile
import os
from pathlib import Path
from app.config import settings

logger = logging.getLogger(__name__)


class TTSEngine:
    """
    Text-to-speech using Microsoft Edge TTS (free, no API key needed).

    Available voices include:
    - en-US-AriaNeural (female, warm)
    - en-US-GuyNeural (male, friendly)
    - en-US-JennyNeural (female, natural)
    - en-GB-SoniaNeural (British female)
    - en-GB-RyanNeural (British male)
    """

    def __init__(self):
        self.voice = settings.TTS_VOICE
        self.speed = settings.TTS_SPEED

    async def synthesize(self, text: str) -> bytes:
        """
        Convert text to MP3 audio bytes.

        Args:
            text: Text to synthesize.

        Returns:
            MP3 audio bytes.
        """
        if not text or not text.strip():
            return b""

        try:
            import edge_tts

            # Use a temp file for output
            with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as f:
                output_path = f.name

            communicate = edge_tts.Communicate(
                text=text,
                voice=self.voice,
                rate=self.speed,
            )
            await communicate.save(output_path)

            # Read back the audio
            audio_bytes = Path(output_path).read_bytes()
            Path(output_path).unlink(missing_ok=True)

            logger.debug(f"TTS generated {len(audio_bytes)} bytes for: {text[:50]}...")
            return audio_bytes

        except ImportError:
            logger.warning("edge-tts not installed — using offline TTS fallback")
            return self._fallback_tts(text)
        except Exception as e:
            logger.error(f"TTS error: {e}")
            return self._fallback_tts(text)

    def _fallback_tts(self, text: str) -> bytes:
        """Fallback TTS using pyttsx3 or offline methods."""
        try:
            import pyttsx3
            import io
            import wave

            engine = pyttsx3.init()
            engine.setProperty('rate', 150)

            # pyttsx3 doesn't support direct audio output, so generate WAV via temp file
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
                wav_path = f.name

            engine.save_to_file(text, wav_path)
            engine.runAndWait()

            audio = Path(wav_path).read_bytes()
            Path(wav_path).unlink(missing_ok=True)
            return audio

        except ImportError:
            logger.warning("pyttsx3 not available — returning empty audio")
            return b""
        except Exception as e:
            logger.error(f"Fallback TTS also failed: {e}")
            return b""
