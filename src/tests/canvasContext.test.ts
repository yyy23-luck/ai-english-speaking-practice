import { describe, expect, it } from 'vitest';
import { buildCanvasContext } from '../core/canvasContext';
import type { Shape } from '../types/shape';

describe('buildCanvasContext', () => {
  it('summarizes existing shapes with Chinese names and bounds', () => {
    const shapes: Shape[] = [
      {
        id: 'circle-1',
        type: 'circle',
        x: 120,
        y: 140,
        radius: 40,
        color: 'red',
        scale: 1,
        createdAt: 1
      },
      {
        id: 'rect-1',
        type: 'rect',
        x: 300,
        y: 240,
        width: 100,
        height: 80,
        color: 'blue',
        scale: 1,
        createdAt: 2
      }
    ];

    expect(buildCanvasContext(shapes, 'rect-1')).toEqual({
      currentShapeId: 'rect-1',
      shapeCount: 2,
      shapes: [
        {
          id: 'circle-1',
          name: '红色圆形1',
          type: 'circle',
          typeName: '圆形',
          color: 'red',
          colorName: '红色',
          x: 120,
          y: 140,
          width: 80,
          height: 80,
          bounds: { left: 80, top: 100, right: 160, bottom: 180 }
        },
        {
          id: 'rect-1',
          name: '蓝色矩形1',
          type: 'rect',
          typeName: '矩形',
          color: 'blue',
          colorName: '蓝色',
          x: 300,
          y: 240,
          width: 100,
          height: 80,
          bounds: { left: 250, top: 200, right: 350, bottom: 280 }
        }
      ]
    });
  });

  it('summarizes composite object groups with shared bounds', () => {
    const shapes: Shape[] = [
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
      },
      {
        id: 'circle-1',
        objectName: '小车',
        groupId: 'car-1',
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
        objectName: '小车',
        groupId: 'car-1',
        type: 'circle',
        x: 275,
        y: 260,
        radius: 16,
        color: 'black',
        scale: 1,
        createdAt: 3
      }
    ];

    const context = buildCanvasContext(shapes, 'rect-1');

    expect(context.shapes[0]).toMatchObject({
      id: 'rect-1',
      objectName: '小车',
      groupId: 'car-1'
    });
    expect(context.groups).toEqual([
      {
        id: 'car-1',
        name: '小车',
        objectName: '小车',
        shapeIds: ['rect-1', 'circle-1', 'circle-2'],
        x: 240,
        y: 233,
        width: 120,
        height: 86,
        bounds: { left: 180, top: 190, right: 300, bottom: 276 }
      }
    ]);
  });
});
