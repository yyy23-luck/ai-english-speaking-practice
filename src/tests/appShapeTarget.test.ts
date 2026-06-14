import { describe, expect, it } from 'vitest';
import { createShapesFromPlan, executePlannedAction, findTargetShape } from '../App';
import type { Shape } from '../types/shape';

describe('App shape names and targets', () => {
  it('keeps polished style fields when creating shapes from a plan', () => {
    const [shape] = createShapesFromPlan(
      [
        {
          type: 'ellipse',
          x: 430,
          y: 366,
          width: 165.6,
          height: 27.6,
          color: 'gray',
          fill: 'linear-gradient(#6b7280,#111827)',
          stroke: 'none',
          strokeWidth: 0,
          opacity: 0.16,
          layer: 0,
          shadow: false,
          rotation: -10,
          scale: 1
        }
      ],
      []
    );

    expect(shape).toMatchObject({
      type: 'ellipse',
      fill: 'linear-gradient(#6b7280,#111827)',
      stroke: 'none',
      strokeWidth: 0,
      opacity: 0.16,
      layer: 0,
      shadow: false,
      rotation: -10
    });
  });

  it('persists Chinese names when creating shapes from a plan', () => {
    const existing: Shape[] = [
      { id: 'circle-1', name: '红色圆形1', type: 'circle', x: 100, y: 100, radius: 30, color: 'red', scale: 1, createdAt: 1 }
    ];

    const [shape] = createShapesFromPlan(
      [{ type: 'circle', x: 200, y: 200, radius: 40, color: 'green', scale: 1 }],
      existing
    );

    expect(shape.name).toBe('绿色圆形2');
  });

  it('finds targets by Chinese names', () => {
    const shapes: Shape[] = [
      { id: 'circle-1', name: '红色圆形1', type: 'circle', x: 100, y: 100, radius: 30, color: 'red', scale: 1, createdAt: 1 },
      { id: 'rect-1', name: '蓝色矩形1', type: 'rect', x: 200, y: 200, width: 80, height: 60, color: 'blue', scale: 1, createdAt: 2 }
    ];

    expect(findTargetShape({ shapes, currentShapeId: 'circle-1' }, '蓝色矩形1')?.id).toBe('rect-1');
    expect(findTargetShape({ shapes, currentShapeId: 'circle-1' }, '红色圆形1')?.id).toBe('circle-1');
  });

  it('moves a named shape to model-provided coordinates', () => {
    const shapes: Shape[] = [
      { id: 'circle-1', name: '红色圆形1', type: 'circle', x: 100, y: 100, radius: 30, color: 'red', scale: 1, createdAt: 1 }
    ];
    const history: Shape[][] = [];

    const result = executePlannedAction(
      { type: 'move', target: '红色圆形1', x: 320, y: 180 },
      { shapes, currentShapeId: 'circle-1' },
      {
        recordHistory: (snapshot) => history.push(snapshot.shapes),
        undoHistory: () => null,
        redoHistory: () => null
      }
    );

    expect(result.state.shapes[0]).toMatchObject({ x: 320, y: 180 });
    expect(result.state.currentShapeId).toBe('circle-1');
    expect(history).toHaveLength(1);
  });

  it('moves every shape in the same object group together', () => {
    const shapes: Shape[] = [
      {
        id: 'rect-1',
        name: '小车',
        groupId: 'group-car-1',
        objectName: '小车',
        type: 'rect',
        x: 240,
        y: 220,
        width: 120,
        height: 60,
        color: 'blue',
        scale: 1,
        createdAt: 1
      },
      {
        id: 'circle-1',
        name: '车轮',
        groupId: 'group-car-1',
        objectName: '小车',
        type: 'circle',
        x: 205,
        y: 260,
        radius: 16,
        color: 'black',
        scale: 1,
        createdAt: 2
      },
      {
        id: 'circle-2',
        name: '车轮',
        groupId: 'group-car-1',
        objectName: '小车',
        type: 'circle',
        x: 275,
        y: 260,
        radius: 16,
        color: 'black',
        scale: 1,
        createdAt: 3
      }
    ];

    const result = executePlannedAction(
      { type: 'move', target: '小车', x: 220, y: 230 },
      { shapes, currentShapeId: 'rect-1' },
      {
        recordHistory: () => undefined,
        undoHistory: () => null,
        redoHistory: () => null
      }
    );

    expect(result.state.shapes.map((shape) => ({ id: shape.id, x: shape.x, y: shape.y }))).toEqual([
      { id: 'rect-1', x: 220, y: 217 },
      { id: 'circle-1', x: 185, y: 257 },
      { id: 'circle-2', x: 255, y: 257 }
    ]);
    expect(result.state.currentShapeId).toBe('rect-1');
  });

  it('moves a bicycle group by the group center instead of a single part center', () => {
    const shapes: Shape[] = [
      {
        id: 'circle-1',
        name: '车轮',
        groupId: 'bicycle-1',
        objectName: '自行车',
        type: 'circle',
        x: 200,
        y: 260,
        radius: 24,
        color: 'black',
        scale: 1,
        createdAt: 1
      },
      {
        id: 'circle-2',
        name: '车轮',
        groupId: 'bicycle-1',
        objectName: '自行车',
        type: 'circle',
        x: 300,
        y: 260,
        radius: 24,
        color: 'black',
        scale: 1,
        createdAt: 2
      },
      {
        id: 'line-1',
        name: '车架',
        groupId: 'bicycle-1',
        objectName: '自行车',
        type: 'line',
        x: 250,
        y: 230,
        width: 120,
        height: 10,
        color: 'blue',
        scale: 1,
        createdAt: 3
      }
    ];

    const result = executePlannedAction(
      { type: 'move', target: '自行车', x: 200, y: 230 },
      { shapes, currentShapeId: 'circle-1' },
      {
        recordHistory: () => undefined,
        undoHistory: () => null,
        redoHistory: () => null
      }
    );

    expect(result.state.shapes.map((shape) => ({ id: shape.id, x: shape.x, y: shape.y }))).toEqual([
      { id: 'circle-1', x: 150, y: 235.5 },
      { id: 'circle-2', x: 250, y: 235.5 },
      { id: 'line-1', x: 200, y: 205.5 }
    ]);
  });

  it('reuses an existing object group when a new planned part has the same object name', () => {
    const existing: Shape[] = [
      {
        id: 'rect-1',
        objectName: '小车',
        groupId: 'car-1',
        type: 'rect',
        x: 240,
        y: 220,
        width: 120,
        height: 60,
        color: 'blue',
        scale: 1,
        createdAt: 1
      }
    ];

    const [shape] = createShapesFromPlan(
      [
        {
          type: 'rect',
          objectName: '小车',
          x: 285,
          y: 205,
          width: 34,
          height: 18,
          color: 'white',
          scale: 1
        }
      ],
      existing
    );

    expect(shape).toMatchObject({
      objectName: '小车',
      groupId: 'car-1'
    });
  });

  it('selects and resizes a shape by Chinese name', () => {
    const shapes: Shape[] = [
      { id: 'circle-1', name: '红色圆形1', type: 'circle', x: 100, y: 100, radius: 30, color: 'red', scale: 1, createdAt: 1 }
    ];

    const selected = executePlannedAction(
      { type: 'select', target: '红色圆形1' },
      { shapes, currentShapeId: null },
      { recordHistory: () => undefined, undoHistory: () => null, redoHistory: () => null }
    );
    const resized = executePlannedAction(
      { type: 'resize', target: '红色圆形1', scale: 1.5 },
      selected.state,
      { recordHistory: () => undefined, undoHistory: () => null, redoHistory: () => null }
    );

    expect(selected.state.currentShapeId).toBe('circle-1');
    expect(resized.state.shapes[0].scale).toBe(1.5);
  });
});
