# Phase 3 — Temporal Prioritization and Chronological Evaluation

**Status:** Stage 2 complete. Primary design executed as approved.  
**Primary data variant:** flagged burst records excluded (9,768 records).  
**Seed:** 42 (tie permutations: 100).  
**Generated from:** `research/results/temporal/exp3/`, `exp4/`, `exp5/`.

---

## 1. Scope and terminology

This report evaluates whether recent report activity adds predictive value over historical frequency for prioritising 500 m grid cells in a short-horizon waste-report setting. It compares three score families — frequency-only, exponential recency, and a normalised convex combination — under a fixed chronological protocol.

Two terminology points are used throughout:

- **flagged burst records excluded** means rows with `is_burst_duplicate == True` are excluded from the primary analysis. It does **not** assert that every flagged record is a confirmed physical duplicate. The flags and group identifiers remain in the source file, and the all-records variant is retained as a sensitivity analysis.
- The dataset is a **latest-10,000-record time-limited extract with incomplete historical coverage**, not a complete municipal census and not a randomly sampled period.

All reported values are produced by the saved pipeline and are re-read from the CSV/JSON outputs when this report is built.

## 2. Data and spatial frame

| Item | Value |
|---|---:|
| Source records | 10,000 |
| Flagged burst records excluded | 232 |
| Primary analysis records | 9,768 |
| Fixed tessellation cells | 9,024 |
| Data variant | flagged burst records excluded |

The 500 m tessellation is the immutable Phase 2 frame. Cell assignment is reconstructed and asserted against `unified_tessellation_scores.csv` before any scoring; Phase 1 and Phase 2 code and data were not modified.

## 3. Chronological protocol

The primary design uses a 14-day observation window, a 2-day prediction horizon and a 2-day stride. Label intervals do not overlap.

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

History is strictly `[origin − 14 d, origin)`; labels are strictly `[origin, origin + 2 d)`. The four test windows are `2026-04-12`, `2026-04-14`, `2026-04-16` and `2026-04-18` and were not used for any parameter choice.

### 3.1 Ranking universes and K

- **Primary universe:** cells with at least one report in the history window (historically eligible).
- **Secondary universe:** all 9,024 tessellation cells.
- **Absolute K:** 20, 50, 100 and 200.
- **Eligible-universe percentage K:** 2.5%, 5% and 10%, rounded up per window. Because the eligible count varies slightly by window, the realised K is window-specific and is recorded in `k` in every metric row.
- **Full-universe percentage K:** the approved fixed values 451 (5%) and 902 (10%).

The two universes are never pooled. The metrics are defined as follows:

- `Recall_all` is the fraction of all future-positive cells across the full 9,024-cell tessellation captured in the top K.
- `Recall_eligible` is the fraction of future-positive historically eligible cells captured in the top K.
- `IncidentCapture` is the fraction of future incident reports captured by the top K, weighted by future report counts.

### 3.2 Leakage safeguards

| Safeguard | Implementation |
|---|---|
| History strictly before origin | Mask `[origin − 14 d, origin)`; scorer asserts every timestamp is `< origin`. |
| Future used only for labels | Scoring and label generation are separate modules; label counts never enter a score. |
| Normalisation from history | Maxima over all 9,024 cells computed from history only. |
| Validation-only selection | Half-life and α selected from validation metrics only. Test contexts are constructed before selection for pipeline symmetry, but `select_parameters` receives only the validation metric table. |
| Context construction vs label access | Building a test context materialises labels for later evaluation; it does not expose them to selection. Test labels are read only when test metrics are evaluated after selection is frozen. |
| Test isolation | No test label is used for normalisation, selection, tie calibration or duplicate filtering. |
| Duplicate flags preserved | `is_burst_duplicate` is never mutated; filtering is explicit and the all-records variant is retained. |
| No random split | All windows are chronological rolling origins. |

Tests assert exact half-open boundaries, score invariance when future rows change, label-interval correctness, and duplicate-flag preservation.

### 3.3 Ties

Many cells share integer frequency or zero scores. Primary metrics are the mean over **100 seeded random permutations within tied score groups (seed 42)**. A deterministic ascending-`cell_id` result is saved as a sensitivity check. `tie_diagnostics.csv` records the boundary tie-group size and whether K splits a tied group.

## 4. Experiment 3 — Frequency vs recency vs combined

### 4.1 Validation-only parameter selection

All 25 reported validation rows are shown below: the pure frequency baseline, four recency half-lives, 12 interior combined weights, and the eight algebraic endpoint rows (α=0 duplicates recency, α=1 duplicates frequency). Selection uses mean validation NDCG@100 on the eligible universe.

