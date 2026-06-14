import { getShapeColorName, getShapeDisplayName, getShapeTypeName } from '../core/shapeNames';
import type { Shape } from '../types/shape';

interface ShapeListProps {
  shapes: Shape[];
  currentShapeId: string | null;
}

export function ShapeList({ shapes, currentShapeId }: ShapeListProps) {
  const displayItems = buildDisplayItems(shapes);

  return (
    <section className="panel shape-list-panel" aria-label="当前图形对象列表">
      <div className="panel-title-row">
        <h2>图形对象</h2>
        <span className="count-pill">{shapes.length}</span>
      </div>

      {displayItems.length === 0 ? (
        <p className="empty-text">画布中还没有图形</p>
      ) : (
        <ul className="shape-list">
          {[...displayItems].reverse().map(({ shape, displayName }) => (
            <li className={shape.id === currentShapeId ? 'shape-item active' : 'shape-item'} key={shape.id}>
              <div>
                <strong>{displayName}</strong>
                <span>
                  {getShapeTypeName(shape.type)} · {getShapeColorName(shape.color)} · {shape.id}
                </span>
              </div>
              {shape.id === currentShapeId ? <em>当前</em> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function buildDisplayItems(shapes: Shape[]): Array<{ shape: Shape; displayName: string }> {
  const typeCounts = new Map<Shape['type'], number>();

  return shapes.map((shape) => {
    const nextIndex = (typeCounts.get(shape.type) ?? 0) + 1;
    typeCounts.set(shape.type, nextIndex);
    return {
      shape,
      displayName: getShapeDisplayName(shape, nextIndex)
    };
  });
}
