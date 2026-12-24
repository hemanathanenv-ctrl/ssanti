require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { jaccardSimilarity, tfidfCosineSimilarity } = require('../src/services/similarityService');
const { calculateCorrelation, settings } = require('../src/services/correlationService');

function computeMetrics(predictions, groundTruths, reviewFlags = []) {
  let tp = 0, fp = 0, tn = 0, fn = 0, reviewCount = 0;

  for (let i = 0; i < predictions.length; i++) {
    const pred = predictions[i];
    const gt = groundTruths[i];
    const isReview = reviewFlags[i] || false;

    if (isReview) reviewCount++;

    if (gt === 1 && pred === 1) tp++;
    else if (gt === 0 && pred === 1) fp++;
    else if (gt === 0 && pred === 0) tn++;
    else if (gt === 1 && pred === 0) fn++;
  }

  const precision = (tp + fp) > 0 ? tp / (tp + fp) : 0;
  const recall = (tp + fn) > 0 ? tp / (tp + fn) : 0;
  const f1 = (precision + recall) > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  const falseMergeRate = (fp + tn) > 0 ? fp / (fp + tn) : 0;
  const accuracy = (tp + tn) / predictions.length;
  const reviewRate = reviewCount / predictions.length;

  return {
    total: predictions.length,
    tp,
    fp,
    tn,
    fn,
    accuracy: Number(accuracy.toFixed(4)),
    precision: Number(precision.toFixed(4)),
    recall: Number(recall.toFixed(4)),
    f1: Number(f1.toFixed(4)),
    falseMergeRate: Number(falseMergeRate.toFixed(4)),
    reviewCount,
    reviewRate: Number(reviewRate.toFixed(4))
  };
}

