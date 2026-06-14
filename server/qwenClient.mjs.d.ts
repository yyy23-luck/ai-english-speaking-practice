import type { CanvasSize, DrawingPlan } from '../src/types/drawingPlan';

export interface QwenPlanOptions {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  planningMode?: 'fast' | 'complex';
  enableThinking?: boolean;
  fetcher?: typeof fetch;
}

export interface QwenPlanInput {
  text?: string;
  alternatives?: string[];
  effectiveHistory?: string[];
  canvasContext?: unknown;
}

export function planDrawingWithQwen(
  input: string | QwenPlanInput,
  canvas: CanvasSize,
  options?: QwenPlanOptions
): Promise<DrawingPlan>;
