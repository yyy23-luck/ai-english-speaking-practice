import type { Command, PositionKeyword, ResizeDirection, ShapeCommandType } from '../types/command';
import type { DrawingSnapshot, Shape } from '../types/shape';
import { colorToChinese } from '../utils/colorMap';
import { positionToChinese } from '../utils/positionMap';
import { createShapeFromCommand, resolvePosition } from './shapeFactory';
import { downloadSvg } from './svgExporter';

export interface CommandExecutorContext {
  state: DrawingSnapshot;
  canvasWidth: number;
  canvasHeight: number;
  canvas?: HTMLCanvasElement | null;
  recordHistory: (snapshot: DrawingSnapshot) => void;
  undoHistory: (currentSnapshot: DrawingSnapshot) => DrawingSnapshot | null;
  redoHistory: (currentSnapshot: DrawingSnapshot) => DrawingSnapshot | null;
}

export interface CommandExecutionResult {
  state: DrawingSnapshot;
  message: string;
  success: boolean;
}

export function executeCommand(command: Command, context: CommandExecutorContext): CommandExecutionResult {
  switch (command.type) {
    case 'draw':
      return executeDraw(command, context);
    case 'move':
      return executeMove(command, context);
    case 'resize':
      return executeResize(command, context);
    case 'delete':
      return executeDelete(command, context);
    case 'select':
      return executeSelect(command, context);
    case 'undo':
      return executeUndo(context);
    case 'redo':
      return executeRedo(context);
    case 'clear':
      return executeClear(context);
    case 'save':
      return executeSave(command, context);
    default:
      return {
        state: context.state,
        message: '没有识别到有效指令',
        success: false
      };
  }
}

function executeDraw(command: Command, context: CommandExecutorContext): CommandExecutionResult {
  if (!command.shape) {
    return { state: context.state, message: '绘图指令缺少图形类型', success: false };
  }

  const shape = createShapeFromCommand(
    command,
    { width: context.canvasWidth, height: context.canvasHeight },
    context.state.shapes
  );
  context.recordHistory(context.state);

  return {
    state: {
      shapes: [...context.state.shapes, shape],
      currentShapeId: shape.id
    },
    message: buildDrawMessage(shape),
    success: true
  };
}

function executeMove(command: Command, context: CommandExecutorContext): CommandExecutionResult {
  const target = findTargetShape(context.state.shapes, context.state.currentShapeId, command.target);
  if (!target) {
    return { state: context.state, message: '没有可移动的图形', success: false };
  }

  const position = isPosition(command.direction) ? command.direction : 'right';
  const nextPoint = resolvePosition(position, { width: context.canvasWidth, height: context.canvasHeight });
  const nextShapes = context.state.shapes.map((shape) =>
    shape.id === target.id ? { ...shape, x: nextPoint.x, y: nextPoint.y } : shape
  );
  context.recordHistory(context.state);

  return {
    state: { shapes: nextShapes, currentShapeId: target.id },
    message: `已将 ${target.id} 移动到${positionToChinese(position)}`,
    success: true
  };
}

function executeResize(command: Command, context: CommandExecutorContext): CommandExecutionResult {
  const target = findTargetShape(context.state.shapes, context.state.currentShapeId, command.target);
  if (!target) {
    return { state: context.state, message: '没有可缩放的图形', success: false };
  }

  const direction = isResizeDirection(command.direction) ? command.direction : 'scale-up';
  const scaleFactor = direction === 'scale-up' ? 1.18 : 0.85;
  const nextShapes = context.state.shapes.map((shape) =>
    shape.id === target.id
      ? {
          ...shape,
          scale: clamp(Number((shape.scale * scaleFactor).toFixed(2)), 0.35, 3)
        }
      : shape
  );
  context.recordHistory(context.state);

  return {
    state: { shapes: nextShapes, currentShapeId: target.id },
    message: direction === 'scale-up' ? `已放大 ${target.id}` : `已缩小 ${target.id}`,
    success: true
  };
}

