import { useCallback, useEffect, useRef, useState } from 'react';
import { CanvasBoard } from './components/CanvasBoard';
import { CommandPanel } from './components/CommandPanel';
import { HelpPanel } from './components/HelpPanel';
import { ShapeList } from './components/ShapeList';
import { VoiceControl } from './components/VoiceControl';
import { beautifyDrawingPlan } from './core/beautifyDrawingPlan';
import { buildCanvasContext } from './core/canvasContext';
import { getShapeBounds } from './core/drawingEngine';
import { requestDrawingPlan } from './core/llmDrawingPlannerClient';
import { createShapeDisplayName, getShapeDisplayName } from './core/shapeNames';
import { shouldSpeakExecutionResult, speakFeedback } from './core/speechFeedback';
import { createSpeechCommandConsumptionState, shouldConsumeSpeechTranscript } from './core/speechCommandConsumption';
import { downloadSvg } from './core/svgExporter';
import { useDrawingHistory } from './hooks/useDrawingHistory';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import type { CommandLogEntry } from './types/command';
import type { DrawingPlan, DrawingPlanAction, PlannedShape } from './types/drawingPlan';
import type { DrawingSnapshot, Shape } from './types/shape';
import { createLogId, createShapeId } from './utils/id';

const CANVAS_WIDTH = 860;
const CANVAS_HEIGHT = 560;

function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<DrawingSnapshot>({ shapes: [], currentShapeId: null });
  const speechCommandConsumptionRef = useRef(createSpeechCommandConsumptionState());
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [currentShapeId, setCurrentShapeId] = useState<string | null>(null);
  const [lastTranscript, setLastTranscript] = useState('');
  const [intentSummary, setIntentSummary] = useState('');
  const [executionResult, setExecutionResult] = useState('');
  const [logs, setLogs] = useState<CommandLogEntry[]>([]);
  const [effectiveHistory, setEffectiveHistory] = useState<string[]>([]);
  const history = useDrawingHistory();
  const speech = useSpeechRecognition();

  const applyState = useCallback((nextState: DrawingSnapshot) => {
    stateRef.current = nextState;
    setShapes(nextState.shapes);
    setCurrentShapeId(nextState.currentShapeId);
  }, []);

  const appendLog = useCallback((entry: Omit<CommandLogEntry, 'id' | 'createdAt'>) => {
    setLogs((current) =>
      [
        {
          ...entry,
          id: createLogId(),
          createdAt: Date.now()
        },
        ...current
      ].slice(0, 16)
    );
  }, []);

  const rememberEffectiveInstruction = useCallback((text: string) => {
    setEffectiveHistory((current) => [text, ...current.filter((item) => item !== text)].slice(0, 8));
  }, []);

  const executeText = useCallback(
    async (text: string) => {
      setLastTranscript(text);
      setIntentSummary('');
      setExecutionResult('正在请求千问理解用户意图并规划绘图或编辑动作...');

      let plan: DrawingPlan;
      try {
        plan = await requestDrawingPlan(
          text,
          { width: CANVAS_WIDTH, height: CANVAS_HEIGHT },
          speech.alternatives,
          buildCanvasContext(stateRef.current.shapes, stateRef.current.currentShapeId),
          effectiveHistory
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : '千问绘图规划失败';
        setExecutionResult(message);
        if (shouldSpeakExecutionResult()) {
          speakFeedback(message);
        }
        appendLog({ rawText: text, commandType: 'draw', result: `千问绘图规划失败：${message}` });
        return;
      }

      plan = beautifyDrawingPlan(plan, { width: CANVAS_WIDTH, height: CANVAS_HEIGHT }, text);
      setIntentSummary(plan.intentSummary);
      if (plan.shapes.length === 0 && plan.actions.length === 0) {
        const message = plan.intentSummary || '没有识别到有效绘图意图';
        setExecutionResult(message);
        if (shouldSpeakExecutionResult()) {
          speakFeedback(message);
        }
        appendLog({ rawText: text, commandType: 'draw', result: message });
        return;
      }

      let workingState = stateRef.current;
      const messages: string[] = [];
      let hasSuccessfulStep = false;

      if (plan.shapes.length > 0) {
        history.record(workingState);
        const plannedShapes = createShapesFromPlan(plan.shapes, workingState.shapes);
        workingState = {
          shapes: [...workingState.shapes, ...plannedShapes],
          currentShapeId: plannedShapes[plannedShapes.length - 1]?.id ?? workingState.currentShapeId
        };
        hasSuccessfulStep = true;
        messages.push(`已根据用户意图绘制 ${plannedShapes.length} 个图形`);
        appendLog({
          rawText: text,
          commandType: 'draw',
          result: `${plan.intentSummary}（千问绘图规划：${plannedShapes.length} 个图形）`
        });
      }

      plan.actions.forEach((action) => {
        const result = executePlannedAction(action, workingState, {
          canvas: canvasRef.current,
          undoHistory: history.undo,
          redoHistory: history.redo,
          recordHistory: history.record
        });
        workingState = result.state;
        hasSuccessfulStep = hasSuccessfulStep || result.success;
        messages.push(result.message);
        appendLog({
          rawText: text,
          commandType: actionToCommandType(action.type),
          result: `${result.message}（千问动作规划）`
        });
      });

      applyState(workingState);
      const finalMessage = messages.join('；');
      setExecutionResult(finalMessage);
      if (shouldSpeakExecutionResult()) {
        speakFeedback(finalMessage);
      }

      if (hasSuccessfulStep) {
        rememberEffectiveInstruction(text);
      }
    },
    [
      appendLog,
      applyState,
      effectiveHistory,
      history.record,
      history.redo,
      history.undo,
      rememberEffectiveInstruction,
      speech.alternatives
    ]
  );

  useEffect(() => {
    if (shouldConsumeSpeechTranscript(speechCommandConsumptionRef.current, speech.transcript)) {
      executeText(speech.transcript.trim());
    }
  }, [executeText, speech.transcript]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">Web Speech API + Qwen 3.7 Plus + Canvas / SVG</p>
          <h1>AI 语音绘图工具</h1>
        </div>
        <div className="header-stats">
          <span>对象 {shapes.length}</span>
          <span>撤销 {history.undoCount}</span>
          <span>重做 {history.redoCount}</span>
        </div>
      </header>

      <main className="workspace">
        <div className="left-column">
          <CanvasBoard ref={canvasRef} shapes={shapes} currentShapeId={currentShapeId} width={CANVAS_WIDTH} height={CANVAS_HEIGHT} />
          <VoiceControl
            isSupported={speech.isSupported}
            isListening={speech.isListening}
            status={speech.status}
            error={speech.error}
            interimTranscript={speech.interimTranscript}
            onStart={speech.startListening}
            onStop={speech.stopListening}
          />
        </div>

        <aside className="right-column">
          <CommandPanel transcript={lastTranscript || speech.transcript} intentSummary={intentSummary} result={executionResult} logs={logs} />
          <ShapeList shapes={shapes} currentShapeId={currentShapeId} />
          <HelpPanel />
        </aside>
      </main>
    </div>
  );
}

