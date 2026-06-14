# Chinese Shape Names Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist and display stable Chinese shape names, and allow those names to resolve action targets.

**Architecture:** Add one shared naming helper for Chinese labels, creation-time names, and display fallbacks. Shape creation stores the generated name, while UI, Qwen canvas context, and target lookup read from the same helper so visible names and actionable names stay aligned.

**Tech Stack:** React, TypeScript, Vitest, Vite.

---

### Task 1: Shared Shape Naming

**Files:**
- Modify: `src/types/shape.ts`
- Create: `src/core/shapeNames.ts`
- Test: `src/tests/shapeNames.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/tests/shapeNames.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createShapeDisplayName, getShapeDisplayName, getShapeTypeName } from '../core/shapeNames';
import type { Shape } from '../types/shape';

describe('shapeNames', () => {
  it('creates stable Chinese names from color, type, and existing same-type count', () => {
    const existing: Shape[] = [
      { id: 'circle-1', name: '红色圆形1', type: 'circle', x: 100, y: 100, radius: 30, color: 'red', scale: 1, createdAt: 1 },
      { id: 'rect-1', name: '蓝色矩形1', type: 'rect', x: 200, y: 100, width: 80, height: 60, color: 'blue', scale: 1, createdAt: 2 }
    ];

    expect(createShapeDisplayName({ type: 'circle', color: 'green' }, existing)).toBe('绿色圆形2');
    expect(createShapeDisplayName({ type: 'tree', color: 'green' }, existing)).toBe('绿色树1');
  });

  it('returns persisted names before derived fallback names', () => {
    const shape: Shape = {
      id: 'circle-2',
      name: '我的圆形',
      type: 'circle',
      x: 120,
      y: 140,
      radius: 40,
      color: 'red',
      scale: 1,
      createdAt: 3
    };

    expect(getShapeDisplayName(shape, 2)).toBe('我的圆形');
  });

  it('derives fallback names and type labels for older shapes without names', () => {
    const shape: Shape = {
      id: 'sun-1',
      type: 'sun',
      x: 120,
      y: 140,
      radius: 40,
      color: 'yellow',
      scale: 1,
      createdAt: 3
    };

    expect(getShapeDisplayName(shape, 1)).toBe('黄色太阳1');
    expect(getShapeTypeName('sun')).toBe('太阳');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/tests/shapeNames.test.ts`

Expected: FAIL because `src/core/shapeNames.ts` does not exist and `Shape.name` is not typed.

- [ ] **Step 3: Write minimal implementation**

Modify `src/types/shape.ts` by adding `name?: string;` to `Shape`.

Create `src/core/shapeNames.ts`:

```ts
import type { Shape } from '../types/shape';

export const shapeTypeNames: Record<Shape['type'], string> = {
  circle: '圆形',
  rect: '矩形',
  triangle: '三角形',
  line: '直线',
  arrow: '箭头',
  text: '文字',
  sun: '太阳',
  house: '房子',
  tree: '树'
};

export const shapeColorNames: Record<string, string> = {
  red: '红色',
  blue: '蓝色',
  green: '绿色',
  yellow: '黄色',
  black: '黑色',
  white: '白色',
  purple: '紫色',
  orange: '橙色',
  pink: '粉色',
  gray: '灰色'
};

export function createShapeDisplayName(
  shape: Pick<Shape, 'type' | 'color'>,
  existingShapes: Shape[]
): string {
  const sameTypeCount = existingShapes.filter((existingShape) => existingShape.type === shape.type).length;
  return `${getShapeColorName(shape.color)}${getShapeTypeName(shape.type)}${sameTypeCount + 1}`;
}

export function getShapeDisplayName(shape: Shape, sameTypeIndex: number): string {
  return shape.name?.trim() || `${getShapeColorName(shape.color)}${getShapeTypeName(shape.type)}${sameTypeIndex}`;
}

export function getShapeTypeName(type: Shape['type']): string {
  return shapeTypeNames[type];
}

export function getShapeColorName(color: string): string {
  return shapeColorNames[color] ?? color;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/tests/shapeNames.test.ts`

Expected: PASS.