| Model | Family | α | Half-life (d) | Mean NDCG@100 | Mean Prec@100 | Selected |
|---|---|---|---|---|---|---|
| freq | frequency | 1 | — | 0.5366 | 0.5558 | no |
| recency_H1 | recency | 0 | 1 | 0.4468 | 0.4500 | no |
| recency_H3 | recency | 0 | 3 | 0.5146 | 0.5325 | no |
| recency_H7 | recency | 0 | 7 | 0.5383 | 0.5675 | yes |
| recency_H14 | recency | 0 | 14 | 0.5335 | 0.5500 | no |
| combined_a0_H1 | combined | 0 | 1 | 0.4468 | 0.4500 | no |
| combined_a0_H3 | combined | 0 | 3 | 0.5146 | 0.5325 | no |
| combined_a0_H7 | combined | 0 | 7 | 0.5383 | 0.5675 | no |
| combined_a0_H14 | combined | 0 | 14 | 0.5335 | 0.5500 | no |
| combined_a0.25_H1 | combined | 0.25 | 1 | 0.4702 | 0.4725 | no |
| combined_a0.25_H3 | combined | 0.25 | 3 | 0.5263 | 0.5500 | no |
| combined_a0.25_H7 | combined | 0.25 | 7 | 0.5389 | 0.5650 | no |
| combined_a0.25_H14 | combined | 0.25 | 14 | 0.5288 | 0.5475 | no |
| combined_a0.5_H1 | combined | 0.5 | 1 | 0.4958 | 0.4975 | no |
| combined_a0.5_H3 | combined | 0.5 | 3 | 0.5394 | 0.5700 | yes |
| combined_a0.5_H7 | combined | 0.5 | 7 | 0.5331 | 0.5500 | no |
| combined_a0.5_H14 | combined | 0.5 | 14 | 0.5339 | 0.5550 | no |
| combined_a0.75_H1 | combined | 0.75 | 1 | 0.5320 | 0.5600 | no |
| combined_a0.75_H3 | combined | 0.75 | 3 | 0.5343 | 0.5550 | no |
| combined_a0.75_H7 | combined | 0.75 | 7 | 0.5341 | 0.5550 | no |
| combined_a0.75_H14 | combined | 0.75 | 14 | 0.5339 | 0.5550 | no |
| combined_a1_H1 | combined | 1 | 1 | 0.5366 | 0.5558 | no |
| combined_a1_H3 | combined | 1 | 3 | 0.5366 | 0.5558 | no |
| combined_a1_H7 | combined | 1 | 7 | 0.5366 | 0.5558 | no |
| combined_a1_H14 | combined | 1 | 14 | 0.5366 | 0.5558 | no |

Selected configurations:

- **Recency:** `recency_H7` with half-life **7 days**, validation NDCG@100 **0.5383** and Precision@100 **0.5675**.
- **Combined:** `combined_a0.5_H3` with α **0.5** and half-life **3 days**, validation NDCG@100 **0.5394** and Precision@100 **0.5700**.

The validation advantage of the selected combined model over frequency is small (NDCG@100 0.0028). The test set is the arbiter.

### 4.2 Held-out test — per-window results at K=100

| Origin (UTC) | Frequency NDCG | Frequency Prec | Frequency Capture | Recency (H=7) NDCG | Recency (H=7) Prec | Recency (H=7) Capture | Combined (α=0.5, H=3) NDCG | Combined (α=0.5, H=3) Prec | Combined (α=0.5, H=3) Capture |
|---|---|---|---|---|---|---|---|---|---|
| 2026-04-12 | 0.4180 | 0.5020 | 0.1963 | 0.4237 | 0.5100 | 0.1953 | 0.4202 | 0.5100 | 0.1953 |
| 2026-04-14 | 0.4752 | 0.6342 | 0.1869 | 0.4913 | 0.6200 | 0.1796 | 0.4966 | 0.6200 | 0.1845 |
| 2026-04-16 | 0.4561 | 0.5438 | 0.2024 | 0.4439 | 0.5200 | 0.1919 | 0.4544 | 0.5400 | 0.1957 |
| 2026-04-18 | 0.4373 | 0.4635 | 0.2211 | 0.4124 | 0.4400 | 0.1977 | 0.4162 | 0.4500 | 0.2006 |

Every test window is shown; no average is used to hide window-level reversals.

### 4.3 Held-out test — aggregate at K=100

Mean ± sample SD across the four test windows. `Recall_all` uses all future-positive cells across the full 9,024-cell tessellation as its denominator; `Recall_eligible` uses future-positive historically eligible cells. `IncidentCapture` is future-report weighted, not cell-count weighted.

