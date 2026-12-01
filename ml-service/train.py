"""
Fake Job Postings Detection - Training Pipeline
------------------------------------------------
This script loads the EMSCAD fake job postings dataset, preprocesses text & structured metadata,
trains a machine learning classifier (Logistic Regression with class balancing / TF-IDF),
evaluates performance metrics (Precision, Recall, F1-Score, ROC-AUC), and persists the trained
artifacts (model.joblib and tfidf.joblib) for production inference.
"""

import os
import re
import joblib
import numpy as np
import pandas as pd
from scipy.sparse import hstack
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(BASE_DIR, "data", "raw", "fake_job_postings.csv")
MODELS_DIR = os.path.join(BASE_DIR, "models")
MODEL_PATH = os.path.join(MODELS_DIR, "model.joblib")
TFIDF_PATH = os.path.join(MODELS_DIR, "tfidf.joblib")


def clean_text(text: str) -> str:
    """Clean text by removing HTML tags, URLs, special characters and normalizing whitespace."""
    if not isinstance(text, str) or not text.strip():
        return ""
    # Strip HTML tags
    text = re.sub(r"<[^>]+>", " ", text)
    # Strip URLs
    text = re.sub(r"http\S+|www\.\S+", " ", text)
    # Strip non-alphanumeric (keep basic punctuation)
    text = re.sub(r"[^a-zA-Z0-9\s]", " ", text)
    # Normalize whitespaces
    text = re.sub(r"\s+", " ", text)
    return text.strip().lower()


def load_and_preprocess_data(csv_path: str):
    """Load dataset, handle missing values, combine text columns, and extract structured features."""
    print(f"[*] Loading dataset from: {csv_path}")
    df = pd.read_csv(csv_path)
    print(f"[*] Total rows: {len(df):,}, Total columns: {len(df.columns)}")

    # Ensure target column exists
    if "fraudulent" not in df.columns:
        raise ValueError("Dataset missing 'fraudulent' target column")

    # Drop duplicate rows based on description or title
    initial_len = len(df)
    df = df.drop_duplicates(subset=["title", "description"]).copy()
    print(f"[*] Removed {initial_len - len(df)} duplicates. Remaining: {len(df):,}")

    # Check class distribution
    class_counts = df["fraudulent"].value_counts().to_dict()
    fraud_pct = (class_counts.get(1, 0) / len(df)) * 100
    print(f"[*] Class distribution: Real (0)={class_counts.get(0, 0):,}, Fake (1)={class_counts.get(1, 0):,} ({fraud_pct:.2f}% fake)")

    # Fill NaN for text columns
    text_cols = ["title", "company_profile", "description", "requirements", "benefits"]
    for col in text_cols:
        df[col] = df[col].fillna("").astype(str)

    # Combine text fields into unified document text
    print("[*] Combining and cleaning text fields...")
    df["full_text"] = (
        df["title"]
        + " "
        + df["company_profile"]
        + " "
        + df["description"]
        + " "
        + df["requirements"]
        + " "
        + df["benefits"]
    ).apply(clean_text)

    # Structured features:
    # 1. has_company_logo (0 or 1)
    df["has_company_logo"] = df["has_company_logo"].fillna(0).astype(int)
    # 2. has_questions (0 or 1)
    df["has_questions"] = df["has_questions"].fillna(0).astype(int)
    # 3. telecommuting (0 or 1)
    df["telecommuting"] = df["telecommuting"].fillna(0).astype(int)
    # 4. salary_range_present (0 or 1)
    df["salary_range_present"] = df["salary_range"].notna().astype(int)

    structured_features = df[
        ["has_company_logo", "has_questions", "telecommuting", "salary_range_present"]
    ].values

    return df["full_text"].values, structured_features, df["fraudulent"].values


