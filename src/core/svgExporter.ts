import type { Shape } from '../types/shape';
import { paintToCss, parseLinearGradient } from './paint';

export function shapesToSvg(shapes: Shape[], width: number, height: number): string {
  const sortedShapes = [...shapes].sort((a, b) => (a.layer ?? 0) - (b.layer ?? 0) || a.createdAt - b.createdAt);
  const gradientDefs = sortedShapes.flatMap(buildSvgGradientDefs).join('');
  const elements = sortedShapes
    .map(shapeToSvgElement)
    .filter(Boolean)
    .join('\n  ');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `  <defs><filter id="soft-shadow" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#0f172a" flood-opacity="0.2"/></filter>${gradientDefs}</defs>`,
    '  <rect width="100%" height="100%" fill="#ffffff"/>',
    elements ? `  ${elements}` : '',
    '</svg>'
  ]
    .filter(Boolean)
    .join('\n');
}

export function shapeToSvgElement(shape: Shape): string {
  const fill = buildSvgPaintValue(shape, shape.fill ?? shape.color, 'fill');
  const stroke = shape.stroke && shape.stroke !== 'none' ? buildSvgPaintValue(shape, shape.stroke, 'stroke') : '';
  const strokeAttrs = stroke ? ` stroke="${stroke}" stroke-width="${shape.strokeWidth ?? 2}" stroke-linecap="round" stroke-linejoin="round"` : '';
  const styleAttrs = buildSvgStyleAttrs(shape);
  const transform = buildSvgTransform(shape);

  switch (shape.type) {
    case 'circle':
      return `<circle id="${escapeAttribute(shape.id)}" cx="${shape.x}" cy="${shape.y}" r="${shape.radius ?? 48}" fill="${fill}"${strokeAttrs}${styleAttrs}${transform}/>`;
    case 'sun':
      return drawSunSvg(shape, fill, transform);
    case 'rect':
      return `<rect id="${escapeAttribute(shape.id)}" x="${shape.x - (shape.width ?? 120) / 2}" y="${shape.y - (shape.height ?? 80) / 2}" width="${shape.width ?? 120}" height="${shape.height ?? 80}" fill="${fill}"${strokeAttrs}${styleAttrs}${transform}/>`;
    case 'ellipse':
      return `<ellipse id="${escapeAttribute(shape.id)}" cx="${shape.x}" cy="${shape.y}" rx="${(shape.width ?? 120) / 2}" ry="${(shape.height ?? 80) / 2}" fill="${fill}"${strokeAttrs}${styleAttrs}${transform}/>`;
    case 'polygon':
      return drawFreePolygonSvg(shape, fill, strokeAttrs, styleAttrs, transform);
    case 'path':
      return drawFreePathSvg(shape, fill, strokeAttrs, styleAttrs, transform);
    case 'triangle':
      return drawTriangleSvg(shape, fill, transform);
    case 'line':
      return `<line id="${escapeAttribute(shape.id)}" x1="${shape.x - (shape.width ?? 180) / 2}" y1="${shape.y}" x2="${shape.x + (shape.width ?? 180) / 2}" y2="${shape.y}" stroke="${fill}" stroke-width="${shape.height ?? 4}" stroke-linecap="round"${transform}/>`;
    case 'arrow':
      return drawArrowSvg(shape, fill, transform);
    case 'text':
      return `<text id="${escapeAttribute(shape.id)}" x="${shape.x}" y="${shape.y}" fill="${fill}" font-size="${Math.max(22, Math.min(48, (shape.height ?? 44) * 0.8))}" font-family="Microsoft YaHei, PingFang SC, sans-serif" font-weight="600" text-anchor="middle" dominant-baseline="middle"${transform}>${escapeText(shape.text ?? '文字')}</text>`;
    case 'house':
      return drawHouseSvg(shape, fill, transform);
    case 'tree':
      return drawTreeSvg(shape, fill, transform);
    default:
      return '';
  }
}

function buildSvgTransform(shape: Shape): string {
  const transforms: string[] = [];
  if (shape.rotation) {
    transforms.push(`rotate(${shape.rotation} ${shape.x} ${shape.y})`);
  }
  const scale = shape.scale || 1;
  if (scale !== 1) {
    transforms.push(`translate(${shape.x} ${shape.y}) scale(${scale}) translate(${-shape.x} ${-shape.y})`);
  }

  return transforms.length ? ` transform="${transforms.join(' ')}"` : '';
}

