# Phase 3 Independent Audit

**Audit date:** 2026-12-08  
**Audit scope:** completed Phase 3 Stage 2 implementation, saved experiment outputs, and the generated experimental report  
**Mode:** read-only with respect to implementation, data, methodology, and saved outputs  
**Reproduction mode:** Experiments 3, 4, and 5 and the report generator were re-run into temporary directories outside the repository for comparison

**Overall verdict**

- **Core temporal pipeline, scoring, metrics, tie handling, and saved outputs: PASS.**
- **Experimental report as written: FAIL for accuracy of percentage-K tables and two metric definitions.**
- **Scientific bottom line: conditionally supported after the reporting corrections below.**
- **Final recommendation: not acceptable as-is; acceptable after the required report corrections.** The primary K=100 null/mixed conclusion remains supported.

---

## 1. Evidence inspected

### 1.1 Implementation

| File | Purpose |
|---|---|
| `research/temporal/temporal_splitter.py` | Exact half-open windows, origins, masks, chronological and leakage assertions |
| `research/temporal/frequency_scorer.py` | Historical frequency |
| `research/temporal/recency_scorer.py` | Exponential recency and half-life conversion |
| `research/temporal/risk_scorer.py` | Historical-max normalization and convex combination |
| `research/temporal/future_label_generator.py` | Strict future-label interval counting |
| `research/temporal/temporal_metrics.py` | Precision, Recall, IncidentCapture, NDCG, lift, lexical and tie-aware evaluation |
| `research/temporal/ranking_evaluator.py` | Universes, K specifications, lift rows, aggregation, paired differences |
| `research/temporal/experiment_core.py` | Shared contexts, model configurations, validation-only selection, gain sensitivity |
| `research/temporal/feasibility_audit.py` | Cleaned-data loading, feasibility diagnostics |
| `research/experiments/exp3_frequency_vs_recency.py` | Experiment 3 runner and score-vector writer |
| `research/experiments/exp4_temporal_sensitivity.py` | Experiment 4 runner |
| `research/experiments/exp5_duplicate_sensitivity.py` | Experiment 5 runner |
| `research/experiments/build_phase3_report.py` | Report generator from saved outputs |
| `research/data_foundation/cleaner.py` | Burst-duplicate flag construction |

### 1.2 Reports and outputs

| Path | Content |
|---|---|
| `research/reports/phase3_experimental_report.md` | Report under audit |
| `research/reports/phase3_feasibility_report.md` | Approved protocol |
| `research/results/temporal/exp3/` | Selection, per-window metrics, aggregates, paired summaries, ties, gain sensitivity, 88 score files |
| `research/results/temporal/exp4/` | Observation, horizon, half-life, weight, and origin-offset sensitivity outputs |
| `research/results/temporal/exp5/` | Duplicate-variant metrics, deltas, agreement, and top-cell changes |
| `research/results/temporal/feasibility/` | Feasibility summary and primary window boundaries |
| `research/data/nyc311/cleaned/nyc311_cleaned.csv` | 10,000-record source extract |
| `research/results/spatial/unified_tessellation_scores.csv` | Immutable 9,024-cell frame |

### 1.3 Tests

`python -m pytest research/tests -q` produced **78 passed, 2 warnings** (pre-existing pandas `numexpr`/`bottleneck` version warnings only).

---

## 2. Findings summary

| Area | Result | Summary |
|---|---|---|
| Temporal splitting and UTC boundaries | **PASS** | Exact approved origins, half-open intervals, no label overlap |
| Data isolation and leakage | **PASS** with a **WARNING** | No test-label leakage found; one report safeguard statement is inaccurate |
| Scoring mathematics | **PASS** | Frequency, recency, normalization, and combined scores reconstruct within CSV precision |
| Evaluation metric computation | **PASS** | Precision, Recall, IncidentCapture, NDCG, lifts, aggregates, and paired deltas recompute correctly |
| Metric definitions in the report | **FAIL** | `Recall_all` and `IncidentCapture` are described with incorrect denominators |
| Percentage-K reporting | **FAIL** | Report uses one realized-K subgroup, not the four-window mean |
| Tie handling | **PASS** | Seed-42, 100-permutation expected metrics independently reproduced |
| Experiment coverage | **WARNING** | Primary experiments complete; normalization sensitivity missing and some reporting scopes unclear |
| Output reproducibility | **PASS** | Re-run CSVs and 88 score files matched exactly; report hash matched exactly |
| Research claim support | **WARNING** | Headline K=100 claims supported; percentage-K claims and one generalization are not |

---