def train_model():
    """Main training routine."""
    os.makedirs(MODELS_DIR, exist_ok=True)

    text_data, struct_data, labels = load_and_preprocess_data(DATA_PATH)

    # Train / Test split (Stratified by label to preserve rare fake class ratio)
    print("[*] Splitting dataset into 80% train and 20% test (stratified)...")
    (
        X_text_train,
        X_text_test,
        X_struct_train,
        X_struct_test,
        y_train,
        y_test,
    ) = train_test_split(
        text_data,
        struct_data,
        labels,
        test_size=0.20,
        random_state=42,
        stratify=labels,
    )

    # TF-IDF Vectorization
    print("[*] Vectorizing text with TF-IDF (unigrams + bigrams, max_features=10,000)...")
    tfidf = TfidfVectorizer(
        max_features=10000,
        ngram_range=(1, 2),
        stop_words="english",
        sublinear_tf=True,
        min_df=2,
    )
    X_tfidf_train = tfidf.fit_transform(X_text_train)
    X_tfidf_test = tfidf.transform(X_text_test)

    # Combine TF-IDF text sparse matrix with structured metadata features
    print("[*] Stacking text features with structured metadata...")
    X_train_combined = hstack([X_tfidf_train, X_struct_train]).tocsr()
    X_test_combined = hstack([X_tfidf_test, X_struct_test]).tocsr()

    # Train Classifier with balanced class weight for high sensitivity on fraudulent postings
    print("[*] Training Logistic Regression classifier (balanced class weights)...")
    model = LogisticRegression(
        class_weight="balanced",
        C=1.0,
        max_iter=1000,
        random_state=42,
        solver="lbfgs",
    )
    model.fit(X_train_combined, y_train)

    # Evaluation
    print("\n" + "=" * 60)
    print("           MODEL EVALUATION ON TEST SET (20%)")
    print("=" * 60)

    y_pred = model.predict(X_test_combined)
    y_pred_proba = model.predict_proba(X_test_combined)[:, 1]

    acc = accuracy_score(y_test, y_pred)
    prec = precision_score(y_test, y_pred, zero_division=0)
    rec = recall_score(y_test, y_pred, zero_division=0)
    f1 = f1_score(y_test, y_pred, zero_division=0)
    roc_auc = roc_auc_score(y_test, y_pred_proba)
    cm = confusion_matrix(y_test, y_pred)

    print(f"Accuracy:  {acc * 100:.2f}%")
    print(f"Precision: {prec * 100:.2f}%")
    print(f"Recall:    {rec * 100:.2f}%")
    print(f"F1-Score:  {f1 * 100:.2f}%")
    print(f"ROC-AUC:   {roc_auc * 100:.2f}%\n")

    print("Confusion Matrix:")
    print(f"  [TN: {cm[0][0]:<5} | FP: {cm[0][1]:<5}]")
    print(f"  [FN: {cm[1][0]:<5} | TP: {cm[1][1]:<5}]\n")

    print("Classification Report:")
    print(classification_report(y_test, y_pred, target_names=["Real Job (0)", "Fake Job (1)"]))

    # Save artifacts
    print(f"[*] Saving model to: {MODEL_PATH}")
    joblib.dump(model, MODEL_PATH)

    print(f"[*] Saving TF-IDF vectorizer to: {TFIDF_PATH}")
    joblib.dump(tfidf, TFIDF_PATH)

    # Extract top fraud indicators
    feature_names = list(tfidf.get_feature_names_out()) + [
        "has_company_logo",
        "has_questions",
        "telecommuting",
        "salary_range_present",
    ]
    coefs = model.coef_[0]
    top_fraud_indices = np.argsort(coefs)[-15:][::-1]
    top_real_indices = np.argsort(coefs)[:15]

    print("\n" + "=" * 60)
    print("      TOP 10 STRONGEST FRAUDULENT SIGNAL TERMS")
    print("=" * 60)
    for rank, idx in enumerate(top_fraud_indices[:10], start=1):
        print(f"  {rank:>2}. {feature_names[idx]:<25} (weight: +{coefs[idx]:.4f})")

    print("\n" + "=" * 60)
    print("      TOP 10 STRONGEST LEGITIMATE SIGNAL TERMS")
    print("=" * 60)
    for rank, idx in enumerate(top_real_indices[:10], start=1):
        print(f"  {rank:>2}. {feature_names[idx]:<25} (weight: {coefs[idx]:.4f})")

    print("\n[SUCCESS] Training pipeline completed successfully!")


if __name__ == "__main__":
    train_model()
