import { forwardRef, useEffect, useRef } from 'react';
import type { Shape } from '../types/shape';
import { drawAllShapes } from '../core/drawingEngine';

interface CanvasBoardProps {
  shapes: Shape[];
  currentShapeId: string | null;
  width: number;
  height: number;
}

export const CanvasBoard = forwardRef<HTMLCanvasElement, CanvasBoardProps>(
  ({ shapes, currentShapeId, width, height }, ref) => {
    const localCanvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
      const canvas = localCanvasRef.current;
      if (!canvas) {
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }

      drawAllShapes(ctx, shapes, currentShapeId);
    }, [currentShapeId, shapes]);

    return (
      <section className="canvas-section" aria-label="Canvas 绘图区域">
        <canvas
          ref={(node) => {
            localCanvasRef.current = node;
            if (typeof ref === 'function') {
              ref(node);
            } else if (ref) {
              ref.current = node;
            }
          }}
          className="drawing-canvas"
          width={width}
          height={height}
        />
      </section>
    );
  }
);

CanvasBoard.displayName = 'CanvasBoard';