## 3. Temporal splitting and UTC boundaries — PASS

### 3.1 Exact primary windows

The implementation reproduces the approved design:

| Split | Origin (UTC) | History start | History end | Label end |
|---|---|---|---|---|
| validation | 2026-04-04 | 2026-03-21 | 2026-04-04 | 2026-04-06 |
| validation | 2026-04-06 | 2026-03-23 | 2026-04-06 | 2026-04-08 |
| validation | 2026-04-08 | 2026-03-25 | 2026-04-08 | 2026-04-10 |
| validation | 2026-04-10 | 2026-03-27 | 2026-04-10 | 2026-04-12 |
| test | 2026-04-12 | 2026-03-29 | 2026-04-12 | 2026-04-14 |
| test | 2026-04-14 | 2026-03-31 | 2026-04-14 | 2026-04-16 |
| test | 2026-04-16 | 2026-04-02 | 2026-04-16 | 2026-04-18 |
| test | 2026-04-18 | 2026-04-04 | 2026-04-18 | 2026-04-20 |

Checks performed against the cleaned data:

- History mask is `[origin - 14 d, origin)`.
- Label mask is `[origin, origin + 2 d)`.
- For every window, the latest history timestamp is strictly before the origin and the earliest label timestamp is at or after the origin.
- All eight label intervals are contiguous and non-overlapping; validation ends where test begins.
- `dt` is timezone-aware UTC; origins are UTC-aware; no local-time conversion enters the window masks.
- Data coverage is sufficient for the final test label interval: the extract extends to `2026-04-21 04:46:05 UTC`.

### 3.2 Experiment 4 windows

All nine Experiment 4 designs were checked from `exp4_summary.json`:

- 12, 10, 8, and 5 windows for the 7, 10, 14, and 21-day observation designs.
- 17, 8, 5, and 2 windows for the 1, 2, 3, and 7-day horizon designs.
- 8 windows for the origin-offset design.
- **75 total window evaluations.**
- No label overlap within any design; history ends exactly at every origin.

The observation-window and horizon designs use a stride equal to their horizon, so longer horizons do not create overlapping labels. This is consistent with the protocol.

**Result: PASS.**

---

## 4. Data isolation and leakage — PASS with one WARNING

### 4.1 Data variant isolation

- Primary variant excludes the 232 flagged burst records, leaving 9,768 records.
- The `is_burst_duplicate` column is preserved; filtering is explicit.
- Experiment 5 all-records variant uses all 10,000 records for both history and labels.
- No mixed variant use was found in Experiments 3 or 5.

Burst flags are constructed chronologically in `cleaner.py`: a record is flagged when it follows a prior record at the same rounded location and complaint type within the burst window. The flag for a record therefore depends on prior records, not future records. I found no evidence that duplicate filtering uses test-period outcomes.

### 4.2 Score computation excludes future rows

- `build_context` restricts scoring to `window.history_mask(data)`.
- `frequency_scores` and `recency_scores` assert that all input timestamps are strictly before the origin.
- Labels are generated separately from `window.label_mask(data)`.
- `frequency_scores` and `recency_scores` are not passed future rows.

I reconstructed all 88 saved score files from the cleaned data using only history rows:

| Quantity | Maximum absolute difference vs saved CSV |
|---|---:|
| Frequency | 0 |
| Recency | 4.9999e-09 |
| Frequency normalized | 4.9180e-09 |
| Recency normalized | 4.9999e-09 |
| Combined score | 4.99996e-09 |
| Future count | 0 |

The small differences are the expected consequence of CSV `float_format="%.8f"`; no substantive discrepancy was found.

### 4.3 Test-label use

Test labels are used only for test metric computation, gain sensitivity, tie diagnostics, and Experiment 5 outputs. They are not passed to `select_parameters`, and selection values are exactly reproducible from `validation_per_window_metrics.csv`.

### 4.4 WARNING: inaccurate report claim about test-context timing

`research/reports/phase3_experimental_report.md` §3.2 states:

> “test contexts are built after selection is frozen.”

In `research/experiments/exp3_frequency_vs_recency.py`:

- `validation_contexts` and `test_contexts` are both built at lines 124–131.
- `select_parameters` is called later, at line 148.

The test contexts contain test labels and scores, although the selection function receives only `validation_table`. Thus there is **no observed selection leakage**, but the report’s implementation description is false.

**Required correction:** either construct `test_contexts` after `select_parameters` returns, or reword the safeguard to “test metrics are computed only after selection is frozen.” The former is the stronger implementation; the latter is sufficient for the current code because selection never receives test rows.