| Model | Role | Metric | Mean ± SD | Median | Min | Max |
|---|---|---|---|---|---|---|
| freq | baseline | IncidentCapture | 0.2017 ± 0.0145 | 0.1993 | 0.1869 | 0.2211 |
| freq | baseline | NDCG | 0.4467 ± 0.0246 | 0.4467 | 0.4180 | 0.4752 |
| freq | baseline | Precision | 0.5359 ± 0.0733 | 0.5229 | 0.4635 | 0.6342 |
| freq | baseline | Recall_all | 0.1237 ± 0.0147 | 0.1184 | 0.1126 | 0.1453 |
| freq | baseline | Recall_eligible | 0.1546 ± 0.0182 | 0.1510 | 0.1368 | 0.1797 |
| recency_H7 | selected | IncidentCapture | 0.1911 ± 0.0081 | 0.1936 | 0.1796 | 0.1977 |
| recency_H7 | selected | NDCG | 0.4428 ± 0.0348 | 0.4338 | 0.4124 | 0.4913 |
| recency_H7 | selected | Precision | 0.5225 ± 0.0741 | 0.5150 | 0.4400 | 0.6200 |
| recency_H7 | selected | Recall_all | 0.1203 ± 0.0117 | 0.1146 | 0.1142 | 0.1379 |
| recency_H7 | selected | Recall_eligible | 0.1504 ± 0.0139 | 0.1460 | 0.1390 | 0.1705 |
| combined_a0.25_H3 | exploratory | IncidentCapture | 0.1884 ± 0.0107 | 0.1899 | 0.1746 | 0.1992 |
| combined_a0.25_H3 | exploratory | NDCG | 0.4319 ± 0.0292 | 0.4384 | 0.3927 | 0.4580 |
| combined_a0.25_H3 | exploratory | Precision | 0.5250 ± 0.0681 | 0.5400 | 0.4300 | 0.5900 |
| combined_a0.25_H3 | exploratory | Recall_all | 0.1209 ± 0.0110 | 0.1202 | 0.1087 | 0.1348 |
| combined_a0.25_H3 | exploratory | Recall_eligible | 0.1511 ± 0.0121 | 0.1502 | 0.1372 | 0.1667 |
| combined_a0.5_H3 | selected | IncidentCapture | 0.1940 ± 0.0068 | 0.1955 | 0.1845 | 0.2006 |
| combined_a0.5_H3 | selected | NDCG | 0.4468 ± 0.0373 | 0.4373 | 0.4162 | 0.4966 |
| combined_a0.5_H3 | selected | Precision | 0.5300 ± 0.0707 | 0.5250 | 0.4500 | 0.6200 |
| combined_a0.5_H3 | selected | Recall_all | 0.1222 ± 0.0128 | 0.1168 | 0.1142 | 0.1411 |
| combined_a0.5_H3 | selected | Recall_eligible | 0.1527 ± 0.0156 | 0.1488 | 0.1390 | 0.1744 |
| combined_a0.75_H3 | exploratory | IncidentCapture | 0.1950 ± 0.0093 | 0.1945 | 0.1845 | 0.2064 |
| combined_a0.75_H3 | exploratory | NDCG | 0.4439 ± 0.0250 | 0.4414 | 0.4182 | 0.4745 |
| combined_a0.75_H3 | exploratory | Precision | 0.5375 ± 0.0759 | 0.5250 | 0.4600 | 0.6400 |
| combined_a0.75_H3 | exploratory | Recall_all | 0.1239 ± 0.0137 | 0.1185 | 0.1143 | 0.1442 |
| combined_a0.75_H3 | exploratory | Recall_eligible | 0.1549 ± 0.0167 | 0.1511 | 0.1390 | 0.1783 |

The `Role` column distinguishes the frequency baseline, the validation-selected recency and combined configurations, and the exploratory weight sensitivity configurations. The exploratory configurations are reported transparently but are not selected models and do not enter the primary conclusion.

Headline comparison at K=100:

- NDCG: frequency **0.4467**, recency **0.4428**, combined **0.4468**.
- Precision: frequency **0.5359**, recency **0.5225**, combined **0.5300**.
- IncidentCapture: frequency **0.2017**, recency **0.1911**, combined **0.1940**.

The validation-selected combined model is **not materially better than frequency** on held-out NDCG@100, and it is lower on Precision@100 and IncidentCapture@100.

The two exploratory combined weights are shown separately because they are not selected models:

| Exploratory model | NDCG@100 | Precision@100 | IncidentCapture@100 |
|---|---|---|---|
| combined_a0.25_H3 | 0.4319 | 0.5250 | 0.1884 |
| combined_a0.75_H3 | 0.4439 | 0.5375 | 0.1950 |

In particular, `combined_a0.75_H3` has Precision@100 above frequency-only (0.5359) while its NDCG@100 remains below frequency-only. The unqualified statement that every combined configuration is worse on precision is therefore false and is not made in this report.

### 4.4 Paired differences vs frequency on matching test windows

Model minus frequency, same window, universe, K and tie definition.

| Model | Metric | Mean difference ± SD | Windows + / 0 / − |
|---|---|---|---|
| combined_a0.5_H3 | IncidentCapture | -0.0076 ± 0.0089 | 0 / 0 / 4 |
| combined_a0.5_H3 | NDCG | 0.0002 ± 0.0174 | 2 / 0 / 2 |
| combined_a0.5_H3 | Precision | -0.0059 ± 0.0104 | 1 / 0 / 3 |
| combined_a0.5_H3 | Recall_all | -0.0015 ± 0.0026 | 1 / 0 / 3 |
| combined_a0.5_H3 | Recall_eligible | -0.0019 ± 0.0032 | 1 / 0 / 3 |
| recency_H7 | IncidentCapture | -0.0106 ± 0.0095 | 0 / 0 / 4 |
| recency_H7 | NDCG | -0.0039 ± 0.0183 | 2 / 0 / 2 |
| recency_H7 | Precision | -0.0134 ± 0.0149 | 1 / 0 / 3 |
| recency_H7 | Recall_all | -0.0034 ± 0.0039 | 1 / 0 / 3 |
| recency_H7 | Recall_eligible | -0.0042 ± 0.0049 | 1 / 0 / 3 |