function executeDelete(command: Command, context: CommandExecutorContext): CommandExecutionResult {
  const target = findTargetShape(context.state.shapes, context.state.currentShapeId, command.target);
  if (!target) {
    return { state: context.state, message: '没有可删除的图形', success: false };
  }

  const nextShapes = context.state.shapes.filter((shape) => shape.id !== target.id);
  const nextCurrent = nextShapes.length > 0 ? nextShapes[nextShapes.length - 1].id : null;
  context.recordHistory(context.state);

  return {
    state: { shapes: nextShapes, currentShapeId: nextCurrent },
    message: `已删除 ${target.id}`,
    success: true
  };
}

function executeSelect(command: Command, context: CommandExecutorContext): CommandExecutionResult {
  const target = findTargetShape(context.state.shapes, context.state.currentShapeId, command.target);
  if (!target) {
    return { state: context.state, message: '没有找到要选中的图形', success: false };
  }

  return {
    state: { ...context.state, currentShapeId: target.id },
    message: `已选中 ${target.id}`,
    success: true
  };
}

function executeUndo(context: CommandExecutorContext): CommandExecutionResult {
  const previous = context.undoHistory(context.state);
  if (!previous) {
    return { state: context.state, message: '没有可撤销的步骤', success: false };
  }

  return {
    state: previous,
    message: '已撤销上一步',
    success: true
  };
}

function executeRedo(context: CommandExecutorContext): CommandExecutionResult {
  const next = context.redoHistory(context.state);
  if (!next) {
    return { state: context.state, message: '没有可重做的步骤', success: false };
  }

  return {
    state: next,
    message: '已重做上一步',
    success: true
  };
}

function executeClear(context: CommandExecutorContext): CommandExecutionResult {
  if (context.state.shapes.length === 0) {
    return { state: context.state, message: '画布已经是空的', success: false };
  }

  context.recordHistory(context.state);
  return {
    state: { shapes: [], currentShapeId: null },
    message: '已清空画布',
    success: true
  };
}

function executeSave(command: Command, context: CommandExecutorContext): CommandExecutionResult {
  if (context.state.shapes.length === 0) {
    return { state: context.state, message: '画布为空，暂无可导出的内容', success: false };
  }

  if (command.format === 'svg') {
    downloadSvg(context.state.shapes, context.canvasWidth, context.canvasHeight);
    return {
      state: context.state,
      message: '已导出 SVG 矢量图',
      success: true
    };
  }

  if (!context.canvas) {
    return { state: context.state, message: '当前无法导出图片', success: false };
  }

  const link = document.createElement('a');
  link.download = `ai-voice-drawing-${Date.now()}.png`;
  link.href = context.canvas.toDataURL('image/png');
  link.click();

  return {
    state: context.state,
    message: '已导出 PNG 图片',
    success: true
  };
}

function findTargetShape(shapes: Shape[], currentShapeId: string | null, target?: string): Shape | undefined {
  if (shapes.length === 0) {
    return undefined;
  }

  if (!target || target === 'current') {
    return shapes.find((shape) => shape.id === currentShapeId) ?? shapes[shapes.length - 1];
  }

  if (target === 'latest') {
    return shapes[shapes.length - 1];
  }

  if (isShapeType(target)) {
    return [...shapes].reverse().find((shape) => shape.type === target);
  }

  return shapes.find((shape) => shape.id === target);
}

function buildDrawMessage(shape: Shape): string {
  if (shape.type === 'text') {
    return `已添加文字“${shape.text ?? ''}”`;
  }

  return `已绘制${colorToChinese(shape.color)}${shapeTypeToChinese(shape.type)}`;
}

function shapeTypeToChinese(type: ShapeCommandType): string {
  const labels: Partial<Record<ShapeCommandType, string>> = {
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

  return labels[type] ?? type;
}

function isPosition(value: unknown): value is PositionKeyword {
  return (
    value === 'center' ||
    value === 'left' ||
    value === 'right' ||
    value === 'top' ||
    value === 'bottom' ||
    value === 'top-left' ||
    value === 'top-right' ||
    value === 'bottom-left' ||
    value === 'bottom-right' ||
    value === 'random'
  );
}

function isResizeDirection(value: unknown): value is ResizeDirection {
  return value === 'scale-up' || value === 'scale-down';
}

function isShapeType(value: string): value is ShapeCommandType {
  return ['circle', 'rect', 'triangle', 'line', 'arrow', 'text', 'sun', 'house', 'tree'].includes(value);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
