# JobVerify: AI-Powered Fake Job Detection Platform

**JobVerify** is an enterprise-grade, full-stack artificial intelligence platform built to identify, analyze, and flag fraudulent recruitment postings, phishing scams, and suspicious work-from-home advertisements.

By combining **Natural Language Processing (TF-IDF N-grams)**, **machine learning classification**, **structured metadata validation**, and **heuristic rule engines**, JobVerify provides actionable risk verdicts, confidence scores, and feature explainability for job seekers, recruiters, and career portals.

---

## 🌟 Key Features

- **Multi-Modal Input Analysis**: Submit raw job descriptions, document text, or live job posting URLs.
- **Machine Learning Classification**: High sensitivity model trained on the 17,880-row EMSCAD (Employment Scam Aegean Dataset) achieving **96.04% Accuracy**, **89.63% Fraud Recall**, and **98.55% ROC-AUC**.
- **Feature Explainability & SHAP Signals**: Visualizes the exact positive/negative keyword and metadata contributions pushing predictions toward fake or authentic.
- **Heuristic Red Flag Detector**: Flags urgent fee requests, wire transfer demands, cashier check scams, cryptocurrency demands, missing corporate logos, and anonymous messaging channels (Telegram/WhatsApp).
- **Secure Authentication & OTP Verification**: Scrypt password hashing, JWT sessions, and 6-digit email OTP verification flow.
- **Active Learning & Feedback Loop**: End-users can validate model accuracy and provide feedback directly stored in PostgreSQL to continuously retrain and improve the detection pipeline.
- **Audit Trail & CSV Export**: Searchable historical scan repository with one-click CSV export.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    User["👤 End User / Recruiter"]
    Frontend["🌐 React + TypeScript Frontend (Port 5173)"]
    Backend["🚀 Express.js API Gateway (Port 3001)"]
    MLService["🧠 FastAPI ML Microservice (Port 8000)"]
    Database[("🗄️ PostgreSQL Database (Port 5432)")]

    User -->|Submit Job Posting / URL| Frontend
    Frontend -->|REST API with JWT Auth| Backend
    Backend -->|Model Inference Request| MLService
    Backend -->|Store Users, Scans & Feedback| Database
    MLService -->|TF-IDF + Metadata Classifier| MLService
    MLService -->|Verdict, Confidence, Red Flags, Explanations| Backend
    Backend -->|Structured Response| Frontend
    Frontend -->|Visual Risk Meter & Flag Breakdown| User
```

---

## 📊 Machine Learning Model & Dataset

- **Dataset**: University of the Aegean Employment Scam Aegean Dataset (EMSCAD).
- **Total Records**: 17,880 postings (15,114 authentic, 673 fraudulent after deduplication).
- **Text Vectorization**: Multi-gram TF-IDF (`ngram_range=(1, 2)`, `max_features=10,000`, `sublinear_tf=True`, `stop_words='english'`).
- **Structured Features**:
  1. `has_company_logo`: Authenticated employer branding signal.
  2. `has_questions`: Presence of formal screening questions.
  3. `telecommuting`: Remote vs on-site indicator.
  4. `salary_range_present`: Disclosed compensation range.
- **Classifier**: Logistic Regression with balanced class weighting (`class_weight='balanced'`).

### Model Performance Metrics:
| Metric | Score |
| :--- | :--- |
| **Overall Accuracy** | **96.04%** |
| **Fraud Class Recall** | **89.63%** (Catches ~90% of fraudulent listings) |
| **ROC-AUC Score** | **98.55%** |
| **Weighted F1-Score** | **0.97** |

---

## 📁 Repository Structure

```
Fake Job Detection/
├── backend/                  # Node.js / Express REST API Gateway
│   ├── .env.example          # Environment variables template
│   ├── Dockerfile            # Container definition for backend
│   ├── index.js              # Express API server, routes, and DB models
│   └── package.json          # Node dependencies
├── frontend/                 # React 18 + TypeScript + Vite UI
│   ├── src/
│   │   ├── components/       # ScanForm, ResultPanel, HistoryPanel, Dashboard, Auth
│   │   ├── lib/api.ts        # API client and normalizers
│   │   ├── types.ts          # TypeScript type contracts
│   │   ├── App.tsx           # Main application container
│   │   └── style.css         # Modern styling and design system
│   ├── Dockerfile            # Multi-stage production container
│   └── package.json          # Vite + React dependencies
├── ml-service/               # Python FastAPI Machine Learning Service
│   ├── app/
│   │   └── main.py           # FastAPI endpoints (/predict, /model-info, /extract-url)
│   ├── data/raw/             # fake_job_postings.csv dataset
│   ├── models/               # model.joblib and tfidf.joblib model artifacts
│   ├── notebooks/            # Jupyter EDA and modeling exploration
│   ├── Dockerfile            # Container definition for ML service
│   ├── requirements.txt      # Python dependencies (scikit-learn, fastapi, pandas)
│   └── train.py              # End-to-end model training and evaluation script
├── docker-compose.yml        # Multi-container orchestration (DB, ML, Backend, Frontend)
└── README.md                 # Project documentation
```

---

## 🚀 Quickstart: Running the Application

### Option 1: 1-Click Launchers (Fastest for Windows)
Double-click `start-dev.bat` or run in PowerShell:
```powershell
.\start-dev.ps1
```
This automatically boots all 3 services in parallel:
- **Frontend Web UI**: `http://localhost:5173`
- **Backend API Gateway**: `http://localhost:3001/health`
- **FastAPI ML Service**: `http://localhost:8000/docs`

