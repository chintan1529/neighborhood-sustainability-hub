# Chennai Spatial Methodology Protocol

**NHS Phase 2 Remediation and Primary-City Transfer Protocol**

- **Document type:** Design specification and pre-registration template
- **Status:** PROPOSED. Not executed. Not validated. No Chennai results are reported.
- **Date:** 2026-12-15
- **Primary empirical city:** Chennai, Tamil Nadu, India
- **Methodological benchmark:** New York City 311 waste extract (preliminary only)
- **Source audit:** `research/reports/phase2_independent_methodology_audit.md`
- **Scope:** Spatial methodology for the Chennai study, from geographic foundation through external validation and research-to-application integration.
- **Out of scope:** Chennai data acquisition or processing, new experiments, implementation, Phase 1-3 reruns, Phase 4, production deployment.

> **Status statement.** This document specifies what should be done and how it will be verified. It does not report that any of it has been done. No Chennai data were acquired, inspected, processed, or analyzed. No experiment was run. No application or research source file, dataset, frozen Phase 1-3 result, configuration, or existing report was modified. The only file created or modified by this revision is this protocol.

**Revision note (2026-12-15).** This revision resolves the review corrections: common-support cross-resolution comparison; KDE density/intensity/expected-count definitions and boundary normalization; buffered, spatially blocked KDE cross-validation with a precise leakage rule; a precise block-bootstrap estimand and its limits; axis-specific OS-X/OS-Y/OS-XY origin shifts; DBSCAN jitter and stability criteria; a reproducible manual ground-truth protocol; and a geocoding-precision-dependent resolution rule. Resolving them does not validate the protocol or any Chennai result.

**Second revision note (2026-12-17).** This revision resolves five remaining methodology issues: DBSCAN subsampling ARI and related metrics are computed on the intersection of stable record IDs shared by the reference and subsampled runs, with shared-sample adequacy and degenerate-partition rules; geospatial uncertainty notation distinguishes per-axis standard deviation, per-axis RMSE, radial error, radial RMSE, and percentile radial error and defines the scalar `sigma_geo`; the manual audit selects a site-level primary validation unit with fixed observation geometry; Gini explicitly distinguishes equal-cell-weighted concentration from land-area-weighted spatial inequality; and the spatial block bootstrap aligns its Gini calculation with the selected estimand and reports unique blocks represented per replicate. The protocol remains PROPOSED and unvalidated. No experiments, data processing, or implementation were performed.

## Evidence legend

Every material statement is labelled or contextually identifiable as one of the following:

| Tag | Meaning |
|---|---|
| **FACT** | Established in the repository, the frozen artifacts, or the independent audit. Reproducible from the cited path. |
| **REC** | Recommended design decision in this protocol. Not yet implemented or tested. |
| **ASSUMPTION** | A premise that is plausible but unverified. Must be checked before it supports a claim. |
| **UNRESOLVED** | A data, governance, or design question that cannot be settled from the current repository. |

Where a number appears without a tag, it is an audit-established fact and the source is cited. Proposed thresholds are recommendations and are explicitly marked as such.

## Document map

1. Executive recommendation
2. NYC audit-to-correction mapping
3. Common spatial evaluation framework
4. MAUP protocol
5. KDE validation protocol
6. DBSCAN validation protocol
7. Ground-truth strategy
8. Chennai CRS and geographic specification
9. Complete experimental sequence
10. Evaluation metrics
11. Risks and limitations
12. Prioritized implementation roadmap
13. Claims that future research may and may not make
- Appendix A: Pre-registration checklist
- Appendix B: Chennai data request checklist
- Appendix C: Glossary
- Appendix D: Evidence boundaries and document status
- Appendix E: Files and evidence inspected for this protocol

---

## 1. Executive recommendation

### 1.1 Recommendation

**Adopt a descriptive-first, validation-gated spatial research design for Chennai, and do not reuse the NYC Phase 2 parameters, comparison design, or claims.**

The audit (`research/reports/phase2_independent_methodology_audit.md`) concluded:

- **FACT:** Phase 2 is conditionally reproducible as a descriptive NYC benchmark, but fails as a comparative scientific validation.
- **FACT:** Grid and DBSCAN cell scores are mechanically coupled because DBSCAN's clustered count is a subset of the grid count; 84.20% of NYC cells have identical Grid and DBSCAN counts, and the top-20 Grid cells are 99.88% clustered.
- **FACT:** The KDE "spatial" cross-validation used random `KFold(shuffle=True)` (`research/spatial/kde_estimator.py:288`), selected 200 m, while the reported experiment used 500 m (`research/configs/spatial_config.yaml:48`; `research/experiments/exp1_spatial_comparison.py:80, 112, 246`). Blocked diagnostics selected 1,000 m.
- **FACT:** The NYC metrics were computed over a padded rectangular 9,024-cell frame with 77.77% zero cells, and the three methods have different zero structures and units.
- **FACT:** There is no external ground truth, no land mask, no spatial uncertainty interval, and fixed-bounds aggregation can silently drop points (`research/spatial/grid_aggregator.py`; audit H5).

The Chennai study should therefore be built around four non-negotiable principles:

1. **One common, land-masked, fixed-origin support.** All methods are evaluated on the same land cells, in stated units, over the same time window. Water and out-of-boundary cells are excluded, not treated as zero-report land.
2. **Spatial validation, not random validation.** KDE bandwidth is selected by buffered spatially blocked cross-validation. DBSCAN parameters are selected by k-distance diagnostics, stability, and chaining diagnostics, not by maximum cluster count. Spatial uncertainty for scalar metrics is quantified with a fixed-fit spatial block bootstrap; set-valued top-K overlap is descriptive.
3. **Agreement is not accuracy.** Correlations and top-K overlaps among Grid, KDE, and DBSCAN describe three representations of the same reports. Accuracy requires an independent criterion: municipal collection data, a manual field audit, or spatially/temporally held-out outcomes. No accuracy or "validated hotspot" claim is permitted without such a criterion.
4. **Explicit claim gates.** Each paper claim is tagged descriptive, comparative, validated, predictive, or operational, and is permitted only when the corresponding evidence and pre-registered analysis exist.

**FACT:** No Chennai data, boundaries, land mask, or Chennai experiment currently exists in the repository. Phase 3's reports explicitly disclaim transfer to Chennai (`research/reports/phase3_feasibility_report.md:687`; `research/reports/phase3_experimental_report.md:445`), and the NYC provenance file states the data are not representative of Chennai (`research/data/nyc311/PROVENANCE.md:26`).

### 1.2 Why this is a redesign, not a parameter tune

A parameter tune would keep the Phase 2 structure and change 500 m, eps=300 m, or h=500 m. That would not address the audit's three Critical findings:

- Changing DBSCAN parameters cannot remove the fact that its cell score is a clustered subset of the grid count.
- Changing the KDE bandwidth cannot make random KFold spatial.
- Changing the grid resolution cannot make a rectangular, zero-inflated frame a meaningful common support or make density and counts commensurable.

The redesign changes the **evaluation object** (land-masked fixed support), the **validation procedure** (buffered spatial blocks), the **comparison semantics** (common units and explicit subset relationships), and the **claim structure** (descriptive versus validated versus predictive).

### 1.3 Core design decisions

| ID | Decision | Rationale | Status |
|---|---|---|---|
| D1 | Chennai is the primary empirical city; NYC is a methodological benchmark only. | Project decision; audit shows NYC-specific artifacts and parameters. | **FACT** (project scope) |
| D2 | Use EPSG:32644 (WGS 84 / UTM 44N) for Chennai analysis, subject to full-extent validation. | Chennai lies within UTM zone 44N; NYC code is hardcoded to zone 18N. | **REC** |
| D3 | Primary support is the land-masked Greater Chennai Corporation (GCC) frame with fixed bounds; CMA is a secondary frame. | Avoids data-derived rectangle and water cells; aligns with policy units. | **REC** |
| D4 | Use a fixed origin and nested 250/500/1,000 m grids. **500 m is a provisional candidate, not a default.** The final primary resolution is selected by a pre-registered rule applied after the geocoding-precision and reporting-density audit. | Tests MAUP without artificial origin changes; 500 m is not automatically transferred, and 1,000 m is not automatically superior. | **REC**; final resolution **UNRESOLVED** until G2. |
| D5 | Compare Grid counts with KDE expected counts on the same cells and units; keep DBSCAN as clustered counts plus cluster polygons. Cross-resolution comparisons use a declared common support, never raw cell-level correlation across different grids. | Makes Grid and KDE commensurable; makes DBSCAN's subset relationship explicit; prevents invalid cross-resolution correlations. | **REC** |
| D6 | Report metrics on both all-land and active-land supports; never compute primary Gini on water/structural-zero cells. Label equal-cell-weighted Gini as the primary concentration estimand and land-area-weighted density Gini as a sensitivity estimand. | Fixes audit C3, zero-inflation, and unequal partial-cell areas. | **REC** |
| D7 | Replace random KFold with buffered spatially blocked CV for KDE bandwidth. | Fixes audit C2; avoids spatial leakage. | **REC** |
| D8 | Replace "max n_clusters" DBSCAN selection with k-distance, stability, footprint, and chaining criteria. | Fixes audit H2 and M7. | **REC** |
| D9 | Pre-specify the duplicate/burst policy and report both all-record and flagged-excluded universes. | Fixes audit H1; NYC top cell fell 153 to 113 (-26.14%). | **REC** |
| D10 | Require external validation or a manual audit for any accuracy/validated-hotspot claim; otherwise restrict to descriptive claims. | Fixes audit H3 and prevents agreement-as-accuracy. | **REC** |
| D11 | Use deterministic top-K tie handling with a documented secondary key and a tie sensitivity check. | Fixes audit M2; Jaccard varied 0.818-1.0 by tie-break in one NYC sweep. | **REC** |
| D12 | Quantify uncertainty with a declared spatially blocked bootstrap for scalar metrics, plus fold/parameter variability; do not bootstrap set-valued top-K overlap as a confidence interval. | Fixes audit M3; cells are not independent observations, and block resampling duplicates blocks. | **REC** |

### 1.4 Assumptions challenged

The protocol deliberately challenges assumptions carried by the Phase 2 design:

| Assumption in the old design | Challenge | Consequence for Chennai |
|---|---|---|
| "If three methods agree, the hotspots are validated." | The three methods consume the same points; Grid and DBSCAN are nested, KDE is a smoothed version of the same point process. Agreement is internal consistency, not accuracy. | Agreement metrics are descriptive only; validation requires independent evidence. |
| "Cross-validation selects the best bandwidth." | Random KFold leaks near-neighbour information under spatial autocorrelation; NYC's random CV selected 200 m while blocked diagnostics selected 1,000 m, and the experiment used 500 m. | Use buffered contiguous spatial blocks; report the full CV surface and downstream sensitivity; call it "selected for this criterion," not "optimal." |
| "More DBSCAN clusters mean finer, better hotspot detection." | Cluster count is a parameter artifact: NYC sweep ranged 19-462 clusters and 2.93%-93.54% noise; one 500 m/min=5 cluster held 5,041 points. | Select on stability, chaining, footprint, and a pre-registered rule; never maximize cluster count. |
| "A 500 m grid represents the city." | The NYC frame was a padded rectangle with 77.77% zero cells, including water; grid origins differed by resolution. | Use an authoritative boundary, land mask, fixed origin, and nested resolutions. |
| "Complaint counts measure waste." | 311-style complaints measure reporting behaviour and access as well as waste presence; NYC has 10,000 records over 31.73 days with 7,679 unique coordinates. | Normalize by exposure where possible; seek independent collection/audit data; describe reporting, not waste generation. |
| "NYC parameters should transfer." | Chennai differs in geography, reporting channels, ward structure, monsoon seasonality, and data access. | Recalibrate all spatial parameters on Chennai; no parameter is inherited by default. |
| "Gini across all cells measures inequality." | The full-frame equal-cell-weighted score Gini (0.887 Grid) fell to 0.491 on active cells; structural zeros dominate. | Report support, zero fraction, and exposure-normalized rates; do not call the full-frame Gini reporting inequality. Label the estimand: equal-cell-weighted concentration vs land-area-weighted density inequality. |
| "A p-value on 9,024 cells is valid." | Nearby cells are spatially dependent; thousands of cells are not thousands of independent samples. | Use spatially blocked bootstrap/permutation, or descriptive summaries without naive p-values. |

### 1.5 Three distinct analytical modes

The protocol separates three modes that Phase 2 conflated:

| Mode | Question | Output | Validation requirement | Allowed language |
|---|---|---|---|---|
| **Descriptive spatial analysis** | Where are reports concentrated, and how sensitive is that pattern to method, scale, and parameters? | Maps, concentration summaries, rank comparisons, sensitivity tables. | None beyond internal reproducibility and sensitivity; still report uncertainty. | "Reports are concentrated..."; "under these parameters..."; "the pattern is sensitive to..." |
| **Hotspot identification** | Which locations are high-concentration hotspots under a stated definition? | Ranked cells/clusters with a pre-specified threshold or top-K rule. | Requires either an explicit operational definition (accepted as a definition, not truth) or external validation for an accuracy claim. | "We identify candidate hotspots under definition X..."; not "true hotspots" unless validated. |
| **Predictive evaluation** | Do historical spatial patterns predict future incidents/outcomes better than a baseline? | Prospective rankings and forecast metrics on held-out time/space. | Requires chronological and/or spatial holdout, pre-registered baselines, proper scoring, and uncertainty. | "In held-out windows, the score achieved precision@K of..."; not "predicts waste generation." |

**REC:** The conference paper must state which mode each result belongs to. A table, map, or correlation from mode 1 cannot be promoted to mode 2 or 3 in the discussion without the corresponding validation.

### 1.6 Non-negotiable gates

| Gate | Requirement | Blocks |
|---|---|---|
| G0 Governance | Data-sharing permission, ethics/privacy review, provenance record, licence for boundaries/layers. | Any Chennai data processing or experiment. |
| G1 Geographic foundation | EPSG:32644 validated over full extent; authoritative boundary and land/water mask; fixed grid origin and extent; cell ID scheme. | Spatial aggregation. |
| G2 Data quality | Coordinate validity, geocoding precision, duplicate/burst audit, ward match, temporal coverage, complaint mix. | Parameter selection and metrics. |
| G3 Implementation correctness | Point conservation, no silent out-of-bounds loss, unit tests for fixed bounds, CRS, grid nesting, tie handling, spatial CV separation. | Any reported metric. |
| G4 Parameter selection | KDE blocked CV and DBSCAN diagnostics completed on training/validation only; selection rule applied; parameters frozen. | Test-set evaluation and claims. |
| G5 Robustness | MAUP native + common support, axis-specific origin shifts, mask sensitivity, parameter surfaces, scalar block-bootstrap CIs. | Scale-robustness or precision claims. |
| G6 External validation | Independent outcome or manual audit completed, or paper explicitly restricted to descriptive claims. | Any accuracy/validated-hotspot claim. |
| G7 Claim audit | Every paper sentence mapped to evidence and permitted/prohibited list. | Submission. |

### 1.7 Status and non-claims

- This protocol has **not** been validated. It is a design specification.
- No Chennai data have been acquired, processed, or analyzed.
- No Chennai result, parameter, hotspot, accuracy estimate, or validation statistic is claimed.
- The NYC numbers cited here are audit-established facts used to justify design choices; they are not Chennai findings.
- Phase 3 remains frozen and is cited only as a methodological precedent for chronological windows and tie handling, not as evidence about Chennai.
- No production-readiness claim is made, and Phase 4 is not started.

---

## 2. NYC audit-to-correction mapping

### 2.1 Audit basis and severity register

**FACT:** The independent audit is `research/reports/phase2_independent_methodology_audit.md`. It reports:

| Severity | Count | Meaning |
|---|---:|---|
| Critical | 3 | Invalidates the comparative scientific interpretation as written. |
| High | 5 | Materially changes conclusions, reproducibility, or transferability. |
| Medium | 7 | Requires correction or explicit limitation before publication. |
| Low | 5 | Documentation, format, or latent robustness issue. |

The audit's Medium findings include MAUP, uncertainty, and tie handling. They are not downgraded in this protocol: they are treated as design requirements for Chennai because they directly affect whether a spatial result is defensible.

The audit is not modified by this document. All NYC values below are audit-established facts, not Chennai results.

### 2.2 Critical findings: methodological requirements

| ID | Methodological problem | Why it matters | Required correction | How the correction is verified | Essential for conference paper? |
|---|---|---|---|---|---|
| **C1** | Grid/DBSCAN "agreement" is structurally induced. DBSCAN's cell score is the clustered subset of the Grid count (`research/spatial/spatial_adapter.py:171-201`). In NYC, 84.20% of the 9,024 cells had identical Grid and DBSCAN counts; the top-20 Grid cells contained 857 points, 856 clustered (99.88%); 19/20 were fully clustered; Jaccard@20 = 1.0 and Pearson = 0.954. | The paper would present two representations of the same points as independent confirmation. Policy readers could over-trust a "two-method agreement" that contains no external evidence. | Replace "agreement/validation" with a stated output contract: Grid = all-report count; KDE = expected count; DBSCAN = clustered-report count plus cluster polygons, with `z_c <= y_c` documented. Compare DBSCAN at the cluster-polygon level and label all cross-method correlations descriptive. Accuracy must come from an independent criterion. | (a) Analysis-plan review confirms no sentence claims independent agreement; (b) code/test documents the subset relation and never compares a method to its own transformation; (c) comparison table states units and support; (d) any "validated" claim cites external evidence. | **Yes.** The claim reframing is mandatory even for a descriptive paper. |
| **C2** | KDE "spatial" CV is random `KFold(shuffle=True, random_state=42)` (`research/spatial/kde_estimator.py:275, 288, 300`). NYC random CV selected 200 m (mean log-likelihood -19.748221); the experiment used 500 m (`research/configs/spatial_config.yaml:48`; `research/experiments/exp1_spatial_comparison.py:80, 112, 246`); blocked diagnostics selected 1,000 m. There are 7,679 unique coordinates among 10,000 records and 232 burst flags. | Random folds leak near-neighbour information under spatial autocorrelation and can reward an undersmoothed bandwidth. The selected and reported bandwidths differ, so the "selection" does not justify the result. | Use buffered, contiguous spatial blocks with the buffer around the complete validation region; define intensity, probability density, and expected count explicitly with a normalization check; test a pre-registered bandwidth range; report the full CV surface and downstream hotspot metrics; use one bandwidth consistently in text, figures, and comparison; make labels config-driven, not hardcoded. Do not call the result "optimal." | (a) No training point lies within the buffer of any validation region; (b) `integral_D lambda_h / N_train` and `sum_c mu_c / N_train` are reported and pass; (c) the bandwidth in the config, figure title, results table, and text is identical; (d) CV table reports mean log-density, SD, fold range, per-fold rank, and retained training points; (e) downstream sensitivity is reported. | **Yes.** Any KDE comparison or bandwidth statement depends on it. |
| **C3** | Metrics are not computed on a common, meaningful support. NYC used a padded 9,024-cell rectangle; 7,018 cells (77.77%) were zero; the full-grid equal-cell-weighted score Gini was 0.8869/0.8136/0.9505 for Grid/KDE/DBSCAN, but the active-cell equal-cell-weighted Gini was 0.4914/0.3914/0.7775 on the 2,006 active Grid cells. Grid had 2,006 non-zero cells, KDE 8,660, and 1,172 active Grid cells had zero DBSCAN clustered points. | The full-frame Gini largely measures how much of the rectangle is empty. Correlations and overlaps mix counts, densities, and normalized scores over different zero structures. A Chennai coastal frame would make this worse, and partial cells have unequal land areas. | Define a land-masked fixed support; report all-land and active-land tables; state units for every metric; compare Grid counts with KDE expected counts (or density with density); compute Gini on land/active cells, state whether it is equal-cell-weighted or land-area-weighted, and report zero inflation separately; add explicit tie handling, scalar block-bootstrap CIs, and a common-support rule for cross-resolution comparisons. | (a) Metric table has support and unit columns with no blanks, and every Gini entry names its estimand; (b) structural vs sampling zeros are counted separately; (c) conservation checks pass; (d) Gini is reported for all-land and active-land with the primary equal-cell estimand and the area-weighted density sensitivity; (e) a reviewer can reproduce each number from the stated support and formula. | **Yes.** No cross-method metric may be submitted without a stated common support. |

### 2.3 High findings: methodological requirements

| ID | Methodological problem | Why it matters | Required correction | How the correction is verified | Essential for conference paper? |
|---|---|---|---|---|---|
| **H1** | Phase 2 used all 10,000 records; Phase 3 used 9,768 flagged-excluded records. The 232 burst flags are candidates, not confirmed duplicates (213 groups; 445 rows carry a group ID). NYC's top cell fell from 153 to 113 reports (-26.14%) when flags were excluded; DBSCAN clusters fell from 165 to 161. Phase 2 reported no such sensitivity. | The data universe is part of the estimand. A hotspot's magnitude and rank can depend on a duplicate policy that is not pre-specified. Chennai's duplicate/reporting process is unknown. | Pre-specify the primary universe (all records or flagged-excluded) with a written rationale; run both; report grid, DBSCAN, KDE, top-cell, and top-cluster deltas; conduct a manual duplicate audit rather than assuming flags are duplicates. | (a) Both universes appear in the results; (b) the primary universe is justified before results; (c) deltas are reported for counts, ranks, cluster counts, and top-K membership; (d) duplicate audit reports agreement/uncertainty. | **Yes.** A single-universe result is not defensible without this sensitivity. |
| **H2** | DBSCAN is highly parameter-dependent and chains. NYC's sweep produced 19-462 clusters, 2.93%-93.54% noise, and maximum cluster sizes 142-5,041. At eps=300 m/min=10, the largest cluster had 832 points and a 21.909 km2 convex-hull footprint; at eps=500 m/min=5, one cluster held 5,041/10,000 points (50.4%). | A cluster count is not a count of true hotspots. Chaining can merge distinct neighbourhoods into one component; noise is algorithm-relative. Chennai's density and reporting patterns differ. | Use k-distance diagnostics to bound eps; test a pre-registered eps/min_samples grid; report cluster size distribution, footprint, chaining, noise, and stability under subsampling/jitter; select on a pre-registered stability/interpretability rule, not maximum cluster count; label noise as "unclustered at these parameters." | (a) k-distance plot and candidate range are reported; (b) full parameter surface with comparison metrics is reported; (c) largest cluster size/fraction/footprint and ward-span are reported for every candidate; (d) stability (ARI/Jaccard under perturbation) is reported; (e) selection rule is applied without post-hoc changes. | **Yes.** DBSCAN results are not interpretable without the parameter surface and chaining diagnostics. |
| **H3** | No ground truth or external validation exists. Agreement among three representations of the same points is not accuracy. | Without an independent criterion, the study cannot claim validated hotspots, accurate detection, or predictive skill. A descriptive paper is still possible, but its claims must be narrower. | Obtain independent municipal collection/audit data or conduct a stratified manual field audit; if neither is possible, restrict the paper to descriptive/sensitivity claims and state the limitation prominently. | (a) Validation data are independent of the complaint stream used to build the surfaces; (b) the validation protocol and metrics are pre-registered; (c) accuracy estimates have CIs; (d) if no validation, the claim audit shows no "validated/accurate/confirmed" language. | **Conditional.** Yes if any accuracy/validation claim is made; otherwise the paper must be explicitly descriptive. |
| **H4** | No land/water mask or coastal correction. NYC used a padded rectangle including water, parks, and unpopulated areas; 77.77% of cells were zero; KDE disperses density into water and edge cells. | Chennai is coastal and has major rivers, canals, lakes, and marsh. A rectangular frame would include the Bay of Bengal and water bodies, distorting density, Gini, and top-K rankings. | Build an authoritative land/water mask; exclude water and out-of-boundary cells; use a fixed land-masked frame; apply edge/coastal correction or quantify attenuation; report land-masked metrics and a coastal-vs-interior sensitivity. | (a) Mask overlay audit shows no water cells in the primary frame; (b) water and boundary cells are counted and reported; (c) KDE edge attenuation is quantified; (d) coastal/interior sensitivity is reported. | **Yes.** A Chennai spatial frame without a land mask is not scientifically credible. |
| **H5** | Fixed-bounds aggregation can silently lose points. `MetricGridAggregator` does not validate or clip points against `bounds_utm`; with `include_empty_cells=True`, out-of-bounds counts disappear from emitted cells while the active summary can still total the input. In NYC, a 1 km-shifted bbox dropped 15 points from the full frame while the active sum stayed 10,000; a tiny bbox dropped 9,535 points. | Chennai will use fixed administrative bounds, so this latent NYC defect becomes an active risk. Silent loss invalidates counts and hotspot rankings. | Validate every point against the fixed frame; either clip with an explicit count or raise an error; make empty-cell and active summaries agree on the input total; log out-of-bounds points; add regression tests for shifted/tiny bounds and boundary points. | (a) Conservation assertion passes for every run; (b) out-of-bounds count is zero or explicitly reported; (c) unit tests cover shifted, tiny, and exact-boundary cases; (d) run metadata records input, accepted, rejected, and clipped counts. | **Yes.** This is implementation correctness and a prerequisite for any Chennai count. |

### 2.4 Medium findings carried into the Chennai design

| ID | Audit issue | Design response in this protocol | Verification |
|---|---|---|---|
| **M1** | 300/500/1,000 m NYC grids had different auto-derived origins (300 m: 562800, 4482900; 500 m: 563000, 4482500; 1,000 m: 563000, 4482000) and were not nested. | Fix one origin and extent from the Chennai boundary; use nested 250/500/1,000 m grids; compare native maps and coverage/area-matched top sets on a declared common support, not raw cross-resolution cell correlations. | Nesting test: every 500 m cell maps to exactly four 250 m cells and every 1,000 m cell to four 500 m cells; parent count equals child sum; common-support aggregation identity holds. |
| **M2** | Jaccard used `np.argsort` without a tie policy (`research/spatial/spatial_adapter.py:70-71`); at eps=300 m/min=20, Jaccard@20 varied 0.818-1.0 by tie-break. | Deterministic score-descending, cell-ID-ascending primary; reverse-ID and random-permutation sensitivity; report tie-group size and whether K splits a tie. | A tie test confirms the primary top-K is unique and the sensitivity range is reported. |
| **M3** | No confidence intervals, bootstrap, or spatial-dependence treatment. | Fixed-fit spatial block bootstrap (1,000 replicates) for scalar metrics only; fold variability; report the number of blocks and the block size; set-valued top-K overlap stays descriptive. | Scalar CI table exists; block construction, duplicated-block handling, and block-size sensitivity are documented; no CI is attached to a top-K set. |
| **M4** | KDE docstring claims `3 * bandwidth_m` padding (`research/spatial/kde_estimator.py:27-28`), but the adapter default padding is 500 m (`research/spatial/spatial_adapter.py:83`). At 500 m, KDE top-20 included three zero-count cells. | Implement the documented padding or correct the documentation; use a land mask and guard area; disclose zero-count top cells; report edge attenuation. | Padding test compares requested vs realized buffer; top-K table includes Grid count and KDE expected count. |
| **M5** | Figure/config inconsistency: hardcoded "h=500m," "eps=300m," "min=10"; DBSCAN panel plots all points as "Noise / Sparse" (`research/experiments/exp1_spatial_comparison.py:213-223`). | All labels read from the frozen config; figures distinguish clustered points, unclustered points, and all reports; no hardcoded parameter strings. | Figure-generation test asserts the title equals the config values; visual review confirms layer semantics. |
| **M6** | Phase 2 is absent from `research/run_all.py` and the README one-command reproduction. | Provide a Chennai runner with a manifest, fixed seeds, and a documented output schema; do not rely on manual steps. | A clean-environment reproduction produces the same counts/metrics and a run manifest. |
| **M7** | `exp2` selects `dbscan_df.sort_values("n_clusters", ascending=False).iloc[0]` as "best" (`research/experiments/exp2_parameter_sensitivity.py:136`); cluster IDs are unstable; largest NYC footprint 21.9 km2. | Remove "best" by cluster count; use the selection rule in Section 6; use content-based cluster identifiers (centroid + size + footprint hash) or report stable polygon IDs. | Selection log shows the rule and candidates; cluster IDs are reproducible across runs or explicitly labelled run-local. |

### 2.5 Low findings and implementation hygiene

| ID | Audit issue | Response |
|---|---|---|
| **L1** | `min_samples` docstring omits that sklearn includes the point itself (`research/spatial/dbscan_clusterer.py:58-59`). | Correct documentation; define `min_samples` explicitly in the Chennai methods. |
| **L2** | GeoJSON exporter includes a `crs` member (`research/spatial/geojson_exporter.py:23-26`), contradicting the RFC 7946 claim. | Remove the `crs` member for RFC 7946 output, or stop claiming RFC 7946; store CRS in metadata. |
| **L3** | Custom Snyder transform is hardcoded to UTM 18N and `pyproj` is not a declared dependency. | Use `pyproj` for Chennai (EPSG:32644), or a generalized transform validated against `pyproj`; add a full-extent validation test. |
| **L4** | Cell IDs depend on data-derived origin and `int(res)`. | Use a versioned, fixed-origin cell ID: `CHE_32644_V01_0500_C0123_R0456`; record origin, extent, CRS, and resolution. |
| **L5** | Vague `paper_claims.md` "Gini coefficient reported" and "top 10 zones" wording; runtime metrics are not directly comparable. | Replace with exact values, support, and units, or remove; label runtime as hardware-dependent and non-comparable. |