The combined model's NDCG difference is effectively zero and changes sign across windows. Its precision and incident-capture differences are negative in most windows. Recency-only is negative on average for all three headline metrics.

### 4.5 K sensitivity at K = 20/50/100/200 and 2.5%/5%/10%

Mean test values on the eligible universe. Every percentage-K entry is the mean over **all four held-out test windows**, computed from the per-window observations. Each window contributes exactly one observation even when its realised K differs, so no subgroup of windows is silently selected or discarded.

| Model | Metric | abs_20 | abs_50 | abs_100 | abs_200 | pct_2.5 | pct_5 | pct_10 |
|---|---|---|---|---|---|---|---|---|
| Frequency | NDCG | 0.4638 | 0.4449 | 0.4467 | 0.4582 | 0.4517 | 0.4419 | 0.4567 |
| Recency (H=7) | NDCG | 0.4751 | 0.4620 | 0.4428 | 0.4710 | 0.4704 | 0.4562 | 0.4566 |
| Combined (α=0.5, H=3) | NDCG | 0.4859 | 0.4569 | 0.4468 | 0.4687 | 0.4666 | 0.4520 | 0.4559 |
| Frequency | Precision | 0.6200 | 0.5684 | 0.5359 | 0.4699 | 0.5959 | 0.5485 | 0.5015 |
| Recency (H=7) | Precision | 0.6000 | 0.5800 | 0.5225 | 0.4850 | 0.6076 | 0.5607 | 0.4986 |
| Combined (α=0.5, H=3) | Precision | 0.6125 | 0.5700 | 0.5300 | 0.4875 | 0.5942 | 0.5506 | 0.5003 |

On NDCG@K the ordering is not stable across cut-offs: recency leads at the two smallest percentage cuts, frequency is marginally ahead at `pct_10`, and the three primary models differ by at most about 0.022 across the absolute cuts (0.004 at K=100). Differences are small relative to window-to-window SD, and no model dominates at every cut-off.

Eligible-universe percentage K is rounded up independently per window. The realised K values are:

| K label | 2026-04-12 | 2026-04-14 | 2026-04-16 | 2026-04-18 |
|---|---|---|---|---|
| pct_2.5 | 38 | 37 | 37 | 38 |
| pct_5 | 75 | 74 | 74 | 75 |
| pct_10 | 149 | 147 | 147 | 149 |

`Recall_all` is the fraction of all future-positive cells across the full 9,024-cell tessellation captured in the top K:

| Model | abs_20 | abs_50 | abs_100 | abs_200 | pct_2.5 | pct_5 | pct_10 |
|---|---|---|---|---|---|---|---|
| Frequency | 0.0284 | 0.0659 | 0.1237 | 0.2161 | 0.0521 | 0.0946 | 0.1711 |
| Recency (H=7) | 0.0271 | 0.0674 | 0.1203 | 0.2227 | 0.0526 | 0.0971 | 0.1691 |
| Combined (α=0.5, H=3) | 0.0280 | 0.0663 | 0.1222 | 0.2239 | 0.0515 | 0.0947 | 0.1701 |

`Recall_eligible` is the fraction of future-positive historically eligible cells captured in the top K:

| Model | abs_20 | abs_50 | abs_100 | abs_200 | pct_2.5 | pct_5 | pct_10 |
|---|---|---|---|---|---|---|---|
| Frequency | 0.0355 | 0.0824 | 0.1546 | 0.2699 | 0.0651 | 0.1183 | 0.2138 |
| Recency (H=7) | 0.0339 | 0.0842 | 0.1504 | 0.2783 | 0.0658 | 0.1213 | 0.2113 |
| Combined (α=0.5, H=3) | 0.0349 | 0.0828 | 0.1527 | 0.2799 | 0.0644 | 0.1183 | 0.2126 |

`IncidentCapture` is the fraction of future incident reports captured by the top K, weighted by future report counts:

| Model | abs_20 | abs_50 | abs_100 | abs_200 | pct_2.5 | pct_5 | pct_10 |
|---|---|---|---|---|---|---|---|
| Frequency | 0.0597 | 0.1189 | 0.2017 | 0.3244 | 0.0976 | 0.1592 | 0.2665 |
| Recency (H=7) | 0.0599 | 0.1213 | 0.1911 | 0.3315 | 0.1009 | 0.1616 | 0.2571 |
| Combined (α=0.5, H=3) | 0.0637 | 0.1199 | 0.1940 | 0.3262 | 0.0999 | 0.1590 | 0.2566 |

The two recall denominators differ because `Recall_all` includes future-positive cells with no history that no history-based score can rank. The realised K is stored in every per-window CSV row and is summarised in the table above.

### 4.6 Positive-cell and incident-capture lift

Mean held-out lift on the eligible universe. **Positive-cell lift** compares Precision@K with the universe base rate (random) or with the frequency baseline on the same window. **Incident-capture lift** compares IncidentCapture@K with the expected capture from a random ordering of the same size, or with the frequency baseline. Values above 1 indicate improvement; exactly 1 is the reference level.