function buildSvgStyleAttrs(shape: Shape): string {
  const attrs: string[] = [];
  if (typeof shape.opacity === 'number') {
    attrs.push(`opacity="${shape.opacity}"`);
  }
  if (shape.shadow) {
    attrs.push('filter="url(#soft-shadow)"');
  }
  return attrs.length ? ` ${attrs.join(' ')}` : '';
}

function drawFreePolygonSvg(shape: Shape, fill: string, strokeAttrs: string, styleAttrs: string, transform: string): string {
  const points = (shape.points?.length ? shape.points : defaultPolygonPoints(shape))
    .map(([x, y]) => `${x},${y}`)
    .join(' ');
  return `<polygon id="${escapeAttribute(shape.id)}" points="${points}" fill="${fill}"${strokeAttrs}${styleAttrs}${transform}/>`;
}

function drawFreePathSvg(shape: Shape, fill: string, strokeAttrs: string, styleAttrs: string, transform: string): string {
  const points = shape.points?.length ? shape.points : defaultPathPoints(shape);
  const pathData = buildPathData(points, Boolean(shape.curve));
  const stroke = strokeAttrs || ` stroke="${paintToCss(shape.stroke ?? shape.color)}" stroke-width="${shape.strokeWidth ?? 4}" stroke-linecap="round" stroke-linejoin="round"`;
  return `<path id="${escapeAttribute(shape.id)}" d="${pathData}" fill="${fill}"${stroke}${styleAttrs}${transform}/>`;
}

function buildSvgPaintValue(shape: Shape, paint: string | undefined, channel: 'fill' | 'stroke'): string {
  if (paint === 'none') {
    return 'none';
  }

  return parseLinearGradient(paint) ? `url(#${gradientIdForShape(shape, channel)})` : paintToCss(paint);
}

function buildSvgGradientDefs(shape: Shape): string[] {
  return [
    buildSvgGradientDef(shape, shape.fill, 'fill'),
    buildSvgGradientDef(shape, shape.stroke, 'stroke')
  ].filter(Boolean);
}

function buildSvgGradientDef(shape: Shape, paint: string | undefined, channel: 'fill' | 'stroke'): string {
  const gradient = parseLinearGradient(paint);
  if (!gradient) {
    return '';
  }

  const id = gradientIdForShape(shape, channel);
  return `<linearGradient id="${id}" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="${paintToCss(gradient.from)}"/><stop offset="100%" stop-color="${paintToCss(gradient.to)}"/></linearGradient>`;
}

function gradientIdForShape(shape: Shape, channel: 'fill' | 'stroke'): string {
  const safeId = escapeAttribute(shape.id).replace(/[^a-zA-Z0-9_-]/g, '-');
  return channel === 'fill' ? `gradient-${safeId}` : `gradient-${safeId}-stroke`;
}

function buildPathData(points: [number, number][], curve: boolean): string {
  const [firstPoint] = points;
  if (!curve || points.length < 3) {
    return [`M ${firstPoint[0]} ${firstPoint[1]}`, ...points.slice(1).map(([x, y]) => `L ${x} ${y}`)].join(' ');
  }

  const segments = [`M ${firstPoint[0]} ${firstPoint[1]}`];
  for (let index = 1; index < points.length - 1; index += 1) {
    const [controlX, controlY] = points[index];
    const [nextX, nextY] = points[index + 1];
    segments.push(`Q ${controlX} ${controlY} ${(controlX + nextX) / 2} ${(controlY + nextY) / 2}`);
  }
  const [lastX, lastY] = points[points.length - 1];
  segments.push(`L ${lastX} ${lastY}`);
  return segments.join(' ');
}

function defaultPolygonPoints(shape: Shape): [number, number][] {
  const width = shape.width ?? 120;
  const height = shape.height ?? 100;
  return [
    [shape.x, shape.y - height / 2],
    [shape.x - width / 2, shape.y + height / 2],
    [shape.x + width / 2, shape.y + height / 2]
  ];
}

function defaultPathPoints(shape: Shape): [number, number][] {
  const width = shape.width ?? 160;
  return [
    [shape.x - width / 2, shape.y],
    [shape.x, shape.y - 30],
    [shape.x + width / 2, shape.y]
  ];
}

export function downloadSvg(shapes: Shape[], width: number, height: number): void {
  const svg = shapesToSvg(shapes, width, height);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `ai-voice-drawing-${Date.now()}.svg`;
  link.click();
  URL.revokeObjectURL(url);
}