### 2.6 Cross-cutting consequences

1. **No method-agreement validation.** Grid/DBSCAN cell correlation and Jaccard are descriptive construction checks. They may be reported as internal consistency, never as independent confirmation.
2. **Parameter choice is a design decision, not a truth.** KDE bandwidth and DBSCAN eps/min_samples must be selected by a pre-registered procedure and reported with the full surface; the chosen value is "selected for this criterion," not "optimal."
3. **Support and units precede metrics.** A metric without a stated support (all-land, active-land, eligible), unit (count, density, rate), and zero treatment is incomplete.
4. **The data universe is part of the estimand.** All-record and duplicate-flagged-excluded results are both required; the primary must be justified before results.
5. **Spatial dependence is mandatory.** Cells are not independent; use block resampling, fold variability, and spatial autocorrelation diagnostics.
6. **External validation is the only route to accuracy.** If it is unavailable, the paper is descriptive and must say so.

### 2.7 Traceability to protocol sections

| Finding | Primary protocol section | Verification artifact |
|---|---|---|
| C1 | 3.2, 3.8, 3.9, 13 | Output contract; claim audit; comparison table with units. |
| C2 | 5.1-5.10 | Blocked CV table; fold-separation audit; config/figure consistency test. |
| C3 | 3.3-3.9, 10 | Land/active metric tables; zero-inflation report; unit/support columns. |
| H1 | 9.1, 9.3, 9.6 | Dual-universe results; duplicate audit. |
| H2 | 6.1-6.11 | k-distance plot; parameter surface; stability table. |
| H3 | 7.1-7.9 | Validation protocol; manual audit; held-out metrics. |
| H4 | 8.3, 8.8 | Mask overlay; coastal/interior sensitivity. |
| H5 | 3.4, 8.2, 9.3 | Conservation tests; out-of-bounds log. |
| M1 | 4.1-4.9 | Nested-grid test; MAUP table. |
| M2 | 3.7 | Tie-policy test; sensitivity range. |
| M3 | 9.6, 10.7 | Block-bootstrap CI table. |
| M4 | 5.6, 8.8 | Padding/edge-attenuation report. |
| M5 | 5.7, 12.6 | Config-driven figure test. |
| M6 | 9.10, 12.6 | Chennai runner and manifest. |
| M7 | 6.6, 6.8 | Selection log; stable IDs. |

### 2.8 Conference-paper determination

**REC:** The following are essential before any conference submission that makes spatial-comparison or hotspot claims:

- C1, C2, C3: reframe comparison, replace KDE CV, define common support.
- H1: dual-universe sensitivity.
- H2: DBSCAN parameter surface and chaining diagnostics.
- H4: land mask and coastal treatment.
- H5: fixed-bounds conservation.
- M1-M3: MAUP, tie handling, uncertainty, because they underpin any scale or precision claim.
- H3: external validation if the paper uses "validated," "accurate," "confirmed," or predictive language. Without H3, the paper must be explicitly descriptive and must remove those words.

A paper that reports only "we implemented three methods and they correlate" would not clear the audit's C1/C3 bar. A paper that reports "we describe report concentration under a fixed, land-masked frame, with parameter sensitivity and no accuracy claim" can proceed with C1-C3, H1-H2, H4-H5, and M1-M3, provided the limitations are explicit.

---

## 3. Common spatial evaluation framework

### 3.1 Design principles

**REC:** The Chennai framework is built on five principles:

1. **One support.** All three methods are evaluated on the same land-masked cells over the same time window.
2. **Declared units.** Every number is a count, a density, a rate, or an explicitly named score. Counts and densities are not mixed in one comparison.
3. **Explicit relationships.** DBSCAN's clustered count is a subset of the Grid count; KDE's expected count is a smoothed allocation of the same total reports. Neither is an independent measurement.
4. **Separate descriptive and accuracy questions.** Cross-method comparison answers "how similar are these representations?" Accuracy answers "how well does a representation match an independent criterion?" The two use different metrics and different language.
5. **Uncertainty by design.** Every headline spatial scalar is accompanied by a spatially blocked interval or fold variability, not a cell-level p-value. Set-valued top-K overlap is reported descriptively with tie sensitivity.

### 3.2 Output contract for each method

| Method | Native output | Converted to the common cell support | Unit used for comparison | What it can support | What it cannot support |
|---|---|---|---|---|---|
| **Regular grid** | Report count per cell, `y_c` | `y_c`; density `y_c / a_c`; exposure rate `y_c / e_c` | Reports per cell per window; reports per km2; reports per exposure unit | Descriptive concentration, coverage, ranking, exposure-normalized burden | Causal claims; waste-generation estimates; accuracy without validation |
| **Gaussian KDE** | Spatial intensity `lambda_h(s)` in expected reports per km2 per window, and normalized probability density `f_h(s) = lambda_h(s) / N_train` integrating to 1 over the land domain `D`. | Expected count per cell `mu_c = integral over cell c intersect D of lambda_h(s) ds`, approximated by `lambda_h(s_c) * a_c` or cell integration; expected density `mu_c / a_c`. | Expected reports per cell per window; expected reports per km2 per window | Smoothed intensity surface, sensitivity to bandwidth, spatial pattern at a stated scale | "Hotspot count"; independent confirmation; exact counts; accuracy without validation; treating `f_h` as a count |
| **DBSCAN** | Labels (-1 noise, 0..k clusters), cluster polygons `P_k` | Clustered-report count per cell, `z_c = sum_i 1[label_i != -1 and cell_i = c]`; cluster polygons | Clustered reports per cell (subset); cluster area, footprint, overlap with grid hotspots | Dense connected components at stated eps/min_samples; chaining and footprint diagnostics; descriptive comparison | Independent agreement with Grid; true hotspot count; non-hotspot status of noise; accuracy without validation |

**REC:** KDE does not add information. It redistributes the same `N_train` reports as a smooth intensity; therefore `sum_c mu_c` must equal `N_train` (within numerical tolerance) on the analysis domain. If the sum differs from `N_train`, the normalization or boundary correction is wrong and the surface must not be used.

**FACT:** In NYC, the adapter computed DBSCAN's cell score as `dbscan_clustered_count / max(dbscan_clustered_count)` and Grid's score as `count / max(count)` (`research/spatial/spatial_adapter.py:171-201`). Because `0 <= z_c <= y_c`, the two scores are mechanically close in dense cells. The Chennai contract must state this subset relation in the methods and must not present the correlation as independent agreement.

**REC:** If a normalized score is needed for ranking, normalize within a method on a stated support and state the support. Do not compute Gini on min-max scores over a full rectangular frame; compute the primary equal-cell-weighted Gini on raw cell counts (Grid `y_c`, KDE expected counts `mu_c`, DBSCAN clustered counts `z_c`) over `S_land` and `S_active`, and report the land-area-weighted density Gini separately as a sensitivity.

### 3.3 Common spatial support

#### 3.3.1 Support classes

| Support | Definition | Primary use | Reporting requirement |
|---|---|---|---|
| `S_land` | All cells inside the fixed study frame whose land fraction meets the primary threshold (recommended >= 0.50). | Coverage, concentration, inequality, all-land descriptive metrics. | Report number of cells, land area, partial cells, and zero fraction. |
| `S_active` | Cells in `S_land` with `y_c > 0` in the analysis window. | Cross-method rank comparison, top-K overlap, active-cell Gini (equal-cell primary; land-area-weighted density sensitivity). | Report number of cells and the excluded zero fraction. |
| `S_eligible` | Cells in `S_land` with `y_c > 0` in the history window before a prediction origin. | Temporal/predictive evaluation. | Report per-window eligible count; never pool with `S_land` or `S_active`. |
| `S_common(r1, r2)` | The coarser of two nested grids restricted to cells whose aggregate land fraction meets the primary threshold; used only for cross-resolution comparison. | Cross-resolution rank and top-set comparison after exact aggregation of finer counts. | Report the common resolution, cell count, land area, and the aggregation check. |
| `S_water` | Cells below the land-fraction threshold or outside the boundary. | Excluded from primary analysis; counted and reported. | Report number of excluded cells and points, and why. |

**REC:** The primary cross-method comparison uses `S_active` to avoid structural zeros dominating rank correlations, and also reports `S_land` as a secondary table. Concentration/inequality is reported on both `S_land` and `S_active`, with the zero fraction. Prediction uses `S_eligible` and reports `S_land` as a secondary view. Cross-resolution comparison uses `S_common` and never correlates native cells of different sizes (Section 4.5).

#### 3.3.2 Structural versus sampling zeros

| Zero type | Definition | Treatment |
|---|---|---|
| **Structural zero** | Cell is water, outside the study boundary, or has no land area above threshold. | Excluded from `S_land`; never interpreted as "no waste." |
| **Sampling zero** | Land cell in `S_land` with `y_c = 0` in the window. | Retained; counted; reported as zero-report land. It may be genuinely low-activity or under-reported; do not equate with no waste. |
| **KDE near-zero** | KDE expected count is small but non-zero in a land cell with `y_c = 0`. | Retained on `S_land`; report that KDE smooths into zero-report cells; do not treat as observed reports. |

**FACT:** NYC's 7,018 zero cells (77.77% of 9,024) were a mix of water, unpopulated land, and unreporting land; the frame was a padded rectangle, not a land mask (`research/reports/phase3_feasibility_report.md:121`). The audit showed KDE was non-zero in 8,660 cells, while Grid was non-zero in 2,006. Chennai must separate structural from sampling zeros before any Gini or correlation.

#### 3.3.3 Partial land cells and boundary points

**REC:** For cells intersecting the boundary or a water body:

- Use the authoritative land polygon to compute `land_fraction = land_area_cell / cell_area`.
- Primary include if `land_fraction >= 0.50`; sensitivity at 0.25 and 0.75.
- Point assignment is by point-in-cell (floor on projected coordinates), not by area; a point in a partial cell is assigned to that cell if it falls inside the study boundary.
- A point in a partial cell whose land fraction is below the primary threshold lies outside `S_land` but remains inside `D`; report its count and exclude it from the primary cell tables and top-K. It may be retained in the KDE fit and full-domain mass check unless a stated rule excludes it. Do not silently drop it, and do not reassign it to a neighbouring cell.
- Denominators for density use `land_area_cell`, not the full cell area.
- For equal-cell-weighted Gini/Lorenz, each cell in the stated support has weight 1, including a partial cell; for the land-area-weighted density sensitivity, use `a_c = land_area_cell` as the weight. Never use the nominal cell area as a weight or denominator.
- Report the number of partial cells, their land area, and their counts; do not hide them in an "other" category.
- Points outside the boundary or in water are explicitly classified (water, outside GCC, geocoding error) and reported; they are not silently dropped. This directly addresses audit H5.

### 3.4 Spatial units

| Unit | Role | Rationale | Status |
|---|---|---|---|
| **GCC ward/zone** | Policy and reporting unit; ward-level validation unit only when independent data are available only at ward scale (not the primary manual-audit unit). | GCC collection/enforcement decisions are made at ward/zone level; wards connect results to governance. | **REC**; ward version/count to be verified (**UNRESOLVED**). |
| **500 m fixed grid cell** | Provisional primary analytical candidate. | Approximates a neighbourhood/block scale and balances local resolution with geocoding precision. | **REC candidate only**; final choice conditional on the G2 precision and density audit (Section 8.5). |
| **250 m fixed grid cell** | Fine-scale sensitivity; may become primary only if precision and density support it. | Tests whether hotspot rankings depend on finer resolution. | **REC**; not default; only if positional uncertainty and density support it. |
| **1,000 m fixed grid cell** | Coarse-scale sensitivity; may become primary if finer cells are unsupported by precision or density. | Tests aggregation stability and aligns better with coarse exposure data; not automatically superior. | **REC**. |
| **CMA boundary** | Secondary study extent. | Tests whether results depend on the corporation-only boundary. | **REC**; boundary definition to verify (**UNRESOLVED**). |

**ASSUMPTION (to be tested at G2):** 500 m is a provisional candidate scale for Chennai waste-report analysis. It is not established as the primary resolution. The choice among 250 m, 500 m, and 1,000 m is made by a pre-registered rule using empirical coordinate/geocoding precision, positional uncertainty, reporting density, spatial aggregation stability, and operational interpretability (Section 8.5). If positional error is comparable to or larger than a candidate cell size, that candidate is not supported; if reporting density is too sparse, the finer scale is not supported. Do not assume 1,000 m is automatically superior: coarser aggregation can hide within-ward variation.

**REC:** Do not transfer NYC's 500 m, eps=300 m, min_samples=10, or h=500 m as defaults. Record them only as "NYC benchmark values" in a comparison table.

### 3.5 Zero-cell treatment

**REC:** The analysis plan specifies these rules before looking at Chennai outcomes:

1. Classify every cell as `S_land` or `S_water`; report counts.
2. Within `S_land`, report the number and percentage of sampling zeros by resolution and window.
3. For rank comparisons, use `S_active` as primary and `S_land` as secondary; report both.
4. For Gini/Lorenz, compute the primary equal-cell-weighted estimand on `S_land` (all land cells, zeros included) and on `S_active` (positive cells only); report both and label the difference as zero-inflation. Compute the land-area-weighted density sensitivity on the same two supports and report it alongside the primary. State the estimand with every Gini value.
5. For exposure-normalized rates, report the number of cells with zero exposure or missing exposure; do not divide by zero; use a documented rule (exclude with count, or model with an offset).
6. Do not use min-max normalization across all cells for Gini; if a normalized score is used for ranking, state the support and do not interpret its Gini as inequality.
7. For KDE, report the number of land cells with `y_c = 0` but `mu_c > 0`; this is expected smoothing, not evidence of unreported waste.

### 3.6 Units and normalization

| Quantity | Definition | Unit | Use |
|---|---|---|---|
| Grid count | `y_c` | reports per cell per window | Descriptive concentration; top-K ranking; count-scale comparison with KDE expected count. |
| Grid density | `y_c / a_c` | reports per km2 per window | Area-normalized comparison; maps. |
| Grid exposure rate | `y_c / e_c` | reports per 1,000 residents, per km road, or per collection point (state which) | Reporting/collection burden; do not call it waste generation. |
| KDE intensity | `lambda_h(s)` | expected reports per km2 per window | Smoothed intensity; compare with Grid density. |
| KDE probability density | `f_h(s) = lambda_h(s) / N_train` | per km2 (integrates to 1 over `D`) | Likelihood computation and density comparison; never reported as a count. |
| KDE expected count | `mu_c = integral over c intersect D of lambda_h(s) ds` (approximated as `lambda_h(s_c) * a_c`) | expected reports per cell per window | Count-scale comparison with Grid count; require full-domain `sum_c mu_c = N_train` and report the `S_land` fraction. |
| DBSCAN clustered count | `z_c` | clustered reports per cell per window | Descriptive subset of `y_c`; never independent. |
| DBSCAN footprint | `area(P_k)` | km2 | Chaining/policy relevance; compare with ward area. |
| Normalized score | `s_c` within a method | dimensionless | Ranking only; never compare Gini across methods, supports, or estimands. |

**REC:** Use raw counts for count-scale statements; use density for area-normalized maps; use exposure rates only where exposure data are available and documented. Do not present a density map as a count map, or a normalized score as a count.

### 3.7 Deterministic top-K tie handling

**REC:** Define top-K as follows:

1. Sort by score descending.
2. Break ties by `cell_id` ascending (deterministic primary).
3. Record `K`, the score at rank K, the size of the tie group at the boundary, and whether K splits a tie group.
4. Report a sensitivity result using the reverse `cell_id` order, and optionally the mean over 1,000 seeded random permutations within tie groups (the Phase 3 precedent uses 100 seeded permutations; `research/reports/phase3_experimental_report.md:81`).
5. For Jaccard, report the primary value and the sensitivity range; flag tie-affected results.
6. Pre-specify K (e.g., 20 and 50, plus a percentage-based K if the active-cell count varies).

**FACT:** NYC's adapter used `np.argsort(scores_a)[-k:]` with no tie policy (`research/spatial/spatial_adapter.py:70-71`); at eps=300 m/min=20, Jaccard@20 varied from 0.818 to 1.0 under different tie-breaks. Chennai must not inherit this ambiguity.

### 3.8 Comparison metrics

#### 3.8.1 Agreement (descriptive, not accuracy)

| Metric | Definition | When to use | Caveat |
|---|---|---|---|
| Spearman rank correlation | Rank correlation of cell scores on a stated support. | Primary descriptive comparison for skewed/zero-inflated counts. | Ties and zero mass affect it; report support and tie handling. |
| Pearson on `log1p` counts | Linear correlation of log-transformed counts on `S_active` or `S_land`. | Secondary descriptive comparison. | Sensitive to zero handling and transformation; not a validation. |
| Pearson on raw counts | Linear correlation on a stated support. | Secondary only; report with Spearman and top-set overlap. | Dominated by high-count cells; misleading for zero-inflated data. |
| Lin's concordance correlation | Agreement on the identity line (count scale). | Count-scale agreement between Grid count and KDE expected count. | Requires comparable units; not for normalized scores. |
| Bland-Altman summary | Mean difference and limits of agreement. | Count-scale comparison of Grid vs KDE expected counts. | Assumes approximate normality of differences; report as descriptive. |
| Jaccard@K | `abs(topK(A) intersect topK(B)) / abs(topK(A) union topK(B))`. | Top-K set overlap for the same K and the same resolution. | Tie-policy sensitive; report tie diagnostics; cross-resolution comparison requires `S_common` parents. |
| Cluster-polygon overlap | Area/point overlap between DBSCAN cluster polygons and top-K grid cells. | Descriptive comparison of DBSCAN clusters with grid hotspots. | DBSCAN and Grid share the same points; overlap is still internal consistency. |

#### 3.8.2 Concentration and inequality

| Metric | Definition | Support | Caveat |
|---|---|---|---|
| Gini coefficient (primary, equal-cell-weighted) | Standard Gini of non-negative cell counts (or a clearly labelled rate) with each included cell weighted equally, regardless of land area; formula in Section 10.3. | `S_land` (all land cells) and `S_active` (positive cells), separately. | Measures concentration across cells, not inequality per km2. Full-land Gini includes sampling zeros; partial cells count as one cell; report zero fraction, partial-cell count/area, and both supports. |
| Gini coefficient (sensitivity, land-area-weighted spatial) | Weighted Gini of cell density `d_c = y_c / a_c` with land-area weights `a_c`; each cell contributes in proportion to its land area; formula in Section 10.3. | `S_land` and `S_active`, separately. | Measures spatial inequality per unit land area under piecewise-constant density; do not apply area weights to raw counts. Report separately from the primary equal-cell Gini. |
| Lorenz curve | Equal-cell Lorenz: cumulative share of reports vs cumulative share of cells (primary). Area-weighted Lorenz: cumulative share of reports vs cumulative share of land area, sorted by density (sensitivity). | `S_land` and `S_active`. | State estimand; do not mix equal-cell and area-weighted Lorenz curves. |
| Top-K share | Share of total reports in top K cells by score. | `S_land`/`S_active`. | State K, support, denominator, and ranking tie policy; not an inequality index. |
| Moran's I / Geary's C | Spatial autocorrelation of cell counts/rates using a pre-specified spatial weights matrix (e.g., queen contiguity or k-nearest neighbours). | `S_land`; report weights and permutation null. | Does not validate hotspots; tests dependence. |
| Hotspot count | Number of cells above a pre-specified threshold or in top K. | `S_active` / `S_land`. | Definition-dependent; not a truth count. |
| Exposure-normalized rate | `y_c / e_c`. | `S_land` where exposure is available. | Exposure measurement error; missing exposure. |

#### 3.8.3 Accuracy against an independent criterion

| Metric | Definition | Requires |
|---|---|---|
| Precision@K | Fraction of selected top-K cells/clusters that meet the independent criterion; for a site-level manual audit, the design-weighted share of audited sites in top-K cells that are positive, conditional on audited top-K sites (Section 7.4.9). | Independent outcome or audit labels. |
| Recall@K | Fraction of all independent positive locations captured by top-K. | Independent labels; define denominator (eligible or all). |
| F1@K | Harmonic mean of precision and recall at K. | Independent labels. |
| AUC / ROC | Ranking discrimination if the independent criterion is binary. | Independent labels; report prevalence and CI. |
| Lift | Precision@K divided by base rate. | Independent labels; report base rate. |
| Correlation with independent intensity | Spearman/Pearson between score and independent continuous measure (e.g., tonnage). | Independent continuous data; state support. |
| Inter-rater kappa | Agreement between manual raters. | Manual audit with multiple raters. |

**REC:** Accuracy metrics are reported only when the independent criterion is available. If it is not, the paper reports agreement and concentration and explicitly states that accuracy was not assessed.

### 3.9 Agreement versus accuracy

| | Same data / same point stream | Independent data or external criterion |
|---|---|---|
| **Similarity / agreement** | Grid vs KDE vs DBSCAN descriptive correlations and top-K overlaps. Internal consistency; not validation. | Method vs independent measure: accuracy, precision/recall, lift. |
| **Accuracy** | Not identifiable from the same data alone. Agreement can be high while both methods are wrong. | Validation against collection data, manual audit, or held-out outcomes. |

**FACT:** The audit's H3 finding is that no ground truth exists in the NYC work. The three methods there are transformations of the same 10,000 points. High correlation is expected and cannot establish accuracy.

**REC:** In the paper, every table and figure has a "mode" label: descriptive, comparative (agreement), or validated (accuracy). The methods section states that agreement is not accuracy.

### 3.10 What must not be compared

- **Grid count vs DBSCAN clustered count as independent methods.** DBSCAN's clustered count is a subset of Grid's count; compare only descriptively and state the subset relation.
- **Grid count vs KDE density without conversion.** Convert KDE to expected counts on the same cell area, or compare density with density.
- **Gini across methods on different zero structures or estimands.** State support, estimand, and zero treatment; do not rank methods by Gini.
- **Jaccard without a tie policy.** Report primary and sensitivity.
- **Raw cluster count vs grid cell count.** They are different objects.
- **Normalized scores across different supports.** Normalize within method and support; rank metrics are invariant only within a support.
- **Cell-level p-values as if cells were independent.** Use spatial block resampling or descriptive summaries.
- **Grid/DBSCAN correlation as "validation."** It is a construction check.

### 3.11 Framework acceptance tests

**REC:** Before any Chennai result is reported, the following checks must pass:

| Check | Acceptance criterion |
|---|---|
| Point conservation | Sum of `y_c` over `S_land` plus explicitly reported excluded points equals accepted input points; no silent loss. |
| DBSCAN subset | For every cell, `0 <= z_c <= y_c`; sum of `z_c` equals clustered points. |
| KDE mass | Full-domain `sum_c mu_c = N_train` over all land-intersecting cells within the reported numerical tolerance; `integral_D lambda_h / N_train` is reported; the fraction inside `S_land` and the excluded partial-cell mass are reported separately; any material full-domain difference is an error, not a tolerance. |
| Support declaration | Every metric row has support, unit, zero treatment, K, and tie policy. |
| Mask | No water cells in `S_land`; excluded cells and points are counted. |
| Tie test | Primary top-K is reproducible; sensitivity range is reported when a tie splits K. |
| Reproducibility | Recomputing from saved cell tables reproduces every headline metric to floating-point precision. |
| Claim audit | No "validated/accurate/independent agreement" language without external evidence. |

### 3.12 Worked schematic (symbolic, no results)

The table below shows how the three outputs are placed on one support without pretending they are equivalent. Symbols are defined above; no Chennai values are implied.

| Cell | Support class | Grid count `y_c` | KDE expected count `mu_c` | DBSCAN clustered count `z_c` | Permitted comparison |
|---|---|---|---:|---:|---|
| A | `S_active` | `y_A > 0` | `mu_A` | `0 <= z_A <= y_A` | Grid vs KDE in count units; Grid vs DBSCAN subset descriptive; top-K overlap. |
| B | `S_active` | `y_B > 0` | `mu_B` | `0 <= z_B <= y_B` | Same as A. |
| C | `S_land`, sampling zero | `y_C = 0` | `mu_C >= 0` | `z_C = 0` | KDE smoothing into a zero-report land cell; report separately; not an observed report. |
| D | `S_water` | excluded | excluded | excluded | None; report as excluded. |

---

## 4. MAUP protocol

### 4.1 Why MAUP matters

**FACT:** NYC's 300 m, 500 m, and 1,000 m grids had different auto-derived origins (300 m: 562800, 4482900; 500 m: 563000, 4482500; 1,000 m: 563000, 4482000) because bounds were recomputed from the data at each resolution. The grids were not nested. The resolution table therefore compared three different tessellations, not one tessellation at three scales (audit M1).

**REC:** Chennai uses one fixed origin, one fixed extent, and a nested hierarchy. The goal is to separate the effect of cell size from the effect of shifting boundaries. The minimum experiment is three resolutions (250, 500, 1,000 m), one 250 m origin shift, and a ward-level comparison. This is sufficient to detect material MAUP without an excessive parameter sweep.

### 4.2 Fixed origin and extent

**REC:** Derive the frame from the authoritative study boundary, never from the data extent:

```text
b_eval = max(3 * h_max, 3000 m)          # evaluation/guard buffer around the boundary
x0 = floor((boundary_min_x - b_eval) / 1000) * 1000
x1 = ceil((boundary_max_x + b_eval) / 1000) * 1000
y0 = floor((boundary_min_y - b_eval) / 1000) * 1000
y1 = ceil((boundary_max_y + b_eval) / 1000) * 1000
```

- `x0, y0, x1, y1` are stored in the Chennai config and never recomputed per resolution or per data update.
- `b_eval` provides space for KDE edge correction and for points near the boundary; the analysis support `S_land` is clipped to the authoritative land boundary, not to the padded rectangle.
- All resolutions use the same `[x0, x1] x [y0, y1]`.
- If the boundary version changes, create a new frame version; do not silently move the origin.
- **REC:** Choose the origin as a multiple of 1,000 m so 250 m, 500 m, and 1,000 m grids share the same origin and are exactly nested.

**ASSUMPTION:** The Chennai study boundary and buffer remain within UTM zone 44N and within the chosen frame. This must be checked when the boundary is obtained.

### 4.3 Nested hierarchy and stable cell IDs

**REC:** Use a resolution key and a versioned ID:

```text
CHE_32644_V01_0500_C0123_R0456
```

- `CHE` = city; `32644` = EPSG code; `V01` = frame/mask version; `0500` = resolution in metres; `C` = column; `R` = row.
- Column and row are computed with `floor((x - x0) / resolution)` and `floor((y - y0) / resolution)`.
- A 1,000 m cell `(C, R)` contains the 500 m cells `(2C, 2R)`, `(2C+1, 2R)`, `(2C, 2R+1)`, `(2C+1, 2R+1)`; a 500 m cell similarly contains four 250 m cells.
- Verify nesting direction: child counts sum to parent counts; parent land area equals the sum of child land areas (within tolerance); parent rates are count sums divided by area sums, not averages of child rates.
- Do not use `int(resolution)` truncation or data-derived origins. Do not treat NYC-style `GRID_500M_*` IDs as stable Chennai identifiers.

### 4.4 Aggregation and area weighting

**REC:** For every resolution:

1. Assign each accepted point to its cell by projected coordinates.
2. Compute counts `y_c`, land area `a_c`, exposure `e_c`, and density `y_c / a_c`.
3. For partial boundary cells, use `a_c = land_area_cell`; report the cell's land fraction.
4. Parent counts are exact sums of child counts. Parent density is `sum(y_child) / sum(a_child)`. Parent exposure rate is `sum(y_child) / sum(e_child)` if exposure is additive; otherwise aggregate exposure at the parent from source data, not by averaging child rates.
5. Do not re-fit the grid to the data at any resolution. Do not drop partial cells silently.

**REC:** For ward-level comparison, assign each cell to the ward containing its centroid or, for cells crossing ward boundaries, compute an area-weighted allocation to wards. Report the allocation rule and the number of split cells.

### 4.5 Cross-resolution comparison on a common support

#### 4.5.1 The problem with native cell-level correlation

**FACT:** A 250 m grid, a 500 m grid, and a 1,000 m grid do not have the same cells. They have different cell counts, different cell areas, and different spatial supports. Correlating the native cell values of a 250 m grid with the native cell values of a 1,000 m grid compares objects that are not paired: the vectors have different lengths and each 250 m cell covers one-sixteenth of a 1,000 m cell. Such a correlation is not a scale-sensitivity statistic; it is an artefact of the tessellation.

**REC:** Do not compute a raw cell-level correlation, rank correlation, Jaccard, or mean difference between two native grids of different resolutions. Every cross-resolution comparison must declare a common evaluation support, and every native-resolution result must also be reported separately.

#### 4.5.2 Native-resolution results are retained

**REC:** Each resolution produces its own native cell table and its own descriptive results:

- counts `y_c^(r)`, land area `a_c^(r)`, density `y_c^(r) / a_c^(r)`, exposure rate where available;
- concentration summaries (equal-cell-weighted Gini primary; land-area-weighted density Gini sensitivity; Lorenz; top-share) on `S_land^(r)` and `S_active^(r)`;
- native hotspot map and native top-K sets;
- Moran's I and other within-resolution diagnostics.

These are the primary descriptive results for that resolution. The common-support analysis in Sections 4.5.3-4.5.6 is a **comparison layer**, not a replacement for the native results. A paper must show the native maps and state that they are not directly cell-comparable across scales.

#### 4.5.3 Common evaluation support

