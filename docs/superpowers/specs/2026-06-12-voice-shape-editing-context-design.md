# Voice Shape Editing Context Design

## Goal

Let users edit already drawn shapes by voice, including moving, selecting, resizing, deleting, undoing, redoing, clearing, and saving. Movement must support coordinates calculated from existing shape positions, such as moving one object beside or above another.

## Context Model

Each model request includes two kinds of context:

- Current canvas state: shape names, ids, types, colors, centers, sizes, and bounds. This remains the source of truth for coordinates and object identity.
- Effective instruction history: the most recent successful user voice instructions as text. This helps the model understand references such as "it", "that one", "again", "move it a bit more", and "delete the one just drawn".

Only successful drawing or editing instructions enter the effective history. Failed model requests, unrecognized speech, and no-op actions are not added.

## Action Schema

`DrawingPlanAction` supports:

- `move`: target shape name/id/type plus final `x` and `y` center coordinates.
- `select`: target shape name/id/type.
- `resize`: target shape name/id/type plus `scale` or a direction such as `scale-up` or `scale-down`.
- `delete`: target shape name/id/type.
- `undo`, `redo`, `clear`, `save`: existing actions.

The model should output final coordinates for `move`. If the user asks "move red circle to the right of blue rectangle", the prompt tells the model to use the current canvas bounds and return the red circle's final center point. The frontend does not infer relative geometry from words after the model response; it only validates and applies final coordinates.

## Data Flow

1. User speaks a new instruction.
2. Frontend sends current text, speech alternatives, current canvas context, and effective instruction history to `/api/llm/plan-drawing`.
3. Backend sanitizes the history and includes it in the model prompt.
4. Model returns shapes and actions.
5. Frontend normalizes actions, applies valid edits, records history for undo, and appends the user text to effective instruction history only if something changed or a successful non-mutating action completed.

## Error Handling

- Invalid action types are filtered out.
- Move coordinates are clamped to the canvas.
- Resize scale is clamped to the supported shape scale range.
- Unknown targets return a user-facing failure message and do not enter effective history.
- If multiple actions are returned, each action records its own undo history before mutating state.

## Testing

- Normalizers accept `move`, `select`, and `resize`.
- Move coordinates and resize scale are clamped.
- Frontend can move, select, resize, and delete by Chinese shape name.
- Request client sends effective instruction history.
- Backend prompt includes sanitized effective instruction history.
