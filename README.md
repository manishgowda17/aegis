# PROJECT AEGIS — AI-Powered Fraud Shield

> *"Trust the person. Verify the request."*

---

## 1. Project Overview
**AEGIS** is an AI-powered fraud detection and decision-interruption platform designed to help everyday users recognize psychological manipulation, interrupt rushed financial or credential decisions, and independently verify suspicious requests before losing money or sensitive data.

## 2. Challenge Vertical
**Selected Vertical:** Fraud Shield — *AI-powered solution that helps people spot the scam and stop it before any money or data is lost.*

## 3. Problem Statement
Modern scams succeed because attackers combine impersonated identities (bank staff, police, relatives, HR recruiters, courier support) with high-pressure psychological tactics—fear of arrest, urgency deadlines, secrecy/isolation, emotional emergencies, and unrealistic promises. Even when scammers use persuasive scripts, voice clips, or fabricated screenshots, victims lose funds and OTPs within minutes when forced to decide alone under panic.

## 4. Target User Persona
- **Elderly parents & families** targeted by emergency money pleas, fake police/"digital arrest" threats, or bank KYC panics.
- **First-time smartphone & UPI users** pressured to share OTPs or install remote-access apps.
- **Students & job seekers** targeted by fake internship onboarding/security deposit scams.
- **Everyday professionals** receiving impersonated authority or courier fee requests.

## 5. Approach & Decision-Making Logic
AEGIS uses a **hybrid intelligence design** rather than relying solely on opaque LLM confidence:
1. **AI Semantic Extraction (Google Gemini)**: Extracts claimed identity, requested action, financial exposure, language context (English, Kannada, Hindi), and behavioral cues from text, screenshots, audio, video, and URLs.
2. **Deterministic STOPLINE Rule Engine**: Evaluates 10 explicit manipulation vectors (`fear_intimidation`, `artificial_urgency`, `authority_impersonation`, `secrecy_isolation`, `emotional_manipulation`, `greed_unrealistic_promises`, `trust_exploitation`, `financial_demands`, `credential_requests`, `remote_access_app_install`) grounded strictly in observed evidence snippets—never inventing signals absent from the input.
3. **Separate Severity vs. Confidence**: `risk_severity` (`LOW` / `MEDIUM` / `HIGH` / `CRITICAL`, `0–100`) measures the danger of the request + coercion pattern, whereas `model_confidence` (`0.0–1.0`) reflects evidence completeness and rule/AI agreement.
4. **Out-of-Band Human Verification Boundary**: High-risk or impersonated-identity requests remain `UNVERIFIED` until confirmed via a separate authenticated **Trust Circle** contact session (`No response = UNVERIFIED`).

## 6. How AEGIS Works (Step by Step)
1. **Submit Evidence (`/analyze`)**: Paste a suspicious message, enter a suspicious URL, or attach audio (`MP3/WAV/M4A`), video (`MP4/MOV/WebM`), or a screenshot (`PNG/JPG/WEBP`).
2. **Analyze & Intervene (`STOPLINE`)**: AEGIS classifies the risk tier and triggers the **Safety Interlock** showing what the attacker wants, what manipulation tactics were observed, why it is risky, what to avoid, and five concrete actions (**PAUSE**, **UNDERSTAND**, **VERIFY**, **GET HELP**, **REPORT**).
3. **Inspect Psychological Manipulation Fingerprint & Evidence Ledger**: Review exact text snippets matched under each manipulation tactic alongside separated **Observed Evidence**, **AI Interpretation**, **Rule-Based Findings**, and **Unknown or Unverified Information**.
4. **Independent Human Check (`/trusted` & `/verify`)**: Issue a time-limited single-use verification challenge so a trusted family member or colleague can independently approve, deny, or flag the request as suspicious from a second device/session.
5. **Rescue Mode & Official Reporting (`/rescue`)**: Switch to plain-English, accessible 5-step safety instructions (**STOP / WHY / NEXT / VERIFY / REPORT**) with India Cyber Safety resources (**1930**, `cybercrime.gov.in`, `sancharsaathi.gov.in/sfc/`).
6. **Review History & Pattern Intelligence (`/incidents`, `/scam-dna`, `/red-team`)**: Inspect saved dossiers, correlate follow-up screenshots/URLs into one unified incident, explore cross-incident redacted indicators, and run the 36-case Red-Team benchmark.

