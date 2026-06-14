import { describe, expect, it } from 'vitest';
import { createVoiceActivityState, trackVoiceActivityFrame } from '../core/voiceActivity';

describe('voice activity tracking', () => {
  it('commits one segment after speech followed by enough silence', () => {
    const state = createVoiceActivityState();
    const config = {
      speechThreshold: 0.02,
      minSpeechMs: 240,
      silenceMsToCommit: 1_000
    };

    expect(trackVoiceActivityFrame(state, 0.01, 120, config).shouldCommit).toBe(false);
    expect(trackVoiceActivityFrame(state, 0.04, 120, config).shouldCommit).toBe(false);
    expect(trackVoiceActivityFrame(state, 0.04, 120, config).shouldCommit).toBe(false);
    expect(trackVoiceActivityFrame(state, 0.01, 960, config).shouldCommit).toBe(false);
    expect(trackVoiceActivityFrame(state, 0.01, 80, config).shouldCommit).toBe(true);
    expect(state.hasSpeech).toBe(false);
    expect(state.speechMs).toBe(0);
    expect(state.silenceMs).toBe(0);
  });

  it('ignores short noise bursts', () => {
    const state = createVoiceActivityState();
    const config = {
      speechThreshold: 0.02,
      minSpeechMs: 240,
      silenceMsToCommit: 1_000
    };

    expect(trackVoiceActivityFrame(state, 0.04, 80, config).shouldCommit).toBe(false);
    expect(trackVoiceActivityFrame(state, 0.01, 1_200, config).shouldCommit).toBe(false);
    expect(state.hasSpeech).toBe(false);
  });
});
