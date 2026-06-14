import { normalizeDrawingPlanFromModelContent } from './qwenDrawingPlanner.mjs';

const DEFAULT_QWEN_BASE_URL = 'https://dashscope.aliyuncs.com/compatible-mode/v1';
const DEFAULT_QWEN_MODEL = 'qwen3.7-max';
const DEFAULT_QWEN_TEMPERATURE = 0.2;
const DEFAULT_QWEN_MAX_TOKENS = 1800;
const DEFAULT_QWEN_TIMEOUT_MS = 15000;
const DEFAULT_QWEN_FAST_MAX_TOKENS = 900;
const DEFAULT_QWEN_FAST_TIMEOUT_MS = 8000;
const DEFAULT_QWEN_COMPLEX_MAX_TOKENS = 2600;
const DEFAULT_QWEN_COMPLEX_TIMEOUT_MS = 30000;
const DEFAULT_QWEN_ENABLE_THINKING = false;

export async function planDrawingWithQwen(input, canvas, options = {}) {
  const apiKey = options.apiKey ?? process.env.QWEN_API_KEY;
  if (!apiKey) {
    throw new Error('缺少 QWEN_API_KEY，请在 .env.local 中配置千问 API Key');
  }

  const text = typeof input === 'string' ? input : input?.text ?? '';
  const alternatives = Array.isArray(input?.alternatives) ? input.alternatives : [];
  const effectiveHistory = normalizeEffectiveHistory(input?.effectiveHistory);
  const canvasContext = normalizeCanvasContext(input?.canvasContext);
  const normalizedCanvas = {
    width: normalizeCanvasNumber(canvas?.width, 860),
    height: normalizeCanvasNumber(canvas?.height, 560)
  };
  const baseUrl = options.baseUrl ?? process.env.QWEN_BASE_URL ?? DEFAULT_QWEN_BASE_URL;
  const model = options.model ?? process.env.QWEN_MODEL ?? DEFAULT_QWEN_MODEL;
  const temperature = normalizeNumber(options.temperature ?? process.env.QWEN_TEMPERATURE, 0, 2, DEFAULT_QWEN_TEMPERATURE);
  const planningMode = options.planningMode ?? classifyPlanningMode(text);
  const modeDefaults = getPlanningModeDefaults(planningMode);
  const maxTokens = normalizeInteger(
    options.maxTokens ?? planningModeEnvValue(planningMode, 'MAX_TOKENS') ?? process.env.QWEN_MAX_TOKENS,
    256,
    4096,
    modeDefaults.maxTokens
  );
  const timeoutMs = normalizeInteger(
    options.timeoutMs ?? planningModeEnvValue(planningMode, 'TIMEOUT_MS') ?? process.env.QWEN_TIMEOUT_MS,
    1000,
    60000,
    modeDefaults.timeoutMs
  );
  const hasThinkingOverride = options.enableThinking !== undefined || process.env.QWEN_ENABLE_THINKING !== undefined || /qwen3|qwq/i.test(model);
  const enableThinking = normalizeBoolean(options.enableThinking ?? process.env.QWEN_ENABLE_THINKING, DEFAULT_QWEN_ENABLE_THINKING);
  const fetcher = options.fetcher ?? fetch;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  let response;
  try {
    response = await fetcher(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature,
        max_tokens: maxTokens,
        metadata: { planning_mode: planningMode },
        ...(hasThinkingOverride ? { enable_thinking: enableThinking } : {}),
        messages: [
          {
            role: 'system',
            content: buildDrawingPlannerPrompt(normalizedCanvas)
          },
          {
            role: 'user',
            content: buildUserPrompt(text, alternatives, canvasContext, effectiveHistory)
          }
        ]
      })
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error(`千问绘图规划超时，请缩短指令或稍后重试（${timeoutMs}ms）`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error?.message || `千问绘图规划请求失败：${response.status}`);
  }

  const content = payload?.choices?.[0]?.message?.content ?? '';
  return normalizeDrawingPlanFromModelContent(content, normalizedCanvas, text);
}