**Core result: PASS. Report wording: WARNING.**

---

## 5. Scoring mathematics — PASS

### 5.1 Frequency

`frequency_scores` counts rows per cell in the history interval and reindexes the full 9,024-cell tessellation with zero fill. The reconstruction matched saved frequency columns exactly.

### 5.2 Recency

The implementation uses

\[
R_i(t)=\sum_{j \in \text{history}(i)} \exp\left(-\frac{\ln 2}{H}\,\text{age}_j\right)
\]

with age in days. The half-life convention is correct: the weight is exactly 0.5 at age `H`. The reconstruction matched saved recency columns to within CSV precision for half-lives 1, 3, 7, and 14 days.

### 5.3 Normalization

Both frequency and recency are divided by their historical maximum over all 9,024 cells:

\[
F^{norm}_i=F_i/\max_j F_j,\qquad R^{norm}_i=R_i/\max_j R_j.
\]

Zero maxima map to all-zero vectors. Zero-history cells remain zero. Saved `frequency_norm`, `recency_norm`, and `score` columns reconstruct correctly. In the test windows there are 7,542 zero-history cells and roughly 1,464–1,482 eligible cells, so zero handling is material and was exercised.

### 5.4 Combined score

The combined score is

\[
S_i=\alpha F^{norm}_i+(1-\alpha)R^{norm}_i,
\]

with \(\alpha\) as the frequency weight. Pure frequency is \(\alpha=1\); pure recency is \(\alpha=0\). The reconstruction matched all 88 score files.

**Result: PASS. No scoring formula, normalization, zero-cell, or half-life error was found.**

---

## 6. Evaluation metric computation — PASS, with report-definition errors

### 6.1 Independent recomputation

I independently reimplemented the five base metrics and the tie permutation procedure and compared them to saved test outputs:

| Output | Rows checked | Result |
|---|---:|---|
| Base metrics in `test_per_window_metrics.csv` | 2,600 | 0 mismatches at 1e-9 |
| Lift rows in `test_per_window_metrics.csv` | 2,080 | Maximum absolute error 4.62e-14 |
| Test aggregate metrics | 1,440 | Maximum numerical error about 3.6e-15 |
| Validation aggregate metrics | 5,202 | Maximum numerical error about 7.1e-15 |
| Test paired differences | 3,744 | Maximum absolute error about 7.5e-15 |
| Test paired summaries | 1,152 | Maximum numerical error about 1.3e-15 |
| Gain-sensitivity NDCG | 780 | 0 mismatches at 1e-9 |

The metric formulas are correct as implemented:

- **Precision@K** = future-positive top-K count / K.
- **Recall_all@K** = future-positive top-K count / all future-positive cells across the 9,024-cell frame.
- **Recall_eligible@K** = future-positive top-K count / future-positive eligible cells.
- **IncidentCapture@K** = future reports in top K / all future reports in the ranking universe.
- **NDCG@K** = DCG with `log2(1+y)` and `1/log2(1+rank)` discounts divided by the ideal DCG.
- **Lift** definitions match the feasibility report: precision/base rate, precision/frequency precision, capture/(K/|U|), and capture/frequency capture.

Aggregation uses sample standard deviation (`ddof=1`), and paired differences merge on matching window, universe, K label, tie mode, and metric.

### 6.2 FAIL: `Recall_all` is misdescribed in the report

`research/reports/phase3_experimental_report.md` line 132 says:

> “`Recall_all` uses all 9,024 cells as denominator.”

and line 204 says:

> “Recall with the all-cell denominator (`Recall_all`) ...”

The implementation uses the number of **future-positive cells** across all 9,024 candidate cells, not 9,024 itself:

- `temporal_metrics.py` lines 118–120 divide by `total_pos_all`.
- `ranking_evaluator.py` computes `n_pos_all = (y_all > 0).sum()`.

The feasibility report §6.6 defines the same denominator correctly as \(\sum_{i \in \text{all 9,024 cells}} z_i\). The values in the report (about 0.12 at K=100) are consistent with the positive-cell denominator, not 9,024; a literal 9,024 denominator would produce values near 0.004.

**Required correction:** change both descriptions to “all future-positive cells across the 9,024-cell frame.”

### 6.3 FAIL: `IncidentCapture` is misdescribed in the report

`research/reports/phase3_experimental_report.md` line 218 says:

> “Incident capture (`IncidentCapture`, the fraction of future-positive cells captured by the top K) ...”

The implementation is future-report weighted:

