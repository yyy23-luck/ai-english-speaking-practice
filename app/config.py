"""
Application configuration — loaded from environment variables and .env file.
"""
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    """Application settings."""

    # ── Paths ──────────────────────────────────────────────
    BASE_DIR: Path = BASE_DIR
    DATA_DIR: Path = BASE_DIR / "data"
    SCENES_DIR: Path = DATA_DIR / "scenes"
    PROMPTS_DIR: Path = DATA_DIR / "prompts"
    DB_PATH: Path = BASE_DIR / "data" / "speaking_practice.db"
    AUDIO_DIR: Path = BASE_DIR / "data" / "audio"

    # ── Server ─────────────────────────────────────────────
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8000"))
    DEBUG: bool = os.getenv("DEBUG", "false").lower() == "true"

    # ── STT (Faster-Whisper) ───────────────────────────────
    WHISPER_MODEL_SIZE: str = os.getenv("WHISPER_MODEL", "base")  # tiny/base/small/medium
    WHISPER_DEVICE: str = os.getenv("WHISPER_DEVICE", "cpu")       # cpu / cuda
    WHISPER_COMPUTE_TYPE: str = os.getenv("WHISPER_COMPUTE_TYPE", "int8")

    # ── TTS (edge-tts) ─────────────────────────────────────
    TTS_VOICE: str = os.getenv("TTS_VOICE", "en-US-AriaNeural")
    TTS_SPEED: str = os.getenv("TTS_SPEED", "-10%")  # slightly slower for learners

    # ── LLM ────────────────────────────────────────────────
    LLM_PROVIDER: str = os.getenv("LLM_PROVIDER", "openai")  # openai / anthropic
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    OPENAI_MODEL: str = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    OPENAI_BASE_URL: str = os.getenv("OPENAI_BASE_URL", "")  # API relay/proxy URL
    ANTHROPIC_API_KEY: str = os.getenv("ANTHROPIC_API_KEY", "")
    ANTHROPIC_MODEL: str = os.getenv("ANTHROPIC_MODEL", "claude-sonnet-4-6")
    ANTHROPIC_BASE_URL: str = os.getenv("ANTHROPIC_BASE_URL", "")

    # ── Proxy (for users in China) ──────────────────────────
    HTTP_PROXY: str = os.getenv("HTTP_PROXY", "")
    HTTPS_PROXY: str = os.getenv("HTTPS_PROXY", "")

    # ── Session ────────────────────────────────────────────
    MAX_TURNS_PER_SESSION: int = 30
    SILENCE_TIMEOUT_MS: int = 800       # ms of silence to detect end of speech
    MAX_RECORDING_SECS: int = 30        # max recording duration per turn

    # ── Pronunciation ──────────────────────────────────────
    PRON_PHONEME_WEIGHT: float = 0.40
    PRON_PROSODY_WEIGHT: float = 0.25
    PRON_FLUENCY_WEIGHT: float = 0.20
    PRON_STRESS_WEIGHT: float = 0.15

    # ── Audio ──────────────────────────────────────────────
    AUDIO_SAMPLE_RATE: int = 16000
    AUDIO_CHANNELS: int = 1
    AUDIO_CHUNK_MS: int = 100           # chunk size for streaming

    @property
    def database_url(self) -> str:
        return f"sqlite+aiosqlite:///{self.DB_PATH}"

    @property
    def sync_database_url(self) -> str:
        return f"sqlite:///{self.DB_PATH}"


settings = Settings()

# Ensure data directories exist
settings.AUDIO_DIR.mkdir(parents=True, exist_ok=True)
settings.DATA_DIR.mkdir(parents=True, exist_ok=True)