function buildUserPrompt(text, alternatives, canvasContext, effectiveHistory) {
  return [
    '以下内容来自浏览器语音识别，可能存在同音字、近音词或断句错误。',
    `主识别文本：${text}`,
    alternatives.length > 0 ? `候选文本：${alternatives.map((item, index) => `${index + 1}. ${item}`).join('；')}` : '候选文本：无',
    buildEffectiveHistoryPrompt(effectiveHistory),
    buildCanvasContextPrompt(canvasContext),
    '历史有效指令只用于理解上下文引用，禁止重复执行历史有效指令。',
    '本次只规划主识别文本对应的新绘图或编辑动作。',
    '请结合历史有效指令和当前画布状态理解用户意图。当前画布状态是对象身份和坐标的事实来源。',
    '例如“它、这个、刚才那个、再往右一点、继续移动”应结合历史有效指令和 currentShapeId 判断对象，再根据当前坐标输出最终动作 JSON。',
    '例如“把红色圆形1移到蓝色矩形1右边”，请根据蓝色矩形1的边界和红色圆形1的尺寸计算红色圆形1的新中心坐标，并输出 move action 的 x/y。'
  ].join('\n');
}

function buildEffectiveHistoryPrompt(effectiveHistory) {
  if (!effectiveHistory.length) {
    return '历史有效指令：无';
  }

  return [
    '历史有效指令（最近在前，仅用于理解上下文引用，不可替代当前画布状态）：',
    ...effectiveHistory.map((item, index) => `${index + 1}. ${item}`)
  ].join('\n');
}

function buildCanvasContextPrompt(canvasContext) {
  if (!canvasContext.shapes.length && !canvasContext.groups?.length) {
    return '当前画布：空画布。';
  }

  const groupLines = canvasContext.groups?.length
    ? canvasContext.groups
        .map(
          (group, index) =>
            `${index + 1}. ${group.name || group.objectName || group.id}: groupId=${group.id}, parts=${group.shapeIds.join(',')}, center=(${group.x},${group.y}), size=${group.width}x${group.height}, bounds=left ${group.bounds.left}, top ${group.bounds.top}, right ${group.bounds.right}, bottom ${group.bounds.bottom}`
        )
        .join('\n')
    : 'none';
  const shapeLines = canvasContext.shapes
    .map((shape, index) => {
      const currentMarker = shape.id === canvasContext.currentShapeId ? '，当前选中' : '';
      return `${index + 1}. ${shape.name || shape.id}：id=${shape.id}，类型=${shape.typeName || shape.type}，颜色=${shape.colorName || shape.color}，中心=(${shape.x},${shape.y})，尺寸=${shape.width}x${shape.height}，边界=left ${shape.bounds.left}, top ${shape.bounds.top}, right ${shape.bounds.right}, bottom ${shape.bounds.bottom}${currentMarker}`;
    })
    .join('\n');

  return [
    `当前画布已有 ${canvasContext.shapeCount} 个图形。已有图形对象名、位置和边界如下：`,
    shapeLines,
    `Composite object groups on canvas:\n${groupLines}`,
    'If the user names a grouped object such as a car, bicycle, robot, 自行车, or 小车, use that objectName or groupId as the action target. Move actions should move the whole composite object together; x/y should be the final center of the named object group bounds, not the center of one part.',
    '规划新增图形或编辑图形时必须优先参考已有图形对象名、中心点和边界。',
    '如果用户说“旁边、上面、下面、左边、右边、对齐、靠近”，请参考已有图形边界计算最终坐标，保持至少 20 像素间距，除非用户明确要求重叠。',
    '如果用户说“它、这个、刚才那个、当前图形”，优先指向 currentShapeId；没有 currentShapeId 时指向最后一个图形。'
  ].join('\n');
}

