# JobVerify / HireShield AI — Full Project Technical Report

**Version:** 2.0.0  
**Workspace:** `Fake Job Detection`  
**Purpose:** Complete architectural, feature, file-by-file, and troubleshooting reference so any developer or reviewer can understand the entire platform end-to-end.

---

## 1. What This Project Is & What We Are Building

**JobVerify (branded in the UI & Extension as HireShield AI)** is a full-stack AI recruitment-integrity and career-protection platform. It started as an ML-powered fake job detector and has grown into a 4-tier platform combining:

1. **Multi-Layer Fake Job & Scam Detection** — Combines an EMSCAD-trained NLP model (TF-IDF + Logistic Regression), a 9-category heuristic rule engine, input validation gates, salary anomaly checks, and live domain verification.
2. **Company & Recruiter Domain Intelligence** — DNS, SSL/TLS reachability, RDAP/WHOIS domain age, MX/SPF/DMARC email authentication, free-webmail detection, and Levenshtein brand-lookalike spoofing detection.
3. **ATS Resume Suite & Builder** — Resume parsing (`.pdf`, `.docx`, `.txt`, `.md`), 4-pillar unified ATS scoring against a target Job Description, multi-ATS readability simulator, 9 resume templates (2 free + 7 premium), bullet enhancer, and print-ready A4/Letter HTML-to-PDF export.
4. **Monetization & Security** — One-time **₹99** Premium unlock via Razorpay (with HMAC-SHA256 signature & webhook verification and a local `sandbox_demo` mode), Scrypt + JWT authentication with 6-digit email OTP verification.
5. **Browser Extension (Chrome/Edge Manifest V3)** — Floating in-page scanner for LinkedIn, Indeed, Glassdoor, and Naukri that syncs JWT sessions with the web app.

---

## 2. System Architecture

```mermaid
flowchart TD
    User["End User / Job Seeker / Recruiter"]
    Ext["Chrome Extension (MV3)\nextension/"]
    FE["React 18 + TypeScript + Vite\nfrontend/ (Port 5173)"]
    BE["Express 5 API Gateway\nbackend/ (Port 3001)"]
    ML["FastAPI ML Microservice v2.0\nml-service/ (Port 8000)"]
    PG[("PostgreSQL 15\n(Port 5432)")]
    JSON[("Fallback File DB\nbackend/data/db.json")]

    User --> FE
    User --> Ext
    Ext -->|"REST + Bearer JWT"| BE
    FE -->|"REST + Bearer JWT"| BE
    BE -->|"POST /predict, /extract-url, /model-info"| ML
    BE -->|"Primary SQL"| PG
    BE -.->|"Auto-fallback when PG offline"| JSON
```

### Tech Stack Summary
- **Frontend:** React 18.3, TypeScript 5.5, Vite 5.4, `motion` (animations), `pdfjs-dist` + `mammoth` (client-side document parsing), `three` + `vanta` (3D hero background), `mesurer` (layout measurement).
- **Backend Gateway:** Node.js, Express 5.2, `pg` (PostgreSQL), `jsonwebtoken`, `nodemailer`, `axios`, `pdf-parse`, `mammoth`, `whois-json`, Node built-in `crypto` (Scrypt + HMAC-SHA256).
- **ML Microservice:** Python, FastAPI, Uvicorn, Pydantic, scikit-learn, pandas, numpy, joblib, imbalanced-learn.
- **Database:** PostgreSQL 15 (production/Docker) with automatic seamless fallback to `backend/data/db.json` (local dev).
- **Extension:** Chrome/Edge Manifest V3 (`activeTab`, `contextMenus`, `storage`, `scripting`, `tabs`).

---

## 3. Complete File-by-File Inventory

### Root Directory
| File | Purpose |
| :--- | :--- |
| [package.json](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/package.json) | Root npm scripts (`start:backend`, `start:frontend`, `build:frontend`, `test`, `test:ml`, `test:pipeline`). |
| [docker-compose.yml](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/docker-compose.yml) | Orchestrates 4 containers: `db` (Postgres 15), `ml-service` (8000), `backend` (3001), `frontend` (5173). |
| [start-dev.ps1](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/start-dev.ps1) | PowerShell 1-click launcher opening ML, Backend, and Frontend in separate windows. |
| [start-dev.bat](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/start-dev.bat) | Windows Batch 1-click launcher for all 3 services. |
| [README.md](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/README.md) | High-level project overview and quickstart guide. |
| [test_pipeline.py](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/test_pipeline.py) | End-to-end verification: ML `predict()`, Node DB/crypto sanity, `frontend/dist/index.html`, extension assets. |
| [test_ml_value.py](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/test_ml_value.py) | Compares rule-engine-only vs. ML + rule composite on legit jobs and subtle writing-style scams. |
| [test_domain.py](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/test_domain.py) | Tests `ml-service` Layer 5 domain checks (e.g., `apply@gmail.com` inside a job posting). |
| [final_test.py](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/final_test.py) | Regression suite testing 4 edge cases: Joke/Banter, Garg Trading 25 LPA bait, Fee Scam, Legit SDE. |

