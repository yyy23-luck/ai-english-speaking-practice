import type { Shape, ShapeBounds } from '../types/shape';
import { parseLinearGradient, paintToCss } from './paint';

export function clearCanvas(ctx: CanvasRenderingContext2D): void {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  drawBoardBackground(ctx, width, height);
}

function drawBoardBackground(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.fillStyle = '#07111f';
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width * 0.5, height * 0.38, 20, width * 0.5, height * 0.38, Math.max(width, height) * 0.72);
  glow.addColorStop(0, 'rgba(45, 212, 191, 0.16)');
  glow.addColorStop(0.42, 'rgba(56, 189, 248, 0.06)');
  glow.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  drawGrid(ctx, width, height, 20, 'rgba(125, 211, 252, 0.08)', 1);
  drawGrid(ctx, width, height, 100, 'rgba(125, 211, 252, 0.12)', 1.25);

  const vignette = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.28, width / 2, height / 2, Math.max(width, height) * 0.72);
  vignette.addColorStop(0, 'rgba(2, 6, 23, 0)');
  vignette.addColorStop(1, 'rgba(2, 6, 23, 0.5)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}

function drawGrid(ctx: CanvasRenderingContext2D, width: number, height: number, step: number, stroke: string, lineWidth: number): void {
  ctx.save();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();

  for (let x = 0.5; x <= width; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }

  for (let y = 0.5; y <= height; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }

  ctx.stroke();
  ctx.restore();
}

export function drawAllShapes(ctx: CanvasRenderingContext2D, shapes: Shape[], currentShapeId?: string | null): void {
  clearCanvas(ctx);

  [...shapes]
    .sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0) || a.createdAt - b.createdAt)
    .forEach((shape) => {
      drawShape(ctx, shape);
    });

  const currentShape = shapes.find((shape) => shape.id === currentShapeId);
  if (currentShape) {
    drawSelection(ctx, currentShape);
  }
}

export function drawShape(ctx: CanvasRenderingContext2D, shape: Shape): void {
  ctx.save();
  ctx.translate(shape.x, shape.y);
  if (shape.rotation) {
    ctx.rotate((shape.rotation * Math.PI) / 180);
  }
  ctx.scale(shape.scale, shape.scale);
  ctx.translate(-shape.x, -shape.y);
  applyCanvasStyle(ctx, shape);

  switch (shape.type) {
    case 'circle':
      drawCircle(ctx, shape);
      break;
    case 'rect':
      drawRect(ctx, shape);
      break;
    case 'triangle':
      drawTriangle(ctx, shape);
      break;
    case 'ellipse':
      drawEllipse(ctx, shape);
      break;
    case 'polygon':
      drawPolygon(ctx, shape);
      break;
    case 'path':
      drawPath(ctx, shape);
      break;
    case 'line':
      drawLine(ctx, shape);
      break;
    case 'arrow':
      drawArrow(ctx, shape);
      break;
    case 'text':
      drawText(ctx, shape);
      break;
    case 'house':
      drawHouse(ctx, shape);
      break;
    case 'tree':
      drawTree(ctx, shape);
      break;
    case 'sun':
      drawSun(ctx, shape);
      break;
    default:
      break;
  }

  ctx.restore();
}

export function drawCircle(ctx: CanvasRenderingContext2D, shape: Shape): void {
  ctx.beginPath();
  ctx.arc(shape.x, shape.y, shape.radius ?? 48, 0, Math.PI * 2);
  fillAndStroke(ctx, shape);
}

export function drawRect(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const width = shape.width ?? 120;
  const height = shape.height ?? 80;
  const x = shape.x - width / 2;
  const y = shape.y - height / 2;
  const fill = shape.fill ?? shape.color;
  if (fill !== 'none') {
    ctx.fillStyle = createCanvasFillStyle(ctx, shape);
    ctx.fillRect(x, y, width, height);
  }
  strokeRectIfNeeded(ctx, shape, x, y, width, height);
}