## 7. Main Features & Capabilities
- **Psychological Manipulation Fingerprinting**: Extracts grounded labels such as `Isolation + Fear + Financial Pressure` across 10 manipulation techniques.
- **STOPLINE Safety Interlock**: Immediate high-contrast interruption panel with PAUSE / UNDERSTAND / VERIFY / GET HELP / REPORT workflow.
- **AEGIS Rescue Mode + India Cyber Safety Action Center**: Large-typography plain-English guide for panicked or non-technical users, plus direct links/instructions for **1930**, **cybercrime.gov.in**, and **Sanchar Saathi (Chakshu)**.
- **Trust Circle Independent Verification**: Invite tokens, separate authenticated verifier sessions (`X-Trust-Contact-Token`), one-time consumption (`409`), expiry enforcement (`410`), and audit history.
- **Multimodal & Multi-Upload Evidence Correlation**: Combines follow-up screenshots, audio, or URLs into the same incident dossier (`POST /api/incidents/{id}/attach-evidence`) and exports PDF/JSON reports.
- **Scam DNA Threat Intelligence**: Redacts sensitive phone/UPI digits and correlates exact shared indicators across incidents without asserting unverified ownership.
- **Red-Team Arena**: Runs 36 labelled synthetic scenarios through the deterministic + STOPLINE pipeline and computes Confusion Matrix, Accuracy, Precision, Recall, F1, FPR, and FNR live.

## 8. Technology Stack
- **Frontend**: React 18, Vite 6, Tailwind CSS, Framer Motion, React Router, Lucide Icons, `qrcode.react` (Typography: `Manrope`, `DM Sans`, `Geist Mono`).
- **Backend**: FastAPI, Python 3.11+ (tested on 3.14), SQLAlchemy ORM, Pydantic v2, Google `google-genai` SDK, Pillow, `fpdf2`.
- **Database**: SQLite (local development) and PostgreSQL / Supabase (production), with idempotent startup migrations (`001`–`004`).

## 9. Frontend & Backend Architecture
```text
aegis/
├── backend/
│   ├── app/
│   │   ├── api/routes.py               # REST endpoints (/analyze, /incidents, /verification, /trust-circle, /scam-dna, /red-team)
│   │   ├── core/config.py              # Pydantic environment config & DB URL normalization
│   │   ├── database/                   # SQLAlchemy session, migrations (001-004), synthetic demo seeding
│   │   ├── models/db_models.py         # Incident, RequestDNA, TrustedContact, VerificationChallenge, ScamIndicator
│   │   ├── schemas/                    # Typed request/response contracts
│   │   ├── security/                   # Filename/MIME upload validation, rate limiting, SHA-256 token hashing
│   │   └── services/                   # ai_analyzer, stopline_engine, risk_scorer, trust_circle, scam_dna, red_team_arena, pdf export
│   └── tests/                          # Pytest integration suite (19 tests)
└── frontend/
    ├── src/
    │   ├── components/                 # AegisNavbar, SafetyInterlockPanel, ManipulationFingerprintCard, EvidenceLedgerPanel, IndiaSafetyCenter, RequestDNAVisualization, ThreatMonitor, DesignSystem
    │   ├── pages/                      # LandingPage, DashboardPage, ThreatAnalysisPage, FraudIncidentCenterPage, ScamDnaPage, TrustedIdentityPage, IdentityVerificationPage, RescueModePage, RedTeamArenaPage, SettingsPage
    │   └── services/api.js             # Fetch wrapper with 25s timeout & Trust Circle headers
    └── netlify.toml                    # Netlify build, SPA fallback, and security headers
```

## 10. Installation & Local Setup

### Prerequisites
- Python 3.11+ and `pip`
- Node.js 18+ and `npm`

### 1. Configure Environment Variables
Copy root `.env.example` to `.env` (and optionally `frontend/.env.example` to `frontend/.env`). Set `GEMINI_API_KEY` on the backend only, or set `FORCE_DEMO_MODE=true` to use the deterministic fallback without an API key.

### 2. Run Backend (FastAPI)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

### 3. Run Frontend (React + Vite)
```powershell
cd frontend
npm install
npm run dev
```
*(On Windows PowerShell if script execution policy blocks `.ps1` wrappers, use `npm.cmd install` and `npm.cmd run dev`.)*

Open `http://127.0.0.1:5173`. Backend health endpoint: `http://127.0.0.1:8000/api/health`.

## 11. Required Environment Variables