**REC:** Use the coarsest grid in the comparison as the common evaluation support, because the grids are exactly nested and finer counts can be aggregated upward without disaggregation:

- For 250 m vs 500 m, use `S_common(250, 500) = S_land^(500)`.
- For 500 m vs 1,000 m, use `S_common(500, 1,000) = S_land^(1,000)`.
- For all three, use `S_common(250, 1,000) = S_land^(1,000)`.

Formally, for a coarse cell `C` at resolution `R`:

```text
y_C^(R)        = sum_{c in children(C, r)} y_c^(r)          # exact count aggregation
a_C^(R)        = sum_{c in children(C, r)} a_c^(r)          # sum of land areas, not nominal area
density_C^(R)  = y_C^(R) / a_C^(R)                          # ratio of sums, not mean of child densities
e_C^(R)        = aggregate exposure for C from source data   # do not average child rates
```

where `r < R` and `children(C, r)` are the finer cells whose row/column indices are nested inside `C` (equivalently, whose cell extent lies within `C`). Because the grids share one origin and are exactly nested, the set of children is exact and the aggregation has no remainder. Aggregate **all** nested children, including finer cells that would individually fall below the `S_land` threshold; otherwise the parent count and the aggregation identity will be wrong.

**REC:** On `S_common`, the coarse-resolution value is the **native coarse cell value** (`y_C^(R)`, `a_C^(R)`, density `y_C^(R) / a_C^(R)`); the fine-resolution value is the exact aggregate above. Report both columns side by side and the identity check. Do not replace the coarse native value with an average of child densities, and do not treat the identity as evidence of scale stability.

**REC:** Include a coarse cell in `S_common` only if its aggregate land fraction meets the same primary threshold used for `S_land`:

```text
land_fraction_C = a_C^(R) / (R * R) >= tau_land     # tau_land = 0.50 primary; 0.25/0.75 sensitivity
```

If a coarse cell fails the threshold, exclude it from `S_common` and report the counts and points in its finer children as excluded from that comparison. Do not silently drop them and do not reassign them to a neighbouring coarse cell.

**REC:** Use the same frame version, mask version, threshold, time window, and point set for every resolution. If any of these differ, the comparison is invalid.

#### 4.5.4 What the aggregation does and does not test

**REC:** Because the grids are exactly nested, exact upward aggregation of 250 m counts into a 1,000 m cell must reproduce the native 1,000 m count for that cell, up to floating-point tolerance. This is a **conservation and implementation check**, not evidence that the scale does not matter. Report it as such:

```text
Aggregation identity: y_C^(1,000) from 250 m == y_C^(1,000) native   (tolerance: 0 counts)
```

Scale sensitivity is assessed by comparing the **native-resolution representations** and by mapping their hotspot sets to the common support, not by declaring the identity a scientific result. The valid scale-sensitivity evidence is:

1. how the native hotspot maps differ in location, extent, and concentration;
2. how coverage-matched or area-matched top sets, mapped to `S_common`, overlap;
3. how hotspot centroids move between resolutions;
4. how concentration summaries (equal-cell-weighted Gini primary, land-area-weighted density Gini sensitivity, top-share, Lorenz) change with resolution on their own native supports;
5. how a fixed evaluation lattice (Section 4.5.5) represents local intensity at each scale.

#### 4.5.5 Fixed evaluation lattice for local-value comparison

**REC (optional but recommended):** If a common-support comparison of local values is required, define a fixed evaluation lattice that is independent of the analysis grids:

- Use the centroids of the 1,000 m land cells, or a pre-registered set of points/quadrats covering `S_land`.
- For each evaluation location `p`, extract the **density** of the native cell containing `p` at each resolution: `y_c(p)^(r) / a_c(p)^(r)`. Counts may be reported alongside for description, but they are not compared across resolutions because cell areas differ.
- Compare the three density vectors on the *same* evaluation locations with Spearman and with a paired difference summary.
- State that this compares how each scale represents the same locations; it does not make the native cells comparable, and it is sensitive to which child cell contains `p`.
- Do not use this lattice to select the resolution with the most convenient pattern.

**REC:** If the evaluation lattice is not used, the paper must say that local-value comparison across scales was not performed and rely on the native maps, coverage-matched top sets, and centroid displacement.

#### 4.5.6 Top-K comparisons across resolutions

**REC:** Fixed `K` is not comparable across resolutions because `K` cells cover different land areas and different shares of reports. Report two scale-comparable top-set definitions:

| Definition | Construction | Use |
|---|---|---|
| Fixed-K native | Top `K` cells at each resolution under the deterministic tie policy. | Within-resolution reporting only; do not compare Jaccard across resolutions. |
| Coverage-matched top set | Smallest set of native cells whose cumulative share of reports reaches a pre-registered target `q` (e.g., 25% and 50%); record the realized `K_r(q)` at each resolution. | Cross-resolution comparison after mapping to `S_common`. |
| Area-matched top set | Set of highest-density native cells whose cumulative land area reaches a pre-registered target (e.g., 5% of `S_land`); record `K_r(area)`. | Cross-resolution comparison where area comparability matters. |

**REC:** To compare top sets across resolutions:

1. Select the top set at each native resolution using the chosen definition.
2. Map every selected cell to its parent cell on `S_common` (the coarser grid in that comparison, Section 4.5.3).
3. Compute Jaccard and overlap on the **parent-cell sets**, not on the native cells.
4. Report the realized `K_r`, the target `q` or area, the number of parent cells, and the tie diagnostics.
5. Report fixed-K native top sets separately, with a warning that their areas differ.

**REC:** Mapping many finer cells to one parent can inflate overlap mechanically. Define the parent-level membership rule in advance: primary is a parent that contains **at least one** selected finer cell; a sensitivity is a parent where selected finer cells cover at least half of the parent's land area. Report both and state which is primary. Do not compare a parent set from one resolution with a native set from another without this mapping rule.

**REC:** A Jaccard computed by pairing native 250 m cells with native 1,000 m cells is prohibited. A Jaccard computed on parent cells after exact aggregation is permitted and is labelled a common-support comparison.

#### 4.5.7 Scale-sensitivity decision rule

**REC (pre-register before seeing Chennai results):** Describe the ranking as scale-stable only if all of the following hold:

1. Coverage-matched top sets at 25% and 50% map to `S_common` with Jaccard at or above the pre-registered threshold (illustrative: 0.70).
2. Hotspot centroids move by less than a pre-registered distance (illustrative: one cell width of the coarser grid in that comparison) between resolutions.
3. Concentration summaries on native supports (equal-cell-weighted Gini primary, land-area-weighted density Gini sensitivity, top-share) change by less than a pre-registered relative amount (illustrative: 10%).
4. The fixed evaluation lattice, if used, shows a rank correlation at or above the pre-registered threshold (illustrative: Spearman 0.80).

If any criterion fails, describe the result as **resolution-sensitive**, report the native maps and the common-support comparison, and make no scale-free claim. These thresholds are illustrative; they must be frozen before outcome analysis and must not be changed after seeing the pattern. The decision rule never uses a raw cross-resolution cell correlation.

#### 4.5.8 Reporting table

| Result | Support | Comparable across resolutions? | Required label |
|---|---|---|---|
| Native counts/densities | `S_land^(r)` / `S_active^(r)` | No, not cell-to-cell. | "Native 250/500/1,000 m result." |
| Native concentration (equal-cell-weighted Gini, area-weighted density Gini, top-share) | `S_land^(r)` / `S_active^(r)` | Comparable as a summary, not cell-level; each Gini value names its estimand. | "Equal-cell-weighted concentration at resolution r" or "Land-area-weighted density concentration at resolution r." |
| Aggregation identity | `S_common` | Yes, as a conservation check. | "Aggregation check, not scale evidence." |
| Coverage-matched top-set Jaccard | `S_common` parents | Yes, after mapping. | "Common-support top-set overlap." |
| Fixed evaluation-lattice correlation | Fixed lattice | Yes, with stated estimator. | "Local-value comparison on a fixed lattice." |
| Hotspot centroid displacement | Native hotspots | Yes, as a distance. | "Centroid displacement across scales." |

### 4.6 Grid-origin sensitivity

**REC:** Keep the declared grid origin fixed and deterministic. Do not choose the origin, shift direction, or shift magnitude that produces the most favorable hotspot pattern. Origin shifts are sensitivity analyses only.

**REC:** Apply three pre-registered offsets to the declared origin `(x0, y0)` of the **selected primary grid** (Section 8.5). The offset magnitude is half the primary cell width: `d = R_primary / 2` (250 m if the primary is 500 m, 500 m if it is 1,000 m, 125 m if it is 250 m).

| Test | Offset `(dx, dy)` | What it evaluates |
|---|---|---|
| OS-X | `(+d, 0)` | Whether hotspot membership depends on alignment along the x-axis (east-west cell boundaries). |
| OS-Y | `(0, +d)` | Whether hotspot membership depends on alignment along the y-axis (north-south cell boundaries). |
| OS-XY | `(+d, +d)` | Whether hotspot membership depends on the combined diagonal alignment, including corner effects. |

The shifted origin is `(x0 + dx, y0 + dy)`. The extent `[x0, x1] x [y0, y1]`, land mask, data, normalization, K, and tie policy are held fixed; only the origin changes. If compute permits, the mirrored offsets `(-d, 0)`, `(0, -d)`, and `(-d, -d)` may be added as an optional extension, but the three positive offsets above are the minimum.

**REC:** For each offset, recompute the primary-resolution native cell table and report:

- Spearman rank correlation with the unshifted primary grid on the overlapping land cells (this is a same-resolution comparison and is valid);
- coverage-matched top-set Jaccard on the unshifted and shifted native cells, using the overlap of land area;
- hotspot centroid displacement;
- change in equal-cell-weighted Gini (primary), land-area-weighted density Gini (sensitivity), and top-share;
- the number of cells and points that cross a new boundary;
- the realized land area lost or gained at the frame edge.

**REC:** Interpret each axis separately. OS-X tests east-west boundary alignment; OS-Y tests north-south alignment; OS-XY tests diagonal alignment. Report all three, not only the combined shift. A result that is stable under one axis but unstable under the other is axis-sensitive and must be described that way.

**REC:** Also run the primary grid with the land-fraction threshold at 0.25 and 0.75 and with the GCC-only vs CMA frame, reporting the same metrics. This tests boundary and mask sensitivity without changing the data or method.

**REC:** Origin sensitivity is a descriptive robustness result. It does not license choosing a different origin for the primary analysis, and it does not establish that the unshifted grid is the "true" tessellation.

### 4.7 Minimum experiment design

| ID | Analysis | Grid | Purpose | Output |
|---|---|---|---|---|
| MAUP-1 | Native nested resolution | 250, 500, 1,000 m; fixed origin | Native scale description | Native maps, equal-cell and area-weighted Gini/top-share, active cells, centroid displacement, Moran's I |
| MAUP-2 | Common-support comparison | 250 -> 500, 500 -> 1,000, 250 -> 1,000 at the coarser support | Aggregation check and comparable top sets | Aggregation identity, coverage/area-matched top-set Jaccard, fixed-lattice correlation |
| MAUP-3 | Grid-origin sensitivity | Selected primary grid (500 m illustrative); OS-X, OS-Y, OS-XY at half-cell offset | Alignment sensitivity | Same-resolution Spearman, top-set Jaccard, centroid displacement, boundary crossings |
| MAUP-4 | Boundary/mask sensitivity | Selected primary grid; land-fraction 0.25/0.50/0.75; GCC vs CMA | Boundary sensitivity | Same metrics; cell/point exclusion counts |
| MAUP-5 | Policy-unit comparison | GCC wards vs primary grid | Unit sensitivity | Ward/grid rank correlation; split-cell count |

**REC:** Use one pre-specified time window (or the full study window). Fixed `K = 20` and `50` are reported within each resolution only; cross-resolution top-set comparison uses coverage-matched (25%, 50%) and area-matched sets mapped to `S_common` (Section 4.5.6). Do not run an exhaustive resolution sweep. If MAUP-1 or MAUP-2 shows instability, the paper reports sensitivity; it does not search for a resolution that produces the desired answer.

### 4.8 Preventing artificial differences

| Risk | Control |
|---|---|
| Different origins | Fixed origin from the boundary; no per-resolution re-fit. |
| Different extents | Same `[x0, x1] x [y0, y1]`; same land mask. |
| Different data/time | Same accepted point set and timestamp window. |
| Different normalization | Same units and normalization rule; report counts and rates. |
| Different zero handling | Same `S_land` definition; report zero fractions. |
| Different tie handling | Same K and deterministic tie policy. |
| Comparing raw counts | Compare densities/rates; report counts separately. |
| Averaging child rates | Compute parent rates from summed counts and summed denominators. |
| Partial cells | Use land area; report land fraction. |
| Cross-resolution cell correlation | Prohibited; use `S_common` aggregation and common-support top sets (Section 4.5). |
| Common support with different masks | Use the same frame/mask version and threshold for every resolution. |
| Origin selected after results | Primary origin fixed from the boundary; shifts are sensitivity only. |

### 4.9 Acceptance tests

- **Nesting:** Every 250 m cell maps to exactly one 500 m cell and one 1,000 m cell; child counts sum to parent counts with zero discrepancy.
- **Aggregation identity:** For every common-support cell, the sum of finer counts equals the native coarser count exactly (zero tolerance for counts); any nonzero difference is a bug.
- **Area aggregation:** Common-support land area equals the sum of child land areas; density uses the ratio of sums.
- **Extent:** All three resolutions cover the same frame; no resolution has a different `x0` or `y0`.
- **Conservation:** Sum of child counts equals accepted points; no silent drops.
- **Support:** A raw cell-level correlation between grids of different resolutions is absent from the results.
- **Top sets:** Coverage-matched and area-matched top sets report realized `K_r` and are compared only on `S_common` parents.
- **Origin:** OS-X, OS-Y, and OS-XY are each reported; the primary origin is unchanged.
- **ID stability:** Re-running with the same frame version produces identical IDs; changing the mask version changes the version tag.
- **Reproducibility:** MAUP metrics recompute from saved cell tables.

---

## 5. KDE validation protocol

### 5.1 Role of KDE and why random KFold is insufficient

**FACT:** NYC's `KDEEstimator.cross_validate_bandwidth` used `KFold(n_splits=5, shuffle=True, random_state=42)` (`research/spatial/kde_estimator.py:288`) and called it "spatial cross-validated" (`:275`). It selected 200 m; the experiment used 500 m; blocked diagnostics selected 1,000 m. There were 7,679 unique coordinates among 10,000 records and 232 burst flags.

Random KFold is insufficient for four reasons:

1. **Spatial autocorrelation.** Nearby points are similar; a random validation point often has near neighbours in training. The model is rewarded for local memorization, which biases bandwidth selection toward small values.
2. **Near-duplicate coordinates.** Repeated or burst reports at the same or adjacent coordinates can fall in both folds, leaking the validation point's location.
3. **Wrong generalization target.** Hotspot mapping is a spatial interpolation/extrapolation problem. Random folds test interpolation to scattered points, not generalization to held-out areas.
4. **Optimistic likelihood.** The mean held-out log-density under random folds is not comparable to a spatially separated fold and cannot justify a bandwidth for a map of areas.

**REC:** Replace random KFold with buffered spatially blocked cross-validation. The target is a bandwidth that predicts held-out **areas**, not held-out random points.

### 5.2 Spatial block construction

**REC:** Construct validation blocks on the projected Chennai frame:

1. **Block geometry:** Use contiguous square blocks aligned to the fixed frame origin: 2 km x 2 km primary, with 1 km x 1 km and 4 km x 4 km as sensitivity. A block is a half-open rectangle in EPSG:32644 (boundary points assigned by a stated rule); blocks tile the study frame without gaps or overlaps. Blocks are the resampling/fold units, not analysis cells.
2. **Whole-block assignment:** Assign whole blocks to folds. Never split points within a block across folds. Never assign points randomly to folds.
3. **Fold generation:** Use a deterministic space-filling rule, for example `fold = (block_x + 2 * block_y) mod 5`, so each fold contains blocks spread across the city rather than one corner. If the rule produces an empty or sparse fold, merge adjacent blocks or reduce the number of folds; document the change. If an irregular boundary makes the formula unsuitable, assign whole blocks with a seeded random permutation and record the seed; do not hand-pick blocks.
4. **Fold adequacy:** Verify each fold contains at least 10% of accepted points and at least one block in each major sector (north, south, east, west, centre). If not, merge or reduce folds. Report the fold map, block count, point count, and land area per fold.
5. **Validation region:** For fold `k`, the validation region `V_k` is the **union polygon of all validation blocks in that fold**, not the individual block boundaries. The training set for fold `k` is all accepted points inside `D` and outside `V_k` after buffer removal (Section 5.3). Points in `V_k` are the validation set; only points inside `D` are scored.
6. **Reproducibility:** The block origin, block size, fold formula/seed, and fold map are saved as part of the pre-registered analysis. Re-running produces identical folds.

**REC:** The block size is a design choice, not an optimum. It must be large enough that each validation region contains enough points for a stable likelihood and small enough to leave a usable training set after buffering. Report 1 km, 2 km, and 4 km sensitivity if compute permits; if not, report 2 km primary and state that block-size sensitivity was not assessed.

### 5.3 Buffer and leakage control

**REC:** Define the buffer as a geometric distance around the **complete validation region**, not an ambiguous distance from an individual block boundary:

```text
V_k          = union of validation blocks in fold k
B_k(b)       = { s in study frame : distance(s, V_k) < b }        # buffer region around V_k
training_k   = { x_i in D : x_i not in V_k and distance(x_i, V_k) >= b(h) }
```

- `distance(., .)` is Euclidean distance in EPSG:32644 metres.
- Remove every training observation inside `B_k(b)`; keep validation observations inside `D`.
- Buffering the union avoids removing training points in the interior gaps between adjacent validation blocks and avoids the ambiguity of "distance from a block boundary" when blocks touch.
- Buffers around different validation regions may overlap. That is allowed: each fold is fitted separately, and a point may be removed from several folds' training sets. A validation point in fold `k` is never in `training_k`; folds are fitted independently, so there is no cross-fold leakage.
- Use the same buffer rule for every candidate `h`; never tune `b` to favor a bandwidth.

**REC (leakage control):** A Gaussian kernel has infinite support, so a finite buffer cannot make leakage exactly zero. Use one of these two schemes, declared in advance:

| Scheme | Kernel | Buffer | Leakage |
|---|---|---|---|
| **Primary (recommended)** | Full Gaussian. | `b(h) = max(4h, 1,000 m)` | Residual kernel weight at the buffer edge is `exp(-b^2 / (2h^2))`; with `b = 4h` this is `exp(-8) ~ 0.000335`. Report the maximum residual and the removed-point count. |
| **Sensitivity (exact zero)** | Truncated Gaussian with support radius `3h`, renormalized to integrate to 1. | `b(h) = 3h` | Zero kernel weight from retained training points at the validation boundary; exact within the truncated support. |

Under the primary scheme, leakage is not exactly zero because the full Gaussian has infinite support. It is bounded: a retained training point at distance `>= 4h` from `V_k` contributes at most 0.000335 of its peak kernel weight at the edge of `V_k`, and less inside it. Report this as a bounded residual, not as zero. Under the truncated-kernel sensitivity, a training point at distance `>= 3h` has zero kernel weight inside `V_k`; a point closer than `3h` is removed. This is exact zero leakage within the declared support.

**REC:** Report, for each `h` and fold:

- the buffer distance `b(h)` and the kernel truncation radius (full Gaussian: unbounded support with numeric cutoff `b(h)`; truncated sensitivity: `3h`);
- the number and percentage of training points removed;
- the retained training count and the validation count;
- the maximum residual kernel weight at the buffer edge (zero for the truncated kernel);
- the number of validation points with no retained training point within `b(h)` (a sparse-support diagnostic).

**REC:** If buffer removal leaves fewer than 50% of training points in a fold, use smaller validation blocks, more folds, or a lower bandwidth range (subject to the geocoding-precision floor). Do not silently shrink the buffer below the declared leakage-control distance. Report the retained fraction and the trade-off between training retention and validation-set size. If no configuration retains enough training data, report that the extract is too sparse for blocked KDE CV and use a coarser spatial unit or a descriptive bandwidth sensitivity instead.

### 5.4 Candidate bandwidths

**REC:** Test a log-spaced range that spans local to ward scale, conditional on the geocoding-precision audit:

`100, 150, 200, 300, 450, 700, 1,000, 1,500, 2,000 m`

- Lower bound: no smaller than `sigma_geo` (Section 8.7). If geocoding is address-level with tens-of-metres error, 100 m may be below the data's precision; report this and raise the lower bound. If a candidate with `h <= 2 * sigma_geo` is retained, label the surface as smoothing at or below the positional-error scale and do not interpret its local peaks as fine-scale hotspots.
- Upper bound: about the scale of a GCC ward or a multi-block neighbourhood. If the CV surface is still improving at 2,000 m, extend to 3,000 m and report.
- Do not reuse NYC's 200 m or 500 m as a Chennai default. They are benchmark values only.
- Report the candidate grid before running CV; do not add a candidate after seeing the result without labelling it exploratory.

### 5.5 KDE definitions, normalization, and selection metric

#### 5.5.1 Domain, kernel, and notation

**REC:** Fix the following notation for every KDE formula, table, and figure:

| Symbol | Meaning | Units |
|---|---|---|
| `D` | Land analysis domain: the union of all land area inside the fixed study frame, after the land/water mask. `D` is independent of the analysis resolution. | area (m2 or km2) |
| `N_train` | Number of training reports inside `D` used to fit the surface. | reports |
| `n_val` | Number of validation reports scored against the surface. | reports |
| `h` | Kernel bandwidth. | metres |
| `K_h(u)` | Kernel function with bandwidth `h`. | 1 / area |
| `q_h(x_i)` | Kernel mass of a point at `x_i` that falls inside `D`: `integral over D of K_h(u - x_i) du`. | dimensionless, `0 < q <= 1` |
| `lambda_h(s)` | Estimated spatial intensity at location `s`. | expected reports / area / window |
| `f_h(s)` | Normalized probability density: `lambda_h(s) / N_train`. | 1 / area, integrates to 1 over `D` |
| `mu_c` | Expected count in cell `c`: `integral over c intersect D of lambda_h(s) ds`. | expected reports / cell / window |

**REC:** Use the Gaussian kernel:

```text
K_h(u) = (1 / (2 * pi * h^2)) * exp(-||u||^2 / (2 * h^2))
```

for the primary estimator, with Euclidean distance in EPSG:32644 metres. A truncated Gaussian with support radius `3h` and renormalization constant `1 / (2 * pi * h^2 * (1 - exp(-9/2)))` is the exact-zero-leakage sensitivity kernel (Section 5.3). State which kernel produced every reported surface.

#### 5.5.2 Intensity and probability density

**REC:** Define the intensity estimator with boundary correction as:

```text
lambda_h(s) = sum_{i=1}^{N_train} K_h(s - x_i) / q_h(x_i)
```

and the normalized probability density as:

```text
f_h(s) = lambda_h(s) / N_train
```

These are different quantities:

- `lambda_h(s)` is an **intensity**: its integral over `D` is the expected number of training reports, `N_train`.
- `f_h(s)` is a **probability density**: its integral over `D` is 1. It is not a count and must never be reported as one.
- `mu_c` is an **expected count per cell**: it is the integral of the intensity over the cell, and `sum_c mu_c = N_train` when the cells partition `D`.

**REC:** Do not multiply by `N_train` twice. The chain is:

```text
f_h(s) = lambda_h(s) / N_train          # density
mu_c   = integral_c lambda_h(s) ds      # expected count; already contains N_train
```

A statement such as `mu_c = N_train * f_h(s_c) * a_c` is correct only if `f_h` is the normalized density and the cell is small enough for the midpoint approximation; it is wrong if `lambda_h` is already an intensity. Use `mu_c = integral_c lambda_h` as the definition and the midpoint form only as an approximation with a reported error.

#### 5.5.3 Boundary correction and normalization

**REC:** The boundary correction is the mass-normalization factor `q_h(x_i)`:

```text
q_h(x_i) = integral over D of K_h(u - x_i) du
```

- If `x_i` is far from the boundary relative to `h`, `q_h(x_i) ~ 1`.
- If `x_i` is near the coast, a river, a lake, or the study boundary, part of the kernel falls outside `D`; `q_h(x_i) < 1`, and dividing by it redistributes the lost mass back inside `D`.
- With exact `q_h`, `integral over D of lambda_h(s) ds = N_train`. This is the normalization check. In practice `q_h` is computed numerically (fine raster or quadrature); report the integration grid, the maximum absolute error in the normalization check, and the fraction of kernel mass outside `D`.
- Do not apply both mass normalization and reflection to the same primary surface. Choose one primary method, report the other as sensitivity, and do not mix their normalization conventions.

**REC:** Primary boundary method: mass-normalized kernel on `D`. Sensitivity methods: (a) reflection across the authoritative land boundary, with reflected points removed from the reported support and the reflection lines documented; (b) a guard area that excludes a boundary band from evaluation and reports the excluded mass. Report edge attenuation for each.

**REC:** The guard area and the CV buffer are different objects. The guard area is a boundary-treatment device for the final surface; the CV buffer is a leakage-control device around validation regions. Do not conflate them.

#### 5.5.4 Cell expected counts

**REC:** For each cell `c` in the analysis support:

```text
mu_c = integral over (c intersect D) of lambda_h(s) ds
```

Compute `mu_c` by numerical integration on a fine sub-grid, or by the midpoint approximation `mu_c ~ lambda_h(s_c) * a_c` where `a_c` is the land area of the cell and `s_c` is a representative point. State the method and the approximation error. For partial land cells, integrate only over `c intersect D`; do not multiply by the nominal cell area.

**REC:** Because `lambda_h` is defined on the resolution-independent domain `D`, exact cell integrals satisfy the nested additivity `mu_C^(R) = sum_{c in children(C, r)} mu_c^(r)` over all nested children, including partial cells below the `S_land` threshold (used only for this check). Verify this identity across resolutions and report the discrepancy when midpoint integration is used; do not present the identity as scale evidence.

**REC:** Verify `sum_c mu_c = N_train` over all land-intersecting cells at the analysis resolution (including partial cells below the `S_land` threshold, used only for this mass check), where `N_train` is the number of training points inside `D`. If the sum differs materially, the boundary correction or the cell integration is wrong; do not compare `mu_c` with `y_c` until it is fixed. Report the realized full-domain sum, the target `N_train`, the relative error, the fraction of mass inside `S_land` (`sum_{c in S_land} mu_c / N_train`), the mass in excluded partial cells, and the count of accepted points in cells outside `S_land`. Do not require the `S_land` sum alone to equal 1 when partial cells are excluded.

**REC:** `mu_c` is in the same units as the observed grid count `y_c` (expected reports per cell per window). This is the only KDE quantity that may be compared with `y_c` in a count-scale correlation, concordance, or Bland-Altman summary. `f_h` is never compared with `y_c`. Because the KDE is fit on all in-domain points while the primary cell table is restricted to `S_land`, report the excluded-point share alongside any Grid/KDE comparison.

#### 5.5.5 Held-out log-density (log-likelihood)

**REC:** Score validation points as a sample from the normalized density on `D`, using a surface fitted on training points only:

```text
LL(h) = (1 / n_val) * sum_{j=1}^{n_val} log f_h(x_j)
      = (1 / n_val) * sum_{j=1}^{n_val} [ log lambda_h(x_j) - log N_train ]
```

- `lambda_h` and `f_h` are built from `N_train` training points, with `N_train` in the denominator of `f_h`.
- `n_val` enters only as the averaging denominator. It does not enter the density normalization.
- Because the buffer `b(h)` depends on `h`, `N_train` can differ across candidate `h` and fold. Report `N_train(h)` with every `LL` and keep the `- log N_train` term; do not compare a log-intensity across candidates with different training counts as if it were a log-density.
- The `- log N_train` term is constant across `h` only when the training set is held fixed (for example, a fixed buffer sensitivity); otherwise it must be included.
- If a validation point falls outside `D`, exclude it and report the count; do not score it against a density that is undefined there.
- If the likelihood is computed under a Poisson-process intensity model instead, state the full expression `sum_j log lambda_h(x_j) - integral_D lambda_h` and do not mix it with the density formula. The protocol uses the density form above.

**REC:** Compute in log space with a log-sum-exp implementation. Do not exponentiate `lambda_h` and then take its log; this underflows in sparse areas.

#### 5.5.6 Zero and negligible density

**REC:** The full Gaussian kernel is strictly positive everywhere, so `f_h(x_j) > 0` for every validation point inside `D`, up to floating-point underflow. Handle underflow with log-sum-exp and report any point whose log-density is below the numerical floor. Do not add an arbitrary epsilon to the density; an epsilon changes the estimand and can hide a bandwidth effect.

**REC:** The truncated-Gaussian sensitivity kernel has exact zeros beyond `3h` from every training point. For that sensitivity only:

- report the number and percentage of validation points with zero density;
- exclude them from the mean `LL` and report the exclusion count separately;
- do not add a floor or pseudo-count to make the log defined;
- report a coverage diagnostic (fraction of validation points within `3h` of a training point) alongside the truncated-kernel `LL`.

**REC:** Never compare a full-Gaussian `LL` with a truncated-Gaussian `LL` as if they were the same quantity. Label the kernel in every table.

#### 5.5.7 Selection rule

