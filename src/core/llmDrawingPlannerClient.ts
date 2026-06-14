import { normalizeDrawingPlan } from './drawingPlan';
import type { CanvasContext, CanvasSize, DrawingPlan } from '../types/drawingPlan';

type Fetcher = typeof fetch;

interface DrawingPlanResponse {
  plan?: unknown;
  error?: string;
}

const htmlResponseMessage =
  '绘图规划接口返回了 HTML，请确认已使用 npm run dev:all 启动后端，并通过 http://localhost:5173 访问页面';

export async function requestDrawingPlan(
  text: string,
  canvas: CanvasSize,
  alternativesOrFetcher: string[] | Fetcher = [],
  canvasContextOrFetcher: CanvasContext | Fetcher | null = null,
  effectiveHistoryOrFetcher: string[] | Fetcher = [],
  maybeFetcher: Fetcher = fetch
): Promise<DrawingPlan> {
  const alternatives = Array.isArray(alternativesOrFetcher) ? alternativesOrFetcher : [];
  const canvasContext =
    canvasContextOrFetcher && typeof canvasContextOrFetcher === 'object' && 'shapes' in canvasContextOrFetcher ? canvasContextOrFetcher : null;
  const effectiveHistory = Array.isArray(effectiveHistoryOrFetcher) ? effectiveHistoryOrFetcher : [];
  const fetcher =
    typeof alternativesOrFetcher === 'function'
      ? alternativesOrFetcher
      : typeof canvasContextOrFetcher === 'function'
        ? canvasContextOrFetcher
        : typeof effectiveHistoryOrFetcher === 'function'
          ? effectiveHistoryOrFetcher
          : maybeFetcher;

  const response = await fetcher('/api/llm/plan-drawing', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, alternatives, canvasContext, effectiveHistory, canvas })
  });

  const contentType = response.headers?.get?.('content-type') ?? '';
  if (contentType.includes('text/html')) {
    throw new Error(htmlResponseMessage);
  }

  const payload = await readJsonResponse(response);
  if (!response.ok) {
    throw new Error(payload.error || '千问绘图规划失败');
  }

  return normalizeDrawingPlan(payload.plan ?? {}, canvas, text);
}

async function readJsonResponse(response: Response): Promise<DrawingPlanResponse> {
  try {
    return (await response.json()) as DrawingPlanResponse;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(htmlResponseMessage);
    }

    throw error;
  }
}
