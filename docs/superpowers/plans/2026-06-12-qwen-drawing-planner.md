# Qwen Drawing Planner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace local rule execution with a Qwen-driven drawing planner that converts recognized Chinese text into validated shapes and actions.

**Architecture:** The frontend sends recognized text and canvas size to `/api/llm/plan-drawing`. The backend calls Qwen and normalizes JSON into `{ intentSummary, shapes, actions }`. The frontend applies validated shapes directly to `Shape[]` or executes supported actions.

**Tech Stack:** Vite, React, TypeScript, Canvas API, Express, Qwen OpenAI-compatible API, Vitest.

---

### Task 1: Define Drawing Plan Types And Normalizer

**Files:**
- Create: `src/types/drawingPlan.ts`
- Create: `src/core/drawingPlan.ts`
- Create: `src/tests/drawingPlan.test.ts`
- Create: `server/qwenDrawingPlanner.mjs`
- Create: `src/tests/qwenDrawingPlanner.test.ts`

- [ ] Add types for `DrawingPlan`, `PlannedShape`, and `DrawingPlanAction`.
- [ ] Add frontend plan sanitizer that clamps coordinates to the canvas.
- [ ] Add backend model-content parser that accepts `{"intentSummary":"","shapes":[],"actions":[]}`.
- [ ] Test multiple shapes, invalid shape filtering, and action parsing.

### Task 2: Add Qwen Planner API

**Files:**
- Modify: `server/qwenClient.mjs`
- Modify: `server/index.mjs`
- Create: `src/core/llmDrawingPlannerClient.ts`
- Create: `src/tests/llmDrawingPlannerClient.test.ts`

- [ ] Add `planDrawingWithQwen(text, canvas)` to call Qwen with canvas width and height.
- [ ] Add `POST /api/llm/plan-drawing`.
- [ ] Add frontend client for the endpoint.
- [ ] Test request payload and response validation.

### Task 3: Execute Drawing Plans In App

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/components/CommandPanel.tsx`
- Modify: `src/types/command.ts`

- [ ] Stop importing and using `parseCommand`.
- [ ] Send every recognized transcript to Qwen planner.
- [ ] Apply returned shapes in one history step.
- [ ] Execute actions: clear, undo, redo, save PNG, save SVG, delete latest/current.
- [ ] Display user intent summary and plan source.

### Task 4: Update Docs And Verification

**Files:**
- Modify: `README.md`
- Modify: `docs/DESIGN.md`

- [ ] Document the new flow: Web Speech API -> Qwen drawing planner -> Shape[] -> Canvas/SVG.
- [ ] State that local rule parsing is no longer used in the execution chain.
- [ ] Run `npm run test`.
- [ ] Run `npm run build`.
- [ ] Run `node --check server/index.mjs`.
