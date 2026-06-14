# Chinese Shape Names Design

## Goal

Make graphic objects easy to identify and reposition by using stable Chinese object names everywhere the user or planner refers to shapes.

## Scope

- Newly created shapes receive a persisted Chinese `name`, such as `红色圆形1` or `蓝色矩形1`.
- The right-side shape list shows the Chinese name as the primary object label.
- Canvas context sent to Qwen uses the same persisted name the user sees.
- Target lookup for actions supports matching by Chinese name, internal id, and shape type.

## Data Model

`Shape` gains an optional `name` field for compatibility with existing shapes and tests. New shapes set `name` at creation time. If an older shape has no name, display and context code derives a fallback from its color, type, and current same-type order.

## Naming Rules

Names use `颜色中文名 + 图形类型中文名 + 序号`.

The sequence number is calculated among existing shapes with the same type at creation time, so a deleted earlier shape does not rename later shapes. For example, if `红色圆形1` is deleted, `蓝色圆形2` remains `蓝色圆形2`.

## Components

- A shared shape naming helper owns Chinese type labels, Chinese color labels, fallback names, and creation-time names.
- Shape creation paths call the helper when building `Shape` objects.
- `ShapeList` reads the shared display helper instead of duplicating type labels.
- `buildCanvasContext` reads the same display helper to keep Qwen context aligned with the UI.
- Target matching checks `shape.name` and fallback display name in addition to `shape.id` and `shape.type`.

## Testing

- Unit tests verify generated names for different colors and repeated types.
- Canvas context tests verify context names match persisted Chinese names.
- Action target tests verify Chinese target names resolve to the correct shape.
