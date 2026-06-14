export interface QwenAsrOptions {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  mimeType?: string;
  fetcher?: typeof fetch;
}

export interface QwenAsrTranscript {
  text: string;
  alternatives: string[];
}

export function transcribeWithQwenAsr(
  audioBuffer: Buffer | ArrayBuffer | ArrayBufferView | string,
  options?: QwenAsrOptions
): Promise<QwenAsrTranscript>;
