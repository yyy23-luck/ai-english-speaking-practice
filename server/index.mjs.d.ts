import type { Server } from 'node:http';

export interface CreateAppOptions {
  planDrawing?: (input: unknown, canvas: unknown) => Promise<unknown>;
  transcribeAudio?: (audioBuffer: Buffer, mimeType: string) => Promise<unknown>;
}

export interface ApiApp {
  listen(...args: unknown[]): Server;
}

export function createApp(options?: CreateAppOptions): ApiApp;
