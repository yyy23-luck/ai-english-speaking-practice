export type CommandType =
  | 'draw'
  | 'move'
  | 'resize'
  | 'delete'
  | 'undo'
  | 'redo'
  | 'clear'
  | 'save'
  | 'select';

export type ShapeCommandType =
  | 'circle'
  | 'rect'
  | 'triangle'
  | 'line'
  | 'arrow'
  | 'text'
  | 'sun'
  | 'house'
  | 'tree'
  | 'ellipse'
  | 'polygon'
  | 'path';

export type PositionKeyword =
  | 'center'
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'random';

export type SizeKeyword = 'small' | 'medium' | 'large';

export type ResizeDirection = 'scale-up' | 'scale-down';
export type SaveFormat = 'png' | 'svg';

export interface Command {
  type: CommandType;
  shape?: ShapeCommandType;
  color?: string;
  position?: PositionKeyword;
  size?: SizeKeyword;
  text?: string;
  target?: string;
  direction?: PositionKeyword | ResizeDirection;
  format?: SaveFormat;
  rawText: string;
}

export interface CommandLogEntry {
  id: string;
  rawText: string;
  commandType: CommandType;
  result: string;
  createdAt: number;
}
