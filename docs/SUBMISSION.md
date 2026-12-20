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

A farmer in rural Nigeria notices yellowing spreading across her cassava leaves. The nearest trained agronomist covers thousands of other farmers — government figures put the ratio at roughly **one extension agent per 5,000 to 10,000 farm families** (FMARD estimates, G-FRAS/DLEC Nigeria assessment). She will not see one this week, probably not this month. So she guesses, or asks in a WhatsApp group where the answer disappears in chat noise, or sprays the wrong chemical — and loses income she cannot insure.

The stakes are national: **30–40% of the food Nigeria produces is lost** in the supply chain every year (AGRA, December 2024). Crop loss often begins as exactly that small lesion, insect colony, or yellowing pattern — treatable in week one, fatal by week four. The bottleneck is not knowledge. It is that expert attention cannot physically reach the farmer in time.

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

The first beneficiaries are the tens of millions of smallholder farmers whom the extension system structurally cannot reach — and the roughly 7,000 extension officers themselves, whose scarce time AgroSense makes visible and better allocated rather than pretending to replace them.

The impact path is concrete: earlier detection in the treatable window, fewer wrong-chemical treatments, expert attention triaged to the cases that truly need it, less crop loss. Every uncertain case escalates into a referenceable officer queue — so the AI's limits become the human system's worklist. The product is honest about what it is: first-response triage that multiplies the reach of real agronomists, in the farmer's own language, on the phone they already carry.

## Execution

Not a mockup: a live, deployed, multi-language system already surviving real failure modes — when the AI service or network is down, it returns clearly-labelled conservative guidance instead of fake confidence, because a wrong confident answer costs a farmer real money.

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

The story in one line: **the agronomist cannot reach the farmer in time — so the triage reaches the farmer first, and the agronomist sees the queue.**

The 61-second demo video is `docs/agrosense-zurahack-demo.mp4`; the transcript and caption source are in `docs/DEMO_SCRIPT.md`. Public demo post: https://x.com/aviehub/status/2131357508404928774. The project was submitted in the Zura workspace on 11 December 2026 in the Social impact track.

## Provenance and AI-tool credit

All project code was written during Zura Hack: Beta Edition, 7–20 December 2026. Open-source libraries and public demo assets are credited in the README and sample attribution file. Google Gemini is used for multimodal analysis. ElevenLabs generated the demo voiceover. Devin/Cognition AI assisted with implementation, testing, video capture, and documentation.

## Known prototype limits

- The escalation queue is in-memory demo storage, not a production database.
- Officer authentication and organization permissions are not implemented yet.
- The model provides triage, not a certified diagnosis.
- Audio quality, crop diversity, and regional language quality need field testing with agronomists and farmers.
