import { describe, expect, it } from 'vitest';
import { normalizeDrawingPlan, normalizeDrawingPlanFromModelContent } from '../../server/qwenDrawingPlanner.mjs';

describe('normalizeDrawingPlanFromModelContent', () => {
  it('parses model JSON into a drawing plan with shapes and actions', () => {
    const plan = normalizeDrawingPlanFromModelContent(
      JSON.stringify({
        intentSummary: '画两个图形并保存',
        shapes: [
          { type: 'circle', x: 120, y: 130, radius: 40, color: 'red' },
          { type: 'rect', x: 260, y: 140, width: 100, height: 70, color: 'blue' }
        ],
        actions: [{ type: 'save', format: 'svg' }]
      }),
      { width: 860, height: 560 },
      '画红圆和蓝矩形，然后导出 SVG'
    );

    expect(plan.intentSummary).toBe('画两个图形并保存');
    expect(plan.shapes).toHaveLength(2);
    expect(plan.actions).toEqual([{ type: 'save', format: 'svg' }]);
  });

  it('returns an empty plan when the model content is not valid JSON', () => {
    const plan = normalizeDrawingPlanFromModelContent('无法理解', { width: 860, height: 560 }, '随便说一句');

    expect(plan).toEqual({
      intentSummary: '未能解析用户意图',
      shapes: [],
      actions: []
    });
  });

  it('keeps backend editing actions and clamps move coordinates and resize scale', () => {
    const plan = normalizeDrawingPlan(
      {
        intentSummary: '移动和缩放',
        shapes: [],
        actions: [
          { type: 'move', target: '红色圆形1', x: 900, y: -10 },
          { type: 'select', target: '红色圆形1' },
          { type: 'resize', target: '红色圆形1', scale: 8 }
        ]
      },
      { width: 860, height: 560 }
    );

    expect(plan.actions).toEqual([
      { type: 'move', target: '红色圆形1', x: 860, y: 0 },
      { type: 'select', target: '红色圆形1' },
      { type: 'resize', target: '红色圆形1', scale: 3 }
    ]);
  });

  it('keeps backend freeform vector shapes and style fields', () => {
    const plan = normalizeDrawingPlan(
      {
        intentSummary: '自由矢量图',
        shapes: [
          {
            type: 'ellipse',
            x: 100,
            y: 120,
            width: 180,
            height: 80,
            color: 'blue',
            fill: 'blue',
            stroke: 'white',
            strokeWidth: 4,
            opacity: 0.65,
            rotation: -12,
            layer: -1,
            shadow: true,
            scale: 1
          },
          {
            type: 'path',
            x: 420,
            y: 260,
            color: 'black',
            points: [
              [360, 260],
              [420, 220],
              [500, 280]
            ],
            fill: 'none',
            stroke: 'black',
            strokeWidth: 7,
            scale: 1
          }
        ],
        actions: []
      },
      { width: 860, height: 560 }
    );

    expect(plan.shapes).toMatchObject([
      { type: 'ellipse', fill: 'blue', stroke: 'white', strokeWidth: 4, opacity: 0.65, rotation: -12, layer: -1, shadow: true },
      { type: 'path', points: [[360, 260], [420, 220], [500, 280]], fill: 'none', stroke: 'black', strokeWidth: 7 }
    ]);
  });

  it('keeps backend safe gradient fills, hex strokes, and curve hints', () => {
    const plan = normalizeDrawingPlan(
      {
        intentSummary: 'smooth styled path',
        shapes: [
          {
            type: 'path',
            x: 420,
            y: 260,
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

  it('keeps backend composite object grouping metadata', () => {
    const plan = normalizeDrawingPlan(
      {
        intentSummary: 'draw a car',
        shapes: [
          {
            type: 'circle',
            objectName: '小车',
            groupId: 'car-1',
            x: 280,
            y: 310,
            radius: 18,
            color: 'black',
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
});