export function createShapesFromPlan(plannedShapes: PlannedShape[], existingShapes: Shape[]): Shape[] {
  const nextShapes: Shape[] = [];
  const usedGroupIds = new Set(existingShapes.map((shape) => shape.groupId).filter((groupId): groupId is string => Boolean(groupId)));
  const generatedGroupIdsByObjectName = new Map<string, string>();
  existingShapes.forEach((shape) => {
    if (shape.objectName && shape.groupId && !generatedGroupIdsByObjectName.has(shape.objectName)) {
      generatedGroupIdsByObjectName.set(shape.objectName, shape.groupId);
    }
  });

  plannedShapes.forEach((plannedShape) => {
    const baseShapes = [...existingShapes, ...nextShapes];
    const objectName = normalizeOptionalLabel(plannedShape.objectName, 40);
    const explicitGroupId = normalizeOptionalLabel(plannedShape.groupId, 64);
    const groupId = explicitGroupId ?? (objectName ? getGeneratedPlanGroupId(objectName, generatedGroupIdsByObjectName, usedGroupIds) : undefined);
    if (groupId) {
      usedGroupIds.add(groupId);
    }
    const draftShape = {
      id: createShapeId(plannedShape.type, baseShapes),
      objectName,
      groupId,
      type: plannedShape.type,
      x: plannedShape.x,
      y: plannedShape.y,
      width: plannedShape.width,
      height: plannedShape.height,
      radius: plannedShape.radius,
      color: plannedShape.color,
      fill: plannedShape.fill,
      stroke: plannedShape.stroke,
      strokeWidth: plannedShape.strokeWidth,
      opacity: plannedShape.opacity,
      rotation: plannedShape.rotation,
      layer: plannedShape.layer,
      shadow: plannedShape.shadow,
      points: plannedShape.points,
      curve: plannedShape.curve,
      text: plannedShape.text,
      scale: plannedShape.scale,
      createdAt: Date.now()
    };

    nextShapes.push({
      ...draftShape,
      name: createShapeDisplayName(draftShape, baseShapes)
    });
  });

  return nextShapes;
}