**REC:** Use mean held-out log-density per validation point, `LL(h)`, as the primary selection metric, with the buffer and fold design of Sections 5.2-5.3.

Secondary diagnostics:

- fold-to-fold SD and range of `LL(h)`;
- the rank of each `h` within each fold, and leave-one-fold-out selection stability;
- Hellinger distance or integrated squared error between predicted and held-out density on validation cells, if validation counts are sufficient;
- downstream stability: coverage-matched top-set overlap and Spearman between the selected-`h` surface and neighboring candidate `h` values;
- normalization error, edge attenuation, and the fraction of validation mass near the coast or boundary;
- training-set comparability: `N_train(h)` and the retained-point share for every candidate. Because `b(h)` depends on `h`, a larger `h` removes more training points; if the retained share varies materially across candidates (pre-register a threshold, for example 10 percentage points), run a fixed-buffer sensitivity at a pre-registered `b` and report both surfaces. Do not attribute a difference solely to smoothing when the training sets differ materially.

**Selection rule (pre-registered):**

1. Rank candidates by mean `LL(h)`.
2. Require the top candidate to be ranked first in at least 4 of 5 folds, or to be within one fold-SD of the best in each fold.
3. Require downstream top-set overlap between the selected `h` and its nearest adjacent candidate to meet a pre-registered threshold (illustrative: coverage-matched Jaccard >= 0.70); if it does not, report the bandwidth as unstable.
4. If the CV surface is flat within one SD, do not claim a unique optimum; choose a policy-relevant `h` from the flat region and state that the choice is a scale decision, not a likelihood optimum.
5. If the surface is monotonic at a boundary, extend the candidate range and rerun; do not select the boundary value as "optimal."
6. Report the full table for every candidate, not only the winner. The selected bandwidth is "selected by buffered spatially blocked CV under this criterion," not "optimal."

**REC:** Parameter selection uses training and validation data only. The test window and final hotspot outcomes are not used to choose `h`.

### 5.6 Boundary and coastal correction

**REC:** Chennai's coastline, rivers, canals, lakes, and marsh create edge effects. Define the land domain `D` from the authoritative land/water mask; `D` is the same at every analysis resolution. Fit/evaluate only on `D`. Do not score water cells, and do not let kernels from land points create apparent hotspots in water; water cells are excluded from the top-K support.

**REC:** Choose one primary boundary treatment and document its normalization:

| Method | Definition | Normalization effect | Role |
|---|---|---|---|
| **Mass-normalized kernel** | `lambda_h(s) = sum_i K_h(s - x_i) / q_h(x_i)`, with `q_h(x_i) = integral_D K_h(u - x_i) du`. | Preserves `integral_D lambda_h = N_train` exactly if `q_h` is exact; near-boundary intensity is increased because lost mass is redistributed inside `D`. | **Primary.** |
| **Reflection** | Add mirrored points `x_i*` across the boundary line(s): `lambda_ref(s) = sum_i [K_h(s - x_i) + K_h(s - x_i*)]`. | For a straight boundary the reflected surface integrates to approximately `N_train`, but for an irregular boundary or multiple reflection lines it does not in general; renormalize by `Z = integral_D lambda_ref` and set `lambda_h = N_train * lambda_ref / Z`. | Sensitivity only. |
| **Guard area** | Exclude a boundary band of width `g` from evaluation; fit on the remaining interior. | The reported surface integrates to less than `N_train` over the evaluated interior; report the excluded mass and area; do not renormalize across the excluded band unless the renormalization is stated. | Sensitivity only. |

**REC:** For the primary mass-normalized surface:

- Compute `q_h(x_i)` on a fine raster or by quadrature; report the grid resolution, the maximum and mean `|1 - q_h|`, and the fraction of kernel mass falling outside `D` for boundary points.
- Report the normalization check `integral_D lambda_h / N_train` (target 1.0), the full-domain cell sum `sum_c mu_c / N_train` (target 1.0), and the `S_land` fraction with excluded partial-cell mass.
- Report edge attenuation: compare expected counts and intensity in a coastal/boundary band (width `min(h, g)`) with interior cells, at the selected `h` and at neighboring `h` values.
- Report the fraction of expected mass that would fall in water or outside the boundary before correction; this quantifies how much the correction is doing.
- Do not report a water-cell expected count as a hotspot; water cells are outside `D`.

**REC:** If reflection is used as sensitivity, define the reflection lines from the authoritative boundary, verify that reflected points do not create artificial inland density (compare with the mass-normalized primary), and apply the renormalization `Z` above. For an irregular coastline, reflection is approximate; report the residual normalization error and do not claim it is exact.

**REC:** If a guard area is used, choose `g` in advance (for example, `g = h` or `g = 2h`), report the retained interior area and point count, and state that the result applies to the interior, not the full boundary. Do not compare a guard-area surface with a full-domain surface without stating the support difference.

**FACT:** NYC's KDE docstring claimed padding of at least `3 * bandwidth_m` (`research/spatial/kde_estimator.py:27-28`), but the adapter default was 500 m (`research/spatial/spatial_adapter.py:83`). At h=500 m, the actual padding was one bandwidth, not three. Chennai must implement or correct the padding rule, report realized padding, and report the normalization check; padding alone is not a boundary correction.

**REC:** Report a coastal-vs-interior sensitivity table for the selected bandwidth: rank change, expected count, and concentration in coastal wards/cells versus interior. Do not interpret a coastal edge artefact as a waste hotspot.

### 5.7 Reporting requirements

The KDE report must include:

| Item | Required content |
|---|---|
| Kernel and notation | Kernel type (full Gaussian primary; truncated sensitivity), definition of `lambda_h`, `f_h`, `mu_c`, units. |
| Bandwidth candidates | Full list, including any extended candidates and why. |
| Fold design | Block size, fold assignment rule/seed, fold map, validation region union, points/land area per fold. |
| Buffer | Rule `b(h)`, kernel support radius, retained training points per fold/h, points removed, residual leakage. |
| Normalization | `q_h` method, integration grid, `integral_D lambda_h / N_train`, `sum_c mu_c / N_train`, boundary mass outside `D`. |
| CV table | `h`, mean LL (log-density), SD, min/max fold LL, per-fold rank, retained points, downstream coverage-matched overlap/Spearman/Gini (estimand labelled). |
| Selection | Rule applied, fold and leave-one-fold-out stability, selected `h`, uncertainty, statement that it is not "optimal." |
| Boundary | Land mask, correction method, padding realized, edge attenuation, coastal/interior table, water/outside mass. |
| Downstream | Grid/KDE comparison at selected `h` and at neighboring `h` values; support and units; `mu_c` vs `y_c` only. |
| Labels | Config-driven figure/table labels; no hardcoded `h=500m`; kernel and buffer stated in captions. |

### 5.8 Minimum experiment design

| ID | Analysis | Purpose | Output |
|---|---|---|---|
| KDE-1 | Buffered blocked CV over candidate `h` | Select bandwidth | Full CV table, fold map, selected `h` |
| KDE-2 | Downstream comparison at selected `h` and at least two neighboring `h` values | Sensitivity of Grid/KDE metrics | Spearman, coverage-matched top-set overlap, `mu_c` vs `y_c` comparison, Gini (primary equal-cell; sensitivity area-weighted) |
| KDE-3 | Boundary/coastal correction comparison | Edge sensitivity | Edge attenuation, coastal/interior table, water mass |
| KDE-4 | Buffer/leakage sensitivity (`b = 3h` truncated exact-zero vs `b = 4h` full Gaussian) | Leakage robustness | Change in selected `h`, removed points, residual leakage, downstream metrics |
| KDE-5 | Block-size sensitivity (1 km, 2 km, 4 km if compute permits) | Fold-design robustness | Change in selected `h`, fold stability, downstream metrics |

**REC:** KDE-1 and KDE-2 are essential. KDE-3 is essential for Chennai's coastal frame. KDE-4 is essential because it makes the leakage claim explicit. KDE-5 is recommended if compute/time allows; if not, report 2 km primary and state that block-size sensitivity was not assessed.

### 5.9 Failure modes and stop rules

| Failure | Response |
|---|---|
| CV surface monotonic at the upper bound | Extend candidate range; if still monotonic, report and choose by policy scale with a sensitivity analysis. |
| Fold ranking unstable | Report instability; do not claim a unique bandwidth; use the flat region and test downstream sensitivity. |
| Buffer removes too many points | Reduce folds, enlarge blocks, or use ward holdout; report retained counts; do not shrink buffer below the kernel support radius. |
| Dominant duplicate/burst effects | Run the dual-universe sensitivity (Section 9) before finalizing `h`; report both. |
| Coastal mass loss large | Increase guard area or use a stronger boundary correction; report residual loss; exclude water. |
| Sparse data in some blocks | Merge blocks or use fewer folds; do not create empty folds; report. |

### 5.10 Chennai-specific cautions

- **UNRESOLVED:** Chennai's geocoding precision is unknown. If coordinates are ward-centroid or address-interpolated, small bandwidths (100-200 m) may be spurious; raise the lower bound and possibly the primary cell size.
- **UNRESOLVED:** Chennai's reporting volume and spatial density are unknown. The candidate range and fold count must be checked after the data-quality audit; if the extract is small, use fewer folds/larger blocks.
- **REC:** Do not use NYC's finding that blocked CV preferred larger bandwidths as a Chennai prior. It is a warning that random CV can be misleading, not a Chennai result.
- **REC:** If the selected bandwidth changes the top-K hotspot set materially, report both surfaces and avoid a single "KDE hotspot" claim.

---

## 6. DBSCAN validation protocol

### 6.1 Role of DBSCAN and what it cannot establish

**FACT:** NYC's DBSCAN sweep produced 19-462 clusters and 2.93%-93.54% noise; at eps=300 m/min=10 the largest cluster had 832 points and a 21.909 km2 convex-hull footprint, and at eps=500 m/min=5 one cluster held 5,041 of 10,000 points (50.4%). The audit classified this as extreme parameter dependence and chaining (H2).

**REC:** DBSCAN is treated as a **density-connected-component descriptor**, not as a hotspot truth machine. It can describe dense connected regions at stated parameters and reveal chaining/fragmentation. It cannot establish that a cluster is a true waste hotspot, that noise is a non-hotspot, or that the number of clusters is a property of the city.

**REC:** DBSCAN's cell count `z_c` is a subset of the Grid count `y_c`. Never present a Grid/DBSCAN cell correlation as independent agreement. Compare DBSCAN clusters with grid hotspots at the polygon level and label the comparison descriptive.

### 6.2 k-distance diagnostics

**REC:** Before selecting parameters:

1. Compute the k-nearest-neighbour distance for each point in EPSG:32644 metres, for `k` values corresponding to candidate `min_samples` (for example, k = 4, 8, 10, 15).
2. Sort the k-distances ascending and plot them for each k.
3. Identify a knee using a documented method (maximum curvature or a knee-detection algorithm); report the knee distance and the sensitivity of the knee to the method.
4. Set the candidate `eps` range around the knee, for example `[0.75 * knee, 1.25 * knee]`, rounded to a small set of values. If no clear knee exists, report that and use a wider descriptive range.
5. Do not select `eps` solely from the knee; the knee narrows the range, and stability/chaining diagnostics select within it.

**REC:** Report the k-distance plot and the knee value in the methods or appendix. Do not hide the diagnostic behind a single chosen `eps`.

### 6.3 Parameter grid and pre-declared versus data-determined values

**REC:** Separate what is fixed before data access from what can only be fixed after the geocoding and reporting-density audit. Both must be frozen before inspecting final hotspot outcomes.

| Item | When fixed | Rule |
|---|---|---|
| k values for k-distance | Pre-declared | `k = 4, 8, 10, 15`; add or drop a k only with a written rationale before looking at clusters. |
| Number of eps candidates | Pre-declared | Exactly 4 values spanning the knee range; no expansion after seeing cluster counts. |
| Number of min_samples candidates | Pre-declared | Exactly 3 values; no expansion after seeing results. |
| Grid size | Pre-declared | 12 configurations (4 x 3); 16 only if the grid is balanced and pre-registered. |
| Knee value and eps values | Data-determined, frozen at G2 | Knee from the k-distance diagnostic; eps values at `[0.75, 0.92, 1.08, 1.25] * knee`, rounded to the nearest 25 m; if no knee, use a pre-registered descriptive range and say so. |
| min_samples values | Data-determined, frozen at G2 | Based on the minimum policy-relevant cluster size (in reports) and the observed reporting density; state the calculation. |
| Jitter standard deviation | Data-determined, frozen at G2 | `sigma_geo` from the geocoding-precision audit (Section 8.7): per-axis SD; if axis SDs differ, the conservative maximum is used for the primary jitter and precision screen. Do not invent a Chennai value. |
| Jitter multipliers | Pre-declared | `0.5 * sigma_geo`, `1.0 * sigma_geo`, `2.0 * sigma_geo`; the primary is `1.0`. |
| Noise plausibility range | Data-determined, frozen at G2 | Justified from reporting density, positional error, and minimum cluster size; not chosen to match a desired cluster count. |
| Domination caps | Data-determined, frozen at G2 | Derived from the ward-area distribution and the policy scale; see Section 6.4. |
| ARI / Jaccard stability threshold | Pre-declared | Illustrative `ARI >= 0.80`; if changed, log the amendment before outcomes. |
| `N_shared_min` | Data-determined, frozen at G2 | Minimum shared record count for subsampling comparisons; at least 30 and justified from the smallest policy-relevant cluster; chosen before stability results and never from observed ARI. |
| Selection ranking and tie-break | Pre-declared | Fixed order in Section 6.6; no post hoc reweighting. |

**REC:** The parameter-freeze record stores the knee value, eps list, min_samples list, `sigma_geo`, `N_shared_min`, noise range, caps, stability statistics for every configuration, and the selected configuration, with a timestamp and a hash of the analysis plan. Any change after freezing is a protocol amendment, reported with its date and reason.

**FACT:** sklearn's `min_samples` includes the point itself; the NYC docstring omitted this (`research/spatial/dbscan_clusterer.py:58-59`; audit L1). Define the parameter explicitly in the Chennai methods.

### 6.4 Chaining, size, and footprint diagnostics

For every configuration, report:

| Diagnostic | Definition | Why it matters |
|---|---|---|
| Cluster count | Number of clusters (`label >= 0`). | Descriptive only; never a quality ranking. |
| Noise proportion | `noise / N`. | Algorithm-relative; not a non-hotspot rate. |
| Largest cluster size and fraction | Max cluster size / `N`. | Detects one giant component swallowing the city. |
| Largest cluster footprint | Convex-hull or alpha-shape area in km2. | Compares cluster extent with ward/neighbourhood scale. |
| Cluster size distribution | Median, p90, maximum. | Detects fragmentation or domination. |
| Number of large clusters | Clusters above a pre-registered area or spanning more than one ward. | Chaining and policy relevance. |
| Elongation / diameter | PCA axis ratio or maximum pair distance. | Detects chain-like shapes along roads or coastlines. |
| Ward span | Number of GCC wards intersected by the largest clusters. | Policy interpretability. |
| Stability | ARI/Jaccard under perturbation (Section 6.5). | Distinguishes robust structure from parameter noise. |

**REC:** Define the domination caps as functions of the data, then freeze the numeric values at G2:

```text
max_cluster_fraction  = f_max        # no cluster may contain more than f_max of all points
max_cluster_footprint = A_max        # km2; for example, a multiple of the median GCC ward area
max_ward_span         = w_max        # no cluster may span more than w_max wards
max_elongation        = e_max        # PCA axis ratio; chain-like clusters flagged above e_max
```

`f_max`, `A_max`, `w_max`, and `e_max` are data-determined and must be justified from the ward-area distribution and the policy scale. They are not chosen to make a preferred configuration pass. The illustrative NYC-derived values (10% of points, 5 km2, multiple wards) are **not** Chennai thresholds; they show why the caps are needed, not what they should be.

### 6.5 Stability protocol

**REC:** Test cluster stability under four perturbations, with fixed seeds and a saved manifest:

1. **Subsampling:** Let `R` be the set of reference record IDs. Draw 20 replicates, each a 90% random subsample of size `m = floor(0.90 * |R|)` without replacement from `R`; recompute DBSCAN at the same parameters. The reference run is DBSCAN on the full reference analysis universe at those parameters. Every record must carry an immutable, unique `record_id` assigned at ingestion and preserved through filtering, ordering, and sampling; never use row position, coordinates, or cluster label as the identifier.
2. **Coordinate jitter:** 20 replicates with independent Gaussian jitter in x and y, each with standard deviation `sigma_geo` as defined in Section 8.7. `sigma_geo` is the protocol's per-axis standard deviation; if the audit estimates different axis SDs `sigma_x` and `sigma_y`, the primary uses the conservative maximum and an optional axis-specific sensitivity uses `sigma_x` and `sigma_y` separately. Run sensitivities at `0.5 * sigma_geo` and `2.0 * sigma_geo`. If `sigma_geo` is not yet measured, do not invent it: defer this test until G2, or pre-register a labelled assumption that jitter equals a stated fraction of the primary cell size and report the result as assumption-dependent.
3. **Row-order permutation:** at least 5 permutations; verify that cluster counts and cluster membership are invariant up to label permutation.
4. **Small parameter perturbation:** eps +/- 10% and +/- 25%, and min_samples +/- 1 where the grid permits; report how cluster count, noise, and largest cluster change.

**Subsampling comparison set (mandatory):** For each subsample replicate `r`, let `S_r` be the subsampled record IDs. Define the shared set `I_r = R intersect S_r` (for a subsample drawn from the reference set, `I_r = S_r`). Sort `I_r` by stable `record_id`. Restrict the reference partition and the subsampled partition to `I_r`, align them by `record_id`, and compute ARI, cluster-wise Jaccard, noise proportion, largest-cluster size and footprint, and any other subsampling stability metric only on `I_r`. Do not compare the full-reference label vector with the shorter subsample vector, and do not compare a full-reference largest cluster with a subsample largest cluster. For jitter, row-order, and parameter perturbations, the ID set is unchanged, so comparisons use all reference IDs; any perturbation that removes points must use the same shared-ID intersection rule.

**Shared-sample adequacy:** Report for every subsample replicate `|R|`, `|S_r|`, `|I_r|`, and `|I_r| / |R|`. Pre-register `N_shared_min` at G2 before stability results; it must be at least 30 shared points and may be set higher to represent the smallest policy-relevant cluster, but must never be chosen from observed ARI. A replicate is adequate only if `|I_r| >= m` (which holds by construction when `S_r` is drawn from `R`) and `|I_r| >= N_shared_min`; the binding requirement is therefore `|I_r| >= N_shared_min`. Report the number of inadequate replicates and the min/median/max shared-point count. An inadequate replicate is not used to compute ARI or to pass a stability threshold; if any replicate is inadequate, report the configuration as not assessable under the pre-registered criterion.

**Noise rule and degenerate partitions:** Primary ARI includes noise as its own label on `I_r`. Report a sensitivity ARI restricted to shared IDs that are non-noise in both the reference and subsampled runs, with the retained count; if that retained count is below `N_shared_min`, report the sensitivity ARI as not computed. A shared-set partition (the reference restricted to `I_r` or the subsample on `I_r`) is degenerate if it has no non-noise cluster (all noise) or only one non-empty label (all shared points in one cluster, or all noise); if either partition is degenerate, the comparison is degenerate. Report the number and percentage of degenerate replicates and the reason. Do not assign ARI = 1 or 0 to a degenerate comparison and do not silently drop it. Keep all 20 replicates in the audit denominator (report total, adequate, non-degenerate, inadequate, and degenerate counts); compute ARI/Jaccard mean, SD, and range only over adequate, non-degenerate replicates and report that denominator explicitly. Because the stability criterion requires no degenerate replicate, any degenerate or inadequate replicate marks the configuration unstable or not assessable; a favorable mean over the remaining replicates cannot rescue it.

**Metrics:** Because DBSCAN labels are not comparable across runs, compute stability as:

- Adjusted Rand Index (ARI) between the reference partition and each perturbed partition on the aligned shared IDs (Section above); report the noise rule and both primary and sensitivity values where they differ.
- Cluster-wise Jaccard for matched non-noise clusters (Hungarian matching on point overlap; noise is not a cluster), computed on the same shared IDs for subsampling.
- Change in largest-cluster size and footprint, computed on the same shared IDs for subsampling and on the full ID set for jitter, row-order, and parameter perturbations.
- Change in noise proportion, computed on the same shared IDs for subsampling and on the full ID set for the other perturbations.

**REC:** Report total replicates (20), mean, SD, range, the denominator (number of adequate, non-degenerate replicates), the number of inadequate replicates, the number and type of degenerate replicates, the shared-point count distribution, and the noise rule for every configuration. If `|R| < N_shared_min`, report subsampling stability as not assessable. Define stability criteria before outcomes:

- ARI mean at or above the pre-registered threshold (illustrative 0.80);
- cluster-wise Jaccard for clusters above the minimum policy size at or above the pre-registered threshold (illustrative 0.70);
- largest-cluster size changes by less than the pre-registered relative amount (illustrative 20%) under `1.0 * sigma_geo` jitter;
- no degenerate or inadequate replicate.

A configuration that fails any criterion is reported as unstable; it is not rescued by a better-looking cluster count.

### 6.6 Selection rule

**REC:** Apply hard constraints in a fixed order, then rank the survivors by a pre-registered composite. Do not select by maximum cluster count, visual appeal, or the number of hotspots that matches an expectation.

1. **Knee consistency:** `eps` is within the pre-registered range around the k-distance knee.
2. **Noise plausibility:** noise proportion lies inside the data-frozen range.
3. **No domination/chaining:** no cluster exceeds `f_max`, `A_max`, `w_max`, or `e_max`.
4. **Stability:** ARI and cluster-Jaccard means meet the pre-registered thresholds on adequate, non-degenerate replicates (with subsampling compared on shared record IDs); largest cluster is stable under jitter; no inadequate or degenerate replicate.
5. **Interpretability:** clusters can be described by size, footprint, and location; no single cluster covers most of the city; no cluster is an artefact of the coastline or a single road.

**REC:** Among configurations that pass all constraints, rank deterministically:

1. higher mean ARI under `1.0 * sigma_geo` jitter;
2. lower relative SD of largest-cluster size;
3. footprint closer to the policy scale (absolute difference from the median ward area);
4. noise proportion closer to the midpoint of the data-frozen plausibility range;
5. lexicographic tie-break by `(eps, min_samples)`.

**REC:** If several configurations form a plateau (differences within the stability SD), report the plateau and choose the lexicographic representative for description, stating that the choice is a parameter convention, not a truth. If no configuration passes, report the full surface and state that DBSCAN did not yield a stable, non-chained description; do not force a "best" configuration.

**FACT:** NYC's `exp2` selected `n_clusters` maximum as "best" (`research/experiments/exp2_parameter_sensitivity.py:136`), which rewards fragmentation. Chennai must not use this rule.

**REC:** Do not use raw cluster labels as stable identifiers across runs. Use a content-based identifier (e.g., hash of rounded centroid, size, and footprint) or report cluster location/size/footprint with each result.

### 6.7 Cluster-to-grid mapping and comparison

**REC:** For each selected configuration:

- Compute `z_c` per cell on the common support; verify `0 <= z_c <= y_c`.
- Produce cluster polygons; clip to land; compute footprint and ward span.
- Compare clusters with top-K grid cells descriptively:
  - What fraction of each cluster's area/points falls in top-K grid cells?
  - What fraction of top-K grid cell area/points is covered by clusters?
  - How many clusters overlap a top-K cell?
- Label this as internal consistency between two representations of the same points. It is not accuracy and does not validate either method.
- Report the subset relation and the chaining diagnostics alongside any overlap number.

### 6.8 Reporting requirements

| Item | Required content |
|---|---|
| k-distance | Plot, k values, knee method, knee value, candidate eps range. |
| Pre-declared vs frozen | Table of pre-declared rules and data-frozen values, with the G2 timestamp. |
| Parameter grid | Full eps/min_samples list and rationale. |
| Surface table | For every configuration: clusters, noise %, largest size/fraction/footprint, median/p90, large-cluster count, ward span, stability. |
| Stability | Subsampling, jitter, row-order, parameter perturbation; ARI/Jaccard mean/SD/range with denominator; shared-point counts and adequacy; degenerate replicates by type; noise rule. |
| Selection | Constraints in order, deterministic ranking, selected config, plateau/uncertainty, statement that it is not a truth. |
| Mapping | `z_c <= y_c` check, cluster polygons, overlap with top-K cells, interpretation as descriptive. |
| Noise | Labelled "unclustered at these parameters," not "non-hotspot." |
| IDs | Content-based or run-local cluster identifiers. |
| Freeze | Timestamped parameter-freeze record; any amendment dated and justified. |

### 6.9 Minimum experiment design

| ID | Analysis | Purpose | Output |
|---|---|---|---|
| DB-1 | k-distance for k = 4, 8, 10, 15 | Bound eps | Plot, knee, candidate range |
| DB-2 | 12-config grid (4 eps x 3 min_samples) | Parameter surface | Full diagnostics table |
| DB-3 | Stability on 2-3 candidate configs | Select stable config | ARI/Jaccard on shared IDs, largest-cluster stability, adequacy/degeneracy counts |
| DB-4 | Cluster-to-grid mapping on selected config | Descriptive comparison | `z_c <= y_c`, overlap, footprint, ward span |
| DB-5 | Optional HDBSCAN/OPTICS sensitivity | Alternative density method | Cluster count/stability comparison, labelled exploratory |

**REC:** DB-1 to DB-4 are essential. DB-5 is optional and must not replace DBSCAN without a separate justification.

### 6.10 Stop rules

- If no configuration meets the pre-registered constraints, report the full surface and state that DBSCAN did not yield a stable, non-chained description. Do not force a "best" configuration.
- If a giant cluster dominates at all plausible parameters, report that and use DBSCAN only as a descriptive density-connectivity diagnostic, or consider a different method (grid/KDE) for the hotspot claim.
- If noise proportion exceeds 50% at plausible parameters, report that the point pattern is sparse relative to the density criterion; do not call the noise "non-hotspots."
- If cluster membership is unstable under jitter of the estimated geocoding error, do not use cluster boundaries as policy units.

### 6.11 Alternatives

**REC:** HDBSCAN, OPTICS, or network-constrained DBSCAN may be reported as sensitivity analyses, clearly labelled exploratory and not used for primary claims without a separate protocol. Do not add algorithms merely to increase the number of methods; each added method increases the comparison surface and the risk of selective reporting.

---

## 7. Ground-truth strategy

### 7.1 What counts as ground truth

**REC:** Ground truth for this study is an independent measurement of waste presence, collection demand, or cleanliness that is **not derived from the same complaint stream** used to build the Grid/KDE/DBSCAN surfaces. Reusing complaint records, complaint-derived features, or the same geocoded reports is not external validation.

**FACT:** No ground truth exists in the repository. The NYC Phase 2 work had no external outcome, and the audit's H3 finding is that agreement among three representations of the same points is not accuracy.

**REC:** External validation is essential for any claim of hotspot accuracy, validated detection, or predictive skill. If it cannot be obtained, the conference paper must be repositioned as a descriptive methods/benchmark paper.

### 7.2 Two validation targets

| Target | Question | Design | Metrics | What it does not establish |
|---|---|---|---|---|
| **Validation of spatial concentration** | Do high-scoring cells/clusters correspond to more waste, collection demand, or cleanliness problems at the same time? | Cross-sectional comparison with independent collection/audit data over the same window. | Site-level precision@K for the manual audit (Section 7.4.9); other precision/recall/AUC/lift, correlation with tonnage, mean difference, and kappa only where the independent data granularity supports them. | That the score predicts the future. |
| **Validation of future prediction** | Does the score at time `t` predict incidents/outcomes in `(t, t + horizon]`? | Chronological and/or spatial holdout; rolling origins; baselines. | Precision@K, recall@K, NDCG@K, incident capture, lift, Brier/log loss, calibration. | That the hotspot is a true contemporaneous concentration; that the relationship is causal. |

**REC:** Report the two targets separately. A cross-sectional audit does not validate a forecast; a temporal holdout does not validate the spatial definition of a hotspot.

### 7.3 Candidate independent evidence

All availability and licensing items below are **UNRESOLVED** until verified. Do not assume any source exists or is accessible.

| Evidence | What it validates | Granularity | Availability / access | Key risks |
|---|---|---|---|---|
| GCC collection routes, schedules, and vehicle GPS | Collection demand/activity; service coverage. | Route/vehicle/point; time-stamped. | Request from GCC; may be restricted. | Route changes; GPS gaps; not a direct waste measure. |
| Transfer station / weighbridge tonnage | Waste quantity delivered from areas. | Station/route/ward; time-stamped. | Request from GCC or operator; may be aggregated. | Aggregation hides local hotspots; station catchment not ward-aligned. |
| Bin fill-level sensors or bin servicing logs | Local accumulation and servicing. | Bin/point; time-stamped. | May exist for pilot areas; verify. | Sparse coverage; sensor maintenance; selection bias. |
| Sanitation inspections / cleanliness scores | Observed cleanliness at locations. | Ward/zone/point; periodic. | Request from GCC; Swachh Survekshan data may be public. | Frequency/aggregation; inspector subjectivity. |
| Independent complaint channel | Reporting demand from a different process. | Point/address; time-stamped. | Verify whether any channel is independent and accessible. | May share the same backend/duplicates; not truly independent. |
| Repeated observations / panel | Persistence and change; measurement error. | Point/area; repeated visits over time. | Requires field or partner capacity and a repeat-visit schedule. | Attrition; seasonal confounding; repeated measurement error. |
| Manual field audit | Observed waste presence/accumulation at sampled sites. | Site: fixed-radius point observation within a primary cell; cross-sectional. | Feasible with field team; requires protocol and safety review. | Small sample; observer bias; timing; access/safety; one site does not represent the whole cell. |
| Street-level imagery | Visible waste/accumulation. | Point/street segment; time-stamped. | Licence and coverage must be verified. | Imagery age; coverage bias; interpretation error. |
| Satellite/land-use layers | Context/exposure; not direct waste. | Polygon/raster. | Public/authoritative sources. | Not a waste outcome; coarse; classification error. |
| Population, buildings, road length, commercial density | Exposure denominators and context. | Ward/cell/block. | Census, OSM, remote sensing; verify licence. | Vintage; informal settlement undercount; coarse. |

