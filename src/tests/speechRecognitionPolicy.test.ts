import { describe, expect, it } from 'vitest';
import { getSpeechErrorMessage, shouldAutoRestartAfterError } from '../core/speechRecognitionPolicy';

describe('speechRecognitionPolicy', () => {
  it('keeps listening after a no-speech timeout', () => {
    expect(shouldAutoRestartAfterError('no-speech')).toBe(true);
    expect(getSpeechErrorMessage('no-speech')).toBe('暂时没有检测到声音，正在继续监听');
  });

  it('does not restart for fatal microphone or service errors', () => {
    expect(shouldAutoRestartAfterError('not-allowed')).toBe(false);
    expect(shouldAutoRestartAfterError('audio-capture')).toBe(false);
    expect(shouldAutoRestartAfterError('network')).toBe(false);
  });
});
