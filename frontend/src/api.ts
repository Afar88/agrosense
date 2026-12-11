import type { AgroCase, CaseStatus, Diagnosis, Language } from './types';

const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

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

export async function analyze(payload: AnalyzePayload): Promise<Diagnosis> {
  const response = await fetch(`${API_BASE}/api/analyze`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const body = await parseResponse<{ diagnosis: Diagnosis }>(response);
  return body.diagnosis;
}

export async function saveCase(payload: { diagnosis: Diagnosis; language: Language; location?: string; farmerNote?: string }): Promise<AgroCase> {
  const response = await fetch(`${API_BASE}/api/cases`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const body = await parseResponse<{ case: AgroCase }>(response);
  return body.case;
}

export async function listCases(): Promise<AgroCase[]> {
  const response = await fetch(`${API_BASE}/api/officer/cases`);
  const body = await parseResponse<{ cases: AgroCase[] }>(response);
  return body.cases;
}

export async function updateCaseStatus(id: string, status: CaseStatus): Promise<void> {
  const response = await fetch(`${API_BASE}/api/officer/cases/${id}/status`, {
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
