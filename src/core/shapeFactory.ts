import type { Command, PositionKeyword, SizeKeyword } from '../types/command';
import type { Shape } from '../types/shape';
import { createShapeId } from '../utils/id';
import { createShapeDisplayName } from './shapeNames';

export interface CanvasSize {
  width: number;
  height: number;
}

const sizePresets: Record<SizeKeyword, { radius: number; width: number; height: number; lineLength: number }> = {
  small: { radius: 34, width: 96, height: 64, lineLength: 140 },
  medium: { radius: 52, width: 148, height: 94, lineLength: 210 },
  large: { radius: 76, width: 212, height: 136, lineLength: 290 }
};

export function createShapeFromCommand(command: Command, canvasSize: CanvasSize, existingShapes: Shape[]): Shape {
  if (command.type !== 'draw' || !command.shape) {
    throw new Error('createShapeFromCommand only accepts draw commands');
  }

  const size = command.size ?? 'medium';
  const preset = sizePresets[size];
  const position = resolvePosition(command.position ?? 'center', canvasSize);
  const base = {
    id: createShapeId(command.shape, existingShapes),
    type: command.shape,
    name: createShapeDisplayName({ type: command.shape, color: command.color ?? 'black' }, existingShapes),
    x: position.x,
    y: position.y,
    color: command.color ?? 'black',
    scale: 1,
    createdAt: Date.now()
  };

  switch (command.shape) {
    case 'circle':
    case 'sun':
      return { ...base, radius: preset.radius };
    case 'rect':
      return { ...base, width: preset.width, height: preset.height };
    case 'triangle':
      return { ...base, width: preset.width, height: preset.height };
    case 'line':
      return { ...base, width: preset.lineLength, height: 4 };
    case 'arrow':
      return { ...base, width: preset.lineLength, height: 6 };
    case 'text':
      return { ...base, width: preset.width, height: preset.height * 0.5, text: command.text ?? '你好' };
    case 'house':
      return { ...base, width: preset.width * 1.2, height: preset.height * 1.25 };
    case 'tree':
      return { ...base, width: preset.width * 0.9, height: preset.height * 1.35 };
    default:
      return { ...base, width: preset.width, height: preset.height };
  }
}

export function resolvePosition(position: PositionKeyword, canvasSize: CanvasSize): { x: number; y: number } {
  const paddingX = canvasSize.width * 0.18;
  const paddingY = canvasSize.height * 0.18;

  const positions: Record<Exclude<PositionKeyword, 'random'>, { x: number; y: number }> = {
    center: { x: canvasSize.width / 2, y: canvasSize.height / 2 },
    left: { x: paddingX, y: canvasSize.height / 2 },
    right: { x: canvasSize.width - paddingX, y: canvasSize.height / 2 },
    top: { x: canvasSize.width / 2, y: paddingY },
    bottom: { x: canvasSize.width / 2, y: canvasSize.height - paddingY },
    'top-left': { x: paddingX, y: paddingY },
    'top-right': { x: canvasSize.width - paddingX, y: paddingY },
    'bottom-left': { x: paddingX, y: canvasSize.height - paddingY },
    'bottom-right': { x: canvasSize.width - paddingX, y: canvasSize.height - paddingY }
  };

  if (position === 'random') {
    return {
      x: paddingX + Math.random() * (canvasSize.width - paddingX * 2),
      y: paddingY + Math.random() * (canvasSize.height - paddingY * 2)
    };
  }

  return positions[position];
}
