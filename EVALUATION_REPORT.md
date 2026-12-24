# Eco Incident Hub — Comparative Evaluation Report

## 1. Research Objective & Context
The research question investigated in this study is:
> *"How can geographic, temporal and textual evidence be combined in a lightweight environmental incident reporting system to identify potentially related reports, explain correlation decisions, and reduce incorrect consolidation through uncertainty-aware human review?"*

This evaluation rigorously compares three candidate correlation strategies against a standardized, labelled evaluation benchmark of **116 report pairs** (72 related ground-truth pairs, 44 unrelated ground-truth pairs).

> **Zero-denominator convention:** When a method makes no positive predictions (TP + FP = 0), precision is defined as 0 rather than left undefined. Consequently, F1-score is also 0 in such cases. This convention ensures all metrics are numeric and comparable, but a precision of 0% under this rule should not be interpreted as measured poor precision — it reflects the absence of any positive predictions to evaluate.

---

## 2. Quantitative Results Comparison

| Evaluation Metric | Baseline A (Text-Only Jaccard) | Baseline B (Multi-Signal Geo-Temporal-Jaccard) | Method C (Multi-Signal Geo-Temporal-TF-IDF) |
| :--- | :---: | :---: | :---: |
| **Precision** | **0.0%** | **97.9%** | **97.9%** |
| **Recall** | **0.0%** | **63.9%** | **65.3%** |
| **F1-Score** | **0.0%** | **77.3%** | **78.3%** |
| **False-Merge Rate (FP / (FP + TN))** | **0.0%** | **2.3%** | **2.3%** |
| **Review Rate (Uncertainty Queue)** | N/A (Binary) | **22.4%** | **21.6%** |
| **True Positives (TP)** | 0 | 46 | 47 |
| **False Positives (FP)** | 0 | 1 | 1 |
| **True Negatives (TN)** | 44 | 43 | 43 |
| **False Negatives (FN)** | 72 | 26 | 25 |
| **Execution Runtime** | 6.33 ms | 7.15 ms | 239.03 ms |

> **False-Merge Rate** is defined as FP / (FP + TN), i.e. the proportion of actually-unrelated pairs that were incorrectly predicted as matches.

---

## 3. Analysis & Key Research Insights

### 3.1 The Failure of Text-Only Correlation (Baseline A)
Baseline A predicted **no matches at all** across all 116 pairs at the configured threshold (Jaccard ≥ 0.35). It produced **0 true positives** and **0 false positives**, resulting in **72 false negatives** out of 72 related ground-truth pairs.
- **Precision and F1-Score are reported as 0.0%** under the convention that when no positive predictions are made (TP + FP = 0), precision is defined as 0 rather than left undefined. The same convention applies to F1-Score.
- **Cause:** Environmental incident reports from different eyewitnesses use diverse vocabulary to describe the same event. Synonyms, paraphrases and domain jargon (*"oily sheen"* vs *"fuel residue"*, *"shoreline"* vs *"surf zone"*) produce near-zero token overlap, keeping Jaccard similarity well below the 0.35 threshold.
- **Result:** Text-only similarity at this threshold is unable to identify any genuinely related reports. It avoids false merges (0.0% false-merge rate) only by failing to merge anything at all — a trivially achievable but operationally useless outcome.

### 3.2 Impact of Geo-Temporal Gating & Multi-Signal Weighting (Baseline B)
Baseline B demonstrates the power of physical constraints:
- **Precision Reaches 97.9%** (46 TP, 1 FP): Associations recommended by Baseline B are highly trustworthy.
- **False-Merge Rate of 2.3%**: The strict 10 km radius and 48-hour temporal envelope eliminate virtually all cross-city and cross-week false associations.
- **Recall of 63.9%**: 26 related pairs are not automatically matched, but 26 of these are routed to human review rather than silently rejected.
- **Uncertainty-Aware Review:** 22.4% of all pairs with borderline scores ($0.50 \le C < 0.65$) or conflicting categories are flagged for human inspection rather than forced into automated merging.

### 3.3 TF-IDF Cosine Similarity vs. Jaccard (Method C)
- Method C provides a refined continuous cosine metric weighting terms by inverse document frequency.
- It delivers an F1-Score of **78.3%** (Precision: 97.9%, Recall: 65.3%) with a False-Merge Rate of **2.3%**.
- Compared to Baseline B, Method C recovers 1 additional true positive(s) while maintaining the same false-positive count.
- For lightweight, pure-database server-side mini-projects, Baseline B (Jaccard) achieves near-identical precision with lower algorithmic overhead (7.15 ms vs 239.03 ms).

---

## 4. Failure Mode Case Studies

### Case Study 1: Vocabulary Divergence Causes Total Recall Failure (Baseline A False Negative)
- **Pair:** PAIR-001 (Category: Same Event (True Match))
- **Ground Truth:** RELATED (same environmental event).
- **Baseline A Result:** False Negative (Jaccard = 0.0000, below threshold 0.35) → MISSED.
- **Root Cause:** False Negative (Paraphrase with low token overlap).
- **Lesson:** Text-only token overlap fails when different observers describe the same event using different vocabulary. Geographic and temporal evidence is essential to bridge the vocabulary gap.

### Case Study 2: Borderline Multi-Signal Score Routed to Human Review (False Negative in Strict Mode)
- **Pair:** PAIR-002 (Category: Same Event (True Match))
- **Ground Truth:** RELATED (same environmental event).
- **Multi-Signal Result:** Score = 0.6311, Decision = `needs_review`.
- **Classification:** False Negative under strict automated matching (score 0.63 falls within the review range [0.50, 0.65), so it is not counted as a suggested_match).
- **Reason:** Candidate flagged for review: evidence score (0.63) is borderline within review range [0.5, 0.65).
- **Lesson:** The uncertainty-aware review queue correctly identifies this as an ambiguous case requiring human judgement rather than forcing an incorrect automated rejection. If a human reviewer confirms the association, the effective recall would improve.

---

## 5. Limitations & Threats to Validity
1. **Synthetic Dataset Limitation:** The benchmark relies on carefully structured synthetic report pairs rather than official, verified municipal incident reports.
2. **Static Eligibility Boundaries:** The 10 km radius and 48-hour window are empirical heuristic approximations. Fast-moving water currents or slow-developing subterranean leaks may not fit uniform Euclidean/temporal decays.
3. **Absence of Environmental Causation:** The system establishes observational correlation, not legal or chemical proof of environmental causation.
4. **Zero-Denominator Convention:** Precision and F1-Score for methods that produce no positive predictions are reported as 0% by convention, not as undefined. This convention is consistent across all methods but should be interpreted with care.
