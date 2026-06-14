# Qwen3-ASR Transcription Design

## Goal

Use Qwen3-ASR for speech-to-text before sending recognized text to the drawing planner. History instructions remain context only and must never be repeated as executable commands.

## ASR Flow

1. The frontend records microphone audio with `MediaRecorder`.
2. When recording stops, the frontend sends the audio blob to `POST /api/asr/transcribe` as multipart form data.
3. The backend forwards the file to DashScope using a configurable ASR client.
4. The backend returns `{ text, alternatives }`.
5. The frontend sends `text` through the existing drawing/editing planner flow.

## Backend Configuration

The ASR client uses:

- `QWEN_ASR_API_KEY`, falling back to `QWEN_API_KEY`.
- `QWEN_ASR_BASE_URL`, defaulting to `https://dashscope.aliyuncs.com/compatible-mode/v1`.
- `QWEN_ASR_MODEL`, defaulting to `qwen3-asr`.

The default request path is `${QWEN_ASR_BASE_URL}/audio/transcriptions`, matching OpenAI-compatible transcription APIs. If DashScope publishes a different Qwen3-ASR endpoint, only the ASR client configuration or request builder needs to change.

## Planner Prompt Constraint

The drawing planner prompt explicitly states that effective history is context only:

- Historical instructions help resolve pronouns and continuity.
- Historical instructions must not be executed again.
- The planner must only output shapes and actions for the current recognized text.
- The current canvas state remains the source of truth for object identity and coordinates.

## Error Handling

- Missing audio returns HTTP 400.
- Missing API key returns HTTP 500 with a clear message.
- ASR upstream failures return a clear backend error.
- Empty transcription text is treated as no executable input and is not added to effective history.

## Testing

- ASR client sends multipart form data with model and audio file.
- ASR client accepts OpenAI-style `text` and optional alternatives.
- ASR route rejects missing files and returns transcription text for valid audio.
- Frontend ASR request client uploads audio and parses returned text.
- Planner prompt includes the "do not repeat history" instruction.
