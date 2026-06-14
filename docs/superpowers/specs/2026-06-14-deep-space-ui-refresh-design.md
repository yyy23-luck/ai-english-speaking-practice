# Deep Space UI Refresh Design

## Goal

Upgrade the existing voice drawing tool from a light demo-style interface into a polished deep-space control console. The interface should feel advanced and technical while preserving the current workflow: canvas on the left, voice control below it, command/object/help panels on the right.

The canvas artwork should become more refined but remain restrained. The selected direction is "deep-space console" for the interface and "controlled polish" for drawing output.

## Scope

In scope:

- Restyle the app shell, header, panels, controls, lists, and canvas frame with a dark deep-space palette.
- Add HUD-like details through CSS: subtle grid background, cyan/blue accent lines, glass panels, glow states, and clearer status hierarchy.
- Improve the canvas background by drawing a dark board with a fine grid, soft vignette, and subtle ambient light instead of a flat white fill.
- Improve rendered shapes with restrained gradients, softer shadows, and clean highlight/stroke behavior.
- Keep the existing app structure, voice flow, backend API, and data models intact.
- Preserve responsive behavior across desktop and mobile.

Out of scope:

- Replacing Canvas 2D with WebGL or Three.js.
- Reworking the backend, ASR, Qwen planner, or prompt architecture.
- Adding new user workflows beyond visual polish.
- Creating a marketing landing page.

## Visual Direction

The app should use a dark foundation with slate/near-black surfaces and cyan/blue accents. Panels should read as translucent instrument surfaces, not heavy cards. Borders should be crisp and low-radius. Status indicators should feel like live telemetry.

The layout should stay operational and scannable:

- Left column remains the main creation area.
- Right column remains a stacked inspection/control area.
- Header stats become compact telemetry pills.
- Buttons use icon-led controls with strong enabled/disabled states.

Avoid a one-note purple or dark-blue-only look. Cyan, teal, blue, green, amber, and rose status accents should create variety while still feeling coherent.

## Canvas Direction

The canvas should look like a high-end digital drafting surface:

- Dark base background.
- Fine low-contrast grid.
- Soft center/radial glow.
- Slight border glow and inner highlight from CSS.
- Selection outline should use a cyan dashed box with restrained glow.

Shapes should look more finished:

- Default primitive fills use subtle gradients derived from their color.
- Existing `fill`, `stroke`, `opacity`, `rotation`, `layer`, and `shadow` values remain respected.
- Shape shadows are soft and spatial, not exaggerated.
- Circle/sphere polish remains controlled: highlight and ground shadow are visible but not neon-heavy.
- Text remains readable on the dark canvas.

## Implementation Units

### CSS Theme

Primary file: `src/index.css`.

Introduce CSS custom properties for core colors, borders, shadows, and panel surfaces. Restyle existing classes instead of renaming the component model. Keep card radius at 8px or less.

### Canvas Rendering

Primary file: `src/core/drawingEngine.ts`.

Change `clearCanvas` from white fill to a reusable board background renderer. Update paint/shadow behavior where needed so shapes render crisply on the dark board.

### Plan Beautification

Primary file: `src/core/beautifyDrawingPlan.ts`.

Tune the automatically-added background shape and sphere composition so generated scenes fit the dark control-board aesthetic without overpowering user-requested shapes.

## Data Flow

No data-flow change.

Voice input still flows through:

1. `useSpeechRecognition`
2. `/api/asr/transcribe`
3. `App.executeText`
4. `/api/llm/plan-drawing`
5. `normalizeDrawingPlan`
6. `beautifyDrawingPlan`
7. `Shape[]`
8. `CanvasBoard` and `drawingEngine`

## Error Handling

Existing error handling remains unchanged. Styling should make warnings and errors readable on the dark theme. Disabled buttons must remain visually obvious.

## Testing And Verification

Run:

- `npm run build`
- `npm run test`

Manually verify:

- `http://localhost:5173` loads.
- Desktop layout remains two-column.
- Narrow viewport stacks cleanly.
- Canvas is nonblank and uses the dark board.
- Existing shape types still draw.
- Buttons and panel text are legible.

## Constraints

- Do not change backend behavior.
- Do not introduce new runtime dependencies.
- Keep edits focused to visual and rendering polish.
- Preserve existing Chinese UI text, even if the current file encoding displays incorrectly in terminal output.
