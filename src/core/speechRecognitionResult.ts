export interface SpeechAlternativeLike {
  transcript: string;
}

export interface SpeechResultLike {
  isFinal: boolean;
  length?: number;
  [index: number]: SpeechAlternativeLike | undefined;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechResultLike[];
}

export interface ExtractedSpeechText {
  finalText: string;
  interimText: string;
  alternatives: string[];
}

export function extractSpeechRecognitionText(event: SpeechRecognitionEventLike): ExtractedSpeechText {
  let finalText = '';
  let interimText = '';
  const alternatives: string[] = [];

  for (let index = event.resultIndex; index < event.results.length; index += 1) {
    const result = event.results[index];
    const primaryText = result[0]?.transcript ?? '';

    if (result.isFinal) {
      finalText += primaryText;
      collectAlternatives(result).forEach((text) => {
        if (!alternatives.includes(text)) {
          alternatives.push(text);
        }
      });
    } else {
      interimText += primaryText;
    }
  }

  return {
    finalText: finalText.trim(),
    interimText: interimText.trim(),
    alternatives
  };
}

function collectAlternatives(result: SpeechResultLike): string[] {
  const count = typeof result.length === 'number' ? result.length : 1;
  const alternatives: string[] = [];

  for (let index = 0; index < count; index += 1) {
    const text = result[index]?.transcript?.trim();
    if (text && !alternatives.includes(text)) {
      alternatives.push(text);
    }
  }

  return alternatives;
}
