import type { ResizeDirection, SaveFormat, ShapeCommandType } from './command';

export type DrawingPlanActionType = 'clear' | 'undo' | 'redo' | 'save' | 'delete' | 'move' | 'select' | 'resize';

export interface PlannedShape {
  type: ShapeCommandType;
  objectName?: string;
  groupId?: string;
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
}

export interface DrawingPlanAction {
  type: DrawingPlanActionType;
  target?: 'current' | 'latest' | string;
  format?: SaveFormat;
  x?: number;
  y?: number;
  scale?: number;
  direction?: ResizeDirection;
}

export interface DrawingPlan {
  intentSummary: string;
  shapes: PlannedShape[];
  actions: DrawingPlanAction[];
}

export interface CanvasSize {
  width: number;
  height: number;
}

export interface CanvasShapeContextItem {
  id: string;
  name: string;
  objectName?: string;
  groupId?: string;
  type: ShapeCommandType;
  typeName: string;
  color: string;
  colorName: string;
  x: number;
  y: number;
  width: number;
  height: number;
  bounds: {
    left: number;
    top: number;
    right: number;
    bottom: number;
  };
}

export interface CanvasObjectGroupContextItem {
  id: string;
  name: string;
  objectName?: string;
  shapeIds: string[];
  x: number;
  y: number;
  width: number;
  height: number;
  bounds: {
    left: number;
    top: number;
    right: number;
    bottom: number;
  };
}

export interface CanvasContext {
  currentShapeId: string | null;
  shapeCount: number;
  shapes: CanvasShapeContextItem[];
  groups?: CanvasObjectGroupContextItem[];
}
