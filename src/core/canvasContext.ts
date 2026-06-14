import type { CanvasContext, CanvasObjectGroupContextItem, CanvasShapeContextItem } from '../types/drawingPlan';
import type { Shape } from '../types/shape';
import { getShapeBounds } from './drawingEngine';
import { getShapeColorName, getShapeDisplayName, getShapeTypeName } from './shapeNames';

export function buildCanvasContext(shapes: Shape[], currentShapeId: string | null): CanvasContext {
  const typeCounts = new Map<Shape['type'], number>();
  const contextShapes = shapes.map((shape) => {
    const nextIndex = (typeCounts.get(shape.type) ?? 0) + 1;
    typeCounts.set(shape.type, nextIndex);
    return shapeToContextItem(shape, nextIndex);
  });
  const groups = buildObjectGroups(contextShapes);

  return {
    currentShapeId,
    shapeCount: shapes.length,
    shapes: contextShapes,
    ...(groups.length > 0 ? { groups } : {})
  };
}

function shapeToContextItem(shape: Shape, index: number): CanvasShapeContextItem {
  const shapeBounds = getShapeBounds(shape);
  const bounds = {
    left: round(shapeBounds.x),
    top: round(shapeBounds.y),
    right: round(shapeBounds.x + shapeBounds.width),
    bottom: round(shapeBounds.y + shapeBounds.height)
  };

  return {
    id: shape.id,
    name: getShapeDisplayName(shape, index),
    ...(shape.objectName ? { objectName: shape.objectName } : {}),
    ...(shape.groupId ? { groupId: shape.groupId } : {}),
    type: shape.type,
    typeName: getShapeTypeName(shape.type),
    color: shape.color,
    colorName: getShapeColorName(shape.color),
    x: round(shape.x),
    y: round(shape.y),
    width: round(shapeBounds.width),
    height: round(shapeBounds.height),
    bounds
  };
}

function buildObjectGroups(shapes: CanvasShapeContextItem[]): CanvasObjectGroupContextItem[] {
  const groupMap = new Map<string, CanvasShapeContextItem[]>();

  shapes.forEach((shape) => {
    if (!shape.groupId) {
      return;
    }
    groupMap.set(shape.groupId, [...(groupMap.get(shape.groupId) ?? []), shape]);
  });

  return Array.from(groupMap.entries()).map(([id, groupShapes]) => {
    const left = Math.min(...groupShapes.map((shape) => shape.bounds.left));
    const top = Math.min(...groupShapes.map((shape) => shape.bounds.top));
    const right = Math.max(...groupShapes.map((shape) => shape.bounds.right));
    const bottom = Math.max(...groupShapes.map((shape) => shape.bounds.bottom));
    const objectName = groupShapes.find((shape) => shape.objectName)?.objectName;

    return {
      id,
      name: objectName ?? id,
      ...(objectName ? { objectName } : {}),
      shapeIds: groupShapes.map((shape) => shape.id),
      x: round((left + right) / 2),
      y: round((top + bottom) / 2),
      width: round(right - left),
      height: round(bottom - top),
      bounds: {
        left: round(left),
        top: round(top),
        right: round(right),
        bottom: round(bottom)
      }
    };
  });
}

function round(value: number): number {
  return Number(value.toFixed(2));
}
