import { colorToCss } from '../utils/colorMap';

const allowedPaintNames = new Set(['red', 'blue', 'green', 'yellow', 'black', 'white', 'purple', 'orange', 'pink', 'gray']);
const hexColorPattern = /^#[0-9a-f]{6}$/i;

export interface LinearGradientPaint {
  from: string;
  to: string;
}

export function normalizePaint(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }

  const trimmed = value.trim();
  if (trimmed === 'none' || allowedPaintNames.has(trimmed) || hexColorPattern.test(trimmed)) {
    return trimmed;
  }

  const gradient = parseLinearGradient(trimmed);
  if (!gradient) {
    return undefined;
  }

  return `linear-gradient(${gradient.from},${gradient.to})`;
}

export function parseLinearGradient(value: string | undefined): LinearGradientPaint | null {
  if (!value) {
    return null;
  }

  const match = value.trim().match(/^linear-gradient\(\s*([^,()]+)\s*,\s*([^,()]+)\s*\)$/i);
  if (!match) {
    return null;
  }

  const from = normalizePaintStop(match[1]);
  const to = normalizePaintStop(match[2]);
  return from && to ? { from, to } : null;
}

export function paintToCss(value: string | undefined): string {
  return colorToCss(value);
}

function normalizePaintStop(value: string): string | undefined {
  const trimmed = value.trim();
  if (allowedPaintNames.has(trimmed) || hexColorPattern.test(trimmed)) {
    return trimmed;
  }

  return undefined;
}
