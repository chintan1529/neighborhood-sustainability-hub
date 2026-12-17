# Phase 3 Feasibility Report
## Temporal Prioritization and Chronological Evaluation

**Project:** NHS (Neighborhood Sustainability Hub) — geospatial hotspot identification and risk-based waste-report prioritization  
**Phase:** 3, Stage 1 — repository inspection and dataset feasibility  
**Dataset:** cleaned NYC 311 sanitation benchmark (`research/data/nyc311/cleaned/nyc311_cleaned.csv`)  
**Spatial frame:** Phase 2 unified 500 m tessellation, EPSG:32618 (UTM Zone 18N)  
**Audit code:** `research/temporal/feasibility_audit.py`  
**Machine-readable outputs:** `research/results/temporal/feasibility/`  
**Status:** Stage 1 complete. No temporal scorer, splitter, metric, or experiment pipeline has been implemented yet.

---

## 1. Executive decision

The dataset **does support a small, controlled chronological evaluation**, but it does **not** support strong confirmatory claims, reliable significance testing, or claims that any model generalises beyond this benchmark.

The recommended primary design is:

| Design element | Recommendation |
|---|---|
| Spatial unit | Phase 2 500 m grid, 9,024 cells, fixed bounds |
| Observation window | **14 complete UTC days** |
| Prediction horizon | **2 complete UTC days** |
| Rolling-origin stride | 2 days (non-overlapping prediction blocks) |
| Evaluation windows | **8** total: **4 validation**, **4 held-out test** |
| Primary data variant | **Burst-duplicate-flagged records excluded** (9,768 records) |
| Sensitivity data variant | All 10,000 records |
| Primary candidate set | Cells with ≥1 report in the observation window (“eligible” cells) |
| Secondary candidate set | All 9,024 cells |
| Primary selection metric | Mean validation NDCG@100 |
| Primary test period | 2026-04-12 to 2026-04-20 UTC |

The 14-day / 2-day design is selected because it is the **largest observation window that still provides eight non-overlapping chronological evaluation blocks** (four validation, four test) while giving 81.05% of future-positive cells some prior history. A 14-day / 3-day design yields only five blocks, which is insufficient for a 4/4 validation–test split. A 7-day / 3-day design also yields eight blocks, but only 64.28% of future-positive cells have prior history, so more than one third of positive labels are outside the reach of any score based on historical activity.

The experiment should be reported as **exploratory and benchmark-specific**, not as evidence of production readiness or generalisable superiority.

---

## 2. Repository inspection

### 2.1 Relevant existing components

The repository already contains a completed Phase 1 data-foundation pipeline and a completed Phase 2 spatial engine. Phase 3 must reuse them rather than duplicate them.

| Area | Existing component | Role for Phase 3 |
|---|---|---|
| Phase 1 | `research/data_foundation/loader.py` | Source loading and SHA-256 provenance |
| Phase 1 | `research/data_foundation/cleaner.py` | Validation, timestamp normalization, chronological ordering, burst-duplicate flags |
| Phase 1 | `research/data_foundation/normalizer.py` | Coordinate/timestamp normalization |
| Phase 1 | `research/data_foundation/quality_report.py` | Data-quality reporting |
| Phase 1 | `research/data/nyc311/cleaned/nyc311_cleaned.csv` | Analysis dataset |
| Phase 1 | `research/data/nyc311/cleaned/metadata.json` | Cleaning audit and temporal domain |
| Phase 2 | `research/spatial/coordinate_transform.py` | EPSG:4326 ↔ EPSG:32618 projection |
| Phase 2 | `research/spatial/grid_aggregator.py` | Metric 500 m cell assignment |
| Phase 2 | `research/spatial/spatial_adapter.py` | Unified tessellation framework |
| Phase 2 | `research/results/spatial/unified_tessellation_scores.csv` | Immutable 9,024-cell evaluation frame |
| Phase 2 | `research/experiments/exp1_spatial_comparison.py` | Spatial experiment conventions |
| Phase 2 | `research/experiments/exp2_parameter_sensitivity.py` | Spatial sensitivity conventions |

No Phase 3 temporal modules existed before this audit. The new package is intentionally limited to `research/temporal/feasibility_audit.py`.

### 2.2 Spatial frame validation

The audit did not refit the spatial bounds from a temporal subset. Refitting would change cell identities and break comparability with Phase 2. Instead, the audit:

1. loads `unified_tessellation_scores.csv`;
2. recovers its exact bounds and 500 m resolution;
3. reconstructs the grid with `MetricGridAggregator`;
4. verifies cell identifiers and counts against the saved Phase 2 output.

The verification passed exactly:

- 94 columns × 96 rows = **9,024 cells**;
- resolution = **500 m**;
- saved `count` total = **10,000**;
- reconstructed cell IDs and counts match the Phase 2 file exactly.

Regression check: the existing research test suite (`python -m pytest research/tests -q`) passes **34 tests**. No Phase 1 or Phase 2 test was modified.

Phase 3 uses the saved tessellation for **geometry and cell identity only**. The Phase 2 `count` and spatial score columns are all-record static aggregates; they must not be reused as Phase 3 temporal scores. Frequency and recency are recomputed from the filtered records at each origin.

### 2.3 Documentation inconsistency found (does not affect the analysis CSV)

Two Phase 1 human-readable reports are currently stale:

- `research/data/nyc311/PROVENANCE.md`
- `research/data/nyc311/DATA_QUALITY_REPORT.md`

Both describe a **2-record pytest end-to-end run** whose raw source was a 398-byte temporary file, not the 10,000-record benchmark. In contrast:

- `research/data/nyc311/cleaned/metadata.json` records 10,000 raw and 10,000 valid records, SHA-256 `991d3689…`, and a 31.73-day span;
- `research/data/nyc311/cleaned/nyc311_cleaned.csv` contains 10,000 records;
- the Phase 2 tessellation also totals 10,000 records.

The cleaned CSV and metadata are internally consistent and are the authoritative inputs for Phase 3. The stale reports are a **reproducibility/documentation defect**, likely caused by tests writing their synthetic fixtures into the production report paths. They should be restored or guarded, but Phase 3 must not silently rewrite Phase 1 outputs. This report records the discrepancy and proceeds with the verified CSV.

`research/data/nyc311/dataset_summary.md` is an application-level transformed summary (NHS categories and 65 zones), not the cleaned Phase 3 analysis table. Its displayed date order is reversed and its taxonomy does not match the cleaned benchmark. It should not be cited as the Phase 3 temporal dataset description.

