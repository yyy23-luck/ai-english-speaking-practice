const allowedShapes = new Set(['circle', 'rect', 'triangle', 'line', 'arrow', 'text', 'sun', 'house', 'tree', 'ellipse', 'polygon', 'path']);
const allowedColors = new Set(['red', 'blue', 'green', 'yellow', 'black', 'white', 'purple', 'orange', 'pink', 'gray']);
const allowedActions = new Set(['clear', 'undo', 'redo', 'save', 'delete', 'move', 'select', 'resize']);
const allowedFormats = new Set(['png', 'svg']);
const allowedResizeDirections = new Set(['scale-up', 'scale-down']);
const hexColorPattern = /^#[0-9a-f]{6}$/i;

export function normalizeDrawingPlanFromModelContent(content, canvas, fallbackText = '') {
  const parsed = parseModelJson(content);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      intentSummary: '未能解析用户意图',
      shapes: [],
      actions: []
    };
  }

  return normalizeDrawingPlan(parsed, canvas, fallbackText);
}

export function normalizeDrawingPlan(input, canvas, fallbackText = '') {
  const intentSummary =
    typeof input.intentSummary === 'string' && input.intentSummary.trim()
      ? input.intentSummary.trim().slice(0, 120)
      : String(fallbackText || '').trim().slice(0, 120);

  const shapes = Array.isArray(input.shapes)
    ? input.shapes.map((shape) => normalizeShape(shape, canvas)).filter(Boolean)
    : [];

  const actions = Array.isArray(input.actions)
    ? input.actions.map((action) => normalizeAction(action, canvas)).filter(Boolean)
    : [];

  return { intentSummary, shapes, actions };
}

function normalizeShape(input, canvas) {
  if (!input || typeof input !== 'object' || typeof input.type !== 'string' || !allowedShapes.has(input.type)) {
    return null;
  }

  const shape = {
    type: input.type,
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
  if (typeof input.width === 'number') {
    shape.width = clampNumber(input.width, 10, Math.max(20, canvas.width), 100);
  }
  if (typeof input.height === 'number') {
    shape.height = clampNumber(input.height, 10, Math.max(20, canvas.height), 80);
  }
  if (typeof input.radius === 'number') {
    shape.radius = clampNumber(input.radius, 5, Math.min(canvas.width, canvas.height) / 2, 40);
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

  return shape;
}

function normalizePaint(value) {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();
  if (trimmed === 'none' || allowedColors.has(trimmed) || hexColorPattern.test(trimmed)) {
    return trimmed;
  }

  const match = trimmed.match(/^linear-gradient\(\s*([^,()]+)\s*,\s*([^,()]+)\s*\)$/i);
  if (!match) {
    return undefined;
  }

  const from = normalizePaintStop(match[1]);
  const to = normalizePaintStop(match[2]);
  return from && to ? `linear-gradient(${from},${to})` : undefined;
}

function normalizePaintStop(value) {
  const trimmed = String(value ?? '').trim();
  return allowedColors.has(trimmed) || hexColorPattern.test(trimmed) ? trimmed : undefined;
}

function normalizePoints(input, canvas) {
  return input
    .filter((point) => Array.isArray(point) && point.length >= 2)
    .map(([x, y]) => [
      clampNumber(x, 0, canvas.width, canvas.width / 2),
      clampNumber(y, 0, canvas.height, canvas.height / 2)
    ])
    .slice(0, 48);
}

function normalizeAction(input, canvas) {
  if (!input || typeof input !== 'object' || typeof input.type !== 'string' || !allowedActions.has(input.type)) {
    return null;
  }

  const action = { type: input.type };
  if (typeof input.target === 'string' && input.target.trim()) {
    action.target = input.target.trim().slice(0, 40);
  }
  if (action.type === 'save') {
    action.format = typeof input.format === 'string' && allowedFormats.has(input.format) ? input.format : 'png';
  }
  if (action.type === 'move') {
    action.x = clampNumber(input.x, 0, canvas.width, canvas.width / 2);
    action.y = clampNumber(input.y, 0, canvas.height, canvas.height / 2);
  }
  if (action.type === 'resize') {
    if (typeof input.scale === 'number') {
      action.scale = clampNumber(input.scale, 0.35, 3, 1);
    }
    if (typeof input.direction === 'string' && allowedResizeDirections.has(input.direction)) {
      action.direction = input.direction;
    }
  }

  return action;
}

function parseModelJson(content) {
  const cleaned = String(content ?? '')
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const objectMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!objectMatch) {
      return null;
    }

    try {
      return JSON.parse(objectMatch[0]);
    } catch {
      return null;
    }
  }
}

function clampNumber(value, min, max, fallback) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, Number(value.toFixed(2))));
}

function normalizeOptionalText(value, maxLength) {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}