| Model | K | Positive lift vs random | Positive lift vs frequency | Capture lift vs random | Capture lift vs frequency |
|---|---|---|---|---|---|
| Frequency | abs_20 | 2.6158 | 1.0000 | 4.4021 | 1.0000 |
| Frequency | abs_50 | 2.4296 | 1.0000 | 3.5057 | 1.0000 |
| Frequency | abs_100 | 2.2795 | 1.0000 | 2.9736 | 1.0000 |
| Frequency | abs_200 | 1.9898 | 1.0000 | 2.3917 | 1.0000 |
| Frequency | pct_2.5 | 2.5576 | 1.0000 | 3.8325 | 1.0000 |
| Frequency | pct_5 | 2.3403 | 1.0000 | 3.1499 | 1.0000 |
| Frequency | pct_10 | 2.1294 | 1.0000 | 2.6544 | 1.0000 |
| Recency (H=7) | abs_20 | 2.4950 | 0.9593 | 4.4183 | 0.9989 |
| Recency (H=7) | abs_50 | 2.4832 | 1.0212 | 3.5773 | 1.0261 |
| Recency (H=7) | abs_100 | 2.2169 | 0.9748 | 2.8177 | 0.9495 |
| Recency (H=7) | abs_200 | 2.0515 | 1.0329 | 2.4440 | 1.0219 |
| Recency (H=7) | pct_2.5 | 2.5871 | 1.0182 | 3.9639 | 1.0398 |
| Recency (H=7) | pct_5 | 2.3999 | 1.0226 | 3.1985 | 1.0165 |
| Recency (H=7) | pct_10 | 2.1051 | 0.9930 | 2.5612 | 0.9678 |
| Combined (α=0.5, H=3) | abs_20 | 2.5761 | 0.9873 | 4.6974 | 1.0657 |
| Combined (α=0.5, H=3) | abs_50 | 2.4410 | 1.0061 | 3.5374 | 1.0137 |
| Combined (α=0.5, H=3) | abs_100 | 2.2521 | 0.9894 | 2.8608 | 0.9642 |
| Combined (α=0.5, H=3) | abs_200 | 2.0630 | 1.0391 | 2.4041 | 1.0062 |
| Combined (α=0.5, H=3) | pct_2.5 | 2.5325 | 0.9953 | 3.9251 | 1.0361 |
| Combined (α=0.5, H=3) | pct_5 | 2.3407 | 1.0036 | 3.1466 | 1.0042 |
| Combined (α=0.5, H=3) | pct_10 | 2.1178 | 0.9975 | 2.5561 | 0.9651 |

All lift values are stored for the full 9,024-cell universe as well as the eligible universe in `test_aggregate_metrics.csv`. At K=100 the combined model's positive-cell lift over frequency is near 1 and its incident-capture lift over frequency is below 1, consistent with the non-lift metrics.

### 4.7 Full-tessellation secondary view

All 9,024 cells, including cells with no history (score 0).

| Model | NDCG@100 | Prec@100 | Capture@100 | NDCG@451 | Prec@451 | Capture@451 | NDCG@902 | Prec@902 | Capture@902 |
|---|---|---|---|---|---|---|---|---|---|
| Frequency | 0.4418 | 0.5338 | 0.1679 | 0.4397 | 0.3747 | 0.4442 | 0.5768 | 0.2994 | 0.6624 |
| Recency (H=7) | 0.4385 | 0.5225 | 0.1592 | 0.4384 | 0.3708 | 0.4368 | 0.5766 | 0.2974 | 0.6583 |
| Combined (α=0.5, H=3) | 0.4425 | 0.5300 | 0.1617 | 0.4376 | 0.3697 | 0.4378 | 0.5731 | 0.2946 | 0.6551 |

At every cut-off shown, K is smaller than the number of historically eligible cells in each test window (1,464–1,482), so the top K ranked cells are all eligible cells with positive history. Zero-history cells do not occupy the top of the ranking. Full-universe NDCG and IncidentCapture are lower mainly because their ideal terms and denominators include future-positive cells and future reports in cells with no history, which a history-based score cannot retrieve. Full-universe Precision@100 is close to eligible-universe Precision@100; small differences come from tie-aware expected metrics. At the percentage cuts the full universe uses the approved fixed K=451/902, whereas the eligible universe uses smaller window-specific K, so those precision levels are not directly comparable across universes. Zero-score ties would only become material when K exceeds the positive-score ranked set. Full-universe results are reported for operational completeness and are not used for selection.

### 4.8 Tie-handling sensitivity

| Universe | Mean absolute lexical−expected difference | Max absolute lexical−expected difference | Mean tie-group size at K=100 | K splits tie at K=100 |
|---|---|---|---|---|
| eligible | 0.00642 | 0.16348 | 7.60 | 20.0% |
| full | 0.01029 | 0.98299 | 7.60 | 20.0% |

Most differences are small relative to between-window variation, but tie ordering is not always negligible: the largest observed absolute difference is 0.9830 for `capture_lift_random` at `abs_20` on the full universe (a ratio metric that amplifies a small capture difference). Tied scores at the K boundary, including integer frequency ties and zero-score ties in the full universe, can therefore move lexical values substantially. The primary tables use expected metrics; the lexical result is retained as a sensitivity result, not as the primary claim.

