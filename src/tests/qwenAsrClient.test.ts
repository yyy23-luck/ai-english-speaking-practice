import { describe, expect, it, vi } from 'vitest';
import { transcribeWithQwenAsr } from '../../server/qwenAsrClient.mjs';

describe('transcribeWithQwenAsr', () => {
  it('posts audio to the configured chat completions endpoint as input_audio', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: '画一个红色圆形'
            }
          }
        ]
      })
    });

    const result = await transcribeWithQwenAsr(Buffer.from('audio'), {
      apiKey: 'test-key',
      baseUrl: 'https://example.test/v1',
      model: 'qwen3-asr-flash',
      mimeType: 'audio/webm',
      fetcher
    });

    expect(result).toEqual({
      text: '画一个红色圆形',
      alternatives: ['画一个红色圆形']
    });
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe('https://example.test/v1/chat/completions');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer test-key');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({
      model: 'qwen3-asr-flash',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'input_audio',
              input_audio: {
                data: 'data:audio/webm;base64,YXVkaW8='
              }
            }
          ]
        }
      ],
      stream: false,
      language: 'zh',
      asr_options: {
        enable_itn: false
      }
    });
  });

  it('throws a clear error when the API key is missing', async () => {
    await expect(transcribeWithQwenAsr(Buffer.from('audio'), { apiKey: '' })).rejects.toThrow(
      '缺少 QWEN_ASR_API_KEY 或 QWEN_API_KEY'
    );
  });
});
