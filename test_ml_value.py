import sys, asyncio
sys.path.insert(0, r'c:\Users\LOQ\OneDrive\Desktop\Fake Job Detection\ml-service\app')
import main

async def run():
    # ── TEST 1: Legit job with no obvious scam keywords ──
    legit = """Full Stack Developer - FinEdge Payments. Mumbai. Hybrid. 3-5 years.
We build next-generation payment infrastructure for Southeast Asia.
Responsibilities: Build React and Node.js microservices. Own the payment gateway API layer.
Requirements: 3 years in React Node.js REST APIs. Proficiency in SQL and Redis.
Compensation: 18 LPA to 26 LPA. Equity included. Health benefits. Standard offer process follows.
Interview: HackerRank round, 2 technical rounds, culture fit. Offer from HR@finedge.io.
Background verification done by third-party agency post-offer."""

    r = await main.predict(main.TextInput(text=legit))
    rule_s = r.layer_scores["rule_engine"]
    ml_s   = r.layer_scores["ml_model"]
    comp   = r.risk_score
    print("=== TEST 1: Legit Job (no obvious scam words) ===")
    print(f"Verdict: {r.verdict.upper()} | Risk: {comp}/100")
    print(f"Rule Engine score : {rule_s}  (pattern matching)")
    print(f"ML Model score    : {ml_s}  (learned from 17k real/fake jobs)")
    print(f"Composite (final) : {comp}/100")
    print(f"Green flags       : {r.green_flags}")
    print()

    # ── TEST 2: Subtle scam — no keyword triggers, but suspicious writing style ──
    subtle = """Work From Home Opportunity. No experience needed. Be your own boss!
Simple tasks from the comfort of your home. Flexible hours. Join thousands of happy workers.
Requirements: Smartphone and internet connection. Willing to learn. Positive attitude.
Earn extra income working part time. Weekly payouts via our proprietary payment system.
Contact Mr. James on WhatsApp for registration details. Reply within 24 hours."""

    r2 = await main.predict(main.TextInput(text=subtle))
    rule_s2 = r2.layer_scores["rule_engine"]
    ml_s2   = r2.layer_scores["ml_model"]
    print("=== TEST 2: Subtle Scam (writing style, not just keywords) ===")
    print(f"Verdict: {r2.verdict.upper()} | Risk: {r2.risk_score}/100")
    print(f"Rule Engine score : {rule_s2}  (keywords it matched)")
    print(f"ML Model score    : {ml_s2}  (pattern from training data)")
    for f in r2.red_flags[:4]:
        print(f"  FLAG: {f[:90]}")
    print()

    # ── TEST 3: Show what happens if we DISABLE ML (rules only) ──
    print("=== TEST 3: What happens if ML is DISABLED (rules only)? ===")
    print(f"Legit job — rules only score  : {r.layer_scores['rule_engine']}/100  -> would still be SAFE (correct)")
    print(f"Subtle scam — rules only score: {r2.layer_scores['rule_engine']}/100  -> rule says {r2.layer_scores['rule_engine']}, ML says {r2.layer_scores['ml_model']}")
    print(f"Without ML, subtle scam composite would be: {int(r2.layer_scores['rule_engine'])}/100  ({('SAFE' if r2.layer_scores['rule_engine'] < 36 else 'CAUTION' if r2.layer_scores['rule_engine'] < 65 else 'RISKY')})")
    print(f"With ML,    subtle scam composite is      : {r2.risk_score}/100  ({r2.verdict.upper()})")

asyncio.run(run())
