# HireShield (JobVerify) — Complete Project Documentation

Enterprise-grade **AI Fake Job & Recruitment Scam Detection**, **ATS Resume Scorer**, and **Interactive Resume Builder** platform, paired with a **Manifest V3 Chrome Extension**.

---

## 1. System Architecture

```text
┌─────────────────────────────┐      ┌──────────────────────────────────┐
│  React + TypeScript Web App │      │  Chrome Extension (MV3)          │
│  (frontend/ — Vite :5173)   │      │  (extension/ — popup + content)  │
└──────────────┬──────────────┘      └────────────────┬─────────────────┘
               │ REST / JSON (Bearer JWT)             │
               └──────────────────┬───────────────────┘
                                  ▼
               ┌──────────────────────────────────────┐
               │  Node.js + Express 5 API Gateway     │
               │  (backend/index.js — :3001)          │
               │  • Auth (OTP + JWT)                  │
               │  • Scan, Batch, URL Extract, CSV     │
               │  • ATS Scoring & Resume Builder APIs │
               │  • Multi-Provider AI Client          │
               │  • Razorpay Payments + Webhooks      │
               │  • PostgreSQL / JSON DB Fallback     │
               └──────────┬───────────────┬───────────┘
                          │               │
         ┌────────────────┘               └────────────────┐
         ▼                                                 ▼
┌─────────────────────────────┐             ┌──────────────────────────────┐
│  FastAPI ML Service v2.0    │             │  Hybrid LLM Providers        │
│  (ml-service/app/main.py)   │             │  (Gemini / Groq / OpenAI)    │
│  • TF-IDF + Logistic Reg.   │             │  • Server-side keys only     │
│  • 7-Layer Fraud Pipeline   │             │  • Structured JSON outputs   │
└─────────────────────────────┘             └──────────────────────────────┘
```

---

## 2. Tech Stack & Libraries

### Root Workspace (`package.json` — `fake-job-detection-platform` v2.0.0)
- Orchestration scripts for backend, frontend, and Python pipeline tests.
- Docker Compose (`docker-compose.yml`), Windows dev launchers (`start-dev.ps1`, `start-dev.bat`).

### Frontend (`frontend/package.json` — `jobverify` v1.0.0)
| Library | Version | Purpose |
|---|---|---|
| `react` / `react-dom` | `^18.3.1` | UI component library |
| `typescript` | `~5.5.4` | Static typing |
| `vite` | `^5.4.2` | Dev server and production bundler |
| `@vitejs/plugin-react` | `^4.3.1` | React Fast Refresh / JSX transform |
| `pdfjs-dist` | `^6.3.289` | Client-side PDF text extraction |
| `mammoth` | `^1.12.3` | Client-side DOCX text extraction |
| `motion` | `^14.14.0` | UI animations (`MotionPrimitives.tsx`) |
| `vanta` | `^0.5.24` | Animated 3D hero background (`VantaHeroBackground.tsx`) |
| `three` | `^0.134.0` | WebGL peer dependency for Vanta.js |
| `@types/react` / `@types/react-dom` | `^18.3.5` / `^18.3.0` | TypeScript React definitions |

### Backend (`backend/package.json` — `backend` v1.0.0)
| Library | Version | Purpose |
|---|---|---|
| `express` | `^5.2.1` | HTTP server & REST API routing |
| `cors` | `^2.8.6` | Cross-origin resource sharing (web app, extensions, tunnels) |
| `body-parser` | `^2.3.0` | JSON request body parsing (10 MB limit) |
| `dotenv` | `^17.4.2` | Environment variable loading (`backend/.env`) |
| `jsonwebtoken` | `^9.0.3` | JWT authentication tokens |
| `pg` | `^8.23.0` | PostgreSQL client (with local JSON store fallback) |
| `axios` | `^1.19.0` | HTTP client for ML service & external requests |
| `nodemailer` | `^7.0.11` | SMTP email delivery for signup OTPs |
| `pdf-parse` | `^2.4.5` | Server-side PDF resume/JD text extraction |
| `mammoth` | `^1.12.3` | Server-side DOCX resume/JD text extraction |
| `whois-json` | `^2.0.4` | Domain WHOIS age & registration lookup |

