import { describe, expect, it } from 'vitest';
import { shapesToSvg } from '../core/svgExporter';
import type { Shape } from '../types/shape';

describe('svgExporter', () => {
  it('exports circles and rectangles as SVG elements', () => {
    const shapes: Shape[] = [
      {
        id: 'circle-1',
        type: 'circle',
        x: 120,
        y: 90,
        radius: 40,
        color: 'red',
        scale: 1,
        createdAt: 1
      },
      {
        id: 'rect-1',
        type: 'rect',
        x: 260,
        y: 180,
        width: 100,
        height: 60,
        color: 'blue',
        scale: 1,
        createdAt: 2
      }
    ];

    const svg = shapesToSvg(shapes, 400, 300);

    expect(svg).toContain('<svg');
    expect(svg).toContain('viewBox="0 0 400 300"');
    expect(svg).toContain('<circle');
    expect(svg).toContain('fill="#ef4444"');
    expect(svg).toContain('<rect');
    expect(svg).toContain('fill="#2563eb"');
  });

  it('escapes text content before exporting SVG', () => {
    const svg = shapesToSvg(
      [
        {
          id: 'text-1',
          type: 'text',
          x: 100,
          y: 100,
          width: 120,
          height: 40,
          color: 'black',
          text: '<你好&SVG>',
          scale: 1,
          createdAt: 1
        }
      ],
      200,
      160
    );

    expect(svg).toContain('&lt;你好&amp;SVG&gt;');
    expect(svg).not.toContain('<你好&SVG>');
  });
  it('exports freeform vector elements with style attributes', () => {
    const shapes: Shape[] = [
      {
        id: 'ellipse-1',
        type: 'ellipse',
        x: 140,
        y: 120,
        width: 160,
        height: 80,
        color: 'blue',
        fill: 'pink',
        stroke: 'purple',
        strokeWidth: 5,
        opacity: 0.75,
        rotation: 15,
        layer: 2,
        shadow: true,
        scale: 1,
        createdAt: 1
      },
      {
        id: 'polygon-1',
        type: 'polygon',
        x: 240,
        y: 180,
        color: 'green',
        points: [
          [200, 160],
          [260, 150],
          [280, 220]
        ],
        stroke: 'black',
        strokeWidth: 3,
        scale: 1,
        createdAt: 2
      },
      {
        id: 'path-1',
        type: 'path',
        x: 320,
        y: 220,
        color: 'orange',
        points: [
          [280, 220],
          [330, 180],
          [370, 240]
        ],
        fill: 'none',
        stroke: 'orange',
        strokeWidth: 6,
        scale: 1,
        createdAt: 3
      }
    ];

    const svg = shapesToSvg(shapes, 500, 360);

    expect(svg).toContain('<ellipse');
    expect(svg).toContain('opacity="0.75"');
    expect(svg).toContain('filter="url(#soft-shadow)"');
    expect(svg).toContain('rotate(15 140 120)');
    expect(svg).toContain('<polygon');
    expect(svg).toContain('points="200,160 260,150 280,220"');
    expect(svg).toContain('<path');
    expect(svg).toContain('fill="none"');
    expect(svg).toContain('stroke-width="6"');
  });

  it('exports gradients and smooth curved paths', () => {
    const shapes: Shape[] = [
      {
        id: 'background-1',
        type: 'rect',
        x: 250,
        y: 180,
        width: 500,
        height: 360,
        color: 'white',
        fill: 'linear-gradient(#f8fbff,#e0f2fe)',
        scale: 1,
        layer: -20,
        createdAt: 1
      },
      {
        id: 'path-1',
        type: 'path',
        x: 250,
        y: 220,
        color: 'orange',
        fill: 'none',
        stroke: 'linear-gradient(#f97316,#facc15)',
        strokeWidth: 6,
        curve: true,
        points: [
          [100, 220],
          [180, 160],
          [300, 240],
          [420, 180]
        ],
        scale: 1,
        createdAt: 2
      }
    ];

    const svg = shapesToSvg(shapes, 500, 360);

    expect(svg).toContain('<linearGradient');
    expect(svg).toContain('stop-color="#f8fbff"');
    expect(svg).toContain('stop-color="#e0f2fe"');
    expect(svg).toContain('fill="url(#gradient-background-1)"');
    expect(svg).toContain('id="gradient-path-1-stroke"');
    expect(svg).toContain('stroke="url(#gradient-path-1-stroke)"');
    expect(svg).toContain(' Q ');
  });
});