### 4.9 NDCG gain sensitivity

Mean held-out NDCG@100 on the eligible universe under the approved gain alternatives. `log2(1+y)` is primary; the alternatives test whether the conclusion depends on the gain choice.

| Model | Gain | Mean NDCG@100 |
|---|---|---|
| Frequency | log2(1+y) | 0.4467 |
| Frequency | 2^y − 1 | 0.3586 |
| Frequency | binary | 0.5523 |
| Recency (H=7) | log2(1+y) | 0.4428 |
| Recency (H=7) | 2^y − 1 | 0.3602 |
| Recency (H=7) | binary | 0.5458 |
| Combined (α=0.5, H=3) | log2(1+y) | 0.4468 |
| Combined (α=0.5, H=3) | 2^y − 1 | 0.3549 |
| Combined (α=0.5, H=3) | binary | 0.5501 |

The ordering is not fully stable across gains. Under `log2(1+y)` and binary gain the combined model and frequency are close, with recency slightly lower. Under `2^y − 1` gain recency is marginally highest, with all three models within about 0.005 NDCG. These differences are small and do not establish a recency advantage; they show that the primary result is a null/near-tie rather than a robust ordering.

## 5. Experiment 4 — Temporal parameter sensitivity

These analyses are descriptive. Different observation windows and horizons have different numbers of windows, different label sets and different coverage; they are not head-to-head significance tests. Each design uses every origin in the extract that fits its observation/horizon pair. In particular, the 2-day horizon design includes the four validation and four test origins; these grids are descriptive sensitivity analyses, not test-only aggregates.

### 5.1 Observation window (horizon fixed at 2 days)

Mean NDCG@100 on the eligible universe.

| Observation days | Windows | Frequency | Recency | Combined |
|---|---|---|---|---|
| 7 | 12 | 0.4875 | 0.4919 | 0.4915 |
| 10 | 10 | 0.5033 | 0.5008 | 0.5045 |
| 14 | 8 | 0.4917 | 0.4905 | 0.4931 |
| 21 | 5 | 0.4933 | 0.4693 | 0.4650 |

### 5.2 Prediction horizon (observation fixed at 14 days)

| Horizon days | Windows | Frequency | Recency | Combined |
|---|---|---|---|---|
| 1 | 17 | 0.3858 | 0.3796 | 0.3834 |
| 2 | 8 | 0.4917 | 0.4905 | 0.4931 |
| 3 | 5 | 0.5940 | 0.5877 | 0.5834 |
| 7 | 2 | 0.7242 | 0.7194 | 0.7166 |

### 5.3 Half-life and weight on the 14 d / 2 d validation windows

Half-life surface at the selected combined α:

| Model | α | Half-life (d) | Mean NDCG@100 | Mean Prec@100 |
|---|---|---|---|---|
| freq | 1 | — | 0.5366 | 0.5558 |
| recency_H1 | 0 | 1 | 0.4468 | 0.4500 |
| recency_H3 | 0 | 3 | 0.5146 | 0.5325 |
| recency_H7 | 0 | 7 | 0.5383 | 0.5675 |
| recency_H14 | 0 | 14 | 0.5335 | 0.5500 |
| combined_a0.5_H1 | 0.5 | 1 | 0.4958 | 0.4975 |
| combined_a0.5_H3 | 0.5 | 3 | 0.5394 | 0.5700 |
| combined_a0.5_H7 | 0.5 | 7 | 0.5331 | 0.5500 |
| combined_a0.5_H14 | 0.5 | 14 | 0.5339 | 0.5550 |

Weight surface at the selected combined half-life:

| Model | α | Half-life (d) | Mean NDCG@100 | Mean Prec@100 |
|---|---|---|---|---|
| freq | 1 | — | 0.5366 | 0.5558 |
| recency_H1 | 0 | 1 | 0.4468 | 0.4500 |
| recency_H3 | 0 | 3 | 0.5146 | 0.5325 |
| recency_H7 | 0 | 7 | 0.5383 | 0.5675 |
| recency_H14 | 0 | 14 | 0.5335 | 0.5500 |
| combined_a0_H3 | 0 | 3 | 0.5146 | 0.5325 |
| combined_a0.25_H3 | 0.25 | 3 | 0.5263 | 0.5500 |
| combined_a0.5_H3 | 0.5 | 3 | 0.5394 | 0.5700 |
| combined_a0.75_H3 | 0.75 | 3 | 0.5343 | 0.5550 |
| combined_a1_H3 | 1 | 3 | 0.5366 | 0.5558 |

The validation surface is shallow around the selected point. That is why the test differences are small and unstable.

### 5.4 One-day origin offset (boundary sensitivity)

Origins `2026-04-05` through `2026-04-19`, same 14 d / 2 d design. This is not used for selection.

| Design | Windows | Frequency | Recency | Combined |
|---|---|---|---|---|
| 1-day_offset | 8 | 0.5034 | 0.4883 | 0.4866 |

On this offset grid the frequency baseline is higher than both recency and the selected combined model, which is a direct warning against reading the primary validation ordering as robust.