### ML Service (`ml-service/requirements.txt` — `JobVerify ML Service` v2.0.0)
| Library | Purpose |
|---|---|
| `fastapi` | Python async REST API framework |
| `uvicorn` | ASGI server |
| `pydantic` | Request/response schema validation |
| `scikit-learn` | TF-IDF vectorizer & Logistic Regression classifier |
| `joblib` | Serialized model (`model.joblib`) & vectorizer (`tfidf.joblib`) loading |
| `pandas` / `numpy` | Data preprocessing & numerical scoring |
| `imbalanced-learn` | Class-imbalance handling during EMSCAD training (`train.py`) |

### Chrome Extension (`extension/manifest.json` — `HireShield - Fake Job & Scam Detector` v1.1.0)
- **Manifest Version:** `3`
- **Permissions:** `activeTab`, `contextMenus`, `storage`, `scripting`, `tabs`
- **Supported Sites:** LinkedIn (`linkedin.com`), Indeed (`*.indeed.com`), Glassdoor (`glassdoor.com`), Naukri (`naukri.com`), plus local/dev app origins.

---

## 3. Complete Project File Structure

### Root Files
| File | Description |
|---|---|
| `package.json` | Root workspace scripts (`start:backend`, `start:frontend`, `build:frontend`, `test`) |
| `docker-compose.yml` | Multi-container setup for frontend, backend, and ML service |
| `start-dev.ps1` / `start-dev.bat` | Local development startup scripts |
| `README.md` / `PROJECT_REPORT.md` | Existing project overview and report docs |
| `PROJECT_DOCUMENTATION.md` | This complete reference document |
| `test_ml_value.py`, `test_pipeline.py`, `test_domain.py`, `final_test.py` | Python end-to-end & ML verification scripts |

### Backend (`backend/`)
| File | Description |
|---|---|
| `backend/index.js` | Express 5 entry point, security headers, CORS, Razorpay raw webhook mount, `/health`, route registration, graceful shutdown |
| `backend/Dockerfile` | Backend container build definition |
| `backend/.env` / `backend/.env.example` | Server environment variables (API keys, DB URL, JWT secret, Razorpay, SMTP) |
| `backend/config/db.js` | PostgreSQL pool + automatic `backend/data/db.json` fallback mode |
| `backend/config/mailer.js` | Nodemailer SMTP transporter for OTP emails |
| `backend/data/db.json` | Local JSON persistence store (users, scans, resumes, payments) |
| `backend/middleware/auth.js` | `authenticate` (strict JWT) & `optionalAuthenticate` (guest-friendly) |
| `backend/middleware/rateLimit.js` | Configurable in-memory IP rate limiter (`createRateLimiter`) |
| `backend/controllers/authController.js` | Signup OTP request/verify, login, profile read/update, password change |
| `backend/controllers/scanController.js` | Single & batch job scan, ML+heuristics scoring, verbatim phrase validation, AI explanation audit, URL extraction, history, CSV export |
| `backend/controllers/verifyController.js` | Company verification & domain WHOIS/DNS risk analysis |
| `backend/controllers/statsController.js` | User feedback submission, dashboard stats, ML model metadata |
| `backend/controllers/resumeController.js` | JD matching, PDF/DOCX parsing, HTML PDF export, `tailorResume`, `addKeywordWithAi`, `suggestLines`, `enhanceBulletsServer`, saved resume CRUD |
| `backend/controllers/chatController.js` | Detection Assistant chatbot endpoint |
| `backend/controllers/paymentController.js` | Razorpay order creation, HMAC signature verification, webhook idempotency, failure tracking, premium status |
| `backend/routes/authRoutes.js` | `/api/auth/*` routes |
| `backend/routes/scanRoutes.js` | `/api/scan*`, `/api/scans*`, `/api/extract-url` routes (with `scanRateLimiter`: 30 req/min) |
| `backend/routes/verifyRoutes.js` | `/api/verify-company`, `/api/analyze-domain` routes |
| `backend/routes/statsRoutes.js` | `/api/feedback`, `/api/stats`, `/api/model-info` routes |
| `backend/routes/resumeRoutes.js` | `/api/resume/*` routes (with `aiRateLimiter`: 15 req/min on AI endpoints) |
| `backend/routes/chatRoutes.js` | `/api/chat` route |
| `backend/routes/paymentRoutes.js` | `/api/payments/*` routes |
| `backend/utils/aiClient.js` | Multi-provider LLM client (Gemini `gemini-3.8-flash`, Groq `llama-3.1-8b-instant`/auto-discovered, OpenAI `gpt-4o-mini`) with failover & timeouts |
| `backend/utils/resumeScoring.js` | Unified 4-pillar ATS scoring engine & `SKILL_BANK` (mirrored identically with frontend) |
| `backend/utils/riskHeuristics.js` | Job scam heuristic rules & risk adjustments |
| `backend/utils/intel.js` | Domain/company intelligence helpers |
| `backend/utils/crypto.js` | Password hashing, OTP & token utilities |
| `backend/tests/phase1.test.js` | Resume parser & parity ATS scoring tests (Alex Mercer & Rohan Sharma fixtures, empty SKILL_BANK JD, placeholder checks) |
| `backend/tests/phase4.test.js` | Razorpay signature/webhook idempotency + Feature 4 `validateHighlightedPhrases` & `mapVerdictLabel` tests |
| `backend/test_mail.js` | SMTP mail smoke-test script |