function buildDrawingPlannerPrompt(canvas) {
  return [
    'Style extension: fill/stroke may use safe hex colors like #2563eb, none, or linear-gradient(#f8fbff,#e0f2fe); path may set curve:true for smooth curves.',
    'Detailed multi-point geometry: polygon and path points may contain up to 48 coordinate pairs. Use multi-point path/polygon for clouds, mountains, rivers, roads, grass, stars, flowers, animal outlines, decorative curves, silhouettes, and irregular natural objects instead of approximating them with only circles or rectangles.',
    'Composite object grouping: when one real object is made of multiple shapes, give every part the same objectName and groupId. Examples: 自行车 frame, wheels, handlebar, seat, pedal all use objectName:"自行车" and groupId:"bicycle-1"; 小车 body, wheels, windows, headlights all use objectName:"小车" and groupId:"car-1"; robot head/body/arms use one groupId. This lets later commands move the whole composite object together.',
    'When adding a new part to an existing grouped object, reuse the existing groupId from canvas context. When creating a new composite object, create a short stable groupId and reuse it on all parts in this response.',
    'For move actions targeting a composite object group, use objectName or groupId as target; the frontend will translate every part in that group by the same offset. For commands like "把自行车往左边移动", target should be "自行车" or its groupId and x/y should describe the new center of the whole bicycle group.',
    'For organic objects, prefer 8-24 points; for detailed silhouettes, use 24-48 points. Set path curve:true for smooth clouds, rivers, waves, grass edges, light trails, and flowing outlines. Use polygon for closed angular shapes such as mountains, stars, roofs, rocks, flags, and faceted silhouettes.',
    'Prefer polished illustration composition: add soft background blocks, layers, varied sizes, gentle strokes, and avoid rough grid-like layouts.',
    '你是 AI 语音绘图工具的中文绘图和编辑意图规划器。',
    '你必须根据用户自然语言、历史有效指令和当前画布状态，直接输出可执行的结构化 JSON。',
    '只输出 JSON，不要解释，不要 Markdown，不要代码块。',
    '输出格式必须是 {"intentSummary":"...","shapes":[...],"actions":[...]}。',
    `画布尺寸为 width=${canvas.width}, height=${canvas.height}，坐标原点在左上角，x 向右增大，y 向下增大。`,
    'shapes 是本次需要新增绘制的图形数组，可以同时包含多个图形。',
    '每个 shape 必须包含 type, x, y, color, scale，并尽量包含 width/height、radius 或 points。',
    'type 只能是 circle, rect, triangle, line, arrow, text, sun, house, tree, ellipse, polygon, path。',
    'color 只能是 red, blue, green, yellow, black, white, purple, orange, pink, gray。',
    '为了让画面更好看，请像矢量插画师一样规划构图：优先使用 layer 分层，背景 layer 用较小数字，主体 layer 用较大数字；主体应更大、更居中，装饰元素更小、更淡。',
    '可选样式字段：fill, stroke, strokeWidth, opacity, rotation, layer, shadow。fill/stroke 可用上述颜色或 none；opacity 范围 0.05 到 1；rotation 为角度；shadow 为 true/false。',
    'ellipse 用 width/height 表示椭圆；polygon 和 path 必须使用 points，格式为 [[x,y],[x,y],...]，points 坐标必须在画布内，最多 48 个点。',
    '云朵、山脉、河流、道路、草地、星星、花朵、动物轮廓、装饰曲线和不规则自然物体应优先使用多点 path 或 polygon；不要只用圆形、矩形粗略代替。云朵/河流/波浪/草地边缘使用 path 且 curve:true，山峰/星星/岩石/旗帜使用 polygon。',
    '多点图形点数建议：简单装饰 4-8 点，自然轮廓 8-24 点，复杂轮廓 24-48 点。points 应按绘制顺序排列，闭合区域用 polygon 或带 fill 的 path，开放线条用 fill:"none" 的 path。',
    '复杂场景应拆成 6 到 18 个简单矢量元素：背景色块、远景、中景、主体、细节和装饰。避免所有元素同色、同大小、同层级。',
    '文字图形 type 为 text，必须包含 text 字段。',
    'actions 用于编辑或非新增图形操作，只能包含 move, select, resize, delete, clear, undo, redo, save。',
    'move action 必须包含 target, x, y，其中 x/y 是目标图形移动后的最终中心坐标，不能输出 left/right/center 这类位置词。',
    'select/delete/resize action 的 target 应优先使用当前画布里的中文对象名，也可以使用 id。',
    'resize action 可以输出 {"type":"resize","target":"...","scale":1.5} 或 {"type":"resize","target":"...","direction":"scale-up"}。',
    '保存 SVG 时输出 {"type":"save","format":"svg"}；保存图片时输出 {"type":"save","format":"png"}。',
    '如果用户一句话要求多个图形或多个编辑动作，必须按执行顺序输出多个对象。',
    '用户输入来自语音识别，请主动纠正常见近音错误，例如原型->圆形、圆型->圆形、方快->方块、数->树、太远->太阳。',
    '如果用户表达无法形成绘图或动作，返回 {"intentSummary":"未能识别有效绘图意图","shapes":[],"actions":[]}.'
  ].join('\n');
}

