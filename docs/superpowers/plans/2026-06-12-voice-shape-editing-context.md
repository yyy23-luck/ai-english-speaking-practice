# Voice Shape Editing Context Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow voice commands to edit existing shapes using Chinese object names, current shape coordinates, and recent successful instruction text.

**Architecture:** Extend the drawing plan action schema to include `move`, `select`, and `resize`, with move actions carrying final canvas coordinates. Pass effective instruction history from the frontend to the backend prompt while keeping current canvas geometry as the source of truth.

**Tech Stack:** React, TypeScript, Vitest, Express, Qwen OpenAI-compatible API.

---

### Task 1: Frontend Action Schema Normalization

**Files:**
- Modify: `src/types/drawingPlan.ts`
- Modify: `src/core/drawingPlan.ts`
- Modify: `src/tests/drawingPlan.test.ts`

- [ ] **Step 1: Write failing tests**

Add tests to `src/tests/drawingPlan.test.ts`:

```ts
it('keeps editing actions and clamps move coordinates and resize scale', () => {
  const plan = normalizeDrawingPlan(
    {
      intentSummary: '编辑已有图形',
      shapes: [],
      actions: [
        { type: 'select', target: '红色圆形1' },
        { type: 'move', target: '红色圆形1', x: 9999, y: -20 },
        { type: 'resize', target: '红色圆形1', scale: 9 },
        { type: 'resize', target: '红色圆形1', direction: 'scale-down' }
      ]
    },
    { width: 860, height: 560 }
  );

  expect(plan.actions).toEqual([
    { type: 'select', target: '红色圆形1' },
    { type: 'move', target: '红色圆形1', x: 860, y: 0 },
    { type: 'resize', target: '红色圆形1', scale: 3 },
    { type: 'resize', target: '红色圆形1', direction: 'scale-down' }
  ]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/tests/drawingPlan.test.ts`

Expected: FAIL because `move`, `select`, and `resize` are filtered out.

- [ ] **Step 3: Implement minimal schema support**

Update `src/types/drawingPlan.ts`:

```ts
import type { ResizeDirection, SaveFormat, ShapeCommandType } from './command';

export type DrawingPlanActionType = 'clear' | 'undo' | 'redo' | 'save' | 'delete' | 'move' | 'select' | 'resize';

export interface DrawingPlanAction {
  type: DrawingPlanActionType;
  target?: 'current' | 'latest' | string;
  format?: SaveFormat;
  x?: number;
  y?: number;
  scale?: number;
  direction?: ResizeDirection;
}
```

Update `src/core/drawingPlan.ts`:

```ts
const allowedActions = new Set(['clear', 'undo', 'redo', 'save', 'delete', 'move', 'select', 'resize']);
const allowedResizeDirections = new Set<ResizeDirection>(['scale-up', 'scale-down']);
```

In `normalizeAction(input, canvas)`, clamp `move.x`, `move.y`, `resize.scale`, and preserve valid `resize.direction`. Change the actions map call to pass `canvas`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/tests/drawingPlan.test.ts`

Expected: PASS.

### Task 2: Backend Action Schema And Prompt Context

**Files:**
- Modify: `server/qwenDrawingPlanner.mjs`
- Modify: `server/qwenClient.mjs`
- Modify: `server/index.mjs`
- Modify: `src/tests/qwenDrawingPlanner.test.ts`
- Modify: `src/tests/llmDrawingPlannerClient.test.ts`

- [ ] **Step 1: Write failing tests**

Add backend normalizer test to `src/tests/qwenDrawingPlanner.test.ts`:

```ts
it('keeps backend editing actions and clamps move coordinates and resize scale', () => {
  const plan = normalizeDrawingPlan(
    {
      intentSummary: '移动和缩放',
      shapes: [],
      actions: [
        { type: 'move', target: '红色圆形1', x: 900, y: -10 },
        { type: 'select', target: '红色圆形1' },
        { type: 'resize', target: '红色圆形1', scale: 8 }
      ]
    },
    { width: 860, height: 560 }
  );

  expect(plan.actions).toEqual([
    { type: 'move', target: '红色圆形1', x: 860, y: 0 },
    { type: 'select', target: '红色圆形1' },
    { type: 'resize', target: '红色圆形1', scale: 3 }
  ]);
});
```

Update `src/tests/llmDrawingPlannerClient.test.ts` to call `requestDrawingPlan` with an effective history array and assert the POST body includes `effectiveHistory`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/tests/qwenDrawingPlanner.test.ts src/tests/llmDrawingPlannerClient.test.ts`