- `temporal_metrics.py` lines 126–130 divide cumulative `future_count` by `y_total_universe`.
- The feasibility report §6.6 defines IncidentCapture as the proportion of all future reports captured, not the proportion of positive cells.

**Required correction:** describe it as “the fraction of future reports captured by the top K.”

### 6.4 FAIL: percentage-K report tables do not use the four-window mean

This is the most material reporting defect.

Eligible-universe percentage K is rounded up per window. The four test windows have different eligible counts, producing different realized K values, for example:

- `pct_2.5` → K = 38, 37, 37, 38
- `pct_5` → K = 75, 74, 74, 75
- `pct_10` → K = 149, 147, 147, 149

`ranking_evaluator.aggregate_metrics` groups by both `k_label` and `k`. Consequently, `test_aggregate_metrics.csv` contains **two rows** for each eligible percentage label, each based on two windows. For example, `pct_2.5` has one row with `k=37, n_windows=2` and one with `k=38, n_windows=2`.

`build_phase3_report.py` uses `_value()` (lines 74–92), which returns `subset[column].iloc[0]`. Because the aggregate is sorted by `k`, the report silently displays the first realized-K subgroup, not a mean over all four test windows. The affected report sections are:

- §4.5: all percentage-K cells in the NDCG, Precision, Recall_all, Recall_eligible, and IncidentCapture tables (45 cells).
- §4.6: all percentage-K cells in the four lift columns (36 cells).

Examples of the error (four-window correct value computed by weighting each realized-K row by its `n_windows`, equivalently by averaging `test_per_window_metrics.csv` directly):

| Model | Metric | K label | Report | Four-window value | Error |
|---|---|---|---:|---:|---:|
| freq | NDCG | pct_2.5 | 0.4564 | 0.4517 | +0.0046 |
| recency_H7 | NDCG | pct_2.5 | 0.5008 | 0.4704 | +0.0304 |
| combined_a0.5_H3 | NDCG | pct_2.5 | 0.5065 | 0.4666 | +0.0400 |
| combined_a0.5_H3 | Precision | pct_2.5 | 0.6622 | 0.5942 | +0.0679 |
| combined_a0.5_H3 | Capture lift vs frequency | pct_2.5 | 1.1345 | 1.0361 | +0.0984 |
| freq | NDCG | pct_10 | 0.4712 | 0.4567 | +0.0145 |
| combined_a0.5_H3 | NDCG | pct_10 | 0.4856 | 0.4559 | +0.0297 |

The error changes model ordering at some percentage cuts. For example, at `pct_2.5` NDCG the report implies combined > recency > frequency; the correct four-window means are recency (0.4704) > combined (0.4666) > frequency (0.4517). At `pct_10` NDCG the report implies combined > recency > frequency; the correct ordering is frequency (0.4567) > recency (0.4566) > combined (0.4559), a near-tie. The report’s claim that “no model dominates at every cut-off” remains qualitatively true, but the specific percentage-K values and some orderings are wrong.

The saved aggregate rows themselves are not wrong; they are correct per realized K. The defect is in report assembly. A valid correction is to average per-window metrics across all four windows for each percentage label, or to display realized-K rows separately with their window counts. The report should not label a two-window subgroup as a mean test value.

**Impact on the headline conclusion:** none. The headline comparison uses `abs_100`, where every aggregate row is a true four-window mean. The null/mixed K=100 conclusion is unaffected. The K-sensitivity discussion must be regenerated.

**Result: metric computation PASS; report metric definitions and percentage-K reporting FAIL.**

---

## 7. Tie handling — PASS

### 7.1 Implementation

- Primary metrics are expected values over 100 seeded random permutations within exact tied score groups.
- Seed is 42; draws are generated with `numpy.random.default_rng(seed)`.
- The implementation permutes the prefix of tie groups intersecting the largest requested K, which is equivalent to permuting all groups for the requested cut-offs.
- Lexical ordering is deterministic ascending `cell_id` within tied score groups.
- Tie diagnostics record boundary score, tied group size, positive count, first/last rank, whether K splits the group, and excluded cells.

### 7.2 Independent checks

I reimplemented the permutation procedure and compared all 2,600 base test metric rows, including both expected and lexical values:

- **0 mismatches at 1e-9.**

I also verified the saved diagnostics:

- Eligible universe, K=100: mean boundary tie-group size **7.60**, K splits a tied group in **20.0%** of cases.
- Full universe, K=100: mean boundary tie-group size **7.60**, K splits a tied group in **20.0%** of cases.
- Mean absolute lexical−expected difference: **0.00642** eligible, **0.01029** full.
- Maximum absolute difference: **0.16348** eligible and **0.98299** full; the latter is `capture_lift_random`, `abs_20`, full universe, 2026-04-14, matching the report’s description.