interface PlannedActionContext {
  canvas?: HTMLCanvasElement | null;
  recordHistory: (snapshot: DrawingSnapshot) => void;
  undoHistory: (currentSnapshot: DrawingSnapshot) => DrawingSnapshot | null;
  redoHistory: (currentSnapshot: DrawingSnapshot) => DrawingSnapshot | null;
}

interface PlannedActionResult {
  state: DrawingSnapshot;
  message: string;
  success: boolean;
}

interface MoveTargetResolution {
  target: Shape;
  movingShapeIds: Set<string>;
  anchorX: number;
  anchorY: number;
}

export function executePlannedAction(
  action: DrawingPlanAction,
  state: DrawingSnapshot,
  context: PlannedActionContext
): PlannedActionResult {
  if (action.type === 'select') {
    const target = findTargetShape(state, action.target);
    if (!target) {
      return { state, message: '没有找到要选中的图形', success: false };
    }

    return {
      state: { ...state, currentShapeId: target.id },
      message: `已选中 ${getShapeDisplayNameForState(state.shapes, target)}`,
      success: true
    };
  }

  if (action.type === 'move') {
    const moveTarget = resolveMoveTarget(state, action.target);
    if (!moveTarget) {
      return { state, message: '没有可移动的图形', success: false };
    }

    const target = moveTarget.target;
    context.recordHistory(state);
    const dx = (action.x ?? moveTarget.anchorX) - moveTarget.anchorX;
    const dy = (action.y ?? moveTarget.anchorY) - moveTarget.anchorY;
    const nextShapes = state.shapes.map((shape) => (moveTarget.movingShapeIds.has(shape.id) ? moveShapeByDelta(shape, dx, dy) : shape));

    return {
      state: { shapes: nextShapes, currentShapeId: moveTarget.target.id },
      message: `已移动 ${getShapeDisplayNameForState(state.shapes, target)}`,
      success: true
    };
  }

  if (action.type === 'resize') {
    const target = findTargetShape(state, action.target);
    if (!target) {
      return { state, message: '没有可缩放的图形', success: false };
    }

    const nextScale =
      typeof action.scale === 'number'
        ? action.scale
        : action.direction === 'scale-down'
          ? clamp(Number((target.scale * 0.85).toFixed(2)), 0.35, 3)
          : clamp(Number((target.scale * 1.18).toFixed(2)), 0.35, 3);

    context.recordHistory(state);
    const nextShapes = state.shapes.map((shape) => (shape.id === target.id ? { ...shape, scale: nextScale } : shape));

    return {
      state: { shapes: nextShapes, currentShapeId: target.id },
      message: `已调整 ${getShapeDisplayNameForState(state.shapes, target)}`,
      success: true
    };
  }

  if (action.type === 'clear') {
    if (state.shapes.length === 0) {
      return { state, message: '画布已经是空的', success: false };
    }
    context.recordHistory(state);
    return { state: { shapes: [], currentShapeId: null }, message: '已清空画布', success: true };
  }

  if (action.type === 'undo') {
    const previous = context.undoHistory(state);
    return { state: previous ?? state, message: previous ? '已撤销上一步' : '没有可撤销的步骤', success: Boolean(previous) };
  }

  if (action.type === 'redo') {
    const next = context.redoHistory(state);
    return { state: next ?? state, message: next ? '已重做上一步' : '没有可重做的步骤', success: Boolean(next) };
  }

  if (action.type === 'delete') {
    const target = findTargetShape(state, action.target);
    if (!target) {
      return { state, message: '没有可删除的图形', success: false };
    }

    context.recordHistory(state);
    const nextShapes = state.shapes.filter((shape) => shape.id !== target.id);
    return {
      state: { shapes: nextShapes, currentShapeId: nextShapes[nextShapes.length - 1]?.id ?? null },
      message: `已删除 ${getShapeDisplayNameForState(state.shapes, target)}`,
      success: true
    };
  }

  if (action.type === 'save') {
    if (state.shapes.length === 0) {
      return { state, message: '画布为空，暂无可导出的内容', success: false };
    }

    if (action.format === 'svg') {
      downloadSvg(state.shapes, CANVAS_WIDTH, CANVAS_HEIGHT);
      return { state, message: '已导出 SVG 矢量图', success: true };
    }

    if (!context.canvas) {
      return { state, message: '当前无法导出图片', success: false };
    }

    const link = document.createElement('a');
    link.download = `ai-voice-drawing-${Date.now()}.png`;
    link.href = context.canvas.toDataURL('image/png');
    link.click();
    return { state, message: '已导出 PNG 图片', success: true };
  }

  return { state, message: '未执行动作', success: false };
}

