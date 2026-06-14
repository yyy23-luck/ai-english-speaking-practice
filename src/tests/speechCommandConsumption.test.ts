import { describe, expect, it } from 'vitest';
import { createSpeechCommandConsumptionState, shouldConsumeSpeechTranscript } from '../core/speechCommandConsumption';

describe('speech command consumption', () => {
  it('consumes a recognized transcript only once until speech input is reset', () => {
    const state = createSpeechCommandConsumptionState();

    expect(shouldConsumeSpeechTranscript(state, '画个圆球')).toBe(true);
    expect(shouldConsumeSpeechTranscript(state, '画个圆球')).toBe(false);
    expect(shouldConsumeSpeechTranscript(state, '')).toBe(false);
    expect(shouldConsumeSpeechTranscript(state, '画个圆球')).toBe(true);
  });

  it('does not re-consume a transcript when unrelated app state changes re-run the effect', () => {
    const state = createSpeechCommandConsumptionState();
    const executed: string[] = [];

    const runSpeechEffect = (transcript: string) => {
      if (shouldConsumeSpeechTranscript(state, transcript)) {
        executed.push(transcript.trim());
      }
    };

    runSpeechEffect('画个圆球');
    runSpeechEffect('画个圆球');
    runSpeechEffect('画个圆球');

    expect(executed).toEqual(['画个圆球']);
  });
});
