import type { AnalyzeRequest, Diagnosis } from './types.js';

const languageNames: Record<string, string> = {
  english: 'English',
  pidgin: 'Nigerian Pidgin',
  hausa: 'Hausa',
  yoruba: 'Yoruba',
  igbo: 'Igbo'
};

export function fallbackDiagnosis(request: AnalyzeRequest, reason = 'AI service unavailable'): Diagnosis {
  const note = `${request.text ?? ''}`.toLowerCase();
  const crop = detectCrop(note);
  const pestLike = /(insect|worm|caterpillar|hole|pest|armyworm|borer)/.test(note);
  const fungalLike = /(spot|mold|mould|mildew|blight|yellow|brown|leaf)/.test(note) || Boolean(request.image);
  const language = languageNames[request.language] ?? 'English';

  return {
    crop,
    issue: pestLike
      ? 'Possible insect feeding damage'
      : fungalLike
        ? 'Possible leaf disease or nutrient stress'
        : 'Crop stress needs closer inspection',
    confidence: request.image ? 38 : 28,
    urgency: 'medium',
    summary: `Offline triage: the description is consistent with ${pestLike ? 'insect feeding damage' : 'leaf disease or stress'}, but the evidence is not enough for a definite diagnosis.`,
    immediateActions: [
      'Isolate or mark the worst-affected plants so spread can be checked again tomorrow.',
      'Remove heavily damaged leaves and keep them away from the field; do not compost diseased material.',
      'Inspect the underside of leaves, stems and young shoots for eggs, larvae, webbing or sticky residue.',
      'Take one close-up photo of the damage and one photo of the whole plant in daylight, then rerun the check when internet is available.'
    ],
    prevention: [
      'Avoid overhead watering late in the day and improve spacing where leaves stay wet.',
      'Rotate crops where possible and clear crop residues after harvest.',
      'Use clean seed or resistant varieties recommended for your area.',
      'Scout the field twice a week and act early before damage spreads.'
    ],
    escalationRecommended: true,
    escalationReason: 'This is a low-confidence offline result. A local extension officer should confirm the cause before treatment, especially if more than a small part of the field is affected.',
    uncertainty: `${reason}. AgroSense did not receive a confident model result, so this is conservative triage rather than a diagnosis.`,
    safetyNote: 'Do not mix chemicals, use banned products, or guess pesticide doses. If a pesticide is recommended by an expert, follow the exact product label, use protective equipment, and keep children and animals away.',
    followUpQuestion: 'Which crop is this, how much of the field is affected, and when did the symptoms first appear?',
    language,
    transcript: request.text?.trim() || null,
    offlineFallback: true,
    model: 'agrosense-offline-rules-v1'
  };
}

function detectCrop(note: string): string {
  for (const crop of ['cassava', 'maize', 'corn', 'tomato', 'rice', 'yam', 'pepper', 'okra', 'cucumber', 'beans']) {
    if (note.includes(crop)) return crop === 'corn' ? 'maize' : crop;
  }
  return 'unknown crop';
}