**REC:** Prefer at least one **point-level or route-level independent outcome** over an aggregate ward score, because ward-level validation can mask within-ward variation. If only ward-level data are available, state that the validation is at ward scale and do not claim cell-level accuracy.

### 7.4 Manual audit design

**Status: PROPOSED. No field audit has been conducted. Nothing in this subsection is a Chennai result.**

**Primary validation unit and estimand (site-level):** The primary validation unit is a **site**: a pre-specified point on publicly accessible land or road within a primary-resolution land cell, together with a fixed-radius circular observation area of radius `r_obs` around that point (illustrative `r_obs = 50 m`; the numeric radius is fixed in the field manual before fieldwork). The cell is the sampling and score-bearing unit; one site is observed per selected cell. The primary estimand is the probability that a site drawn by the audit's two-stage design has confirmed accumulation in the study window: first, an eligible cell is drawn uniformly within a score stratum; then one eligible site is drawn from that cell's public-space/road frame by the fixed within-cell rule. This is a site-level estimand for the protocol-defined site distribution, not a uniform average over every eligible point in a stratum unless within-cell frames are equal, and it is not a cell-level prevalence. The design-weighted site-level precision@K among audited sites in top-K cells is the corresponding top-K metric, conditional on the audited top-K sites and computed with the same site-level weights; it is not a separate uniform sample of all top-K cells. This is a **site-level** observation, not a cell-level, street-segment-level, or polygon-level observation. A single site observation can establish confirmed accumulation at that site and visit time; it cannot establish that the entire cell is positive or negative, that other streets in the cell have the same status, that a KDE or DBSCAN polygon is a true hotspot, or city-wide accuracy. Do not interpret a site-level result as cell-level accuracy.

#### 7.4.1 Sampling frame and eligibility

**REC:** Define the sampling frame before fieldwork:

- **Primary validation unit:** a site as defined above (fixed-radius point observation).
- **Sampling unit and frame:** primary-resolution cells in `S_land` for the study window. Each cell record has cell ID, stratum, score, ward, land area, accessibility flag, and the eligible public-space/road geometry for site selection. Cells with no eligible public site are marked ineligible and reported. One site is observed per selected cell.
- **Site frame within a cell:** publicly accessible land or road inside the cell, excluding private property, restricted/industrial/port security areas, water, and unsafe locations. Record the rule used to draw the site from this frame and the length or area of the eligible frame.
- **Eligibility:** land, inside the GCC boundary, publicly accessible without trespass, and safe to visit. Exclude water, restricted/industrial/port security areas, private property, unsafe locations, and cells with no eligible public site, with a reason code for each exclusion.
- **Frame audit:** report the number of cells in `S_land`, the number of eligible cells, the number excluded and why, the land area represented, and the eligible public-space length/area. Do not quietly remove difficult areas; their exclusion is a limitation.

#### 7.4.2 Stratification and comparison group

**REC:** Use score strata plus a comparison group:

| Stratum | Definition | Purpose |
|---|---|---|
| **High** | Top 5% of eligible `S_land` cells by the selected cell score. | Candidate hotspots. |
| **Medium** | Next 15% (5th-20th percentile) of eligible `S_land` cells. | Intermediate signal. |
| **Low** | Remaining 80% of eligible `S_land` cells. | Low-score land. |
| **Comparison/control** | Independent random sample of eligible `S_land` cells, ignoring score. | Estimates the site-level base rate and prevents a high-only audit from looking accurate by construction. |

**REC:** Allocate the sample across High, Medium, Low, and Comparison, with one site per selected cell. The Comparison group may overlap the score strata; that is intended, because it provides an unweighted base-rate estimate. If a cell is selected in both Comparison and a score stratum, observe the site once and record both inclusion paths; analyze the Comparison group separately for the base rate and do not double-count that site in a single weighted estimate. Do not pool Comparison with the score strata in a weighted precision estimate unless inclusion probabilities for the pooled design are defined and reported. Optionally match Comparison cells to High cells by ward or exposure to reduce confounding, and report the matching rule.

#### 7.4.3 Sample size

**REC:** Determine the final sample size from a precision calculation and field capacity, and freeze it before fieldwork. Do not choose the sample after seeing which sites look bad.

Illustrative planning formula for a site-level stratum proportion:

```text
n_stratum = z^2 * p * (1 - p) / e^2 * DEFF
```

with `z = 1.96`, `p = 0.5` (most conservative), `e` the desired half-width (for example, 0.10), and `DEFF` a design-effect allowance for spatial clustering (for example, 1.5). Here `p` is the expected proportion of audited sites with confirmed accumulation, one site per selected cell. This yields about 144 sites (cells) per stratum at `e = 0.10`, which may exceed capacity; the protocol therefore uses an unequal allocation and reports the achieved precision rather than pretending the target was met.

**REC:** If capacity limits a stratum to about 40 sites, the achieved half-width is about 0.19 under the same assumptions; report that wider interval and do not describe the estimate as precise. The sample-size calculation is a planning tool, not a guarantee, and it is a site-level precision, not a cell-level accuracy guarantee.

**REC:** Plan for a total of roughly 120-160 sites (one site in each of 120-160 selected cells), with a pre-registered allocation such as 40 High, 40 Medium, 40 Low, and 40 Comparison. A minimum of about 80 sites is needed for a minimally useful stratified site-level description; below that, report the audit as a descriptive site check, not an accuracy estimate. The final number depends on actual field capacity, access, and safety; it must be fixed and reported before analysis.

#### 7.4.4 Site selection

**REC:** Select cells and sites reproducibly, with one site per selected cell:

1. Draw cells within each stratum using a seeded random permutation; save the seed and the ordered list.
2. For each selected cell, draw one site from the cell's eligible public-space/road frame using a seeded random rule: draw uniformly along eligible public road length or uniformly over eligible public-space area, using a documented rule when both frame types are present. Record the coordinates, the within-cell selection rule or probability, and the eligible frame. Do not default to the cell centroid unless it is the unique eligible point under a pre-registered frame rule.
3. **Observation geometry:** use a fixed-radius circular area of radius `r_obs` around the selected point (illustrative `r_obs = 50 m`; freeze the numeric value before fieldwork) and inspect all publicly accessible ground within it. Do not enter private property. Record any clipped or inaccessible portion and the area actually observed. Do not move the point or enlarge the radius to seek waste.
4. Record the selection method, coordinates, observed area, and a geo-tagged photograph of the general setting (no identifiable people).
5. Prepare a reserve list per stratum of cells. If a selected cell or its pre-drawn site is inaccessible, replace it with the next reserve cell in the same stratum and draw its site by the same rule; never substitute a conveniently visible site. Record the replacement and reason.
6. Do not replace a site because its observed waste status is surprising.

#### 7.4.5 Observation protocol and confirmed-accumulation definition

**REC:** Use one standardized field form and a short calibration pilot:

- **Observation window:** a pre-registered calendar window as close as possible to the complaint window. Record date, start/end time, day of week, weather, and recent rainfall. Avoid comparing a dry-season complaint extract with a monsoon field visit without reporting the mismatch.
- **Observation area (site geometry):** the fixed-radius circular area of radius `r_obs` around the selected point, restricted to publicly accessible ground; record the realized area and clipped/inaccessible fraction. Inspect all visible waste within that geometry; do not substitute a street-segment or polygon observation after the fact.
- **Recorded items:** visible waste presence (yes/no); accumulation size category; estimated volume/height category; waste type (household, commercial, construction/demolition, mixed, other); receptacle status (none, adequate, overflowing); evidence of recent collection; obstruction of drain/road/sidewalk; odour/pests if observable; photo/geo-tag; free-text note.
- **Confirmed waste accumulation (operational definition):** visible solid waste that is either (a) not inside a functioning receptacle, or (b) in a receptacle that is overflowing, and that covers at least a pre-registered minimum area or volume at the observation site during the visit. Litter below the minimum, waste inside a closed/active collection vehicle, and permitted temporary storage are not confirmed accumulations. The numeric minimum is fixed in the field manual before the audit; it is not chosen after seeing the distribution.
- **Calibration:** pilot about 10 sites, train raters on the rubric, and refine wording before the main audit. Record every change to the form and the date.

**Interpretation limit:** A single site observation is a site-level measurement at the visit time. It cannot be aggregated to a cell-level prevalence without a probability sample of sites within the cell or full-cell observation; do not treat one positive or negative site as the cell's status, and do not treat a site-level result as validation of a DBSCAN/KDE polygon.

#### 7.4.6 Multiple raters, blinding, and disagreement

**REC:**

