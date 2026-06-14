const DEFAULT_QWEN_ASR_BASE_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1';
const DEFAULT_QWEN_ASR_MODEL = 'qwen3-asr-flash';

export async function transcribeWithQwenAsr(audioBuffer, options = {}) {
  const apiKey = options.apiKey ?? process.env.QWEN_ASR_API_KEY ?? process.env.QWEN_API_KEY;
  if (!apiKey) {
    throw new Error('缺少 QWEN_ASR_API_KEY 或 QWEN_API_KEY');
  }

  const baseUrl = options.baseUrl ?? process.env.QWEN_ASR_BASE_URL ?? DEFAULT_QWEN_ASR_BASE_URL;
  const model = options.model ?? process.env.QWEN_ASR_MODEL ?? DEFAULT_QWEN_ASR_MODEL;
  const mimeType = options.mimeType ?? 'audio/webm';
  const fetcher = options.fetcher ?? fetch;

  const response = await fetcher(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'input_audio',
              input_audio: {
                data: toAudioDataUrl(audioBuffer, mimeType)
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
    })
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error?.message || `Qwen3-ASR 语音识别请求失败：${response.status}`);
  }

  const text = normalizeTextContent(payload?.choices?.[0]?.message?.content || payload?.text);
  const alternatives = Array.isArray(payload.alternatives)
    ? payload.alternatives.filter((item) => typeof item === 'string').map((item) => item.trim()).filter(Boolean).slice(0, 5)
    : text
      ? [text]
      : [];

  return { text, alternatives };
}

function toAudioDataUrl(audioBuffer, mimeType) {
  return `data:${mimeType};base64,${toBuffer(audioBuffer).toString('base64')}`;
}

function toBuffer(input) {
  if (Buffer.isBuffer(input)) {
    return input;
  }

  if (input instanceof ArrayBuffer) {
    return Buffer.from(input);
  }

  if (ArrayBuffer.isView(input)) {
    return Buffer.from(input.buffer, input.byteOffset, input.byteLength);
  }

  return Buffer.from(input);
}

function normalizeTextContent(content) {
  if (typeof content === 'string') {
    return content.trim();
  }

  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === 'string') {
          return item;
        }
        if (typeof item?.text === 'string') {
          return item.text;
        }
        return '';
      })
      .join('')
      .trim();
  }

  return '';
}