### Frontend (`frontend/`)
| File | Description |
|---|---|
| `frontend/index.html` | HTML entry point |
| `frontend/vite.config.ts` | Vite config |
| `frontend/tsconfig.json` | TypeScript config |
| `frontend/nginx.conf` / `frontend/Dockerfile` | Production static serving & Docker build |
| `frontend/src/main.tsx` | React root mount |
| `frontend/src/App.tsx` | Top-level auth state, scan state, routing between Landing, Auth, and Dashboard |
| `frontend/src/types.ts` | Shared TypeScript interfaces (`ScanRecord`, `ResumeBuilderData`, `UserProfile`, etc.) |
| `frontend/src/style.css` | Global dark/light monochrome design system, ATS & builder grids, print styles |
| **Components (`frontend/src/components/`)** | |
| `LandingPage.tsx` | Marketing/landing view with Vanta hero & animated text |
| `AuthPage.tsx` & `auth/LoginPage.tsx`, `SignupPage.tsx`, `OtpPage.tsx` | Authentication & OTP verification flows |
| `Dashboard.tsx` | Main authenticated workspace (navigation, Fake Job Scanner, AI Explanation card, History, Resume Suite, Profile, Pricing) |
| `DashboardHome.tsx` | Overview metrics and quick actions |
| `ScanForm.tsx` | Job description, URL, company, and recruiter email input form |
| `ResultPanel.tsx` | Risk score (`0–100`), verdict (`Likely Genuine` / `Suspicious` / `Likely Fake`), confidence, and explicit risk-estimate disclaimer |
| `ScannerSidePanel.tsx` | Supplemental scanner checks & guidance |
| `IntelPanel.tsx` | Company & domain verification intelligence panel |
| `BatchScanner.tsx` | Multi-posting batch scan tool |
| `HistoryPanel.tsx` | Past scans list with filter, delete, and CSV export |
| `AiChatbot.tsx` | Floating Detection Assistant chat widget |
| `ResumeSuite.tsx` | 3-tab Resume & ATS suite: **ATS Matcher & Score**, **Resume Viewer**, and **Interactive Resume Builder** (with AI Tailor, Suggest Lines, ATS Suggestions, 9 templates, PDF export) |
| `EnhancvResumeViewer.tsx` | Formatted resume viewer with inline highlights (matched keywords, metrics, weak verbs), missing keyword **`+ Add with AI`**, and score recalculation |
| `ResumeTemplateSheet.tsx` | Renders the 9 resume templates (A4 / Letter, accent colors, ATS-safe & design layouts, including Achievements) |
| `TemplateGallery.tsx` | Template selector carousel/gallery |
| `MultiAtsSimulator.tsx` | Multi-ATS parser readability simulator |
| `ResumeUpgradeModal.tsx` | Razorpay ₹99 one-time Pro unlock modal |
| `PricingPage.tsx` | Plan comparison & upgrade page |
| `ProfilePage.tsx` | User profile, billing status, and password settings |
| `StatCard.tsx`, `BrandLogo.tsx`, `Icons.tsx`, `ThemeToggle.tsx`, `AnimatedTextRotator.tsx`, `VantaHeroBackground.tsx` | Shared UI branding, icons, and visual widgets |
| `ui/Badge.tsx`, `Button.tsx`, `Card.tsx`, `Field.tsx`, `Gauge.tsx`, `MotionPrimitives.tsx`, `PageContainer.tsx`, `PageHeader.tsx` | Reusable UI design primitives |
| **Frontend Libraries (`frontend/src/lib/`)** | |
| `api.ts` | Typed API client for all backend endpoints |
| `resumeScoring.ts` | Frontend mirror of `backend/utils/resumeScoring.js` (Unified 4-pillar ATS score, placeholder exclusion) |
| `resumeParser.ts` | Parses raw resume text into structured `ResumeBuilderData` |
| `resumeEnhancer.ts` | Client-side bullet & action-verb enhancement helpers |
| `documentParser.ts` | PDF (`pdfjs-dist`) and DOCX (`mammoth`) text extraction |
| `theme.ts` | Dark/light theme persistence |
| `useCyclingPlaceholder.ts` | Animated placeholder text hook |

