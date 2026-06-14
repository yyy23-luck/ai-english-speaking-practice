export function shouldAutoRestartAfterError(error: string): boolean {
  return error === 'no-speech';
}

export function getSpeechErrorMessage(error: string): string {
  const messages: Record<string, string> = {
    'not-allowed': '麦克风权限被拒绝，请允许浏览器访问麦克风',
    'no-speech': '暂时没有检测到声音，正在继续监听',
    'audio-capture': '没有可用的麦克风设备，请检查系统输入设备',
    network: '语音识别网络服务不可用，请稍后重试',
    aborted: '语音识别已中止'
  };

  return messages[error] ?? `语音识别错误：${error}`;
}