---

## 3. Dataset and provenance limitations

### 3.1 Source and sampling

The NYC 311 fetcher uses:

- complaint types: Dirty Condition, Illegal Dumping, Sanitation Condition, Overflowing Litter Baskets, Dumpster Complaint, Litter Basket Complaint;
- `$order=created_date DESC`;
- `$limit=10000`;
- a minimum date of 2024-06-01, although the limit binds first.

The dataset is therefore a **latest-10,000-record time-limited extract with incomplete historical coverage** at fetch time, not a complete municipal census and not a randomly sampled period. Daily counts are plausible and internally consistent, but completeness of the underlying reporting process cannot be verified from the file alone. This is a limitation on any claim about true temporal arrival rates.

### 3.2 Reporting-process limitation

NYC 311 records measure **citizen reporting**, not physical waste accumulation. Reporting propensity, civic trust, and neighbourhood demographics affect counts. Phase 3 can compare prioritisation methods on observed report activity; it cannot claim to measure environmental pollution or objective waste volume.

### 3.3 Spatial-frame limitation

The 9,024-cell grid is a padded rectangular UTM bounding box, not a land-mask of NYC. It includes water, parks, and unpopulated or unreporting areas. **77.77% of cells have zero reports over the full 31.73 days.** This is why the primary ranking universe should be cells with historical activity; full-tessellation metrics are reported as a secondary, operationally pessimistic view.

---

## 4. Required feasibility findings

All counts below are computed from the cleaned CSV and the fixed Phase 2 tessellation. The audit uses the flagged-burst-records-excluded variant (9,768 records; `is_burst_duplicate == False`) for temporal-window counts unless stated otherwise. That label is an operational description and does not assert that every flagged record is a confirmed physical duplicate.

### 4.1 Exact minimum and maximum timestamps

| Item | Value |
|---|---|
| Minimum UTC timestamp | **2026-03-20T11:11:42Z** |
| Maximum UTC timestamp | **2026-04-21T04:46:05Z** |
| Exact span | **31.732211 days** |
| First complete UTC day | 2026-03-21 |
| Last complete UTC day | 2026-04-20 |
| Partial first day | 2026-03-20, 292 reports from 11:11:42 onward |
| Partial last day | 2026-04-21, 31 reports until 04:46:05 |

The first and last UTC calendar days are partial. All Phase 3 windows must therefore begin at or after 2026-03-21T00:00Z and end at or before 2026-04-21T00:00Z. The 31 reports on 2026-04-21 are not used as labels or history in the primary design.

- Maximum inter-report gap: **4.178 hours**
- Median inter-report gap: **131 seconds**
- Distinct UTC hours containing at least one report: **721 of 762** hours in the span
- No multi-day reporting blackout was found.

### 4.2 Number of distinct observation days

| Measure | Value |
|---|---|
| Distinct UTC calendar dates | **33** |
| Complete 24-hour UTC days | **31** |
| Distinct local (America/New_York) dates | **33** |

The 31 complete UTC days are the usable temporal foundation. Thirty-three dates appear only because the first and last days are partial.

### 4.3 Reports per day

Complete UTC days, 2026-03-21 through 2026-04-20:

| Variant | Mean | SD | Min | Max | Median | Total |
|---|---:|---:|---:|---:|---:|---:|
| All records | **312.16** | 62.62 | 201 | 446 | 299 | 9,677 |
| Deduplicated | **304.84** | 60.56 | 197 | 431 | 293 | 9,450 |

Daily volumes are variable but not degenerate. There are no zero-report days in the complete period. The full daily series is in `research/results/temporal/feasibility/daily_counts.csv`.

### 4.4 Reports per 500 m grid cell

Over the full 31.73-day period:

| Variant | Zero cells | One report | Multiple reports | Active cells | Max reports | Mean active | Median active | p95 active |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| All records | 7,018 | 478 | 1,528 | 2,006 | 153 | 4.99 | 3 | 15 |
| Deduplicated | 7,018 | 485 | 1,521 | 2,006 | 113 | 4.87 | 3 | 15 |

### 4.5 Percentage of cells with zero, one, and multiple reports

| Variant | Zero | One | Multiple | Active |
|---|---:|---:|---:|---:|
| All records | **77.77%** | **5.30%** | **16.93%** | **22.23%** |
| Deduplicated | **77.77%** | **5.37%** | **16.86%** | **22.23%** |

Within any 14-day observation window the distribution is even sparser:

- zero-report cells: **82.79%–83.78%**
- one-report cells: **6.15%–6.59%**
- multiple-report cells: **9.91%–10.63%**
- active cells: **1,464–1,553**
- maximum historical count in a cell: **41–65** across the eight primary windows

This sparsity is a central design constraint. Normalisation and tie handling must explicitly handle a large mass at zero and many ties at low integer counts.

### 4.6 Duplicate-flagged records

Phase 1 flagged burst duplicates rather than deleting them. In this report and in Stage 2, the variant that removes `is_burst_duplicate == True` rows is called **flagged burst records excluded**. This is an operational filter, not a claim that every flagged record is a confirmed physical duplicate; the flags and group identifiers remain in the source file.

The flag structure is:

| Item | Value |
|---|---:|
| Flagged records (`is_burst_duplicate=True`) | **232** |
| Share of all records | **2.32%** |
| Unique burst groups | **213** |
| Rows carrying a `burst_group_id` | **445** |
| Unflagged anchors | **213** |
| Groups with exactly one anchor | **213 of 213** |
| Group sizes | 195 groups of 2; 17 groups of 3; 1 group of 4 |
| Unique exact coordinates, all records | 7,679 |
| Unique exact coordinates, flagged burst records excluded | 7,679 |
| Cells affected by duplicate removal | **156** |
| Maximum duplicates removed from one cell | **40** |

The duplicate flags are spatially concentrated. The top cell `GRID_500M_C0054_R0076` falls from **153 to 113** reports when the 232 flagged records are excluded, a **26.14%** reduction. Its rank remains first, but its margin over the next cell changes materially. This is exactly the kind of effect Experiment 5 must quantify.

Across the eight primary 14 d / 2 d windows, duplicate exclusion leaves the number of future-positive cells unchanged at **3,382**, but reduces future report counts from **4,718 to 4,619** (a **2.10%** reduction). The expected duplicate effect is therefore concentrated in graded metrics (NDCG and incident capture) and in the top cell’s frequency score, rather than in binary positive-cell counts. Experiment 5 will test that expectation rather than assume it.

