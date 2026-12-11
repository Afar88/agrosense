import express from 'express';
import type { RequestHandler } from 'express';
import { analyzeRequestSchema, caseStatusSchema } from './types.js';
import { analyzeWithGemini } from './gemini.js';
import { fallbackDiagnosis } from './fallback.js';
import { createCase, listCases, updateCaseStatus } from './store.js';

export function createApp() {
  const app = express();
  const rateWindows = new Map<string, number[]>();
  const rateLimit = (name: string, limit: number, windowMs: number): RequestHandler => (req, res, next) => {
    const key = `${name}:${req.ip ?? req.socket.remoteAddress ?? 'unknown'}`;
    const now = Date.now();
    const hits = (rateWindows.get(key) ?? []).filter((time) => now - time < windowMs);
    if (hits.length >= limit) {
      res.status(429).json({ ok: false, error: 'Too many demo requests. Please wait a few minutes and try again.' });
      return;
    }
    hits.push(now);
    rateWindows.set(key, hits);
    next();
  };

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16mb' }));

  const configuredOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use((req, res, next) => {
    const requestOrigin = req.headers.origin;
    if (configuredOrigins.includes('*')) {
      res.setHeader('access-control-allow-origin', '*');
    } else if (requestOrigin && configuredOrigins.includes(requestOrigin)) {
      res.setHeader('access-control-allow-origin', requestOrigin);
      res.setHeader('vary', 'Origin');
    }
    res.setHeader('access-control-allow-methods', 'GET,POST,OPTIONS');
    res.setHeader('access-control-allow-headers', 'content-type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY), service: 'agrosense' });
  });

  app.post('/api/analyze', rateLimit('analyze', 20, 10 * 60 * 1000), async (req, res) => {
    const parsed = analyzeRequestSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid request' });

    try {
      const diagnosis = process.env.GEMINI_API_KEY
        ? await analyzeWithGemini(parsed.data, process.env.GEMINI_API_KEY)
        : fallbackDiagnosis(parsed.data, 'GEMINI_API_KEY is not configured on the demo server');
      res.json({ ok: true, diagnosis });
    } catch (error) {
      console.error(error);
      res.status(500).json({ ok: false, error: 'AgroSense could not analyze that evidence. Please try again with a clearer photo or note.' });
    }
  });

  app.post('/api/cases', rateLimit('cases', 60, 60 * 60 * 1000), (req, res) => {
    const { diagnosis, language, location, farmerNote } = req.body ?? {};
    if (!diagnosis || typeof language !== 'string') return res.status(400).json({ ok: false, error: 'A diagnosis and language are required.' });
    const item = createCase({ diagnosis, language, location, farmerNote });
    res.status(201).json({ ok: true, case: item });
  });

  app.get('/api/officer/cases', (_req, res) => {
    res.json({ ok: true, cases: listCases() });
  });

  app.post('/api/officer/cases/:id/status', (req, res) => {
    const parsed = caseStatusSchema.safeParse(req.body?.status);
    if (!parsed.success) return res.status(400).json({ ok: false, error: 'Invalid status' });
    const item = updateCaseStatus(req.params.id, parsed.data);
    if (!item) return res.status(404).json({ ok: false, error: 'Case not found' });
    res.json({ ok: true, case: item });
  });

  return app;
}
