import type { AgroCase, CaseStatus, Diagnosis, Language } from './types';

// Default to the production API so a missing build-time env can never
// silently degrade the live app to offline mode again. VITE_API_URL still
// overrides for local dev.
const API_BASE = (import.meta.env.VITE_API_URL ?? 'https://agrosense-api-mfod.onrender.com').replace(/\/$/, '');

export interface MediaPayload {
  mimeType: string;
  data: string;
}

export interface AnalyzePayload {
  language: Language;
  text?: string;
  location?: string;
  image?: MediaPayload;
  audio?: MediaPayload;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok || body.ok === false) throw new Error(body.error ?? `Request failed (${response.status})`);
  return body as T;
}

// The free-tier backend sleeps when idle and can take ~60s to wake. Retry
// network failures and gateway errors with backoff so the first request after
// idle still succeeds instead of falling back to offline guidance.
const RETRY_DELAYS_MS = [2000, 5000, 10000, 15000, 20000, 20000];

async function fetchWithRetry(input: string, init?: RequestInit): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt - 1]));
    }
    try {
      const response = await fetch(input, init);
      if (![502, 503, 504].includes(response.status)) return response;
      lastError = new Error(`Request failed (${response.status})`);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Request failed');
}

export async function analyze(payload: AnalyzePayload): Promise<Diagnosis> {
  const response = await fetchWithRetry(`${API_BASE}/api/analyze`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const body = await parseResponse<{ diagnosis: Diagnosis }>(response);
  return body.diagnosis;
}

export async function saveCase(payload: { diagnosis: Diagnosis; language: Language; location?: string; farmerNote?: string }): Promise<AgroCase> {
  const response = await fetchWithRetry(`${API_BASE}/api/cases`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const body = await parseResponse<{ case: AgroCase }>(response);
  return body.case;
}

export async function listCases(): Promise<AgroCase[]> {
  const response = await fetchWithRetry(`${API_BASE}/api/officer/cases`);
  const body = await parseResponse<{ cases: AgroCase[] }>(response);
  return body.cases;
}

export async function updateCaseStatus(id: string, status: CaseStatus): Promise<void> {
  const response = await fetchWithRetry(`${API_BASE}/api/officer/cases/${id}/status`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ status })
  });
  await parseResponse(response);
}

export function blobToMedia(blob: Blob): Promise<MediaPayload> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const value = String(reader.result ?? '');
      const [, data = ''] = value.split(',');
      resolve({ mimeType: blob.type || 'application/octet-stream', data });
    };
    reader.readAsDataURL(blob);
  });
}