### 7.3 Caveat, not a defect

Paired differences are computed from expected metrics that use the same seed but separate within-model permutations. They therefore include a small Monte Carlo component. This is reproducible and acceptable for descriptive reporting, but it is not an exact analytic expectation. The report’s “expected metrics” wording is reasonable; a future audit could increase permutations or use common random numbers if paired precision is critical.

**Result: PASS.**

---

## 8. Experiment coverage — WARNING

### 8.1 Experiment 3

- 4 validation windows × 17 distinct evaluated configurations = 68 validation score files.
- 4 test windows × 5 frozen/exploratory configurations = 20 test score files.
- **Total 88 score files**, exactly matching the directory contents and `score_files_written`.
- Validation table has 25 rows: 17 distinct configurations plus 8 algebraically duplicated α endpoint rows.
- Selection uses only the 4 recency candidates and the 12 interior combined candidates; endpoints are excluded from selection. This matches the feasibility protocol.
- Test configurations are the frequency baseline, selected recency, selected combined, and the two other pre-registered interior weights (`a0.25`, `a0.75`) at the selected half-life.

### 8.2 Experiment 4

- 9 design variants and **75 window evaluations**, verified from `exp4_summary.json`.
- Observation window counts: 12, 10, 8, 5.
- Horizon counts: 17, 8, 5, 2.
- Origin-offset: 8.
- All design tables in the report match the saved aggregate CSVs.
- Frozen selections match Experiment 3; no reselection on test was found.

### 8.3 Experiment 5

- Uses the five frozen Experiment 3 test configurations.
- Flagged-excluded test metrics reproduce Experiment 3 exactly for all 4,680 shared rows.
- All-records test base metrics independently reconstruct from the raw 10,000-record data for all 1,300 checked rows.
- Paired deltas and summaries recompute correctly (4,680 and 1,440 rows).
- Top-cell rank changes match the report: 8 of 20 test model-window cases, all falling from rank 1 to rank 2.
- Spearman/Jaccard values were spot-checked against independent reconstruction for 2026-04-12 and matched exactly.

### 8.4 Coverage warnings

1. **Normalization sensitivity is missing.** The feasibility report §6.4 lists `log1p` and rank normalization as planned sensitivity analyses and asks whether conclusions depend on normalization. These were not executed. The experimental report discloses this in §8, which is good, but the approved protocol’s robustness item remains open. Either execute it or formally descope it in the protocol/report.
2. **Experiment 5 output scope is broader than the report text.** `exp5_duplicate_sensitivity.py` builds all eight primary windows (lines 174–188), so `duplicate_variant_metrics.csv` and its aggregate include validation and test rows. The report correctly filters `scope == "test"` for every displayed table, but the saved files are not test-only. This is not leakage; it is an output-scope/documentation mismatch.
3. **Exploratory test weights are not labeled in the aggregate table.** §4.3 includes `combined_a0.25_H3` and `combined_a0.75_H3` alongside the three primary models. The feasibility protocol §6.7 requires additional test configurations to be explicitly exploratory. The report should label those rows or restrict the aggregate table to the three primary configurations.
4. **Per-window reporting is limited to K=100.** The feasibility protocol §6.9 asks for every per-window metric. The report shows every test window at K=100 only; the full per-window CSVs contain all K values. This is a reporting-completeness gap, not a computational error.

**Result: WARNING. The primary experiment set is complete; robustness coverage and scope labeling are incomplete.**

---

## 9. Output reproducibility — PASS

### 9.1 Re-run procedure

Experiments were re-run into temporary directories:

```bash
python -m research.experiments.exp3_frequency_vs_recency --output-dir <temp>/repro_exp3
python -m research.experiments.exp4_temporal_sensitivity --output-dir <temp>/repro_exp4
python -m research.experiments.exp5_duplicate_sensitivity --output-dir <temp>/repro_exp5
python -m research.experiments.build_phase3_report --output <temp>/repro_report.md
```

### 9.2 Results

- **Experiment 3:** all 11 CSV outputs matched at 1e-12 tolerance; all 88 score files matched by SHA-256; `exp3_summary.json` matched exactly after removing `generated_at_utc`.
- **Experiment 4:** all 7 CSV outputs matched at 1e-12 tolerance; `exp4_summary.json` matched after removing `generated_at_utc`.
- **Experiment 5:** all 6 CSV outputs matched at 1e-12 tolerance; `exp5_summary.json` matched after removing `generated_at_utc`.
- **Report generator:** regenerated report was byte-for-byte identical (31,550 bytes, equal SHA-256).
- **Tests:** 78 passed; only pre-existing pandas version warnings.