function drawTriangleSvg(shape: Shape, fill: string, transform: string): string {
  const width = shape.width ?? 120;
  const height = shape.height ?? 100;
  const points = `${shape.x},${shape.y - height / 2} ${shape.x - width / 2},${shape.y + height / 2} ${shape.x + width / 2},${shape.y + height / 2}`;
  return `<polygon id="${escapeAttribute(shape.id)}" points="${points}" fill="${fill}"${transform}/>`;
}

function drawArrowSvg(shape: Shape, fill: string, transform: string): string {
  const width = shape.width ?? 180;
  const startX = shape.x - width / 2;
  const endX = shape.x + width / 2;
  const arrowSize = 18;

  return `<g id="${escapeAttribute(shape.id)}"${transform}>
    <line x1="${startX}" y1="${shape.y}" x2="${endX}" y2="${shape.y}" stroke="${fill}" stroke-width="${shape.height ?? 5}" stroke-linecap="round"/>
    <polygon points="${endX},${shape.y} ${endX - arrowSize},${shape.y - arrowSize * 0.65} ${endX - arrowSize},${shape.y + arrowSize * 0.65}" fill="${fill}"/>
  </g>`;
}

function drawSunSvg(shape: Shape, fill: string, transform: string): string {
  const radius = shape.radius ?? 48;
  const rays = Array.from({ length: 12 }, (_, index) => {
    const angle = (Math.PI * 2 * index) / 12;
    const startX = shape.x + Math.cos(angle) * (radius + 10);
    const startY = shape.y + Math.sin(angle) * (radius + 10);
    const endX = shape.x + Math.cos(angle) * (radius + 28);
    const endY = shape.y + Math.sin(angle) * (radius + 28);
    return `<line x1="${round(startX)}" y1="${round(startY)}" x2="${round(endX)}" y2="${round(endY)}" stroke="${fill}" stroke-width="5" stroke-linecap="round"/>`;
  }).join('\n    ');

  return `<g id="${escapeAttribute(shape.id)}"${transform}>
    ${rays}
    <circle cx="${shape.x}" cy="${shape.y}" r="${radius}" fill="${fill}"/>
  </g>`;
}

function drawHouseSvg(shape: Shape, fill: string, transform: string): string {
  const width = shape.width ?? 160;
  const height = shape.height ?? 130;
  const bodyHeight = height * 0.58;
  const roofHeight = height * 0.42;
  const bodyTop = shape.y - height / 2 + roofHeight;
  const bodyLeft = shape.x - width / 2;
  const roofPoints = `${shape.x},${shape.y - height / 2} ${bodyLeft - width * 0.08},${bodyTop} ${bodyLeft + width * 1.08},${bodyTop}`;

  return `<g id="${escapeAttribute(shape.id)}"${transform}>
    <rect x="${bodyLeft}" y="${bodyTop}" width="${width}" height="${bodyHeight}" fill="${fill}"/>
    <polygon points="${roofPoints}" fill="#b45309"/>
    <rect x="${shape.x - width * 0.12}" y="${bodyTop + bodyHeight * 0.34}" width="${width * 0.24}" height="${bodyHeight * 0.66}" fill="#ffffff"/>
    <rect x="${bodyLeft + width * 0.16}" y="${bodyTop + bodyHeight * 0.22}" width="${width * 0.2}" height="${bodyHeight * 0.22}" fill="#93c5fd"/>
    <rect x="${bodyLeft + width * 0.64}" y="${bodyTop + bodyHeight * 0.22}" width="${width * 0.2}" height="${bodyHeight * 0.22}" fill="#93c5fd"/>
  </g>`;
}

function drawTreeSvg(shape: Shape, fill: string, transform: string): string {
  const width = shape.width ?? 120;
  const height = shape.height ?? 150;
  const canopyY = shape.y - height * 0.18;

  return `<g id="${escapeAttribute(shape.id)}"${transform}>
    <rect x="${shape.x - width * 0.11}" y="${shape.y + height * 0.05}" width="${width * 0.22}" height="${height * 0.42}" fill="#8b5a2b"/>
    <circle cx="${shape.x}" cy="${canopyY}" r="${width * 0.28}" fill="${fill}"/>
    <circle cx="${shape.x - width * 0.25}" cy="${canopyY + 6}" r="${width * 0.28}" fill="${fill}"/>
    <circle cx="${shape.x + width * 0.25}" cy="${canopyY + 12}" r="${width * 0.28}" fill="${fill}"/>
  </g>`;
}

function escapeText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeAttribute(value: string): string {
  return escapeText(value).replace(/"/g, '&quot;');
}

function round(value: number): number {
  return Number(value.toFixed(2));
}
