import type { CommandLogEntry } from '../types/command';

interface CommandPanelProps {
  transcript: string;
  intentSummary: string;
  result: string;
  logs: CommandLogEntry[];
}

export function CommandPanel({ transcript, intentSummary, result, logs }: CommandPanelProps) {
  return (
    <section className="panel command-panel" aria-label="指令信息">
      <h2>指令面板</h2>

      <div className="info-block">
        <span className="info-label">最近识别文本</span>
        <p>{transcript || '等待语音输入'}</p>
      </div>

      <div className="info-block">
        <span className="info-label">用户意图解析</span>
        <p>{intentSummary || '等待千问解析用户绘图意图'}</p>
      </div>

      <div className="info-block result-block">
        <span className="info-label">执行结果</span>
        <p>{result || '暂无执行结果'}</p>
      </div>

      <div className="log-list" aria-label="指令日志区域">
        {logs.length === 0 ? (
          <p className="empty-text">暂无指令日志</p>
        ) : (
          logs.map((log) => (
            <article className="log-card" key={log.id}>
              <div className="log-card-header">
                <strong>{log.commandType}</strong>
                <time>{new Date(log.createdAt).toLocaleTimeString('zh-CN', { hour12: false })}</time>
              </div>
              <p className="log-raw">{log.rawText}</p>
              <p className="log-result">{log.result}</p>
            </article>
          ))
        )}
      </div>
    </section>
  );
}