Excluding flagged records leaves one anchor per burst group. That is a defensible “one physical/reporting event per burst” interpretation, not a silent deletion: the flags and group IDs remain in the source file, and the all-records result is retained as a sensitivity analysis.

### 4.7 Records available after excluding duplicate-flagged observations

**9,768 records** remain (`10,000 − 232`). The spatial support is unchanged: **2,006 active cells** in both variants.

### 4.8 Future incident-positive cells under candidate prediction horizons

The table below uses deduplicated records, full-day UTC boundaries, non-overlapping prediction blocks (stride = horizon), and the fixed 9,024-cell tessellation. A “future-positive cell” is a cell with at least one report in the horizon. Counts are the mean per window; ranges are across windows.

| Observation window | Horizon | Windows | Mean future-positive cells | Range | Future-positive cells with prior history | Share with history |
|---:|---:|---:|---:|---:|---:|---:|
| 7 d | 1 d | 24 | 244.46 | 169–325 | 165.54 | 67.72% |
| 7 d | 2 d | 12 | 436.67 | 337–553 | 286.67 | 65.65% |
| 7 d | 3 d | 8 | 596.00 | 493–696 | 383.12 | 64.28% |
| 7 d | 7 d | 3 | 1,064.33 | 985–1,111 | 620.00 | 58.25% |
| 10 d | 1 d | 21 | 244.52 | 169–325 | 185.76 | 75.97% |
| 10 d | 2 d | 10 | 436.70 | 319–554 | 321.90 | 73.71% |
| 10 d | 3 d | 7 | 596.86 | 493–696 | 431.57 | 72.31% |
| 10 d | 7 d | 3 | 1,044.00 | 1,001–1,080 | 705.00 | 67.53% |
| 14 d | 1 d | 17 | 236.00 | 169–324 | 194.82 | 82.55% |
| **14 d** | **2 d** | **8** | **422.75** | **319–543** | **342.62** | **81.05%** |
| 14 d | 3 d | 5 | 591.40 | 511–750 | 474.00 | 80.15% |
| 14 d | 7 d | 2 | 1,048.00 | 985–1,111 | 804.00 | 76.72% |
| 21 d | 1 d | 10 | 241.10 | 169–324 | 214.20 | 88.84% |
| 21 d | 2 d | 5 | 430.20 | 337–553 | 378.20 | 87.91% |
| 21 d | 3 d | 3 | 591.67 | 490–710 | 516.00 | 87.21% |
| 21 d | 7 d | 1 | 1,111.00 | — | 938.00 | 84.43% |

The number of future-positive cells is driven mainly by the horizon, not by the observation window. The observation window determines how many of those positives are **reachable** by a historically based score. That is the key trade-off.

### 4.9 Whether sufficient chronological windows exist for training, validation, and final testing

The number of non-overlapping chronological blocks is:

| Observation window | Horizon 1 d | Horizon 2 d | Horizon 3 d | Horizon 7 d |
|---:|---:|---:|---:|---:|
| 7 d | 24 | 12 | 8 | 3 |
| 10 d | 21 | 10 | 7 | 3 |
| 14 d | 17 | **8** | 5 | 2 |
| 21 d | 10 | 5 | 3 | 1 |

A design with fewer than eight blocks cannot support a balanced 4/4 validation–test split with any margin. Therefore:

- **14 d / 2 d** is the largest observation window with eight blocks: **4 validation + 4 test**.
- **14 d / 3 d** gives five blocks: at most **2 validation + 3 test**, too few for stable parameter selection.
- **7 d / 3 d** gives eight blocks but only **64.28%** history coverage.
- **21 d / 2 d** gives five blocks; **21 d / 3 d** gives three; **21 d / 7 d** gives one. These are too few for a confirmatory temporal split.
- **10 d / 2 d** gives ten blocks, but only 73.71% history coverage. It is a reasonable sensitivity design, not the primary one.

The eight 14 d / 2 d windows are non-overlapping in their **prediction labels**, because each horizon is two days and origins advance by two days. Their **observation windows overlap** by 12 days, so the windows are not independent observations. This must be stated in every uncertainty discussion.

### 4.10 Whether the dataset supports a meaningful temporal evaluation

**Conditionally yes, for an exploratory comparative evaluation.**

Supporting evidence:

1. There are 31 complete days and stable daily volume (~305 deduplicated reports/day).
2. A 14-day history gives 1,464–1,553 historically active cells per window.
3. A 2-day horizon gives 319–543 future-positive cells per window, which is large enough for top-K ranking metrics.
4. 81.05% of future-positive cells have some prior 14-day history, so the majority of labels are reachable by a historical score.
5. There is detectable persistence and recency structure (Section 5).
6. Eight non-overlapping prediction blocks permit a 4/4 validation–test split.

Limiting evidence:

1. Only 31.73 days of data, so there are only eight 14 d / 2 d blocks; four test windows is a very small sample for uncertainty estimation.
2. 18.95% of future-positive cells have no report in the preceding 14 days. No frequency/recency model can rank them above zero-history cells using only historical activity.
3. Observation windows overlap heavily, so the eight blocks are not independent.
4. The dataset is a 10,000-record right-truncated snapshot from one city, with reporting bias.
5. 77.77% of the full tessellation is empty over the whole period; full-universe metrics are dominated by structural zeros.

The appropriate claim is therefore: **“On this 31.73-day NYC 311 benchmark, under a fixed chronological protocol, we can measure whether recency improves ranking over frequency.”** The inappropriate claim is: **“Recency is proven to improve future hotspot prediction in general.”**

---

## 5. Preliminary temporal signal diagnostics

These are **descriptive diagnostics, not model results**. They are pooled cell-window observations and are not independent. Their purpose is to decide whether a temporal experiment is worth running and to identify where recency could plausibly add value.

### 5.1 Future positives reachable from history

For the 14 d / 2 d design, pooled across the eight windows:

| Measure | Value |
|---|---:|
| Future-positive cell-window observations | 3,382 |
| With ≥1 report in the preceding 14 days | 2,741 |
| Share with prior history | **81.05%** |
| With no prior history | 641 |
| Share with no prior history | **18.95%** |

Conditional on being historically active, the mean future-positive rate is **22.79%**. This is the relevant base rate for the eligible-cell ranking universe.

### 5.2 Crude recency effect within historically active cells

For each threshold *d*, compare cells active in the last *d* days with cells that are historically active but not active in the last *d* days. Pooled across the eight primary windows:

