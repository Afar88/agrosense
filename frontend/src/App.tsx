import { useEffect, useMemo, useRef, useState } from 'react';
import { analyze, blobToMedia, listCases, saveCase, updateCaseStatus, type MediaPayload } from './api';
import type { AgroCase, CaseStatus, Diagnosis, Language } from './types';

const languages: Array<{ value: Language; label: string; hint: string }> = [
  { value: 'english', label: 'English', hint: 'Simple English' },
  { value: 'pidgin', label: 'Pidgin', hint: 'Nigerian Pidgin' },
  { value: 'hausa', label: 'Hausa', hint: 'Hausa' },
  { value: 'yoruba', label: 'Yoruba', hint: 'Yoruba' },
  { value: 'igbo', label: 'Igbo', hint: 'Igbo' }
];

const samples = [
  {
    title: 'Maize leaf lesions',
    crop: 'Maize',
    image: '/samples/maize-field-blight.jpg',
    note: 'My maize leaves are developing long brown lesions. About a quarter of the field is affected after one week of rain.'
  },
  {
    title: 'Tomato target spots',
    crop: 'Tomato',
    image: '/samples/tomato-early-blight.jpg',
    note: 'My tomato plants have round brown target-like spots on older leaves, and the lower leaves are turning yellow.'
  },
  {
    title: 'Voice-only cassava case',
    crop: 'Cassava',
    image: '',
    note: 'Cassava leaves are yellowing and curling. Some young shoots look stunted and I saw small white insects under the leaves.'
  }
];

function browserFallback(note: string, language: Language): Diagnosis {
  return {
    crop: note.toLowerCase().includes('maize') ? 'maize' : note.toLowerCase().includes('tomato') ? 'tomato' : note.toLowerCase().includes('cassava') ? 'cassava' : 'unknown crop',
    issue: 'Possible crop stress — offline triage only',
    confidence: 25,
    urgency: 'medium',
    summary: 'The live service could not be reached, so AgroSense is showing conservative offline guidance rather than a diagnosis.',
    immediateActions: [
      'Mark the affected plants and check whether symptoms spread by tomorrow.',
      'Remove heavily damaged leaves and keep them away from healthy plants.',
      'Inspect leaf undersides and young shoots for insects, eggs or webbing.',
      'Retake one close photo and one whole-plant photo when connection returns.'
    ],
    prevention: [
      'Scout twice weekly and act before damage spreads.',
      'Avoid overhead watering late in the day.',
      'Use clean seed and locally recommended resistant varieties.',
      'Rotate crops and clear infected residues after harvest.'
    ],
    escalationRecommended: true,
    escalationReason: 'Offline mode cannot confirm the cause; a person should verify before treatment.',
    uncertainty: 'The browser could not reach the AgroSense API. This fallback is intentionally cautious.',
    safetyNote: 'Do not guess pesticide doses or mix chemicals. Follow the exact label and local extension guidance.',
    followUpQuestion: 'Which crop is affected, how much of the field shows symptoms, and when did it start?',
    language,
    transcript: note || null,
    offlineFallback: true,
    model: 'browser-offline-demo-v1'
  };
}

function urgencyLabel(value: string): string {
  return value === 'emergency' ? 'Urgent' : value[0].toUpperCase() + value.slice(1);
}