export function drawTriangle(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const width = shape.width ?? 120;
  const height = shape.height ?? 100;
  ctx.beginPath();
  ctx.moveTo(shape.x, shape.y - height / 2);
  ctx.lineTo(shape.x - width / 2, shape.y + height / 2);
  ctx.lineTo(shape.x + width / 2, shape.y + height / 2);
  ctx.closePath();
  fillAndStroke(ctx, shape);
}

export function drawEllipse(ctx: CanvasRenderingContext2D, shape: Shape): void {
  ctx.beginPath();
  ctx.ellipse(shape.x, shape.y, (shape.width ?? 120) / 2, (shape.height ?? 80) / 2, 0, 0, Math.PI * 2);
  fillAndStroke(ctx, shape);
}

export function drawPolygon(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const points = shape.points?.length ? shape.points : defaultPolygonPoints(shape);
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  points.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.closePath();
  fillAndStroke(ctx, shape);
}

export function drawPath(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const points = shape.points?.length ? shape.points : defaultPathPoints(shape);
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  drawPathSegments(ctx, points, Boolean(shape.curve));
  if ((shape.fill ?? 'none') !== 'none') {
    ctx.closePath();
  }
  fillAndStroke(ctx, { ...shape, stroke: shape.stroke ?? shape.color, fill: shape.fill ?? 'none' });
}

export function drawLine(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const width = shape.width ?? 180;
  ctx.beginPath();
  ctx.moveTo(shape.x - width / 2, shape.y);
  ctx.lineTo(shape.x + width / 2, shape.y);
  ctx.strokeStyle = createCanvasStrokeStyle(ctx, shape);
  ctx.lineWidth = shape.strokeWidth ?? shape.height ?? 4;
  ctx.lineCap = 'round';
  ctx.stroke();
}

export function drawArrow(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const width = shape.width ?? 180;
  const startX = shape.x - width / 2;
  const endX = shape.x + width / 2;
  const arrowSize = 18;

  ctx.beginPath();
  ctx.moveTo(startX, shape.y);
  ctx.lineTo(endX, shape.y);
  ctx.strokeStyle = createCanvasStrokeStyle(ctx, shape);
  ctx.lineWidth = shape.strokeWidth ?? shape.height ?? 5;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(endX, shape.y);
  ctx.lineTo(endX - arrowSize, shape.y - arrowSize * 0.65);
  ctx.lineTo(endX - arrowSize, shape.y + arrowSize * 0.65);
  ctx.closePath();
  ctx.fillStyle = createCanvasFillStyle(ctx, shape);
  ctx.fill();
}

