import type { PositionKeyword } from '../types/command';

export interface PositionDefinition {
  value: PositionKeyword;
  label: string;
  keywords: string[];
}

export const positionDefinitions: PositionDefinition[] = [
  { value: 'top-left', label: '左上角', keywords: ['左上角', '左上方', '左上'] },
  { value: 'top-right', label: '右上角', keywords: ['右上角', '右上方', '右上'] },
  { value: 'bottom-left', label: '左下角', keywords: ['左下角', '左下方', '左下'] },
  { value: 'bottom-right', label: '右下角', keywords: ['右下角', '右下方', '右下'] },
  { value: 'center', label: '中间', keywords: ['正中间', '画布中央', '画布中间', '中央', '中心', '中间'] },
  { value: 'left', label: '左边', keywords: ['左边', '左侧', '往左', '向左'] },
  { value: 'right', label: '右边', keywords: ['右边', '右侧', '往右', '向右'] },
  { value: 'top', label: '上方', keywords: ['上方', '上边', '顶部', '向上', '往上'] },
  { value: 'bottom', label: '下方', keywords: ['下方', '下边', '底部', '向下', '往下'] },
  { value: 'random', label: '随机位置', keywords: ['随机位置', '随机'] }
];

export const positionMap = positionDefinitions.reduce<Record<string, PositionKeyword>>((map, position) => {
  position.keywords.forEach((keyword) => {
    map[keyword] = position.value;
  });
  return map;
}, {});

export function parsePositionKeyword(text: string): PositionKeyword | undefined {
  return positionDefinitions.find((position) =>
    position.keywords.some((keyword) => text.includes(keyword))
  )?.value;
}

export function positionToChinese(position: PositionKeyword | undefined): string {
  if (!position) {
    return '默认位置';
  }

  return positionDefinitions.find((definition) => definition.value === position)?.label ?? position;
}