No missing, duplicate-key, or null-key rows were found in the checked output tables. Cardinalities matched the expected experiment design.

**Result: PASS.**

---

## 10. Research claim support — WARNING

### 10.1 Supported claims

The following headline claims are directly supported by the saved K=100 outputs:

- Frequency is a strong baseline: test NDCG@100 0.446659, Precision@100 0.535875, IncidentCapture@100 0.201669.
- Recency-only does not beat frequency on the aggregate test headline metrics: NDCG 0.442809, Precision 0.522500, Capture 0.191105.
- The validation-selected combined model is effectively tied on NDCG (`0.446844` vs `0.446659`) but lower on Precision (`0.530000` vs `0.535875`) and Capture (`0.194036` vs `0.201669`).
- Paired differences have the signs and magnitudes reported; the NDCG difference changes sign across windows.
- The origin-offset grid reverses the ordering: frequency 0.5034 > recency 0.4883 > combined 0.4866.
- Gain sensitivity values and the statement that `2^y−1` gives recency a marginal lead are supported.
- Duplicate-sensitivity deltas, agreement values, and top-cell changes are supported.
- The report does **not** claim statistical significance, population generalization, causality, or production readiness.

The overall null/mixed bottom line is therefore supported by the primary K=100 evidence.

### 10.2 Unsupported or overbroad claims

1. **Percentage-K values in §4.5 and §4.6 are not the reported four-window means.** This is a material failure of result support. The report’s specific percentage-K numbers, and some model orderings at those cuts, are wrong. The K=100 conclusion is not affected, but the K-sensitivity section must be regenerated.
2. **`Recall_all` and `IncidentCapture` definitions are wrong in the report** as described in §6.2–6.3. The values are computed correctly; the prose misstates what they measure.
3. **The bottom-line statement “both alternatives are worse on precision and incident capture at the primary K” is true for the selected combined model and recency, but not for every reported combined variant.** The exploratory `combined_a0.75_H3` has Precision@100 0.5375, slightly above frequency’s 0.5359, although its NDCG is lower (0.4439 vs 0.4467). The claim should be explicitly restricted to the selected combined configuration, or exploratory rows should be labeled.
4. **The full-universe explanation in §4.7 is imprecise.** At K=100 the top 100 cells are eligible in the test windows (roughly 1,464–1,482 eligible cells), so zero-history cells do not consume the top 100. The lower full-universe NDCG at K=100 is primarily because the ideal DCG includes future-positive cells outside the eligible universe, not because zero-score cells occupy the top 100. Zero-score ties matter more at larger K. The table values are correct; the explanation should be corrected.
5. **The report’s statement that test contexts are built after selection is frozen is false** as described in §4.4, although no test-label leakage into selection was observed.

### 10.3 Claim that is supported but should be qualified

The report says the combined model is “at best a near-tie on NDCG@100.” This is accurate for the selected configuration. The exploratory `a0.25` and `a0.75` results are worse on NDCG, so the qualitative conclusion is robust to those weights. The precision statement is the only place where the exploratory rows create a factual tension.

**Result: headline claims PASS; percentage-K and metric-definition claims FAIL; interpretation WARNING.**

---

## 11. Required corrections

Priority order:

1. **Fix percentage-K aggregation in `build_phase3_report.py`.** Do not use `_value(...).iloc[0]` for eligible percentage labels. Either:
   - compute the four-window mean from `test_per_window_metrics.csv` for each model/metric/percentage label, or
   - weight the saved aggregate rows by `n_windows`, or
   - report each realized-K row separately with its window count and label.
   Then regenerate §4.5 and §4.6 and update any prose that depends on percentage-K ordering.
2. **Correct the metric definitions in the report.** `Recall_all` denominator is all future-positive cells, not all 9,024 cells. `IncidentCapture` is future-report weighted, not a fraction of future-positive cells.
3. **Resolve the test-context timing statement.** Either move test-context construction after `select_parameters` or reword the leakage safeguard. Selection already uses validation only, so this is a transparency correction, not a demonstrated leakage bug.
4. **Label exploratory test weights.** Mark `combined_a0.25_H3` and `combined_a0.75_H3` as exploratory in §4.3, or remove them from the primary aggregate table. Qualify the bottom-line precision statement to the selected combined model.
5. **Clarify Experiment 5 output scope.** State that the saved Experiment 5 files include validation and test windows and that report tables filter to test, or save a test-only view.
6. **Address the normalization sensitivity gap.** Execute the planned `log1p` and rank-normalization sensitivity, or formally descope it with a protocol amendment. The report already discloses it as unresolved.
7. **Correct the full-universe explanation** in §4.7.
8. **Add a regression test for the report generator** that compares percentage-K table values against a direct four-window aggregation from `test_per_window_metrics.csv`. The current 78-test suite covers the core pipeline well but not this report-assembly path.

