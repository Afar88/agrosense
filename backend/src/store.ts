import { randomUUID } from 'node:crypto';
import type { AgroCase, CaseStatus, Diagnosis } from './types.js';

const cases: AgroCase[] = [];

export function createCase(input: { language: string; location?: string; farmerNote?: string; diagnosis: Diagnosis }): AgroCase {
  const item: AgroCase = {
    id: `AG-${randomUUID().slice(0, 8).toUpperCase()}`,
    createdAt: new Date().toISOString(),
    status: 'new',
    language: input.language,
    location: input.location,
    farmerNote: input.farmerNote,
    diagnosis: input.diagnosis
  };
  cases.unshift(item);
  if (cases.length > 100) cases.pop();
  return item;
}

export function listCases(): AgroCase[] {
  return cases;
}

export function updateCaseStatus(id: string, status: CaseStatus): AgroCase | undefined {
  const item = cases.find((entry) => entry.id === id);
  if (item) item.status = status;
  return item;
}

export function clearCases(): void {
  cases.length = 0;
}
