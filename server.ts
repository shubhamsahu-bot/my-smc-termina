import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getHealthPayload,
  handleAiAnalyzeRequest,
  handleFetchSheetRequest,
  handleSendTelegramRequest,
} from './server/liveBackendCore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Telegram setup-chart PNG relay uses a 2 MB JSON limit; all other routes stay capped at 64 KB
  app.post('/api/live/send-telegram', express.json({ limit: '2mb' }), async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = await handleSendTelegramRequest(req.body, req.ip || 'unknown');
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) res.setHeader(k, v);
    }
    res.status(result.status).json(result.body);
  });

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getHealthPayload());
  });

  app.post('/api/live/fetch-sheet', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = await handleFetchSheetRequest(req.body?.url);
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) res.setHeader(k, v);
    }
    res.status(result.status).json(result.body);
  });

  app.post('/api/live/ai-analyze', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = await handleAiAnalyzeRequest(req.body, req.ip || 'unknown', 24_000);
    if (result.headers) {
      for (const [k, v] of Object.entries(result.headers)) res.setHeader(k, v);
    }
    res.status(result.status).json(result.body);
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
        return;
      }
      res.status(404).send('Build output not found. Run npm run build first.');
    });
  } else {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    if (disableHmr) {
      // Vite 8 injects /@vite/client even when server.ws is false, which attempts ws://...:24678 and throws
      // an uncaught "WebSocket closed without opened." error in preview environments without HMR WebSockets.
      const viteClientShim = [
        'const sheetsMap = new Map();',
        'export function updateStyle(id, content) {',
        '  let style = sheetsMap.get(id);',
        '  if (!style && typeof document !== "undefined") {',
        '    style = document.createElement("style");',
        '    style.type = "text/css";',
        '    style.setAttribute("data-vite-dev-id", id);',
        '    document.head.appendChild(style);',
        '    sheetsMap.set(id, style);',
        '  }',
        '  if (style && style.textContent !== content) style.textContent = content;',
        '}',
        'export function removeStyle(id) {',
        '  const style = sheetsMap.get(id);',
        '  if (style && style.parentNode) style.parentNode.removeChild(style);',
        '  sheetsMap.delete(id);',
        '}',
        'export function createHotContext() {',
        '  const noop = () => {};',
        '  return { data: {}, accept: noop, acceptDeps: noop, acceptExports: noop, dispose: noop, prune: noop, decline: noop, invalidate: noop, on: noop, off: noop, send: noop };',
        '}',
        'export function injectQuery(url, queryToInject) {',
        '  if (!url || (url[0] !== "." && url[0] !== "/")) return url;',
        '  const pathname = url.replace(/[?#].*$/, "");',
        '  const { search, hash } = new URL(url, "http://vite.dev");',
        '  return `${pathname}?${queryToInject}${search ? "&" + search.slice(1) : ""}${hash || ""}`;',
        '}',
        'export class ErrorOverlay {}',
        '',
      ].join('\n');
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(viteClientShim);
      });
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : undefined,
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SMC Terminal server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
