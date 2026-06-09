"""
FastAPI application entry point.
"""
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.models.database import init_db
from app.api.routes import router as api_router
from app.api.websocket import router as ws_router

# ── Logging ───────────────────────────────────────────────

logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger(__name__)


# ── Lifespan ───────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup / shutdown lifecycle."""
    logger.info("Initializing database...")
    init_db()
    logger.info("Database ready.")

    # Pre-load STT model in background thread
    import asyncio
    import os
    os.environ.setdefault('HF_ENDPOINT', 'https://hf-mirror.com')

    async def preload_model():
        try:
            from app.engines.stt_engine import STTEngine
            stt = STTEngine()
            # This triggers model download/load
            await asyncio.to_thread(stt._load_model)
            logger.info("STT model ready!")
        except Exception as e:
            logger.warning(f"STT model pre-load skipped: {e}")

    asyncio.create_task(preload_model())

    logger.info(f"Scenes directory: {settings.SCENES_DIR}")
    logger.info(f"Server starting on http://{settings.HOST}:{settings.PORT}")
    logger.info("Tip: Use text input while the voice model downloads in background.")
    yield
    logger.info("Shutting down.")


# ── App ────────────────────────────────────────────────────

app = FastAPI(
    title="English Speaking Practice",
    description="Interactive English oral conversation practice tool with pronunciation evaluation and grammar correction.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API routes
app.include_router(api_router)
app.include_router(ws_router)

# Static frontend files
frontend_dir = settings.BASE_DIR / "frontend"
if frontend_dir.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dir), html=True), name="frontend")
    logger.info(f"Serving frontend from: {frontend_dir}")
