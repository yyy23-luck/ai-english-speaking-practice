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

  it('rejects successful ASR responses that contain no recognized text', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'Content-Type': 'application/json' }),
      json: async () => ({ text: '', alternatives: [] })
    });

    await expect(transcribeAudio(new Blob(['audio'], { type: 'audio/wav' }), fetcher)).rejects.toThrow(
      '没有识别到有效语音'
    );
  });
});