Expected: FAIL because backend normalizer filters editing actions and client does not send history.

- [ ] **Step 3: Implement backend schema and history plumbing**

Update `server/qwenDrawingPlanner.mjs` allowed actions and normalizer with the same action fields as frontend.

Update `src/core/llmDrawingPlannerClient.ts` signature to accept `effectiveHistory: string[] = []`, and include it in JSON body.

Update `server/index.mjs` to sanitize `effectiveHistory` from the request body.

Update `server/qwenClient.mjs`:

- Read `input.effectiveHistory`.
- Sanitize to recent non-empty strings.
- Include the history section in `buildUserPrompt`.
- Update the system prompt to require `move`, `select`, and `resize` actions and final `x/y` for movement.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- src/tests/qwenDrawingPlanner.test.ts src/tests/llmDrawingPlannerClient.test.ts`

Expected: PASS.

### Task 3: Frontend Editing Execution And Effective History

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/tests/appShapeTarget.test.ts`

- [ ] **Step 1: Write failing tests**

Add tests to `src/tests/appShapeTarget.test.ts`:

```ts
import { executePlannedAction } from '../App';

it('moves a named shape to model-provided coordinates', () => {
  const shapes: Shape[] = [
    { id: 'circle-1', name: '红色圆形1', type: 'circle', x: 100, y: 100, radius: 30, color: 'red', scale: 1, createdAt: 1 }
  ];
  const history: Shape[][] = [];

  const result = executePlannedAction(
    { type: 'move', target: '红色圆形1', x: 320, y: 180 },
    { shapes, currentShapeId: 'circle-1' },
    {
      recordHistory: (snapshot) => history.push(snapshot.shapes),
      undoHistory: () => null,
      redoHistory: () => null
    }
  );

  expect(result.state.shapes[0]).toMatchObject({ x: 320, y: 180 });
  expect(result.state.currentShapeId).toBe('circle-1');
  expect(history).toHaveLength(1);
});

it('selects and resizes a shape by Chinese name', () => {
  const shapes: Shape[] = [
    { id: 'circle-1', name: '红色圆形1', type: 'circle', x: 100, y: 100, radius: 30, color: 'red', scale: 1, createdAt: 1 }
  ];

  const selected = executePlannedAction(
    { type: 'select', target: '红色圆形1' },
    { shapes, currentShapeId: null },
    { recordHistory: () => undefined, undoHistory: () => null, redoHistory: () => null }
  );
  const resized = executePlannedAction(
    { type: 'resize', target: '红色圆形1', scale: 1.5 },
    selected.state,
    { recordHistory: () => undefined, undoHistory: () => null, redoHistory: () => null }
  );

  expect(selected.state.currentShapeId).toBe('circle-1');
  expect(resized.state.shapes[0].scale).toBe(1.5);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/tests/appShapeTarget.test.ts`

Expected: FAIL because `executePlannedAction` is not exported and does not handle `move`, `select`, or `resize`.

- [ ] **Step 3: Implement editing execution and history tracking**

Export `executePlannedAction`.

In `App`, add:

```ts
const [effectiveHistory, setEffectiveHistory] = useState<string[]>([]);
```

Pass `effectiveHistory` into `requestDrawingPlan`.

After a request leads to at least one successful shape or action result, append the current text:

```ts
setEffectiveHistory((current) => [text, ...current.filter((item) => item !== text)].slice(0, 8));
```

Handle `move`, `select`, and `resize` in `executePlannedAction`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/tests/appShapeTarget.test.ts`

Expected: PASS.

### Task 4: Full Verification

**Files:**
- No new files.

- [ ] **Step 1: Run focused tests**

Run: `npm test -- src/tests/drawingPlan.test.ts src/tests/qwenDrawingPlanner.test.ts src/tests/llmDrawingPlannerClient.test.ts src/tests/appShapeTarget.test.ts`

Expected: PASS.

- [ ] **Step 2: Run full tests**

Run: `npm test`

Expected: all tests pass.

- [ ] **Step 3: Run production build**

Run: `npm run build`

Expected: TypeScript and Vite build successfully.