function normalizeCanvasNumber(value, fallback) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : fallback;
}

function classifyPlanningMode(text) {
  const normalized = String(text ?? '').trim().toLowerCase();
  if (!normalized) {
    return 'fast';
  }

  const complexPatterns = [
    /复杂|详细|精细|完整|一幅|场景|故事|插画|海报|背景|风景|城市|太空|森林|校园|公园|房子.*树|树.*房子/,
    /小车|汽车|自行车|机器人|人物|动物|猫|狗|鸟|船|飞机|火箭|建筑|城堡/,
    /包含|组成|以及|同时|旁边.*再|多个|几个|一排|一组|很多|不少|丰富/,
    /cloud|mountain|river|scene|background|poster|bicycle|robot|vehicle|landscape/
  ];
  if (complexPatterns.some((pattern) => pattern.test(normalized))) {
    return 'complex';
  }

  const actionPattern = /移动|移到|挪|放大|缩小|选择|选中|删除|撤销|重做|恢复|清空|保存|导出|move|resize|select|delete|undo|redo|clear|save|export/;
  const simpleShapePattern = /圆|圆形|矩形|方形|三角形|直线|箭头|文字|太阳|circle|rect|triangle|line|arrow|text|sun/;
  const connectorCount = (normalized.match(/然后|并且|同时|接着|之后|再|，|,|和|及|以及/g) ?? []).length;
  if (normalized.length <= 36 && connectorCount <= 1 && (actionPattern.test(normalized) || simpleShapePattern.test(normalized))) {
    return 'fast';
  }

  return normalized.length > 48 || connectorCount >= 2 ? 'complex' : 'fast';
}

function getPlanningModeDefaults(planningMode) {
  if (planningMode === 'complex') {
    return {
      maxTokens: DEFAULT_QWEN_COMPLEX_MAX_TOKENS,
      timeoutMs: DEFAULT_QWEN_COMPLEX_TIMEOUT_MS
    };
  }

  return {
    maxTokens: DEFAULT_QWEN_FAST_MAX_TOKENS,
    timeoutMs: DEFAULT_QWEN_FAST_TIMEOUT_MS
  };
}

function planningModeEnvValue(planningMode, suffix) {
  const mode = planningMode === 'complex' ? 'COMPLEX' : 'FAST';
  return process.env[`QWEN_${mode}_${suffix}`];
}

function normalizeNumber(value, min, max, fallback) {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, number));
}

function normalizeInteger(value, min, max, fallback) {
  return Math.round(normalizeNumber(value, min, max, fallback));
}

function normalizeBoolean(value, fallback) {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value !== 'string') {
    return fallback;
  }

  const normalized = value.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) {
    return true;
  }
  if (['0', 'false', 'no', 'off'].includes(normalized)) {
    return false;
  }

  return fallback;
}

function normalizeCanvasContext(input) {
  if (!input || typeof input !== 'object') {
    return { currentShapeId: null, shapeCount: 0, shapes: [], groups: [] };
  }

  return {
    currentShapeId: typeof input.currentShapeId === 'string' ? input.currentShapeId : null,
    shapeCount: Number(input.shapeCount || 0),
    shapes: Array.isArray(input.shapes) ? input.shapes : [],
    groups: Array.isArray(input.groups) ? input.groups : []
  };
}

function normalizeEffectiveHistory(input) {
  return Array.isArray(input)
    ? input
        .filter((item) => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 8)
        .map((item) => item.slice(0, 120))
    : [];
}