- Use at least two independent raters for every site, or two raters for a pre-registered subsample of at least 20% of sites and one rater for the rest. Report which design was used.
- Raters are blinded to the model score, method, and stratum. They do not discuss a site before submitting their independent forms.
- Compute inter-rater agreement (Cohen's kappa for binary, weighted kappa for ordinal size categories) on the double-coded subsample; report the CI and raw agreement.
- Resolve disagreements by a third adjudicator or by documented consensus. Record the original ratings, the resolved rating, and the reason. Do not discard disagreements.
- If only one rater is available, state that inter-rater reliability was not assessed and downgrade the audit to a descriptive site check.

#### 7.4.7 Missing, inaccessible, and ambiguous sites

**REC:**

- Use reason codes: inaccessible, unsafe, private property, demolished/vacant, outside frame, refused, weather, other.
- Do not impute a missing site as positive or negative in the primary estimate, and do not treat an inaccessible site as cell-negative. Report missingness by stratum.
- Report a bounded sensitivity: recompute precision@K treating all missing sites as positive and as negative, and report the range. Do not present the midpoint of the bounds as an estimate.
- If more than 20% of a stratum is missing, label that stratum's estimate unreliable and do not use it for a city-wide accuracy claim.
- Record ambiguous sites (for example, waste in a private yard visible from the street) separately; decide the rule in advance and report it.

#### 7.4.8 Temporal mismatch

**REC:** Record the lag between each site visit and the complaint window. Define:

- **Concurrent audit:** visit within a pre-registered short lag (for example, 7 days) of the complaint window; interpret as a cross-sectional association at that time.
- **Historical audit:** visit outside that lag; interpret as an association with a stated lag, not as a concurrent validation.
- Report the lag distribution and a sensitivity analysis excluding sites beyond the lag threshold.
- Do not use a historical audit to claim that the score predicts future incidents; that requires the temporal holdout in Section 7.5.

#### 7.4.9 Analysis and reporting

**REC:**

- Compute design weights `w_s = N_s / n_s` for each stratum, where `N_s` is the number of eligible cells in the stratum and `n_s` is the number of audited sites (one per audited cell) in the stratum. These are inverse cell-selection probabilities for the equal-cell first stage; because the within-cell site rule is fixed, the weighted estimate targets the two-stage site-level estimand defined in Section 7.4. If within-cell eligible frames differ in size, do not reinterpret the estimate as a uniform average over all eligible points. Report weighted and unweighted site-level estimates.
- Report the primary validation metric as **site-level precision@K**: using the score-stratum audit sample and its site weights `w_s`, the design-weighted share of audited sites in the pre-specified top-K cells whose site has confirmed accumulation, with numerator equal to the weighted count of positive audited sites in top-K cells and denominator equal to the weighted count of audited sites in top-K cells. Do not double-count a site that also falls in the Comparison group; the Comparison group is analyzed separately for the base rate and is not pooled into precision@K unless inclusion probabilities for the pooled design are defined and reported. Report the number of audited top-K sites, the number and share of top-K cells that are ineligible or not audited, a design-based or block-bootstrap CI, the Comparison-group site base rate, and lift. State that this is a site-level precision among audited sites in top-K cells, conditional on the sampled top-K sites, not a cell-level accuracy estimate or city-wide accuracy.
- Do not report cell-level precision@K, recall@K, AUC, or city-wide accuracy from one site per cell. Cell-level recall or AUC requires a cell-level outcome or a probability sample of multiple sites per cell; otherwise state that they are not estimable. If a site-level denominator exists, report site-level capture only as a site-level descriptive metric and label it.
- Report kappa, missingness, lag, and the effective sample size (`n / DEFF`).
- State explicitly: a small manual sample does **not** establish city-wide accuracy; it estimates site-level confirmed accumulation in the sampled strata and time window, and its uncertainty is reported.
- Do not publish a city-wide "confirmed hotspot" map from a small audit. Publish the audit locations, strata, observed geometry, and estimates with their limitations.

**REC:** A manual audit validates **observed waste presence/accumulation at the audit site and time**, not the entire cell, a cluster polygon, complaint reporting, future generation, or the full city. Label it accordingly.

### 7.5 Temporal and spatial holdout

**REC:** For predictive validation:

- **Chronological split:** use rolling origins with a history window and a future label window; never randomly split time. Phase 3 provides a methodological precedent (`research/temporal/temporal_splitter.py`: 14-day history, 2-day horizon, 8 windows; `research/reports/phase3_experimental_report.md:33-83`). Chennai must choose windows from its own data cadence and coverage, not copy these values blindly.
- **Spatial holdout:** hold out entire wards or contiguous blocks; train/score on the rest; evaluate on the held-out areas. This tests spatial generalization, not just temporal persistence.
- **Spatio-temporal holdout:** combine both (e.g., hold out future windows in held-out wards) for the strongest test; report sample sizes.
- **Baselines:** compare against simple baselines (historical frequency, recency, uniform, random) under the same protocol. A complex method must beat a pre-registered baseline to support a predictive claim.
- **Selection:** select parameters on validation windows/areas only; freeze before test; report test metrics with uncertainty.

### 7.6 Validation metrics and decision rules

**REC:** Pre-register the primary validation metric, the sampling/design weights, and a minimum meaningful effect. Examples (illustrative, not Chennai results):

- For a binary manual audit: site-level weighted precision@K among score-stratum audited sites whose containing cells are in the pre-specified top-K set, using the site weights and not pooling the Comparison group into the numerator or denominator, with a design-based or block-bootstrap 95% CI, compared with the Comparison-group site base rate; also weighted lift. Do not report cell-level recall@K or AUC from one site per cell; report site-level capture only if a site-level denominator exists.
- For continuous tonnage: Spearman correlation and mean difference with CI, at the resolution of the tonnage data.
- For manual audit: weighted kappa >= 0.60 between raters; report the CI, raw agreement, missingness, and lag.
- For prediction: precision@K, recall@K, NDCG@K, incident capture, lift, and calibration; compare with baselines.

**REC:** Do not run multiple validation metrics and report only the significant one. Pre-specify primary and secondary metrics; label exploratory analyses. A manual audit with a small sample estimates the sampled strata and time window; it does not establish city-wide accuracy, and no city-wide "confirmed hotspot" claim follows from it.

### 7.7 If ground truth is unavailable

**REC:** If no independent data and no manual audit can be obtained:

- Restrict the paper to descriptive spatial analysis and sensitivity.
- Remove "validated," "accurate," "confirmed," "true hotspot," and "predicts" language.
- Report agreement metrics as internal consistency only.
- State prominently that the study measures complaint reporting, not waste, and that accuracy was not assessed.
- Do not compensate by adding more correlations among Grid, KDE, and DBSCAN.

### 7.8 Ethics and governance

- Obtain data-sharing permission and ethics/privacy review before processing human-subject or personally identifying data.
- Aggregate to cells/wards before publication; avoid publishing addresses or identifiable complaint locations.
- Secure storage, access control, and retention rules.
- Field audits require safety protocols, permissions, and training; do not enter private property without consent.
- Record provenance, licence, version, and transformations for every layer.
- Report limitations and conflicts of interest.

### 7.9 Minimum viable validation

**REC:** The minimum viable external validation is one of:

1. Independent municipal collection/tonnage or route-level data covering the same window and support; or
2. A stratified site-level manual audit of candidate hotspot cells plus a Comparison group, one fixed-radius site observation per selected cell, with at least two raters for a pre-registered subsample, a pre-specified rubric, documented missingness, and a stated temporal lag; or
3. A pre-registered spatio-temporal holdout with a baseline, if the paper's claim is predictive rather than contemporaneous accuracy.

One of these is required for any accuracy/validation claim. Otherwise the paper remains descriptive. The manual-audit option supports a sample-based **site-level** accuracy statement with a CI; it does not support cell-level or city-wide accuracy claims from one site per cell, and a different sampling and observation design would be required for such claims.

---

## 8. Chennai CRS and geographic specification

### 8.1 CRS decision and verification

**FACT:** Chennai is at approximately 13.08 N, 80.27 E. UTM zone 44N spans 78 E-84 E with a central meridian of 81 E. EPSG:32644 is WGS 84 / UTM zone 44N.

**REC:** Use:

| Purpose | CRS | Notes |
|---|---|---|
| Input/storage/interchange | EPSG:4326 (WGS 84 geographic) | Store longitude/latitude; preserve axis order `[lon, lat]` in GeoJSON. |
| Spatial analysis | EPSG:32644 (WGS 84 / UTM 44N) | Metres; central meridian 81 E; scale factor 0.9996; false easting 500,000 m; false northing 0 m. |
| Legacy source layers | As declared by the source | Transform explicitly; never assume WGS 84. |

**REC:** Verify EPSG:32644 over the **complete** study extent, not only the city centre:

1. Transform the boundary vertices, ward centroids, and at least 10 control points with `pyproj.Transformer.from_crs(4326, 32644, always_xy=True)`.
2. Compare against an independent implementation or a second `pyproj` transformation path; require round-trip error below 1 mm and forward agreement below 1 mm at control points.
3. Compute the UTM scale factor and areal distortion at the western, eastern, northern, and southern extremes. Require the areal distortion to be small relative to the analysis scale (recommend < 0.1%; if larger, justify or use a local projection).
4. Confirm that the entire study extent lies within 78 E-84 E and within the UTM 44N validity band. If a secondary CMA frame extends beyond the zone, evaluate a local Lambert Conformal Conic or a different zone rather than forcing one UTM zone.
5. Record the CRS, transformation parameters, `pyproj` version, control points, residuals, and date in the provenance metadata.

**ASSUMPTION:** The Chennai study extent remains within UTM zone 44N and within a longitude range where UTM distortion is acceptable. This must be verified; it is not established by the NYC audit.

**FACT:** The NYC implementation used a custom Snyder transform hardcoded to zone 18N (`research/spatial/coordinate_transform.py`) and matched `pyproj` to 0.000158 m over 10,000 NYC points. That result is excellent for NYC but does not make the code reusable for Chennai. The audit's L3 finding recommends `pyproj` or a generalized, validated transform and a sub-metre comparison test.

**REC:** Do not reuse the NYC zone-18N constants, false easting/northing, or central meridian. Do not mix WGS 84 with legacy Indian datums (for example, Kalianpur 1975 / Everest-based Survey of India products) without an explicit datum transformation and validation. If a source layer's datum is unknown, treat it as **UNRESOLVED** and do not use it for coordinates until resolved.

### 8.2 Administrative boundaries

**REC:** The primary study boundary is the **Greater Chennai Corporation (GCC)** boundary, with its current ward/zone polygons. The secondary boundary is the **Chennai Metropolitan Area (CMA)**, used only as a sensitivity frame if data coverage and licensing support it.

Requirements:

- **Authoritative source:** Obtain the boundary from GCC or the official state/urban-development source; record the version/date, licence, and any generalisation.
- **Ward/zone version:** Record the delimitation version and the number of wards/zones; do not assume a count from memory or from NYC-era documents.
- **Topology:** Check for gaps, overlaps, self-intersections, and slivers; repair with a documented rule; preserve the coastal boundary.
- **Area check:** Compare the computed GCC area with an authoritative published figure within a stated tolerance; investigate discrepancies.
- **Coastal boundary:** Verify that the boundary follows the coast and does not include large sea areas; compare with the land mask.
- **Policy use:** Wards/zones are the policy and reporting unit; the selected primary grid is the analytical unit. Report both.
- **CMA definition:** Record which municipalities/panchayats are included; the CMA boundary is not a substitute for GCC when the data are GCC-only.

**UNRESOLVED:** Which GCC boundary version, ward count, and licence will be used. This must be settled before the fixed grid is built.

### 8.3 Land and water mask

**REC:** Build a land/water mask from authoritative layers, not from the presence of reports. Include at minimum:

- Bay of Bengal coastline and nearshore water;
- Cooum River and Adyar River;
- Buckingham Canal and other major canals/nullahs;
- Major lakes and tanks (for example, Red Hills/Puzhal, Chembarambakkam, Porur, Ambattur, Chitlapakkam; verify the current list);
- Pallikaranai marsh and other wetlands;
- Chennai Port and harbour waters;
- Airport land (land, but often not a waste-reporting unit; flag separately);
- Reserved forests/parks (land, but may be excluded from reporting analysis; flag, do not silently drop).

Mask rules:

| Rule | Recommendation |
|---|---|
| Cell inclusion | Primary: `land_fraction >= 0.50`; sensitivity: 0.25 and 0.75. |
| Denominator | Use land area, not full cell area, for density. |
| Water cells | Excluded from `S_land`; counted and reported; never treated as zero-report land. |
| Partial cells | Report land fraction, count, and area; do not hide. |
| Points in water/outside | Classify as water, outside boundary, or geocoding error; report counts; do not silently drop. |
| Coastal buffer | Use a guard area and/or boundary correction for KDE; report. |

**REC:** Cross-check the mask against at least two independent sources (for example, official boundary/water layers and OpenStreetMap water polygons) and manually inspect a sample of boundary cells, especially along the coast, rivers, and lakes.

**ASSUMPTION:** Water bodies and the sea are not meaningful waste-reporting units for the primary analysis. This is a design assumption; it must be stated, not treated as a finding.

### 8.4 Study area and buffer

**REC:**

- Primary study area: GCC land, clipped by the land mask.
- Secondary study area: CMA land, for boundary sensitivity only.
- Fixed frame: boundary-derived origin and extent, with `b_eval = max(3 * h_max, 3000 m)` for KDE edge correction and boundary points (Section 4.2).
- Analysis support: `S_land` inside the primary boundary; the padded rectangle is not the study area and is not reported as "Chennai."
- Coastal buffer: exclude water and use a guard area; report the fraction of expected KDE mass that falls outside the land boundary.
- No data-derived bounds: do not recompute the frame from the latest extract, and do not change it when new data arrive.

**REC:** Report the study-area polygon, its area, the number of land cells, the number of partial cells, and the excluded water/outside area. These are descriptive facts about the frame, not results about waste.

### 8.5 Spatial resolution decision

**REC:** Treat 500 m as a **provisional candidate only**. The final primary resolution is chosen by the pre-registered rule below after the G2 geocoding and reporting-density audit. Do not treat 500 m as a default, and do not assume 1,000 m is automatically superior.

#### 8.5.1 Required inputs

| Input | Source | Use |
|---|---|---|
| Geocoding source and method | Data provider metadata; G2 audit | Determines whether coordinates are address-level, interpolated, centroid, or unknown. |
| Positional error distribution | Geocoder metadata; control-point comparison (Section 8.7) | Bias, per-axis SDs (`sigma_x`, `sigma_y`), per-axis RMSEs, radial RMSE, and p90 radial error in metres; definition of `sigma_geo`. |
| Coordinate precision/rounding | G2 audit | Detects truncated or repeated coordinates that overstate precision. |
| Reporting density | Cell tables at each candidate resolution | Median and distribution of counts per active cell; zero fraction. |
| Spatial aggregation stability | MAUP-1/MAUP-2 (Section 4) | Whether rankings and concentration change materially with scale. |
| Operational interpretability | Ward/route boundaries | Whether the cell maps to a policy/collection unit. |

#### 8.5.2 Decision rule

**REC:** Apply the following steps in order and record the outcome for each candidate:

1. **Precision screen.** Use `sigma_geo` as defined in Section 8.7: the per-axis standard deviation of positional error in metres, taking the conservative maximum if the axis SDs differ. Do not substitute a radial error, radial RMSE, or radial p90 directly for `sigma_geo`; if only those are available, use only the Section 8.7 conversion under an explicit zero-mean isotropic-Gaussian assumption, or treat `sigma_geo` as unknown. A per-axis RMSE may be used only via the labelled conservative upper-bound rule in Section 8.7(b). A candidate resolution `R` is precision-eligible only if `R >= 4 * sigma_geo`. If `sigma_geo` is unknown, no candidate is precision-eligible; use ward-level descriptive analysis or state that the grid resolution is assumption-based.
   - **Rationale and limit:** `R >= 4 * sigma_geo` makes half a cell width at least `2 * sigma_geo`. Under an isotropic Gaussian, about 86% of radial positional errors then fall within half a cell and over 99.9% within one cell width. This is a minimum screen, not a guarantee; the remaining errors can still move points across boundaries. Report `R / sigma_geo` and the implied p90 radial error (`2.146 * sigma_geo`) in cell widths. Do not describe a precision-eligible grid as error-free.
2. **Density screen.** Among precision-eligible candidates, require a median count per active cell of at least 5 and a zero fraction that leaves a usable active support (pre-register the exact threshold from the observed distribution). If no candidate passes, coarsen or aggregate to wards.
3. **Stability screen.** Compare native concentration summaries and common-support top sets across candidates (Section 4.5). If the finer candidate is unstable, report the instability; do not automatically choose the finer one.
4. **Interpretability screen.** Prefer the finest candidate that passes the precision, density, and stability screens and maps cleanly to GCC wards/collection routes. If two candidates pass and are equivalent on precision, density, and stability, choose the one that matches the operational unit and report the trade-off. Do not choose the coarser candidate merely to reduce visible noise, and do not choose the finer candidate merely for local detail.
5. **Freeze.** Record the selected primary resolution, the rejected candidates and reasons, and the sensitivity resolutions. Freeze before outcome analysis.

**REC:** If 250 m is not precision-eligible, do not run it as a primary result; it may appear only as a labelled sensitivity if the precision limitation is stated. If 500 m is not precision-eligible, the primary becomes 1,000 m or ward-level. If 1,000 m over-smooths within-ward variation, report that as a limitation and use wards for policy statements rather than claiming 1,000 m captures local hotspots.

**REC:** If geocoding precision is tens of metres and reporting density is adequate, 250 m may be defensible as a sensitivity, and possibly as primary if it passes all screens. If geocoding is address-interpolated or ward-centroid-level, 250 m and possibly 500 m overstate precision; 1,000 m or ward-level is more defensible. If wards are highly heterogeneous in area/population, report ward-level results with exposure normalization.

**REC:** Do not select the resolution that produces the "best" or most convenient hotspot pattern. The MAUP experiment reports sensitivity; it does not license choosing a resolution post hoc. The final choice must be justified in the methods by the measured precision and density, not by the pattern.

**REC:** Report the decision table:

| Candidate | `4 * sigma_geo` | Precision-eligible? | Median active-cell count | Zero fraction | Stability | Selected? |
|---|---:|---|---:|---:|---|---|
| 250 m | ... | ... | ... | ... | ... | ... |
| 500 m | ... | ... | ... | ... | ... | ... |
| 1,000 m | ... | ... | ... | ... | ... | ... |

The table is filled only after the G2 audit; the ellipses are not results.

### 8.6 Road and waste-infrastructure layers

**REC:** Obtain, with licence and version:

| Layer | Use | Minimum attributes |
|---|---|---|
| Road network | Exposure (road length), network distance, accessibility, audit site selection. | Geometry, class, name (if available), source/date. |
| GCC collection routes/schedules | Exposure and validation; route-level coverage. | Route ID, ward, schedule, geometry/points, date. |
| Bins/collection points | Exposure and local infrastructure context. | Location, type, capacity (if available), status/date. |
| Transfer stations / MRF / dumpsites | Context and validation; distance/exposure. | Location, type, capacity, operational status/date. |
| Land use / zoning | Context; stratification; exposure. | Class, geometry, source/date. |
| Population / buildings | Exposure denominator; urban intensity. | Count/estimate, geometry, vintage, source. |
| Ward/zone boundary | Policy unit, aggregation, CV folds. | Ward ID, zone ID, version/date. |
| Water/land mask | Support definition. | Geometry, class, source/date. |

**UNRESOLVED:** Availability, licensing, coverage, and vintage of every layer above. Do not assume that GCC route, bin, or transfer-station data are available at the required granularity.

**REC:** Use road length and population as exposure denominators only if their spatial resolution and vintage are adequate. If exposure is unavailable, report counts and densities and explicitly state that exposure normalization was not possible.

### 8.7 Data quality and coordinate validation

**REC:** Run a Chennai data-quality audit before any spatial aggregation:

| Check | Metric | Recommended acceptance (pre-register; illustrative) |
|---|---|---|
| Record count | Total, accepted, rejected, quarantined. | 100% accounted for; reasons for every rejection. |
| Schema | Required fields present; types valid. | 100% of required fields; missingness reported. |
| Coordinate validity | Numeric, in global bounds, in Chennai bounds, on land, not in water. | >= 95% valid accepted; water/outside points reported. |
| Geocoding precision | Source, method, estimated positional error. | Documented; resolution chosen accordingly. |
| Exact duplicates | Identical coordinates/time/category. | Count and policy reported. |
| Burst candidates | Spatio-temporal clusters; group count; flagged rows. | Count and policy reported; not assumed duplicates. |
| Ward match | Point-in-ward success; boundary ambiguity. | >= 90% matched; unmatched reported. |
| Temporal coverage | Span, gaps, daily/weekly counts, seasonality. | Adequate for the claim; report gaps. |
| Spatial coverage | Active cells, zero cells, coverage by ward. | Reported; no silent omissions. |
| Complaint mix | Category counts and spatial distribution. | Reported; pooling justified or stratified. |
| Reporting channel | Source, process, duplicate handling. | Documented; independence for validation assessed. |

**REC:** Coordinate validation must include:

- Global bounds and Chennai bounding box;
- Land-mask check;
- Round-trip transformation check;
- Control-point comparison against known locations;
- Outlier detection (points far from the boundary/land, or with impossible precision);
- Precision/rounding audit (e.g., repeated coordinates, truncated decimals);
- Duplicate and burst audit;
- Manual inspection of a random sample and all boundary/water outliers.

**REC (geospatial error notation and `sigma_geo`):** Distinguish the following quantities before using positional error in any screen or perturbation:

| Symbol | Definition | Unit | Use / caution |
|---|---|---|---|
| `e_x,i`, `e_y,i` | Geocoded minus true coordinate for control point `i`, after any documented systematic offset. | m | Error components; state the sign convention. |
| `b_x`, `b_y` | Mean error per axis. | m | Systematic bias; report separately. |
| `sigma_x`, `sigma_y` | Per-axis standard deviation: square root of the mean squared deviation of error from the axis mean. | m | Sampling spread; not RMSE when bias is non-zero. |
| `RMSE_x`, `RMSE_y` | Per-axis root mean squared error: `sqrt(mean(e_x^2))` and `sqrt(mean(e_y^2))`. | m | Includes bias; not interchangeable with per-axis SD. With the same denominator, `RMSE_x^2 = sigma_x^2 + b_x^2`. |
| `r_i` | Radial positional error: `sqrt(e_x,i^2 + e_y,i^2)`. | m | Distance error for one control point. |
| `RMSE_r` | Radial root mean squared error: `sqrt(mean(r_i^2))`. | m | Not per-axis SD; under zero-mean isotropic Gaussian error, `RMSE_r = sqrt(2) * sigma_geo`. |
| `p_q` | q-th percentile of radial error `r_i` (for example, `p90` radial error). | m | A radial percentile, not an SD; conversion to `sigma_geo` requires an explicit isotropic-Gaussian assumption. |
| `sigma_geo` | Protocol scalar per-axis standard deviation used for the precision screen and coordinate jitter; equals `max(sigma_x, sigma_y)` when axis SDs differ. | m | Defined below; not a radial error, RMSE, or percentile. |

**Definition used by this protocol:** `sigma_geo` is the **per-axis standard deviation of positional error** in metres. If the G2 audit estimates separate axis SDs, set `sigma_geo = max(sigma_x, sigma_y)` for the conservative precision screen and primary jitter, and report `sigma_x`, `sigma_y`, and the anisotropy. If the audit supports an isotropic error model (`sigma_x` and `sigma_y` compatible within their uncertainty), use the common per-axis SD. Do not use a radial error, radial RMSE, radial percentile, or an uncorrected per-axis RMSE as `sigma_geo` without the conversions or the labelled conservative upper-bound rule below.

**Estimation from the G2 geocoding-quality audit:** Prefer, in order:

- (a) A control-point comparison against known or survey-grade locations: report `n`, geocoder version/date, bias `b_x` and `b_y`, per-axis SDs `sigma_x` and `sigma_y`, per-axis RMSEs, radial RMSE, and `p90` radial error; estimate `sigma_x` and `sigma_y` from the error components after documenting any offset correction.
- (b) Geocoder-reported per-axis SD or RMSE. If only per-axis RMSE is reported and bias cannot be separated, use it as a conservative upper bound for the corresponding SD (because `RMSE^2 = SD^2 + bias^2` under the same denominator), label it as RMSE-based, and set `sigma_geo` to the maximum of the resulting axis upper bounds; do not call RMSE an SD. If bias is known, compute `SD = sqrt(RMSE^2 - bias^2)` using the same denominator.
- (c) If only a radial RMSE is available, convert only under an explicit zero-mean isotropic-Gaussian assumption: `sigma_geo = RMSE_r / sqrt(2)`.
- (d) If only a radial percentile `p_q` is available, convert only under an explicit zero-mean isotropic-Gaussian assumption: `sigma_geo = p_q / sqrt(-2 * ln(1 - q))`. For `q = 0.90`, `sigma_geo = p90 / 2.146` (approximately `p90 / 2.15`). State the assumption and report the conversion; do not enter `p90` directly as `sigma_geo`.
- (e) If none of these is available, or if the error distribution is too non-Gaussian or anisotropic for the stated conversion, report `sigma_geo` as unknown and treat every grid candidate as assumption-based (Section 8.5).

Record the method, number of control points, error distribution, conversion assumption if any, and date in the G2 audit. Do not set `sigma_geo` from the cell size, a desired resolution, or a desired result, and do not invent a Chennai value.

**Use in coordinate jitter and resolution screening:**

- For DBSCAN coordinate jitter (Section 6.5), draw independent Gaussian jitter in x and y with standard deviation `sigma_geo` for the primary test; multipliers `0.5 * sigma_geo` and `2.0 * sigma_geo` are sensitivities. If axis SDs differ, the primary uses the conservative `sigma_geo = max(sigma_x, sigma_y)` and an optional axis-specific sensitivity uses `sigma_x` in x and `sigma_y` in y; label it.
- For the resolution precision screen (Section 8.5), a candidate resolution `R` is precision-eligible only if `R >= 4 * sigma_geo`.
- For KDE bandwidth (Section 5.4), `h` at or below `2 * sigma_geo` is labelled as smoothing at or below the positional-error scale.

**REC:** Reject or quarantine with a reason code; never silently drop. Report the count and spatial distribution of excluded points. This is the Chennai implementation of audit H5.

### 8.8 Coastal boundary effects

**REC:** Chennai's coast and water bodies require explicit treatment:

- Exclude water cells from `S_land` and from top-K.
- Fit/evaluate KDE on land; use a guard area or boundary correction; report realized padding and edge attenuation.
- Report coastal vs interior sensitivity: compare hotspot ranks, KDE mass, and Gini (primary equal-cell; sensitivity area-weighted) for coastal wards/cells vs interior.
- Do not interpret KDE density over the Bay of Bengal as evidence of waste.
- Check whether the coastline/boundary layer includes reclaimed land, port areas, or shifting shorelines; version the mask.
- If the coast is a hard boundary, consider reflection or a buffer; if the coast is porous (ports, fishing villages), document the choice.

**ASSUMPTION:** Coastal edge effects will materially affect KDE near the coast. The magnitude is unknown until the data and mask exist; the protocol requires it to be quantified, not assumed away.

### 8.9 Required data manifest

| Item | Source candidates (verify) | Status | Acceptance / use |
|---|---|---|---|
| GCC boundary and wards/zones | GCC, CMDA, state urban development, Survey of India | **UNRESOLVED** | Authoritative, versioned, topology-checked; primary frame and policy unit. |
| CMA boundary | CMDA | **UNRESOLVED** | Versioned; secondary sensitivity frame. |
| Land/water mask | GCC, CMDA, Survey of India, OSM water, Bhuvan | **UNRESOLVED** | Cross-checked; excludes sea/rivers/lakes/marsh; partial-cell rules. |
| Complaint/incident extract | GCC (or authorised municipal source) | **UNRESOLVED** | Permission, schema, timestamps, coordinates, category, status, ward. |
| Collection routes/tonnage | GCC / operator | **UNRESOLVED** | Independent validation; route/ward/time granularity. |
| Bins/collection points | GCC | **UNRESOLVED** | Exposure/context; location/type/status. |
| Transfer stations/dumpsites | GCC / operator | **UNRESOLVED** | Context/validation; location/status. |
| Roads | OSM, authoritative road layer | **UNRESOLVED** | Exposure/network distance; licence/date. |
| Population/buildings | Census, remote sensing, OSM | **UNRESOLVED** | Exposure; vintage/resolution documented. |
| Land use | CMDA/state | **UNRESOLVED** | Context/stratification. |
| Validation audit | Field team / municipal inspections | **UNRESOLVED** | Independent; protocol and ethics approved. |
| Imagery | Licensed provider / public source | **UNRESOLVED** | Context/validation; date/coverage. |

### 8.10 Unresolved items and assumptions

**UNRESOLVED:**

- Which GCC boundary version and ward count are authoritative.
- Whether CMA data are available and comparable.
- The exact land/water mask source and its licence.
- Chennai complaint data schema, volume, temporal coverage, geocoding source, positional-error distribution, and `sigma_geo` (definition in Section 8.7).
- Availability of route/tonnage/bin/transfer-station data for validation.
- Whether a manual field audit is feasible within the timeline and ethics constraints.
- The final primary resolution (250/500/1,000 m) after the Section 8.5 precision, density, stability, and interpretability screens.
- Whether the final sample can support a design-based accuracy estimate or only a descriptive site check.

**ASSUMPTIONS:**

- Chennai is the primary empirical city and GCC is the primary policy boundary.
- EPSG:32644 is suitable over the full extent; this must be verified.
- 500 m is a provisional candidate scale only; the final resolution is determined by the G2 audit and the Section 8.5 rule.
- Water bodies are not primary reporting units; this is a design choice.
- The study can obtain at least one independent validation source or a feasible manual audit; if not, the paper is descriptive only.

---

## 9. Complete experimental sequence

### 9.1 Principles

**REC:** The Chennai sequence follows six rules:

1. **Pre-register before outcomes.** Write the hypotheses, primary metrics, support, K, tie policy, parameter grids, exclusion rules, common-support rule, Gini estimand, bootstrap estimand and unique-block reporting, site-level manual-audit estimand, and stopping rules before examining confirmatory results.
2. **Select on validation, freeze, then test.** Parameter selection uses validation folds/windows only. The test set is opened once, after the analysis plan and parameters are frozen.
3. **Run both data universes.** All-record and duplicate-flagged-excluded analyses are both reported; the primary universe is justified before results.
4. **Keep descriptive and predictive analyses separate.** A descriptive concentration map is not a forecast; a forecast is not a validated hotspot.
5. **Report uncertainty and sensitivity.** Every headline scalar metric has a block-bootstrap interval or fold variability; set-valued top-K overlap is descriptive; every parameter choice has a surface.
6. **Version everything.** Data extract, boundary, mask, grid frame, code, config, and analysis plan carry versions and hashes.

### 9.2 Stage 1: Dataset and geographic quality audit

| Element | Specification |
|---|---|
| **Question** | Is the Chennai extract fit for spatial analysis, and what are its limitations? |
| **Inputs** | Raw complaint/incident extract; GCC boundary/wards; land/water mask; exposure layers; validation-source inventory. |
| **Methods** | Schema and type checks; coordinate validation; land-mask check; geocoding-precision audit; exact-duplicate and burst-candidate audit; ward match; temporal coverage and gaps; complaint mix; spatial coverage; reporting-channel review. |
| **Outputs** | Data-quality report; inclusion/exclusion log with reason codes; precision map/summary; duplicate/burst report; coverage tables; provenance record. |
| **Metrics** | Total/accepted/rejected/quarantined; % valid coordinates; % on land; % ward-matched; exact-duplicate count; burst groups/flags; unique coordinates; temporal span and gaps; active/zero cells; complaint mix; precision estimate. |
| **Gate** | G2: thresholds met or limitations accepted in writing; no silent drops; duplicate policy drafted. |
| **Mode** | Descriptive data audit. |

**FACT:** The NYC pipeline validated coordinates against a bounding box and reported 10,000 valid records, 0 rejected, 0 exact duplicates, 232 burst flags, and 7,679 unique 5-decimal coordinate pairs over 31.73 days (`research/data/nyc311/cleaned/metadata.json`). These are NYC facts, not Chennai expectations. Chennai may have missing coordinates, different precision, and a different duplicate process.

### 9.3 Stage 2: Spatial aggregation

| Element | Specification |
|---|---|
| **Question** | How are accepted reports distributed on the fixed, land-masked Chennai frame? |
| **Inputs** | Accepted points; fixed grid frame; land/water mask; ward boundaries. |
| **Methods** | Assign points by projected coordinates; compute counts, land area, density, exposure rates; build `S_land`, `S_active`, `S_common`, partial-cell table; verify nesting, conservation, and aggregation identity; create stable cell IDs; record the Section 8.5 resolution decision. |
| **Outputs** | Cell tables for the selected primary resolution and 250/500/1,000 m sensitivity; active/zero summaries; partial-cell table; common-support tables; conservation report; excluded-point log; resolution decision table. |
| **Metrics** | Counts; active cells; structural vs sampling zeros; zero fraction; land area; density; partial cells; count conservation; excluded points. |
| **Gate** | G1/G3: fixed origin/extent; no water cells in `S_land`; 100% point conservation; nesting tests pass; cell IDs stable. |
| **Mode** | Descriptive. |

**REC:** The aggregation stage produces no hotspot claim. It establishes the support and the counts that all later stages use.

### 9.4 Stage 3: Grid/DBSCAN/KDE implementation

| Element | Specification |
|---|---|
| **Question** | Do the three methods implement the specified contract correctly and reproducibly? |
| **Inputs** | Frozen specification (Sections 3-6); synthetic fixtures with known patterns; Chennai cell tables. |
| **Methods** | Implement Grid, KDE, DBSCAN; unit tests for CRS, fixed bounds, nesting, conservation, subset relation, tie handling, spatial CV separation, KDE normalization (`mu_c`, `q_h`), and common-support aggregation; synthetic recovery tests; determinism checks. |
| **Outputs** | Tested implementation; test report; synthetic recovery report; run manifest; versioned config. |
| **Metrics** | Exact count recovery; known-cluster recovery; CRS round-trip; fixed-bounds conservation; `z_c <= y_c`; `sum_c mu_c = N_train`; aggregation identity; tie reproducibility; runtime. |
| **Gate** | G3: all correctness tests pass; no silent out-of-bounds loss; no random CV in the KDE path; no hardcoded parameter labels; no raw cross-resolution correlation in the analysis code. |
| **Mode** | Implementation validation (not scientific validation). |

**REC:** The synthetic fixtures should include: a known single hotspot, two separated hotspots, a linear chain, a coastal boundary, a uniform pattern, and a zero-report land area. These test behavior, not Chennai truth.

### 9.5 Stage 4: Parameter selection

| Element | Specification |
|---|---|
| **Question** | Which KDE bandwidth and DBSCAN parameters are defensible under the pre-registered rules? |
| **Inputs** | Training/validation folds and windows only; candidate grids from Sections 5-6. |
| **Methods** | Buffered spatially blocked KDE CV; k-distance diagnostics; 12-config DBSCAN surface; stability under subsampling/jitter; selection rule; freeze log. |
| **Outputs** | Full KDE CV table; DBSCAN surface/stability table; selected parameters; sensitivity plots; freeze record. |
| **Metrics** | Mean held-out log-density `LL(h)`; fold SD/range and leave-one-fold-out stability; normalization checks; ARI/Jaccard stability; noise %; largest cluster size/fraction/footprint; ward span; coverage-matched top-set overlap. |
| **Gate** | G4: selection rule applied; validation-only; parameters frozen before test; no max-cluster selection. |
| **Mode** | Descriptive/parameter selection. |

### 9.6 Stage 5: Spatial robustness

| Element | Specification |
|---|---|
| **Question** | How sensitive are the spatial results to resolution, origin, mask, bandwidth, DBSCAN parameters, and sampling, and how uncertain are scalar summaries under spatial dependence? |
| **Inputs** | Frozen parameters; nested grids; origin shifts; mask thresholds; parameter surfaces; block-bootstrap design. |
| **Methods** | MAUP native + common-support analysis (Section 4); OS-X/OS-Y/OS-XY origin shifts; boundary/mask sensitivity; KDE and DBSCAN sensitivity; fixed-fit block bootstrap for scalar metrics; Moran's I/Geary's C; dual-universe comparison. |
| **Outputs** | MAUP table; origin-shift table; mask table; parameter-sensitivity tables; scalar CI table; autocorrelation report; dual-universe table. |
| **Metrics** | Same-resolution Spearman/Kendall; common-support top-set overlap; centroid displacement; equal-cell-weighted Gini (primary), land-area-weighted density Gini (sensitivity); Moran's I; scalar bootstrap CI width; top-cell/top-cluster deltas across universes. |
| **Gate** | G5: every headline scalar result has a sensitivity statement and, where defined, an uncertainty interval; no scale-free claim without MAUP; no top-K CI presented as a confidence interval unless the method supports it. |
| **Mode** | Descriptive robustness. |

**REC:** The spatial robustness stage does not bootstrap set-valued top-K membership or Jaccard as a confidence interval. It bootstraps scalar summaries (equal-cell-weighted Gini primary, land-area-weighted density Gini if separately declared, top-share, Spearman, precision@K with fixed K and deterministic ties) under the fixed-fit procedure of Section 10.7, and reports top-set overlap descriptively with its tie sensitivity. Re-running the full parameter-selection pipeline inside each bootstrap replicate is a separate, optional analysis and must be labelled as such.

**FACT:** NYC's top cell fell from 153 to 113 reports (-26.14%) when 232 burst flags were excluded, while remaining rank 1; DBSCAN clusters fell from 165 to 161 (`research/reports/phase3_feasibility_report.md:215`). Chennai must report analogous deltas, not assume they are small.

### 9.7 Stage 6: Temporal evaluation

| Element | Specification |
|---|---|
| **Question** | How stable are spatial patterns over time, and is there evidence of persistence or emergence? |
| **Inputs** | Timestamped accepted points; frozen spatial support; pre-registered windows. |
| **Methods** | Chronological windows (no random split); rolling-origin history/label intervals; persistence/change metrics; temporal autocorrelation; seasonality stratification (including monsoon if coverage allows); dual-universe comparison. |
| **Outputs** | Window-level cell tables; persistence/change maps; temporal stability table; seasonality table; dual-universe temporal deltas. |
| **Metrics** | Rank correlation across windows; hotspot persistence; emergence rate; change in top-K membership; temporal autocorrelation; seasonal differences. |
| **Gate** | Temporal coverage adequate for the claim; no predictive claim yet; windows and boundaries pre-registered. |
| **Mode** | Descriptive/temporal. |

**REC:** Phase 3's chronological design is a methodological precedent, not a Chennai template: 14-day history, 2-day horizon, 8 windows (4 validation, 4 test), no random split (`research/temporal/temporal_splitter.py`; `research/reports/phase3_experimental_report.md:33-83`). Chennai must choose windows from its own reporting cadence and coverage, and must not reuse Phase 3 results.

### 9.8 Stage 7: Emerging hotspot detection

| Element | Specification |
|---|---|
| **Question** | Does a pre-specified score identify future incident locations or emerging hotspots better than a baseline? |
| **Inputs** | History-window scores; future-window labels; baselines; frozen parameters. |
| **Methods** | Define "emerging" before analysis (e.g., a sustained increase relative to a baseline, with a minimum count/persistence rule); rolling-origin and/or spatial holdout; compare with historical-frequency, recency, uniform, and random baselines; report calibration. |
| **Outputs** | Prospective rankings; test metrics with CIs; baseline comparison; calibration table; error analysis. |
| **Metrics** | Precision@K; recall@K; NDCG@K; incident capture; lift; Brier/log loss (if probabilistic); calibration slope/intercept. |
| **Gate** | Test performance meets the pre-registered minimum meaningful effect over baseline with a CI that excludes no effect; otherwise no predictive claim. |
| **Mode** | Predictive. |

**REC:** Do not define "emerging" after seeing which cells increased. Do not tune the threshold on the test set. Do not call a persistence result a prediction if the score uses future information.

### 9.9 Stage 8: External validation

| Element | Specification |
|---|---|
| **Question** | Do the candidate hotspots correspond to independent waste/collection/cleanliness evidence? |
| **Inputs** | Frozen hotspot rankings; independent collection/tonnage/audit data; manual audit; pre-registered validation plan. |
| **Methods** | Cross-sectional validation (concentration) and/or prospective validation (prediction); stratified site-level manual audit with one fixed-radius site observation per selected cell, a Comparison group, blinded raters, and documented missingness; inter-rater agreement; design-based or fixed-fit block-bootstrap CIs for scalar metrics. |
| **Outputs** | Validation report; site-level weighted precision@K; recall/capture/AUC/lift only where a site-level or cell-level denominator supports them; kappa; correlation/mean difference; CI table; missingness and lag; limitations. |
| **Metrics** | Site-level precision@K among audited sites in top-K cells; recall@K, F1@K, AUC only if a cell-level or site-level denominator supports them; lift; correlation with tonnage; kappa; calibration. |
| **Gate** | G6: independent criterion exists; protocol pre-registered; estimates have CIs; no reuse of the complaint stream as ground truth. |
| **Mode** | Validated accuracy. |

**REC:** If Stage 8 cannot be completed, stop at Stage 5 or 6 and write a descriptive paper. Do not substitute cross-method agreement for validation.

### 9.10 Stage 9: Research-to-application integration

| Element | Specification |
|---|---|
| **Question** | Can the validated/ descriptive outputs be integrated into NHS without overstating what they mean? |
| **Inputs** | Frozen research outputs; application data model; API contracts; monitoring plan. |
| **Methods** | Map research cells/wards to the application's zone model; document differences; implement refresh/versioning; add uncertainty and provenance; monitor drift; separate scientific claims from operational use. |
| **Outputs** | Integration specification; data contract; refresh pipeline; monitoring dashboard; claim boundary. |
| **Metrics** | Reproducibility; latency; coverage; drift; missing-data rate; explainability; incident/feedback monitoring. |
| **Gate** | G7: scientific claims frozen; integration tested separately; no production-readiness claim from a descriptive study. |
| **Mode** | Operational; not scientific validation. |

**FACT:** The current application groups reports by geohash precision 5 (`src/lib/risk-scoring-engine.ts:204-215`), which is not the same spatial unit as a UTM research grid. Integration requires an explicit mapping and validation; the research grid cannot be assumed to be the application's zone model.

### 9.11 Stage-gate summary

| Stage | Output | Gate | Mode | Can support a paper claim? |
|---|---|---|---|---|
| 1 | Quality report | G2 | Descriptive | Data description only. |
| 2 | Cell tables | G1/G3 | Descriptive | Support/coverage description. |
| 3 | Tested implementation | G3 | Implementation | Methods/reproducibility. |
| 4 | Frozen parameters | G4 | Descriptive | Parameter sensitivity. |
| 5 | Robustness/CIs | G5 | Descriptive | Descriptive concentration with uncertainty. |
| 6 | Temporal patterns | Coverage | Descriptive/temporal | Persistence/change, not forecast. |
| 7 | Prospective scores | Baseline + CI | Predictive | Forecast skill, if gate passed. |
| 8 | Validation estimates | G6 | Validated | Accuracy, if gate passed. |
| 9 | Integration | G7 | Operational | Deployment description, not scientific validation. |

### 9.12 Descriptive versus predictive separation

| Analysis | Uses future information? | Claim allowed | Claim not allowed |
|---|---|---|---|
| Grid/KDE/DBSCAN concentration | No | "Reports are concentrated..."; "the pattern is sensitive to..." | "Hotspots are validated"; "predicts future waste." |
| MAUP/robustness | No | "Rankings are stable/unstable across scales..." | "The city's true hotspots are..." |
| Temporal persistence | Uses later windows to describe persistence | "Hotspots persist/change over..." | "The score predicts future incidents" unless Stage 7. |
| Emerging hotspot detection | Yes, held-out future | "In held-out windows, precision@K was..." | "The model explains waste generation"; causal claims. |
| External validation | Independent outcome | "Candidate hotspots had precision@K..." | "The method is universally accurate." |
| Application integration | Operational | "The system displays..." | "The system is scientifically validated." |

---

## 10. Evaluation metrics

### 10.1 Metric selection principles

**REC:**

1. **Match the metric to the mode.** Descriptive concentration, cross-method agreement, accuracy against ground truth, and forecast skill use different metrics and different language.
2. **State support and units.** Every metric row includes support (`S_land`, `S_active`, `S_eligible`), unit (count, density, rate, score), K, and tie policy.
3. **Pre-specify primary metrics.** One primary metric per question; secondary and exploratory metrics are labelled.
4. **Report uncertainty for scalars.** Fixed-fit block-bootstrap CI or fold variability for every headline scalar metric. Set-valued metrics are reported descriptively.
5. **Do not use a metric that assumes independence.** Cell-level p-values and naive confidence intervals are not valid under spatial autocorrelation.
6. **Prefer metrics that are robust to zero inflation and ties.** Spearman, top-set overlap, and block-bootstrap scalar summaries are preferred over raw Pearson on full frames.

### 10.2 Agreement and concordance metrics

| Metric | Definition | Support/unit | Use | Caveat |
|---|---|---|---|---|
| Spearman rank correlation | Correlation of ranks of two surfaces. | `S_active` primary; `S_land` secondary; dimensionless. | Primary descriptive cross-method comparison. | Ties and zero mass; report tie handling. |
| Pearson on `log1p` counts | Correlation of `log(1 + x)` and `log(1 + y)`. | `S_active` or `S_land`; dimensionless. | Secondary descriptive comparison. | Transformation-dependent; not validation. |
| Pearson on raw counts | Correlation of raw counts. | `S_active`; dimensionless. | Secondary only; report with Spearman and top-set overlap. | Dominated by high-count cells. |
| Lin's concordance correlation (CCC) | `2*cov(x,y) / (var(x) + var(y) + (mean(x) - mean(y))^2)`. | Count scale; Grid count vs KDE expected count. | Agreement on the identity line. | Requires comparable units; sensitive to scale. |
| Bland-Altman summary | Mean difference and limits of agreement. | Count scale; same support. | Descriptive agreement of Grid vs KDE expected counts. | Approximate normality; report as descriptive. |
| Top-K Jaccard | `abs(topK(A) intersect topK(B)) / abs(topK(A) union topK(B))`. | `S_active`; K pre-specified. | Top-K set overlap at one resolution. | Tie-policy sensitive; cross-resolution comparison requires `S_common` parents. |
| Top-K overlap count | `abs(topK(A) intersect topK(B)) / K`. | `S_active`. | Intuitive overlap; report with Jaccard. | Same tie caveat. |
| Cluster-polygon overlap | Fraction of cluster area/points in top-K cells, and vice versa. | Land; cluster and grid. | Descriptive DBSCAN/grid comparison. | Same points; not independent. |

### 10.3 Concentration and inequality metrics

| Metric | Definition | Support | Use | Caveat |
|---|---|---|---|---|
| Gini coefficient (primary, equal-cell-weighted) | Standard Gini of non-negative cell counts `x_i` (Grid `y_c`, KDE `mu_c`, or DBSCAN `z_c`; a rate may be used only if clearly labelled) with each included cell weighted equally, regardless of land area. Sort ascending `x_1 <= ... <= x_n`: `G_cell = (2*sum_{i=1..n}(i*x_i) - (n+1)*sum_i x_i) / (n*sum_i x_i)`. | `S_land` and `S_active`, separately. | Primary descriptive concentration of reports across cells. | Full-land Gini includes sampling zeros; partial cells count as one cell; report zero fraction, partial-cell count/area, and both supports. Not per-km2 spatial inequality. Undefined if `sum_i x_i = 0`. |
| Gini coefficient (sensitivity, land-area-weighted spatial) | Weighted Gini of cell density `d_i = x_i / a_i` with land-area weights `a_i = land_area_cell > 0`: sort ascending by `d_i`, let `A_i = sum_{j<=i} a_j`, `A = sum_i a_i`, and `M = sum_i a_i*d_i = sum_i x_i`; then `G_area = (sum_i a_i*d_i*(2*A_i - a_i)) / (A*M) - 1`. | `S_land` and `S_active`, separately. | Sensitivity for spatial inequality per unit land area under piecewise-constant density. | Partial cells weighted by land area `a_i`, not nominal area; do not apply area weights to raw counts. Undefined if `A = 0` or `M = 0`. Report separately from the primary estimand. |
| Lorenz curve | Primary equal-cell Lorenz: sort ascending by `x_i`; cumulative share of reports vs cumulative share of cells (`i/n`). Sensitivity area-weighted Lorenz: sort ascending by `d_i`; cumulative share of reports (`sum_{j<=i} a_j*d_j / M`) vs cumulative share of land area (`A_i / A`). | Same as Gini. | Visualizes concentration and cumulative shares. | State estimand and do not mix equal-cell and area-weighted curves. |
| Top-K share | Share of total reports in top K cells by score. | `S_land`/`S_active`. | Operational concentration. | State K, support, denominator, and ranking tie policy. |
| Moran's I | `I = (n/W) * sum_i sum_j w_ij (x_i - xbar)(x_j - xbar) / sum_i (x_i - xbar)^2`. | `S_land`; pre-specified weights. | Spatial autocorrelation; justifies block resampling. | Not a hotspot validation; weights choice matters. |
| Geary's C | Spatial autocorrelation statistic based on squared differences. | `S_land`. | Complement to Moran's I. | Same caveat. |
| Exposure-normalized rate | `y_c / e_c`. | `S_land` where exposure available. | Burden relative to population/road/bins. | Exposure error; missing exposure; not waste generation. |
| Hotspot count | Number of cells above a pre-specified threshold/top K. | `S_active`/`S_land`. | Operational summary. | Definition-dependent. |

**REC (Gini estimand and partial cells):** The primary estimand is the **equal-cell-weighted Gini** of cell counts (or a clearly labelled rate) because the grid cell is the analysis and policy unit and the quantity answers how concentrated reports are across cells. It is explicitly cell-weighted concentration, not spatial inequality per km2; if `x_c` is a rate or density rather than a count, label it as equal-cell-weighted rate Gini and do not describe it as concentration of reports. A partial cell has `a_c = land_area_cell < R^2` (where `R` is the nominal cell width); it counts as one cell in the primary estimand. Report the number, land-area share, and zero fraction of partial cells so this weighting is visible. The **land-area-weighted spatial Gini** is the sensitivity estimand for inequality per unit land area: it uses `a_c` as the weight and density `d_c = x_c / a_c` as the value, so a partial cell contributes in proportion to its land area. Never weight raw counts `x_c` by area. Compute both estimands on `S_land` and `S_active`, label every Gini value with its estimand, and report both when they differ materially. If total mass is zero, report the Gini as undefined rather than zero.

### 10.4 Accuracy and validation metrics

| Metric | Definition | Requires | Use |
|---|---|---|---|
| Precision@K | `TP@K / K` or `TP / selected`; for a manual audit, the design-weighted share of audited sites in top-K cells that are positive, conditional on audited top-K sites (Section 7.4.9). | Independent labels/audit. | Fraction of selected candidates that are positive; manual-audit version is site-level, not cell-level or city-wide. |
| Recall@K | `TP@K / total positives`. | Independent labels; define denominator (eligible/all). | Coverage of positive locations. |
| F1@K | Harmonic mean of precision@K and recall@K. | Independent labels. | Balanced summary. |
| AUC / ROC | Ranking discrimination for binary outcome. | Independent labels. | Overall ranking skill; report prevalence. |
| Lift@K | `precision@K / base_rate`. | Independent labels. | Improvement over random selection. |
| Correlation with independent intensity | Spearman/Pearson with tonnage/cleanliness score. | Independent continuous data. | Continuous association; state support. |
| Mean difference | Mean(score group) - mean(comparison), with CI. | Independent data. | Effect size; report units. |
| Cohen's / weighted kappa | Inter-rater agreement for manual audit. | Multiple raters. | Audit reliability. |

**REC:** Accuracy metrics are not computed from Grid/KDE/DBSCAN agreement. They require Stage 8 data. For a stratified manual audit, apply score-stratum design weights and report **site-level** weighted precision@K among audited sites whose containing cells are in top-K (Comparison group analyzed separately for the base rate, not pooled), missingness, and lag; do not report cell-level recall/AUC from one site per cell. A small audit does not establish city-wide accuracy.

### 10.5 Predictive metrics

| Metric | Definition | Use | Caveat |
|---|---|---|---|
| Precision@K | Fraction of top-K predicted cells that are positive in the future window. | Operational prioritization. | Depends on K and base rate. |
| Recall@K | Fraction of future positive cells (or incidents) captured by top-K. | Coverage. | Define eligible vs all denominator; report both if relevant. |
| NDCG@K | Normalized discounted cumulative gain with relevance = future count or binary label. | Graded ranking quality. | Define gain and discount; report baseline. |
| Incident capture | Share of future reports captured by top-K. | Workload/impact proxy. | Not the same as positive-cell recall. |
| Lift@K | Precision@K / base rate. | Relative improvement. | Report base rate. |
| Brier score | Mean squared error of predicted probabilities. | Probabilistic forecasts. | Requires calibrated probabilities. |
| Log loss | Negative log-likelihood of predicted probabilities. | Probabilistic forecasts. | Sensitive to overconfidence. |
| Calibration slope/intercept | Regression of outcome on predicted probability. | Reliability. | Report with CI; needed for probability claims. |

**FACT:** Phase 3's temporal report used NDCG@K, Precision@K, Recall (eligible/all), and IncidentCapture, with chronological windows and selection on validation only (`research/reports/phase3_experimental_report.md:33-83`). These are useful precedents for definition style, not Chennai results.

### 10.6 Stability and robustness metrics

| Metric | Definition | Use |
|---|---|---|
| Native concentration by resolution | Equal-cell-weighted Gini (primary), land-area-weighted density Gini (sensitivity), top-share, and Lorenz on `S_land^(r)` / `S_active^(r)` at each resolution. | Native scale description; not a cell-level cross-resolution correlation; estimand must be labelled. |
| Common-support top-set overlap | Coverage- or area-matched top sets mapped to `S_common` parents; Jaccard/overlap with realized `K_r`. | Hotspot membership stability across scales. |
| Fixed-lattice correlation | Spearman/paired difference on pre-registered evaluation locations, using each resolution's native cell value. | Local-value scale comparison on a common evaluation support. |
| Hotspot centroid displacement | Distance between matched hotspot centroids across resolutions/origins. | Spatial shift. |
| Origin-shift Spearman/Jaccard | Same-resolution comparison of OS-X, OS-Y, OS-XY against the unshifted primary grid on overlapping land cells. | Directional grid-alignment sensitivity. |
| Mask-sensitivity Jaccard | Top-set overlap across land-fraction thresholds/GCC vs CMA. | Boundary sensitivity. |
| ARI / cluster Jaccard | Stability of DBSCAN partitions under subsampling/jitter; subsampling metrics are computed on shared record IDs. | DBSCAN stability; report adequacy and degenerate replicates. |
| CV fold SD/range and leave-one-fold-out selection | Variability and stability of held-out log-density across folds. | KDE selection stability. |
| Dual-universe delta | Change in counts/ranks/clusters between all-record and flagged-excluded. | Duplicate/burst sensitivity. |
| Scalar block-bootstrap CI width | Uncertainty interval for the equal-cell-weighted Gini (primary), land-area-weighted density Gini if bootstrapped separately, top-share, Spearman, or fixed-K precision/recall. | Precision reporting for scalar metrics only; Gini estimand and unique-block counts reported. |

### 10.7 Uncertainty: estimand and spatial block bootstrap

#### 10.7.1 What the bootstrap estimates

**REC:** Define the target of the block bootstrap precisely:

> The sampling variability of a **scalar summary** `theta` (for example, equal-cell-weighted Gini, land-area-weighted density Gini if separately declared, top-share, Spearman correlation, or precision@K with fixed K and deterministic ties) under a spatial superpopulation model in which the pre-specified contiguous blocks are exchangeable sampling units, holding the fitted model and its parameters fixed.

This is a **between-block sampling interval** for a scalar. It is not:

- a confidence interval for the city's true hotspot map;
- a measure of parameter-selection uncertainty;
- a measure of temporal variability or nonstationarity;
- a measure of geocoding or reporting error;
- a solution to all forms of spatial dependence.

**REC:** State the estimand and the fixed-fit assumption in the methods. Do not describe a block-bootstrap interval as "the uncertainty of the hotspot map."

#### 10.7.2 Resampling unit, frame, and duplicated blocks

**REC:**

- **Unit:** a pre-specified contiguous block (1 km x 1 km primary; GCC wards as a sensitivity) that partitions `S_land`. Blocks are the sampling units; cells are not independently resampled.
- **Frame:** the list of `B` blocks with their cells, counts, land area, exposure, and any model output. Report `B`; if `B` is small (for example, fewer than 30), the interval is unstable and must be reported as such or the block size reduced with justification.
- **Draw:** resample `B` blocks with replacement, `R = 1,000` replicates. Each replicate contains `B` block draws; let `U_r` be the number of distinct blocks represented in replicate `r` (the number of distinct block IDs among the `B` draws). Record `U_r` for every replicate and report the per-replicate values in the reproducibility table plus the distribution of `U_r` (min, median, mean, max); do not present `B` as the number of unique blocks in a replicate.
- **Duplicated blocks:** a block drawn more than once appears multiple times in the replicate. Do not de-duplicate; de-duplication would understate variance.
  - For aggregate count or ratio metrics (other than distributional Gini/Lorenz), sum counts and land areas over the drawn block occurrences (duplicates add mass).
  - For ratios and rates, compute the ratio from the summed numerator and summed denominator over occurrences, not by averaging block ratios.
  - For Gini and Lorenz, align the calculation with the declared estimand (Section 10.3):
    - **Primary equal-cell-weighted Gini/Lorenz:** build the replicate multiset by concatenating the cell records of every drawn block occurrence. If a block is drawn `k` times, each of its cells appears `k` times with weight 1. Compute `G_cell` (or the equal-cell Lorenz) on this multiset; do not de-duplicate cells and do not average block Ginis.
    - **Sensitivity land-area-weighted spatial Gini/Lorenz:** each drawn cell occurrence carries its land area `a_c` and density `d_c = x_c / a_c`; duplicate block occurrences contribute duplicate cells and duplicate area weights. Compute `G_area` (or the area-weighted Lorenz) on this weighted multiset using the Section 10.3 formula, with `M = sum a_c*d_c` over all occurrences. Do not de-duplicate or rescale duplicate occurrences back to a single copy.
  - State which Gini estimand is bootstrapped. If both are bootstrapped, report their intervals separately; never present an interval from one estimand as applying to the other.
  - For rankings, duplicated blocks create ties; use the deterministic tie policy or do not bootstrap that metric (Section 10.7.5).

**REC:** Report the exact duplicate-handling rule for every bootstrapped metric. A reader must be able to reproduce the replicate, including the multiset of cells/weights and the number of unique blocks `U_r` represented in each replicate.

#### 10.7.3 Fixed-fit versus full-pipeline bootstrap

**REC:** Use the **fixed-fit evaluation bootstrap** as the primary procedure:

1. Fit the KDE/DBSCAN surface once on the analysis data with the frozen parameters.
2. Resample blocks of evaluation units.
3. Recompute the scalar metric from the fixed surface on the resampled blocks. For Grid, hold `y_c` fixed; for KDE, hold the fitted cell expected counts `mu_c` fixed; for DBSCAN, hold `z_c` fixed. For Gini, this means fixed cell values (and fixed land areas in the sensitivity) are duplicated by block resampling, not refitted.
4. Report the interval as sampling variability of the evaluation units, conditional on the fitted model.

**REC (optional):** A **full-pipeline bootstrap** re-runs parameter selection (KDE CV, DBSCAN diagnostics) inside every replicate. It is expensive, can be unstable when a replicate selects a different parameter, and conflates selection and sampling variability. If run, report it separately and do not mix its intervals with the fixed-fit intervals. Do not claim the fixed-fit interval includes parameter uncertainty.

#### 10.7.4 Interval calculation

**REC:**

- Use the percentile interval: the 2.5th and 97.5th percentiles of the `R` replicate values.
- Report `B`, `R`, the point estimate, the interval, the number of degenerate replicates (zero denominator, no clusters, all zero), the per-replicate unique-block counts `U_r`, and their distribution (min, median, mean, max). For Gini, state the estimand and the duplicate-cell/weight rule.
- For a bounded or skewed metric, do not substitute a normal approximation `theta +/- 1.96 * SE`; use the percentile interval and say so.
- If more than 5% of replicates are degenerate, do not report an interval; report the instability.
- Do not convert the interval into a p-value or a "statistically significant" claim.

#### 10.7.5 Top-K and other set-valued metrics

**REC:** Do **not** attach a bootstrap confidence interval to top-K membership, Jaccard, overlap counts, or other set-valued metrics as a primary result. Duplicated blocks create ties, membership changes discontinuously, and a percentile interval over Jaccard is not a confidence interval for a stable set.

**REC:** Report top-K overlap and Jaccard descriptively, with:

- the deterministic tie policy (Section 3.7);
- the tie-sensitivity range;
- the realized `K` and the support;
- a statement that the value is a descriptive overlap, not an accuracy estimate.

**REC:** If an uncertainty statement is required for a top-K question, define a scalar first, for example:

- the share of reports captured by the top-K set (`top-K share`);
- precision@K or recall@K with fixed `K` and deterministic ties;
- the expected rank of a pre-specified location.

Bootstrap that scalar and label the result as a **stability interval under block resampling**, not as a confidence interval for membership. Do not claim that a Jaccard difference is "significant."

#### 10.7.6 What the bootstrap does not solve

**REC:** State the limitations explicitly:

- It captures between-block variability at the chosen block size, not within-block dependence.
- It does not capture long-range dependence, temporal dependence, or nonstationarity.
- It does not include parameter-selection uncertainty unless the full-pipeline bootstrap is run.
- It does not include geocoding, reporting, or measurement error.
- It is sensitive to the block size and the number of blocks; report 1 km vs ward sensitivity and the unique-block count distribution.
- Duplicated blocks make the replicate a multiset with fewer unique blocks than draws; the interval is conditional on that resampling design and does not convert a cell-weighted Gini into a land-area-weighted estimand or vice versa.
- It is not a substitute for external validation or for a sensitivity analysis over parameters and resolutions.

**REC:** Combine the interval with fold variability, parameter surfaces, MAUP, and dual-universe results. Do not present a single interval as "the uncertainty" of the study.

#### 10.7.7 Block size

**REC:** Justify the block size from the estimated spatial-autocorrelation range (Moran's I or a semivariogram) or from policy units (wards), not from convenience. Report the interval under the primary block size and at least one alternative (for example, 2 km or wards). If the conclusion changes, report the sensitivity and do not claim a precise interval.

**REC:** If the design cannot support a defensible block bootstrap (too few blocks, unstable blocks, or no clear dependence structure), state the limitation and report the metric as descriptive without a confidence interval. Do not invent a resampling scheme to fill the gap.

### 10.8 Metrics to avoid or restrict

| Avoid | Why | Alternative |
|---|---|---|
| Raw Pearson on the full zero-inflated rectangle as the sole agreement metric. | Dominated by structural zeros and high-count cells. | Spearman on `S_active`; top-set overlap; report both. |
| Raw cell-level correlation across 250/500/1,000 m. | Different cell counts and supports; not paired observations. | Common-support aggregation and coverage/area-matched top sets (Section 4.5). |
| Gini on min-max scores over all cells. | Measures frame emptiness and normalization, not inequality. | Equal-cell-weighted Gini on raw counts over `S_land` and `S_active` (land-area-weighted density Gini separately as sensitivity); report zero fraction. |
| Cell-level p-values or naive CIs. | Spatial dependence; cells are not independent. | Block bootstrap for scalars; descriptive summaries otherwise. |
| Bootstrap CI on top-K membership or Jaccard. | Set-valued, tie-sensitive, duplicated blocks create unstable sets. | Descriptive overlap + tie sensitivity; bootstrap a scalar (top-share, precision@K). |
| Comparing `f_h` with `y_c`. | `f_h` is a density; `y_c` is a count. | Compare `mu_c` with `y_c` in count units. |
| R-squared on spatial surfaces as validation. | Measures fit to the same data; not accuracy. | External validation metrics. |
| "Accuracy" without ground truth. | Agreement is not accuracy. | Call it agreement; obtain validation. |
| Raw cluster count vs grid cell count. | Different objects. | Compare cluster polygons to grid hotspots descriptively. |
| Selecting DBSCAN by maximum `n_clusters`. | Rewards fragmentation. | Stability/chaining selection rule. |
| Jaccard without tie policy. | Result can change materially with ties. | Deterministic tie policy + sensitivity. |
| "Correlation = validation." | Internal consistency only. | External criterion. |
| Reporting only the best parameter configuration. | Selective reporting; hides sensitivity. | Full surface + selected configuration. |

### 10.9 Minimum metric set for the paper

| Paper element | Minimum metrics |
|---|---|
| Data/frame description | Records, accepted/rejected, active cells, zero fraction, land area, partial cells, excluded water/outside points. |
| Descriptive concentration | Counts/densities, equal-cell-weighted Gini (primary) and land-area-weighted density Gini (sensitivity) on `S_land` and `S_active`, top-share, Moran's I, native maps per resolution. |
| Cross-method comparison | Spearman on `S_active`, top-set overlap with tie sensitivity, Grid `y_c` vs KDE `mu_c` CCC/Bland-Altman; DBSCAN subset and cluster-polygon overlap labelled descriptive. |
| Resolution comparison | Native results per resolution; aggregation identity; coverage/area-matched top sets on `S_common`; fixed-lattice correlation if used. |
| KDE diagnostics | Kernel and notation, `q_h` normalization, `integral_D lambda_h / N_train`, `sum_c mu_c / N_train`, buffer leakage, full CV table, fold stability. |
| Parameter sensitivity | Full KDE CV table; DBSCAN surface with noise/footprint/stability; selected parameters; pre-declared vs data-frozen values. |
| Spatial robustness | MAUP native + common support; OS-X/OS-Y/OS-XY; mask table; scalar block-bootstrap CIs; dual-universe table. |
| Temporal/predictive (if claimed) | Precision@K, recall@K, NDCG@K, incident capture, lift, calibration; baseline comparison; test CIs. |
| Validation (if claimed) | Site-level weighted precision@K/recall/AUC/lift where estimable and/or kappa/correlation, with CIs; audit sampling, observation geometry, missingness, and lag. |

---

## 11. Risks and limitations

### 11.1 Scientific risks

| Risk | Why it matters | Mitigation | Residual |
|---|---|---|---|
| Reporting bias | Complaints measure reporting/access, not waste generation. | Exposure normalization; independent validation; explicit "reports" language. | Cannot be eliminated; may remain large. |
| No ground truth | Agreement cannot establish accuracy. | Manual audit or independent collection data; otherwise descriptive-only claims. | If data unavailable, accuracy remains unassessed. |
| Parameter sensitivity | KDE/DBSCAN outputs change materially with parameters. | Pre-registered grids, full surfaces, stability, sensitivity. | Some sensitivity always remains; report it. |
| MAUP | Rankings can change with resolution/origin. | Fixed origin, nested grids, origin shift, ward comparison. | Scale dependence may be intrinsic. |
| Spatial dependence | Cells are not independent; naive inference invalid. | Block bootstrap, Moran's I, block-level summaries. | Block size choice affects intervals. |
| Multiple comparisons | Many metrics/parameters can produce false positives. | Pre-specify primary; label exploratory; report surfaces. | Exploratory findings remain exploratory. |
| Temporal nonstationarity | Patterns may change with season/policy. | Rolling windows, seasonality, temporal validation. | Future changes cannot be fully anticipated. |
| Construct validity | Grid/KDE/DBSCAN are not independent measurements. | Output contract; no agreement-as-accuracy; external validation. | Internal consistency claims remain limited. |

### 11.2 Data and geographic risks

| Risk | Why it matters | Mitigation | Residual |
|---|---|---|---|
| Data access/licence | Chennai data may not be available at required granularity. | Early requests; written agreements; alternative sources; stop rules. | May limit scope to descriptive. |
| Geocoding precision | Coarse/centroid geocoding can make 250/500 m grids spurious. | Precision audit; resolution choice; jitter sensitivity; ward-level fallback. | Positional error cannot be fully corrected. |
| Boundary version | Ward boundaries and city limits change. | Versioned boundary; fixed frame version; document date. | Historical comparability may break. |
| Mask errors | Water/land misclassification distorts density/top-K. | Authoritative layers; cross-check; manual boundary sample; sensitivity. | Some edge error remains. |
| Coastal effects | KDE disperses into sea; edge attenuation. | Land mask; guard area; boundary correction; coastal/interior sensitivity. | Edge correction is approximate. |
| Seasonality/monsoon | Spatial patterns may shift between dry and monsoon periods. | Full-year coverage; season stratification; temporal validation. | Short extracts limit seasonality analysis. |
| Informal settlements | Formal geocoding may be sparse; reporting may be low. | Field validation; alternative sources; uncertainty; avoid over-interpretation. | Under-representation may persist. |
| Road-network structure | Euclidean distance may not reflect access. | Network-distance sensitivity; road-segment aggregation. | Requires reliable road layer. |
| Category mix | Different complaint types may have different spatial processes. | Stratify or justify pooling; report category mix. | Pooled results may hide differences. |
| Small numbers | Sparse cells produce unstable rates. | Minimum-count rules; CIs; pooling; avoid fine-grid claims. | Sparse areas remain uncertain. |

### 11.3 Operational, ethical, and governance risks

| Risk | Why it matters | Mitigation |
|---|---|---|
| Privacy/PII | Complaint records may contain personal information. | Aggregate; de-identify; secure storage; access control; ethics review. |
| Stigmatization | Hotspot maps may label neighbourhoods or informal settlements negatively. | Careful communication; context; no punitive use without validation; community engagement. |
| Enforcement misuse | Candidate hotspots could be used for enforcement rather than services. | State use boundaries; focus on collection/service planning; avoid individual-level data. |
| Field safety | Manual audits may involve unsafe locations. | Safety protocol; training; permissions; paired visits. |
| Overclaiming | "Validated," "predictive," "production-ready" language can mislead. | Claim gates; claim audit; limitations section. |
| Data drift | Reporting systems and city boundaries change. | Versioning; monitoring; revalidation; refresh policy. |
| Vendor/licence | Boundary/imagery/road data may have restrictive licences. | Licence register; attribution; no unauthorized redistribution. |

### 11.4 Timeline and resource risks

| Risk | Why it matters | Mitigation |
|---|---|---|
| Data access delay | Blocks all empirical work. | Start requests early; parallelize protocol/software work; set stop date. |
| Boundary/mask acquisition delay | Blocks fixed frame. | Use provisional geometry only for planning, never for results; prioritize official layers. |
| Field audit capacity | Limits validation sample. | Partner with local team; reduce sample; use municipal data first. |
| Compute/time for CV/stability | Large grids/folds can be slow. | Precompute, use vectorized kernels, limit candidates to pre-registered grid; do not expand sweep. |
| Scope creep | More algorithms/metrics delay defensible core. | Minimum experiment list; optional extensions gated. |
| Team capacity | Limited research timeline. | Sequential gates; stop rules; prioritize C1-C3/H1-H5 and external validation. |

### 11.5 Risk register summary

| ID | Risk | Likelihood | Impact | Primary mitigation | Gate |
|---|---|---|---|---|---|
| R1 | No independent validation data | High | High | Early request; manual audit; descriptive-only fallback. | G6 |
| R2 | Coarse geocoding | Medium | High | Precision audit; resolution choice; ward fallback. | G2 |
| R3 | Reporting bias | High | High | Exposure normalization; independent data; wording. | G2/G6 |
| R4 | Parameter instability | High | Medium | Pre-registered surfaces; stability; sensitivity. | G4/G5 |
| R5 | Boundary/mask error | Medium | High | Authoritative layers; cross-check; sensitivity. | G1 |
| R6 | Data access/licence | High | High | Early agreements; alternatives; stop rules. | G0 |
| R7 | Overclaiming | Medium | High | Claim gates; review checklist; limitations. | G7 |
| R8 | Timeline slip | Medium | Medium | Minimum experiment; parallel work; gates. | All |
| R9 | Spatial leakage | Medium | High | Buffered spatial CV; fold audit. | G4 |
| R10 | Silent point loss | Low after fix | High | Conservation tests; out-of-bounds log. | G3 |
| R11 | Raw cross-resolution correlation | Medium | High | Common-support aggregation; coverage/area-matched top sets. | G5 |
| R12 | Bootstrap overreach (top-K CI) | Medium | High | Bootstrap scalars only; top-K descriptive with tie sensitivity. | G5 |
| R13 | Manual-audit sampling bias | Medium | High | Stratified frame, Comparison group, blinding, missingness bounds. | G6 |
| R14 | KDE normalization error | Medium | High | `q_h` check; `integral_D lambda / N_train` and `sum_c mu_c / N_train`. | G3 |

### 11.6 Limitations that cannot be eliminated

- Complaints are a reporting signal, not a direct measure of waste generation or collection need.
- Even a good land mask and geocoding have positional error.
- Spatial validation always depends on the chosen blocks, buffer, and scale.
- A finite study window cannot capture all seasonal or policy variation.
- An observational spatial analysis cannot establish causation.
- No method comparison can substitute for independent ground truth.
- Cross-resolution comparisons are limited to the declared common support; native maps at different resolutions are not cell-comparable.
- The block bootstrap captures between-block sampling variability at the chosen block size, not all spatial dependence, temporal dependence, or parameter uncertainty.
- KDE intensity, probability density, and expected count are distinct; the normalization check is a numerical check, not a validation of the model.
- A small manual audit estimates the sampled strata and time window; it does not establish city-wide accuracy.
- The protocol itself is proposed; its performance on Chennai is unknown until executed.

---

## 12. Prioritized implementation roadmap

### 12.1 Prioritization logic

**REC:** Prioritize in this order:

1. **Correctness and governance** before any result: data permission, CRS, boundary, mask, fixed frame, conservation, duplicate policy.
2. **Critical audit fixes** before any comparative claim: C1 (reframe), C2 (spatial CV), C3 (common support).
3. **High audit fixes** before any hotspot claim: H1 (dual universe), H2 (DBSCAN robustness), H4 (land mask), H5 (fixed bounds), and H3 (validation or descriptive-only).
4. **Medium design requirements** before any scale/precision claim: M1 (MAUP), M2 (ties), M3 (uncertainty).
5. **Optional extensions** only after the core is complete and defensible.

The goal is a defensible descriptive and, if validation data exist, validated study, not a maximal algorithm portfolio.

### 12.2 Essential before Chennai experiments

| ID | Work | Why it blocks experiments | Deliverable | Gate |
|---|---|---|---|---|
| E0.1 | Data-sharing permission, ethics/privacy review, provenance agreement. | Cannot process data without it. | Signed approval/provenance record. | G0 |
| E0.2 | Boundary and land/water mask request; licence record. | Fixed frame cannot be built without authoritative geometry. | Versioned boundary/mask request and metadata. | G1 |
| E0.3 | EPSG:32644 validation over full extent. | Wrong CRS invalidates all distances/areas. | CRS validation report with residuals and scale factors. | G1 |
| E0.4 | Fixed origin/extent and stable cell ID specification. | Prevents MAUP artifacts and ID instability. | Frame spec and nesting test. | G1 |
| E0.5 | Software correctness fixes: fixed bounds, spatial CV, tie policy, config-driven labels, subset documentation. | Otherwise the pipeline repeats C1/C2/C3/H5. | Test report and code review. | G3 |
| E0.6 | Data-quality audit plan, duplicate/burst policy, and the resolution decision rule. | Determines the analysis universe and the primary resolution. | Pre-registered quality plan, duplicate policy, and resolution decision table. | G2 |
| E0.7 | Pre-registration of hypotheses, primary metrics, support, K, parameter grids, common-support comparison, Gini estimand, bootstrap estimand and unique-block reporting, site-level manual-audit estimand, and stop rules. | Prevents post-hoc selection and invalid comparisons. | Signed pre-registration document. | G4 |

**REC:** E0.1-E0.7 can run partly in parallel. E0.1 and E0.2 are the long-lead items; start them first. Software/protocol work (E0.5, E0.6, E0.7) can proceed while data access is pending, but no Chennai result may be produced until G0-G2 pass.

### 12.3 Essential before conference submission

| ID | Work | Audit link | Deliverable |
|---|---|---|---|
| C1 | Reframe Grid/KDE/DBSCAN as representations, not independent validators; document `z_c <= y_c`; compare DBSCAN at polygon level. | C1 | Methods/limitations text; output contract. |
| C2 | Buffered spatially blocked KDE CV with explicit density/intensity/expected-count definitions, normalization check, leakage control, fold stability, config-driven labels. | C2 | CV table; normalization and leakage report; selection report; sensitivity. |
| C3 | Common land/active support; units; zero treatment; equal-cell-weighted Gini primary and land-area-weighted density Gini sensitivity on land/active; tie policy; scalar uncertainty. | C3 | Metric tables with support/unit/estimand columns. |
| H1 | All-record vs flagged-excluded dual-universe results. | H1 | Dual-universe table with deltas. |
| H2 | k-distance, 12-config DBSCAN surface, chaining/footprint/stability (shared-ID ARI, adequacy, degenerate handling), pre-declared/data-frozen selection rule. | H2 | DBSCAN surface and stability report. |
| H4 | Land mask, coastal/edge treatment, water exclusion, edge attenuation, normalization. | H4 | Mask/edge report. |
| H5 | Conservation tests and out-of-bounds logging. | H5 | Test report; run manifest. |
| M1 | Native 250/500/1,000 m results; exact common-support aggregation; coverage/area-matched top sets; OS-X/OS-Y/OS-XY; ward comparison; resolution decision table. | M1 | MAUP native + common-support tables; origin table; resolution justification. |
| M2 | Deterministic top-K; tie sensitivity; no bootstrap CI on set-valued overlap. | M2 | Tie diagnostics. |
| M3 | Fixed-fit scalar block bootstrap; Gini estimand alignment; per-replicate unique-block reporting; block-size sensitivity; explicit limitations. | M3 | Scalar CI table with Gini estimand and `U_r` reporting; descriptive top-set overlap. |
| H3 | External validation or stratified site-level manual audit with observation geometry and site-level estimand; otherwise descriptive-only claim boundary. | H3 | Validation report or explicit limitation. |
| Reproducibility | Chennai runner, manifest, fixed seeds, environment record. | M6 | Reproduction package. |
| Claim audit | Every paper sentence mapped to evidence and permitted/prohibited list. | L5 | Claim checklist. |

**REC:** If H3 cannot be completed, the paper may still be submitted as a descriptive methods/benchmark paper, but it must remove accuracy/validation/prediction language and state the limitation prominently. A paper that claims validated hotspots without H3 should not be submitted.

### 12.4 Optional research extensions

| Extension | Value | Cost/risk | Recommendation |
|---|---|---|---|
| HDBSCAN/OPTICS sensitivity | Tests density-method dependence. | Moderate; adds comparison surface. | Optional after core; label exploratory. |
| Network-constrained KDE/DBSCAN | Better reflects road access. | Requires reliable road network and more code. | Optional; useful for Chennai's road structure. |
| Bayesian hierarchical spatiotemporal model | Propagates uncertainty; handles small numbers. | High complexity; requires expertise. | Optional; not needed for minimum paper. |
| Additional cities | External validity. | Data access and time. | Optional after Chennai core. |
| Street-imagery validation | Independent outcome at scale. | Licence/coverage/interpretation. | Optional; strong if available. |
| Finer 100 m grid | Local detail. | Geocoding precision likely insufficient. | Not recommended unless precision audit supports it. |
| Seasonal/monsoon deep dive | Temporal validity. | Requires full-year data. | Optional; valuable if data cover a year. |
| Interactive dashboard | Dissemination. | Engineering time; risk of overclaiming. | Optional after validation; label uncertainty. |

### 12.5 Not recommended

| Not recommended | Reason |
|---|---|
| Exhaustive hyperparameter sweeps (hundreds/thousands of configs). | Multiple-comparison noise; time; does not add validity beyond a pre-registered grid. |
| Deep learning on complaint points without labels. | No ground truth; high overfitting risk; not interpretable for the claim. |
| Causal claims from observational hotspots. | No identification strategy; confounding by reporting/exposure. |
| Cell-level p-values or naive CIs. | Spatial dependence invalidates independence assumptions. |
| Reusing NYC eps=300 m, min=10, h=500 m. | Different geography, reporting, and data; audit shows parameter sensitivity. |
| Selecting resolution/parameters after seeing the hotspot pattern. | Post-hoc selection; invalidates inference. |
| Acquiring data without permission or ethics review. | Legal/ethical violation; irreproducible. |
| Production-readiness claims. | No operational evaluation, integration, or monitoring. |
| Adding methods solely to increase the method count. | Increases comparison surface without validity; C1 problem worsens. |
| Treating complaint counts as waste generation. | Reporting bias; construct invalid. |
| Treating DBSCAN noise as non-hotspots. | Noise is algorithm-relative. |
| Reporting only the "best" parameter configuration. | Selective reporting; hides sensitivity. |
| Correlating native cells across 250/500/1,000 m. | Different counts and supports; invalid pairing. Use common-support aggregation. |
| Treating KDE `f_h` as a count or multiplying by `N_train` twice. | Conflates density, intensity, and expected count. Use `mu_c`. |
| Reporting a top-K Jaccard bootstrap CI as a confidence interval. | Set-valued and tie-sensitive; block resampling creates unstable sets. |

### 12.6 Sequential plan

Timeline is illustrative and assumes data access is obtained early. It is not a promise; gates control progression.

| Phase | Weeks | Work | Output | Gate |
|---|---:|---|---|---|
| 0. Governance and long-lead data | 1-3 | Data/ethics approvals; boundary/mask requests; licence register; pre-registration draft. | Approvals; request log; draft protocol. | G0 start |
| 1. Geographic foundation | 3-5 | EPSG:32644 validation; fixed frame; land/water mask; cell IDs; geocoding precision `sigma_geo`. | CRS/frame/mask spec; precision report. | G1 |
| 2. Data quality | 5-7 | Schema/coordinate validation; duplicate/burst audit; ward match; temporal/spatial coverage; dual-universe definition; resolution decision table. | Quality report; inclusion log; duplicate policy; resolution decision. | G2 |
| 3. Implementation | 7-9 | Grid/KDE/DBSCAN per contract; unit/synthetic tests; conservation; tie; spatial CV separation; common-support aggregation; KDE normalization. | Tested pipeline; test report. | G3 |
| 4. Parameter selection | 9-11 | KDE blocked CV; DBSCAN k-distance/surface/stability; pre-declared vs data-frozen values; freeze record. | CV/surface tables; freeze record. | G4 |
| 5. Spatial robustness | 11-13 | Native + common-support MAUP; OS-X/OS-Y/OS-XY; mask; parameter sensitivity; fixed-fit scalar bootstrap; Moran's I; dual universe. | Robustness/scalar CI tables. | G5 |
| 6. Temporal evaluation | 13-15 | Chronological windows; persistence/change; seasonality; dual-universe temporal deltas. | Temporal report. | Coverage gate |
| 7. Emerging hotspots | 15-17 | Pre-defined emergence; rolling/spatial holdout; baselines; calibration. | Predictive report. | Predictive gate |
| 8. External validation | 15-18 | Independent collection data or stratified manual audit with design weights, blinding, kappa, missingness bounds; accuracy CIs. | Validation report; audit report. | G6 |
| 9. Integration and claims | 18-20 | App mapping; monitoring; claim audit; reproducibility package. | Integration spec; paper claims. | G7 |

**Critical path:** G0 -> boundary/mask -> G1 -> data quality -> G3 -> G4 -> G5 -> G6/G7. Field audit (Phase 8) should start early enough to finish by week 18; if it cannot, the paper is descriptive-only.

### 12.7 Deliverables checklist

- [ ] Data-sharing/ethics approval and provenance record.
- [ ] Versioned GCC boundary, wards, and land/water mask.
- [ ] EPSG:32644 validation report.
- [ ] Fixed frame, origin, extent, and stable cell ID specification.
- [ ] Data-quality report with inclusion/exclusion log, `sigma_geo`, and the resolution decision table.
- [ ] Duplicate/burst policy and dual-universe definition.
- [ ] Pre-registration document with common-support comparison, Gini estimand, bootstrap estimand and unique-block reporting, and site-level audit estimand.
- [ ] Tested implementation with correctness/synthetic tests, including KDE normalization and aggregation identity.
- [ ] KDE blocked-CV table, normalization/leakage report, and selected bandwidth.
- [ ] DBSCAN k-distance, surface, stability, and freeze report.
- [ ] MAUP native + common-support, OS-X/OS-Y/OS-XY, and mask sensitivity tables.
- [ ] Scalar block-bootstrap CI table; descriptive top-set overlap with tie sensitivity.
- [ ] Temporal/predictive report (if claimed).
- [ ] External validation report or stratified site-level manual-audit report with observation geometry, weights, kappa, missingness, and lag (if claimed).
- [ ] Claim audit and limitations section.
- [ ] Reproducibility manifest and runner.
- [ ] Integration specification (if integrated).

### 12.8 Decision points and stop rules

| Decision point | Condition | Action |
|---|---|---|
| Data access by week 4 | No permission/boundary/mask in hand. | Descope or delay; do not use unofficial data for results. |
| Frame validation | EPSG:32644 distortion or boundary topology fails. | Re-evaluate CRS/frame; do not proceed with a broken frame. |
| Geocoding precision | A candidate resolution `R` has `R < 4 * sigma_geo`. | Apply the Section 8.5 rule: drop that candidate, coarsen, or use ward-level analysis; report the decision. |
| KDE normalization | Full-domain `integral_D lambda_h / N_train` or full-domain `sum_c mu_c / N_train` differs materially from 1. | Stop; fix `q_h` or cell integration; do not compare `mu_c` with `y_c` until fixed. |
| KDE CV | Surface flat/monotonic/unstable. | Report sensitivity; no "optimal" claim; choose scale by policy justification. |
| DBSCAN | No stable, non-chained configuration. | Report as descriptive diagnostic; do not claim cluster hotspots. |
| MAUP | Native rankings unstable or common-support top sets disagree. | Report resolution dependence; no scale-free claim; do not substitute a raw cross-resolution correlation. |
| Bootstrap | Too few blocks or >5% degenerate replicates. | Report the metric descriptively without a CI; do not invent a resampling scheme. |
| Validation | No independent data/audit by week 18, or >20% missing in a stratum. | Descriptive-only paper or unreliable-stratum label; remove accuracy/validation/prediction claims. |
| Claims | Any sentence lacks an evidence link. | Remove or downgrade the claim. |

---

## 13. Claims that future research may and may not make

### 13.1 Claims ladder

| Level | Claim type | Minimum evidence | Allowed scope |
|---|---|---|---|
| 1 | **Method/framework** | Specification, implementation, tests, reproducibility. | "We specify/implement a framework..." |
| 2 | **Descriptive** | Quality-audited data, fixed support, parameters, support/units, uncertainty. | "Reports are concentrated..."; "the pattern is sensitive to..." |
| 3 | **Comparative (agreement)** | Common support, units, tie policy, full surfaces, CIs. | "Grid and KDE expected counts are correlated..."; "this is descriptive, not accuracy." |
| 4 | **Validated** | Independent outcome or manual audit; pre-registered; CIs. | "Against independent data, precision@K was..." |
| 5 | **Predictive** | Chronological/spatial holdout; baselines; calibration; CIs. | "In held-out windows, the score achieved..." |
| 6 | **Operational** | Integration testing, monitoring, drift, governance. | "The system displays..." (not a scientific validation claim) |

### 13.2 Permitted claims (with evidence requirements)

| Claim | Evidence required | Permitted wording | Status |
|---|---|---|---|
| Framework specification | This protocol; implementation tests; versioned config. | "We specify a fixed-origin, land-masked spatial evaluation framework for Chennai using a common cell support and explicit method-output contracts." | **REC**; not yet implemented. |
| Descriptive concentration | Stage 1-2 quality/frame; Stage 5 scalar CIs; support stated. | "Over [period], reports were concentrated in [K] land cells; the equal-cell-weighted Gini on land cells was [value] (95% block-bootstrap CI [..]), with [x]% sampling-zero land cells; the land-area-weighted density Gini was [value] (sensitivity)." | Permitted only after Chennai results exist. |
| Cross-method comparison | Common support/units; full parameter surfaces; tie policy; `mu_c` vs `y_c`. | "Under pre-registered parameters, Grid counts and KDE expected counts had Spearman [value] on active land cells (CI where defined); this is a descriptive comparison of two representations, not an accuracy assessment." | Permitted only after results. |
| Resolution comparison | Native results per resolution; common-support aggregation; coverage/area-matched top sets. | "Native equal-cell-weighted Gini was [..] at 250 m and [..] at 1,000 m; coverage-matched top sets mapped to the 1,000 m support had Jaccard [..]. The result is [scale-stable/resolution-sensitive] by the pre-registered rule." | Permitted only after results. |
| DBSCAN description | k-distance; parameter surface; stability; footprint. | "At eps=[..] m and min_samples=[..], DBSCAN produced [n] clusters with [x]% noise; the largest cluster covered [area] km2. These are parameter-specific density-connected components, not a count of true hotspots." | Permitted only after results. |
| Parameter sensitivity | KDE CV table; DBSCAN surface; MAUP/origin/mask tables. | "Across [range] the comparison metric ranged from [..] to [..]; the result is sensitive to [bandwidth/resolution/eps]." | Permitted only after results. |
| Duplicate/burst sensitivity | Dual-universe results; duplicate audit. | "Excluding [n] flagged burst candidates changed the top cell from [..] to [..] reports (rank [..]); the flags are candidates, not confirmed duplicates." | Permitted only after results. |
| Validation accuracy | Independent collection/audit; pre-registered; CIs; inter-rater agreement. | "Against [independent source] over [period/support], audited sites in top-K cells had site-level precision@K [..] (95% CI [..]) compared with a site-level base rate of [..]; this is a site-level estimate, not cell-level or city-wide accuracy." | Permitted only if G6 passes. |
| Forecast skill | Held-out time/space; baselines; calibration. | "In held-out [windows/areas], the score achieved [metric] (95% CI [..]) compared with [baseline]." | Permitted only if predictive gate passes. |
| Limitations | Data audit; sensitivity; validation status. | "This is an observational study of complaint reports; it does not measure waste generation, establish causation, or validate hotspots outside the stated support and period." | Mandatory in the paper. |

### 13.3 Prohibited claims

| Prohibited claim | Why it is not permitted |
|---|---|
| "Grid, KDE, and DBSCAN independently confirm/validate the same hotspots." | They are transformations of the same complaint points; Grid/DBSCAN are nested. |
| "Jaccard@20 = [value] or Pearson = [value] validates the methods." | Metrics measure internal consistency, not accuracy against ground truth. |
| "The KDE bandwidth is optimal." | CV selects for a criterion on a validation design; bandwidth is a scale choice, not a truth; random CV in NYC was invalid. |
| "KDE results are robust to bandwidth." | NYC Grid/KDE Pearson ranged 0.632-0.960 and Jaccard@20 0.053-0.600 across bandwidths; Chennai must test. |
| "Results are robust across spatial scales." | Requires native-resolution results plus the fixed-origin common-support MAUP experiment; NYC grids were not nested. |
| "The correlation between native 250 m and 1,000 m cells is [value], so scale does not matter." | Native cells have different counts and supports; the correlation is not a scale statistic. Use `S_common` aggregation and matched top sets. |
| "KDE density is the expected count." | `f_h` is a probability density; `lambda_h` is an intensity; `mu_c` is the expected count. Only `mu_c` is comparable with `y_c`. |
| "The KDE surface is normalized because we padded the frame." | Padding is not a boundary correction. Report `q_h`, `integral_D lambda_h / N_train`, and `sum_c mu_c / N_train`. |
| "The block-bootstrap CI covers the top-K hotspot set." | Bootstrap intervals are for scalar metrics; top-K membership/Jaccard are set-valued and tie-sensitive. |
| "A small manual audit proves the city-wide hotspot map is accurate." | The audit samples strata and a time window; it does not establish city-wide accuracy. |
| "A single site observation establishes the cell's waste status or validates a cluster polygon." | One site observation is site-level at the visit time; it does not represent the whole cell, other streets, or a polygon. |
| "Gini 0.887 demonstrates reporting inequality." | The full-frame equal-cell-weighted score Gini was dominated by 77.77% structural zeros; the active-cell equal-cell-weighted Gini was 0.491. Chennai must report support, estimand, and zero fraction. |
| "DBSCAN found [n] true hotspots; noise points are non-hotspots." | Cluster count is parameter-dependent (19-462 in NYC); noise is algorithm-relative. |
| "Hotspots predict waste generation." | Complaints measure reporting, not generation; requires independent validation and predictive design. |
| "The analysis shows a causal effect of [location/policy]." | Observational spatial data; no identification strategy; confounding. |
| "The system is production-ready / validated for deployment." | No operational evaluation, integration, monitoring, or external validation. |
| "The NYC parameters/results transfer to Chennai." | NYC is a preliminary benchmark; parameters and reporting context differ; audit H1-H5. |
| "Complaint concentration proves Chennai's waste problem." | Reporting bias; complaints are one signal; needs exposure and independent evidence. |
| "The method works in real time." | No latency/streaming evaluation; research batch design. |
| "The results generalize to India / other Indian cities." | Single-city, single-extract design; no multi-city validation. |
| "Statistically significant" based on cell-level p-values. | Spatial dependence; naive tests are invalid. |
| "Validated hotspots" without independent validation. | Agreement is not accuracy; H3. |
| "The extract is a complete census." | NYC was the latest 10,000 records; Chennai must document whether its extract is complete. |
| "Cell-level accuracy" when validation is ward-level. | Granularity mismatch; accuracy claim cannot exceed validation resolution. |
| "The manual field audit has been completed" (when it has not). | The audit is proposed only; no fieldwork was performed for this protocol. |
| "Phase 4 has started" or "Phase 2 is production-ready." | Out of scope; no Phase 4 work performed. |

### 13.4 Safe abstract template

> "We present a [pre-registered] spatial methodology for Chennai waste reports using a fixed-origin, land-masked grid, Gaussian kernel density estimation, and DBSCAN. We report descriptive concentration and its sensitivity to resolution, bandwidth, and density parameters. [If validation was performed: Against an independent [source], candidate hotspots achieved [metric] (95% CI [..]); if not, state that accuracy was not assessed.] [If prediction was performed: In held-out [windows/areas], the score achieved [metric] relative to [baseline].] We do not interpret complaint concentration as waste generation, causal evidence, or a validated city-wide hotspot map."

**REC:** Use this template only after the bracketed results exist. Do not fill placeholders with NYC values.

### 13.5 Claim review checklist

Before submission, every quantitative sentence must pass:

- [ ] Mode is labelled: descriptive, comparative, validated, predictive, or operational.
- [ ] Support is stated: `S_land`, `S_active`, `S_eligible`, `S_common`, or validation sample.
- [ ] Units are stated: count, density, intensity, exposure rate, score, or expected count.
- [ ] KDE notation is correct: `f_h` is density, `lambda_h` is intensity, `mu_c` is expected count; no double multiplication by `N_train`.
- [ ] Normalization is reported: full-domain `integral_D lambda_h / N_train` and full-domain `sum_c mu_c / N_train`, plus the `S_land` fraction and excluded partial-cell mass.
- [ ] Cross-resolution claims use `S_common` aggregation and matched top sets, not native cell correlations.
- [ ] Parameters are stated: resolution, KDE bandwidth/kernel, DBSCAN eps/min_samples, K, tie policy.
- [ ] Uncertainty is reported only for scalar metrics; top-K overlap is descriptive with tie sensitivity.
- [ ] No agreement metric is described as validation or accuracy.
- [ ] No accuracy/forecast claim without G6/predictive gate.
- [ ] Manual-audit claims state the site-level unit and observation geometry, sampling, missingness, lag, and that cell-level or city-wide accuracy is not established.
- [ ] Every Gini value names its estimand (equal-cell-weighted primary or land-area-weighted density sensitivity) and support.
- [ ] No causal language.
- [ ] No production-readiness language.
- [ ] NYC results are not presented as Chennai results.
- [ ] Limitations include reporting bias, spatial dependence, parameter sensitivity, resolution dependence, and validation status.
- [ ] Data, boundary, mask, code, and analysis-plan versions are cited.

---

## Appendix A. Pre-registration checklist

**REC:** Complete and date this checklist before examining confirmatory Chennai results.

| Item | Specification to record |
|---|---|
| Study question | Descriptive concentration, hotspot identification, or predictive evaluation? |
| Primary universe | All records or duplicate-flagged-excluded; rationale; both will be reported. |
| Duplicate/burst rule | Window, grouping, anchor selection, manual audit plan. |
| Study boundary | GCC version/date; CMA secondary or not. |
| Land/water mask | Source, version, land-fraction threshold, sensitivity thresholds. |
| CRS | EPSG:32644; validation plan; legacy datum handling. |
| Fixed frame | Origin, extent, buffer, version, cell ID format. |
| Resolutions | Provisional candidates 250/500/1,000 m; the Section 8.5 rule, `sigma_geo`, density thresholds, and the final primary resolution. |
| Geospatial uncertainty | Error notation (`e_x,e_y`, `b_x,b_y`, `sigma_x,sigma_y`, `RMSE_x,RMSE_y`, radial `r_i`, `RMSE_r`, `p_q`); G2 estimation method for `sigma_geo` (per-axis SD, conservative maximum when anisotropic); any conversion assumption; unknown fallback. |
| Primary support | `S_land`/`S_active`/`S_eligible`/`S_common` for each metric; zero fraction. |
| Zero treatment | Structural vs sampling zeros; Gini support and estimand (equal-cell primary; land-area-weighted density sensitivity). |
| Gini estimand | Primary equal-cell-weighted Gini of cell counts (or clearly labelled rate) on `S_land`/`S_active`; partial cells count as one cell; sensitivity land-area-weighted density Gini with `a_c = land_area_cell`; label every value and report both when materially different. |
| Units/normalization | Counts `y_c`, intensity `lambda_h`, density `f_h`, expected count `mu_c`, exposure rate; source of exposure. |
| Top sets | Fixed K, coverage-matched `q`, area-matched targets; deterministic tie policy; sensitivity policy. |
| KDE CV | Kernel (full/truncated), block size, fold rule/seed, validation-region union, buffer `b(h)`, candidate `h`, `LL` as log-density, normalization check, fold and leave-one-fold-out stability, selection rule. |
| DBSCAN | Pre-declared k/eps/min structure; data-frozen knee, eps, min_samples, `sigma_geo`, `N_shared_min`, noise range, caps; stability protocol (shared-ID ARI, adequacy, noise rule, degenerate handling); selection and tie-break. |
| MAUP | Native resolutions; common-support aggregation; coverage/area-matched top sets; OS-X/OS-Y/OS-XY; mask/ward comparisons; decision thresholds. |
| Uncertainty | Estimand, block size and frame, fixed-fit vs full-pipeline, duplicate handling, Gini duplicate-cell/weight rule, percentile interval, Gini estimand, per-replicate unique-block values `U_r` and their distribution, metrics excluded from bootstrap. |
| Validation | Data source, independence, primary validation unit and observation geometry (site, `r_obs`), two-stage site-level estimand, sampling frame, strata, Comparison group, sample-size calculation, design weights, rubric, raters, missingness, lag, primary metrics (site-level precision@K conditional on audited top-K sites; no cell-level or city-wide accuracy claim). |
| Temporal/predictive | Windows, history/horizon, baselines, test rule. |
| Stop rules | What ends the analysis or forces descriptive-only claims. |
| Analysis plan version | Hash/date; changes logged with rationale. |

## Appendix B. Chennai data request checklist

For each requested dataset, record:

| Field | Required information |
|---|---|
| Dataset name | Official name and description. |
| Owner/custodian | Department/agency and contact. |
| Legal basis | Permission, MoU, licence, or public licence. |
| Ethics/privacy | Review status; PII fields; de-identification plan. |
| Spatial granularity | Point/address/ward/route/station; coordinate system/datum. |
| Temporal coverage | Start/end dates; gaps; update frequency. |
| Attributes | Timestamps, category, status, ward, route, tonnage, etc. |
| Geocoding method | Source and known precision/error. |
| Duplicate handling | Whether duplicates are merged; how. |
| Completeness | Whether the extract is complete or truncated. |
| Version/date | Extract date and version/hash. |
| Storage/access | Secure location, access controls, retention. |
| Citation/attribution | Required citation/licence text. |

## Appendix C. Glossary

| Term | Definition |
|---|---|
| **ARI** | Adjusted Rand Index; partition agreement adjusted for chance. |
| **Block bootstrap** | Resampling pre-specified contiguous spatial blocks with replacement to estimate between-block sampling variability of a scalar metric; not a CI for a hotspot map. |
| **CCC** | Lin's concordance correlation coefficient. |
| **CMA** | Chennai Metropolitan Area. |
| **CMDA** | Chennai Metropolitan Development Authority. |
| **Common support (`S_common`)** | The coarser grid in a nested pair, used for cross-resolution comparison after exact aggregation of finer counts. |
| **DBSCAN** | Density-Based Spatial Clustering of Applications with Noise. |
| **`f_h(s)`** | Normalized KDE probability density; integrates to 1 over `D`; not a count. |
| **GCC** | Greater Chennai Corporation. |
| **Gini** | Equal-cell-weighted concentration of cell counts (primary) or land-area-weighted spatial inequality of cell densities (sensitivity), over a stated support; partial cells count as one in the primary estimand and carry `a_c` in the sensitivity; formulas in Section 10.3. |
| **Intensity (`lambda_h(s)`)** | Expected reports per unit area per window; integrates to `N_train` over `D`. |
| **Jaccard@K** | Intersection over union of two top-K sets. |
| **KDE** | Kernel density estimation. |
| **MAUP** | Modifiable Areal Unit Problem. |
| **Moran's I** | Spatial autocorrelation statistic. |
| **`mu_c`** | KDE expected count per cell; integral of `lambda_h` over the cell; comparable with `y_c`. |
| **NDCG@K** | Normalized discounted cumulative gain at K. |
| **`q_h(x)`** | Kernel mass inside the land domain for a point at `x`; boundary-correction factor. |
| **`sigma_geo`** | Protocol scalar per-axis standard deviation of positional error in metres (1 SD per axis; conservative maximum of axis SDs when anisotropic), from the G2 geocoding-quality audit; used for the resolution precision screen and the DBSCAN jitter test. Not a radial error, radial RMSE, or percentile. |
| **S_active** | Land cells with at least one report in the window. |
| **S_eligible** | Land cells with history activity before a prediction origin. |
| **S_land** | All land cells in the fixed study frame above the land-fraction threshold. |
| **SMR** | Standardized morbidity/mortality ratio; observed/expected count. |
| **Top-K** | The K highest-ranked cells under a stated score and tie policy. |
| **Validation region (`V_k`)** | Union polygon of the validation blocks in fold `k`; the CV buffer is measured from this region. |

## Appendix D. Evidence boundaries and document status

**Established facts used in this protocol:**

- The Phase 2 audit verdict, severity register, and findings in `research/reports/phase2_independent_methodology_audit.md`.
- NYC Phase 2 artifacts and code paths cited in that audit: `research/spatial/`, `research/experiments/exp1_spatial_comparison.py`, `research/experiments/exp2_parameter_sensitivity.py`, `research/configs/spatial_config.yaml`, `research/results/spatial/`, `research/data/nyc311/cleaned/`.
- Phase 3's frozen reports and chronological protocol: `research/reports/phase3_feasibility_report.md`, `research/reports/phase3_experimental_report.md`, `research/temporal/temporal_splitter.py`.
- NYC provenance caveat: `research/data/nyc311/PROVENANCE.md:26`.
- Application zone model context: `src/lib/risk-scoring-engine.ts:204-215`.

**Not established / not performed:**

- No Chennai data were acquired, inspected, processed, or analyzed.
- No Chennai boundary, land mask, CRS validation, or cell table exists in this repository as a result of this protocol.
- No Chennai experiment, parameter selection, validation, or prediction was run.
- No claim in this protocol is a Chennai result.
- The protocol itself has not been tested or validated.
- No application or research source file, dataset, config, frozen Phase 1-3 result, or existing report was modified.
- Only `research/reports/chennai_spatial_methodology_protocol.md` was modified; no other file was created or changed by this revision.
- This revision addresses the prior review corrections (common-support cross-resolution comparison, KDE density/intensity/expected-count definitions, buffered blocked KDE CV, block-bootstrap estimand, axis-specific origin shifts, DBSCAN perturbation thresholds, manual-audit protocol, and geocoding-dependent resolution) and the five remaining methodology issues (DBSCAN shared-ID ARI and adequacy, geospatial uncertainty notation and `sigma_geo`, site-level manual-audit estimand and observation geometry, equal-cell vs land-area-weighted Gini estimands, and bootstrap Gini/unique-block reporting). Addressing them does not validate the protocol or any Chennai result.

## Appendix E. Files and evidence inspected for this protocol

**Directly inspected during this protocol task:**

| Path | What was inspected | Use in this protocol |
|---|---|---|
| `research/reports/phase2_independent_methodology_audit.md` | Verdict, severity register, C1-C3, H1-H5, M1-M7, L1-L5, evidence. | Primary source for Section 2 and all NYC facts. |
| `research/reports/phase3_feasibility_report.md` | Frame description, 9,768/10,000 universe, 153-to-113 top-cell change, no-transfer caveat. | Dual-universe, frame, and claim-boundary context. |
| `research/reports/phase3_experimental_report.md` | Chronological protocol, tie handling, predictive metrics, no-transfer caveat. | Temporal/predictive precedent and claim limits. |
| `research/configs/spatial_config.yaml` | NYC grid, DBSCAN, KDE, CRS parameters. | Shows NYC-specific defaults that must not transfer. |
| `research/experiments/exp2_parameter_sensitivity.py` | `n_clusters`-maximum selection at line 136. | M7 correction. |
| `research/temporal/temporal_splitter.py` | Chronological windows, history/label intervals, no random split. | Temporal protocol precedent. |
| `research/data_foundation/config.py` | NYC bounding box and burst window. | Coordinate-validation and duplicate-policy context. |
| `research/data_foundation/validator.py` | Coordinate/timestamp validation logic. | Chennai quality-audit design. |
| `research/data/nyc311/PROVENANCE.md` | Chennai non-representativeness caveat (line 26). | Transfer restriction. |
| `research/paper_claims.md` | Vague Gini/top-10-zones claim (section 7). | Claim hygiene (L5). |
| `src/lib/risk-scoring-engine.ts` | Geohash precision-5 zone model (lines 204-215). | Research-to-application integration context. |

**Referenced through the audit, not re-executed in this task:**

- `research/spatial/spatial_adapter.py` (Grid/DBSCAN coupling, Gini, Jaccard).
- `research/spatial/kde_estimator.py` (random KFold, padding claim).
- `research/spatial/grid_aggregator.py` (bounds, cell assignment, fixed-bounds behavior).
- `research/spatial/dbscan_clusterer.py` (DBSCAN parameters, summaries).
- `research/spatial/coordinate_transform.py` (custom UTM 18N transform).
- `research/experiments/exp1_spatial_comparison.py` (10,000-record run, hardcoded labels).
- `research/results/spatial/spatial_comparison_metrics.json` and related CSVs (headline metrics).

**Not inspected because none exists in the repository:** Chennai complaint data, Chennai boundary, Chennai land/water mask, Chennai CRS validation, Chennai experiments, Chennai validation data.

**Status:** Proposed design specification. Implementation has not started.

