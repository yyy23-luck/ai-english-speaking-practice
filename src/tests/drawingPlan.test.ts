import { describe, expect, it } from 'vitest';
import { normalizeDrawingPlan } from '../core/drawingPlan';

describe('normalizeDrawingPlan', () => {
  it('keeps multiple planned shapes with explicit canvas coordinates', () => {
    const plan = normalizeDrawingPlan(
      {
        intentSummary: '画一个房子，右边一棵树，右上角一个太阳',
        shapes: [
          { type: 'house', x: 360, y: 340, width: 180, height: 150, color: 'orange', scale: 1 },
          { type: 'tree', x: 590, y: 350, width: 120, height: 170, color: 'green', scale: 1 },
          { type: 'sun', x: 730, y: 90, radius: 45, color: 'yellow', scale: 1 }
        ],
        actions: []
      },
      { width: 860, height: 560 },
      '画一个房子，旁边画一棵树，右上角画一个太阳'
    );

    expect(plan.intentSummary).toBe('画一个房子，右边一棵树，右上角一个太阳');
    expect(plan.shapes).toHaveLength(3);
    expect(plan.shapes.map((shape) => shape.type)).toEqual(['house', 'tree', 'sun']);
    expect(plan.shapes[2]).toMatchObject({ x: 730, y: 90, radius: 45, color: 'yellow' });
  });

  it('filters unsupported shapes and clamps geometry to the canvas', () => {
    const plan = normalizeDrawingPlan(
      {
        intentSummary: '画一个超出画布的圆和一个未知图形',
        shapes: [
          { type: 'circle', x: 9999, y: -100, radius: 999, color: 'red', scale: 8 },
          { type: 'star', x: 100, y: 100, radius: 20, color: 'blue' }
        ],
        actions: []
      },
      { width: 860, height: 560 },
      '画一个红色圆形'
    );

    expect(plan.shapes).toHaveLength(1);
    expect(plan.shapes[0]).toMatchObject({
      type: 'circle',
      x: 860,
      y: 0,
      radius: 280,
      color: 'red',
      scale: 3
    });
  });

  it('keeps freeform vector shapes and style fields', () => {
    const plan = normalizeDrawingPlan(
      {
        intentSummary: '自由绘图',
        shapes: [
          {
            type: 'ellipse',
            x: 120,
            y: 140,
            width: 160,
            height: 90,
            color: 'blue',
            fill: 'pink',
            stroke: 'purple',
            strokeWidth: 6,
            opacity: 0.72,
            rotation: 18,
            layer: 2,
            shadow: true,
            scale: 1
          },
          {
            type: 'polygon',
            x: 300,
            y: 260,
            color: 'green',
            points: [
              [260, 240],
              [330, 210],
              [360, 300]
            ],
            fill: 'green',
            stroke: 'black',
            strokeWidth: 3,
            scale: 1
          },
          {
            type: 'path',
            x: 430,
            y: 320,
            color: 'orange',
            points: [
              [380, 320],
              [420, 280],
              [480, 330]
            ],
            fill: 'none',
            stroke: 'orange',
            strokeWidth: 5,
            scale: 1
          }
        ],
        actions: []
      },
      { width: 860, height: 560 }
    );

    expect(plan.shapes).toMatchObject([
      {
        type: 'ellipse',
        fill: 'pink',
        stroke: 'purple',
        strokeWidth: 6,
        opacity: 0.72,
        rotation: 18,
        layer: 2,
        shadow: true
      },
      {
        type: 'polygon',
        points: [
          [260, 240],
          [330, 210],
          [360, 300]
        ],
        strokeWidth: 3
      },
      {
        type: 'path',
        fill: 'none',
        stroke: 'orange',
        strokeWidth: 5
      }
    ]);
  });

  it('keeps up to 48 points for detailed multi-point shapes', () => {
    const points = Array.from({ length: 60 }, (_, index) => [index * 10, 100 + index] as [number, number]);
    const plan = normalizeDrawingPlan(
      {
        intentSummary: 'detailed river',
        shapes: [
          {
            type: 'path',
            x: 300,
            y: 220,
            color: 'blue',
            scale: 1,
            points
          }
        ],
        actions: []
      },
      { width: 860, height: 560 }
    );

    expect(plan.shapes[0].points).toHaveLength(48);
    expect(plan.shapes[0].points?.[47]).toEqual([470, 147]);
  });

  it('keeps composite object grouping metadata on planned shapes', () => {
    const plan = normalizeDrawingPlan(
      {
        intentSummary: 'draw a small car',
        shapes: [
          {
            type: 'rect',
            objectName: '小车',
            groupId: 'car-1',
            x: 300,
            y: 260,
            width: 140,
            height: 60,
            color: 'blue',
            scale: 1
          }
        ],
        actions: []
      },
      { width: 860, height: 560 }
    );

    expect(plan.shapes[0]).toMatchObject({
      objectName: '小车',
      groupId: 'car-1'
    });
  });

  it('keeps safe gradient fills, hex strokes, and curve hints', () => {
    const plan = normalizeDrawingPlan(
      {
        intentSummary: 'polished freeform drawing',
        shapes: [
          {
            type: 'path',
            x: 430,
            y: 280,
            color: 'blue',
            fill: 'linear-gradient(#f8fbff,#e0f2fe)',
            stroke: '#2563eb',
            strokeWidth: 7,
            curve: true,
            points: [
              [160, 320],
              [300, 220],
              [520, 330]
            ],
            scale: 1
          }
        ],
        actions: []
      },
      { width: 860, height: 560 }
    );

    expect(plan.shapes[0]).toMatchObject({
      fill: 'linear-gradient(#f8fbff,#e0f2fe)',
      stroke: '#2563eb',
      curve: true
    });
  });

  it('keeps supported actions without requiring shapes', () => {
    const plan = normalizeDrawingPlan(
      {
        intentSummary: '用户想清空画布',
        shapes: [],
        actions: [{ type: 'clear' }]
      },
      { width: 860, height: 560 },
      '清空画布'
    );

    expect(plan.shapes).toEqual([]);
    expect(plan.actions).toEqual([{ type: 'clear' }]);
  });

  it('keeps editing actions and clamps move coordinates and resize scale', () => {
    const plan = normalizeDrawingPlan(
      {
        intentSummary: '编辑已有图形',
        shapes: [],
        actions: [
          { type: 'select', target: '红色圆形1' },
          { type: 'move', target: '红色圆形1', x: 9999, y: -20 },
          { type: 'resize', target: '红色圆形1', scale: 9 },
          { type: 'resize', target: '红色圆形1', direction: 'scale-down' }
        ]
      },
      { width: 860, height: 560 }
    );

    expect(plan.actions).toEqual([
      { type: 'select', target: '红色圆形1' },
      { type: 'move', target: '红色圆形1', x: 860, y: 0 },
      { type: 'resize', target: '红色圆形1', scale: 3 },
      { type: 'resize', target: '红色圆形1', direction: 'scale-down' }
    ]);
  });
});
