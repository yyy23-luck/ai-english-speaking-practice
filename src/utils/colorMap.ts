export interface ColorDefinition {
  value: string;
  label: string;
  css: string;
  keywords: string[];
}

export const colorDefinitions: ColorDefinition[] = [
  { value: 'red', label: '红色', css: '#ef4444', keywords: ['红色', '红的', '红', '红圈圈', '红圈'] },
  { value: 'blue', label: '蓝色', css: '#2563eb', keywords: ['蓝色', '蓝的', '蓝'] },
  { value: 'green', label: '绿色', css: '#16a34a', keywords: ['绿色', '绿的', '绿'] },
  { value: 'yellow', label: '黄色', css: '#facc15', keywords: ['黄色', '黄的', '黄'] },
  { value: 'black', label: '黑色', css: '#111827', keywords: ['黑色', '黑的', '黑', '黑线'] },
  { value: 'white', label: '白色', css: '#ffffff', keywords: ['白色', '白的', '白'] },
  { value: 'purple', label: '紫色', css: '#9333ea', keywords: ['紫色', '紫的', '紫'] },
  { value: 'orange', label: '橙色', css: '#f97316', keywords: ['橙色', '橙的', '橙', '橘色', '橘的', '橘'] },
  { value: 'pink', label: '粉色', css: '#ec4899', keywords: ['粉色', '粉的', '粉红色', '粉红'] },
  { value: 'gray', label: '灰色', css: '#6b7280', keywords: ['灰色', '灰的', '灰'] }
];

export const colorMap = colorDefinitions.reduce<Record<string, string>>((map, color) => {
  color.keywords.forEach((keyword) => {
    map[keyword] = color.value;
  });
  return map;
}, {});

export function parseColorKeyword(text: string): string | undefined {
  return colorDefinitions.find((color) => color.keywords.some((keyword) => text.includes(keyword)))?.value;
}

export function colorToCss(color: string | undefined): string {
  if (!color) {
    return '#111827';
  }

  return colorDefinitions.find((definition) => definition.value === color)?.css ?? color;
}

export function colorToChinese(color: string | undefined): string {
  if (!color) {
    return '默认颜色';
  }

  return colorDefinitions.find((definition) => definition.value === color)?.label ?? color;
}
