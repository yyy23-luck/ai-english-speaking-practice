import { describe, expect, it, vi } from 'vitest';
import { planDrawingWithQwen } from '../../server/qwenClient.mjs';

describe('Qwen drawing planner prompt', () => {
  it('tells the model not to repeat effective history as executable commands', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({ intentSummary: '移动当前图形', shapes: [], actions: [] })
            }
          }
        ]
      })
    });

    await planDrawingWithQwen(
      {
        text: '把它往右移动一点',
        alternatives: [],
        effectiveHistory: ['画一个红色圆形'],
        canvasContext: { currentShapeId: 'circle-1', shapeCount: 0, shapes: [] }
      },
      { width: 860, height: 560 },
      { apiKey: 'test-key', fetcher }
    );

    const [, init] = fetcher.mock.calls[0];
    const body = JSON.parse(String(init.body));
    const userMessage = body.messages.find((message: { role: string }) => message.role === 'user').content;

    expect(userMessage).toContain('历史有效指令只用于理解上下文引用，禁止重复执行历史有效指令。');
    expect(userMessage).toContain('本次只规划主识别文本对应的新绘图或编辑动作。');
  });

  it('guides the model to use detailed multi-point path and polygon shapes', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({ intentSummary: 'multi-point scene', shapes: [], actions: [] })
            }
          }
        ]
      })
    });

    await planDrawingWithQwen('draw clouds and mountains', { width: 860, height: 560 }, { apiKey: 'test-key', fetcher });

    const [, init] = fetcher.mock.calls[0];
    const body = JSON.parse(String(init.body));
    const systemMessage = body.messages.find((message: { role: string }) => message.role === 'system').content;

    expect(systemMessage).toContain('Detailed multi-point geometry');
    expect(systemMessage).toContain('points may contain up to 48 coordinate pairs');
    expect(systemMessage).toContain('clouds, mountains, rivers, roads, grass, stars, flowers, animal outlines');
  });

  it('uses fast deterministic planning settings for simple commands by default', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({ intentSummary: 'draw quickly', shapes: [], actions: [] })
            }
          }
        ]
      })
    });

    await planDrawingWithQwen('画一个红色圆形', { width: 860, height: 560 }, { apiKey: 'test-key', fetcher, model: 'qwen3-plus' });

    const [, init] = fetcher.mock.calls[0];
    const body = JSON.parse(String(init.body));

    expect(body).toMatchObject({
      model: 'qwen3-plus',
      temperature: 0.2,
      max_tokens: 900,
      enable_thinking: false,
      metadata: { planning_mode: 'fast' }
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('uses a larger planning budget for complex scene and composite-object commands', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({ intentSummary: 'complex bicycle scene', shapes: [], actions: [] })
            }
          }
        ]
      })
    });

    await planDrawingWithQwen('画一幅有太阳、房子、树和自行车的复杂场景', { width: 860, height: 560 }, {
      apiKey: 'test-key',
      fetcher,
      model: 'qwen3-plus'
    });

    const [, init] = fetcher.mock.calls[0];
    const body = JSON.parse(String(init.body));

    expect(body).toMatchObject({
      max_tokens: 2600,
      metadata: { planning_mode: 'complex' },
      enable_thinking: false
    });
  });

  it('allows speed-related planning settings to be overridden', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({ intentSummary: 'custom speed', shapes: [], actions: [] })
            }
          }
        ]
      })
    });

    await planDrawingWithQwen('draw a car', { width: 860, height: 560 }, {
      apiKey: 'test-key',
      fetcher,
      model: 'qwen-plus',
      planningMode: 'complex',
      temperature: 0.1,
      maxTokens: 900,
      timeoutMs: 5000,
      enableThinking: true
    });

    const [, init] = fetcher.mock.calls[0];
    const body = JSON.parse(String(init.body));

    expect(body).toMatchObject({
      temperature: 0.1,
      max_tokens: 900,
      metadata: { planning_mode: 'complex' },
      enable_thinking: true
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('guides the model to group composite objects for whole-object movement', async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({ intentSummary: 'move car', shapes: [], actions: [] })
            }
          }
        ]
      })
    });

    await planDrawingWithQwen(
      {
        text: 'move the small car left',
        canvasContext: {
          currentShapeId: 'rect-1',
          shapeCount: 3,
          shapes: [],
          groups: [
            {
              id: 'car-1',
              name: '小车',
              objectName: '小车',
              shapeIds: ['rect-1', 'circle-1', 'circle-2'],
              x: 240,
              y: 240,
              width: 140,
              height: 80,
              bounds: { left: 170, top: 200, right: 310, bottom: 280 }
            }
          ]
        }
      },
      { width: 860, height: 560 },
      { apiKey: 'test-key', fetcher }
    );

    const [, init] = fetcher.mock.calls[0];
    const body = JSON.parse(String(init.body));
    const systemMessage = body.messages.find((message: { role: string }) => message.role === 'system').content;
    const userMessage = body.messages.find((message: { role: string }) => message.role === 'user').content;

    expect(systemMessage).toContain('Composite object grouping');
    expect(systemMessage).toContain('objectName');
    expect(systemMessage).toContain('groupId');
    expect(systemMessage).toContain('move the whole composite object together');
    expect(userMessage).toContain('Composite object groups on canvas');
    expect(userMessage).toContain('groupId=car-1');
  });
});
