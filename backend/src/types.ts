import { z } from 'zod';

export const mediaSchema = z.object({
  mimeType: z.string().min(3).max(100),
  data: z.string().min(1).max(14_000_000)
});

export const analyzeRequestSchema = z.object({
  language: z.enum(['english', 'pidgin', 'hausa', 'yoruba', 'igbo']).default('english'),
  text: z.string().max(4000).optional(),
  location: z.string().max(160).optional(),
  image: mediaSchema.optional(),
  audio: mediaSchema.optional()
}).refine((value) => value.text?.trim() || value.image || value.audio, {
  message: 'Provide a crop photo, voice note, or short description.'
});

export const diagnosisSchema = z.object({
  crop: z.string(),
  issue: z.string(),
  confidence: z.number().min(0).max(100),
  urgency: z.enum(['low', 'medium', 'high', 'emergency']),
  summary: z.string(),
  immediateActions: z.array(z.string()).min(2).max(6),
  prevention: z.array(z.string()).min(2).max(6),
  escalationRecommended: z.boolean(),
  escalationReason: z.string(),
  uncertainty: z.string(),
  safetyNote: z.string(),
  followUpQuestion: z.string().nullable(),
  language: z.string(),
  transcript: z.string().nullable().default(null),
  offlineFallback: z.boolean().default(false),
  model: z.string().default('agrosense-rules')
});

export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;
export type Diagnosis = z.infer<typeof diagnosisSchema>;

export const caseStatusSchema = z.enum(['new', 'under-review', 'answered', 'closed']);
export type CaseStatus = z.infer<typeof caseStatusSchema>;

export interface AgroCase {
  id: string;
  createdAt: string;
  status: CaseStatus;
  language: string;
  location?: string;
  farmerNote?: string;
  diagnosis: Diagnosis;
}