| Recent activity threshold | Recent n | P(future positive \| recent) | Stale n | P(future positive \| stale) | Risk ratio |
|---:|---:|---:|---:|---:|---:|
| Last 1 day | 1,985 | 33.35% | 10,056 | 20.67% | **1.61** |
| Last 2 days | 3,494 | 31.08% | 8,547 | 19.36% | **1.61** |
| Last 3 days | 4,860 | 29.44% | 7,181 | 18.24% | **1.61** |
| Last 7 days | 8,406 | 26.17% | 3,635 | 14.88% | **1.76** |
| Last 14 days | 12,041 | 22.76% | 0 | — | — |

### 5.3 Frequency strata

Pooled historical-frequency strata among historically active cell-windows:

| Historical frequency in 14 d | Cell-window observations | Future-positive count | P(future positive) | Mean future count |
|---:|---:|---:|---:|---:|
| 1 | 4,650 | 635 | **13.66%** | 0.17 |
| 2 | 2,786 | 534 | **19.17%** | 0.24 |
| 3–4 | 2,600 | 672 | **25.85%** | 0.34 |
| 5–9 | 1,617 | 662 | **40.94%** | 0.63 |
| 10–19 | 340 | 199 | **58.53%** | 1.06 |
| 20+ | 48 | 39 | **81.25%** | 3.23 |

Frequency is strongly associated with future activity. Any recency model must be compared against this strong baseline, not against a random baseline alone.

### 5.4 Conditional recency effect by frequency stratum

Risk ratio for 3-day recent activity vs 3-day stale activity, within each historical-frequency stratum:

| Historical frequency | Recent n | P(future positive \| recent) | Stale n | P(future positive \| stale) | Risk ratio |
|---:|---:|---:|---:|---:|---:|
| 1 | 991 | 13.22% | 3,659 | 13.77% | **0.96** |
| 2 | 1,020 | 19.90% | 1,766 | 18.74% | **1.06** |
| 3–4 | 1,332 | 27.40% | 1,268 | 24.21% | **1.13** |
| 5–9 | 1,170 | 44.27% | 447 | 32.21% | **1.37** |
| 10–19 | 302 | 58.28% | 38 | 60.53% | **0.96** |
| 20+ | 45 | 84.44% | 3 | 33.33% | **2.53** |

Interpretation:

- The crude recency effect (~1.6×) partly reflects the fact that recently active cells also tend to be high-frequency cells.
- After conditioning on frequency, the recency effect is small for singleton cells, modest for 3–4-report cells, and largest for 5–9-report cells.
- The 20+ stratum has only three stale observations; its 2.53 risk ratio is numerically unstable and must not be interpreted as a reliable effect.
- A combined frequency–recency model therefore has a plausible but **modest and conditional** opportunity. It may improve mid-frequency ranking; it is unlikely to rescue cells with no history. Whether it improves top-K metrics is an empirical question for Experiment 3.

---

## 6. Proposed primary experimental design

This design is proposed for approval before Stage 2. It is intentionally small, pre-registered, and leak-free.

### 6.1 Spatial and temporal units

- **Spatial unit:** fixed Phase 2 500 m cell (`GRID_500M_*`), 9,024 cells.
- **Temporal unit:** complete UTC days. No local-day boundaries are used for the experiment because the source timestamps have already been normalized to UTC and UTC-day boundaries avoid DST artifacts.
- **History interval for origin *t*:** `[t − 14 days, t)`; strictly `timestamp_utc < t`.
- **Label interval for origin *t*:** `[t, t + 2 days)`; strictly `t ≤ timestamp_utc < t + 2 days`.
- **Origin stride:** 2 days, so label intervals do not overlap.
- **Primary data variant:** 9,768 records with flagged burst records excluded (`is_burst_duplicate == False`). The flags remain in the source; Experiment 5 compares all 10,000.
- **Duplicate rule consistency:** the same duplicate rule is applied to history and labels within each variant. The deduplicated primary uses deduplicated history and deduplicated labels; the all-records sensitivity uses all records for both. Definitions are never mixed.
- **Primary candidate universe:** cells with at least one report in `[t − 14 days, t)`, i.e. historically eligible cells. This conditions only on information available at *t*.
- **Secondary universe:** all 9,024 cells.

### 6.2 Exact chronological windows

All timestamps are UTC. The first four windows are validation; the last four are held-out test.

| Split | Origin *t* | History start | History end | Label end |
|---|---|---|---|---|
| Validation | 2026-04-04T00:00Z | 2026-03-21T00:00Z | 2026-04-04T00:00Z | 2026-04-06T00:00Z |
| Validation | 2026-04-06T00:00Z | 2026-03-23T00:00Z | 2026-04-06T00:00Z | 2026-04-08T00:00Z |
| Validation | 2026-04-08T00:00Z | 2026-03-25T00:00Z | 2026-04-08T00:00Z | 2026-04-10T00:00Z |
| Validation | 2026-04-10T00:00Z | 2026-03-27T00:00Z | 2026-04-10T00:00Z | 2026-04-12T00:00Z |
| Test | 2026-04-12T00:00Z | 2026-03-29T00:00Z | 2026-04-12T00:00Z | 2026-04-14T00:00Z |
| Test | 2026-04-14T00:00Z | 2026-03-31T00:00Z | 2026-04-14T00:00Z | 2026-04-16T00:00Z |
| Test | 2026-04-16T00:00Z | 2026-04-02T00:00Z | 2026-04-16T00:00Z | 2026-04-18T00:00Z |
| Test | 2026-04-18T00:00Z | 2026-04-04T00:00Z | 2026-04-18T00:00Z | 2026-04-20T00:00Z |

Summary:

| Split | Windows | Future-positive cell labels | With history | New positives | Mean eligible cells | Mean active-cell base rate |
|---|---:|---:|---:|---:|---:|---:|
| Validation | 4 | 1,621 | 1,334 (82.30%) | 287 | ~1,536 | 21.72% |
| Test | 4 | 1,761 | 1,407 (79.90%) | 354 | ~1,474 | 23.87% |
| Total | 8 | 3,382 | 2,741 (81.05%) | 641 | ~1,505 | 22.79% |

The test period is 2026-04-12 to 2026-04-20. The final complete day (2026-04-20) and the partial day (2026-04-21) are not used as labels in this design. That is deliberate: using the partial final day would create an unequal horizon. A one-day origin-offset robustness check (origins 2026-04-05 through 2026-04-19, which uses 2026-04-20 as a label day and leaves 2026-03-21 unused) will be reported in Experiment 4 as a boundary-sensitivity analysis. It is not used for model selection.

