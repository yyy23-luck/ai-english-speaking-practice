# 🗣️ SpeakUp — AI English Speaking Practice

An interactive English oral conversation practice tool with real-time voice interaction, pronunciation evaluation, grammar correction, and quantifiable progress tracking.

## Demo Video

<!-- TODO: Add your demo video link here (Bilibili / cloud drive) -->
[Demo Video](https://your-video-link-here)

## Features

- **🎯 6 Practice Scenarios**: Job Interview, Restaurant Ordering, Business Meeting, Travel & Hotel, Daily Small Talk, Doctor's Visit
- **🎤 Real-time Voice Dialogue**: Browser microphone capture → WebSocket streaming → AI response → audio playback
- **📊 Pronunciation Evaluation**: 4-dimension scoring (phoneme accuracy, prosody, fluency, stress) with visual ring chart
- **📝 Grammar Correction**: Two-tier checking — LanguageTool rules + Chinese-learner error patterns
- **📈 Progress Tracking**: Post-session reports with strengths/weaknesses/suggestions + daily trend charts
- **💬 Text Fallback**: Type messages when microphone is unavailable
- **🔄 Offline Mode**: Built-in rule-based dialogue engine works without API connectivity

## Architecture

```
Browser (Web Audio API + WebSocket) ←→ FastAPI Server (Python) ←→ SQLite
                                           │
                    ┌───────────────────────┼───────────────────────┐
                    │                       │                       │
              STT Engine              Dialogue Engine          TTS Engine
           (Faster-Whisper)          (GPT/Claude/Rules)      (Edge TTS)
                    │                       │                       │
              Pronunciation            Grammar                Session
              Evaluator                Checker                Manager
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend Framework | FastAPI + Uvicorn |
| Real-time Communication | WebSocket |
| Speech-to-Text | Faster-Whisper (local, CTranslate2-optimized) |
| Text-to-Speech | Edge TTS (free, neural voices) |
| Dialogue AI | OpenAI GPT-4o-mini / Anthropic Claude (configurable) |
| Pronunciation | Librosa + NumPy (MFCC, F0, energy analysis) |
| Grammar | LanguageTool + custom Chinese-learner rules |
| Database | SQLite + SQLAlchemy (async) |
| Frontend | Vanilla HTML/CSS/JS + Chart.js |
| Audio Processing | Librosa, SoundFile, Web Audio API |

## Project Structure

```
cc/
├── app/
│   ├── main.py              # FastAPI entry point
│   ├── config.py            # Configuration management
│   ├── models/              # SQLAlchemy models + Pydantic schemas
│   ├── engines/             # STT, TTS, Dialogue, Pronunciation, Grammar
│   ├── services/            # Session, Scene, Analytics
│   ├── api/                 # REST routes + WebSocket handler
│   └── utils/               # Audio & text utilities
├── frontend/
│   ├── index.html           # Main SPA
│   ├── css/style.css        # Dark theme styles
│   └── js/                  # app.js, audio.js, websocket.js, ui.js
├── data/
│   ├── scenes/              # JSON scene definitions
│   └── prompts/             # LLM prompt templates
├── requirements.txt
└── run.py                   # Entry point
```

## Quick Start

### Prerequisites

- Python 3.10+
- Microphone (for voice mode)

### Installation

```bash
pip install -r requirements.txt
```

### Configuration

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

Required settings:
- `OPENAI_API_KEY` — for AI dialogue (optional, offline fallback available)
- `WHISPER_MODEL` — model size: `tiny` (fastest), `base`, `small`, `medium` (default: `tiny`)

For users in China, configure proxy:
```
HTTPS_PROXY=http://127.0.0.1:your-proxy-port
# or use API relay:
OPENAI_BASE_URL=https://your-relay-url
```

### Run

```bash
python run.py
```

Open http://localhost:8000 in your browser.

## Dependencies

All dependencies are listed in `requirements.txt`. Key dependencies:

- `fastapi>=0.104.0`, `uvicorn>=0.24.0` — Web framework
- `faster-whisper>=1.0.0` — Speech recognition
- `edge-tts>=6.1.0` — Text-to-speech
- `openai>=1.6.0` — LLM API (optional)
- `librosa>=0.10.0` — Audio analysis
- `sqlalchemy>=2.0.0` — Database ORM
- `webrtcvad>=2.0.10` — Voice activity detection (optional)

## License

MIT
