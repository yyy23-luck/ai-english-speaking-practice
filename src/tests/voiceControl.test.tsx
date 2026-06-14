import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { VoiceControl } from '../components/VoiceControl';

describe('VoiceControl', () => {
  it('shows idle wave state and starts listening from the central control', () => {
    const onStart = vi.fn();
    const onStop = vi.fn();

    const markup = renderToStaticMarkup(
      <VoiceControl
        isSupported
        isListening={false}
        status="未开启"
        error=""
        interimTranscript=""
        onStart={onStart}
        onStop={onStop}
      />
    );

    expect(markup).toContain('aria-label="voice-wave-visual"');
    expect(markup).toContain('voice-wave-visual idle');
    expect(markup).toContain('aria-label="启动自动监听"');
    expect(markup).not.toContain('voice-wave-visual active');
    expect(onStop).not.toHaveBeenCalled();
    expect(onStart).not.toHaveBeenCalled();
  });

  it('shows active wave state and stops listening from the central control', () => {
    const onStart = vi.fn();
    const onStop = vi.fn();

    const markup = renderToStaticMarkup(
      <VoiceControl
        isSupported
        isListening
        status="正在录音"
        error=""
        interimTranscript=""
        onStart={onStart}
        onStop={onStop}
      />
    );

    expect(markup).toContain('aria-label="voice-wave-visual"');
    expect(markup).toContain('voice-wave-visual active');
    expect(markup).toContain('aria-label="停止自动监听"');
    expect(onStart).not.toHaveBeenCalled();
    expect(onStop).not.toHaveBeenCalled();
  });
});