### ML Service (`ml-service/`)
| File | Description |
|---|---|
| `ml-service/app/main.py` | FastAPI v2.0.0 service implementing the 7-layer fraud detection pipeline |
| `ml-service/train.py` | Training script using `fake_job_postings.csv` (EMSCAD) with TF-IDF + Logistic Regression |
| `ml-service/models/model.joblib` & `tfidf.joblib` | Pre-trained classifier and TF-IDF vectorizer |
| `ml-service/data/raw/fake_job_postings.csv` | EMSCAD training dataset |
| `ml-service/notebooks/fake_job_detection_eda_and_modeling.ipynb` | Exploratory data analysis & modeling notebook |
| `ml-service/Dockerfile` & `requirements.txt` | Container and Python dependencies |

### Chrome Extension (`extension/`)
| File | Description |
|---|---|
| `extension/manifest.json` | MV3 extension manifest |
| `extension/popup.html` | Extension scanner popup markup |
| `extension/popup.css` | Monochrome dark UI styling matching the web app |
| `extension/popup.js` | Selection grabber, scan API caller, auth sync with web app |
| `extension/content.js` | Job-board DOM integration (LinkedIn, Indeed, Glassdoor, Naukri) |
| `extension/background.js` | MV3 service worker & context menu handler |
| `extension/icon16.png`, `icon48.png`, `icon128.png` | Extension icons |

---

## 4. Core Features & Logic

### A. Fake Job & Scam Detection (ML + Heuristics + AI Explanation)
- **7-Layer ML + Heuristic Scoring (`ml-service/app/main.py` + `riskHeuristics.js`):**
  - `risk_score` (`0–100`), `verdict` (`SAFE` → *Likely Genuine*, `CAUTION` → *Suspicious*, `RISKY` → *Likely Fake*), and `confidence` are derived strictly from the ML model and rule heuristics.
  - Thresholds: `0–35` (`Likely Genuine`), `36–64` (`Suspicious`), `65–100` (`Likely Fake`).
- **AI Explanation Layer (`scanController.js`):**
  - LLM provides explanation only (never overrides the ML/heuristic score).
  - Returns structured JSON: `summary`, `highlighted_phrases` (validated verbatim against the job text via `validateHighlightedPhrases`), `genuine_signals`, `verification_checks`, `next_steps`, `recruiter_questions`, `recruiter_reply` (editable & copyable in UI), and an explicit risk-estimate disclaimer (`Company Not Verified` unless a real domain check ran).
  - Non-blocking fallback: if the AI provider fails, the ML + heuristic result still displays normally.

### B. Unified ATS Scoring Engine (`backend/utils/resumeScoring.js` & `frontend/src/lib/resumeScoring.ts`)
- Identical scoring logic on frontend and backend (verified by `backend/tests/phase1.test.js`):
  - **Keywords (40%)** — `SKILL_BANK` matching against the job description (handles zero-match JDs cleanly without divide-by-zero).
  - **Impact & Metrics (25%)** — Quantified numbers/percentages/scale (explicitly ignores unedited placeholders like `[X%]`).
  - **Action Verbs (20%)** — Strong decisive verbs vs. weak/passive phrases.
  - **Format & Completeness (15%)** — Contact header, section structure, and target word count.