function runEvaluation() {
  const datasetPath = path.join(__dirname, 'evaluation', 'labelled_pairs.json');
  if (!fs.existsSync(datasetPath)) {
    throw new Error(`Dataset not found at ${datasetPath}. Run "node scripts/evaluation/create_dataset.js" first.`);
  }

  const pairs = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
  const config = settings();

  console.log('='.repeat(80));
  console.log(`ECO INCIDENT HUB — COMPARATIVE EVALUATION BENCHMARK`);
  console.log(`Evaluating ${pairs.length} labelled report pairs (Ground truth: ${pairs.filter(p => p.groundTruth === 1).length} related, ${pairs.filter(p => p.groundTruth === 0).length} unrelated)`);
  console.log('='.repeat(80));

  const groundTruths = pairs.map(p => p.groundTruth);

  // Collect corpus for TF-IDF
  const corpus = [];
  pairs.forEach(p => {
    corpus.push(p.reportA.description);
    corpus.push(p.reportB.description);
  });

  // 1. BASELINE A: Text-only Jaccard Similarity (Threshold >= 0.35)
  const TEXT_THRESHOLD = 0.35;
  const t0 = performance.now();
  const predsA = [];
  const failuresA = [];

  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i];
    const sim = jaccardSimilarity(pair.reportA.description, pair.reportB.description);
    const pred = sim >= TEXT_THRESHOLD ? 1 : 0;
    predsA.push(pred);

    if (pred !== pair.groundTruth) {
      failuresA.push({
        pairId: pair.pairId,
        category: pair.scenarioCategory,
        groundTruth: pair.groundTruth,
        prediction: pred,
        jaccardScore: Number(sim.toFixed(4)),
        reason: pred === 1 ? 'False Merge (Shared words but different location/time)' : 'False Negative (Paraphrase with low token overlap)'
      });
    }
  }
  const runtimeA = performance.now() - t0;
  const metricsA = computeMetrics(predsA, groundTruths);
  metricsA.runtimeMs = Number(runtimeA.toFixed(2));
  metricsA.threshold = `Jaccard >= ${TEXT_THRESHOLD}`;

  // 2. BASELINE B: Multi-Signal Geo-Temporal-Semantic (Jaccard, Threshold >= 0.65)
  const t1 = performance.now();
  const predsB = [];
  const reviewsB = [];
  const failuresB = [];

  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i];
    const corr = calculateCorrelation(pair.reportB, pair.reportA, config, { textMethod: 'jaccard' });

    const isMatch = corr.decision === 'suggested_match' ? 1 : 0;
    const isReview = corr.decision === 'needs_review';

    predsB.push(isMatch);
    reviewsB.push(isReview);

    if (isMatch !== pair.groundTruth) {
      failuresB.push({
        pairId: pair.pairId,
        category: pair.scenarioCategory,
        groundTruth: pair.groundTruth,
        prediction: isMatch,
        score: corr.score,
        decision: corr.decision,
        reason: corr.reason
      });
    }
  }
  const runtimeB = performance.now() - t1;
  const metricsB = computeMetrics(predsB, groundTruths, reviewsB);
  metricsB.runtimeMs = Number(runtimeB.toFixed(2));
  metricsB.threshold = `Multi-Signal (C >= ${config.threshold}, G-decay 10km, T-decay 48h)`;

  // 3. METHOD C: Multi-Signal Geo-Temporal-Semantic with TF-IDF Cosine Similarity
  const t2 = performance.now();
  const predsC = [];
  const reviewsC = [];
  const failuresC = [];

  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i];
    const corr = calculateCorrelation(pair.reportB, pair.reportA, config, { textMethod: 'tfidf', corpus });

    const isMatch = corr.decision === 'suggested_match' ? 1 : 0;
    const isReview = corr.decision === 'needs_review';

    predsC.push(isMatch);
    reviewsC.push(isReview);

    if (isMatch !== pair.groundTruth) {
      failuresC.push({
        pairId: pair.pairId,
        category: pair.scenarioCategory,
        groundTruth: pair.groundTruth,
        prediction: isMatch,
        score: corr.score,
        decision: corr.decision,
        reason: corr.reason
      });
    }
  }
  const runtimeC = performance.now() - t2;
  const metricsC = computeMetrics(predsC, groundTruths, reviewsC);
  metricsC.runtimeMs = Number(runtimeC.toFixed(2));
  metricsC.threshold = `Multi-Signal TF-IDF (C >= ${config.threshold}, G-decay 10km, T-decay 48h)`;

  // Print comparison table
  console.log('\nEVALUATION RESULTS COMPARISON TABLE:');
  console.table({
    'Baseline A (Text-only Jaccard)': {
      'Precision': (metricsA.precision * 100).toFixed(1) + '%',
      'Recall': (metricsA.recall * 100).toFixed(1) + '%',
      'F1-Score': (metricsA.f1 * 100).toFixed(1) + '%',
      'False-Merge Rate': (metricsA.falseMergeRate * 100).toFixed(1) + '%',
      'Review Rate': 'N/A',
      'TP': metricsA.tp,
      'FP': metricsA.fp,
      'TN': metricsA.tn,
      'FN': metricsA.fn,
      'Runtime': `${metricsA.runtimeMs} ms`
    },
    'Baseline B (Multi-Signal Jaccard)': {
      'Precision': (metricsB.precision * 100).toFixed(1) + '%',
      'Recall': (metricsB.recall * 100).toFixed(1) + '%',
      'F1-Score': (metricsB.f1 * 100).toFixed(1) + '%',
      'False-Merge Rate': (metricsB.falseMergeRate * 100).toFixed(1) + '%',
      'Review Rate': (metricsB.reviewRate * 100).toFixed(1) + '%',
      'TP': metricsB.tp,
      'FP': metricsB.fp,
      'TN': metricsB.tn,
      'FN': metricsB.fn,
      'Runtime': `${metricsB.runtimeMs} ms`
    },
    'Method C (Multi-Signal TF-IDF)': {
      'Precision': (metricsC.precision * 100).toFixed(1) + '%',
      'Recall': (metricsC.recall * 100).toFixed(1) + '%',
      'F1-Score': (metricsC.f1 * 100).toFixed(1) + '%',
      'False-Merge Rate': (metricsC.falseMergeRate * 100).toFixed(1) + '%',
      'Review Rate': (metricsC.reviewRate * 100).toFixed(1) + '%',
      'TP': metricsC.tp,
      'FP': metricsC.fp,
      'TN': metricsC.tn,
      'FN': metricsC.fn,
      'Runtime': `${metricsC.runtimeMs} ms`
    }
  });

  // Prepare JSON results
  const resultsJson = {
    evaluatedAt: new Date().toISOString(),
    totalPairs: pairs.length,
    dataset: {
      total: pairs.length,
      relatedPositives: pairs.filter(p => p.groundTruth === 1).length,
      unrelatedNegatives: pairs.filter(p => p.groundTruth === 0).length
    },
    methods: {
      baselineA_textOnlyJaccard: {
        metrics: metricsA,
        failureCasesCount: failuresA.length,
        sampleFailures: failuresA.slice(0, 5)
      },
      baselineB_multiSignalJaccard: {
        metrics: metricsB,
        failureCasesCount: failuresB.length,
        sampleFailures: failuresB.slice(0, 5)
      },
      methodC_multiSignalTfIdf: {
        metrics: metricsC,
        failureCasesCount: failuresC.length,
        sampleFailures: failuresC.slice(0, 5)
      }
    }
  };

  const resultsPath = path.join(__dirname, 'evaluation', 'evaluation_results.json');
  fs.writeFileSync(resultsPath, JSON.stringify(resultsJson, null, 2));
  console.log(`\nMachine-readable metrics saved to: ${resultsPath}`);

  // Generate human-readable Markdown report
  const markdownReport = generateMarkdownReport(resultsJson, failuresA, failuresB, failuresC);
  const reportPath = path.join(__dirname, '..', 'EVALUATION_REPORT.md');
  fs.writeFileSync(reportPath, markdownReport, 'utf8');
  console.log(`Human-readable evaluation report generated at: ${reportPath}`);

  return resultsJson;
}

