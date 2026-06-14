import type { Shape } from '../types/shape';

export const shapeTypeNames: Partial<Record<Shape['type'], string>> = {
  circle: '圆形',
  rect: '矩形',
  triangle: '三角形',
  line: '直线',
  arrow: '箭头',
  text: '文字',
  sun: '太阳',
  house: '房子',
  tree: '树'
};

export const shapeColorNames: Record<string, string> = {
  red: '红色',
  blue: '蓝色',
  green: '绿色',
  yellow: '黄色',
  black: '黑色',
  white: '白色',
  purple: '紫色',
  orange: '橙色',
  pink: '粉色',
  gray: '灰色'
};

export function createShapeDisplayName(shape: Pick<Shape, 'type' | 'color'>, existingShapes: Shape[]): string {
  const sameTypeCount = existingShapes.filter((existingShape) => existingShape.type === shape.type).length;
  return `${getShapeColorName(shape.color)}${getShapeTypeName(shape.type)}${sameTypeCount + 1}`;
}

export function getShapeDisplayName(shape: Shape, sameTypeIndex: number): string {
  return shape.name?.trim() || `${getShapeColorName(shape.color)}${getShapeTypeName(shape.type)}${sameTypeIndex}`;
}

export function getShapeTypeName(type: Shape['type']): string {
  return shapeTypeNames[type] ?? type;
}

export function getShapeColorName(color: string): string {
  return shapeColorNames[color] ?? color;
}