### Backend (`.env` / Hosting Secrets — Never expose in frontend)
- `GEMINI_API_KEY` — Google Gemini API key (server-side only; optional when using deterministic fallback)
- `GEMINI_MODEL` — Model identifier (e.g., `gemini-3.1-flash-lite`)
- `DATABASE_URL` — SQLite path locally (`sqlite:///./aegis.db`) or PostgreSQL URI in production
- `CORS_ORIGINS` / `ALLOWED_ORIGINS` — Comma-separated allowed frontend origins
- `FRONTEND_BASE_URL` — Public frontend URL used for generated QR/invite verification links
- `CHALLENGE_TTL_SECONDS` — Challenge expiry window (default `300`)
- `MAX_UPLOAD_MB` — Maximum upload size in MB (default `25`)
- `PROCESSING_TIMEOUT_SECONDS` — AI request timeout (default `15`)
- `ENABLE_RATE_LIMIT` / `RATE_LIMIT_PER_MINUTE` — API rate limiting (`true` / `60`)
- `FORCE_DEMO_MODE` — Force deterministic fallback if `true`

### Frontend (`frontend/.env` / Netlify)
- `VITE_API_BASE_URL` — Full backend `/api` URL in production (leave unset locally for Vite `/api` proxy)

## 12. Deployment (Netlify + Render / Railway + Supabase)

### Frontend — Netlify
- Uses `frontend/netlify.toml`:
  - Base directory: `frontend`
  - Build command: `npm run build`
  - Publish directory: `dist`
  - SPA redirect rule: `/* -> /index.html` (`status = 200`)
  - Security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`)
- Set Netlify environment variable `VITE_API_BASE_URL` to your deployed backend `/api` URL.

### Backend — Render or Railway
- **Render**: Use included `render.yaml` (`rootDir: backend`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, health check `/api/health`).
- **Railway**: Point service root to `backend`, build `pip install -r requirements.txt`, start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, health check `/api/health`, and attach managed PostgreSQL / Supabase `DATABASE_URL`.
- Set `ALLOWED_ORIGINS` and `FRONTEND_BASE_URL` to your deployed Netlify URL.

## 13. Assumptions & Limitations
- **User-Submitted Scope**: AEGIS analyzes content submitted by the user and does not monitor WhatsApp, SMS, or phone calls in the background.
- **No Deepfake Forensic Claim**: Suspicious linguistic pressure does not prove AI voice/video generation; AEGIS surfaces limitations clearly and relies on out-of-band human confirmation.
- **Informational Protection**: Safety Interlock and Emergency Lock Mode do not automatically block bank transfers or UPI payments at the OS or banking level.
- **Reporting Independence**: India Cyber Safety guidance (`1930`, `cybercrime.gov.in`, `sancharsaathi.gov.in/sfc/`) provides manual reporting instructions and evidence summaries; AEGIS is not directly integrated with government APIs.
- **Red-Team Dataset**: The 36 benchmark scenarios are labelled synthetic scripts tested via the deterministic + STOPLINE pipeline.

## 14. Security & Privacy Considerations
- `GEMINI_API_KEY` remains strictly on the backend and is excluded from the frontend build.
- `.gitignore` excludes `.env`, `backend/.env`, `*.db`, `.venv/`, `node_modules/`, and `dist/`.
- Uploaded filenames are sanitized, extensions/MIME types are validated, size limits are enforced, and raw media bytes are discarded after inspection.
- Trust Circle contact tokens are hashed with SHA-256 (`auth_token_hash`), challenges enforce single-use replay protection (`409`), expiry (`410`), and independent session checks (`403`), and sensitive phone/UPI digits in Scam DNA are partially masked.

## 15. Testing & Validation Performed
- **Backend Pytest Suite**: Automated API, STOPLINE vector/ledger, Trust Circle invite/auth/revocation, challenge replay/expiry/session-isolation, multi-media attachment, migration compatibility, and Red-Team endpoint tests (`backend\.venv\Scripts\python.exe -m pytest -v`).
- **Frontend Production Build**: Vite production bundle verified with zero build errors (`npm.cmd run build`).
- **End-to-End Browser QA**: Verified desktop and mobile (`390×844`) layouts, landing page sections, live `/analyze` submission & reset flow, compact Manipulation Fingerprint & History detail rendering, Rescue Mode, Trust Circle second-session response, and Red-Team live run with zero browser console or API errors.
