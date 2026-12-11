# Zura Hack submission — AgroSense

## One-sentence pitch

AgroSense is a voice-and-photo crop clinic that gives smallholder farmers local-language first-response guidance and escalates uncertain crop cases to human extension officers.

## Track

**Social impact**, with a strong AI-and-agents core.

## Links

- Live app: https://agrosense-black.vercel.app
- Public repository: https://github.com/Afar88/agrosense
- API health check: https://agrosense-api-mfod.onrender.com/api/health

## Problem

Crop loss often begins as a small leaf lesion, insect colony, or yellowing pattern. Many smallholder farmers cannot identify the cause early enough, extension officers are scarce, and informal advice disappears in chat threads. Waiting, guessing, or spraying the wrong chemical can cost income and create safety risks.

## Solution

AgroSense accepts a crop photo, voice note, or typed description and returns structured triage:

- likely crop and issue;
- confidence and urgency;
- immediate containment actions;
- prevention steps;
- uncertainty and a useful follow-up question;
- chemical-safety boundaries;
- escalation into a referenceable extension-officer queue.

It supports English, Nigerian Pidgin, Hausa, Yoruba, and Igbo. If the AI service or network is unavailable, the app returns clearly labelled conservative offline guidance rather than fake confidence.

## Impact

The first beneficiaries are smallholder farmers and extension officers working with limited connectivity and limited time. The impact path is earlier detection, fewer wrong treatments, better prioritization of expert attention, and less crop loss. The product is not a replacement for agronomists; it makes their limited time more visible and better allocated.

## Execution

- Live mobile-first web app.
- Backend multimodal AI integration with server-side key isolation.
- Demo endpoint rate limits and request-size validation to reduce public API abuse.
- Strict JSON validation and safe fallback behavior.
- Demo image samples with attribution.
- Extension queue with case references and statuses.
- Backend tests, production build validation, and dependency audit.

## Design

The interface is mobile-first, low-text, and task-oriented: evidence, language, analyze, act. The result hierarchy emphasizes urgency and immediate action, not technical jargon. The officer queue is intentionally simple so the workflow can be understood in under two minutes.

## Production validation

- Backend health check returns `ok: true` and `aiConfigured: true`.
- Production cross-origin analysis from the deployed frontend origin succeeds.
- Tomato image + Pidgin text smoke test returned live Gemini triage (`gemini-3.5-flash-lite`) with safety guidance and escalation advice.
- Cassava voice-note smoke test returned the correct crop/issue plus a non-empty transcript.
- Hausa output smoke test returned localized Hausa guidance.
- Backend tests: 5/5 passing, including the CORS allowlist regression test; production frontend/backend builds pass; root/backend/frontend dependency audits are clean.
- Production API CORS is restricted to the deployed frontend origin rather than wildcard access.

## Pitch / demo

The 61-second demo video is `docs/agrosense-zurahack-demo.mp4`; the transcript and caption source are in `docs/DEMO_SCRIPT.md`. Public demo post: https://x.com/aviehub/status/2131357508404928774. The project was submitted in the Zura workspace on 11 December 2026 in the Social impact track.

## Provenance and AI-tool credit

All project code was written during Zura Hack: Beta Edition, 7–20 December 2026. Open-source libraries and public demo assets are credited in the README and sample attribution file. Google Gemini is used for multimodal analysis. ElevenLabs generated the demo voiceover. Devin/Cognition AI assisted with implementation, testing, video capture, and documentation.

## Known prototype limits

- The escalation queue is in-memory demo storage, not a production database.
- Officer authentication and organization permissions are not implemented yet.
- The model provides triage, not a certified diagnosis.
- Audio quality, crop diversity, and regional language quality need field testing with agronomists and farmers.
