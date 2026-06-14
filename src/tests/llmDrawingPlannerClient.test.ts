import { describe, expect, it, vi } from 'vitest';
import { requestDrawingPlan } from '../core/llmDrawingPlannerClient';

describe('llmDrawingPlannerClient', () => {
  it('requests a drawing plan with speech alternatives, canvas context, and effective history', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'Content-Type': 'application/json' }),
      json: async () => ({
        plan: {
          intentSummary: '画红圆和蓝矩形',
          shapes: [
            { type: 'circle', x: 120, y: 130, radius: 40, color: 'red', scale: 1 },
            { type: 'rect', x: 260, y: 140, width: 100, height: 70, color: 'blue', scale: 1 }
          ],
          actions: []
        },
        source: 'qwen'
      })
    });

    await expect(
      requestDrawingPlan(
        '画红圆和蓝矩形',
        { width: 860, height: 560 },
        ['画红圆和蓝矩形', '画红原和蓝矩形'],
        {
          currentShapeId: 'circle-1',
          shapeCount: 1,
          shapes: [
            {
              id: 'circle-1',
              name: '红色圆形1',
              type: 'circle',
              typeName: '圆形',
              color: 'red',
              colorName: '红色',
              x: 120,
              y: 130,
              width: 80,
              height: 80,
              bounds: { left: 80, top: 90, right: 160, bottom: 170 }
            }
          ]
        },
        ['画一个红色圆形', '画一个蓝色矩形'],
        fetcher
      )
    ).resolves.toMatchObject({
      intentSummary: '画红圆和蓝矩形',
      shapes: [
        { type: 'circle', x: 120, y: 130, radius: 40, color: 'red' },
        { type: 'rect', x: 260, y: 140, width: 100, height: 70, color: 'blue' }
      ],
      actions: []
    });

    const [, requestInit] = fetcher.mock.calls[0];
    const body = JSON.parse(String(requestInit.body));

    expect(requestInit).toMatchObject({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    expect(body).toMatchObject({
      text: '画红圆和蓝矩形',
      alternatives: ['画红圆和蓝矩形', '画红原和蓝矩形'],
      effectiveHistory: ['画一个红色圆形', '画一个蓝色矩形'],
      canvas: { width: 860, height: 560 },
      canvasContext: {
        currentShapeId: 'circle-1',
        shapeCount: 1,
        shapes: [
          expect.objectContaining({
            id: 'circle-1',
            name: '红色圆形1',
            typeName: '圆形',
            bounds: { left: 80, top: 90, right: 160, bottom: 170 }
          })
        ]
      }
    });
  });

  it('throws the backend error message when planning fails', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: false,
      headers: new Headers({ 'Content-Type': 'application/json' }),
      json: async () => ({ error: '千问绘图规划失败' })
    });

    await expect(requestDrawingPlan('画图', { width: 860, height: 560 }, fetcher)).rejects.toThrow('千问绘图规划失败');
  });

  it('reports a clear error when the API returns an HTML page instead of JSON', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'Content-Type': 'text/html' }),
      text: async () => '<!DOCTYPE html><html><body>Vite app</body></html>'
    });

    await expect(requestDrawingPlan('画图', { width: 860, height: 560 }, fetcher)).rejects.toThrow(
      '绘图规划接口返回了 HTML，请确认已使用 npm run dev:all 启动后端，并通过 http://localhost:5173 访问页面'
    );
  });
});
