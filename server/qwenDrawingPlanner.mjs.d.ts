import type { CanvasSize, DrawingPlan } from '../src/types/drawingPlan';

export function normalizeDrawingPlanFromModelContent(content: string, canvas: CanvasSize, fallbackText?: string): DrawingPlan;
export function normalizeDrawingPlan(input: unknown, canvas: CanvasSize, fallbackText?: string): DrawingPlan;