### Task 2: Persist And Use Chinese Names

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/core/shapeFactory.ts`
- Modify: `src/core/canvasContext.ts`
- Modify: `src/components/ShapeList.tsx`
- Modify: `src/tests/canvasContext.test.ts`
- Create: `src/tests/appShapeTarget.test.ts`

- [ ] **Step 1: Write the failing tests**

Modify `src/tests/canvasContext.test.ts` expected names to real Chinese strings and include one persisted custom name:

```ts
expect(buildCanvasContext(shapes, 'rect-1')).toEqual({
  currentShapeId: 'rect-1',
  shapeCount: 2,
  shapes: [
    {
      id: 'circle-1',
      name: '红色圆形1',
      type: 'circle',
      typeName: '圆形',
      color: 'red',
      colorName: '红色',
      x: 120,
      y: 140,
      width: 80,
      height: 80,
      bounds: { left: 80, top: 100, right: 160, bottom: 180 }
    },
    {
      id: 'rect-1',
      name: '蓝色矩形1',
      type: 'rect',
      typeName: '矩形',
      color: 'blue',
      colorName: '蓝色',
      x: 300,
      y: 240,
      width: 100,
      height: 80,
      bounds: { left: 250, top: 200, right: 350, bottom: 280 }
    }
  ]
});
```

Create `src/tests/appShapeTarget.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { createShapesFromPlan, findTargetShape } from '../App';
import type { Shape } from '../types/shape';

describe('App shape names and targets', () => {
  it('persists Chinese names when creating shapes from a plan', () => {
    const existing: Shape[] = [
      { id: 'circle-1', name: '红色圆形1', type: 'circle', x: 100, y: 100, radius: 30, color: 'red', scale: 1, createdAt: 1 }
    ];

    const [shape] = createShapesFromPlan(
      [{ type: 'circle', x: 200, y: 200, radius: 40, color: 'green', scale: 1 }],
      existing
    );

    expect(shape.name).toBe('绿色圆形2');
  });

  it('finds targets by Chinese names', () => {
    const shapes: Shape[] = [
      { id: 'circle-1', name: '红色圆形1', type: 'circle', x: 100, y: 100, radius: 30, color: 'red', scale: 1, createdAt: 1 },
      { id: 'rect-1', name: '蓝色矩形1', type: 'rect', x: 200, y: 200, width: 80, height: 60, color: 'blue', scale: 1, createdAt: 2 }
    ];

    expect(findTargetShape({ shapes, currentShapeId: 'circle-1' }, '蓝色矩形1')?.id).toBe('rect-1');
    expect(findTargetShape({ shapes, currentShapeId: 'circle-1' }, '红色圆形1')?.id).toBe('circle-1');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- src/tests/canvasContext.test.ts src/tests/appShapeTarget.test.ts`

Expected: FAIL because `App` does not export `createShapesFromPlan` or `findTargetShape`, names are not persisted, and target lookup does not match Chinese names.

- [ ] **Step 3: Implement minimal integration**

Update `src/App.tsx`:

```ts
import { createShapeDisplayName, getShapeDisplayName } from './core/shapeNames';
```

Add `name` when creating planned shapes:

```ts
const draftShape = {
  id: createShapeId(plannedShape.type, baseShapes),
  type: plannedShape.type,
  x: plannedShape.x,
  y: plannedShape.y,
  width: plannedShape.width,
  height: plannedShape.height,
  radius: plannedShape.radius,
  color: plannedShape.color,
  text: plannedShape.text,
  scale: plannedShape.scale,
  createdAt: Date.now()
};

nextShapes.push({
  ...draftShape,
  name: createShapeDisplayName(draftShape, baseShapes)
});
```

Export the functions for direct unit tests:

```ts
export function createShapesFromPlan(...)
export function findTargetShape(...)
```

In `findTargetShape`, match Chinese display names:

```ts
const typeCounts = new Map<Shape['type'], number>();
return state.shapes.find((shape) => {
  const nextIndex = (typeCounts.get(shape.type) ?? 0) + 1;
  typeCounts.set(shape.type, nextIndex);
  return shape.id === target || shape.type === target || getShapeDisplayName(shape, nextIndex) === target;
});
```

Update `src/core/shapeFactory.ts` to import `createShapeDisplayName` and set `name` on the base shape before returning specialized shapes.

Update `src/core/canvasContext.ts` to import `getShapeColorName`, `getShapeDisplayName`, and `getShapeTypeName`, removing local duplicate label maps.

Update `src/components/ShapeList.tsx` to import `getShapeDisplayName` and show it in `<strong>`. Keep id visible in secondary text.

- [ ] **Step 4: Run focused tests**

Run: `npm test -- src/tests/shapeNames.test.ts src/tests/canvasContext.test.ts src/tests/appShapeTarget.test.ts`

Expected: PASS.

- [ ] **Step 5: Run full verification**

Run: `npm test`

Expected: all test files pass.

Run: `npm run build`

Expected: TypeScript and Vite build complete successfully.
