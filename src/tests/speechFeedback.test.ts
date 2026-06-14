import { describe, expect, it } from 'vitest';
import { shouldSpeakExecutionResult } from '../core/speechFeedback';

describe('speech feedback policy', () => {
  it('does not automatically speak execution results', () => {
    expect(shouldSpeakExecutionResult()).toBe(false);
  });
});
