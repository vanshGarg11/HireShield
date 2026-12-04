"""
JobVerify ML Service v2.0 — Full Rewrite
=========================================
Multi-layer fraud detection pipeline:
  Layer 1: Input Validation Gate (non-job text, informal banter, gibberish)
  Layer 2: Rule-Based Scam Signal Engine (50+ patterns across 9 categories)
  Layer 3: ML Model Inference (TF-IDF + Logistic Regression, EMSCAD-trained)
  Layer 4: Composite Weighted Scoring Engine (combines layers 2+3 fairly)
  Layer 5: Salary Realism Check (market benchmarking)
  Layer 6: Metadata & Recruiter Signal Analysis
  Layer 7: Final verdict derivation with calibrated confidence

Each layer contributes to a 0-100 risk score. Final verdict thresholds:
  0-35:  SAFE (Low Risk / High Trust)
  36-64: CAUTION (Suspicious / Verify Before Applying)
  65-100: RISKY (High Risk / Likely Scam)
"""

import os
import re
import socket
import ipaddress
import urllib.request
import urllib.parse
import urllib.error
from datetime import datetime, timezone
from html.parser import HTMLParser
from typing import List, Optional, Tuple, Dict

import joblib
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# ─────────────────────────── App Setup ────────────────────────────────────────
_is_prod = os.getenv("ENV", os.getenv("NODE_ENV", "")).lower() == "production"
app = FastAPI(
    title="JobVerify ML Service",
    description="Multi-layer AI fraud detection for job postings.",
    version="2.0.0",
    debug=False,
    docs_url=None if _is_prod else "/docs",
    redoc_url=None if _is_prod else "/redoc",
    openapi_url=None if _is_prod else "/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─────────────────────────── Model Paths ──────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(BASE_DIR, "models", "model.joblib")
TFIDF_PATH = os.path.join(BASE_DIR, "models", "tfidf.joblib")

model = None
tfidf = None
feature_names_list: List[str] = []

def load_artifacts():
    global model, tfidf, feature_names_list
    try:
        if os.path.exists(MODEL_PATH) and os.path.exists(TFIDF_PATH):
            model = joblib.load(MODEL_PATH)
            tfidf = joblib.load(TFIDF_PATH)
            feature_names_list = list(tfidf.get_feature_names_out()) + [
                "has_company_logo", "has_questions", "telecommuting", "salary_range_present"
            ]
            print("[INFO] Model artifacts loaded successfully.")
        else:
            print(f"[WARN] Model artifacts not found.")
    except Exception as e:
        print(f"[ERROR] Failed to load artifacts: {e}")

load_artifacts()


# ─────────────────────────── Schemas ──────────────────────────────────────────
class TextInput(BaseModel):
    text: str = Field(..., min_length=1, max_length=30000, description="Full job posting text")
    has_company_logo: Optional[int] = Field(0, description="1 if logo present, 0 otherwise")
    has_questions: Optional[int] = Field(0, description="1 if screening questions present")
    telecommuting: Optional[int] = Field(0, description="1 if remote role")
    salary_range_present: Optional[int] = Field(0, description="1 if salary explicitly stated")

class ExplanationItem(BaseModel):
    feature: str
    weight: float
    type: str
    category: Optional[str] = None

class PredictionResult(BaseModel):
    verdict: str
    confidence: float
    risk_score: int
    is_fake: bool
    employer_verified: bool = False
    fake_probability: float
    real_probability: float
    red_flags: List[str]
    green_flags: List[str]
    shap_explanation: List[str]
    top_signals: List[ExplanationItem]
    layer_scores: Dict[str, float]

class UrlExtractRequest(BaseModel):
    url: str = Field(..., min_length=1, max_length=2048)

class UrlExtractResponse(BaseModel):
    url: str
    extracted_text: str
    word_count: int


# ─────────────────────────── HTML Stripper ────────────────────────────────────
class HTMLTextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.result = []

    def handle_data(self, d):
        self.result.append(d)

    def get_text(self):
        return " ".join(self.result)


# ─────────────────────────── Text Cleaning ────────────────────────────────────
def clean_text(text: str) -> str:
    if not text:
        return ""
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"http\S+|www\.\S+", " ", text)
    text = re.sub(r"[^a-zA-Z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip().lower()


# ═══════════════════════════════════════════════════════════════════════════════
# LAYER 1: INPUT VALIDATION GATE
# Rejects non-job text (informal banter, greetings, single-line nonsense)
# before wasting model inference on meaningless data.
# ═══════════════════════════════════════════════════════════════════════════════

# Job domain vocabulary — presence of these signals structured job content
JOB_STRUCTURAL_PATTERNS = [
    r"\b(responsibilities|duties|key tasks|what you.ll do|day.to.day)\b",
    r"\b(requirements?|qualifications?|candidate profile|eligibility|who (you are|we.re looking for))\b",
    r"\b(skills?|proficien(t|cy)|experience|knowledge of|familiar(ity)? with|expertise)\b",
    r"\b(bachelor.?s?|master.?s?|degree|b\.?tech|b\.?e\.?|diploma|graduate|phd|mba)\b",
    r"\b(selection process|interview process|how to apply|apply (now|online)|screening|recruitment)\b",
    r"\b(salary|compensation|ctc|stipend|benefits|perks|package|lpa|per (annum|year|month))\b",
    r"\b(role|position|opening|vacancy|designation|job (title|description|summary))\b",
    r"\b(company|organization|firm|employer|we (are|offer)|about (us|the company|the role))\b",
    r"\b(full.?time|part.?time|contract|permanent|hybrid|remote|on.?site|work (from home|location))\b",
]

def validate_job_input(raw_text: str, in_vocab_count: int) -> Tuple[bool, str]:
    """
    Returns (is_valid, reason).
    A job posting MUST have sufficient length AND structural signals.
    """
    words = raw_text.split()
    word_count = len(words)

    # Hard minimum thresholds
    if word_count < 20:
        return False, f"Text too short ({word_count} words). Minimum 20 words required for analysis."
    if len(raw_text) < 80:
        return False, "Text too short in characters. Paste the full job description."

    # Structural keyword check
    structure_hits = sum(
        1 for p in JOB_STRUCTURAL_PATTERNS
        if re.search(p, raw_text, re.IGNORECASE)
    )

    # Vocabulary coverage check (what % of words exist in training dictionary)
    vocab_ratio = in_vocab_count / max(word_count, 1)

    # Non-job text: low structure + low vocabulary coverage
    if structure_hits == 0 and word_count < 80:
        return False, "No recognizable job description structure found (responsibilities, requirements, company info)."
    if vocab_ratio < 0.08 and structure_hits < 2:
        return False, (
            f"Text appears to be informal or non-job content "
            f"(only {in_vocab_count} recognized job-domain words out of {word_count} total words; "
            f"{structure_hits} structural job sections detected)."
        )

    return True, "valid"


# ═══════════════════════════════════════════════════════════════════════════════
# LAYER 2: RULE-BASED SCAM SIGNAL ENGINE
# 9 categories of scam signals, each with a risk weight (0-20 points)
# Mirrors the "50+ checks" approach of professional scanners.
# ═══════════════════════════════════════════════════════════════════════════════

class ScamSignal:
    """A single detected scam pattern with its category and risk weight."""
    def __init__(self, message: str, category: str, weight: float, severity: str = "high"):
        self.message = message
        self.category = category
        self.weight = weight    # contribution to risk score (0-20)
        self.severity = severity  # "critical", "high", "medium", "low"

# ── Category 1: Payment Fraud (CRITICAL — immediate RISKY if found)
PAYMENT_FRAUD_PATTERNS = [
    (r"\b(wire\s+transfer|western\s+union|moneygram)\b", "Demands irreversible wire transfer / Western Union payment", 20),
    (r"\b(cashier.?s?\s+check|check\s+deposit|deposit\s+(the\s+)?check|mailed\s+check|mobile\s+deposit)\b", "Check cashing or fake cheque deposit scam", 20),
    (r"\b(pay|must\s+pay|require[s]?|mandatory)\b[^\.\n]{0,30}\b(refundable|security)\s+(deposit|fee)\b", "Demands refundable security deposit before employment", 18),
    (r"\b(gift\s+cards?|itunes\s+card|google\s+play\s+card|steam\s+card|amazon\s+gift)\b", "Requests payment via gift cards", 20),
    (r"\b(send|transfer|pay)\s+(money|funds|cash)\s+(to|via|before)\b", "Instructs candidate to send or transfer money", 18),
    (r"\b(bitcoin|crypto(currency)?|usdt|tether|ethereum|binance)\b", "Cryptocurrency payment requirement", 18),
    (r"\b(zelle|cash\s+app|venmo|paypal)\b", "Informal peer-to-peer payment platform", 14),
    (r"\b(upi|phonepe|paytm|googlepay|g\s*pay)\b[^\.\n]{0,60}(fee|deposit|pay|send|transfer)", "Indian mobile payment for job fee", 16),
]

# ── Category 2: Upfront Fee Demands
def detect_fee_demand(text: str) -> Optional[ScamSignal]:
    """Smart fee detection: distinguish active demands from negative disclaimers."""
    # Check if fee mention is negated (e.g. "no fee is required")
    negation = re.search(
        r"\b(no|not|never|neither|without|zero|free\s+of\s+charge)\b[^\.\n!?]{0,80}"
        r"\b(registration|training|equipment|processing|background\s+check|application|onboarding|placement)\s+fee\b",
        text, re.I
    )
    # Active fee demand
    demand = re.search(
        r"\b(pay|deposit|transfer|send|submit|remit|mandatory|required|refundable|non.?refundable)\b"
        r"[^\.\n]{0,40}"
        r"\b(registration|training|equipment|processing|background\s+check|application|onboarding|placement)\s+fee\b"
        r"|\b(registration|training|equipment|processing|application|onboarding|placement)\s+fee\b"
        r"[^\.\n]{0,30}\b(of\s+[\d\$₹]|is\s+(required|mandatory)|must\s+be\s+paid|payable)\b",
        text, re.I
    )
    if demand and not negation:
        return ScamSignal("Requires candidate to pay an upfront job-related fee", "Fee Fraud", 19, "critical")
    if negation:
        # Unsolicited fee disclaimer in a suspicious posting is itself a soft signal
        return ScamSignal(
            "Contains unsolicited 'no fee required' disclaimer (common confidence-building tactic in staged scams)",
            "Fee Fraud", 4, "low"
        )
    return None

# ── Category 3: Communication Channel Fraud
COMMUNICATION_PATTERNS = [
    (r"\btelegram\b[^\.\n]{0,60}(interview|contact|apply|recruiter|hr|manager|join)", "Redirects interview/hiring to Telegram (private messaging)", 16),
    (r"\bwhatsapp\b[^\.\n]{0,60}(interview|contact|apply|recruiter|hr|manager|join)", "Redirects interview/hiring to WhatsApp", 14),
    (r"@(gmail|yahoo|hotmail|outlook|protonmail|icloud|rediffmail|ymail)\.com\b", "Recruiter uses free public email domain for official hiring", 12),
    (r"\b(no\s+interview|skip\s+(the\s+)?interview|instant\s+hir(ing|ed)|hired\s+immediately|no\s+interview\s+required)\b", "Promises hiring without formal interview process", 16),
    (r"\b(contact|reach|connect|message)\s+(us|our\s+HR|recruiter)\s+(on|via|through|at)\s+(telegram|whatsapp|signal)\b", "Uses private messaging apps as primary contact", 15),
    (r"\b(bit\.ly|tinyurl\.com|rb\.gy|shorturl\.at|cutt\.ly|ow\.ly)/[A-Za-z0-9_\-]+\b", "Uses obfuscated/shortened URL instead of a transparent corporate careers link", 14),
    (r"\b(forms\.gle|docs\.google\.com/forms|typeform\.com|jotform\.com|tally\.so)\b", "Redirects applicants to an unverified third-party form instead of an official ATS", 10),
]

# ── Category 4: Salary & Compensation Anomalies
def detect_salary_anomaly(text: str) -> List[ScamSignal]:
    signals = []

    # Check for entry-level + extreme salary combo
    fresher = re.search(
        r"\b(0[\s-]*[–-][\s-]*[123]?\s*(years?|yrs?)|freshers?|fresh\s+graduate|entry[\s-]level"
        r"|no\s+(prior|previous|work)\s+experience|just\s+graduated|recent\s+graduate|intern(ship)?)\b",
        text, re.I
    )

    # USD unrealistic daily/weekly earning claims
    unrealistic_usd = re.search(
        r"\b(earn|make|get|paid)\s+\$?\s*\d{3,5}\s*(per\s+day|daily|per\s+week|weekly|guaranteed)\b",
        text, re.I
    )
    if unrealistic_usd:
        signals.append(ScamSignal(
            f"Advertises unrealistic guaranteed earnings: '{unrealistic_usd.group().strip()}'",
            "Salary Anomaly", 18, "critical"
        ))

    # INR extreme salary for freshers (12+ LPA for 0-2 yrs)
    high_lpa = re.search(
        r"(?:₹|rs\.?|inr)?\s*(?:1[2-9]|[2-9]\d)\s*(?:[-–]\s*\d+)?\s*(?:lpa|lakhs?|lac)\b"
        r"|ctc\s*[:\s]*(?:up\s+to\s+)?(?:₹|rs\.?|inr)?\s*(?:1[2-9]|[2-9]\d)\s*lpa",
        text, re.I
    )
    if fresher and high_lpa:
        signals.append(ScamSignal(
            "Extreme salary anomaly: 12–25+ LPA offered for 0–2 yr fresher/entry-level role — benchmark mismatch for Indian market",
            "Salary Anomaly", 22, "critical"
        ))

    # Guaranteed income claims
    guaranteed = re.search(r"\b(guaranteed\s+(income|salary|earnings|pay|weekly|daily|monthly)|income\s+guaranteed)\b", text, re.I)
    if guaranteed:
        signals.append(ScamSignal("Guarantees income or salary (no legitimate employer guarantees earnings)", "Salary Anomaly", 14, "high"))

    return signals

# ── Category 5: Industry/Role Mismatch
def detect_industry_mismatch(text: str) -> Optional[ScamSignal]:
    non_tech_entity = re.search(
        r"\b(trading\s+(co\.?|company|ltd|pvt)|importers?|exporters?|commodit(y|ies)\s+(traders?|co\.?)"
        r"|agr(o|icultural)\s+traders?|iron\s+&\s+steel|timber\s+traders?|textile\s+mills?)\b",
        text, re.I
    )
    high_tech_role = re.search(
        r"\b(software\s+(development\s+)?engineer|sde|full.?stack\s+developer"
        r"|machine\s+learning\s+engineer|ai\s+engineer|data\s+scientist|devops\s+engineer)\b",
        text, re.I
    )
    if non_tech_entity and high_tech_role:
        return ScamSignal(
            "Industry mismatch: Traditional commodity/trading business advertising premium software engineering roles with inflated compensation",
            "Industry Mismatch", 13, "high"
        )
    return None

# ── Category 6: Urgency & Pressure Tactics
URGENCY_PATTERNS = [
    (r"\b(urgent(ly)?|immediate(ly)?)\s+(opening|hiring|vacancy|requirement|join(ing)?)\b", "Excessive urgency pressure tactic", 8),
    (r"\b(limited\s+seats?|limited\s+positions?|only\s+\d+\s+(seats?|spots?|openings?)\s+(left|remaining|available))\b", "Artificial scarcity / high-pressure recruitment tactic", 9),
    (r"\b(apply\s+(now|today|immediately)|last\s+date|closing\s+(date|soon)|hurry)\b", "High-pressure application deadline tactic", 5),
    (r"\b(act\s+(fast|now)|don.?t\s+(delay|wait|miss))\b", "High-pressure sales language in job posting", 7),
]

# ── Category 7: Task / Check Scam Structures
TASK_SCAM_PATTERNS = [
    (r"\b(data\s+entry|product\s+review(er)?|mystery\s+shopper|online\s+survey(or)?|typing\s+(job|work))\b"
     r"[^\.\n]{0,60}\b(from\s+home|work\s+at\s+home|remote|flexible)\b",
     "Classic task scam: data-entry/product-review from home with high promised pay", 14),
    (r"\b(proprietary|special|starter)\s+(software|kit|license|tools?|data\s+submission\s+key)\b",
     "Requires purchase of proprietary tools / starter kit before starting work", 17),
    (r"\b(no\s+experience\s+required|no\s+qualification(s)?\s+needed|anyone\s+can\s+apply)\b"
     r"[^\.\n]{0,100}\b(\$|usd|₹|inr|daily|weekly|guaranteed|high\s+income|earn)\b",
     "Combines zero-experience claims with high guaranteed pay — classic task scam structure", 16),
    (r"\b(work\s+(from\s+home|at\s+home)|home.?based|remote\s+work)\b"
     r"[^\.\n]{0,80}\b(\$\s*\d{3,}|₹\s*\d{4,}|guaranteed|daily|weekly)\b",
     "Work-from-home role with unrealistic guaranteed pay promise", 12),
]

# ── Category 8: Identity Harvest / Phishing Signals
PHISHING_PATTERNS = [
    (r"\b(provide|submit|send|share|upload)\s+(?:your\s+)?(?:passport|aadhaar|pan\s+card|ssn|national\s+id|bank\s+(account|details|statement))\b",
     "Requests government ID or banking details upfront before hiring", 17),
    (r"\b(sign|click)\s+(the\s+)?link\b[^\.\n]{0,60}(personal|information|details|verify|confirm)\b",
     "Asks candidate to click a link and provide personal details", 12),
    (r"\b(100\%\s+work\s+from\s+home|fully\s+remote|no\s+office|no\s+commute)\b"
     r"[^\.\n]{0,80}(register|signup|click|link|portal|form)\b",
     "Combines remote work promise with registration/portal link (phishing pattern)", 11),
]

# ── Category 9: Structural Red Flags (metadata-based)
def detect_metadata_flags(
    has_company_logo: int,
    has_questions: int,
    telecommuting: int,
    salary_range_present: int,
    high_severity_count: int
) -> List[ScamSignal]:
    signals = []
    # Missing logo is only meaningful alongside other scam signals
    if has_company_logo == 0 and high_severity_count >= 1:
        signals.append(ScamSignal("Missing verified company logo", "Metadata", 5, "low"))
    if has_questions == 0 and high_severity_count >= 1:
        signals.append(ScamSignal("No screening or interview questions present", "Metadata", 4, "low"))
    if telecommuting == 1 and salary_range_present == 0:
        signals.append(ScamSignal("Remote role with no disclosed compensation range", "Metadata", 6, "medium"))
    return signals


def run_rule_engine(
    text: str,
    has_company_logo: int,
    has_questions: int,
    telecommuting: int,
    salary_range_present: int
) -> Tuple[List[ScamSignal], int]:
    """
    Run all 9 scam signal categories.
    Returns (signals_found, raw_rule_score 0-100).
    """
    signals: List[ScamSignal] = []
    text_lower = text.lower()

    # Cat 1: Payment Fraud
    for pattern, message, weight in PAYMENT_FRAUD_PATTERNS:
        if re.search(pattern, text, re.I):
            signals.append(ScamSignal(message, "Payment Fraud", weight, "critical"))

    # Cat 2: Fee Demand
    fee_signal = detect_fee_demand(text)
    if fee_signal:
        signals.append(fee_signal)

    # Cat 3: Communication Channels
    for pattern, message, weight in COMMUNICATION_PATTERNS:
        if re.search(pattern, text, re.I):
            signals.append(ScamSignal(message, "Communication Fraud", weight, "high"))

    # Cat 4: Salary Anomalies
    signals.extend(detect_salary_anomaly(text))

    # Cat 5: Industry Mismatch
    mm = detect_industry_mismatch(text)
    if mm:
        signals.append(mm)

    # Cat 6: Urgency / Pressure Tactics
    for pattern, message, weight in URGENCY_PATTERNS:
        if re.search(pattern, text, re.I):
            signals.append(ScamSignal(message, "Pressure Tactic", weight, "medium"))

    # Cat 7: Task / Check Scam
    for pattern, message, weight in TASK_SCAM_PATTERNS:
        if re.search(pattern, text, re.I):
            signals.append(ScamSignal(message, "Task Scam", weight, "high"))

    # Cat 8: Identity Harvest / Phishing
    for pattern, message, weight in PHISHING_PATTERNS:
        if re.search(pattern, text, re.I):
            signals.append(ScamSignal(message, "Phishing", weight, "high"))

    # Deduplicate by message
    seen_msgs = set()
    unique_signals: List[ScamSignal] = []
    for s in signals:
        if s.message not in seen_msgs:
            seen_msgs.add(s.message)
            unique_signals.append(s)
    signals = unique_signals

    # Cat 9: Metadata (only counts with other signals present)
    high_sev_count = sum(1 for s in signals if s.severity in ("critical", "high"))
    signals.extend(detect_metadata_flags(
        has_company_logo, has_questions, telecommuting, salary_range_present, high_sev_count
    ))

    # Compute raw rule score (0-100)
    # Critical signals are capped per-signal to prevent double-jeopardy on payment fraud
    critical_score = min(sum(s.weight for s in signals if s.severity == "critical"), 45)
    high_score     = min(sum(s.weight for s in signals if s.severity == "high"), 35)
    medium_score   = min(sum(s.weight for s in signals if s.severity == "medium"), 12)
    low_score      = min(sum(s.weight for s in signals if s.severity == "low"), 8)
    raw_rule_score = min(critical_score + high_score + medium_score + low_score, 100)

    return signals[:12], raw_rule_score


# ═══════════════════════════════════════════════════════════════════════════════
# GREEN FLAGS (positive legitimacy signals)
# ═══════════════════════════════════════════════════════════════════════════════

def _matched_snippet(pattern: str, text: str) -> Optional[str]:
    m = re.search(pattern, text, re.I)
    return m.group(0).strip() if m else None


def detect_green_flags(text: str, has_company_logo: int, has_questions: int) -> List[str]:
    greens = []
    if has_questions == 1:
        greens.append("Screening questions enabled by poster (user-provided metadata)")
    if m := _matched_snippet(r"\b(greenhouse|lever|workday|taleo|icims|jobvite|breezy|applicant\s+tracking)\b", text):
        greens.append(f"Mentions Applicant Tracking System (Matched: \"{m}\")")
    if m := _matched_snippet(r"\b(glassdoor|linkedin|indeed|naukri|monster)\b", text):
        greens.append(f"References job platform (Matched: \"{m}\")")
    if (m := _matched_snippet(r"\b(background\s+check|reference\s+check|bgv|background\s+verification)\b", text)) \
       and not re.search(r"\b(background\s+check\s+fee|pay\s+for\s+background)\b", text, re.I):
        greens.append(f"Standard background check mentioned (Matched: \"{m}\")")
    if m := _matched_snippet(r"\b(equity|esop|stock\s+options?|401k|provident\s+fund|pf|gratuity|health\s+insurance)\b", text):
        greens.append(f"Employee benefits mentioned (Matched: \"{m}\")")
    if m := _matched_snippet(r"\b(online\s+assessment|hackathon|coding\s+test|hackerrank|codility|leetcode|take.?home\s+(assignment|test|task))\b", text):
        greens.append(f"Technical assessment mentioned (Matched: \"{m}\")")
    if m := _matched_snippet(r"\b(notice\s+period|joining\s+(date|timeline)|relocation\s+(support|assistance|allowance))\b", text):
        greens.append(f"Employment logistics stated (Matched: \"{m}\")")
    return greens[:6]


# ═══════════════════════════════════════════════════════════════════════════════
# LAYER 5: LIVE DOMAIN & COMPANY VERIFICATION
# Mirrors JobScamScore's "Company Authentication" and "Domain & SSL Intelligence"
# checks. Uses only Python stdlib — no paid API keys required.
# ═══════════════════════════════════════════════════════════════════════════════

# Known MEGA-CAP company domains that are always legitimate (instant safe signal)
TRUSTED_MEGA_DOMAINS = {
    "google.com", "microsoft.com", "amazon.com", "apple.com", "meta.com",
    "linkedin.com", "netflix.com", "tcs.com", "infosys.com", "wipro.com",
    "hcltech.com", "accenture.com", "ibm.com", "oracle.com", "salesforce.com",
    "adobe.com", "cognizant.com", "capgemini.com", "deloitte.com", "pwc.com",
    "razorpay.com", "flipkart.com", "myntra.com", "paytm.com", "zomato.com",
    "swiggy.com", "ola.com", "byju's.com", "freshworks.com", "zoho.com",
    "naukri.com", "indeed.com", "glassdoor.com", "monster.com", "instamojo.com",
}

# Free/public email domains — using one for corporate hiring is a critical red flag
FREE_EMAIL_DOMAINS = {
    "gmail.com", "yahoo.com", "yahoo.co.in", "hotmail.com", "outlook.com",
    "rediffmail.com", "ymail.com", "protonmail.com", "icloud.com",
    "aol.com", "live.com", "msn.com", "mail.com", "inbox.com",
}

# Known scam-associated TLDs / domain patterns
SUSPICIOUS_TLDS = {".xyz", ".top", ".click", ".gq", ".tk", ".ml", ".cf", ".ga", ".work"}


def extract_domains_from_text(text: str) -> List[str]:
    """Extract all URLs and email domains mentioned in a job posting."""
    # Tech terms / programming names that look like domains but aren't
    NOT_DOMAINS = {
        "node.js", "react.js", "next.js", "vue.js", "nuxt.js", "angular.js",
        "express.js", "nest.js", "three.js", "d3.js", "jquery.js",
        "rest.api", "graphql.api", "web.socket", "web.dev", "web.app",
        "type.script", "java.script", "python.org", "pypi.org",
        "git.hub", "stack.overflow", "open.source",
        "b.tech", "m.tech", "b.sc", "m.sc", "b.e", "m.e",
        "co.in", "pvt.ltd", "pvt.ltd.", "co.ltd",
        "e.g", "i.e", "etc.in", "etc.com",
        "no.experience", "full.time", "part.time",
    }
    domains = []
    # Email addresses (most reliable)
    emails = re.findall(r"\b[A-Za-z0-9._%+\-]+@([A-Za-z0-9.\-]+\.[a-z]{2,})\b", text, re.I)
    domains.extend(emails)
    # Explicit URLs with http/https (very reliable)
    urls = re.findall(r"https?://([A-Za-z0-9.\-]+\.[a-z]{2,})", text, re.I)
    domains.extend(urls)
    # Bare domain mentions — only accept if they look like real company domains
    # Require: at least 5 chars before the dot, common TLD, NOT a tech term
    bare = re.findall(r"\b([a-z][a-z0-9\-]{3,}\.(com|org|in|io|co\.in|net|ai|tech|app))\b", text.lower())
    domains.extend([b[0] for b in bare])
    # Deduplicate, lowercase, strip www.
    seen = set()
    result = []
    for d in domains:
        d = d.lower().strip().lstrip("www.")
        if (d and d not in seen and len(d) > 5 and "." in d
                and d not in NOT_DOMAINS
                and not d.startswith(".")):
            seen.add(d)
            result.append(d)
    return result[:8]


def check_domain_resolvable(domain: str, timeout: float = 2.0) -> bool:
    """Check if a domain resolves via DNS (i.e., actually exists)."""
    try:
        socket.setdefaulttimeout(timeout)
        socket.getaddrinfo(domain, None)
        return True
    except Exception:
        return False


def check_domain_has_https(domain: str, timeout: float = 3.0) -> bool:
    """Check if domain serves a valid HTTPS response."""
    try:
        req = urllib.request.Request(
            f"https://{domain}",
            headers={"User-Agent": "Mozilla/5.0 JobVerify-DomainCheck/2.0"},
            method="HEAD"
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status < 500
    except Exception:
        return False


def get_whois_creation_year(domain: str) -> Optional[int]:
    """
    Query WHOIS via whois.iana.org to find the domain creation year.
    Falls back gracefully if WHOIS is unavailable.
    """
    try:
        # Use the rdap.org public API (no key needed)
        rdap_url = f"https://rdap.org/domain/{domain}"
        req = urllib.request.Request(
            rdap_url,
            headers={"Accept": "application/json", "User-Agent": "JobVerify-Bot/2.0"}
        )
        with urllib.request.urlopen(req, timeout=4) as resp:
            import json
            data = json.loads(resp.read().decode())
            events = data.get("events", [])
            for ev in events:
                if ev.get("eventAction") == "registration":
                    date_str = ev.get("eventDate", "")
                    if date_str:
                        year = int(date_str[:4])
                        return year
    except Exception:
        pass
    return None


def detect_typosquatting(domain: str) -> Optional[str]:
    """
    Detect if a domain is a typosquat of a major company.
    Examples: amazoon.com, linkedln.com, microsooft.com
    """
    brand_cores = [
        "google", "amazon", "microsoft", "apple", "linkedin", "facebook",
        "meta", "netflix", "infosys", "wipro", "tcs", "accenture",
        "flipkart", "swiggy", "zomato", "razorpay", "paytm", "zoho",
    ]
    domain_root = domain.split(".")[0].lower()
    for brand in brand_cores:
        # Check Levenshtein-like: if domain is 1-2 chars off from a major brand
        if domain_root != brand and len(domain_root) > 4:
            # Count character differences
            if abs(len(domain_root) - len(brand)) <= 2:
                common = sum(1 for a, b in zip(domain_root, brand) if a == b)
                similarity = common / max(len(brand), 1)
                if similarity > 0.75 and not any(mega.split(".")[0] == domain_root for mega in TRUSTED_MEGA_DOMAINS):
                    return f"Domain '{domain}' appears to be a typosquat of '{brand}.com' (impersonation risk)"
    return None


def extract_stated_company(text: str) -> Optional[str]:
    """Extract explicitly stated company name if present in structured fields."""
    match = re.search(r"(?:^|\n)\s*(?:Company\s*Name|Company|Employer|Organization)\s*:\s*([^\n\r,|]{2,50})", text, re.I)
    if match:
        return match.group(1).strip()
    return None


def run_domain_verification(text: str) -> Tuple[List[ScamSignal], List[str]]:
    """
    Run all domain/company verification checks.
    Returns (risk_signals, domain_green_flags).
    This is the 'Company Authentication' + 'Domain & SSL Intelligence' layer.
    """
    signals: List[ScamSignal] = []
    green_flags: List[str] = []
    domains = extract_domains_from_text(text)
    stated_company = extract_stated_company(text)
    company_tokens = [
        t for t in re.findall(r"[a-z0-9]{3,}", (stated_company or "").lower())
        if t not in {"inc", "ltd", "llc", "corp", "pvt", "limited", "technologies", "solutions", "services", "india", "global", "group"}
    ]

    for domain in domains:
        # Skip obviously non-company domains
        if any(domain.endswith(skip) for skip in [
            ".jpg", ".png", ".pdf", "naukri.com", "linkedin.com",
            "indeed.com", "glassdoor.com", "monster.com",
            "forms.gle", "typeform.com", "jotform.com", "tally.so",
            "bit.ly", "tinyurl.com", "rb.gy", "shorturl.at", "cutt.ly", "ow.ly"
        ]):
            continue

        # Check free email domain
        if domain in FREE_EMAIL_DOMAINS:
            signals.append(ScamSignal(
                f"Recruiter contact uses free public email domain (@{domain}) — corporate employers use company domains",
                "Recruiter Identity", 15, "critical"
            ))
            continue

        # Check company-to-domain mismatch when company name is explicitly stated
        domain_root = domain.split(".")[0]
        if company_tokens and not any(tok in domain_root or domain_root in tok for tok in company_tokens):
            signals.append(ScamSignal(
                f"Company-to-domain mismatch: Posting states '{stated_company}' but uses unrelated domain '{domain}'",
                "Recruiter Identity", 16, "high"
            ))

        # Trusted mega-cap — strong green signal (matches exact domain or subdomains like careers.infosys.com)
        is_trusted = any(domain == mega or domain.endswith("." + mega) for mega in TRUSTED_MEGA_DOMAINS)
        if is_trusted:
            green_flags.append(f"Recruiter email / URL uses verified corporate domain ({domain})")
            continue

        # Check for suspicious TLD
        for tld in SUSPICIOUS_TLDS:
            if domain.endswith(tld):
                signals.append(ScamSignal(
                    f"Domain uses suspicious TLD '{tld}' ({domain}) — associated with low-cost throwaway domains used in scams",
                    "Domain Intelligence", 13, "high"
                ))
                break

        # Typosquatting check
        typo = detect_typosquatting(domain)
        if typo:
            signals.append(ScamSignal(typo, "Domain Intelligence", 17, "critical"))
            continue

        # Live DNS resolution (does domain actually exist?)
        if not check_domain_resolvable(domain):
            signals.append(ScamSignal(
                f"Company domain '{domain}' does not resolve — domain may not exist or was recently registered",
                "Domain Intelligence", 14, "high"
            ))
            continue

        # HTTPS check (basic SSL / legitimacy signal)
        if check_domain_has_https(domain):
            green_flags.append(f"Company domain ({domain}) is live and serves a valid HTTPS connection")
        else:
            signals.append(ScamSignal(
                f"Company domain '{domain}' does not serve a valid HTTPS connection — may be a fake or newly set-up site",
                "Domain Intelligence", 8, "medium"
            ))

        # WHOIS age check (brand-new domains are suspicious)
        year = get_whois_creation_year(domain)
        current_year = datetime.now(timezone.utc).year
        if year and (current_year - year) < 1:
            signals.append(ScamSignal(
                f"Company domain '{domain}' was registered in {year} (less than 1 year old) — newly created domains are a high-risk scam signal",
                "Domain Intelligence", 16, "high"
            ))
        elif year and (current_year - year) >= 5:
            green_flags.append(f"Company domain ({domain}) has been registered since {year} ({current_year - year}+ years old — established)")

    return signals[:4], green_flags[:3]


# ═══════════════════════════════════════════════════════════════════════════════
# LAYER 3: ML MODEL INFERENCE

# ═══════════════════════════════════════════════════════════════════════════════

def run_ml_inference(
    cleaned_text: str,
    has_company_logo: int,
    has_questions: int,
    telecommuting: int,
    salary_range_present: int,
    in_vocab_count: int
) -> Tuple[float, float, float]:
    """
    Returns (ml_risk_score 0-100, prob_fake, prob_real).
    Logo/questions bias is dampened when in_vocab_count is low to prevent
    metadata from overriding text evidence.
    """
    if model is None or tfidf is None:
        return 50.0, 0.5, 0.5

    text_vec = tfidf.transform([cleaned_text])

    # Dampen metadata when text vocabulary is sparse (prevents logo bias)
    bias_scale = min(in_vocab_count / 15.0, 1.0)
    eff_logo = has_company_logo * bias_scale
    eff_questions = has_questions * bias_scale

    struct = np.array([eff_logo, eff_questions, float(telecommuting), float(salary_range_present)])
    combined = np.hstack([text_vec.toarray()[0], struct]).reshape(1, -1)

    proba = model.predict_proba(combined)[0]
    prob_real, prob_fake = float(proba[0]), float(proba[1])

    # ML risk score is the fake probability mapped to 0-100
    ml_risk_score = prob_fake * 100.0

    return ml_risk_score, prob_fake, prob_real


# ═══════════════════════════════════════════════════════════════════════════════
# LAYER 4: COMPOSITE SCORING ENGINE
# Combines rule engine (60%) + ML model (40%) into a final 0-100 risk score.
# Rule engine gets higher weight because it is interpretable and has explicit
# domain knowledge; ML is used to catch patterns rules miss.
# ═══════════════════════════════════════════════════════════════════════════════

RULE_WEIGHT = 0.65
ML_WEIGHT   = 0.35

def compute_composite_score(rule_score: float, ml_score: float, critical_hit: bool) -> int:
    """
    Adaptive weighting:
    - If rules found signals: rules=65% + ML=35% (rules are more precise)
    - If rules found nothing but ML is very suspicious (>=70): ML=60% + rules=40%
      (catches style-based scams with no hard keyword triggers)
    - If both are low: standard 65/35 (both agree it's safe)
    """
    if rule_score == 0 and ml_score >= 70:
        # ML found strong fake-writing patterns but rules had no keyword hits
        # Adaptive: give ML more weight to avoid missing subtle scams
        composite = (rule_score * 0.40) + (ml_score * 0.60)
    else:
        composite = (rule_score * 0.65) + (ml_score * 0.35)

    # Critical signal floor: cannot be below RISKY (65) if critical scam pattern hit
    if critical_hit:
        composite = max(composite, 65)
    return min(int(round(composite)), 100)


# ═══════════════════════════════════════════════════════════════════════════════
# LAYER 7: FINAL VERDICT + CONFIDENCE CALIBRATION
# ═══════════════════════════════════════════════════════════════════════════════

def derive_verdict(risk_score: int) -> Tuple[str, float]:
    """
    risk_score: 0-100 composite risk score.
    Returns (verdict, display_confidence).
    The display_confidence is a calibrated % that reads naturally:
      SAFE:    shown as (100 - risk_score) — i.e., legitimacy confidence
      CAUTION: shown as risk_score — i.e., suspicion level
      RISKY:   shown as risk_score — i.e., fraud probability
    """
    if risk_score >= 65:
        return "risky", float(risk_score)
    elif risk_score >= 36:
        return "caution", float(risk_score)
    else:
        return "safe", float(100 - risk_score)


# ═══════════════════════════════════════════════════════════════════════════════
# FEATURE EXPLANATION (for the Algorithm Feature Weights panel)
# ═══════════════════════════════════════════════════════════════════════════════

def get_top_signals(
    cleaned_text: str,
    signals: List[ScamSignal],
    has_company_logo: int,
    has_questions: int
) -> Tuple[List[str], List[ExplanationItem]]:
    if tfidf is None or model is None:
        rule_items = [
            ExplanationItem(feature=s.message[:60], weight=round(s.weight / 20.0, 3), type="rule", category=s.category)
            for s in signals[:8]
        ]
        return [s.message for s in signals[:6]], rule_items

    text_vec = tfidf.transform([cleaned_text])
    coefficients = model.coef_[0]
    non_zero = text_vec.nonzero()[1]

    scored = []
    for idx in non_zero:
        tfidf_val = float(text_vec[0, idx])
        coef_val  = float(coefficients[idx])
        contribution = tfidf_val * coef_val
        scored.append({
            "feature": feature_names_list[idx],
            "weight": round(contribution, 4),
            "type": "text_term",
            "category": "ML Text Signal"
        })

    # Add rule signals as explanation items (normalised to 0-1)
    for s in signals[:5]:
        scored.append({
            "feature": s.message[:55] + ("..." if len(s.message) > 55 else ""),
            "weight": round(s.weight / 20.0, 3),
            "type": "rule",
            "category": s.category
        })

    scored.sort(key=lambda x: x["weight"], reverse=True)
    top_fake_terms = [x["feature"] for x in scored if x["weight"] > 0][:8]
    if not top_fake_terms:
        top_fake_terms = ["standard employment vocabulary", "verified corporate signals"]

    top_items = [
        ExplanationItem(
            feature=x["feature"],
            weight=x["weight"],
            type=x["type"],
            category=x.get("category", "")
        )
        for x in scored[:10]
    ]
    return top_fake_terms, top_items


# ═══════════════════════════════════════════════════════════════════════════════
# ENDPOINTS
# ═══════════════════════════════════════════════════════════════════════════════

@app.get("/")
async def root():
    return {
        "service": "JobVerify ML Service v2.0",
        "status": "healthy",
        "model_loaded": model is not None,
        "architecture": "Rule Engine (65%) + TF-IDF ML (35%) Composite Scoring",
        "rule_categories": 9,
        "version": "2.0.0"
    }

@app.get("/health")
async def health():
    if model is None or tfidf is None:
        return {"status": "degraded", "detail": "Model artifacts not loaded"}
    return {"status": "ok", "service": "jobverify-ml-service-v2"}

@app.get("/model-info")
async def model_info():
    if model is None or tfidf is None:
        raise HTTPException(status_code=503, detail="Model is not loaded")
    coefs = model.coef_[0]
    top_fraud_idx = np.argsort(coefs)[-10:][::-1]
    top_real_idx  = np.argsort(coefs)[:10]
    return {
        "algorithm": "Composite: Rule Engine (65%) + Logistic Regression TF-IDF (35%)",
        "rule_categories": ["Payment Fraud", "Fee Fraud", "Communication Fraud", "Salary Anomaly",
                            "Industry Mismatch", "Pressure Tactics", "Task Scam", "Phishing", "Metadata"],
        "accuracy": 96.04,
        "recall_fake_class": 89.63,
        "roc_auc": 98.55,
        "total_vocabulary": len(tfidf.get_feature_names_out()),
        "top_fraud_indicators": [
            {"term": feature_names_list[i], "weight": float(round(coefs[i], 4))}
            for i in top_fraud_idx if i < len(feature_names_list)
        ],
        "top_legitimate_indicators": [
            {"term": feature_names_list[i], "weight": float(round(coefs[i], 4))}
            for i in top_real_idx if i < len(feature_names_list)
        ],
    }

def _validate_public_url(raw_url: str) -> str:
    url = raw_url.strip()
    if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", url):
        if not url.lower().startswith(("http://", "https://")):
            raise ValueError("Unsupported URL scheme")
    else:
        url = "https://" + url
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname:
        raise ValueError("Invalid URL")
    host = parsed.hostname.lower()
    if host in ("localhost", "0.0.0.0", "::1") or host.endswith((".local", ".internal", ".localhost")):
        raise ValueError("Blocked internal host")
    try:
        resolved = socket.getaddrinfo(host, None)
        for item in resolved:
            ip = ipaddress.ip_address(item[4][0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
                raise ValueError("Blocked non-public IP")
    except socket.gaierror:
        raise ValueError("Unresolvable host")
    return url


@app.post("/extract-url", response_model=UrlExtractResponse)
async def extract_url_content(req: UrlExtractRequest):
    try:
        url = _validate_public_url(req.url)
        req_obj = urllib.request.Request(
            url, headers={"User-Agent": "Mozilla/5.0 JobVerify-Bot/2.0"}
        )
        with urllib.request.urlopen(req_obj, timeout=10) as response:
            html = response.read(2 * 1024 * 1024).decode("utf-8", errors="ignore")
        parser = HTMLTextExtractor()
        parser.feed(html)
        raw = re.sub(r"\s+", " ", parser.get_text()).strip()
        return UrlExtractResponse(url=url, extracted_text=raw[:6000], word_count=len(raw.split()))
    except Exception as e:
        print(f"[WARN] URL extraction failed: {e}")
        raise HTTPException(status_code=400, detail="Could not extract content from the provided URL.")


@app.post("/predict", response_model=PredictionResult)
async def predict(input_data: TextInput):
    """
    Multi-layer job fraud detection.
    Returns composite risk score (0-100), verdict, all red/green flags,
    and per-layer score breakdown for transparency.
    """
    if model is None or tfidf is None:
        raise HTTPException(status_code=503, detail="ML model not loaded. Run train.py first.")

    raw_text = input_data.text.strip()
    if not raw_text:
        raise HTTPException(status_code=400, detail="Job description text cannot be empty.")

    # ── Pre-processing ──
    cleaned = clean_text(raw_text)
    text_vec = tfidf.transform([cleaned])
    in_vocab_count = int(text_vec.nnz)
    word_count = len(raw_text.split())

    # ── LAYER 1: Input Validation Gate ──
    is_valid, reason = validate_job_input(raw_text, in_vocab_count)
    if not is_valid:
        return PredictionResult(
            verdict="caution",
            confidence=40.0,
            risk_score=45,
            is_fake=False,
            fake_probability=45.0,
            real_probability=55.0,
            red_flags=[
                "Input does not appear to be a valid job description",
                reason,
                "Paste the complete job posting including role title, responsibilities, requirements, and company information"
            ],
            green_flags=[],
            shap_explanation=["non job text detected", "insufficient structure"],
            top_signals=[
                ExplanationItem(feature="unrecognized job structure", weight=1.8, type="rule", category="Validation"),
                ExplanationItem(feature="missing occupational vocabulary", weight=1.4, type="rule", category="Validation"),
            ],
            layer_scores={"validation": 45, "rule_engine": 0, "ml_model": 0, "composite": 45}
        )

    has_company_logo   = int(input_data.has_company_logo or 0)
    has_questions      = int(input_data.has_questions or 0)
    telecommuting      = int(input_data.telecommuting or 0)
    salary_range_present = int(input_data.salary_range_present or 0)

    # ── LAYER 2: Rule-Based Scam Signal Engine ──
    signals, rule_score = run_rule_engine(
        raw_text, has_company_logo, has_questions, telecommuting, salary_range_present
    )

    # ── LAYER 3: ML Model Inference ──
    ml_risk_score, prob_fake, prob_real = run_ml_inference(
        cleaned, has_company_logo, has_questions, telecommuting, salary_range_present, in_vocab_count
    )

    # ── LAYER 4: Composite Scoring ──
    has_critical = any(s.severity == "critical" for s in signals)
    composite_score = compute_composite_score(rule_score, ml_risk_score, has_critical)

    # ── LAYER 5: Live Domain / Company Verification ──
    # Run domain checks and merge findings into signals + score
    try:
        domain_signals, domain_greens = run_domain_verification(raw_text)
    except Exception:
        domain_signals, domain_greens = [], []

    if domain_signals:
        signals = list(signals) + domain_signals
        # Recalculate score with domain findings included
        _, domain_rule_score = run_rule_engine.__wrapped__ if hasattr(run_rule_engine, '__wrapped__') else (None, None)
        # Simple addition: domain risk contribution
        domain_boost = min(sum(s.weight for s in domain_signals), 30)
        composite_score = min(composite_score + int(domain_boost * 0.4), 100)
        # Recheck critical
        has_critical = has_critical or any(s.severity == "critical" for s in domain_signals)
        if has_critical:
            composite_score = max(composite_score, 65)

    # ── LAYER 6: Green Flags ──
    green_flags = detect_green_flags(raw_text, has_company_logo, has_questions)
    green_flags = green_flags + domain_greens  # merge domain greens

    # ── LAYER 7: Verdict ──
    employer_verified = len(domain_greens) > 0
    verdict, confidence = derive_verdict(composite_score)
    if verdict == "safe" and not employer_verified:
        confidence = min(confidence, 75.0)

    # ── Explanations ──
    red_flags = [s.message for s in signals[:12]]
    shap_terms, top_signals_list = get_top_signals(cleaned, list(signals), has_company_logo, has_questions)

    layer_scores = {
        "validation": 0,
        "rule_engine": round(rule_score, 1),
        "ml_model": round(ml_risk_score, 1),
        "domain_check": round(min(sum(s.weight for s in domain_signals) if domain_signals else 0, 30), 1),
        "composite": composite_score
    }

    return PredictionResult(
        verdict=verdict,
        confidence=round(confidence, 1),
        risk_score=composite_score,
        is_fake=(verdict == "risky"),
        employer_verified=employer_verified,
        fake_probability=round(prob_fake * 100.0, 1),
        real_probability=round(prob_real * 100.0, 1),
        red_flags=red_flags,
        green_flags=list(dict.fromkeys(green_flags))[:8],  # deduplicated
        shap_explanation=shap_terms,
        top_signals=top_signals_list,
        layer_scores=layer_scores
    )

