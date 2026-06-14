export interface VoiceActivityConfig {
  speechThreshold: number;
  minSpeechMs: number;
  silenceMsToCommit: number;
}

export interface VoiceActivityState {
  hasSpeech: boolean;
  speechMs: number;
  silenceMs: number;
}

export function createVoiceActivityState(): VoiceActivityState {
  return {
    hasSpeech: false,
    speechMs: 0,
    silenceMs: 0
  };
}

export function resetVoiceActivityState(state: VoiceActivityState) {
  state.hasSpeech = false;
  state.speechMs = 0;
  state.silenceMs = 0;
}

export function calculateRms(samples: Float32Array): number {
  if (samples.length === 0) {
    return 0;
  }

  let sum = 0;
  for (const sample of samples) {
    sum += sample * sample;
  }

  return Math.sqrt(sum / samples.length);
}

export function trackVoiceActivityFrame(
  state: VoiceActivityState,
  rms: number,
  frameMs: number,
  config: VoiceActivityConfig
): { shouldCommit: boolean } {
  if (rms >= config.speechThreshold) {
    state.speechMs += frameMs;
    state.silenceMs = 0;
    if (state.speechMs >= config.minSpeechMs) {
      state.hasSpeech = true;
    }
    return { shouldCommit: false };
  }

  if (!state.hasSpeech) {
    resetVoiceActivityState(state);
    return { shouldCommit: false };
  }

  state.silenceMs += frameMs;
  if (state.silenceMs < config.silenceMsToCommit) {
    return { shouldCommit: false };
  }

  resetVoiceActivityState(state);
  return { shouldCommit: true };
}