export function drawText(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const fontSize = Math.max(22, Math.min(48, (shape.height ?? 44) * 0.8));
  ctx.fillStyle = createCanvasFillStyle(ctx, shape);
  ctx.font = `600 ${fontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shape.text ?? '文字', shape.x, shape.y);
}

export function drawHouse(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const width = shape.width ?? 160;
  const height = shape.height ?? 130;
  const bodyHeight = height * 0.58;
  const roofHeight = height * 0.42;
  const bodyTop = shape.y - height / 2 + roofHeight;
  const bodyLeft = shape.x - width / 2;

  ctx.fillStyle = createCanvasFillStyle(ctx, shape);
  ctx.fillRect(bodyLeft, bodyTop, width, bodyHeight);

  ctx.beginPath();
  ctx.moveTo(shape.x, shape.y - height / 2);
  ctx.lineTo(bodyLeft - width * 0.08, bodyTop);
  ctx.lineTo(bodyLeft + width * 1.08, bodyTop);
  ctx.closePath();
  ctx.fillStyle = '#b45309';
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(shape.x - width * 0.12, bodyTop + bodyHeight * 0.34, width * 0.24, bodyHeight * 0.66);
  ctx.fillStyle = '#93c5fd';
  ctx.fillRect(bodyLeft + width * 0.16, bodyTop + bodyHeight * 0.22, width * 0.2, bodyHeight * 0.22);
  ctx.fillRect(bodyLeft + width * 0.64, bodyTop + bodyHeight * 0.22, width * 0.2, bodyHeight * 0.22);
}

export function drawTree(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const width = shape.width ?? 120;
  const height = shape.height ?? 150;

  ctx.fillStyle = '#8b5a2b';
  ctx.fillRect(shape.x - width * 0.11, shape.y + height * 0.05, width * 0.22, height * 0.42);

  ctx.fillStyle = createCanvasFillStyle(ctx, shape);
  const canopyY = shape.y - height * 0.18;
  [0, -0.25, 0.25].forEach((offset, index) => {
    ctx.beginPath();
    ctx.arc(shape.x + width * offset, canopyY + index * 6, width * 0.28, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function drawSun(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const radius = shape.radius ?? 48;
  ctx.strokeStyle = paintToCss(shape.color);
  ctx.lineWidth = 5;

  for (let i = 0; i < 12; i += 1) {
    const angle = (Math.PI * 2 * i) / 12;
    const startX = shape.x + Math.cos(angle) * (radius + 10);
    const startY = shape.y + Math.sin(angle) * (radius + 10);
    const endX = shape.x + Math.cos(angle) * (radius + 28);
    const endY = shape.y + Math.sin(angle) * (radius + 28);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }

  drawCircle(ctx, shape);
}

export function getShapeBounds(shape: Shape): ShapeBounds {
  const pointBounds = getPointBounds(shape);
  if (pointBounds) {
    return pointBounds;
  }

  const scaledWidth = getBaseWidth(shape) * shape.scale;
  const scaledHeight = getBaseHeight(shape) * shape.scale;

  return {
    x: shape.x - scaledWidth / 2,
    y: shape.y - scaledHeight / 2,
    width: scaledWidth,
    height: scaledHeight
  };
}

function applyCanvasStyle(ctx: CanvasRenderingContext2D, shape: Shape): void {
  ctx.globalAlpha = shape.opacity ?? 1;
  if (shape.shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 8;
  }
}

function fillAndStroke(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const fill = shape.fill ?? shape.color;
  if (fill !== 'none') {
    ctx.fillStyle = createCanvasFillStyle(ctx, shape);
    ctx.fill();
  }
  if (shape.stroke && shape.stroke !== 'none' && (shape.strokeWidth ?? 0) > 0) {
    ctx.strokeStyle = createCanvasStrokeStyle(ctx, shape);
    ctx.lineWidth = shape.strokeWidth ?? 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function strokeRectIfNeeded(ctx: CanvasRenderingContext2D, shape: Shape, x: number, y: number, width: number, height: number): void {
  if (shape.stroke && shape.stroke !== 'none' && (shape.strokeWidth ?? 0) > 0) {
    ctx.strokeStyle = createCanvasStrokeStyle(ctx, shape);
    ctx.lineWidth = shape.strokeWidth ?? 2;
    ctx.strokeRect(x, y, width, height);
  }
}

function createCanvasFillStyle(ctx: CanvasRenderingContext2D, shape: Shape): string | CanvasGradient {
  const fill = shape.fill ?? shape.color;
  return createCanvasPaintStyle(ctx, shape, fill);
}

function createCanvasStrokeStyle(ctx: CanvasRenderingContext2D, shape: Shape): string | CanvasGradient {
  return createCanvasPaintStyle(ctx, shape, shape.stroke ?? shape.color);
}

function createCanvasPaintStyle(ctx: CanvasRenderingContext2D, shape: Shape, paint: string): string | CanvasGradient {
  const gradientPaint = parseLinearGradient(paint);
  if (gradientPaint) {
    const bounds = getShapeBounds(shape);
    const gradient = ctx.createLinearGradient(bounds.x, bounds.y, bounds.x, bounds.y + bounds.height);
    gradient.addColorStop(0, paintToCss(gradientPaint.from));
    gradient.addColorStop(1, paintToCss(gradientPaint.to));
    return gradient;
  }

  if (paint === 'none' || paint.startsWith('#')) {
    return paintToCss(paint);
  }

  const polished = polishedGradientStopsForPaint(paint);
  if (!polished) {
    return paintToCss(paint);
  }

  const bounds = getShapeBounds(shape);
  const gradient = ctx.createLinearGradient(bounds.x, bounds.y, bounds.x, bounds.y + bounds.height);
  gradient.addColorStop(0, polished.from);
  gradient.addColorStop(1, polished.to);
  return gradient;
}

function polishedGradientStopsForPaint(paint: string): { from: string; to: string } | null {
  const gradients: Record<string, { from: string; to: string }> = {
    red: { from: '#fca5a5', to: '#dc2626' },
    blue: { from: '#93c5fd', to: '#1d4ed8' },
    green: { from: '#86efac', to: '#15803d' },
    yellow: { from: '#fde68a', to: '#ca8a04' },
    black: { from: '#64748b', to: '#020617' },
    white: { from: '#ffffff', to: '#dbeafe' },
    purple: { from: '#d8b4fe', to: '#7e22ce' },
    orange: { from: '#fdba74', to: '#ea580c' },
    pink: { from: '#f9a8d4', to: '#db2777' },
    gray: { from: '#d1d5db', to: '#475569' }
  };

  return gradients[paint] ?? null;
}

function drawPathSegments(ctx: CanvasRenderingContext2D, points: [number, number][], curve: boolean): void {
  if (!curve || points.length < 3) {
    points.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
    return;
  }

  for (let index = 1; index < points.length - 1; index += 1) {
    const [controlX, controlY] = points[index];
    const [nextX, nextY] = points[index + 1];
    ctx.quadraticCurveTo(controlX, controlY, (controlX + nextX) / 2, (controlY + nextY) / 2);
  }

  const [lastX, lastY] = points[points.length - 1];
  ctx.lineTo(lastX, lastY);
}

function defaultPolygonPoints(shape: Shape): [number, number][] {
  const width = shape.width ?? 120;
  const height = shape.height ?? 100;
  return [
    [shape.x, shape.y - height / 2],
    [shape.x - width / 2, shape.y + height / 2],
    [shape.x + width / 2, shape.y + height / 2]
  ];
}

function defaultPathPoints(shape: Shape): [number, number][] {
  const width = shape.width ?? 160;
  return [
    [shape.x - width / 2, shape.y],
    [shape.x, shape.y - 30],
    [shape.x + width / 2, shape.y]
  ];
}

function getPointBounds(shape: Shape): ShapeBounds | null {
  if (!shape.points?.length || (shape.type !== 'polygon' && shape.type !== 'path')) {
    return null;
  }

  const xs = shape.points.map(([x]) => x);
  const ys = shape.points.map(([, y]) => y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const padding = (shape.strokeWidth ?? 0) / 2;
  return {
    x: minX - padding,
    y: minY - padding,
    width: maxX - minX + padding * 2,
    height: maxY - minY + padding * 2
  };
}

function getBaseWidth(shape: Shape): number {
  if (shape.radius) {
    return shape.radius * 2;
  }

  if (shape.type === 'text') {
    return Math.max(shape.width ?? 120, (shape.text ?? '').length * 28);
  }

  return shape.width ?? 120;
}

function getBaseHeight(shape: Shape): number {
  if (shape.radius) {
    return shape.radius * 2;
  }

  return shape.height ?? 80;
}

function drawSelection(ctx: CanvasRenderingContext2D, shape: Shape): void {
  const bounds = getShapeBounds(shape);
  ctx.save();
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 2;
  ctx.shadowColor = 'rgba(103, 232, 249, 0.45)';
  ctx.shadowBlur = 12;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(bounds.x - 8, bounds.y - 8, bounds.width + 16, bounds.height + 16);
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.shadowBlur = 0;
  ctx.strokeRect(bounds.x - 3, bounds.y - 3, bounds.width + 6, bounds.height + 6);
  ctx.restore();
}