No correction requires changing the approved temporal design, model definitions, data variant, or primary K=100 selection.

---

## 12. Final acceptability recommendation

**Core implementation and saved outputs: acceptable.** I found no scoring, normalization, metric, tie-handling, splitting, or reproducibility error. The 88 score files, all checked metric rows, all paired summaries, all gain-sensitivity rows, all Experiment 4 tables, and all Experiment 5 test tables reproduce correctly. The primary K=100 null/mixed conclusion is supported.

**Experimental report: not acceptable as written.** The percentage-K tables contain materially wrong four-window values, two metric definitions are wrong, and one leakage-safeguard statement does not match the implementation. These are report/report-generator defects rather than core modeling defects, but they affect the scientific record and must be fixed before the report is treated as final.

**Recommendation: conditionally acceptable.** After corrections 1–3 at minimum, and preferably 4–8, the report would be acceptable for the Phase 3 record. The null/mixed scientific conclusion should not be changed by those corrections; the required edits correct presentation, not the underlying result.

No implementation, data, methodology, frontend, Supabase, or saved-output file was modified during this audit.

---

## 13. Final correction status (corrective pass, 2026-12-11)

This section records the outcome of the corrective pass performed after the original audit. It distinguishes corrections that were made and independently verified from items deliberately left open. Section 12 records the state **at audit time**; this section supersedes its “not acceptable as written” verdict for the corrected report.

### 13.1 Correction summary

| # | Original finding | Status | Resolution and verification evidence |
|---|---|---|---|
| 1 | Eligible percentage-K tables used one realised-K subgroup via `iloc[0]`, not all four windows | **RESOLVED** | `build_phase3_report.py` now aggregates every percentage-K value from `test_per_window_metrics.csv` through `aggregate_test_metric` / `_k_value`. `verify_percentage_coverage` raises if any model/metric/label lacks a test window. A realised-K-by-window table is printed. All 81 checked model/metric/percentage-label combinations have `n_windows == 4`; all 81 percentage-K cells in the regenerated report match the direct four-window mean with 0 mismatches. |
| 2 | `Recall_all` was described as using all 9,024 cells as denominator | **RESOLVED** | Report §3.1, §4.3 and §4.5 now state the denominator is all future-positive cells across the full 9,024-cell tessellation. The implementation docstring in `temporal_metrics.py` was corrected to the same wording. A regression test verifies the implementation returns `1/3` when two positive cells are ranked and the all-cell positive denominator is three, versus `1/2` for the eligible denominator. |
| 3 | `IncidentCapture` was described as the fraction of future-positive cells captured | **RESOLVED** | Report now defines it as the fraction of future incident reports captured by the top K, weighted by future report counts. Regression test verifies a hand-calculated value of `3/4` (three of four future reports), which differs from the cell-count fraction. |
| 4 | Report claimed test contexts are built after selection is frozen | **RESOLVED by accurate wording** | Implementation was not moved, because the safer option was to describe the actual behaviour. §3.2 now distinguishes context construction from label access: test contexts are constructed before selection for pipeline symmetry, but `select_parameters` receives only the validation metric table, and test labels are read only during later test evaluation. No test-label leakage was found. |
| 5 | Exploratory α=0.25 and α=0.75 configurations were presented with selected models; `α=0.75` Precision@100 0.5375 exceeds frequency 0.5359 | **RESOLVED** | The §4.3 aggregate table now has a `Role` column (`baseline`, `selected`, `exploratory`). A separate exploratory table reports both weights. The report explicitly states that `combined_a0.75_H3` has higher Precision@100 than frequency while its NDCG@100 is lower, and the bottom line restricts the precision/capture statement to the **selected** combined configuration. |
| 6 | Experiment 5 saved outputs include validation and test windows | **RESOLVED (documentation)** | §6 and the output-file table now state that all eight windows are saved and that every reported duplicate-sensitivity conclusion filters to the four held-out test windows. No values were changed and no additional experiment was added. |
| 7 | §4.7 explanation incorrectly implied zero-history cells consume the top of the full-universe ranking | **RESOLVED** | The explanation now states that K is below the eligible count (1,464–1,482, read from saved outputs), so the top K are eligible cells; full-universe NDCG and IncidentCapture are lower because their ideal/denominator terms include future-positive cells and reports with no history, while precision differences are tie-Monte-Carlo variation. |
| 8 | `log1p` and rank-normalisation sensitivity were planned but not executed | **OPEN, explicitly disclosed** | The report now states that these experiments were **not executed**, that normalisation robustness is **not established**, and that results are conditional on max normalisation. No new experiment was added, as instructed. This remains an open robustness question rather than a report inaccuracy. |
| 9 | No regression test covered report assembly | **RESOLVED** | Added `research/tests/test_report_generator.py` with 9 synthetic-fixture tests covering four-window percentage-K aggregation, retention of differing realised K, rejection of missing windows, no `iloc[0]` subgroup selection, metric-definition/implementation agreement, exploratory-vs-selected role labelling, report reproducibility, and corrected report wording. |
| 10 | Experiment 4 origin scope could be confused with test-only aggregates | **RESOLVED (documentation)** | §5 now states that each design uses every origin that fits its observation/horizon pair and that the 2-day horizon grid includes validation and test origins and is descriptive, not a test-only aggregate. |
| 11 | Per-window reporting was limited to K=100 | **NOT CHANGED** | The per-window CSVs still contain every K, and the report still displays per-window K=100. This is a reporting-completeness choice, not a numerical error; the corrective scope did not require expanding the per-window tables. |
| 12 | New finding during the corrective pass: the full test suite’s Phase 1 end-to-end test rewrites the real Phase 1 documentation with its 2-record synthetic fixture | **WARNING, restored; not fixed in Phase 1 code** | `test_pipeline_e2e.py` passes a temporary `output_dir`, but `run_data_foundation_pipeline` writes `DATA_DICTIONARY.md`, `DATA_QUALITY_REPORT.md` and `PROVENANCE.md` to the fixed repository data directory. Running the full suite therefore transiently overwrote them. They were regenerated from the saved real `cleaned/metadata.json` and `nyc311_cleaned.csv` (10,000 records, 232 flagged burst duplicates). No Phase 1 data artefact was changed. Fixing the test/pipeline isolation is outside the Phase 3 corrective scope and was not done. |

