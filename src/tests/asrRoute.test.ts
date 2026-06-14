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
