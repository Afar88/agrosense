export type Urgency = 'low' | 'medium' | 'high' | 'emergency';

export interface Diagnosis {
  crop: string;
  issue: string;
  confidence: number;
  urgency: Urgency;
  summary: string;
  immediateActions: string[];
  prevention: string[];
  escalationRecommended: boolean;
  escalationReason: string;
  uncertainty: string;
  safetyNote: string;
  followUpQuestion: string | null;
  language: string;
  transcript: string | null;
  offlineFallback: boolean;
  model: string;
}

export type CaseStatus = 'new' | 'under-review' | 'answered' | 'closed';

export interface AgroCase {
  id: string;
  createdAt: string;
  status: CaseStatus;
  language: string;
  location?: string;
  farmerNote?: string;
  diagnosis: Diagnosis;
}

export type Language = 'english' | 'pidgin' | 'hausa' | 'yoruba' | 'igbo';
