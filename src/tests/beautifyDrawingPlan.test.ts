import { describe, expect, it } from 'vitest';
import { beautifyDrawingPlan } from '../core/beautifyDrawingPlan';
import type { DrawingPlan } from '../types/drawingPlan';

describe('beautifyDrawingPlan', () => {
  it('adds a soft background and polished foreground defaults', () => {
    const plan: DrawingPlan = {
      intentSummary: 'draw a nicer circle and wave',
      shapes: [
        {
          type: 'circle',
          x: 430,
          y: 250,
          radius: 90,
          color: 'blue',
          scale: 1
        },
        {
          type: 'path',
          x: 430,
          y: 380,
          color: 'orange',
          points: [
            [260, 380],
            [360, 330],
            [500, 400],
            [620, 350]
          ],
          scale: 1
        }
      ],
      actions: []
    };

    const beautified = beautifyDrawingPlan(plan, { width: 860, height: 560 });

    expect(beautified.shapes[0]).toMatchObject({
      type: 'rect',
      x: 430,
      y: 280,
      width: 860,
      height: 560,
      fill: 'linear-gradient(#0b1628,#07111f)',
      stroke: '#0ea5e9',
      strokeWidth: 1,
      layer: -20,
      shadow: false
    });
    expect(beautified.shapes[1]).toMatchObject({
      type: 'circle',
      fill: 'blue',
      stroke: 'white',
      strokeWidth: 4,
      layer: 1,
      shadow: true
    });
    expect(beautified.shapes[2]).toMatchObject({
      type: 'path',
      fill: 'none',
      stroke: 'orange',
      strokeWidth: 6,
      layer: 2,
      curve: true,
      shadow: false
    });
  });

  it('turns a spoken sphere request into a highlighted ball composition', () => {
    const plan: DrawingPlan = {
      intentSummary: '画一个蓝色圆球',
      shapes: [
        {
          type: 'circle',
          x: 430,
          y: 260,
          radius: 92,
          color: 'blue',
          scale: 1
        }
      ],
      actions: []
    };

    const beautified = beautifyDrawingPlan(plan, { width: 860, height: 560 }, '画个蓝色圆球');

    expect(beautified.shapes).toHaveLength(4);
    expect(beautified.shapes[1]).toMatchObject({
      type: 'ellipse',
      x: 430,
      y: 366,
      width: 165.6,
      height: 23.92,
      color: 'gray',
      fill: 'linear-gradient(#475569,#020617)',
      opacity: 0.18,
      layer: 0,
      shadow: false
    });
    expect(beautified.shapes[2]).toMatchObject({
      type: 'circle',
      x: 430,
      y: 260,
      radius: 92,
      color: 'blue',
      fill: 'linear-gradient(#93c5fd,#2563eb)',
      stroke: '#dbeafe',
      strokeWidth: 3,
      layer: 1,
      shadow: true
    });
    expect(beautified.shapes[3]).toMatchObject({
      type: 'ellipse',
      x: 397.8,
      y: 227.8,
      width: 47.84,
      height: 27.6,
      color: 'white',
      fill: 'white',
      opacity: 0.62,
      rotation: -28,
      layer: 2,
      shadow: false
    });
  });
});