### C. Interactive Resume Builder & AI Assistant (`ResumeSuite.tsx` & `resumeController.js`)
- **AI Tailor (`POST /api/resume/tailor`):** Grammar/tense/punctuation fixes, stronger action-verb rewrites, and section suggestions shown as **Before vs. After** diffs with reasons, stable target matching, hallucination validation (flags/rejects invented numbers, skills, companies, or certificates), **Accept / Reject / Edit / Regenerate**, **Accept All**, and **Undo** stack.
- **ATS Score to Resume Builder (`POST /api/resume/add-keyword`):** Missing keywords offer **`+ Add with AI`** (asks user to confirm they have the skill, generates 2–3 editable line options with target section). **`Improve in Resume Builder →`** transfers the parsed resume and suggestions side panel and shows old vs. new ATS score using the same scoring function.
- **Suggest Lines (`POST /api/resume/suggest-lines`):** Available on Summary, Experience, Projects, Skills, and Achievements; generates 3–5 editable options or 1–2 clarifying questions if context is minimal.
- **Placeholder Guard:** Warns the user and blocks PDF export if any `[X%]`-style placeholder remains unedited.
- **9 Templates & Export:** Supports Free and Pro templates, A4/Letter paper, accent colors, account persistence (`GET/PUT /api/resume/saved`), and clean PDF print/export.

---

## 5. Backend API Endpoints

| Group | Method & Path | Auth | Description |
|---|---|---|---|
| **Health** | `GET /health` | Public | Gateway status, version, DB mode |
| **Auth** | `POST /api/auth/signup/request-otp` | Public | Send signup OTP via email |
| | `POST /api/auth/signup/verify-otp` | Public | Verify OTP and create user |
| | `POST /api/auth/login` | Public | Email/password login -> JWT |
| | `GET /api/auth/me` | JWT | Current user profile & premium status |
| | `PUT /api/auth/profile` | JWT | Update profile details |
| | `PUT /api/auth/password` | JWT | Change password |
| **Scans** | `POST /api/scan` | Optional JWT | Analyze single job posting (30 req/min limit) |
| | `POST /api/scan-batch` | JWT | Batch scan multiple postings |
| | `GET /api/scans` / `/api/scan/history` | JWT | Fetch scan history |
| | `GET /api/scan/export` / `/api/scans/export` | Public/Token | Export scans as CSV |
| | `DELETE /api/scans/:id` / `/api/scan/:id` | JWT | Delete a scan record |
| | `POST /api/extract-url` | JWT | Extract job text from URL |
| **Verify & Stats** | `POST /api/verify-company` | JWT | Company verification checks |
| | `POST /api/analyze-domain` | JWT | Domain WHOIS & DNS age/risk check |
| | `POST /api/feedback` | JWT | Submit scan feedback |
| | `GET /api/stats` | Public | Aggregate detection stats |
| | `GET /api/model-info` | Public | ML model version & metadata |
| **Chat** | `POST /api/chat` | JWT | Detection Assistant Q&A |
| **Resume & ATS** | `POST /api/resume/match-jd` | JWT | Run ATS match + AI Resume Coach |
| | `POST /api/resume/parse-document` | Public | Extract text from PDF/DOCX/TXT |
| | `POST /api/resume/export` | JWT | Generate HTML/PDF resume export |
| | `POST /api/resume/enhance-bullets` | JWT | Quick-enhance bullets (15 req/min) |
| | `POST /api/resume/tailor` | JWT | AI Tailor diff suggestions (15 req/min) |
| | `POST /api/resume/add-keyword` | JWT | Generate lines for a missing keyword (15 req/min) |
| | `POST /api/resume/suggest-lines` | JWT | Section line suggestions (15 req/min) |
| | `GET` / `PUT /api/resume/saved` | JWT | Load or save builder resume state |
| **Payments** | `POST /api/payments/create-order` | JWT | Create Razorpay ₹99 order |
| | `POST /api/payments/verify` | JWT | Verify Razorpay payment signature |
| | `POST /api/payments/failed` | JWT | Record cancelled/failed payment |
| | `GET /api/payments/status` | JWT | Check Pro premium status |
| | `POST /api/payments/webhook` | Raw HMAC | Razorpay webhook (idempotent) |

---

## 6. Running & Testing

### Start Services Locally
```powershell
# 1. Start ML Service (port 8000)
cd ml-service
uvicorn app.main:app --reload --port 8000

# 2. Start Backend API Gateway (port 3001)
npm run start:backend

# 3. Start Frontend Dev Server (port 5173)
npm run start:frontend
```
*(Or run `.\start-dev.ps1` / `docker-compose up`.)*

### Run Tests & Build Checks
```powershell
# Backend unit tests (parser, parity ATS scoring, Razorpay & Feature 4 checks)
node backend/tests/phase1.test.js
node backend/tests/phase4.test.js

# Frontend TypeScript check + production build
npm --prefix frontend run build

# Python ML & pipeline tests
python test_ml_value.py
python test_pipeline.py
```
