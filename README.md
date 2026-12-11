How to test in 2 minutes
========================

## Live judge test

1. Open https://agrosense-black.vercel.app.
2. Click **Run a crop check** or scroll to **Crop check**.
3. Under **Judge demo inputs**, choose **Tomato target spots**.
4. Select **Pidgin** in the language grid.
5. Click **Analyze crop evidence** and confirm the result shows crop/issue, urgency, confidence, immediate actions, prevention steps, uncertainty, and a chemical-safety note.
6. Click **Send to extension queue**, then **Open demo queue** and confirm an `AG-` case appears.

Expected result: a cautious Pidgin/local-language tomato leaf-spot triage appears without exposing any API key in the browser. If the live AI service is unavailable, the app must show clearly labelled offline fallback guidance rather than failing silently.

## Local verification

Requirements: Node.js 20+.

```bash
npm ci
(cd backend && npm ci)
(cd frontend && npm ci)
npm run build
npm test
```

Optional live-AI local run: copy `backend/.env.example` to `backend/.env`, add a Gemini key, run `npm run dev:backend`, then run `npm run dev:frontend` in another terminal. Without a key, the backend intentionally returns labelled offline triage.

---

# AgroSense

**Send a leaf photo or voice note. Know what to do before crop damage spreads.**

AgroSense is a mobile-first crop triage agent for smallholder farmers. A farmer uploads a crop photo, records a voice note, or types a short description; AgroSense combines that evidence, answers in a local language, gives practical safety-aware next steps, and escalates uncertain or fast-spreading cases into an extension-officer queue.

Built for **Zura Hack: Beta Edition** — Social impact track with an AI-agent core, 7–20 December 2026.

## Live demo

- Frontend: https://agrosense-black.vercel.app
- API: https://agrosense-api-mfod.onrender.com/api/health

Use the **Judge demo inputs** on the crop-check panel. They load labelled crop images and realistic farmer notes without needing a farm visit.

| Desktop | Mobile |
|---|---|
| ![AgroSense desktop demo](docs/desktop-home.png) | ![AgroSense mobile demo](docs/mobile-home.png) |

## The problem

Many crop losses begin as a small lesion, insect colony, or yellowing pattern that a farmer cannot confidently identify. Extension officers are scarce, farm visits take time, and advice in a group chat disappears. A farmer may wait too long, use the wrong input, or spray without understanding the cause.

AgroSense does not replace agronomists. It gives a fast first triage, states uncertainty clearly, and creates a referenceable escalation case when human review matters.

## What it does

1. **Reads evidence.** Accepts one crop image, voice note, typed farmer note, and optional location/context.
2. **Combines modalities through a backend AI agent.** Images and audio never expose the Gemini key to the browser.
3. **Answers in the farmer’s language.** English, Nigerian Pidgin, Hausa, Yoruba, or Igbo.
4. **Uses cautious language.** The output says “possible”, “likely”, or “consistent with” rather than pretending certainty.
5. **Prioritizes action.** Immediate containment steps, prevention steps, urgency, confidence, uncertainty, and one useful follow-up question.
6. **Protects safety.** It does not invent pesticide doses or tell users to mix chemicals; chemical decisions point back to labels and local expert guidance.
7. **Escalates.** A case receives an `AG-` reference and enters an officer queue with statuses `new`, `under-review`, `answered`, and `closed`.
8. **Degrades safely.** If the model or network is unavailable, the app returns clearly labelled conservative offline triage instead of silence or fake confidence.

## Why it is different

Most farm AI demos stop at “upload image, get disease name.” AgroSense is built around the full first-response loop:

- multimodal input that matches how farmers actually communicate;
- local-language output;
- explicit uncertainty and escalation;
- human-officer continuity through a case reference;
- deterministic safety boundaries around chemical advice;
- offline fallback behavior for weak connectivity.

## Architecture

```text
React/Vite mobile web app
        │ JSON/base64 evidence
        ▼
Node/Express API
        │ server-side Gemini call
        ▼
Gemini multimodal model
        │ strict JSON result
        ▼
Zod validation → safety-shaped diagnosis → in-memory demo escalation queue
```

Important boundaries:

- The browser never sees the Gemini API key.
- Uploaded evidence is analyzed transiently; the demo queue stores the text diagnosis/case metadata, not the image or audio payload.
- Public demo endpoints are rate-limited to reduce abuse of the shared AI key.
- The escalation queue is intentionally in-memory for the hackathon prototype. A production deployment would use authenticated officer accounts and a durable database.

## Repository layout

```text
backend/          Express API, Gemini integration, validation, fallback triage, escalation queue
frontend/         React/Vite mobile-first app
frontend/public/samples/  labelled judge-demo images and attribution
docs/             hackathon submission assets
```

## Run locally

Requirements: Node.js 20+.

```bash
npm ci
(cd backend && npm ci)
(cd frontend && npm ci)
cp backend/.env.example backend/.env   # optional for offline mode; add GEMINI_API_KEY for live AI
npm run build
npm test
```

Start the API:

```bash
GEMINI_API_KEY=your_key npm run dev:backend
```

Start the frontend:

```bash
npm run dev:frontend
```

Open the Vite URL shown in the terminal. The Vite dev server proxies `/api` to `localhost:8080`.

Without `GEMINI_API_KEY`, the backend still runs and returns clearly labelled offline triage. That is intentional: judges can test the safety behavior even when no model key is available.

## Validation

Current validation commands:

```bash
npm test                                                   # backend API/fallback/escalation/CORS tests + TypeScript test compile
npm run build                                              # backend and frontend production builds
npm audit                                                  # root dependency audit
(cd backend && npm audit)                                  # backend dependency audit
(cd frontend && npm audit)                                 # frontend dependency audit
```

The deployed production smoke test is documented in `docs/SUBMISSION.md` after deployment.

## Demo flow for judges

1. Open the live frontend.
2. Click **Load maize demo** or choose **Tomato target spots**.
3. Select **Pidgin** to show local-language output.
4. Click **Analyze crop evidence**.
5. Review urgency, confidence, immediate actions, prevention, uncertainty, and safety note.
6. Click **Send to extension queue**.
7. Open **demo queue** and move the case to `under-review` or `answered`.

A ready-to-upload 61-second demo video and draft X caption are in `docs/DEMO_SCRIPT.md` and `docs/agrosense-zurahack-demo.mp4`.

## Data, content, and credits

- Demo crop images are labelled samples from Wikimedia Commons; see `frontend/public/samples/ATTRIBUTION.md`.
- AgroSense is a triage prototype, not a replacement for agronomists, extension officers, veterinarians, doctors, or pesticide labels.
- Open-source libraries include React, Vite, Express, Zod, TypeScript, and Vitest.
- AI services/tools: Google Gemini for multimodal analysis; ElevenLabs for the demo voiceover; Devin/Cognition AI assisted with implementation, testing, video capture, and documentation during the hackathon.
- Sample farmer notes are fictional. Do not upload private personal data to the public demo.

## Hackathon provenance

All project code in this repository was written during **Zura Hack: Beta Edition, 7–20 December 2026**. Planning and competitor research occurred before implementation, as allowed by the rules. No pre-existing project codebase was reused.
