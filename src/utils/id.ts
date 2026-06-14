import type { Shape, ShapeType } from '../types/shape';

const shapePrefixes: Record<ShapeType, string> = {
  circle: 'circle',
  rect: 'rect',
  triangle: 'triangle',
  line: 'line',
  arrow: 'arrow',
  text: 'text',
  sun: 'sun',
  house: 'house',
  tree: 'tree',
  ellipse: 'ellipse',
  polygon: 'polygon',
  path: 'path'
};

export function createShapeId(type: ShapeType, existingShapes: Shape[]): string {
  const prefix = shapePrefixes[type];
  const maxIndex = existingShapes.reduce((max, shape) => {
    const match = shape.id.match(new RegExp(`^${prefix}-(\\d+)$`));
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);

  return `${prefix}-${maxIndex + 1}`;
}

export function createLogId(): string {
  return `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
