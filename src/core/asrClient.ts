type Fetcher = typeof fetch;

export interface AsrTranscript {
  text: string;
  alternatives: string[];
}

interface AsrResponse {
  text?: string;
  alternatives?: unknown;
  error?: string;
}

export async function transcribeAudio(audioBlob: Blob, fetcher: Fetcher = fetch): Promise<AsrTranscript> {
  const response = await fetcher('/api/asr/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': audioBlob.type || 'application/octet-stream' },
    body: audioBlob
  });

  const payload = (await response.json().catch(() => ({}))) as AsrResponse;
  if (!response.ok) {
    throw new Error(payload.error || 'Qwen3-ASR 语音识别失败');
  }

  const text = typeof payload.text === 'string' ? payload.text.trim() : '';
  const alternatives = Array.isArray(payload.alternatives)
    ? payload.alternatives.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
    : text
      ? [text]
      : [];

  if (!text && alternatives.length === 0) {
    throw new Error('没有识别到有效语音，请靠近麦克风后重试');
  }

  return { text, alternatives };
}
