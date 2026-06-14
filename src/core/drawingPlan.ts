import type { CanvasSize, DrawingPlan, DrawingPlanAction, PlannedShape } from '../types/drawingPlan';
import type { ResizeDirection, SaveFormat, ShapeCommandType } from '../types/command';
import { normalizePaint } from './paint';

const allowedShapes = new Set<ShapeCommandType>([
  'circle',
  'rect',
  'triangle',
  'line',
  'arrow',
  'text',
  'sun',
  'house',
  'tree',
  'ellipse',
  'polygon',
  'path'
]);
const allowedColors = new Set(['red', 'blue', 'green', 'yellow', 'black', 'white', 'purple', 'orange', 'pink', 'gray']);
const allowedActions = new Set(['clear', 'undo', 'redo', 'save', 'delete', 'move', 'select', 'resize']);
const allowedFormats = new Set<SaveFormat>(['png', 'svg']);
const allowedResizeDirections = new Set<ResizeDirection>(['scale-up', 'scale-down']);

export function normalizeDrawingPlan(input: unknown, canvas: CanvasSize, fallbackText = ''): DrawingPlan {
  const source = isRecord(input) ? input : {};
  const intentSummary =
    typeof source.intentSummary === 'string' && source.intentSummary.trim()
      ? source.intentSummary.trim().slice(0, 120)
      : fallbackText.trim().slice(0, 120);

  const shapes = Array.isArray(source.shapes)
    ? source.shapes.map((shape) => normalizeShape(shape, canvas)).filter((shape): shape is PlannedShape => Boolean(shape))
    : [];

  const actions = Array.isArray(source.actions)
    ? source.actions.map((action) => normalizeAction(action, canvas)).filter((action): action is DrawingPlanAction => Boolean(action))
    : [];

  return {
    intentSummary,
    shapes,
    actions
  };
}

function normalizeShape(input: unknown, canvas: CanvasSize): PlannedShape | null {
  if (!isRecord(input) || typeof input.type !== 'string' || !allowedShapes.has(input.type as ShapeCommandType)) {
    return null;
  }

  const shape: PlannedShape = {
    type: input.type as ShapeCommandType,
    x: clampNumber(input.x, 0, canvas.width, canvas.width / 2),
    y: clampNumber(input.y, 0, canvas.height, canvas.height / 2),
    color: typeof input.color === 'string' && allowedColors.has(input.color) ? input.color : 'black',
    scale: clampNumber(input.scale, 0.35, 3, 1)
  };

  const objectName = normalizeOptionalText(input.objectName, 40);
  if (objectName) {
    shape.objectName = objectName;
  }
  const groupId = normalizeOptionalText(input.groupId, 64);
  if (groupId) {
    shape.groupId = groupId;
  }
  if (typeof input.text === 'string') {
    shape.text = input.text.slice(0, 80);
  }
  const fill = normalizePaint(input.fill);
  if (fill) {
    shape.fill = fill;
  }
  const stroke = normalizePaint(input.stroke);
  if (stroke) {
    shape.stroke = stroke;
  }
  if (typeof input.strokeWidth === 'number') {
    shape.strokeWidth = clampNumber(input.strokeWidth, 0, 30, 2);
  }
  if (typeof input.opacity === 'number') {
    shape.opacity = clampNumber(input.opacity, 0.05, 1, 1);
  }
  if (typeof input.rotation === 'number') {
    shape.rotation = clampNumber(input.rotation, -360, 360, 0);
  }
  if (typeof input.layer === 'number') {
    shape.layer = clampNumber(input.layer, -20, 20, 0);
  }
  if (typeof input.shadow === 'boolean') {
    shape.shadow = input.shadow;
  }
  if (Array.isArray(input.points)) {
    shape.points = normalizePoints(input.points, canvas);
  }
  if (typeof input.curve === 'boolean') {
    shape.curve = input.curve;
  }

  const maxWidth = Math.max(20, canvas.width);
  const maxHeight = Math.max(20, canvas.height);
  if (typeof input.width === 'number') {
    shape.width = clampNumber(input.width, 10, maxWidth, 100);
  }
  if (typeof input.height === 'number') {
    shape.height = clampNumber(input.height, 10, maxHeight, 80);
  }
  if (typeof input.radius === 'number') {
    shape.radius = clampNumber(input.radius, 5, Math.min(canvas.width, canvas.height) / 2, 40);
  }

  return shape;
}

function normalizePoints(input: unknown[], canvas: CanvasSize): [number, number][] {
  return input
    .filter((point): point is [unknown, unknown] => Array.isArray(point) && point.length >= 2)
    .map(([x, y]) => [
      clampNumber(x, 0, canvas.width, canvas.width / 2),
      clampNumber(y, 0, canvas.height, canvas.height / 2)
    ] as [number, number])
    .slice(0, 48);
}

function normalizeAction(input: unknown, canvas: CanvasSize): DrawingPlanAction | null {
  if (!isRecord(input) || typeof input.type !== 'string' || !allowedActions.has(input.type)) {
    return null;
  }

  const action: DrawingPlanAction = { type: input.type as DrawingPlanAction['type'] };

  if (typeof input.target === 'string' && input.target.trim()) {
    action.target = input.target.trim().slice(0, 40);
  }

  if (action.type === 'save') {
    action.format = typeof input.format === 'string' && allowedFormats.has(input.format as SaveFormat) ? (input.format as SaveFormat) : 'png';
  }

  if (action.type === 'move') {
    action.x = clampNumber(input.x, 0, canvas.width, canvas.width / 2);
    action.y = clampNumber(input.y, 0, canvas.height, canvas.height / 2);
  }

  if (action.type === 'resize') {
    if (typeof input.scale === 'number') {
      action.scale = clampNumber(input.scale, 0.35, 3, 1);
    }
    if (typeof input.direction === 'string' && allowedResizeDirections.has(input.direction as ResizeDirection)) {
      action.direction = input.direction as ResizeDirection;
    }
  }

  return action;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, Number(value.toFixed(2))));
}

function normalizeOptionalText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}
