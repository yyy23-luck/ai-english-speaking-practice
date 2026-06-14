# Deep Space UI Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the voice drawing tool as a deep-space control console and make canvas-rendered artwork more refined.

**Architecture:** Keep the current React component structure and voice/backend data flow intact. Apply most interface polish through existing CSS classes, then update Canvas 2D background and shape rendering helpers to produce a dark drafting surface with restrained gradients and shadows.

**Tech Stack:** Vite, React, TypeScript, Canvas 2D API, CSS custom properties, Vitest.

---

## File Structure

- Modify `src/index.css`: dark app theme, glass panels, telemetry pills, responsive layout polish.
- Modify `src/core/drawingEngine.ts`: dark board background, better default gradients, clearer selection outline, adjusted shadows.
- Modify `src/core/beautifyDrawingPlan.ts`: dark board background shape and restrained sphere composition defaults.
- Optionally modify `src/App.tsx` only if existing class names are insufficient; current plan does not require it.

## Task 1: Deep-Space CSS Theme

**Files:**
- Modify: `src/index.css`

- [ ] **Step 1: Replace the light theme with dark design tokens**

Add CSS custom properties on `:root` or `html` for background, panel, border, text, muted text, cyan, blue, teal, amber, danger, and shadows.

- [ ] **Step 2: Restyle shell, header, panels, controls, lists, and canvas frame**

Keep existing class names. Use dark layered backgrounds, low-radius panels, subtle glows, readable text, and clear button states.

- [ ] **Step 3: Preserve responsive behavior**

Keep the current desktop two-column layout and mobile stacking rules. Ensure no text is clipped inside buttons or pills.

- [ ] **Step 4: Run a build check**

Run: `npm run build`

Expected: TypeScript and Vite build complete successfully.

## Task 2: Canvas Board And Shape Rendering

**Files:**
- Modify: `src/core/drawingEngine.ts`

- [ ] **Step 1: Update canvas clearing to draw a dark board**

Replace the flat white fill with a layered dark background: base fill, subtle radial glow, fine grid, and vignette.

- [ ] **Step 2: Add controlled default paint gradients**

When a shape uses a plain color fill, render a subtle vertical gradient derived from the color. Respect explicit `linear-gradient(...)`, `none`, hex colors, and named colors.

- [ ] **Step 3: Tune shadows and selection**

Use softer shadow values that fit the dark board. Update selection outline to cyan dashed stroke with subtle glow.

- [ ] **Step 4: Run focused tests**

Run: `npm run test -- drawingPlan beautifyDrawingPlan svgExporter`

Expected: related tests pass.

## Task 3: Beautification Defaults

**Files:**
- Modify: `src/core/beautifyDrawingPlan.ts`

- [ ] **Step 1: Align background shape with the dark board**

Update the auto background fill to a dark gradient compatible with the new canvas theme.

- [ ] **Step 2: Restrain sphere composition**

Keep the sphere highlight and ground shadow, but reduce visual intensity so it matches the selected "controlled polish" direction.

- [ ] **Step 3: Run full verification**

Run: `npm run test`

Expected: all Vitest suites pass.

Run: `npm run build`

Expected: build passes.

## Task 4: Local Visual Verification

**Files:**
- No new source files required.

- [ ] **Step 1: Restart or reuse the dev server**

Run API and Vite with `npm run dev:api` and `npm run dev`, or reuse active processes if already running.

- [ ] **Step 2: Open the app**

Visit: `http://localhost:5173`

Expected: dark deep-space UI loads, canvas is nonblank, panels and buttons are readable.

- [ ] **Step 3: Check responsive layout**

Inspect at desktop and narrow widths. Expected: right column stacks cleanly and controls remain usable.
