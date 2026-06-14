import { describe, expect, it } from 'vitest';
import { encodeWav } from '../core/wavEncoder';

describe('encodeWav', () => {
  it('encodes mono PCM samples as a standard audio/wav blob', async () => {
    const wav = encodeWav({
      samples: new Float32Array([-1, 0, 1]),
      sampleRate: 16_000
    });

    expect(wav.type).toBe('audio/wav');
    expect(wav.size).toBe(50);

    const view = new DataView(await wav.arrayBuffer());
    expect(readAscii(view, 0, 4)).toBe('RIFF');
    expect(readAscii(view, 8, 4)).toBe('WAVE');
    expect(readAscii(view, 12, 4)).toBe('fmt ');
    expect(view.getUint16(20, true)).toBe(1);
    expect(view.getUint16(22, true)).toBe(1);
    expect(view.getUint32(24, true)).toBe(16_000);
    expect(readAscii(view, 36, 4)).toBe('data');
    expect(view.getUint32(40, true)).toBe(6);
    expect(view.getInt16(44, true)).toBe(-32768);
    expect(view.getInt16(46, true)).toBe(0);
    expect(view.getInt16(48, true)).toBe(32767);
  });
});

function readAscii(view: DataView, offset: number, length: number): string {
  let text = '';
  for (let index = 0; index < length; index += 1) {
    text += String.fromCharCode(view.getUint8(offset + index));
  }
  return text;
}
