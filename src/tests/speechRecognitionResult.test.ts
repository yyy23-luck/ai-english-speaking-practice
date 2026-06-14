import { describe, expect, it } from 'vitest';
import { extractSpeechRecognitionText } from '../core/speechRecognitionResult';

describe('extractSpeechRecognitionText', () => {
  it('collects final text and multiple alternatives from Web Speech results', () => {
    const result = {
      isFinal: true,
      length: 3,
      0: { transcript: '画一个红色原型' },
      1: { transcript: '画一个红色圆形' },
      2: { transcript: '画一个红色圆型' }
    };

    expect(
      extractSpeechRecognitionText({
        resultIndex: 0,
        results: [result]
      })
    ).toEqual({
      finalText: '画一个红色原型',
      interimText: '',
      alternatives: ['画一个红色原型', '画一个红色圆形', '画一个红色圆型']
    });
  });

  it('keeps interim text separate from final alternatives', () => {
    const finalResult = {
      isFinal: true,
      length: 2,
      0: { transcript: '画房子' },
      1: { transcript: '画房子' }
    };
    const interimResult = {
      isFinal: false,
      length: 2,
      0: { transcript: '旁边画树' },
      1: { transcript: '旁边画数' }
    };

    expect(
      extractSpeechRecognitionText({
        resultIndex: 0,
        results: [finalResult, interimResult]
      })
    ).toEqual({
      finalText: '画房子',
      interimText: '旁边画树',
      alternatives: ['画房子']
    });
  });
});
