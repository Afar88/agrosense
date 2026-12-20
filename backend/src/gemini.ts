import { diagnosisSchema, type AnalyzeRequest, type Diagnosis } from './types.js';
import { fallbackDiagnosis } from './fallback.js';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

export async function analyzeWithGemini(request: AnalyzeRequest, apiKey: string): Promise<Diagnosis> {
  let lastError: unknown;
  for (const model of MODELS) {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{ parts: buildParts(request) }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json'
          }
        })
      });
      if (!response.ok) throw new Error(`Gemini ${response.status}: ${await response.text()}`);
      const payload = await response.json() as any;
      const text = payload?.candidates?.[0]?.content?.parts?.map((part: any) => part.text ?? '').join('') ?? '';
      const parsed = parseJsonObject(text);
      const diagnosis = diagnosisSchema.parse({ ...parsed, offlineFallback: false, model });
      if (request.audio && !diagnosis.transcript) {
        diagnosis.transcript = await transcribeAudio(request, apiKey, model).catch(() => null);
      }
      return diagnosis;
    } catch (error) {
      lastError = error;
    }
  }
  console.warn('Gemini analysis failed', lastError instanceof Error ? lastError.message : lastError);
  return fallbackDiagnosis(request, 'The live AI model could not be reached or did not return a valid result');
}

async function transcribeAudio(request: AnalyzeRequest, apiKey: string, model: string): Promise<string | null> {
  if (!request.audio) return null;
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-goog-api-key': apiKey
    },
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: 'Transcribe the farmer\'s relevant spoken words in this audio. Return only the transcript text, with no labels or explanation.' },
          { inline_data: { mime_type: request.audio.mimeType, data: request.audio.data } }
        ]
      }],
      generationConfig: { temperature: 0 }
    })
  });
  if (!response.ok) return null;
  const payload = await response.json() as any;
  const text = payload?.candidates?.[0]?.content?.parts?.map((part: any) => part.text ?? '').join('').trim() ?? '';
  return text ? text.slice(0, 1200) : null;
}

function buildParts(request: AnalyzeRequest): Array<Record<string, unknown>> {
  const parts: Array<Record<string, unknown>> = [{ text: prompt(request) }];
  if (request.image) {
    parts.push({ inline_data: { mime_type: request.image.mimeType, data: request.image.data } });
  }
  if (request.audio) {
    parts.push({ inline_data: { mime_type: request.audio.mimeType, data: request.audio.data } });
  }
  return parts;
}

function prompt(request: AnalyzeRequest): string {
  return `You are AgroSense, a cautious agricultural triage assistant for Nigerian smallholder farmers.

Analyze the supplied crop photo, voice note and/or farmer note. Return only a JSON object matching this exact shape:
{
  "crop": string,
  "issue": string,
  "confidence": number 0-100,
  "urgency": "low"|"medium"|"high"|"emergency",
  "summary": string,
  "immediateActions": string[2-6],
  "prevention": string[2-6],
  "escalationRecommended": boolean,
  "escalationReason": string,
  "uncertainty": string,
  "safetyNote": string,
  "followUpQuestion": string|null,
  "language": string,
  "transcript": string|null
}

Rules:
- LANGUAGE IS THE MOST IMPORTANT RULE. Write every user-facing field (summary, immediateActions, prevention, uncertainty, safetyNote, followUpQuestion, escalationReason) entirely in ${request.language}. Do not write English sentences with a few local words mixed in — the whole response must read naturally to a native speaker.
- For pidgin: use genuine Nigerian Pidgin grammar throughout, e.g. "Wetin dey do your plant be say...", "Make you comot the leaves wey don spoil quick quick", "No spray any chemical until you read the label well". Words like "dey", "wey", "make you", "na", "fit", "quick quick", "small small" should carry the sentences.
- For hausa, yoruba, or igbo: write fluent, natural sentences a farmer would say — not translated textbook English.
- Only crop disease names and chemical product names may stay in English where no local word exists.
- If the language is english, write simple clear English a farmer with basic education understands.
- Do not claim certainty. Use "consistent with", "possible", or "likely" unless the evidence is exceptionally clear.
- If the input is not a crop or is too unclear, say so, use low confidence, and recommend retaking the photo or extension review.
- Give practical low-cost steps a smallholder can take, but never invent exact pesticide doses. For chemicals, say to follow the product label and local extension guidance.
- Do not advise open burning. Say to remove and destroy or dispose of heavily diseased material safely according to local guidance.
- Consider spread, urgency, plant stage and food safety. Escalate severe, fast-spreading, unclear, or high-value crop cases.
- If audio is present, transcript must be a non-empty string, never null: transcribe the farmer's relevant words as closely as possible, even if imperfect.
- Keep each action concise enough for a phone screen.

Farmer note: ${request.text?.trim() || '(none)'}
Location/context: ${request.location?.trim() || '(not provided)'}`;
}

function parseJsonObject(text: string): Record<string, unknown> {
  const trimmed = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  const parse = (value: string): Record<string, unknown> => {
    const parsed = JSON.parse(value) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Model did not return a JSON object');
    return parsed as Record<string, unknown>;
  };
  try {
    return parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start >= 0 && end > start) return parse(trimmed.slice(start, end + 1));
    throw new Error('Model did not return JSON');
  }
}