export default function App() {
  const [language, setLanguage] = useState<Language>('english');
  const [note, setNote] = useState('');
  const [location, setLocation] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState('');
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [recording, setRecording] = useState(false);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [caseRecord, setCaseRecord] = useState<AgroCase | null>(null);
  const [cases, setCases] = useState<AgroCase[]>([]);
  const [officerOpen, setOfficerOpen] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const canAnalyze = Boolean(imageFile || audioBlob || note.trim());
  const selectedLanguage = languages.find((item) => item.value === language);

  useEffect(() => {
    if (officerOpen) void refreshCases();
  }, [officerOpen]);

  async function refreshCases() {
    try {
      setCases(await listCases());
    } catch {
      setCases([]);
    }
  }

  async function chooseSample(index: number) {
    const sample = samples[index];
    setError('');
    setDiagnosis(null);
    setCaseRecord(null);
    setNote(sample.note);
    if (!sample.image) {
      setImageFile(null);
      setImagePreview('');
      return;
    }
    try {
      const blob = await (await fetch(sample.image)).blob();
      const file = new File([blob], sample.image.split('/').pop() ?? 'sample.jpg', { type: blob.type || 'image/jpeg' });
      setImageFile(file);
      setImagePreview(URL.createObjectURL(blob));
    } catch {
      setError('Sample image could not be loaded. You can still analyze the sample note.');
    }
  }

  function onImageSelected(file: File | undefined) {
    setDiagnosis(null);
    setCaseRecord(null);
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function startRecording() {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        setAudioBlob(blob);
        stream.getTracks().forEach((track) => track.stop());
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError('Microphone permission is unavailable. You can type the farmer note instead.');
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
  }

  async function runAnalysis() {
    if (!canAnalyze || loading) return;
    setLoading(true);
    setError('');
    setDiagnosis(null);
    setCaseRecord(null);
    try {
      const payload: Parameters<typeof analyze>[0] = {
        language,
        text: note.trim() || undefined,
        location: location.trim() || undefined
      };
      if (imageFile) payload.image = await blobToMedia(imageFile);
      if (audioBlob) payload.audio = await blobToMedia(audioBlob);
      setDiagnosis(await analyze(payload));
    } catch (err) {
      setDiagnosis(browserFallback(note, language));
      setError(err instanceof Error ? `${err.message} — offline demo guidance shown.` : 'Network unavailable — offline demo guidance shown.');
    } finally {
      setLoading(false);
    }
  }

  async function escalate() {
    if (!diagnosis) return;
    try {
      const item = await saveCase({ diagnosis, language, location: location.trim() || undefined, farmerNote: note.trim() || undefined });
      setCaseRecord(item);
      if (officerOpen) await refreshCases();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the escalation case.');
    }
  }

  async function setCaseStatus(item: AgroCase, status: CaseStatus) {
    await updateCaseStatus(item.id, status);
    await refreshCases();
  }

  const whatsappText = useMemo(() => {
    if (!caseRecord || !diagnosis) return '';
    return encodeURIComponent(`AgroSense case ${caseRecord.id}: ${diagnosis.crop} — ${diagnosis.issue}. Urgency: ${diagnosis.urgency}. ${diagnosis.summary}`);
  }, [caseRecord, diagnosis]);

  return (
    <main>
      <section className="hero">
        <nav className="nav">
          <div className="brand"><span className="leaf-mark">A</span> AgroSense</div>
          <a href="#demo" className="nav-link">Judge demo</a>
        </nav>
        <div className="hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">AI crop triage for smallholder farmers</p>
            <h1>Send a leaf photo or voice note. Know what to do before the damage spreads.</h1>
            <p className="hero-text">
              AgroSense reads crop evidence, answers in local language, gives safety-aware next steps,
              and escalates uncertain or fast-spreading cases to an extension officer queue.
            </p>
            <div className="hero-actions">
              <a className="button primary" href="#check">Run a crop check</a>
              <button className="button ghost" onClick={() => chooseSample(0)}>Load maize demo</button>
            </div>
            <div className="proof-strip" aria-label="Product qualities">
              <span>Voice + photo</span><span>Pidgin, Hausa, Yoruba, Igbo</span><span>Offline-safe fallback</span>
            </div>
            <div className="stat-strip" aria-label="Why this matters in Nigeria">
              <div><strong>1 : 5,000–10,000</strong><span>extension agents to farm families in Nigeria — most farmers never see one in time</span></div>
              <div><strong>30–40%</strong><span>of food produced in Nigeria is lost in the supply chain each year</span></div>
            </div>
          </div>
          <div className="phone-card" aria-label="Example AgroSense result">
            <div className="phone-top"></div>
            <div className="mini-label">Today’s field check</div>
            <h3>Maize — possible northern leaf blight</h3>
            <div className="risk-row"><span className="risk high">High urgency</span><span>72% confidence</span></div>
            <ol>
              <li>Mark the affected rows and remove heavily damaged leaves.</li>
              <li>Check spread after tomorrow morning inspection.</li>
              <li>Send this case to extension before spraying anything.</li>
            </ol>
            <div className="case-ticket">Case AG-4F2C91D8 · queued for review</div>
          </div>
        </div>
      </section>

      <section className="problem section-pad">
        <div>
          <p className="eyebrow">Why it matters</p>
          <h2>Crop loss often starts as a small leaf problem nobody can identify in time.</h2>
          <p className="problem-lede">A farmer notices yellowing spreading across her cassava. The nearest agronomist covers thousands of other farmers and will not come this week — or this month. So she guesses, or sprays the wrong chemical, and loses income she cannot insure. The knowledge exists. It simply cannot reach her in time.</p>
        </div>
        <div className="impact-grid">
          <article><strong>Low-cost first step</strong><span>Farmers can act before a disease or pest moves across the field.</span></article>
          <article><strong>Built for low bandwidth</strong><span>One photo, voice note, or typed sentence is enough; offline fallback avoids silence.</span></article>
          <article><strong>Human confirmation</strong><span>AgroSense triages and escalates; it does not pretend to replace extension officers.</span></article>
        </div>
      </section>

      <section className="check section-pad" id="check">
        <div className="section-head">
          <p className="eyebrow">Crop check</p>
          <h2>What is happening in the field?</h2>
          <p>Use a real photo or voice note, or choose a labelled demo input. Do not upload private personal information.</p>
        </div>

        <div className="workspace" id="demo">
          <div className="input-panel">
            <div className="panel-head"><span className="step">1</span><div><h3>Evidence</h3><p>Photo, voice, or short note</p></div></div>
            <label className="upload-box">
              <input type="file" accept="image/*" capture="environment" onChange={(event) => onImageSelected(event.target.files?.[0])} />
              {imagePreview ? <img src={imagePreview} alt="Selected crop evidence" /> : <span>Tap to take or upload a crop photo</span>}
            </label>

            <div className="voice-row">
              <button className={`button ${recording ? 'danger' : 'secondary'}`} onClick={recording ? stopRecording : startRecording}>
                {recording ? 'Stop voice note' : 'Record voice note'}
              </button>
              <span>{audioBlob ? 'Voice note ready' : recording ? 'Recording…' : 'Optional'}</span>
              {audioBlob && <button className="text-button" onClick={() => setAudioBlob(null)}>Remove</button>}
            </div>

            <label className="field-label">Farmer note</label>
            <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Example: brown spots started on older tomato leaves after rain…" rows={5} />
            <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Location/context (optional), e.g. Ilorin, small maize plot" />
          </div>

          <div className="input-panel">
            <div className="panel-head"><span className="step">2</span><div><h3>Language</h3><p>Answer in a language the farmer understands</p></div></div>
            <div className="language-grid">
              {languages.map((item) => (
                <button key={item.value} className={language === item.value ? 'language active' : 'language'} onClick={() => setLanguage(item.value)}>
                  <strong>{item.label}</strong><span>{item.hint}</span>
                </button>
              ))}
            </div>
            <div className="sample-box">
              <h4>Judge demo inputs</h4>
              {samples.map((sample, index) => (
                <button key={sample.title} onClick={() => chooseSample(index)}>
                  <span>{sample.crop}</span>{sample.title}
                </button>
              ))}
            </div>
            <button className="button primary wide" disabled={!canAnalyze || loading} onClick={runAnalysis}>
              {loading ? 'AgroSense is reading evidence…' : 'Analyze crop evidence'}
            </button>
            {error && <div className="notice warning">{error}</div>}
          </div>
        </div>

        {diagnosis && (
          <section className="result-card">
            <div className="result-head">
              <div>
                <p className="eyebrow">AgroSense result</p>
                <h2>{diagnosis.crop}: {diagnosis.issue}</h2>
                <p>{diagnosis.summary}</p>
              </div>
              <div className={`risk ${diagnosis.urgency}`}>{urgencyLabel(diagnosis.urgency)} urgency</div>
            </div>
            <div className="confidence"><span style={{ width: `${diagnosis.confidence}%` }}></span></div>
            <div className="confidence-row"><span>{diagnosis.confidence}% confidence</span><span>{diagnosis.offlineFallback ? 'Offline fallback' : diagnosis.model}</span></div>
            {diagnosis.transcript && <div className="notice">Heard/note used: “{diagnosis.transcript}”</div>}
            <div className="advice-grid">
              <div>
                <h3>Do now</h3>
                <ol>{diagnosis.immediateActions.map((action) => <li key={action}>{action}</li>)}</ol>
              </div>
              <div>
                <h3>Prevent spread</h3>
                <ol>{diagnosis.prevention.map((action) => <li key={action}>{action}</li>)}</ol>
              </div>
            </div>
            <div className="safety-box">
              <strong>Safety and uncertainty</strong>
              <p>{diagnosis.safetyNote}</p>
              <p>{diagnosis.uncertainty}</p>
              {diagnosis.followUpQuestion && <p><em>Best follow-up:</em> {diagnosis.followUpQuestion}</p>}
            </div>
            <div className="escalation-row">
              <div>
                <strong>{diagnosis.escalationRecommended ? 'Extension review recommended' : 'Extension review optional'}</strong>
                <p>{diagnosis.escalationReason}</p>
              </div>
              <button className="button secondary" onClick={escalate}>Send to extension queue</button>
            </div>
            {caseRecord && (
              <div className="case-success">
                <strong>Case saved: {caseRecord.id}</strong>
                <a href={`https://wa.me/?text=${whatsappText}`} target="_blank" rel="noreferrer">Share summary on WhatsApp</a>
              </div>
            )}
          </section>
        )}
      </section>

      <section className="officer section-pad">
        <div className="officer-head">
          <div>
            <p className="eyebrow">Extension officer view</p>
            <h2>Escalations become a visible queue, not a lost chat message.</h2>
          </div>
          <button className="button ghost dark" onClick={() => setOfficerOpen(!officerOpen)}>{officerOpen ? 'Hide queue' : 'Open demo queue'}</button>
        </div>
        {officerOpen && (
          <div className="case-list">
            {cases.length === 0 && <div className="empty">No cases yet. Analyze a sample, then send it to the extension queue.</div>}
            {cases.map((item) => (
              <article key={item.id} className="case-row">
                <div>
                  <strong>{item.id} · {item.diagnosis.crop}</strong>
                  <p>{item.diagnosis.issue} — {item.diagnosis.summary}</p>
                  <small>{new Date(item.createdAt).toLocaleString()} · {item.language}{item.location ? ` · ${item.location}` : ''}</small>
                </div>
                <select value={item.status} onChange={(event) => void setCaseStatus(item, event.target.value as CaseStatus)}>
                  <option value="new">new</option>
                  <option value="under-review">under review</option>
                  <option value="answered">answered</option>
                  <option value="closed">closed</option>
                </select>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="method section-pad">
        <p className="eyebrow">How AgroSense stays responsible</p>
        <div className="method-grid">
          <article><span>01</span><h3>Evidence first</h3><p>Photo, voice and farmer context are combined. Unclear evidence gets low confidence, not a fake answer.</p></article>
          <article><span>02</span><h3>Deterministic safety</h3><p>No invented pesticide doses. Chemical advice always points back to labels and local expert confirmation.</p></article>
          <article><span>03</span><h3>Human escalation</h3><p>Severe or uncertain cases create referenceable extension-queue entries instead of ending as chat text.</p></article>
        </div>
      </section>

      <footer>
        <strong>AgroSense</strong> · Built for Zura Hack: Beta Edition · Social impact with an AI-agent core
      </footer>
    </main>
  );
}