## 6. Experiment 5 — Duplicate sensitivity

The saved Experiment 5 outputs include both validation and test windows because the runner evaluates all eight primary windows. Every table and conclusion in this section filters to the four held-out **test** windows (`scope == "test"`); validation rows are present in the CSV files but are not used for the duplicate-sensitivity claims.

### 6.1 Variant comparison at K=100

Eligible universe, mean across the four test windows.

| Variant | Freq NDCG | Freq Prec | Freq Capture | Rec NDCG | Rec Prec | Rec Capture | Comb NDCG | Comb Prec | Comb Capture |
|---|---|---|---|---|---|---|---|---|---|
| Flagged burst records excluded | 0.4467 | 0.5359 | 0.2017 | 0.4428 | 0.5225 | 0.1911 | 0.4468 | 0.5300 | 0.1940 |
| All records | 0.4603 | 0.5273 | 0.2031 | 0.4490 | 0.5175 | 0.1933 | 0.4564 | 0.5325 | 0.1978 |

### 6.2 Paired deltas (all records minus flagged-excluded)

| Model | Metric | Mean difference ± SD | Windows + / 0 / − |
|---|---|---|---|
| combined_a0.5_H3 | IncidentCapture | 0.0038 ± 0.0042 | 3 / 0 / 1 |
| combined_a0.5_H3 | NDCG | 0.0096 ± 0.0112 | 4 / 0 / 0 |
| combined_a0.5_H3 | Precision | 0.0025 ± 0.0050 | 1 / 3 / 0 |
| recency_H7 | IncidentCapture | 0.0021 ± 0.0045 | 3 / 0 / 1 |
| recency_H7 | NDCG | 0.0062 ± 0.0128 | 3 / 0 / 1 |
| recency_H7 | Precision | -0.0050 ± 0.0100 | 0 / 3 / 1 |

### 6.3 Score-vector agreement

Spearman rank correlation and top-100 Jaccard overlap, averaged over test windows.

| Universe | Model | Mean Spearman | Mean Jaccard@100 |
|---|---|---|---|
| eligible | Frequency | 0.99329 | 0.9231 |
| eligible | Recency (H=7) | 0.99511 | 0.9518 |
| eligible | Combined (α=0.5, H=3) | 0.99529 | 0.9469 |
| full | Frequency | 0.99993 | 0.9231 |
| full | Recency (H=7) | 0.99995 | 0.9518 |
| full | Combined (α=0.5, H=3) | 0.99995 | 0.9469 |

### 6.4 Top cell (test windows)

| Model | Mean score change | Min score change | Max score change | Windows with rank change |
|---|---|---|---|---|
| Frequency | -0.0747 | -0.1644 | 0.0000 | 2/4 |
| Recency (H=7) | -0.0207 | -0.0829 | 0.0000 | 1/4 |
| Combined (α=0.5, H=3) | 0.0118 | -0.0822 | 0.1295 | 1/4 |

Duplicate exclusion changes graded scores and can displace the top cell, but does not overturn the broad ranking. The flagged-excluded top cell falls to all-records rank 2 in 8 of the 20 model-window test cases (five of five on 2026-04-12, three of five on 2026-04-14, none on the remaining two windows); in the other cases it stays first. Score magnitudes move more than membership, and the duplicate decision is not immaterial for graded metrics, but it is also not large enough to reverse the main conclusion.

## 7. Interpretation

1. **Frequency is a strong baseline.** Recency-only does not beat frequency on the aggregate held-out headline metrics (NDCG@100 0.4428 vs 0.4467; Precision 0.5225 vs 0.5359; IncidentCapture 0.1911 vs 0.2017).
2. **The validation-selected combination does not reproduce a meaningful test gain.** It ties frequency on NDCG@100 (0.4468 vs 0.4467) but is lower on Precision@100 and IncidentCapture@100 in most or all test windows. This is a null/mixed result, not evidence that recency improves prediction.
3. **Test-window variability is large relative to the differences.** Per-window NDCG ranges from roughly 0.41 to 0.50 at K=100, while model differences at the same window are typically smaller than 0.02.
4. **The origin-offset sensitivity check reverses the ordering.** On the one-day offset grid, frequency leads both alternatives. This reinforces that the selected combined configuration is not robustly superior.
5. **Duplicate exclusion matters for graded metrics but not for the main qualitative conclusion.** All-records scores are highly rank-correlated with flagged-excluded scores, yet graded metrics shift in both directions depending on model and K.

No claim of statistical significance, population-level generalisation, physical waste prediction, production readiness, or transfer to Chennai/India is made. Four held-out windows are not a random sample of independent locations or periods.

## 8. Limitations and unresolved issues

