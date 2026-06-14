import express from 'express';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
import { planDrawingWithQwen } from './qwenClient.mjs';
import { transcribeWithQwenAsr } from './qwenAsrClient.mjs';

dotenv.config({ path: '.env.local' });
dotenv.config();

const port = Number(process.env.SERVER_PORT || 3001);

export function createApp({ planDrawing = planDrawingWithQwen, transcribeAudio = defaultTranscribeAudio } = {}) {
  const app = express();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post(
    '/api/asr/transcribe',
    express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '15mb' }),
    async (req, res) => {
      const audioBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (audioBuffer.length === 0) {
        res.status(400).json({ error: '缺少需要识别的音频' });
        return;
      }

      try {
        const result = await transcribeAudio(audioBuffer, req.get('content-type') || 'audio/webm');
        res.json(result);
      } catch (error) {
        res.status(500).json({
          error: error instanceof Error ? error.message : 'Qwen3-ASR 语音识别失败'
        });
      }
    }
  );

  app.use(express.json({ limit: '1mb' }));

  app.post('/api/llm/plan-drawing', async (req, res) => {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const alternatives = Array.isArray(req.body?.alternatives)
      ? req.body.alternatives
          .filter((item) => typeof item === 'string')
          .map((item) => item.trim())
          .filter(Boolean)
          .slice(0, 5)
      : [];
    const canvas = {
      width: Number(req.body?.canvas?.width || 860),
      height: Number(req.body?.canvas?.height || 560)
    };
    const canvasContext = sanitizeCanvasContext(req.body?.canvasContext);
    const effectiveHistory = sanitizeEffectiveHistory(req.body?.effectiveHistory);

    if (!text) {
      res.status(400).json({ error: '缺少需要规划的文本' });
      return;
    }

    try {
      const plan = await planDrawing({ text, alternatives, canvasContext, effectiveHistory }, canvas);
      res.json({ plan, source: 'qwen' });
    } catch (error) {
      res.status(500).json({
        error: error instanceof Error ? error.message : '千问绘图规划失败'
      });
    }
  });

  return app;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createApp().listen(port, () => {
    console.log(`AI Voice Drawing Tool API listening on http://127.0.0.1:${port}`);
  });
}

function defaultTranscribeAudio(audioBuffer, mimeType) {
  return transcribeWithQwenAsr(audioBuffer, { mimeType });
}

function sanitizeCanvasContext(input) {
  if (!input || typeof input !== 'object') {
    return { currentShapeId: null, shapeCount: 0, shapes: [], groups: [] };
  }

  const shapes = Array.isArray(input.shapes)
    ? input.shapes
        .filter((shape) => shape && typeof shape === 'object')
        .slice(-30)
        .map((shape) => ({
          id: String(shape.id ?? '').slice(0, 40),
          name: String(shape.name ?? '').slice(0, 40),
          objectName: String(shape.objectName ?? '').slice(0, 40),
          groupId: String(shape.groupId ?? '').slice(0, 64),
          type: String(shape.type ?? '').slice(0, 20),
          typeName: String(shape.typeName ?? '').slice(0, 20),
          color: String(shape.color ?? '').slice(0, 20),
          colorName: String(shape.colorName ?? '').slice(0, 20),
          x: Number(shape.x || 0),
          y: Number(shape.y || 0),
          width: Number(shape.width || 0),
          height: Number(shape.height || 0),
          bounds: {
            left: Number(shape.bounds?.left || 0),
            top: Number(shape.bounds?.top || 0),
            right: Number(shape.bounds?.right || 0),
            bottom: Number(shape.bounds?.bottom || 0)
          }
        }))
    : [];
  const groups = Array.isArray(input.groups)
    ? input.groups
        .filter((group) => group && typeof group === 'object')
        .slice(-20)
        .map((group) => ({
          id: String(group.id ?? '').slice(0, 64),
          name: String(group.name ?? '').slice(0, 40),
          objectName: String(group.objectName ?? '').slice(0, 40),
          shapeIds: Array.isArray(group.shapeIds)
            ? group.shapeIds.map((shapeId) => String(shapeId ?? '').slice(0, 40)).filter(Boolean).slice(0, 24)
            : [],
          x: Number(group.x || 0),
          y: Number(group.y || 0),
          width: Number(group.width || 0),
          height: Number(group.height || 0),
          bounds: {
            left: Number(group.bounds?.left || 0),
            top: Number(group.bounds?.top || 0),
            right: Number(group.bounds?.right || 0),
            bottom: Number(group.bounds?.bottom || 0)
          }
        }))
    : [];

  return {
    currentShapeId: typeof input.currentShapeId === 'string' ? input.currentShapeId.slice(0, 40) : null,
    shapeCount: Number(input.shapeCount || shapes.length),
    shapes,
    groups
  };
}

function sanitizeEffectiveHistory(input) {
  return Array.isArray(input)
    ? input
        .filter((item) => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 8)
        .map((item) => item.slice(0, 120))
    : [];
}
