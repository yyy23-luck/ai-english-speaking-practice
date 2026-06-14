const examples = [
  '画一个红色圆形',
  '在画布中央画一个蓝色矩形',
  '画一条黑色直线',
  '添加文字“你好”',
  '画一个房子，旁边画一棵树，右上角画一个太阳',
  '画一排三个不同颜色的气球',
  '左下角写你好，右边画一个蓝色矩形',
  '画一幅有太阳、房子、树和文字你好的小场景',
  '删除刚才那个图形',
  '撤销上一步',
  '恢复上一步',
  '清空画布',
  '保存图片',
  '导出 SVG',
  '保存矢量图'
];

export function HelpPanel() {
  return (
    <section className="panel help-panel" aria-label="帮助面板">
      <h2>可用语音指令示例</h2>
      <ul className="help-list">
        {examples.map((example) => (
          <li key={example}>{example}</li>
        ))}
      </ul>
    </section>
  );
}
