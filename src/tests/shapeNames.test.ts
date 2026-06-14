import { describe, expect, it } from 'vitest';
import { createShapeDisplayName, getShapeDisplayName, getShapeTypeName } from '../core/shapeNames';
import type { Shape } from '../types/shape';

describe('shapeNames', () => {
  it('creates stable Chinese names from color, type, and existing same-type count', () => {
    const existing: Shape[] = [
      { id: 'circle-1', name: '红色圆形1', type: 'circle', x: 100, y: 100, radius: 30, color: 'red', scale: 1, createdAt: 1 },
      { id: 'rect-1', name: '蓝色矩形1', type: 'rect', x: 200, y: 100, width: 80, height: 60, color: 'blue', scale: 1, createdAt: 2 }
    ];

    expect(createShapeDisplayName({ type: 'circle', color: 'green' }, existing)).toBe('绿色圆形2');
    expect(createShapeDisplayName({ type: 'tree', color: 'green' }, existing)).toBe('绿色树1');
  });

  it('returns persisted names before derived fallback names', () => {
    const shape: Shape = {
      id: 'circle-2',
      name: '我的圆形',
      type: 'circle',
      x: 120,
      y: 140,
      radius: 40,
      color: 'red',
      scale: 1,
      createdAt: 3
    };

    expect(getShapeDisplayName(shape, 2)).toBe('我的圆形');
  });

  it('derives fallback names and type labels for older shapes without names', () => {
    const shape: Shape = {
      id: 'sun-1',
      type: 'sun',
      x: 120,
      y: 140,
      radius: 40,
      color: 'yellow',
      scale: 1,
      createdAt: 3
    };

    expect(getShapeDisplayName(shape, 1)).toBe('黄色太阳1');
    expect(getShapeTypeName('sun')).toBe('太阳');
  });
});