### 6.3 Models

All models use the same cell set, history interval, and labels at each origin. Only the score changes.

#### Model A — Historical frequency

\[
F_i(t) = \sum_{j \in \text{cell } i} \mathbf{1}\left[t - 14\text{ days} \le t_j < t\right]
\]

This is the count of historical reports in the cell during the observation window. It is the baseline prioritisation method.

#### Model B — Exponential recency

\[
R_i(t) = \sum_{\substack{j \in \text{cell } i \\ t - 14\text{ days} \le t_j < t}}
\exp\left[-\lambda \left(t - t_j\right)\right],
\qquad
\lambda = \frac{\ln 2}{H}
\]

where \(H\) is the half-life in days and \(t - t_j\) is measured in days. Only reports inside the same 14-day history interval and strictly before \(t\) are used.

Candidate half-lives: **1, 3, 7, and 14 days**. All are feasible with a 14-day observation window. With a 7-day window, the 14-day half-life is technically computable but produces almost no decay; it should be flagged as a truncated-window artefact if reported.

#### Model C — Combined frequency and recency

\[
RF_i(t) = \alpha \, F^{norm}_i(t) + \beta \, R^{norm}_i(t),
\qquad \alpha + \beta = 1,\quad \alpha,\beta \ge 0
\]

Weight candidates: \(\alpha \in \{0, 0.25, 0.50, 0.75, 1\}\), with \(\beta = 1-\alpha\). The endpoints are the pure recency and pure frequency models; the interior weights are the combined models.

### 6.4 Normalisation

For each origin, normalise using **historical data only**:

\[
F^{norm}_i = \frac{F_i}{\max_j F_j},
\qquad
R^{norm}_i = \frac{R_i}{\max_j R_j}
\]

where the maxima are taken over all 9,024 cells using only reports before *t*. If a maximum is zero, all normalised values are zero.

Why this normalisation:

- It preserves zero for zero-history cells, which is essential given 77.77% structural zeros.
- It preserves the ratio between counts and does not turn a one-report cell into zero, which a min–max over eligible cells would do.
- It is simple, deterministic, and requires no future data.

Limitations to document:

- The maximum is sensitive to a single extreme hotspot. In the full dataset the top cell has 153 reports, so frequency normalisation compresses most active cells into a small range.
- The normalisation changes across origins as the maximum changes.
- It is not a probabilistic calibration; scores are only comparable within an origin.

Planned sensitivity analyses:

- `log1p` transformation before max scaling: \(F^{norm}_i = \log(1+F_i)/\max_j \log(1+F_j)\), and similarly for recency.
- Rank normalisation within the eligible set.
- Report whether conclusions depend on the normalisation choice.

### 6.5 Tie handling

Many cells share the same low integer frequency. A deterministic tie-break by ascending `cell_id` is reproducible but arbitrary. The primary evaluation should therefore use **expected metrics over 100 random permutations within tied score groups, with seed 42**, and report the deterministic-lexical result as a sensitivity check. The random seed and number of draws must be recorded.

If expected tie-breaking is too complex for the first implementation, the minimum acceptable approach is:

1. deterministic lexical tie-break for the main table;
2. a tie-sensitivity experiment with 100 random tie-breaks;
3. explicit reporting of how many cells are tied at the K-th score.

### 6.6 Evaluation metrics

For each origin and each model, rank cells by score descending. Let \(y_i\) be the number of future reports in cell \(i\) during the label interval, and let \(z_i = \mathbf{1}[y_i > 0]\).

#### Precision@K

\[
\text{Precision@K} = \frac{1}{K}\sum_{i \in \text{TopK}} z_i
\]

The proportion of the top-K prioritised cells that experience at least one future report.

#### Recall@K / Capture@K

Report two denominators:

\[
\text{Recall}_{\text{all}}@K = \frac{\sum_{i \in \text{TopK}} z_i}{\sum_{i \in \text{all 9,024 cells}} z_i}
\]

\[
\text{Recall}_{\text{eligible}}@K = \frac{\sum_{i \in \text{TopK}} z_i}{\sum_{i \in \text{eligible cells}} z_i}
\]

`Recall_all` measures capture of every future-positive location, including locations that were historically inactive and therefore unrankable by these models. `Recall_eligible` measures capture among locations the model could in principle rank. Both are required; neither alone is sufficient.

#### Incident capture@K

Binary recall treats a cell with one future report and a cell with ten future reports equally. Report a count-weighted capture metric as well:

\[
\text{IncidentCapture}@K = \frac{\sum_{i \in \text{TopK}} y_i}{\sum_{i \in U} y_i}
\]

where \(U\) is the candidate universe (eligible cells in the primary analysis, all 9,024 cells in the secondary analysis). This is the proportion of all future reports captured by the top-K cells. It complements, and does not replace, positive-cell recall. Report both the eligible-universe and full-universe versions; the full-universe version exposes the operational cost of future reports in cells that had no history and therefore could not be ranked.

#### NDCG@K

Primary gain and discount:

\[
g(y_i) = \log_2(1 + y_i),
\qquad
d(\text{rank}) = \frac{1}{\log_2(1 + \text{rank})}
\]

\[
\text{DCG@K} = \sum_{r=1}^{K} \frac{g(y_{(r)})}{\log_2(1+r)}
\]

\[
\text{NDCG@K} = \frac{\text{DCG@K}}{\text{IDCG@K}}
\]

where IDCG@K is computed by sorting the same candidate set by \(y_i\) descending. The log gain is chosen because future counts are heavy-tailed (most positive cells have 1–3 reports; the maximum in a 2-day window is 5–11). A \(2^{y}-1\) gain would let one cell dominate the metric. Sensitivity: report NDCG with \(2^{y}-1\) gain and binary gain \(g(y)=\mathbf{1}[y>0]\).

#### Lift

Two mathematically distinct lifts must be reported and labelled, for both binary precision and incident capture.

**Positive-cell lift:**

