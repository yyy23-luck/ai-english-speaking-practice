# Qwen3-ASR Transcription Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace browser Web Speech recognition with a Qwen3-ASR-backed audio transcription flow while keeping effective history context-only.

**Architecture:** The frontend records audio with `MediaRecorder` and uploads the blob to a backend ASR proxy endpoint. The backend calls a configurable DashScope/OpenAI-compatible transcription endpoint, returns text to the frontend, then the existing drawing planner executes only the current transcription.

**Tech Stack:** React, TypeScript, Vitest, Express, DashScope OpenAI-compatible API.

---

### Task 1: Backend Qwen3-ASR Client

**Files:**
- Create: `server/qwenAsrClient.mjs`
- Create: `src/tests/qwenAsrClient.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/tests/qwenAsrClient.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest';
import { transcribeWithQwenAsr } from '../../server/qwenAsrClient.mjs';

describe('transcribeWithQwenAsr', () => {
  it('posts audio to the configured transcription endpoint', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ text: '画一个红色圆形', alternatives: ['画一个红色圆形', '画一个红色原型'] })
    });

    const result = await transcribeWithQwenAsr(Buffer.from('audio'), {
      apiKey: 'test-key',
      baseUrl: 'https://example.test/v1',
      model: 'qwen3-asr',
      mimeType: 'audio/webm',
      fetcher
    });

    expect(result).toEqual({
      text: '画一个红色圆形',
      alternatives: ['画一个红色圆形', '画一个红色原型']
    });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe('https://example.test/v1/audio/transcriptions');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer test-key');
    expect(init.body).toBeInstanceOf(FormData);
  });

  it('throws a clear error when the API key is missing', async () => {
    await expect(transcribeWithQwenAsr(Buffer.from('audio'), { apiKey: '' })).rejects.toThrow('缺少 QWEN_ASR_API_KEY 或 QWEN_API_KEY');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/tests/qwenAsrClient.test.ts`

Expected: FAIL because `server/qwenAsrClient.mjs` does not exist.

- [ ] **Step 3: Implement minimal ASR client**

Create `server/qwenAsrClient.mjs` with `transcribeWithQwenAsr(audioBuffer, options)`:

- Resolve `apiKey`, `baseUrl`, `model`, `mimeType`, and `fetcher`.
- Build `FormData` with `model` and `file`.
- POST to `${baseUrl}/audio/transcriptions`.
- Parse `text` and optional `alternatives`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/tests/qwenAsrClient.test.ts`

Expected: PASS.

### Task 2: Backend ASR Route

**Files:**
- Modify: `server/index.mjs`
- Create: `src/tests/asrRoute.test.ts`

- [ ] **Step 1: Write failing tests**

Create `src/tests/asrRoute.test.ts` using exported app creation:

```ts
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../server/index.mjs';

describe('ASR route', () => {
  it('rejects missing audio', async () => {
    const app = createApp({ transcribeAudio: vi.fn() });
    const server = app.listen(0);
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;

    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/asr/transcribe`, { method: 'POST' });
      expect(response.status).toBe(400);
    } finally {
      server.close();
    }
  });

  it('returns transcription text for uploaded audio', async () => {
    const transcribeAudio = vi.fn().mockResolvedValue({ text: '画一个红色圆形', alternatives: ['画一个红色圆形'] });
    const app = createApp({ transcribeAudio });
    const server = app.listen(0);
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;

    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/asr/transcribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'audio/webm' },
        body: new Uint8Array([1, 2, 3])
      });
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({ text: '画一个红色圆形', alternatives: ['画一个红色圆形'] });
      expect(transcribeAudio).toHaveBeenCalledWith(expect.any(Buffer), 'audio/webm');
    } finally {
      server.close();
    }
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/tests/asrRoute.test.ts`

Expected: FAIL because `createApp` is not exported and route does not exist.

- [ ] **Step 3: Implement route**

Refactor `server/index.mjs`:

- Export `createApp({ transcribeAudio } = {})`.
- Add `app.post('/api/asr/transcribe', express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '15mb' }), ...)`.
- Default `transcribeAudio` calls `transcribeWithQwenAsr`.
- Keep existing `/api/health` and `/api/llm/plan-drawing`.
- Only call `app.listen` when the file is run directly.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/tests/asrRoute.test.ts`

Expected: PASS.

### Task 3: Frontend ASR Request Client And Hook

**Files:**
- Create: `src/core/asrClient.ts`
- Modify: `src/hooks/useSpeechRecognition.ts`
- Modify: `src/components/VoiceControl.tsx`
- Create: `src/tests/asrClient.test.ts`

- [ ] **Step 1: Write failing frontend client test**

Create `src/tests/asrClient.test.ts`:

```ts
import { describe, expect, it, vi } from 'vitest';
import { transcribeAudio } from '../core/asrClient';

describe('transcribeAudio', () => {
  it('uploads audio and returns text plus alternatives', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'Content-Type': 'application/json' }),
      json: async () => ({ text: '画一个红色圆形', alternatives: ['画一个红色圆形'] })
    });

    await expect(transcribeAudio(new Blob(['audio'], { type: 'audio/webm' }), fetcher)).resolves.toEqual({
      text: '画一个红色圆形',
      alternatives: ['画一个红色圆形']
    });

    const [, init] = fetcher.mock.calls[0];
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({ 'Content-Type': 'audio/webm' });
    expect(init.body).toBeInstanceOf(Blob);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/tests/asrClient.test.ts`

Expected: FAIL because `src/core/asrClient.ts` does not exist.

- [ ] **Step 3: Implement frontend ASR client**

Create `src/core/asrClient.ts` with `transcribeAudio(audioBlob, fetcher = fetch)`.

- [ ] **Step 4: Replace Web Speech hook internals**

Update `src/hooks/useSpeechRecognition.ts` to:

- Use `navigator.mediaDevices.getUserMedia({ audio: true })`.
- Use `MediaRecorder` to collect audio chunks.
- On stop, create a Blob and call `transcribeAudio`.
- Set `transcript`, `alternatives`, status, and errors to the same public shape App already consumes.

Update `src/components/VoiceControl.tsx` visible text from Web Speech to Qwen3-ASR.

- [ ] **Step 5: Run frontend ASR test**

Run: `npm test -- src/tests/asrClient.test.ts`

Expected: PASS.

### Task 4: Prompt History Non-Reexecution

**Files:**
- Modify: `server/qwenClient.mjs`
- Create: `src/tests/qwenPrompt.test.ts`

- [ ] **Step 1: Write failing prompt test**

Create `src/tests/qwenPrompt.test.ts` by exercising `planDrawingWithQwen` with a mock fetcher and asserting the user message contains "禁止重复执行历史有效指令".

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/tests/qwenPrompt.test.ts`

Expected: FAIL because the prompt does not yet include the explicit phrase.

- [ ] **Step 3: Update prompt**

Add explicit lines:

- `历史有效指令只用于理解上下文引用，禁止重复执行历史有效指令。`
- `本次只规划主识别文本对应的新绘图或编辑动作。`

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/tests/qwenPrompt.test.ts`

Expected: PASS.

### Task 5: Full Verification

**Files:**
- No new files.

- [ ] **Step 1: Run focused tests**

Run: `npm test -- src/tests/qwenAsrClient.test.ts src/tests/asrRoute.test.ts src/tests/asrClient.test.ts src/tests/qwenPrompt.test.ts`

Expected: PASS.

- [ ] **Step 2: Run full tests**

Run: `npm test`

Expected: all tests pass.

- [ ] **Step 3: Run build**

Run: `npm run build`

Expected: TypeScript and Vite build successfully.
