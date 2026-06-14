import type { CSSProperties } from 'react';
import { Mic, Radio } from 'lucide-react';

interface VoiceControlProps {
  isSupported: boolean;
  isListening: boolean;
  status: string;
  error: string;
  interimTranscript: string;
  onStart: () => void;
  onStop: () => void;
}

export function VoiceControl({
  isSupported,
  isListening,
  status,
  error,
  interimTranscript,
  onStart,
  onStop
}: VoiceControlProps) {
  const waveBars = Array.from({ length: 24 }, (_, index) => index);
  const controlLabel = isListening ? '停止自动监听' : '启动自动监听';

  const handleToggleListening = () => {
    if (isListening) {
      onStop();
      return;
    }

    onStart();
  };

  return (
    <section className="panel voice-panel" aria-label="Qwen3-ASR 语音识别控制">
      <div className="panel-title-row">
        <h2>Qwen3-ASR 语音识别</h2>
        <span className={`status-pill ${isListening ? 'listening' : 'idle'}`}>
          <Radio size={14} aria-hidden />
          {status}
        </span>
      </div>

      {!isSupported ? (
        <p className="support-warning">当前浏览器不支持麦克风录音。建议使用最新版 Chrome 或 Edge，并允许麦克风权限。</p>
      ) : null}

      <div className="voice-orb-stage">
        <div className={`voice-wave-visual ${isListening ? 'active' : 'idle'}`} aria-label="voice-wave-visual" aria-hidden="true">
          <div className="voice-wave voice-wave-left">
            {waveBars.map((bar) => (
              <span key={`left-${bar}`} style={{ '--bar-index': bar } as CSSProperties} />
            ))}
          </div>
          <div className="voice-wave voice-wave-right">
            {waveBars.map((bar) => (
              <span key={`right-${bar}`} style={{ '--bar-index': bar } as CSSProperties} />
            ))}
          </div>
        </div>

        <button
          type="button"
          className={`voice-orb-button ${isListening ? 'listening' : 'idle'}`}
          onClick={handleToggleListening}
          disabled={!isSupported}
          aria-label={controlLabel}
        >
          <span className="voice-orb-rings" aria-hidden />
          <span className="voice-orb-core">
            <Mic size={46} aria-hidden />
          </span>
        </button>
      </div>

      <div className="voice-prompt-copy">
        <strong>{isListening ? '请说绘制内容' : '点击麦克风开始监听'}</strong>
        <p className="microcopy">
          识别到绘图内容就直接生成；没有绘图内容会反馈识别失败。说完后短暂停顿即可自动识别并绘图。
        </p>
      </div>

      {interimTranscript ? <p className="interim-text">识别中：{interimTranscript}</p> : null}
      {error ? <p className="error-text">{error}</p> : null}
    </section>
  );
}
