"""
Speech-to-Text engine using Faster-Whisper (local, offline).
"""
import logging
import io
import tempfile
import numpy as np
from pathlib import Path
from app.config import settings

logger = logging.getLogger(__name__)

# Lazy-loaded model
_stt_model = None


class STTEngine:
    """
    Speech-to-text using Faster-Whisper.

    Supports model sizes: tiny, base, small, medium, large-v3
    Default: base (good balance of speed & accuracy for English)
    """

    def __init__(self):
        self.model_size = settings.WHISPER_MODEL_SIZE
        self.device = settings.WHISPER_DEVICE
        self.compute_type = settings.WHISPER_COMPUTE_TYPE
        self.sample_rate = settings.AUDIO_SAMPLE_RATE
        self._model = None

    def _load_model(self):
        """Load the Faster-Whisper model (lazy)."""
        global _stt_model
        if _stt_model is not None:
            return _stt_model

        try:
            from faster_whisper import WhisperModel
            import os

            # Use HF mirror for users in China
            if not os.environ.get('HF_ENDPOINT'):
                os.environ['HF_ENDPOINT'] = 'https://hf-mirror.com'

            logger.info(f"Loading Faster-Whisper model: {self.model_size} ({self.device}/{self.compute_type})")
            logger.info("First time may download ~140MB (base model). Please wait...")
            _stt_model = WhisperModel(
                self.model_size,
                device=self.device,
                compute_type=self.compute_type,
                num_workers=2,
            )
            logger.info("Faster-Whisper model loaded successfully")
        except Exception as e:
            logger.warning(f"Failed to load Faster-Whisper: {e}")
            logger.info("Will use error message instead of STT")
            _stt_model = False  # Mark as tried-but-failed
        return _stt_model

    def transcribe(self, audio_bytes: bytes, sample_rate: int = 16000) -> str:
        """
        Transcribe audio bytes to text.

        Args:
            audio_bytes: Raw PCM audio bytes (16-bit, mono).
            sample_rate: Actual sample rate of the audio (default 16000).

        Returns:
            Transcribed text string. Returns empty string if no speech detected.
        """
        if not audio_bytes or len(audio_bytes) < 1600:  # < 0.1s
            return ""

        # Convert PCM to float32 numpy array
        audio_np = np.frombuffer(audio_bytes, dtype=np.int16).astype(np.float32) / 32768.0

        # Resample if needed (Faster-Whisper expects 16kHz)
        if sample_rate != 16000:
            try:
                import librosa
                audio_np = librosa.resample(audio_np, orig_sr=sample_rate, target_sr=16000)
                logger.debug(f"Resampled from {sample_rate}Hz to 16000Hz")
            except ImportError:
                # Rough resampling fallback
                ratio = 16000 / sample_rate
                new_len = int(len(audio_np) * ratio)
                audio_np = np.interp(
                    np.linspace(0, len(audio_np) - 1, new_len),
                    np.arange(len(audio_np)), audio_np
                ).astype(np.float32)

        # Try Faster-Whisper first (local)
        model = self._load_model()
        if model is not None and model is not False:
            result = self._transcribe_local(model, audio_np)
            if result and not result.startswith('['):
                return result
            if result == "":
                return ""

        # If model failed to load, try API as last resort
        if model is False:
            logger.info("Local model unavailable, trying API fallback...")
            return self._transcribe_api(audio_bytes)

        return ""

    def _transcribe_local(self, model, audio_np) -> str:
        """Local transcription with Faster-Whisper.

        Args:
            model: The loaded Faster-Whisper model.
            audio_np: Float32 numpy array, 16kHz, values in [-1.0, 1.0].
        """
        try:
            segments, info = model.transcribe(
                audio_np,
                language="en",
                beam_size=5,
                vad_filter=False,  # Browser already does VAD; server-side VAD is too aggressive
            )

            text_parts = []
            for segment in segments:
                text_parts.append(segment.text.strip())

            result = " ".join(text_parts).strip()
            logger.debug(f"STT result: {result[:80]}...")
            return result

        except Exception as e:
            logger.error(f"Local STT failed: {e}")
            return ""

    def _transcribe_api(self, audio_bytes: bytes) -> str:
        """OpenAI Whisper API fallback."""
        try:
            import openai

            if not settings.OPENAI_API_KEY:
                logger.warning("No API key set for STT fallback")
                return "[Voice transcription unavailable — no API key configured]"

            client = openai.OpenAI(api_key=settings.OPENAI_API_KEY)

            # Save to temp WAV file
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
                f.write(self._to_wav(audio_bytes))
                f.flush()
                f.seek(0)

                transcript = client.audio.transcriptions.create(
                    model="whisper-1",
                    file=Path(f.name),
                    language="en",
                    response_format="text",
                )

            Path(f.name).unlink(missing_ok=True)
            return transcript.strip()

        except Exception as e:
            logger.error(f"API STT failed: {e}")
            return "[Voice transcription error]"

    def _to_wav(self, pcm_bytes: bytes) -> bytes:
        """Convert raw 16-bit PCM to WAV format with header."""
        import struct
        sample_rate = self.sample_rate
        num_channels = 1
        bits_per_sample = 16
        byte_rate = sample_rate * num_channels * bits_per_sample // 8
        block_align = num_channels * bits_per_sample // 8
        data_size = len(pcm_bytes)

        header = struct.pack(
            '<4sI4s4sIHHIIHH4sI',
            b'RIFF',
            36 + data_size,
            b'WAVE',
            b'fmt ',
            16,            # chunk size
            1,             # PCM
            num_channels,
            sample_rate,
            byte_rate,
            block_align,
            bits_per_sample,
            b'data',
            data_size,
        )
        return header + pcm_bytes
