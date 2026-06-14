import { useCallback, useRef, useState } from 'react';
import type { DrawingSnapshot } from '../types/shape';

function cloneSnapshot(snapshot: DrawingSnapshot): DrawingSnapshot {
  return {
    shapes: snapshot.shapes.map((shape) => ({ ...shape })),
    currentShapeId: snapshot.currentShapeId
  };
}

export function useDrawingHistory() {
  const undoStackRef = useRef<DrawingSnapshot[]>([]);
  const redoStackRef = useRef<DrawingSnapshot[]>([]);
  const [stackSizes, setStackSizes] = useState({ undo: 0, redo: 0 });

  const syncStackSizes = useCallback(() => {
    setStackSizes({
      undo: undoStackRef.current.length,
      redo: redoStackRef.current.length
    });
  }, []);

  const record = useCallback(
    (snapshot: DrawingSnapshot) => {
      undoStackRef.current.push(cloneSnapshot(snapshot));
      redoStackRef.current = [];
      syncStackSizes();
    },
    [syncStackSizes]
  );

  const undo = useCallback(
    (currentSnapshot: DrawingSnapshot): DrawingSnapshot | null => {
      const previous = undoStackRef.current.pop();
      if (!previous) {
        syncStackSizes();
        return null;
      }

      redoStackRef.current.push(cloneSnapshot(currentSnapshot));
      syncStackSizes();
      return cloneSnapshot(previous);
    },
    [syncStackSizes]
  );

  const redo = useCallback(
    (currentSnapshot: DrawingSnapshot): DrawingSnapshot | null => {
      const next = redoStackRef.current.pop();
      if (!next) {
        syncStackSizes();
        return null;
      }

      undoStackRef.current.push(cloneSnapshot(currentSnapshot));
      syncStackSizes();
      return cloneSnapshot(next);
    },
    [syncStackSizes]
  );

  const reset = useCallback(() => {
    undoStackRef.current = [];
    redoStackRef.current = [];
    syncStackSizes();
  }, [syncStackSizes]);

  return {
    record,
    undo,
    redo,
    reset,
    canUndo: stackSizes.undo > 0,
    canRedo: stackSizes.redo > 0,
    undoCount: stackSizes.undo,
    redoCount: stackSizes.redo
  };
}