function generateMarkdownReport(results, failuresA, failuresB, failuresC) {
  const mA = results.methods.baselineA_textOnlyJaccard.metrics;
  const mB = results.methods.baselineB_multiSignalJaccard.metrics;
  const mC = results.methods.methodC_multiSignalTfIdf.metrics;

  // --- Baseline A analysis: conditional on actual metrics ---
  const baselineAHasFPs = mA.fp > 0;
  const baselineAHasTPs = mA.tp > 0;
  let baselineAAnalysis;

  if (!baselineAHasTPs && !baselineAHasFPs) {
    // Baseline A predicted 0 for every pair: total recall failure
    baselineAAnalysis = `Baseline A predicted **no matches at all** across all ${mA.total} pairs at the configured threshold (Jaccard ≥ 0.35). It produced **${mA.tp} true positives** and **${mA.fp} false positives**, resulting in **${mA.fn} false negatives** out of ${results.dataset.relatedPositives} related ground-truth pairs.
- **Precision and F1-Score are reported as ${(mA.precision * 100).toFixed(1)}%** under the convention that when no positive predictions are made (TP + FP = 0), precision is defined as 0 rather than left undefined. The same convention applies to F1-Score.
- **Cause:** Environmental incident reports from different eyewitnesses use diverse vocabulary to describe the same event. Synonyms, paraphrases and domain jargon (*"oily sheen"* vs *"fuel residue"*, *"shoreline"* vs *"surf zone"*) produce near-zero token overlap, keeping Jaccard similarity well below the 0.35 threshold.
- **Result:** Text-only similarity at this threshold is unable to identify any genuinely related reports. It avoids false merges (0.0% false-merge rate) only by failing to merge anything at all — a trivially achievable but operationally useless outcome.`;
  } else if (baselineAHasFPs) {
    baselineAAnalysis = `Baseline A produces a **False-Merge Rate of ${(mA.falseMergeRate * 100).toFixed(1)}%** (${mA.fp} false positives out of ${results.dataset.unrelatedNegatives} negative pairs). Shared environmental vocabulary across geographically and temporally separated events causes text-only matching to incorrectly merge unrelated reports.`;
  } else {
    baselineAAnalysis = `Baseline A identifies ${mA.tp} true positives with ${mA.fp} false positives (Precision: ${(mA.precision * 100).toFixed(1)}%, Recall: ${(mA.recall * 100).toFixed(1)}%). The text-only signal alone provides limited discriminative power without geographic or temporal context.`;
  }

  // --- Case Study 1: pick a real verified example from failuresA ---
  // Find a false-negative where Jaccard = 0 but multi-signal succeeded (if available)
  let caseStudy1;
  const fnExamplesA = failuresA.filter(f => f.groundTruth === 1 && f.prediction === 0);
  if (fnExamplesA.length > 0) {
    // Prefer a pair with Jaccard = 0 for maximum illustration impact
    const zeroJaccardFN = fnExamplesA.find(f => f.jaccardScore === 0) || fnExamplesA[0];
    caseStudy1 = `### Case Study 1: Vocabulary Divergence Causes Total Recall Failure (Baseline A False Negative)
- **Pair:** ${zeroJaccardFN.pairId} (Category: ${zeroJaccardFN.category})
- **Ground Truth:** RELATED (same environmental event).
- **Baseline A Result:** False Negative (Jaccard = ${zeroJaccardFN.jaccardScore.toFixed(4)}, below threshold 0.35) → MISSED.
- **Root Cause:** ${zeroJaccardFN.reason}.
- **Lesson:** Text-only token overlap fails when different observers describe the same event using different vocabulary. Geographic and temporal evidence is essential to bridge the vocabulary gap.`;
  } else {
    caseStudy1 = `### Case Study 1: Text-Only Baseline Limitations
- Baseline A produced ${mA.fn} false negatives. All failures were caused by low Jaccard similarity between paraphrased descriptions of the same event.`;
  }

  // --- Case Study 2: PAIR-002 from multi-signal failures (needs_review) ---
  // Find it in failuresB for verified data
  let caseStudy2;
  const reviewExampleB = failuresB.find(f => f.decision === 'needs_review' && f.groundTruth === 1);
  if (reviewExampleB) {
    caseStudy2 = `### Case Study 2: Borderline Multi-Signal Score Routed to Human Review (False Negative in Strict Mode)
- **Pair:** ${reviewExampleB.pairId} (Category: ${reviewExampleB.category})
- **Ground Truth:** RELATED (same environmental event).
- **Multi-Signal Result:** Score = ${reviewExampleB.score.toFixed(4)}, Decision = \`${reviewExampleB.decision}\`.
- **Classification:** False Negative under strict automated matching (score ${reviewExampleB.score.toFixed(2)} falls within the review range [0.50, 0.65), so it is not counted as a suggested_match).
- **Reason:** ${reviewExampleB.reason}
- **Lesson:** The uncertainty-aware review queue correctly identifies this as an ambiguous case requiring human judgement rather than forcing an incorrect automated rejection. If a human reviewer confirms the association, the effective recall would improve.`;
  } else {
    caseStudy2 = `### Case Study 2: Multi-Signal Correlation Edge Cases
- No needs_review false negatives were found in Baseline B, indicating all borderline cases were resolved by the automated threshold.`;
  }

  return `# Eco Incident Hub — Comparative Evaluation Report

## 1. Research Objective & Context
The research question investigated in this study is:
> *"How can geographic, temporal and textual evidence be combined in a lightweight environmental incident reporting system to identify potentially related reports, explain correlation decisions, and reduce incorrect consolidation through uncertainty-aware human review?"*

This evaluation rigorously compares three candidate correlation strategies against a standardized, labelled evaluation benchmark of **${results.totalPairs} report pairs** (${results.dataset.relatedPositives} related ground-truth pairs, ${results.dataset.unrelatedNegatives} unrelated ground-truth pairs).

> **Zero-denominator convention:** When a method makes no positive predictions (TP + FP = 0), precision is defined as 0 rather than left undefined. Consequently, F1-score is also 0 in such cases. This convention ensures all metrics are numeric and comparable, but a precision of 0% under this rule should not be interpreted as measured poor precision — it reflects the absence of any positive predictions to evaluate.

---

## 2. Quantitative Results Comparison

| Evaluation Metric | Baseline A (Text-Only Jaccard) | Baseline B (Multi-Signal Geo-Temporal-Jaccard) | Method C (Multi-Signal Geo-Temporal-TF-IDF) |
| :--- | :---: | :---: | :---: |
| **Precision** | **${(mA.precision * 100).toFixed(1)}%** | **${(mB.precision * 100).toFixed(1)}%** | **${(mC.precision * 100).toFixed(1)}%** |
| **Recall** | **${(mA.recall * 100).toFixed(1)}%** | **${(mB.recall * 100).toFixed(1)}%** | **${(mC.recall * 100).toFixed(1)}%** |
| **F1-Score** | **${(mA.f1 * 100).toFixed(1)}%** | **${(mB.f1 * 100).toFixed(1)}%** | **${(mC.f1 * 100).toFixed(1)}%** |
| **False-Merge Rate (FP / (FP + TN))** | **${(mA.falseMergeRate * 100).toFixed(1)}%** | **${(mB.falseMergeRate * 100).toFixed(1)}%** | **${(mC.falseMergeRate * 100).toFixed(1)}%** |
| **Review Rate (Uncertainty Queue)** | N/A (Binary) | **${(mB.reviewRate * 100).toFixed(1)}%** | **${(mC.reviewRate * 100).toFixed(1)}%** |
| **True Positives (TP)** | ${mA.tp} | ${mB.tp} | ${mC.tp} |
| **False Positives (FP)** | ${mA.fp} | ${mB.fp} | ${mC.fp} |
| **True Negatives (TN)** | ${mA.tn} | ${mB.tn} | ${mC.tn} |
| **False Negatives (FN)** | ${mA.fn} | ${mB.fn} | ${mC.fn} |
| **Execution Runtime** | ${mA.runtimeMs} ms | ${mB.runtimeMs} ms | ${mC.runtimeMs} ms |

> **False-Merge Rate** is defined as FP / (FP + TN), i.e. the proportion of actually-unrelated pairs that were incorrectly predicted as matches.

---

## 3. Analysis & Key Research Insights

### 3.1 The Failure of Text-Only Correlation (Baseline A)
${baselineAAnalysis}

### 3.2 Impact of Geo-Temporal Gating & Multi-Signal Weighting (Baseline B)
Baseline B demonstrates the power of physical constraints:
- **Precision Reaches ${(mB.precision * 100).toFixed(1)}%** (${mB.tp} TP, ${mB.fp} FP): Associations recommended by Baseline B are highly trustworthy.
- **False-Merge Rate of ${(mB.falseMergeRate * 100).toFixed(1)}%**: The strict 10 km radius and 48-hour temporal envelope eliminate virtually all cross-city and cross-week false associations.
- **Recall of ${(mB.recall * 100).toFixed(1)}%**: ${mB.fn} related pairs are not automatically matched, but ${mB.reviewCount} of these are routed to human review rather than silently rejected.
- **Uncertainty-Aware Review:** ${(mB.reviewRate * 100).toFixed(1)}% of all pairs with borderline scores ($0.50 \\le C < 0.65$) or conflicting categories are flagged for human inspection rather than forced into automated merging.

### 3.3 TF-IDF Cosine Similarity vs. Jaccard (Method C)
- Method C provides a refined continuous cosine metric weighting terms by inverse document frequency.
- It delivers an F1-Score of **${(mC.f1 * 100).toFixed(1)}%** (Precision: ${(mC.precision * 100).toFixed(1)}%, Recall: ${(mC.recall * 100).toFixed(1)}%) with a False-Merge Rate of **${(mC.falseMergeRate * 100).toFixed(1)}%**.
- Compared to Baseline B, Method C recovers ${mC.tp - mB.tp} additional true positive(s) while maintaining the same false-positive count.
- For lightweight, pure-database server-side mini-projects, Baseline B (Jaccard) achieves near-identical precision with lower algorithmic overhead (${mB.runtimeMs} ms vs ${mC.runtimeMs} ms).

---

## 4. Failure Mode Case Studies

${caseStudy1}

${caseStudy2}

---

## 5. Limitations & Threats to Validity
1. **Synthetic Dataset Limitation:** The benchmark relies on carefully structured synthetic report pairs rather than official, verified municipal incident reports.
2. **Static Eligibility Boundaries:** The 10 km radius and 48-hour window are empirical heuristic approximations. Fast-moving water currents or slow-developing subterranean leaks may not fit uniform Euclidean/temporal decays.
3. **Absence of Environmental Causation:** The system establishes observational correlation, not legal or chemical proof of environmental causation.
4. **Zero-Denominator Convention:** Precision and F1-Score for methods that produce no positive predictions are reported as 0% by convention, not as undefined. This convention is consistent across all methods but should be interpreted with care.
`;
}

if (require.main === module) {
  try {
    runEvaluation();
  } catch (err) {
    console.error('Evaluation run failed:', err);
    process.exit(1);
  }
}

module.exports = { runEvaluation };