\[
\text{Lift}_{\text{random}}@K = \frac{\text{Precision@K}}{p_{\text{base}}},
\qquad
p_{\text{base}} = \frac{\#\{\text{eligible future-positive cells}\}}{\#\{\text{eligible cells}\}}
\]

\[
\text{Lift}_{F}@K = \frac{\text{Precision}_{\text{model}}@K}{\text{Precision}_{F}@K}
\]

**Incident-capture lift:**

\[
\text{Lift}_{\text{capture, random}}@K =
\frac{\text{IncidentCapture}@K}{K/|U|}
\]

because random prioritisation of K cells from a universe of size |U| captures K/|U| of future reports in expectation. The frequency-baseline version is:

\[
\text{Lift}_{\text{capture},F}@K =
\frac{\text{IncidentCapture}_{\text{model}}@K}
{\text{IncidentCapture}_{F}@K}
\]

`Lift_random` compares the model with random prioritisation within the same universe. `Lift_F` compares the model with the frequency baseline. They answer different questions and must not be conflated. The capture-based lift is the direct answer to “what proportion of future incidents did the prioritised cells capture, relative to an appropriate baseline?”

#### K values

Evaluate:

- absolute K: **20, 50, 100, 200**;
- fixed percentages of the eligible universe: **2.5%, 5%, 10%**, rounded up to an integer K per window.

For the full 9,024-cell universe, also report 5% and 10% (451 and 902 cells) as a secondary view, but do not use these as the primary operational K because they exceed the number of historically active cells in some windows.

### 6.7 Parameter selection and test isolation

- Half-life and weight are selected **only on the four validation windows**, using the deduplicated primary data and the eligible-cell universe.
- Model B selects its half-life \(H_R\) by highest mean validation NDCG@100 among the recency-only candidates.
- Model C selects its pair \((\alpha,H)\) by highest mean validation NDCG@100 among the combined candidates with \(0<\alpha<1\).
- Tie-break: higher mean validation Precision@100; if still tied, prefer the model with fewer parameters, then the longer half-life (smoother decay).
- The four test windows are not inspected until the selected configurations are frozen.
- The full 20-configuration grid is reported on validation as a sensitivity surface. On test, report the frozen primary configuration, the two pure baselines, and the pre-registered interior weights at the selected half-life. Any additional test configurations are explicitly exploratory and must not be used to revise the primary choice.
- If a single shared half-life is preferred for interpretability, report Model C at \(H_R\) as a secondary comparison, but keep the validation-selected \((\alpha,H)\) as the primary combined model.
- No test label may be used for normalisation, half-life selection, weight selection, tie-breaking calibration, or duplicate-filter selection.

### 6.8 Experiments

#### Experiment 3 — Frequency vs recency vs combined

Using the frozen primary design:

1. Model A: frequency-only.
2. Model B: recency-only at its validation-selected half-life \(H_R\).
3. Model C: combined at its validation-selected weight \(\alpha\) and half-life \(H\).

Report per-window and aggregate Precision@K, Recall_all@K, Recall_eligible@K, IncidentCapture@K, NDCG@K, positive-cell Lift_random@K, positive-cell Lift_F@K, incident-capture Lift_random@K, and incident-capture Lift_F@K for every K. Report paired differences against Model A on matching windows.

#### Experiment 4 — Temporal parameter sensitivity

Four separate sensitivity axes:

1. **Observation window:** 7, 10, 14, 21 days, each with its own non-overlapping blocks.
2. **Prediction horizon:** 1, 2, 3, 7 days, each with its own non-overlapping blocks.
3. **Half-life:** 1, 3, 7, 14 days, evaluated on the 14 d / 2 d validation windows.
4. **Weight:** α ∈ {0, 0.25, 0.50, 0.75, 1}, evaluated on the 14 d / 2 d validation windows.

Observation-window and horizon comparisons are descriptive: different designs have different numbers of windows, different test periods, and different label sets. They must not be presented as head-to-head significance tests. The half-life and weight grid is used for selection on validation only; the test set evaluates the frozen choice.

#### Experiment 5 — Duplicate sensitivity

Re-run the frozen primary design under:

- **Primary:** deduplicated (9,768 records).
- **Sensitivity:** all records (10,000).

Keep the same spatial frame, origins, half-life, weights, and normalisation. Report:

- per-window metric deltas;
- mean ± SD of paired deltas;
- Spearman rank correlation between the two score vectors per window;
- top-K Jaccard overlap;
- the change in the top cell’s score and rank.

Do not reselect parameters on the all-records test data. The question is whether the duplicate decision materially changes rankings and conclusions, not which variant produces a better test score.

### 6.9 Statistical reporting

With four test windows, the experiment cannot support conventional significance testing. Report:

- every per-window metric;
- mean and standard deviation across windows;
- median and range;
- paired differences (model minus frequency baseline) for each matching window;
- the number of windows in which the difference is positive, zero, or negative;
- the exact window boundaries.

Do **not**:

- treat the eight windows as independent;
- report a p-value as if four overlapping-history windows were a random sample;
- report a confidence interval that implies population-level generalisation;
- claim “statistically significant improvement”;
- hide the per-window variability behind a single mean.

If a bootstrap interval is shown at all, label it **descriptive**, state that it resamples windows rather than independent locations, and keep it secondary to the per-window table.

### 6.10 Leakage safeguards checklist

| Safeguard | Implementation requirement |
|---|---|
| History strictly before origin | Use `timestamp_utc < origin`; never `<=` |
| Future only for labels | Future interval is used only to compute \(y_i\); never to compute scores |
| Normalisation from history | Maxima computed from the history window only |
| Parameter selection on validation | Freeze half-life/weights before test evaluation |
| Test isolation | Do not load, inspect, or aggregate test labels during validation |
| Duplicate flags preserved | Do not mutate `is_burst_duplicate`; filter explicitly and record the rule |
| No random split | All splits are chronological |
| Overlap documented | Prediction blocks are non-overlapping; observation windows overlap |
| Reproducible tie-breaking | Fixed seed 42 for random tie-break sensitivity |
| No synthetic data | No generated observations in any reported result |

---

## 7. What the dataset can and cannot support

### Supported, if the protocol is followed

- A reproducible comparison of frequency, recency, and combined scores on a fixed 500 m tessellation.
- Per-window ranking metrics with clear denominators.
- A validation-only parameter-selection procedure and a held-out four-window test.
- A duplicate-sensitivity comparison under identical temporal windows.
- A candid description of how much recency helps, for which K, and in which windows.

### Design-specific limitations

- The primary horizon is only **2 days**. Short horizons can favour recency more than longer horizons; the 1/3/7-day results in Experiment 4 are descriptive sensitivity analyses, not a substitute for a longer dataset.
- The observation window is a fixed 14-day truncation. An expanding-window variant could retain older predictive history; it is not the primary design because it would change the information set across origins and complicate the comparison.
- No exogenous covariates are included (weather, population, collection schedules, land use, reporting propensity). The experiment is a ranking comparison, not a causal model.
- The origin grid leaves the final complete day (2026-04-20) unused as a label; the one-day-offset robustness check is a boundary-sensitivity analysis, not a second confirmatory test.

### Not supported

- A claim that recency is generally superior to frequency.
- A claim of statistical significance or population-level generalisation.
- A claim that the model predicts physical waste accumulation.
- A claim that these results transfer to Chennai, other Indian cities, or operational NHS deployments.
- A claim of production readiness.
- A claim that the 9,024-cell rectangular tessellation represents NYC land area.
- A claim that the 10,000-record extract is a complete census of NYC sanitation reports.

### Expected outcome range

The diagnostics suggest a plausible but modest opportunity for recency:

- frequency is a strong baseline;
- crude recency is associated with ~1.6× higher future-positive rate;
- after conditioning on frequency, the effect is concentrated in mid-frequency cells and is near zero for singleton cells;
- 18.95% of future-positive cells are unreachable from history.

A reasonable expectation is that combined scoring may improve some top-K metrics in some windows, but may not improve all metrics or all windows. A null or mixed result is a scientifically valid outcome and must be reported as such.

---

## 8. Stage 2 implementation plan (after approval)

If this design is approved, Stage 2 will add the following modules without modifying Phase 1, Phase 2, the Next.js frontend, or Supabase.

### 8.1 Modules

| File | Responsibility |
|---|---|
| `research/temporal/temporal_splitter.py` | Generate rolling origins, history/label masks, and exact boundary records; enforce no-leakage invariants |
| `research/temporal/frequency_scorer.py` | Compute \(F_i(t)\) on the fixed tessellation |
| `research/temporal/recency_scorer.py` | Compute \(R_i(t)\), half-life conversion, numerical stability |
| `research/temporal/risk_scorer.py` | Normalisation, combined scores, weight grid, tie handling |
| `research/temporal/future_label_generator.py` | Generate binary and graded future labels from the label interval only |
| `research/temporal/ranking_evaluator.py` | Precision@K, Recall@K, NDCG@K, Lift, per-window aggregation |
| `research/temporal/temporal_metrics.py` | Shared metric definitions, gain/discount functions, denominator handling |
| `research/experiments/exp3_frequency_vs_recency.py` | Experiment 3 runner |
| `research/experiments/exp4_temporal_sensitivity.py` | Experiment 4 runner |
| `research/experiments/exp5_duplicate_sensitivity.py` | Experiment 5 runner |

### 8.2 Outputs

- `research/results/temporal/exp3/` — per-window scores, labels, metrics, and summaries.
- `research/results/temporal/exp4/` — observation/horizon/half-life/weight sensitivity tables.
- `research/results/temporal/exp5/` — all-records vs deduplicated comparison.
- `research/reports/phase3_experimental_report.md` — final technical report.

Required CSV artefacts:

- per-window cell scores for every model and K;
- per-window metrics for every model, K, and metric;
- aggregate mean/SD/paired differences;
- parameter-selection table (validation only);
- duplicate-sensitivity comparison.

### 8.3 Tests

Unit and integration tests will cover:

- chronological splitting and boundary exactness;
- no future leakage (history mask excludes origin and later);
- frequency counts with empty cells, one incident, identical timestamps, and duplicate flags;
- exponential recency against hand-computed values;
- half-life conversion and numerical stability for large time gaps;
- combined score endpoints and α + β = 1;
- normalisation with zero maxima, single active cell, and extreme outliers;
- future label generation with strict interval boundaries;
- Precision@K, Recall@K, IncidentCapture@K, NDCG@K, and both lift definitions against hand-calculated examples;
- tie handling and K > number of eligible cells;
- duplicate-sensitivity invariance of the source flags;
- end-to-end reproducibility on a small fixture;
- explicit assertions that future labels never enter score computation.

### 8.4 Non-goals

- No Phase 1 or Phase 2 rewrite.
- No frontend or Supabase schema changes.
- No new dashboard.
- No deep learning.
- No synthetic observations added to the evaluation.
- No hardcoded result tables.
- No claim of production readiness.

---

## 9. Approval checkpoint

Stage 1 is intentionally stopped here. Before Stage 2, the following design choices need review and approval:

1. **Primary temporal design:** 14-day observation, 2-day horizon, 8 non-overlapping blocks, 4 validation + 4 test.
2. **Primary data variant:** deduplicated (9,768 records), with all 10,000 as Experiment 5 sensitivity.
3. **Primary universe:** historically eligible cells (≥1 report in the observation window), with the full 9,024-cell tessellation as secondary.
4. **Primary selection metric:** validation mean NDCG@100, with Precision@100 as tie-break.
5. **NDCG gain:** \(\log_2(1+y)\) as primary, with \(2^y-1\) and binary gain as sensitivity.
6. **K set:** absolute {20, 50, 100, 200} and eligible-universe percentages {2.5%, 5%, 10%}.

If a different primary design is preferred, the most defensible alternative is **7-day observation / 3-day horizon** with eight blocks, but it must be reported with the much weaker 64.28% history coverage and the resulting 35.72% unreachable future positives. The 10-day / 2-day design is the main middle-ground sensitivity option (ten blocks, 73.71% coverage).

---

## Appendix A — Full candidate-window table

| Obs. days | Horizon days | Windows | Mean history reports | Mean history cells | Mean future reports | Mean future-positive cells | Future-positive range | Mean with history | Share with history |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 7 | 1 | 24 | 2,181.62 | 1,072.88 | 301.33 | 244.46 | 169–325 | 165.54 | 67.72% |
| 7 | 2 | 12 | 2,177.75 | 1,072.17 | 602.67 | 436.67 | 337–553 | 286.67 | 65.65% |
| 7 | 3 | 8 | 2,172.50 | 1,067.88 | 904.00 | 596.00 | 493–696 | 383.12 | 64.28% |
| 7 | 7 | 3 | 2,175.67 | 1,062.00 | 2,175.00 | 1,064.33 | 985–1,111 | 620.00 | 58.25% |
| 10 | 1 | 21 | 3,105.86 | 1,290.00 | 302.00 | 244.52 | 169–325 | 185.76 | 75.97% |
| 10 | 2 | 10 | 3,120.90 | 1,289.60 | 604.30 | 436.70 | 319–554 | 321.90 | 73.71% |
| 10 | 3 | 7 | 3,098.43 | 1,284.00 | 906.00 | 596.86 | 493–696 | 431.57 | 72.31% |
| 10 | 7 | 3 | 3,035.33 | 1,270.33 | 2,114.00 | 1,044.00 | 1,001–1,080 | 705.00 | 67.53% |
| 14 | 1 | 17 | 4,337.88 | 1,502.35 | 289.29 | 236.00 | 169–324 | 194.82 | 82.55% |
| **14** | **2** | **8** | **4,363.75** | **1,505.12** | **577.38** | **422.75** | **319–543** | **342.62** | **81.05%** |
| 14 | 3 | 5 | 4,373.00 | 1,507.40 | 884.40 | 591.40 | 511–750 | 474.00 | 80.15% |
| 14 | 7 | 2 | 4,420.50 | 1,518.50 | 2,105.50 | 1,048.00 | 985–1,111 | 804.00 | 76.72% |
| 21 | 1 | 10 | 6,522.30 | 1,763.10 | 292.30 | 241.10 | 169–324 | 214.20 | 88.84% |
| 21 | 2 | 5 | 6,523.20 | 1,764.80 | 584.60 | 430.20 | 337–553 | 378.20 | 87.91% |
| 21 | 3 | 3 | 6,549.33 | 1,766.67 | 874.67 | 591.67 | 490–710 | 516.00 | 87.21% |
| 21 | 7 | 1 | 6,527.00 | 1,764.00 | 2,216.00 | 1,111.00 | — | 938.00 | 84.43% |

## Appendix B — Per-window primary design (14 d / 2 d, deduplicated)

| Split | Origin | History reports | History cells | Future reports | Future-positive cells | With history | New positives | Share with history | Active-cell base rate |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Validation | 2026-04-04 | 4,532 | 1,553 | 503 | 354 | 297 | 57 | 83.90% | 19.12% |
| Validation | 2026-04-06 | 4,478 | 1,543 | 687 | 486 | 401 | 85 | 82.51% | 25.99% |
| Validation | 2026-04-08 | 4,581 | 1,546 | 526 | 383 | 312 | 71 | 81.46% | 20.18% |
| Validation | 2026-04-10 | 4,374 | 1,502 | 522 | 398 | 324 | 74 | 81.41% | 21.57% |
| Test | 2026-04-12 | 4,309 | 1,482 | 601 | 446 | 367 | 79 | 82.29% | 24.76% |
| Test | 2026-04-14 | 4,263 | 1,469 | 739 | 543 | 430 | 113 | 79.19% | 29.27% |
| Test | 2026-04-16 | 4,162 | 1,464 | 633 | 453 | 352 | 101 | 77.70% | 24.04% |
| Test | 2026-04-18 | 4,211 | 1,482 | 408 | 319 | 258 | 61 | 80.88% | 17.41% |

## Appendix C — Reproducibility

Run:

```bash
python research/temporal/feasibility_audit.py
```

The script:

- loads the cleaned CSV and the Phase 2 tessellation;
- verifies timestamp consistency;
- reconstructs the 500 m grid and asserts exact agreement with Phase 2;
- computes every table in this report;
- writes JSON and CSV outputs to `research/results/temporal/feasibility/`.

No random seed is used in the feasibility audit itself. Random tie-breaking and any bootstrap in Stage 2 will use seed 42.

Output files:

- `feasibility_summary.json` — all summary values;
- `daily_counts.csv` — daily counts, all and deduplicated, with partial-day flags;
- `cell_counts.csv` — per-cell counts, all and deduplicated;
- `candidate_windows.csv` — candidate design grid;
- `primary_windows.csv` — per-window primary design and recency diagnostics;
- `primary_window_boundaries.csv` — exact UTC boundaries;
- `frequency_strata.csv` — frequency strata;
- `recency_by_frequency_stratum.csv` — conditional recency risk ratios;
- `crude_recency.csv` — pooled crude recency risk ratios;
- `duplicate_label_impact.csv` — all-record vs deduplicated history/label totals for the primary windows.

---

## Appendix D — Daily report counts (UTC)

`C` = complete 24-hour UTC day; `P` = partial day. The complete-day summary in Section 4.3 excludes the two partial days.

| Date (UTC) | Status | All records | Deduplicated |
|---|---|---:|---:|
| 2026-03-20 | P (first, from 11:11:42) | 292 | 287 |
| 2026-03-21 | C | 275 | 272 |
| 2026-03-22 | C | 298 | 285 |
| 2026-03-23 | C | 275 | 269 |
| 2026-03-24 | C | 323 | 315 |
| 2026-03-25 | C | 345 | 338 |
| 2026-03-26 | C | 403 | 395 |
| 2026-03-27 | C | 351 | 344 |
| 2026-03-28 | C | 251 | 243 |
| 2026-03-29 | C | 288 | 282 |
| 2026-03-30 | C | 371 | 365 |
| 2026-03-31 | C | 424 | 409 |
| 2026-04-01 | C | 446 | 431 |
| 2026-04-02 | C | 297 | 289 |
| 2026-04-03 | C | 304 | 295 |
| 2026-04-04 | C | 281 | 272 |
| 2026-04-05 | C | 239 | 231 |
| 2026-04-06 | C | 349 | 342 |
| 2026-04-07 | C | 358 | 345 |
| 2026-04-08 | C | 266 | 262 |
| 2026-04-09 | C | 268 | 264 |
| 2026-04-10 | C | 284 | 279 |
| 2026-04-11 | C | 246 | 243 |
| 2026-04-12 | C | 222 | 219 |
| 2026-04-13 | C | 387 | 382 |
| 2026-04-14 | C | 364 | 358 |
| 2026-04-15 | C | 391 | 381 |
| 2026-04-16 | C | 349 | 340 |
| 2026-04-17 | C | 299 | 293 |
| 2026-04-18 | C | 214 | 211 |
| 2026-04-19 | C | 201 | 197 |
| 2026-04-20 | C | 308 | 299 |
| 2026-04-21 | P (last, to 04:46:05) | 31 | 31 |

Totals: all records 10,000; deduplicated 9,768; complete-day totals 9,677 and 9,450 respectively.

---

## Appendix E — Phase 1 / Phase 2 preservation statement

This stage added only:

- `research/temporal/__init__.py`;
- `research/temporal/feasibility_audit.py`;
- `research/reports/phase3_feasibility_report.md`;
- generated audit outputs under `research/results/temporal/feasibility/`.

It did not modify the Phase 1 data-foundation code, the Phase 2 spatial code, the cleaned dataset, the unified tessellation, the Next.js frontend, or Supabase. The stale Phase 1 report files identified in Section 2.3 were not altered; they need a separate, explicit maintenance decision.