export function findTargetShape(state: DrawingSnapshot, target?: string): Shape | undefined {
  if (state.shapes.length === 0) {
    return undefined;
  }

  if (!target || target === 'current') {
    return state.shapes.find((shape) => shape.id === state.currentShapeId) ?? state.shapes[state.shapes.length - 1];
  }

  if (target === 'latest') {
    return state.shapes[state.shapes.length - 1];
  }

  const typeCounts = new Map<Shape['type'], number>();
  const normalizedTarget = target.trim();
  return state.shapes.find((shape) => {
    const nextIndex = (typeCounts.get(shape.type) ?? 0) + 1;
    typeCounts.set(shape.type, nextIndex);
    return (
      shape.id === normalizedTarget ||
      shape.type === normalizedTarget ||
      shape.groupId === normalizedTarget ||
      shape.objectName === normalizedTarget ||
      shape.name === normalizedTarget ||
      getShapeDisplayName(shape, nextIndex) === normalizedTarget
    );
  });
}

function resolveMoveTarget(state: DrawingSnapshot, target?: string): MoveTargetResolution | undefined {
  const targetShape = findTargetShape(state, target);
  if (!targetShape) {
    return undefined;
  }

  const groupedShapes = targetShape.groupId ? state.shapes.filter((shape) => shape.groupId === targetShape.groupId) : [];
  if (groupedShapes.length > 1) {
    const groupBounds = getGroupBounds(groupedShapes);
    return {
      target: targetShape,
      movingShapeIds: new Set(groupedShapes.map((shape) => shape.id)),
      anchorX: roundCoordinate(groupBounds.x + groupBounds.width / 2),
      anchorY: roundCoordinate(groupBounds.y + groupBounds.height / 2)
    };
  }

  return {
    target: targetShape,
    movingShapeIds: new Set([targetShape.id]),
    anchorX: targetShape.x,
    anchorY: targetShape.y
  };
}

function getGroupBounds(shapes: Shape[]) {
  const bounds = shapes.map(getShapeBounds);
  const left = Math.min(...bounds.map((bound) => bound.x));
  const top = Math.min(...bounds.map((bound) => bound.y));
  const right = Math.max(...bounds.map((bound) => bound.x + bound.width));
  const bottom = Math.max(...bounds.map((bound) => bound.y + bound.height));

  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top
  };
}

function getGeneratedPlanGroupId(
  objectName: string,
  generatedGroupIdsByObjectName: Map<string, string>,
  usedGroupIds: Set<string>
): string {
  const existing = generatedGroupIdsByObjectName.get(objectName);
  if (existing) {
    return existing;
  }

  const baseGroupId = `group-${hashText(objectName)}`;
  let groupId = baseGroupId;
  let index = 2;
  while (usedGroupIds.has(groupId)) {
    groupId = `${baseGroupId}-${index}`;
    index += 1;
  }

  generatedGroupIdsByObjectName.set(objectName, groupId);
  return groupId;
}

function hashText(value: string): string {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash.toString(36);
}

function normalizeOptionalLabel(value: string | undefined, maxLength: number): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}

function moveShapeByDelta(shape: Shape, dx: number, dy: number): Shape {
  return {
    ...shape,
    x: roundCoordinate(shape.x + dx),
    y: roundCoordinate(shape.y + dy),
    ...(shape.points
      ? {
          points: shape.points.map(([x, y]) => [roundCoordinate(x + dx), roundCoordinate(y + dy)] as [number, number])
        }
      : {})
  };
}

function roundCoordinate(value: number): number {
  return Number(value.toFixed(2));
}

function actionToCommandType(actionType: DrawingPlanAction['type']): CommandLogEntry['commandType'] {
  if (
    actionType === 'undo' ||
    actionType === 'redo' ||
    actionType === 'clear' ||
    actionType === 'save' ||
    actionType === 'delete' ||
    actionType === 'move' ||
    actionType === 'select' ||
    actionType === 'resize'
  ) {
    return actionType;
  }

  return 'draw';
}

function getShapeDisplayNameForState(shapes: Shape[], target: Shape): string {
  const typeCounts = new Map<Shape['type'], number>();
  for (const shape of shapes) {
    const nextIndex = (typeCounts.get(shape.type) ?? 0) + 1;
    typeCounts.set(shape.type, nextIndex);
    if (shape.id === target.id) {
      return getShapeDisplayName(shape, nextIndex);
    }
  }

  return target.id;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export default App;