### Backend (`backend/`)
| File | Purpose |
| :--- | :--- |
| [index.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/index.js) | Express 5 entry point, CORS, raw-body Razorpay webhook mount, JSON parser (`10mb` limit), route mounting, `/health`. |
| [package.json](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/package.json) | Backend dependencies (`express`, `pg`, `jsonwebtoken`, `nodemailer`, `pdf-parse`, `mammoth`, `whois-json`, `axios`). |
| [.env.example](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/.env.example) | Template for DB, JWT, ML URL, SMTP, and Razorpay environment variables. |
| [Dockerfile](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/Dockerfile) | Container definition for the Node API gateway. |
| [config/db.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/config/db.js) | Hybrid DB layer: connects to PostgreSQL (`users`, `scans`, `feedback`, `payments` tables) and falls back to `data/db.json` if PG is unavailable. |
| [config/mailer.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/config/mailer.js) | Nodemailer Gmail SMTP transporter for 6-digit OTP emails; logs OTP and returns `devOtp` in dev if SMTP is unconfigured. |
| [middleware/auth.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/middleware/auth.js) | `authenticate` (strict Bearer JWT) and `optionalAuthenticate` (allows guest scans). |
| [utils/crypto.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/utils/crypto.js) | Scrypt password hashing (`salt:hash`), JWT signing (`7d`), 6-digit OTP generation, SHA-256 OTP hashing. |
| [utils/riskHeuristics.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/utils/riskHeuristics.js) | Fallback scam pattern engine, negated "no fee" handling, fresher salary anomaly check, `isUnreadableDocumentText`, `isInformalOrNonJobText`, `applyRiskOverlay`. |
| [utils/intel.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/utils/intel.js) | HTTPS/HTTP reachability, RDAP (`rdap.org`) + `whois-json` domain age lookup, suspicious TLDs/keywords, Levenshtein brand lookalike detector. |
| [utils/resumeScoring.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/utils/resumeScoring.js) | Unified ATS scoring formula: Keywords (40%) + Impact (25%) + Action Verbs (20%) + Format (15%). |
| [controllers/authController.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/controllers/authController.js) | Signup OTP request/verify (in-memory `Map` with 10-min TTL), login, `getMe`, `updateProfile`, `changePassword`. |
| [controllers/scanController.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/controllers/scanController.js) | `scanPosting` (calls ML `/predict` with heuristic fallback + unreadable doc gate), `scanBatch` (up to 100 items), `getScans`, `deleteScan`, `extractUrl`. |
| [controllers/verifyController.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/controllers/verifyController.js) | `verifyCompany` (DNS + SSL + age + lookalike risk score) & `analyzeDomain` (DNS + MX + SPF + DMARC + free-provider check). |
| [controllers/resumeController.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/controllers/resumeController.js) | `matchResumeWithJd` (redacts full audit/missing skills/highlights for free users), `parseDocument` (`pdf-parse` + `mammoth`), `exportResumePdfHtml`, `enhanceBulletsServer`. |
| [controllers/paymentController.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/controllers/paymentController.js) | Razorpay order creation (`₹99` / `9900` paise), HMAC-SHA256 checkout & webhook verification, `sandbox_demo` mode, `getPremiumStatus`. |
| [controllers/chatController.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/controllers/chatController.js) | HireShield Sentinel rule-based/context-aware cybersecurity & career advisor chatbot. |
| [controllers/statsController.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/controllers/statsController.js) | `submitFeedback`, `getStats`, and `getModelInfo` (proxies ML `/model-info` with standalone fallback). |
| [routes/*.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/routes/scanRoutes.js) | Express routers: `authRoutes.js`, `scanRoutes.js`, `verifyRoutes.js`, `statsRoutes.js`, `resumeRoutes.js`, `chatRoutes.js`, `paymentRoutes.js`. |
| [tests/phase1.test.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/tests/phase1.test.js) | Unit tests for `resumeScoring.js` and `frontend/src/lib/resumeParser.ts` (via `esbuild`). |
| [tests/phase4.test.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/tests/phase4.test.js) | Unit tests for ₹99 price enforcement, HMAC signatures, webhook idempotency, and server-side premium gating. |
| [test_mail.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/test_mail.js) | Standalone script to test SMTP OTP email delivery. |

### ML Microservice (`ml-service/`)
| File | Purpose |
| :--- | :--- |
| [app/main.py](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/ml-service/app/main.py) | FastAPI v2.0 7-layer fraud detection engine (`/predict`, `/model-info`, `/extract-url`). |
| [train.py](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/ml-service/train.py) | Trains TF-IDF (`ngram_range=(1,2)`, 10K features) + balanced Logistic Regression on EMSCAD; saves `model.joblib` & `tfidf.joblib`. |
| [requirements.txt](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/ml-service/requirements.txt) | Python packages (`fastapi`, `uvicorn`, `pydantic`, `joblib`, `scikit-learn`, `pandas`, `numpy`, `imbalanced-learn`). |
| [data/raw/fake_job_postings.csv](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/ml-service/data/raw/fake_job_postings.csv) | EMSCAD dataset (17,880 rows). |
| [models/model.joblib](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/ml-service/models/model.joblib) & [tfidf.joblib](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/ml-service/models/tfidf.joblib) | Pre-trained serialized classifier and vectorizer artifacts. |
| [notebooks/fake_job_detection_eda_and_modeling.ipynb](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/ml-service/notebooks/fake_job_detection_eda_and_modeling.ipynb) | Exploratory Data Analysis & model experimentation notebook. |
| [Dockerfile](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/ml-service/Dockerfile) | Container definition for FastAPI ML service. |

### Frontend (`frontend/`)
| File | Purpose |
| :--- | :--- |
| [src/App.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/App.tsx) | Root state container: auth, token persistence, scan form, history, stats, `Mesurer` toggle. |
| [src/types.ts](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/types.ts) | Shared TypeScript contracts for Auth, Scans, Intel, Batch, ATS Resume, Builder, and Chat. |
| [src/lib/api.ts](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/lib/api.ts) | Typed REST client for all backend endpoints + response normalizers. |
| [src/lib/documentParser.ts](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/lib/documentParser.ts) | Client-side `.pdf` (`pdfjs-dist`), `.docx` (`mammoth`), `.txt`/`.md` extractor with server fallback (`/api/resume/parse-document`). |
| [src/lib/resumeParser.ts](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/lib/resumeParser.ts) | Converts raw resume text into structured sections (contact, summary, skills, experience, education). |
| [src/lib/resumeScoring.ts](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/lib/resumeScoring.ts) | Client-side live ATS scoring & `builderDataToText()` serializer. |
| [src/lib/resumeEnhancer.ts](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/lib/resumeEnhancer.ts) | Template metadata (`RESUME_TEMPLATES`, `ACCENT_COLORS`) and weak-verb replacement rules. |
| [src/lib/theme.ts](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/lib/theme.ts) & [useCyclingPlaceholder.ts](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/lib/useCyclingPlaceholder.ts) | Dark/light theme helpers and animated placeholder hook. |
| [src/components/LandingPage.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/LandingPage.tsx) & [VantaHeroBackground.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/VantaHeroBackground.tsx) | Public landing page with interactive sample scam presets and Three.js/Vanta background. |
| [src/components/auth/](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/auth/LoginPage.tsx) | `AuthPage.tsx`, `LoginPage.tsx`, `SignupPage.tsx`, `OtpPage.tsx`. |
| [src/components/Dashboard.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/Dashboard.tsx) & [DashboardHome.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/DashboardHome.tsx) | Main authenticated shell with tab navigation (`dashboard`, `scanner`, `resume`, `history`, `batch`, `intel`, `pricing`, `profile`) and overview metrics. |
| [src/components/ScanForm.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/ScanForm.tsx), [ResultPanel.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/ResultPanel.tsx), [ScannerSidePanel.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/ScannerSidePanel.tsx) | Job posting input (text, URL, file upload, metadata toggles) + verdict gauge, red/green flags, SHAP signals, feedback buttons. |
| [src/components/ResumeSuite.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/ResumeSuite.tsx), [EnhancvResumeViewer.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/EnhancvResumeViewer.tsx), [ResumeTemplateSheet.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/ResumeTemplateSheet.tsx), [TemplateGallery.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/TemplateGallery.tsx), [MultiAtsSimulator.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/MultiAtsSimulator.tsx), [ResumeUpgradeModal.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/ResumeUpgradeModal.tsx) | Complete ATS Resume Intelligence, interactive line-by-line viewer, template switcher, ATS readability checks, and ₹99 upgrade modal. |
| [src/components/BatchScanner.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/BatchScanner.tsx) | Bulk job-posting scanner (multi-line or CSV upload) with summary counts and inspectable results. |
| [src/components/IntelPanel.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/IntelPanel.tsx) | Company website & recruiter email/domain forensic lookup UI with recent lookup history. |
| [src/components/HistoryPanel.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/HistoryPanel.tsx) | Paginated scan audit trail, search/filter, delete, and CSV export. |
| [src/components/AiChatbot.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/AiChatbot.tsx) | Floating HireShield Sentinel assistant aware of the currently selected scan. |
| [src/components/PricingPage.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/PricingPage.tsx) & [ProfilePage.tsx](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/components/ProfilePage.tsx) | Free vs. ₹99 One-Time Pro comparison, user profile editing, password change, payment receipt display. |
| `src/components/ui/` | Reusable UI primitives: `Badge.tsx`, `Button.tsx`, `Card.tsx`, `Field.tsx`, `Gauge.tsx`, `MotionPrimitives.tsx`, `PageContainer.tsx`, `PageHeader.tsx`. |

### Chrome Extension (`extension/`)
| File | Purpose |
| :--- | :--- |
| [manifest.json](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/extension/manifest.json) | Manifest V3 config targeting LinkedIn, Indeed, Glassdoor, Naukri, and `localhost:3001` / `5173`. |
| [content.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/extension/content.js) | Injects floating `🛡️ Scan with HireShield` button on job boards and handles SPA navigation. |
| [background.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/extension/background.js) | Registers right-click context menu (`Verify selected job text with JobVerify AI`). |
| [popup.html](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/extension/popup.html), [popup.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/extension/popup.js), [popup.css](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/extension/popup.css) | Extension popup UI, auto-syncs `localStorage.token` from open web app tab, calls `POST /api/scan`. |

---

## 4. Key Features & How They Work

### A. 7-Layer AI Job Scam Detection (`ml-service/app/main.py`)
1. **Layer 1 — Input Validation Gate:** Rejects informal banter, greetings, or gibberish lacking occupational vocabulary/structure (returns `caution` instead of false `safe`/`risky`).
2. **Layer 2 — Rule-Based Scam Signal Engine:** 50+ regex/heuristic checks across 9 categories (*Payment Fraud, Fee Fraud, Communication Fraud, Salary Anomaly, Industry Mismatch, Pressure Tactics, Task Scam, Phishing, Metadata*).
3. **Layer 3 — ML Model Inference:** TF-IDF (`ngram_range=(1,2)`, 10,000 max features) + Balanced Logistic Regression trained on EMSCAD (17,880 rows; **96.04% Accuracy**, **89.63% Fake Recall**, **98.55% ROC-AUC**).
4. **Layer 4 — Composite Scoring:** Blends rule engine and ML model scores into a `0–100` risk score (`0–35`: `safe`, `36–64`: `caution`, `65–100`: `risky`).
5. **Layer 5 — Live Domain / Company Verification:** Inspects domains/emails found inside the posting text.
6. **Layer 6 — Green Flags:** Identifies legitimate signals (verified domain, structured interview rounds, standard post-offer background check).
7. **Layer 7 — Calibrated Verdict & Explanations:** Outputs `verdict`, `confidence`, `risk_score`, `red_flags`, `green_flags`, `shap_explanation`, `top_signals`, and `layer_scores`.

### B. ATS Resume Suite & Scoring (`resumeScoring.js`, `resumeController.js`)
- **Formula:** `Keywords (40%) + Quantified Impact (25%) + Action Verbs & Style (20%) + Format & Completeness (15%)`.
- **Free Tier:** Overall score, 4 sub-scores, top 2 audit issues, top 2 recommendations, 2 free templates (`clean_ats`, `modern`), PDF export.
- **Pro Tier (₹99 One-Time):** Full audit issues, missing JD skills, inline highlight tokens (`matched`, `metric`, `weak_verb`, `power_verb`, `cliche`), section-by-section guidance, bullet enhancer, and 7 premium templates (`navy_sidebar`, `bold_header`, `timeline`, `modern_cards`, `executive_serif`, `tech_compact`, `creative_split`).

---

## 5. Errors Encountered & Fixes Implemented

These are the real-world errors/edge cases addressed directly in the codebase:

1. **PostgreSQL Not Running Locally**
   - *Symptom:* App crashed on startup when `localhost:5432` was unreachable.
   - *Fix:* [db.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/config/db.js) catches connection failures in `initDb()` and seamlessly switches all CRUD operations to persistent JSON storage at `backend/data/db.json`.
2. **ML Microservice Offline / Restarting**
   - *Symptom:* `POST /api/scan` or `GET /api/model-info` failed with `ECONNREFUSED` when FastAPI wasn't running.
   - *Fix:* [scanController.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/controllers/scanController.js) catches fetch errors and evaluates postings using [riskHeuristics.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/utils/riskHeuristics.js); [statsController.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/controllers/statsController.js) returns standalone model metadata.
3. **Scanned / Binary / Corrupted PDF Uploads**
   - *Symptom:* Uploading image-only or malformed PDFs sent raw PDF stream syntax (`obj`, `FlateDecode`, `\uFFFD`) into the ML model, producing erratic verdicts.
   - *Fix:* Client-side [documentParser.ts](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/src/lib/documentParser.ts) falls back to server-side `pdf-parse` / `mammoth` (`/api/resume/parse-document`), and `isUnreadableDocumentText()` in `riskHeuristics.js` intercepts binary/low-letter-ratio text in `scanController.js` and returns a `caution` manual-review notice.
4. **Informal Jokes / Non-Job Text Producing False Verdicts**
   - *Symptom:* Short banter or non-job sentences (e.g., *"1 peg 2 samomsa..."* in `final_test.py`) were classified as `safe` or `risky` by the ML model.
   - *Fix:* Added Layer 1 `validate_job_input()` in `ml-service/app/main.py` and `isInformalOrNonJobText()` in `riskHeuristics.js` to gate out non-job text.
5. **Negated "No Fee" Disclaimers & Salary/Industry Bait**
   - *Symptom:* Scams saying *"No registration fee is required"* bypassed naive fee regexes, and trading companies offering `25 LPA` to `0–2 yr` freshers looked clean to TF-IDF.
   - *Fix:* `riskHeuristics.js` and `main.py` check for negated fee phrases combined with fresher high-LPA anomalies and non-tech trading/impex industry mismatches.
6. **ATS Zero-Keyword Score Collapse & Indian Currency Metrics**
   - *Symptom:* A strong resume in a different domain scored `0` overall when keyword overlap was `0%`, and `₹8.5 Lakhs` wasn't recognized as a quantified metric.
   - *Fix:* `resumeScoring.js` weights Keywords at 40% (so Impact, Action Verbs, and Format still contribute) and expands `metricRegex` for `₹`, `Lakhs`, `Lacs`, `Crores`, and time/scale units (verified in `phase1.test.js`).
7. **SMTP Credentials Missing in Local Development**
   - *Symptom:* Signup blocked because Gmail App Password wasn't set in `.env`.
   - *Fix:* `mailer.js` logs the OTP to the server console and returns `devOtp` in non-production environments so the UI can display it during local testing.
8. **Razorpay Webhook Raw Body & Missing Keys**
   - *Symptom:* `bodyParser.json()` broke Razorpay HMAC-SHA256 webhook verification; missing test keys blocked local testing.
   - *Fix:* `backend/index.js` mounts `express.raw({ type: 'application/json' })` on `/api/payments/webhook` *before* `bodyParser.json()`; `paymentController.js` supports `sandbox_demo` mode when keys are unset and handles duplicate verification idempotently.
9. **WHOIS Port 43 Firewall Timeouts**
   - *Symptom:* `whois-json` hung or timed out behind restricted networks.
   - *Fix:* `intel.js` queries RDAP over HTTPS (`https://rdap.org/domain/...`, port 443) first and falls back to `whois-json` with a 3.5s `Promise.race` timeout.

---

## 6. REST API Quick Reference

- **Auth (`/api/auth`):** `POST /signup/request-otp`, `POST /signup/verify-otp`, `POST /login`, `GET /me`, `PUT /profile`, `PUT /password`
- **Scans (`/api`):** `POST /scan`, `POST /scan-batch`, `GET /scans` (or `/scan/history`), `DELETE /scans/:id` (or `/scan/:id`), `POST /extract-url`
- **Company & Domain Intel (`/api`):** `POST /verify-company`, `POST /analyze-domain`
- **ATS Resume (`/api/resume`):** `POST /match-jd`, `POST /parse-document`, `POST /export`, `POST /enhance-bullets`
- **Payments (`/api/payments`):** `POST /create-order`, `POST /verify`, `POST /failed`, `GET /status`, `POST /webhook`
- **Chat & Stats (`/api`):** `POST /chat`, `POST /feedback`, `GET /stats`, `GET /model-info`, `GET /health`

---

## 7. How to Run & Verify

### Local Development (Windows)
Run `.\start-dev.ps1` (or double-click `start-dev.bat`) to start:
- **ML Service:** `http://localhost:8000` (`/docs`)
- **Backend API:** `http://localhost:3001` (`/health`)
- **Frontend UI:** `http://localhost:5173`

### Docker Compose
```bash
docker-compose up --build
```

### Automated Verification
- **Backend Unit Tests:**
  - `node backend/tests/phase1.test.js` — Verified passing (Alex Mercer & Rohan Sharma resume parsing + unified ATS scoring).
  - `node backend/tests/phase4.test.js` — Verified passing (Razorpay ₹99 enforcement, HMAC signatures, webhook idempotency, premium gating).
- **ML & Pipeline Scripts:**
  - `python test_pipeline.py`
  - `python test_ml_value.py`
  - `python test_domain.py`
  - `python final_test.py`
  - `python ml-service/train.py` (retrain model artifacts)

---

## 8. Production Readiness Hardening & Deployment Checklist

The following production fixes were applied to prepare the repository for deployment:

1. **Root `.gitignore` Populated:** Ignores `node_modules/`, `.env`, `backend/data/db.json`, `frontend/dist/`, `__pycache__/`, and `.venv/` so secrets and build artifacts are never committed.
2. **PostgreSQL `DATABASE_URL` + SSL Support ([backend/config/db.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/config/db.js)):** Added `DATABASE_URL` connection string parsing with automatic SSL (`rejectUnauthorized: false`) for remote cloud databases (Render, Railway, Neon, Supabase) or `DB_SSL=true`.
3. **Backend Security & Graceful Shutdown ([backend/index.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/index.js), [backend/utils/crypto.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/backend/utils/crypto.js)):**
   - Disabled `x-powered-by`, enabled `trust proxy`, and added `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy` headers.
   - Restricted CORS in `NODE_ENV=production` using `CORS_ORIGIN` / `FRONTEND_URL` (while allowing `chrome-extension://` origins).
   - Hid internal error messages in production 500 responses, added `dbMode` to `GET /health`, added `SIGTERM`/`SIGINT` graceful shutdown, and added a startup warning if `JWT_SECRET` uses the default value in production.
4. **Docker & Nginx SPA Fixes ([frontend/Dockerfile](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/Dockerfile), [frontend/nginx.conf](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/frontend/nginx.conf), [docker-compose.yml](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/docker-compose.yml)):**
   - Fixed missing `COPY . .`, build-time `ARG VITE_API_URL`, and invalid `COPY ... 2>/dev/null || true` syntax in `frontend/Dockerfile`.
   - Added `frontend/nginx.conf` listening on port `5173` with gzip, asset caching, and SPA `try_files` fallback.
   - Fixed invalid `./backend:/app:node_modules` volume mount in `docker-compose.yml` and added `.dockerignore` files in `backend/`, `frontend/`, and `ml-service/`.

### Before Deploying Live, Supply These Production Secrets:
- `JWT_SECRET`: Strong random string (e.g. `openssl rand -base64 32`).
- `DATABASE_URL`: Managed PostgreSQL connection string (or use `docker-compose.yml` `db` service with a strong `POSTGRES_PASSWORD`).
- `CORS_ORIGIN` & `FRONTEND_URL`: Your deployed frontend URL (e.g., `https://app.yourdomain.com`).
- `VITE_API_URL`: Your deployed backend URL passed at frontend build time.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`: Real SMTP credentials for live OTP emails.
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`: Live Razorpay keys for real ₹99 checkout and webhooks.
- Chrome Extension ([extension/manifest.json](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/extension/manifest.json), [extension/popup.js](file:///c:/Users/LOQ/OneDrive/Desktop/Fake%20Job%20Detection/extension/popup.js)): Update `localhost:3001` / `localhost:5173` to your production domains before publishing to the Chrome Web Store.