- The extract is a latest-10,000-record time-limited sample with incomplete historical coverage; true arrival rates and long-run seasonality are unknown.
- 18.95% of future-positive cell-windows in the feasibility audit had no 14-day history. History-based scores cannot rank them; full-universe metrics expose this cost.
- The primary horizon is 2 days. Longer horizons change label prevalence and are only described descriptively in Experiment 4.
- The fixed 14-day observation window truncates older predictive history. Expanding-window designs were not evaluated.
- Max normalisation is sensitive to a single extreme hotspot and changes across origins. The planned `log1p` and rank-normalisation sensitivity experiments were **not executed**. Normalization robustness is therefore **not established**, and the primary results should be read as conditional on max normalisation rather than as evidence that the conclusion is normalization-invariant.
- Ties are handled by expected metrics over 100 seeded permutations. This is reproducible but does not remove the underlying discreteness of integer frequency scores.
- NDCG gain choice matters for the absolute level: binary > log2 > 2^y−1. The model ordering also changes slightly under 2^y−1, where recency is marginally highest. This is a gain-sensitivity caveat, not evidence for recency.
- Only 40 test model-window observations (5 models × 4 windows per universe) are available at each K; between-window dependence is not modelled.
- The full-universe percentage K values are fixed at 451 and 902 as approved, whereas eligible-universe percentages are rounded up per window. The realised K is stored in every row.
- No causal or environmental interpretation is supported: the outcome is future citizen reporting, not measured waste.

## 9. Reproducibility

Commands, in order:

```bash
python -m research.experiments.exp3_frequency_vs_recency
python -m research.experiments.exp4_temporal_sensitivity
python -m research.experiments.exp5_duplicate_sensitivity
python -m research.experiments.build_phase3_report
python -m pytest research/tests -q
```

Seeds: tie permutations and permutation-based metric expectations use seed 42 with 100 draws. No random train/test split is used anywhere.

### 9.1 Primary output files

| Path | Content |
|---|---|
| `research/results/temporal/exp3/validation_parameter_selection.csv` | All 25 validation configurations and selection flags |
| `research/results/temporal/exp3/validation_per_window_metrics.csv` | Validation metrics for every model, K, metric, universe and tie mode |
| `research/results/temporal/exp3/test_per_window_metrics.csv` | Held-out test metrics, same schema |
| `research/results/temporal/exp3/test_aggregate_metrics.csv` | Mean/SD/median/min/max across test windows |
| `research/results/temporal/exp3/test_paired_differences.csv` | Per-window model-minus-frequency deltas |
| `research/results/temporal/exp3/test_paired_summary.csv` | Paired-delta aggregates and sign counts |
| `research/results/temporal/exp3/tie_diagnostics.csv` | K-boundary tie diagnostics |
| `research/results/temporal/exp3/ndcg_gain_sensitivity.csv` | NDCG under log2, 2^y−1 and binary gains |
| `research/results/temporal/exp3/scores/` | Per-window cell scores and labels |
| `research/results/temporal/exp4/*.csv` | Observation/horizon/half-life/weight/origin-offset sensitivity |
| `research/results/temporal/exp5/*.csv` | Variant comparison, deltas, Spearman/Jaccard, top-cell changes (validation and test scopes saved; report uses test) |
| `research/results/temporal/exp3/exp3_summary.json` | Frozen selection and run metadata |

### 9.2 Implementation files

| File | Responsibility |
|---|---|
| `research/temporal/temporal_splitter.py` | Exact windows, masks, chronological and leakage assertions |
| `research/temporal/frequency_scorer.py` | Historical frequency |
| `research/temporal/recency_scorer.py` | Exponential recency and half-life conversion |
| `research/temporal/risk_scorer.py` | Historical-max normalisation and combined scores |
| `research/temporal/future_label_generator.py` | Strict half-open label counts |
| `research/temporal/temporal_metrics.py` | Precision, recall, capture, NDCG, lift, tie handling |
| `research/temporal/ranking_evaluator.py` | Per-window evaluation, lift rows, aggregation, paired differences |
| `research/temporal/experiment_core.py` | Shared contexts, configurations, validation-only selection |
| `research/experiments/exp3_frequency_vs_recency.py` | Experiment 3 runner |
| `research/experiments/exp4_temporal_sensitivity.py` | Experiment 4 runner |
| `research/experiments/exp5_duplicate_sensitivity.py` | Experiment 5 runner |
| `research/experiments/build_phase3_report.py` | This report generator |
| `research/tests/test_temporal_*.py`, `test_future_labels.py`, `test_duplicate_flags.py` | Stage 2 tests |

Phase 1, Phase 2, the Next.js frontend and Supabase were not modified.

## 10. Bottom line

On the approved four-window held-out test, **recency does not deliver a consistent improvement over historical frequency** on the primary metric and design, and the validation-selected combined score does not deliver a material or consistent gain. The scientifically defensible conclusion is a null/mixed result: frequency is a strong baseline; the validation-selected combined configuration is at best a near-tie on NDCG@100 and is lower on Precision@100 and IncidentCapture@100; recency-only is lower on all three headline metrics. This precision and capture statement is restricted to the **selected** combined configuration. The exploratory `combined_a0.75_H3` weight has slightly higher Precision@100 than frequency-only while its NDCG@100 is lower, so the report does not claim that every exploratory combined weight is worse on every metric. The `2^y − 1` gain check gives recency a marginal lead, which is a caveat about gain sensitivity rather than evidence of an improvement. Results are conditional on max normalisation; `log1p` and rank-normalisation robustness was not tested.
