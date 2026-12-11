import { describe, expect, it, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import { fallbackDiagnosis } from '../src/fallback.js';
import { clearCases } from '../src/store.js';
import type { AddressInfo } from 'node:net';

async function request(app: ReturnType<typeof createApp>, path: string, init?: RequestInit) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const port = (server.address() as AddressInfo).port;
  try {
    return await fetch(`http://127.0.0.1:${port}${path}`, init);
  } finally {
    server.close();
  }
}

describe('AgroSense API', () => {
  beforeEach(() => clearCases());

  it('rejects an empty analysis request', async () => {
    const response = await request(createApp(), '/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ language: 'english' })
    });
    expect(response.status).toBe(400);
  });

  it('returns safe offline triage without a Gemini key', async () => {
    delete process.env.GEMINI_API_KEY;
    const response = await request(createApp(), '/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ language: 'english', text: 'my maize leaves have brown spots' })
    });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(body.diagnosis.offlineFallback).toBe(true);
    expect(body.diagnosis.crop).toBe('maize');
    expect(body.diagnosis.safetyNote).toContain('Do not mix chemicals');
  });

  it('rate limits repeated analysis requests', async () => {
    delete process.env.GEMINI_API_KEY;
    const app = createApp();
    const init = {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ language: 'english', text: 'maize leaf spots' })
    };
    for (let index = 0; index < 20; index += 1) {
      expect((await request(app, '/api/analyze', init)).status).toBe(200);
    }
    expect((await request(app, '/api/analyze', init)).status).toBe(429);
  });

  it('reflects only configured browser origins', async () => {
    process.env.CORS_ORIGIN = 'https://agrosense-black.vercel.app';
    try {
      const app = createApp();
      const allowed = await request(app, '/api/health', {
        headers: { origin: 'https://agrosense-black.vercel.app' }
      });
      expect(allowed.headers.get('access-control-allow-origin')).toBe('https://agrosense-black.vercel.app');

      const denied = await request(app, '/api/health', {
        headers: { origin: 'https://evil.example' }
      });
      expect(denied.headers.get('access-control-allow-origin')).toBeNull();
    } finally {
      delete process.env.CORS_ORIGIN;
    }
  });

  it('stores and updates escalation cases', async () => {
    const app = createApp();
    const diagnosis = fallbackDiagnosis({ language: 'english', text: 'tomato disease' });
    const created = await request(app, '/api/cases', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ diagnosis, language: 'english', farmerNote: 'half the bed affected' })
    });
    expect(created.status).toBe(201);
    const createdBody = await created.json();
    expect(createdBody.case.id).toMatch(/^AG-/);

    const updated = await request(app, `/api/officer/cases/${createdBody.case.id}/status`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ status: 'under-review' })
    });
    expect(updated.status).toBe(200);
    expect((await updated.json()).case.status).toBe('under-review');
  });
});
