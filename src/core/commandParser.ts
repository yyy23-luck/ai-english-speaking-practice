import type { Command, ShapeCommandType, SizeKeyword } from '../types/command';
import { parseColorKeyword } from '../utils/colorMap';
import { parsePositionKeyword } from '../utils/positionMap';

export function splitComplexCommand(text: string): string[] {
  const normalized = normalizeText(text);
  if (!normalized) {
    return [];
  }

  return normalized
    .split(/(?:然后|并且|同时|接着|之后|，|,|；|;|再(?=在|画|添加|写|把|删除|删掉|清空|撤销|重做|恢复|选中|选择|保存|导出))/)
    .map((part) => cleanCommandPart(part))
    .filter(Boolean);
}

export function parseSingleCommand(text: string): Command | null {
  const rawText = cleanCommandPart(text);
  if (!rawText) {
    return null;
  }

  if (/(撤销|后退一步|返回上一步|退一步)/.test(rawText)) {
    return { type: 'undo', rawText };
  }

  if (/(重做|恢复上一步|恢复一步|前进一步)/.test(rawText)) {
    return { type: 'redo', rawText };
  }

  if (/(清空画布|清空|全部删除|全删|重新开始)/.test(rawText)) {
    return { type: 'clear', rawText };
  }

  if (/(保存图片|导出图片|保存画布|下载图片|保存SVG|导出SVG|保存矢量图|导出矢量图|矢量图)/i.test(rawText)) {
    return {
      type: 'save',
      format: /svg|矢量/i.test(rawText) ? 'svg' : 'png',
      rawText
    };
  }

  if (/(删除|删掉|删了|去掉|移除)/.test(rawText)) {
    return {
      type: 'delete',
      target: parseTarget(rawText) ?? 'current',
      rawText
    };
  }

  const resizeDirection = parseResizeDirection(rawText);
  if (resizeDirection && !looksLikeDrawCommand(rawText)) {
    return {
      type: 'resize',
      target: parseTarget(rawText) ?? 'current',
      direction: resizeDirection,
      rawText
    };
  }

  if (/(移动|移到|移动到|挪|挪到|放到|放在|移至)/.test(rawText)) {
    return {
      type: 'move',
      target: parseTarget(rawText) ?? 'current',
      direction: parsePositionKeyword(rawText) ?? 'right',
      rawText
    };
  }

  if (/(选中|选择|切换到)/.test(rawText)) {
    return {
      type: 'select',
      target: parseTarget(rawText) ?? parseShape(rawText) ?? 'latest',
      rawText
    };
  }

  if (looksLikeDrawCommand(rawText)) {
    const shape = parseShape(rawText);
    if (!shape) {
      return null;
    }

    return {
      type: 'draw',
      shape,
      color: parseColorKeyword(rawText) ?? defaultColorForShape(shape),
      position: parsePositionKeyword(rawText) ?? 'center',
      size: parseSize(rawText),
      text: shape === 'text' ? parseTextContent(rawText) : undefined,
      rawText
    };
  }

  return null;
}

export function parseCommand(text: string): Command[] {
  return splitComplexCommand(text)
    .map((part) => parseSingleCommand(part))
    .filter((command): command is Command => command !== null);
}

function normalizeText(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, '')
    .replace(/[。！？!？]/g, '')
    .replace(/“|”/g, '"')
    .replace(/‘|’/g, "'");
}

function cleanCommandPart(text: string): string {
  return normalizeText(text).replace(/^(然后|并且|同时|接着|之后|再)+/, '');
}

function looksLikeDrawCommand(text: string): boolean {
  return /(画|绘制|添加|写|输入|加上)/.test(text);
}

function parseShape(text: string): ShapeCommandType | undefined {
  const shapeMatchers: Array<[ShapeCommandType, RegExp]> = [
    ['house', /(房子|房屋|小屋)/],
    ['tree', /(树|大树|小树)/],
    ['sun', /(太阳|阳光)/],
    ['text', /(文字|文本|写|输入)/],
    ['arrow', /(箭头|箭)/],
    ['triangle', /(三角形|三角)/],
    ['rect', /(矩形|长方形|正方形|方形|方块)/],
    ['circle', /(圆形|圆圈|圈圈|圆|圈)/],
    ['line', /(直线|线条|黑线|线)/]
  ];

  return shapeMatchers.find(([, matcher]) => matcher.test(text))?.[0];
}

function parseSize(text: string): SizeKeyword {
  if (/(小一点|小的|小号|小)/.test(text)) {
    return 'small';
  }

  if (/(大一点|大的|大号|大)/.test(text)) {
    return 'large';
  }

  return 'medium';
}

function parseResizeDirection(text: string): 'scale-up' | 'scale-down' | undefined {
  if (/(放大|变大|大一点|变大一点)/.test(text)) {
    return 'scale-up';
  }

  if (/(缩小|变小|小一点|变小一点)/.test(text)) {
    return 'scale-down';
  }

  return undefined;
}

function parseTarget(text: string): string | undefined {
  if (/(刚才|刚刚|刚画|上一个|刚那个|刚刚那个)/.test(text)) {
    return 'latest';
  }

  if (/(它|这个|当前|选中)/.test(text)) {
    return 'current';
  }

  return parseShape(text);
}

function parseTextContent(text: string): string {
  const quoted = text.match(/["'](.+?)["']/)?.[1];
  if (quoted) {
    return quoted;
  }

  const afterTextKeyword = text.match(/(?:添加|加上|写|输入)?(?:文字|文本)(.+)$/)?.[1];
  if (afterTextKeyword) {
    return afterTextKeyword.replace(/^[:：]/, '') || '你好';
  }

  return '你好';
}

function defaultColorForShape(shape: ShapeCommandType): string {
  if (shape === 'sun') {
    return 'yellow';
  }

  if (shape === 'tree') {
    return 'green';
  }

  if (shape === 'text' || shape === 'line' || shape === 'arrow') {
    return 'black';
  }

  return 'red';
}