### 13.2 Verification evidence

- **Report regeneration:** `python -m research.experiments.build_phase3_report` rewrote `research/reports/phase3_experimental_report.md`. A second regeneration to a temporary path was byte-identical: 36,407 bytes, SHA-256 `85608162C453FA37D5F115B072ABF666C4A33E56414BFA847D2B12F5172CC915`.
- **Percentage-K correctness:** independent check over 3 primary models × 9 metrics × 3 percentage labels confirmed 81/81 combinations use four windows; 81/81 percentage-K report cells matched the direct per-window mean (0 mismatches).
- **K=100 invariance:** the headline K=100 bullets and all absolute-K columns in the K-sensitivity, recall, capture and lift tables are byte-for-byte unchanged from the pre-correction report. The corrected percentage-K entries are the only numerical table changes.
- **Test suite:** `python -m pytest research/tests -q` produced **87 passed** (78 previous + 9 new), with only the two pre-existing pandas `numexpr`/`bottleneck` version warnings.
- **Saved experiment outputs:** no Experiment 3/4/5 CSV or JSON file was rerun or modified. The report generator was changed to read the existing per-window CSVs correctly; all scientific values remain those of the saved outputs.
- **Phase 1/2/frontend/Supabase:** no Phase 2, frontend or Supabase file was touched. Phase 1 documentation was transiently affected by the pre-existing end-to-end test side effect described above and was restored from the real metadata; its reported record count and duplicate count are again 10,000 and 232.

### 13.3 Updated final status

- **Core implementation, saved outputs and reproducibility: PASS** — unchanged from the original audit.
- **Experimental report: acceptable for the Phase 3 record after this corrective pass.** The audited percentage-K, metric-definition, leakage-wording, exploratory-labelling, Experiment 5 scope and full-universe explanation defects are corrected and verified. The headline K=100 null/mixed conclusion is unchanged.
- **One open scientific robustness item remains:** `log1p` and rank-normalisation sensitivity were not executed. This is now stated explicitly in the report; it limits claims of normalisation robustness but does not invalidate the reported results.
- **One pre-existing engineering warning remains outside Phase 3 scope:** the Phase 1 end-to-end test writes documentation to a fixed repository path. The real docs were restored, but a future full test run will repeat the side effect unless Phase 1 test isolation is fixed.
