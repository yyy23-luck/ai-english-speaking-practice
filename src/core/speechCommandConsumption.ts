export interface SpeechCommandConsumptionState {
  lastConsumedTranscript: string;
  isArmedForTranscript: boolean;
}

export function createSpeechCommandConsumptionState(): SpeechCommandConsumptionState {
  return {
    lastConsumedTranscript: '',
    isArmedForTranscript: true
  };
}

export function shouldConsumeSpeechTranscript(state: SpeechCommandConsumptionState, transcript: string): boolean {
  const normalizedTranscript = transcript.trim();

  if (!normalizedTranscript) {
    state.isArmedForTranscript = true;
    return false;
  }

  if (!state.isArmedForTranscript && state.lastConsumedTranscript === normalizedTranscript) {
    return false;
  }

  state.lastConsumedTranscript = normalizedTranscript;
  state.isArmedForTranscript = false;
  return true;
}