---

### Option 2: Docker Compose
Make sure Docker Desktop is installed and running, then execute:

```bash
docker-compose up --build
```

---

### Option 3: Running Locally Without Docker

#### Step 1: Start ML Microservice (Python)
```bash
cd ml-service
pip install -r requirements.txt

# Start FastAPI server:
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

#### Step 2: Start Backend API (Node.js)
```bash
cd backend
npm install

# Start Express server:
node index.js
```
*(Note: If PostgreSQL is not running locally, the backend gracefully runs with persistent local file storage fallback `data/db.json`).*

#### Step 3: Start Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
Open your browser at `http://localhost:5173`.

---

## 🧩 Chrome Extension (Manifest V3)
JobVerify includes a Chrome extension for scanning job listings directly on LinkedIn, Indeed, Glassdoor, and Naukri.

### Installation:
1. Open Google Chrome and navigate to `chrome://extensions`.
2. Enable **Developer mode** toggle in the top-right corner.
3. Click **Load unpacked** and select the `extension` folder from this repository.
4. Pin the JobVerify shield icon in your browser toolbar.
5. Click **Scan Posting with AI** or select text on any job board to analyze instantly! Syncs seamlessly with your logged-in web app session.

---

## 📡 REST API Reference

### Auth Endpoints
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/signup/request-otp` | Generate OTP for new registration |
| `POST` | `/api/auth/signup/verify-otp` | Verify 6-digit OTP and issue JWT |
| `POST` | `/api/auth/login` | Authenticate user credentials |
| `GET` | `/api/auth/me` | Fetch authenticated user profile |

### Scan & Inference Endpoints
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/scan` | Analyze posting text/metadata and return verdict |
| `GET` | `/api/scan/history` | Retrieve user's historical audit scans |
| `DELETE` | `/api/scan/:id` | Delete a specific scan record |
| `GET` | `/api/scan/export?format=csv` | Download scan history as CSV file |
| `POST` | `/api/extract-url` | Scrape and extract job posting body from URL |

### Feedback & System Endpoints
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/feedback` | Submit accuracy feedback for model retraining |
| `GET` | `/api/admin/stats` | Aggregated scan analytics and verdict distribution |
| `GET` | `/api/model-info` | Inspect model architecture, accuracy, and top signals |

---

## 🧪 Testing & Verification

1. **Run Full End-to-End Test Suite**:
   ```bash
   python test_pipeline.py
   ```
2. **Retrain ML Model**:
   ```bash
   python ml-service/train.py
   ```
3. **Test ML Service Endpoint**:
   ```bash
   curl -X POST http://localhost:8000/predict \
     -H "Content-Type: application/json" \
     -d '{"text":"URGENT: Send $250 registration fee via Western Union to start immediately","has_company_logo":0}'
   ```
4. **Build Frontend**:
   ```bash
   npm run build:frontend
   ```

---

## ⚖️ License
MIT License. Built for enterprise fraud prevention and recruitment integrity.
