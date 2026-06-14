import type { ShapeCommandType } from './command';

export type ShapeType = ShapeCommandType;

export interface Shape {
  id: string;
  name?: string;
  objectName?: string;
  groupId?: string;
  type: ShapeType;
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  color: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  rotation?: number;
  layer?: number;
  shadow?: boolean;
  points?: [number, number][];
  curve?: boolean;
  text?: string;
  scale: number;
  createdAt: number;
}

export interface ShapeBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DrawingSnapshot {
  shapes: Shape[];
  currentShapeId: string | null;
}
