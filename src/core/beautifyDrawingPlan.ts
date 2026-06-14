import type { CanvasSize, DrawingPlan, PlannedShape } from '../types/drawingPlan';

const BACKGROUND_FILL = 'linear-gradient(#0b1628,#07111f)';

export function beautifyDrawingPlan(plan: DrawingPlan, canvas: CanvasSize, sourceText = ''): DrawingPlan {
  if (plan.shapes.length === 0) {
    return plan;
  }

  const hasBackground = plan.shapes.some((shape) => isCanvasBackground(shape, canvas));
  const background = hasBackground ? [] : [createBackgroundShape(canvas)];
  const shapes = plan.shapes.flatMap((shape, index) => polishShapeForIntent(shape, index + 1, canvas, `${sourceText} ${plan.intentSummary}`));

  return {
    ...plan,
    shapes: [...background, ...shapes]
  };
}

function polishShapeForIntent(shape: PlannedShape, defaultLayer: number, canvas: CanvasSize, intentText: string): PlannedShape[] {
  if (shape.type === 'circle' && isSphereIntent(intentText)) {
    return createSphereComposition(shape, defaultLayer);
  }

  return [polishShape(shape, defaultLayer, canvas)];
}

function createSphereComposition(shape: PlannedShape, defaultLayer: number): PlannedShape[] {
  const radius = shape.radius ?? Math.min(shape.width ?? 120, shape.height ?? 120) / 2;
  const baseLayer = shape.layer ?? defaultLayer;
  const shadowWidth = round(radius * 1.8);
  const shadowHeight = round(radius * 0.26);
  const highlightWidth = round(radius * 0.52);
  const highlightHeight = round(radius * 0.3);

  return [
    {
      type: 'ellipse',
      objectName: shape.objectName,
      groupId: shape.groupId,
      x: shape.x,
      y: Math.round(shape.y + radius * 1.15),
      width: shadowWidth,
      height: shadowHeight,
      color: 'gray',
      fill: 'linear-gradient(#475569,#020617)',
      stroke: 'none',
      strokeWidth: 0,
      opacity: 0.18,
      layer: baseLayer - 1,
      shadow: false,
      scale: shape.scale
    },
    {
      ...shape,
      fill: shape.fill ?? sphereGradientForColor(shape.color),
      stroke: shape.stroke ?? '#dbeafe',
      strokeWidth: shape.strokeWidth ?? 3,
      opacity: shape.opacity ?? 1,
      layer: baseLayer,
      shadow: shape.shadow ?? true
    },
    {
      type: 'ellipse',
      objectName: shape.objectName,
      groupId: shape.groupId,
      x: round(shape.x - radius * 0.35),
      y: round(shape.y - radius * 0.35),
      width: highlightWidth,
      height: highlightHeight,
      color: 'white',
      fill: 'white',
      stroke: 'none',
      strokeWidth: 0,
      opacity: 0.62,
      rotation: -28,
      layer: baseLayer + 1,
      shadow: false,
      scale: shape.scale
    }
  ];
}

function createBackgroundShape(canvas: CanvasSize): PlannedShape {
  return {
    type: 'rect',
    x: canvas.width / 2,
    y: canvas.height / 2,
    width: canvas.width,
    height: canvas.height,
    color: 'white',
    fill: BACKGROUND_FILL,
    stroke: '#0ea5e9',
    strokeWidth: 1,
    opacity: 1,
    layer: -20,
    shadow: false,
    scale: 1
  };
}

function polishShape(shape: PlannedShape, defaultLayer: number, canvas: CanvasSize): PlannedShape {
  const polished: PlannedShape = {
    ...shape,
    layer: shape.layer ?? defaultLayer,
    opacity: shape.opacity ?? 1
  };

  if (isCanvasBackground(shape, canvas)) {
    return {
      ...polished,
      layer: shape.layer ?? -20,
      shadow: shape.shadow ?? false,
      stroke: shape.stroke ?? 'none',
      strokeWidth: shape.strokeWidth ?? 0
    };
  }

  if (shape.type === 'path') {
    return {
      ...polished,
      fill: shape.fill ?? 'none',
      stroke: shape.stroke ?? shape.color,
      strokeWidth: shape.strokeWidth ?? 6,
      curve: shape.curve ?? Boolean(shape.points && shape.points.length >= 3),
      shadow: shape.shadow ?? false
    };
  }

  if (shape.type === 'line') {
    return {
      ...polished,
      stroke: shape.stroke ?? shape.color,
      strokeWidth: shape.strokeWidth ?? shape.height ?? 5,
      shadow: shape.shadow ?? false
    };
  }

  if (shape.type === 'arrow') {
    return {
      ...polished,
      fill: shape.fill ?? shape.color,
      stroke: shape.stroke ?? shape.color,
      strokeWidth: shape.strokeWidth ?? shape.height ?? 5,
      shadow: shape.shadow ?? false
    };
  }

  if (shape.type === 'text') {
    return {
      ...polished,
      fill: shape.fill ?? shape.color,
      stroke: shape.stroke ?? 'none',
      shadow: shape.shadow ?? false
    };
  }

  return {
    ...polished,
    fill: shape.fill ?? shape.color,
    stroke: shape.stroke ?? chooseSoftStroke(shape),
    strokeWidth: shape.strokeWidth ?? 4,
    shadow: shape.shadow ?? true
  };
}

function chooseSoftStroke(shape: PlannedShape): string {
  return shape.color === 'white' ? '#dbeafe' : 'white';
}

function isCanvasBackground(shape: PlannedShape, canvas: CanvasSize): boolean {
  return (
    shape.type === 'rect' &&
    (shape.width ?? 0) >= canvas.width * 0.9 &&
    (shape.height ?? 0) >= canvas.height * 0.9 &&
    (shape.layer ?? 0) <= -10
  );
}

function isSphereIntent(text: string): boolean {
  return /圆球|球体|立体球|3d球|3D球|小球|大球/.test(text);
}

function sphereGradientForColor(color: string): string {
  const gradients: Record<string, string> = {
    red: 'linear-gradient(#fca5a5,#ef4444)',
    blue: 'linear-gradient(#93c5fd,#2563eb)',
    green: 'linear-gradient(#86efac,#16a34a)',
    yellow: 'linear-gradient(#fde68a,#facc15)',
    black: 'linear-gradient(#64748b,#111827)',
    white: 'linear-gradient(#ffffff,#dbeafe)',
    purple: 'linear-gradient(#d8b4fe,#9333ea)',
    orange: 'linear-gradient(#fdba74,#f97316)',
    pink: 'linear-gradient(#f9a8d4,#ec4899)',
    gray: 'linear-gradient(#d1d5db,#6b7280)'
  };

  return gradients[color] ?? `linear-gradient(#ffffff,${color})`;
}

function round(value: number): number {
  return Number(value.toFixed(2));
}
