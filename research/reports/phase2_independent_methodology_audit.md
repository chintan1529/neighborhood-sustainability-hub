# Phase 2 Independent Methodology Audit

**Spatial Hotspot Discovery on the NYC 311 Preliminary Benchmark**

- **Audit date:** 2026-12-15
- **Audit type:** independent, evidence-based, read-only
- **Phase under audit:** Phase 2 spatial hotspot discovery
- **Primary code:** `research/spatial/`, `research/experiments/exp1_spatial_comparison.py`, `research/experiments/exp2_parameter_sensitivity.py`
- **Primary artifacts:** `research/results/spatial/`, `research/configs/spatial_config.yaml`, `research/data/nyc311/cleaned/`
- **Excluded from execution:** Chennai data acquisition and experiments, Phase 3 reruns, Phase 4, application source changes
- **Report created:** `research/reports/phase2_independent_methodology_audit.md` only

## Verdict

**CONDITIONAL PASS for the implementation and reproducibility of Phase 2 as a descriptive preliminary benchmark.**

**FAIL for the comparative scientific claims as currently framed.** The reported cross-method correlations, Jaccard overlaps, Gini values, and "spatial cross-validation" bandwidth selection do not support claims of independent method agreement, validated hotspot detection, optimized KDE, or reporting inequality. The pipeline can be retained only if the paper-facing claims are narrowed to parameter-specific description and the Critical/High corrective actions in Section 12 are completed.

The distinction matters:

- The code runs, the numbers reproduce, and the coordinate/grid/DBSCAN/KDE implementations are internally coherent.
- The comparison design is not a validation design: Grid and DBSCAN are mechanically coupled, the KDE bandwidth selection is random rather than spatial, the metrics are computed over a zero-inflated rectangular bounding box, and there is no ground truth.
- Passing tests do not change that conclusion. The tests check shapes, ranges, deterministic behavior, and selected synthetic correlations; they do not test scientific validity.

### Headline evidence

| Check | Result | Status |
|---|---|---|
| Cleaned dataset records | 10,000 | Reproduced |
| Flagged burst records | 232 (213 groups; 445 rows carry a group ID) | Reproduced |
| Flagged-excluded records | 9,768 | Reproduced |
| Phase 2 records processed | 10,000 (`total_records_processed: 10000`) | Reproduced |
| 500 m evaluation cells | 94 x 96 = 9,024 | Reproduced exactly |
| Active 500 m cells | 2,006; 7,018 zero cells (77.77%) | Reproduced exactly |
| DBSCAN eps=300 m, min_samples=10 | 165 clusters; 6,531 clustered; 3,469 noise (34.69%) | Reproduced exactly |
| Pearson grid/DBSCAN | 0.9539721517733007 | Reproduced exactly |
| Pearson grid/KDE | 0.7443124918040154 | Reproduced exactly |
| Pearson KDE/DBSCAN | 0.6733820544289122 | Reproduced exactly |
| Spearman grid/DBSCAN | 0.6646101842902472 | Reproduced exactly |
| Spearman grid/KDE | 0.6929091062286118 | Reproduced exactly |
| Spearman KDE/DBSCAN | 0.48789384322411977 | Reproduced exactly |
| Jaccard@20 grid/DBSCAN | 1.0 | Reproduced exactly |
| Jaccard@20 grid/KDE | 0.17647058823529413 | Reproduced exactly |
| Jaccard@20 KDE/DBSCAN | 0.17647058823529413 | Reproduced exactly |
| Gini grid/KDE/DBSCAN | 0.8869476950354616 / 0.8136209917928856 / 0.9505423567741844 | Reproduced to floating-point precision |
| KDE CV-selected bandwidth | 200 m (mean validation log-likelihood -19.748221140877952) | Reproduced exactly |
| KDE bandwidth used by exp1 | 500 m (`default_bandwidth_m: 500.0`) | Confirmed |
| Spatial diagnostic CV-selected bandwidth | 1,000 m (contiguous easting strips and 5x5 blocks) | Audit diagnostic, not the original method |
| Custom EPSG:4326 to EPSG:32618 vs pyproj | max 0.0001581879 m over 10,000 points | Audit check passed |
| Spatial unit tests | 20 passed | Executed with no repository writes |

### Severity summary

| Severity | Count | Meaning |
|---|---:|---|
| Critical | 3 | Invalidates the comparative scientific interpretation as currently written |
| High | 5 | Materially changes conclusions, reproducibility, or transferability |
| Medium | 7 | Requires correction or explicit limitation before publication |
| Low | 5 | Documentation, format, or latent robustness issue |
| **Total** | **20** | |

---

## 1. Executive summary

Phase 2 implements three spatial representations of the same NYC 311 waste-report point set:

1. a 500 m regular UTM grid count;
2. DBSCAN clusters mapped back to the same 500 m cells;
3. a Gaussian kernel density estimate evaluated at the same cell centroids.

The implementation is compact, deterministic, and computationally fast. The coordinate transformation is accurate, the grid reconstruction is exact, and every headline metric reproduces from the saved `unified_tessellation_scores.csv` or from a fresh in-memory run.

The scientific interpretation is the problem.

**Critical finding C1: the Grid and DBSCAN "agreement" is structurally induced.** In `spatial_adapter.py`, the DBSCAN cell score is the count of clustered points in a cell divided by the maximum clustered count, while the Grid score is the count of all points in a cell divided by the maximum count (lines 171-201). Because a clustered point is a subset of all points in the same cell, the two scores are almost the same quantity in dense cells. At the reported parameters, 84.20% of the 9,024 cells have identical Grid and DBSCAN counts; the top 20 Grid cells contain 857 points, of which 856 are clustered (99.88%), and 19 of the 20 top cells are fully clustered. Jaccard@20 = 1.0 and Pearson = 0.954 are therefore expected consequences of the construction, not independent evidence that two methods found the same hotspots.

**Critical finding C2: the KDE bandwidth "spatial cross-validation" is not spatial.** `KDEEstimator.cross_validate_bandwidth` uses `KFold(n_splits=5, shuffle=True, random_state=42)` (`kde_estimator.py:288`) and scores randomly held-out points (line 300), despite the docstring calling it "spatial cross-validated" (line 275). With 7,679 unique coordinate pairs among 10,000 records and 232 burst-flagged records, random folds leak near-neighbour information. The procedure selects 200 m, but the reported Phase 2 experiment uses the configured 500 m default (`exp1_spatial_comparison.py:80, 112`) and the figure title hardcodes "h=500m" (`exp1_spatial_comparison.py:246`). The CV-selected 200 m is not used. An audit diagnostic with contiguous easting strips and with 5x5 quantile blocks selected 1,000 m, the largest candidate, not 200 m.

**Critical finding C3: the comparison metrics are not computed on a common, meaningful support.** The 9,024-cell frame is a padded rectangular UTM bounding box, not a land mask. 7,018 cells (77.77%) have zero reports. The Gini values in the metrics file (0.8869 Grid, 0.8136 KDE, 0.9505 DBSCAN) are computed over all cells including those structural zeros; restricted to the 2,006 active Grid cells, the same values are 0.4914, 0.3914, and 0.7775. The full-grid Gini largely measures how much of the rectangular bounding box is empty, not inequality in waste reporting. The three methods also have different zero structures: Grid has 2,006 non-zero cells, KDE has 8,660 non-zero cells at 500 m, and 1,172 of the 2,006 active Grid cells have zero DBSCAN clustered points. Pearson/Spearman/Jaccard/Gini across these representations are not like-for-like.

The most important secondary issue is the data universe. Phase 2 uses all 10,000 records, including 232 records flagged as spatio-temporal burst candidates. Phase 3 uses 9,768 records with those flags excluded. Phase 3 documents this and shows the top cell falls from 153 to 113 reports (-26.14%), while remaining first. Phase 2 provides no corresponding sensitivity analysis. The flags are candidates, not confirmed duplicates, so both universes are defensible; using only the all-record universe without a sensitivity check is not.

The implementation can be retained as a preliminary NYC benchmark. It cannot support paper claims that the three methods independently agree, that 200 m is an optimal KDE bandwidth, that Gini 0.887 demonstrates reporting inequality, that the results are robust across parameters or scales, or that the methods are validated for Chennai or production.

---

## 2. Scope, constraints, evidence base, and method

### 2.1 Scope

This audit covers:

- coordinate transformation from EPSG:4326 to EPSG:32618 and back;
- regular metric grid construction, bounds, cell assignment, and empty-cell handling;
- DBSCAN parameterization, cluster semantics, and cluster-to-cell mapping;
- Gaussian KDE implementation, bandwidth selection, evaluation domain, and normalization;
- the cross-method comparison metrics and their interpretation;
- robustness and sensitivity evidence;
- scientific validity of the Phase 2 claims;
- transferability requirements for Chennai;
- prioritized corrective actions and permitted/prohibited paper claims.

This audit does **not** cover:

- acquisition, cleaning, or analysis of Chennai data;
- execution of Chennai experiments;
- rerunning or reopening Phase 3;
- Phase 4;
- application runtime behavior, the Next.js frontend, or Supabase;
- production readiness.

### 2.2 Read-only constraints

No application source, research source, dataset, frozen Phase 1-3 result, existing report, or output directory was modified. The only repository file created by this audit is this report.

All new computations were executed in memory or in scripts under `C:\Users\sudar\AppData\Local\Temp\opencode\`. The temporary outputs are not research artifacts and are not part of the repository. The audit did not write into `research/results/`.

`pyproj` was not installed in the base environment. For the independent CRS check only, it was installed into a temporary target directory (`C:\Users\sudar\AppData\Local\Temp\opencode\pydeps`) and imported via `PYTHONPATH`. No repository dependency file was changed.

### 2.3 Executed versus proposed work

| Category | Work | Status |
|---|---|---|
| Executed | Read code, configs, tests, reports, metrics, CSVs, metadata | Complete |
| Executed | Recompute grid bounds/counts at 300/500/1,000 m | Complete |
| Executed | Recompute DBSCAN totals at eps=300 m, min_samples=10 | Complete |
| Executed | Recompute all reported Pearson/Spearman/Jaccard/Gini values | Complete |
| Executed | Recompute KDE random-fold CV and reproduce the 200 m selection | Complete |
| Executed | Diagnostic contiguous-strip and 5x5-block CV (indicative only) | Complete |
| Executed | DBSCAN parameter sweep effect on Grid/DBSCAN comparison metrics | Complete |
| Executed | KDE bandwidth sweep effect on Grid/KDE comparison metrics | Complete |
| Executed | Fixed-bounds aggregator failure test | Complete |
| Executed | Burst-flag and top-cell sensitivity checks | Complete |
| Executed | Independent CRS comparison against pyproj | Complete |
| Executed | 20 spatial unit tests, no cache, no repository output writes | Complete |
| Not executed | Phase 2 full rerun on the 9,768-record universe with all metrics | Proposed |
| Not executed | Buffered spatially blocked CV as a definitive replacement | Proposed |
| Not executed | Land-mask construction and land-masked metrics | Proposed |
| Not executed | Spatially blocked bootstrap confidence intervals | Proposed |
| Not executed | Fixed-origin multi-resolution MAUP experiment | Proposed |
| Not executed | External outcome validation or manual hotspot audit | Proposed |
| Not executed | Chennai data acquisition, CRS generalization, or experiments | Out of scope |
| Not executed | Phase 3 reruns | Excluded |

### 2.4 Evidence hierarchy

The audit treats evidence in this order:

1. executable code and exact artifact values;
2. independently recomputed values from the same data and code paths;
3. saved tables and figures;
4. narrative reports and documentation;
5. tests.

Where a report and code disagree, code and artifacts take precedence. Where a test asserts behavior, the test is treated as a smoke test, not as validation of the scientific claim.

### 2.5 Reproducibility environment

- Python 3.11.5
- numpy 1.26.4
- pandas 3.0.5
- scipy 1.11.1
- scikit-learn 1.9.0
- pyproj installed temporarily for the independent CRS check only

The environment differs from the environment that produced the frozen artifacts (for example, the saved DBSCAN runtime is 0.0537 s in the metrics JSON versus 0.13-0.15 s in this audit). Runtime is hardware-dependent and is not treated as a reproducibility target. Counts, cell identifiers, cluster labels, and metric values are treated as the reproducibility target.

---

## 3. Repository and artifact inspection

### 3.1 Phase 2 code map

| File | Role | Audit note |
|---|---|---|
| `research/spatial/coordinate_transform.py` | Custom Snyder EPSG:4326 <-> EPSG:32618 transform | Accurate at NYC; hardcoded to zone 18N |
| `research/spatial/grid_aggregator.py` | 500 m metric grid, geohash, cell IDs, empty cells | Exact reconstruction; fixed-bounds behaviour is unsafe |
| `research/spatial/dbscan_clusterer.py` | sklearn DBSCAN on UTM metres, cluster summaries, sweep | Standard implementation; parameter dependence is extreme |
| `research/spatial/kde_estimator.py` | Gaussian KDE, grid evaluation, bandwidth heuristics, CV | CV is random KFold, not spatial |
| `research/spatial/spatial_adapter.py` | Common tessellation, DBSCAN-to-grid mapping, metrics | Grid/DBSCAN scores are mechanically coupled |
| `research/spatial/geojson_exporter.py` | GeoJSON export | Includes a `crs` member; RFC 7946 claim is false |
| `research/spatial/__init__.py` | Package marker | Claims RFC 7946 compliance |
| `research/experiments/exp1_spatial_comparison.py` | Main Phase 2 experiment | Uses all 10,000 records; hardcoded figure labels |
| `research/experiments/exp2_parameter_sensitivity.py` | Grid/DBSCAN/KDE sensitivity | KDE "best" bandwidth uses random CV |
| `research/configs/spatial_config.yaml` | Phase 2 parameters | 500 m grid, eps 300 m, min 10, h=500 m |

### 3.2 Data provenance and counts

The cleaned dataset is `research/data/nyc311/cleaned/nyc311_cleaned.csv`. The metadata file reports:

- raw records: 10,000;
- valid records: 10,000;
- rejected records: 0;
- exact duplicate count: 0;
- burst duplicate count: 232;
- unique 5-decimal locations: 7,679;
- temporal span: 31.73 days, 2026-03-20T11:11:42Z to 2026-04-21T04:46:05Z.

The dataset contains 445 rows with a non-null `burst_group_id` and 213 unique burst groups. The 232 flags are spatio-temporal burst candidates, not confirmed physical duplicates. Phase 3's feasibility report correctly describes them as operational flags (lines 197-219).

Complaint mix:

| Complaint type | Records | Burst-flagged |
|---|---:|---:|
| Dirty Condition | 6,297 | 165 |
| Illegal Dumping | 3,397 | 57 |
| Dumpster Complaint | 185 | 9 |
| Litter Basket Complaint | 121 | 1 |

Borough mix: Brooklyn 3,207; Queens 2,771; Bronx 1,816; Manhattan 1,500; Staten Island 704; Unspecified 2.

The spatial analysis pools all four complaint types. The audit does not find evidence that spatial processes are homogeneous across them; this is a limitation, not a demonstrated failure.

### 3.3 Phase 2 uses 10,000 records, Phase 3 uses 9,768

The mismatch is explicit:

- `exp1_spatial_comparison.py:5` says "10,000 records".
- `exp1_spatial_comparison.py:119` stores `"total_records_processed": len(df)`.
- `spatial_comparison_metrics.json` stores `"total_records_processed": 10000`.
- `unified_tessellation_scores.csv` has `count` sum 10,000 and 9,024 rows.
- Phase 3's primary analysis uses 9,768 records (`phase3_experimental_report.md:4, 25-29`; `phase3_feasibility_report.md:27-28`).

The 9,768-record grid reconstruction still has 9,024 cells and 2,006 active cells, with `count` sum 9,768. The geometry is stable; the counts are not. Phase 3 documents this, but Phase 2 does not provide the all-record/flagged-excluded comparison. That is finding H1.

### 3.4 Saved artifacts

| Artifact | Content | Audit use |
|---|---|---|
| `research/results/spatial/spatial_comparison_metrics.json` | Headline metrics, DBSCAN audit, runtimes | Exact source of reported values |
| `research/results/spatial/unified_tessellation_scores.csv` | 9,024 rows, per-cell Grid/KDE/DBSCAN scores | Recomputed all metrics |
| `research/results/spatial/kde_bandwidth_sensitivity.csv` | 6 bandwidths, random 5-fold CV | Reproduced 200 m selection |
| `research/results/spatial/grid_resolution_sensitivity.csv` | 300/500/1,000 m grid summaries | Reproduced counts |
| `research/results/spatial/dbscan_sensitivity_results.csv` | 16 DBSCAN configurations | Reproduced ranges |
| `research/results/spatial/*.geojson` | Grid, DBSCAN, unified layers | Format inspected; not used for metrics |
| `research/results/spatial/*.png` | Comparison and sensitivity figures | Visual claims checked against code |

Key SHA-256 values:

| File | SHA-256 |
|---|---|
| `spatial_comparison_metrics.json` | `566492EBB0E903CAD2A282646CB53E231869AEFE32550D1D63CE9F5F34D7AB7C` |
| `unified_tessellation_scores.csv` | `87898B6A0EE7FB90FF1DA2B1467827AB1CB04D8BD9D8FD1C155763C2E60B55AA` |
| `kde_bandwidth_sensitivity.csv` | `302D76ED421CB8DF6B146AD98EB391B7196390A63B67FCB2BD6C288A3942F3BC` |
| `grid_resolution_sensitivity.csv` | `0201EE62FF0008AE59204E4C9DC875AAA25529B61641DF0288C599E787CB25CD` |
| `dbscan_sensitivity_results.csv` | `1C37CF781D154CAD558ED1840046E3DFE263EE77A1602CD742FD3F3D229EB0E8` |
| `nyc311_cleaned.csv` | `DEEAEEDBDF9B0BC3611FC86DB11034DFD6680BE57A66BFACEFBAFBC9FE00FE56` |
| `spatial_config.yaml` | `9DCE439834B419FF365CB2033CBA313573FB05431F51A8036D7B9DFE1DEB0A49` |

### 3.5 Documentation and reproducibility gaps

- There is no Phase 2 report in `research/reports/`. The directory contains only Phase 3 reports. Phase 2 methods, limitations, and claim boundaries are not documented outside code and this audit.
- `research/run_all.py` does not call `exp1_spatial_comparison.py` or `exp2_parameter_sensitivity.py`. The README's "one-command reproduction" table lists synthetic-engine experiments 1-13 and does not include Phase 2. Phase 2 reproduction is manual. This is finding M6.
- `research/README.md` is a v2.0 synthetic-benchmark README and does not describe the Phase 2 spatial pipeline.
- `research/paper_claims.md` contains a vague Gini claim ("Gini coefficient reported"; "top 10 zones") that is not tied to the Phase 2 500 m cells. This is a claim-hygiene issue, not a numerical error. See finding L5.

### 3.6 Tests inspected and executed

The spatial test files are:

- `research/tests/test_coordinate_transform.py`
- `research/tests/test_grid.py`
- `research/tests/test_dbscan.py`
- `research/tests/test_kde.py`
- `research/tests/test_spatial_adapter.py`

The audit executed these five files with `python -B -m pytest ... -q -p no:cacheprovider`, with the base temp directory outside the repository. Result: **20 passed in 20.41 s**.

What the tests establish:

- projection benchmarks within 1 m and round-trip within `1e-8` degrees;
- grid counts sum to the input, empty-cell counts, resolution area;
- DBSCAN finds synthetic clusters and expected noise;
- KDE returns a grid of the expected length and a normalized peak;
- the adapter returns non-negative scores and selected correlations above thresholds on synthetic data.

What the tests do not establish:

- that the methods are independent;
- that the KDE CV is spatial;
- that the Gini is computed on a meaningful support;
- that the DBSCAN parameterization is scientifically justified;
- that the results generalize beyond the synthetic fixtures or the single NYC extract.

The adapter test asserts `pearson_correlation["grid_vs_kde"] > 0.7`, `grid_vs_dbscan > 0.8`, `spearman grid_vs_kde > 0.2`, and `spearman grid_vs_dbscan > 0.5` on a synthetic fixture (`test_spatial_adapter.py:96-99`). Those thresholds encode the expected structural coupling rather than an external validity criterion.

---

## 4. Coordinate reference system and projection

### 4.1 Implementation

`coordinate_transform.py` implements a custom Snyder (1987) Transverse Mercator projection with WGS 84 constants:

- semi-major axis 6,378,137.0 m;
- inverse flattening 298.257223563;
- UTM zone 18N central meridian -75.0 degrees;
- scale factor 0.9996;
- false easting 500,000 m;
- false northing 0 m.

`add_utm_coordinates` preserves latitude/longitude and adds `utm_x`, `utm_y`. `to_latlon_wgs84` implements the inverse. The GeoJSON exporter converts cell corners back to WGS 84 and writes `[longitude, latitude]`.

### 4.2 Independent check against pyproj

Executed check: transform all 10,000 cleaned records with both the project implementation and `pyproj.Transformer.from_crs(4326, 32618, always_xy=True)`.

| Statistic | Value |
|---|---:|
| Maximum absolute difference | 0.00015818794174891836 m |
| Mean absolute difference | 0.00015445007716415613 m |
| 99th percentile difference | 0.00015773723827307396 m |
| Maximum absolute easting difference | 1.5005934983491898e-07 m |
| Maximum absolute northing difference | 0.00015818793326616287 m |
| Round-trip error, NYC City Hall | 5.66e-05 m |
| Round-trip error, Empire State Building | 5.72e-05 m |
| Round-trip error, Statue of Liberty | 5.62e-05 m |
| Round-trip error, Yankee Stadium | 5.86e-05 m |

The forward transform agrees with pyproj to sub-millimetre precision. This is a pass for NYC.

### 4.3 Projection distortion

Using pyproj scale factors over the data extent:

| Location | Meridional scale | Parallel scale | Areal scale |
|---|---:|---:|---:|
| (-74.25, 40.50) | 0.999649712 | 0.999649712 | 0.999299547 |
| (-74.00, 40.70) | 0.999687849 | 0.999687849 | 0.999375795 |
| (-73.705, 40.913) | 0.999746381 | 0.999746381 | 0.999492826 |

Maximum areal scale deviation is about 0.070%. For 300-1,000 m cells this is negligible relative to the other uncertainties.

### 4.4 Findings and limitations

- **Pass:** EPSG:32618 is the correct UTM zone for NYC; axis order is handled correctly; forward/inverse accuracy is excellent.
- **Low (L3):** the transform is hardcoded to zone 18N and is not backed by `pyproj` in `research/requirements.txt`. The tests only require 1 m benchmark agreement, not sub-millimetre agreement. The implementation is correct for NYC but should not be copied to Chennai unchanged.
- **Low:** no explicit handling of coordinates outside the UTM zone or of longitude wrap-around. NYC data are safely inside zone 18N; Chennai would be zone 44N.

For Chennai, the correct projected CRS is **EPSG:32644 (WGS 84 / UTM Zone 44N)**, central meridian 81 degrees E. A pyproj check for central Chennai (80.2707 E, 13.0827 N) gives approximately `(420938.05, 1446395.14)` in EPSG:32644. The project transform must be generalized or replaced; it cannot be reused with a changed central-meridian constant without revalidation.

---

## 5. Grid construction and tessellation

### 5.1 Implementation

`MetricGridAggregator` (`grid_aggregator.py`) does the following:

- if `bounds_utm` is provided, uses it unchanged;
- otherwise computes bounds from the data with `padding_m=500` and snaps to resolution:
  - `min_x = floor((min(utm_x) - padding) / res) * res`;
  - `max_x = ceil((max(utm_x) + padding) / res) * res`;
  - same for y (lines 199-202);
- computes `n_cols = ceil((max_x - min_x) / res)` and `n_rows` similarly (lines 144-153);
- assigns each point with `floor((x - min_x) / res)` and `floor((y - min_y) / res)` (lines 256-257);
- constructs cell IDs `GRID_{int(res)}M_C{col:04d}_R{row:04d}`;
- with `include_empty_cells=True`, emits every cell in the rectangle (lines 269-300);
- with `include_empty_cells=False`, emits only cells present in the data (lines 302-320).

### 5.2 Exact reconstruction

| Resolution | Bounds (min_x, min_y, max_x, max_y) | Grid | Total cells | Active cells | Zero cells | Max count | Sum |
|---|---|---:|---:|---:|---:|---:|---:|
| 300 m | 562800, 4482900, 609900, 4530300 | 157 x 158 | 24,806 | 3,505 | 21,301 | 144 | 10,000 |
| 500 m | 563000, 4482500, 610000, 4530500 | 94 x 96 | 9,024 | 2,006 | 7,018 | 153 | 10,000 |
| 1,000 m | 563000, 4482000, 610000, 4531000 | 47 x 49 | 2,303 | 716 | 1,587 | 169 | 10,000 |

These match `grid_resolution_sensitivity.csv` exactly:

- 300 m: active 3,505; total 24,806; max count 144; max density 1,600/km2; sparsity 85.87%;
- 500 m: active 2,006; total 9,024; max count 153; max density 612/km2; sparsity 77.77%;
- 1,000 m: active 716; total 2,303; max count 169; max density 169/km2; sparsity 68.91%.

The 500 m counts also match `unified_tessellation_scores.csv`: 9,024 rows, 2,006 non-zero `count`, sum 10,000.

### 5.3 What the grid does well

- Counts are conserved: every point is assigned to exactly one cell in the auto-fit case.
- The 500 m grid is a true metric tessellation with constant cell area (0.25 km2).
- Empty cells are represented explicitly for the common evaluation frame.
- Cell IDs are deterministic for a fixed data extent and resolution.
- The Phase 3 reconstruction against the saved Phase 2 frame is consistent.

### 5.4 MAUP and resolution sensitivity

The 300/500/1,000 m grids do **not** share a fixed origin or a nested hierarchy:

- 300 m min corner: (562800, 4482900);
- 500 m min corner: (563000, 4482500);
- 1,000 m min corner: (563000, 4482000).

Because the bounds are recomputed from the data at each resolution and snapped to that resolution, a 500 m cell is not a union of four 300 m cells, and a 1,000 m cell is not a union of four 500 m cells. The sensitivity table therefore describes three different tessellations, not a scale sensitivity of one tessellation. Cell-level rankings cannot be compared across rows without a spatial join, and even then the boundaries differ.

The active-cell count falls from 3,505 to 2,006 to 716 as resolution coarsens, and the maximum count rises from 144 to 153 to 169. That is the expected aggregation effect, but it is not a test of MAUP robustness because the origins differ. This is finding M1.

### 5.5 Rectangular bounding box and structural zeros

The frame is a padded rectangle, not a land mask. It includes water (Hudson River, East River, New York Harbor, Atlantic approaches), parks, airports, industrial land, and unpopulated or unreporting areas. 7,018 of 9,024 cells (77.77%) have zero reports over the full 31.73-day extract.

Consequences:

- Full-grid Gini is dominated by structural zeros (Section 8).
- Full-grid correlations include 7,018 tied-zero cells, which affects rank correlations and visual interpretation.
- KDE density is evaluated at water and edge cells, and kernels from land points disperse into water.
- The frame is not a policy-relevant unit; it is a rectangular evaluation scaffold.

Phase 3 already documents this and uses active cells as its primary universe (`phase3_feasibility_report.md:121`). Phase 2's metrics file uses the full 9,024-cell frame without a parallel active-cell table. That is finding C3/H4.

### 5.6 Fixed-bounds failure mode

`MetricGridAggregator` does not validate that points fall inside `bounds_utm`, and `aggregate` does not clip or reject out-of-bounds points. The behavior depends on `include_empty_cells`:

- with `include_empty_cells=True`, only cells inside the rectangle are emitted; points outside contribute to `count_series` but not to any emitted cell, so their counts silently disappear;
- with `include_empty_cells=False`, the active summary is built from all point cell IDs, including out-of-bounds cells, so cells with negative or over-range indices are emitted outside the declared specification.

Executed examples:

| Bounds | Total cells | Full-frame sum | Active rows | Active sum | Points outside emitted cells |
|---|---:|---:|---:|---:|---:|
| Exact data bbox | 8,556 | 10,000 | 2,014 | 10,000 | 0 |
| Exact data bbox + 1 m | 8,556 | 10,000 | 2,013 | 10,000 | 0 |
| Data bbox shifted 1 km left/down | 8,556 | **9,985** | 2,014 | **10,000** | **15** |
| Tiny 10 km x 10 km bbox | 400 | **465** | 2,006 | 10,000 | **9,535** |

In the shifted case, 15 points vanish from the full frame while the active summary still totals 10,000; the two outputs disagree. In the tiny-bbox case, 9,535 points vanish from the full frame. There is no exception, warning, or log entry.

This is not triggered by Phase 2 because Phase 2 auto-fits bounds to the same data. It is a **High** latent defect for any fixed-bounds use, including a Chennai frame defined by administrative boundaries. This is finding H5.

### 5.7 Boundary convention and cell IDs

- The assignment uses `floor`, so a point exactly on the maximum x or y boundary would land in column `n_cols` or row `n_rows`, outside the emitted rectangle. The NYC data do not hit this exact boundary, but the convention is undocumented and untested.
- `GRID_{int(res)}M_...` truncates non-integer resolutions; the configured resolutions are integers, so this is latent.
- Cell IDs depend on the data-derived origin. A different data extent or a fixed administrative frame changes every ID. Phase 3 asserts exact reconstruction against the saved CSV, which is good for the frozen frame but not a general stable identifier. This is finding L4.

---

## 6. DBSCAN clustering

### 6.1 Implementation and semantics

`DBSCANClusterer` wraps `sklearn.cluster.DBSCAN` with:

- `eps_m=300.0` default;
- `min_samples=10` default;
- Euclidean metric on UTM metres;
- labels -1 for noise, 0..k for clusters;
- cluster summaries with centroid, bounding box, convex-hull footprint, density, and mean/max distance to centroid;
- a parameter sweep over eps {100, 200, 300, 500} and min_samples {5, 10, 15, 20}.

The docstring says min_samples is the "minimum number of points required within `eps_m` to form a core point" (`dbscan_clusterer.py:58-59`). In sklearn, `min_samples` includes the point itself; the docstring is imprecise. This is finding L1.

### 6.2 Reproduced baseline

At eps=300 m, min_samples=10, on all 10,000 records:

| Metric | Value |
|---|---:|
| Total points | 10,000 |
| Clusters | 165 |
| Clustered points | 6,531 |
| Noise points | 3,469 |
| Noise ratio | 34.69% |
| Largest cluster | 832 points |
| Top five cluster sizes | 832, 579, 433, 427, 235 |
| Largest cluster footprint | 21.909 km2 |

The counts sum to 10,000 and match `spatial_comparison_metrics.json` exactly. The runtime differs (0.0537 s saved versus 0.13-0.15 s in this audit), which is hardware-dependent.

On the 9,768-record flagged-excluded universe, same parameters:

| Metric | Value |
|---|---:|
| Clusters | 161 |
| Clustered points | 6,285 |
| Noise points | 3,483 |
| Noise ratio | 35.66% |
| Largest cluster | 816 points |
| Largest cluster footprint | 21.756 km2 |

The largest cluster remains enormous. A single density-connected component of 832 points with a 21.9 km2 convex-hull footprint is not a local hotspot in the ordinary sense; it is a chained region. At eps=500 m, min_samples=5, the largest cluster contains 5,041 of 10,000 points (50.4%). The DBSCAN output is highly sensitive to the neighborhood definition, and the cluster count is not a stable count of distinct waste hotspots.

### 6.3 Parameter sensitivity

The saved sweep (`dbscan_sensitivity_results.csv`) spans 16 configurations. Selected rows:

| eps (m) | min_samples | Clusters | Clustered | Noise | Noise % | Max cluster |
|---:|---:|---:|---:|---:|---:|---:|
| 100 | 5 | 369 | 3,451 | 6,549 | 65.49 | 142 |
| 100 | 10 | 90 | 1,624 | 8,376 | 83.76 | 142 |
| 100 | 20 | 19 | 646 | 9,354 | 93.54 | 142 |
| 200 | 10 | 169 | 3,754 | 6,246 | 62.46 | 151 |
| 300 | 5 | 263 | 8,595 | 1,405 | 14.05 | 1,741 |
| **300** | **10** | **165** | **6,531** | **3,469** | **34.69** | **832** |
| 300 | 20 | 68 | 3,191 | 6,809 | 68.09 | 165 |
| 500 | 5 | 64 | 9,707 | 293 | 2.93 | 5,041 |
| 500 | 10 | 52 | 9,136 | 864 | 8.64 | 4,167 |
| 500 | 20 | 59 | 7,305 | 2,695 | 26.95 | 1,668 |

Across the full sweep:

- clusters range from 19 to 462;
- noise ratio ranges from 2.93% to 93.54%;
- maximum cluster size ranges from 142 to 5,041.

The reported configuration (165 clusters, 34.69% noise) is one arbitrary point on a steep surface. There is no k-distance plot, no domain calibration, no stability analysis, and no justification for eps=300 m/min_samples=10 beyond being the config default. This is finding H2.

### 6.4 Cluster IDs and summaries

- sklearn cluster labels are assigned by traversal order and are not guaranteed stable across row order or library version.
- The summary sorts by size descending (`dbscan_clusterer.py:205`), so `cluster_id` in the summary is the original sklearn label, but row order is size order.
- The adapter maps cluster sizes through `cluster_id`; that mapping is stable within a run but not across runs if labels change.
- Paper claims should not use "Cluster 7" as a stable identifier. Use centroid, member count, and footprint, or a deterministic content hash.

This is finding M7.

### 6.5 Interpretation

DBSCAN noise is algorithm-relative. A point labeled -1 is not a confirmed non-hotspot; it is a point that does not satisfy the density criterion at the chosen eps/min_samples. Changing eps from 300 to 500 reduces noise from 34.69% to 8.64%. The claim "DBSCAN found 165 hotspots and 3,469 non-hotspots" is not scientifically defensible without a validation criterion.

The giant cluster also complicates the "cluster" interpretation: DBSCAN can chain through dense areas, merging distinct neighborhoods into one component. A 21.9 km2 footprint at 300 m eps is evidence of chaining, not evidence of one hotspot.

---

## 7. KDE and bandwidth selection

### 7.1 Implementation

`KDEEstimator` wraps `sklearn.neighbors.KernelDensity` with:

- Gaussian kernel;
- Euclidean metric on UTM metres;
- `bandwidth_m` interpreted as the Gaussian standard deviation in metres;
- exact evaluation (`atol=0.0`, `rtol=0.0`);
- fit on all records;
- evaluation at every 500 m cell centroid;
- `expected_counts = N * density * cell_area_m2`;
- `expected_density_per_km2 = density * N * 1e6`;
- min-max normalization of density to `[0, 1]` across all evaluation cells;
- optional percentile flags.

The KDE is a smoothed representation of the same point process. It is not an independent data source.

### 7.2 Reproduced bandwidth CV

`KDEEstimator.cross_validate_bandwidth` returns:

| Bandwidth (m) | Mean validation log-likelihood | Std | Rank |
|---:|---:|---:|---:|
| 200 | -19.748221140877952 | 0.0378687632 | 1 |
| 300 | -19.850434760400667 | 0.0217514913 | 2 |
| 100 | -19.854513318517608 | 0.1141481688 | 3 |
| 500 | -19.994361758103658 | 0.0153700153 | 4 |
| 750 | -20.10305250402706 | 0.0137415155 | 5 |
| 1,000 | -20.178488077445003 | 0.0125370189 | 6 |

The CSV values match exactly. The selected bandwidth is 200 m.

### 7.3 Why the CV is not spatial

The code is:

```python
# research/spatial/kde_estimator.py:288-300
kf = KFold(n_splits=n_splits, shuffle=True, random_state=42)
...
val_score = kde.score(val_pts)
fold_scores.append(val_score / len(val_pts))
```

This is random point-fold cross-validation. It does not hold out contiguous spatial regions, and it does not impose a buffer between training and validation. With 7,679 unique coordinate pairs among 10,000 records, and 232 burst-flagged records, many validation points have near-duplicates or immediate neighbours in the training fold. The model can memorize local density and reward a small bandwidth. The docstring's "K-fold spatial cross-validated log-likelihood" (`kde_estimator.py:275`) is therefore inaccurate.

This is a code-level, not a data-level, defect. The random seed is fixed, so the result is deterministic, but deterministic leakage is still leakage.

### 7.4 Audit diagnostic: blocked CV

To test whether the 200 m selection is an artifact of random folds, the audit ran two indicative blocked designs using the same `KernelDensity` and the same candidate list:

1. **Contiguous easting strips:** sort by UTM x, split into 5 contiguous strips, train on the other four, validate on the held-out strip.
2. **5x5 quantile blocks:** assign each point to a 5x5 block by x/y quantiles, assign blocks to 5 folds by `(block_x + block_y) % 5`, train on the other folds.

Results (mean validation log-likelihood; higher is better):

| Bandwidth (m) | Random 5-fold | Contiguous x-strips | 5x5 blocks |
|---:|---:|---:|---:|
| 100 | -19.8545 | -1,090.5463 | -653.1855 |
| 200 | **-19.7482** | -288.2325 | -177.5534 |
| 300 | -19.8504 | -140.1280 | -90.5987 |
| 500 | -19.9944 | -64.1986 | -46.1554 |
| 750 | -20.1031 | -40.4217 | -32.1851 |
| 1,000 | -20.1785 | **-32.0483** | **-27.3035** |

Both blocked designs select 1,000 m, the largest candidate. The absolute log-likelihoods are much worse because the held-out regions are genuinely separated and the model must extrapolate. The block designs are not offered as definitive replacements: they have no buffer, and the 5x5 assignment can place adjacent blocks in different folds. They are sufficient to show that the random-fold ranking is not a spatial ranking and that the 200 m selection is not robust to spatial separation.

A proper replacement should use contiguous spatial blocks with a buffer of at least one bandwidth (or a ward/zone holdout), and should report the full CV surface plus the downstream hotspot metrics.

### 7.5 Bandwidth inconsistency

There are three different bandwidth answers in the Phase 2 materials:

- **200 m:** selected by the random-fold CV in `kde_bandwidth_sensitivity.csv`;
- **500 m:** the configured default (`spatial_config.yaml:48`) used by `exp1_spatial_comparison.py:80, 112`;
- **1,839.43 m:** the Silverman/Scott rule-of-thumb (`compute_bandwidth_heuristics`), computed as `sigma_mean * n**(-1/6)` with `sigma_x=7,485.28 m`, `sigma_y=9,474.24 m`.

The experiment does not reconcile them. The figure title hardcodes "Gaussian KDE (h=500m)" (`exp1_spatial_comparison.py:246`), so the figure would be mislabeled if the config changed. The CV result is effectively unused. This is finding C2.

The Silverman/Scott value is also not a good justification for a city-wide multimodal point process: the rule of thumb is dominated by the overall variance of the point cloud, not by local hotspot scale. It is a useful reference, not a selection.

### 7.6 Bandwidth sensitivity of the comparison

The audit re-ran the full adapter at the six candidate bandwidths, holding Grid and DBSCAN fixed at 500 m / eps 300 m / min 10:

| Bandwidth (m) | Pearson Grid/KDE | Spearman Grid/KDE | Jaccard@20 | Jaccard@50 | Gini KDE |
|---:|---:|---:|---:|---:|---:|
| 100 | 0.8980 | 0.7451 | 0.3793 | 0.2987 | 0.9093 |
| 200 | **0.9604** | 0.7239 | **0.6000** | 0.5873 | 0.8642 |
| 300 | 0.8716 | 0.7105 | 0.3333 | 0.4493 | 0.8413 |
| **500** | **0.7443** | **0.6929** | **0.1765** | **0.2500** | **0.8136** |
| 750 | 0.6716 | 0.6793 | 0.0526 | 0.1905 | 0.7908 |
| 1,000 | 0.6315 | 0.6688 | 0.0526 | 0.1494 | 0.7727 |

The reported 500 m result is at the low end of the Grid/KDE Pearson range and near the bottom of the Jaccard range. The CV-selected 200 m would produce Pearson 0.9604 and Jaccard@20 0.6000, a qualitatively different "agreement" story. Any claim that KDE is "moderately concordant" or "discordant" must specify the bandwidth and report this surface.

### 7.7 Evaluation domain, padding, and land mask

The KDE docstring says the evaluation domain is padded by at least `3 * bandwidth_m` beyond the incident bounding box (`kde_estimator.py:27-28`). The adapter default is `padding_m=500.0` (`spatial_adapter.py:83`), and the grid bounds are the data bbox plus 500 m, snapped. At h=500 m, the padding is 1 bandwidth, not 3. At h=200 m, 500 m is 2.5 sigma. The docstring is false for the actual Phase 2 configuration.

The evaluation domain also has no land mask. Kernels from land points disperse into water, and water/edge cells receive density. Conversely, coastal land cells lose mass to water. The KDE expected counts integrate to approximately N over the frame (9,999.06 at 500 m; 9,989.66 at 200 m), so total mass loss is small, but local edge attenuation can matter for top-cell rankings. The 200 m case loses about 10.3 expected counts (0.1%) relative to 10,000; the 500 m case loses about 0.94. The total is not the main issue; the spatial redistribution is.

At 500 m, KDE has 8,660 non-zero cells out of 9,024 (96.0%), versus 2,006 non-zero Grid cells. That is the intended smoothing, but it means KDE assigns density to cells with no reports. The KDE top 20 at 500 m includes three zero-count cells (`GRID_500M_C0054_R0075`, `GRID_500M_C0053_R0076`, `GRID_500M_C0053_R0075`), and the top-20 count sum is 554 versus 857 for Grid. Cell-level top-k comparison is therefore sensitive to smoothing and grid alignment. This is finding M4.

### 7.8 KDE top-20 composition

| Rank | Cell | Grid count | KDE score |
|---:|---|---:|---:|
| 1 | `GRID_500M_C0054_R0076` | 153 | 1.000000 |
| 2 | `GRID_500M_C0055_R0076` | 5 | 0.834930 |
| 3 | `GRID_500M_C0054_R0075` | 0 | 0.810837 |
| 4 | `GRID_500M_C0057_R0061` | 81 | 0.764979 |
| 5 | `GRID_500M_C0055_R0075` | 11 | 0.680140 |
| ... | ... | ... | ... |
| 20 | `GRID_500M_C0052_R0072` | 44 | 0.561723 |

Three of the KDE top 20 have zero Grid counts, and the KDE top 20 is concentrated around the two largest Grid hotspots rather than the broader set of top Grid cells. This is expected for a density surface but undermines a simple "same top hotspots" interpretation.

---

## 8. Cross-method comparison metrics

### 8.1 Reported values and reproduction

At 500 m, eps=300 m, min_samples=10, h=500 m:

| Metric | Grid vs KDE | Grid vs DBSCAN | KDE vs DBSCAN |
|---|---:|---:|---:|
| Pearson | 0.7443124918040154 | 0.9539721517733007 | 0.6733820544289122 |
| Spearman | 0.6929091062286118 | 0.6646101842902472 | 0.48789384322411977 |
| Jaccard@20 | 0.17647058823529413 | 1.0 | 0.17647058823529413 |
| Jaccard@50 | 0.25 | 1.0 | 0.25 |

Gini is method-specific, not pairwise: Grid 0.8869476950354616; KDE 0.8136209917928856; DBSCAN 0.9505423567741844. All values reproduce exactly from `unified_tessellation_scores.csv` and from a fresh in-memory run.

### 8.2 The Grid/DBSCAN coupling

The adapter computes:

```python
# research/spatial/spatial_adapter.py:171-201 (abridged)
dbscan_cell_counts = point_df.groupby("cell_id")["is_clustered"].sum()
unified["dbscan_clustered_count"] = unified["cell_id"].map(dbscan_cell_counts).fillna(0).astype(int)
g_max = unified["count"].max()
unified["grid_score"] = unified["count"] / g_max
d_cnt_max = unified["dbscan_clustered_count"].max()
unified["dbscan_score"] = unified["dbscan_clustered_count"] / d_cnt_max
```

For every cell `c`:

```
0 <= dbscan_clustered_count(c) <= count(c)
dbscan_score(c) = dbscan_clustered_count(c) / max_c dbscan_clustered_count(c)
grid_score(c)   = count(c) / max_c count(c)
```

If most points in high-count cells are clustered, then `dbscan_score(c) ~ grid_score(c)` by construction. That is exactly what the data show:

- 84.20% of the 9,024 cells have identical Grid and DBSCAN counts;
- the top 20 Grid cells contain 857 points, of which 856 are clustered (99.88%);
- 19 of the 20 top Grid cells are fully clustered;
- only one top cell differs, by one point (`GRID_500M_C0061_R0077`: 29 Grid, 28 DBSCAN).

Therefore:

- Jaccard@20 = 1.0 means the top-20 sets are identical; it does not mean two independent methods discovered the same hotspots.
- Pearson = 0.954 is largely the correlation of a count with a clustered subset count that is near-identical in the high-count cells that dominate the linear correlation.
- Spearman = 0.665 is lower because low-count cells have more variable clustered fractions and because of ties, but it is still driven by the same construction.

This is the central construct-validity problem. The correct interpretation is "DBSCAN's clustered-point field is a high-density subset of the Grid count field," not "Grid and DBSCAN agree."

### 8.3 Pearson versus Spearman

The large Pearson/Spearman gap for Grid/DBSCAN (0.954 vs 0.665) is informative:

- On active cells only, Pearson is 0.9677 and Spearman is 0.7338.
- Dropping the top 1 cell gives Pearson 0.9428; dropping the top 5 gives 0.9334; dropping the top 10 gives 0.9275.
- The gap is not caused by a single outlier. It reflects the nonlinear, bounded relationship between a count and a clustered subset count, plus ties at low counts.

Reporting Pearson alone would overstate monotonic agreement; reporting Spearman alone would understate the near-identity in dense cells. Neither is a validation statistic.

### 8.4 KDE versus Grid

KDE and Grid are also not independent: both are functions of the same point set. KDE is a smoothed version of the point process; Grid is a binned version. Their correlation is expected to be positive.

At 500 m:

- Pearson 0.7443; Spearman 0.6929; Jaccard@20 0.1765.
- On active Grid cells only: Pearson 0.6427; Spearman 0.6699.
- KDE is non-zero in 8,660 cells; Grid is non-zero in 2,006.
- KDE top 20 includes 3 zero-count Grid cells; KDE top-20 count sum is 554 versus 857 for Grid.

The comparison mixes a continuous density evaluated at centroids with a discrete count. On a fixed grid, `expected_count` is proportional to density, so Pearson/Spearman are numerically identical whether one uses density or expected count; the problem is conceptual and distributional, not a constant-scale artifact. The different zero structures and the smoothing mean that "KDE and Grid disagree" is partly a statement about representation, not about the underlying spatial process.

At 200 m, the same comparison gives Pearson 0.9604 and Jaccard@20 0.6000. The "agreement" conclusion is bandwidth-dependent (Section 7.6).

### 8.5 Gini

`compute_gini_coefficient` (`spatial_adapter.py:51-66`) computes the standard Gini over all non-negative values. The adapter applies it to the min-max normalized scores over all 9,024 cells (`spatial_adapter.py:247-249`).

| Support | Grid | KDE | DBSCAN |
|---|---:|---:|---:|
| All 9,024 cells | 0.886948 | 0.813621 | 0.950542 |
| 2,006 active Grid cells | 0.491434 | 0.391439 | 0.777515 |

The full-grid values are dominated by the 7,018 structural zeros. They mostly answer "what fraction of the padded rectangular bounding box is empty?" not "how unequal is waste reporting across populated areas?" The active-cell values are more interpretable but still not exposure-normalized: a cell with more residents, businesses, or foot traffic is expected to generate more reports even with equal per-capita reporting.

The three methods also have different zero structures:

- Grid: 2,006 non-zero of 9,024;
- KDE: 8,660 non-zero of 9,024 at h=500 m;
- DBSCAN: 1,172 of the 2,006 active Grid cells have zero clustered points; the rest have some clustered points.

Gini over these different supports is not a like-for-like comparison. The values can be reported descriptively with the support stated, but they cannot support a claim that one method reveals "more inequality" or that Gini 0.887 demonstrates reporting inequality.

### 8.6 Jaccard and ties

`compute_jaccard_top_k` uses:

```python
# research/spatial/spatial_adapter.py:70-71
top_a = set(np.argsort(scores_a)[-k:])
top_b = set(np.argsort(scores_b)[-k:])
```

There is no documented tie policy. `np.argsort` is not stable by default, and the input `unified` frame is sorted by Grid count descending, so the index order used for tie-breaking is an artifact of the Grid sort order, not a spatial or identifier order.

At k=20:

- Grid and DBSCAN 20th score is 0.1699346405228758; 19 cells are strictly above, and 4 cells are tied at the cutoff. The choice of the 20th cell is arbitrary among those four.
- KDE 20th score is unique (no tie at the cutoff).

The baseline Grid/DBSCAN Jaccard is 1.0 under the original `argsort` and under two explicit tie policies tested. That particular result is not tie-fragile. But at eps=300 m/min_samples=20, Jaccard@20 is 0.9048 with the original ordering, 1.0 with ascending-index tie-breaking, and 0.8182 with descending-index tie-breaking. A metric that can move by 0.18 solely from tie-breaking needs an explicit policy. This is finding M2.

### 8.7 Uncertainty and spatial dependence

The metrics are point estimates on one dataset. There are:

- no confidence intervals;
- no bootstrap;
- no spatial block resampling;
- no correction for spatial autocorrelation;
- no hypothesis tests (which is appropriate, because naive tests would be invalid);
- no repeated sampling or temporal holdout.

The 9,024 cells are not 9,024 independent observations. Nearby cells share the same underlying point process and the same boundary effects. Correlations and Gini values should be presented as descriptive summaries of one realization, not as estimates with inferential uncertainty.

This is finding M3.

---

## 9. Robustness and sensitivity

### 9.1 What was tested

| Dimension | Range tested | Source | What changes |
|---|---|---|---|
| Grid resolution | 300, 500, 1,000 m | `grid_resolution_sensitivity.csv` | active cells, max count, density, sparsity, origin |
| DBSCAN eps | 100, 200, 300, 500 m | `dbscan_sensitivity_results.csv` | cluster count, noise, max cluster |
| DBSCAN min_samples | 5, 10, 15, 20 | same | cluster count, noise, max cluster |
| KDE bandwidth | 100, 200, 300, 500, 750, 1,000 m | `kde_bandwidth_sensitivity.csv` | CV log-likelihood, downstream correlations, Jaccard, Gini |
| Data universe | 10,000 all records vs 9,768 flagged-excluded | audit | counts, top cell, DBSCAN totals |
| Projection | custom vs pyproj | audit | sub-mm agreement |
| Fixed bounds | exact, +1 m, shifted 1 km, tiny | audit | silent point loss / out-of-bounds cells |

### 9.2 Grid resolution

| Resolution | Active / total | Max count | Max density /km2 | Sparsity |
|---:|---:|---:|---:|---:|
| 300 m | 3,505 / 24,806 | 144 | 1,600 | 85.87% |
| 500 m | 2,006 / 9,024 | 153 | 612 | 77.77% |
| 1,000 m | 716 / 2,303 | 169 | 169 | 68.91% |

The monotonic trends are expected from aggregation. They do not establish scale robustness because the grids have different origins and are not nested (Section 5.4). The audit did not run a fixed-origin nested-grid comparison; that is a proposed experiment (M1).

### 9.3 DBSCAN parameter surface

The full sweep shows extreme dependence:

- clusters: 19 to 462;
- noise ratio: 2.93% to 93.54%;
- maximum cluster size: 142 to 5,041.

The Grid/DBSCAN comparison also moves with the DBSCAN parameters. The audit recomputed the adapter's Grid/DBSCAN metrics for 12 configurations (all eps {100, 200, 300, 500} and min_samples {5, 10, 20}; the 15 setting is omitted for brevity, but the pattern is the same):

| eps | min_samples | Clusters | Noise pts | Pearson | Spearman | Jaccard@20 |
|---:|---:|---:|---:|---:|---:|---:|
| 100 | 5 | 369 | 6,549 | 0.8819 | 0.4905 | 0.7391 |
| 100 | 10 | 90 | 8,376 | 0.7621 | 0.2757 | 0.6667 |
| 100 | 20 | 19 | 9,354 | 0.6331 | 0.1328 | 0.5385 |
| 200 | 5 | 462 | 3,240 | 0.9654 | 0.7068 | 0.9048 |
| 200 | 10 | 169 | 6,246 | 0.8807 | 0.4652 | 0.8182 |
| 200 | 20 | 38 | 8,555 | 0.7266 | 0.2379 | 0.7391 |
| 300 | 5 | 263 | 1,405 | 0.9882 | 0.8363 | 1.0000 |
| **300** | **10** | **165** | **3,469** | **0.9540** | **0.6646** | **1.0000** |
| 300 | 20 | 68 | 6,809 | 0.8385 | 0.4071 | 0.9048 |
| 500 | 5 | 64 | 293 | 0.9980 | 0.9535 | 1.0000 |
| 500 | 10 | 52 | 864 | 0.9920 | 0.8893 | 1.0000 |
| 500 | 20 | 59 | 2,695 | 0.9599 | 0.7272 | 0.9048 |

Across these 12 configurations:

- Pearson ranges 0.6331 to 0.9980;
- Spearman ranges 0.1328 to 0.9535;
- Jaccard@20 ranges 0.5385 to 1.0000.

The reported baseline is not a stable "agreement" result. At eps=500 m/min_samples=5, one cluster contains 5,041 points and Grid/DBSCAN Spearman is 0.954; at eps=100 m/min_samples=20, Spearman is 0.133. The comparison is dominated by how much of the point set DBSCAN labels as clustered, which is a parameter choice, not a property of the city.

This is finding H2 and reinforces C1.

### 9.4 KDE bandwidth

Section 7.6 gives the full table. Summary:

- Grid/KDE Pearson: 0.6315 to 0.9604;
- Grid/KDE Spearman: 0.6688 to 0.7451;
- Jaccard@20: 0.0526 to 0.6000;
- Gini KDE: 0.7727 to 0.9093.

The reported 500 m value is one point on a wide surface. The CV-selected 200 m value is a different point. Neither is "the" KDE result.

### 9.5 Data-universe sensitivity

| Quantity | All records | Flagged excluded | Delta |
|---|---:|---:|---:|
| Records | 10,000 | 9,768 | -232 |
| Grid cells | 9,024 | 9,024 | 0 |
| Active Grid cells | 2,006 | 2,006 | 0 |
| Grid count sum | 10,000 | 9,768 | -232 |
| Top cell count | 153 | 113 | -40 (-26.14%) |
| DBSCAN clusters | 165 | 161 | -4 |
| DBSCAN clustered | 6,531 | 6,285 | -246 |
| DBSCAN noise | 3,469 | 3,483 | +14 |
| Noise ratio | 34.69% | 35.66% | +0.97 pp |
| Largest cluster | 832 | 816 | -16 |
| Largest footprint (km2) | 21.909 | 21.756 | -0.153 |

The top 20 Grid cells contain 62 of the 232 flags (26.7% of flags) across 12 cells, and 62/857 = 7.23% of their records; the overall flag rate is 2.32%. The flags are spatially concentrated in the top cells. The top cell is 40/153 = 26.14% flagged. Phase 3's feasibility report documents the 153-to-113 drop (line 215). Phase 2 reports none of this. This is finding H1.

The rank of the top cell remains first after exclusion, so the headline "top cell" is rank-robust; its magnitude and margin are not. The DBSCAN cluster count changes by 4 and the largest cluster by 16 points. Both universes should be reported.

### 9.6 What is missing

The Phase 2 sensitivity suite does not include:

- a spatially blocked holdout or bootstrap;
- a land-masked or active-cell-only metric table alongside the full-grid table;
- a fixed-origin/nested multi-resolution MAUP test;
- a comparison of Grid/DBSCAN/KDE metrics across the full DBSCAN and KDE parameter surfaces (the saved CSVs contain only cluster/diagnostic counts for DBSCAN and only CV log-likelihood for KDE);
- a temporal stability check (e.g., split the 31.73 days into periods and compare hotspot rankings);
- a complaint-type stratification;
- a geocoding/positional-accuracy sensitivity;
- an external outcome or manual audit of top cells;
- an explicit tie policy for Jaccard;
- confidence intervals for any metric.

These omissions are not all equally important. The minimum set is in Section 12 and the final response.

---

## 10. Scientific validity assessment

### 10.1 Internal validity

**Strengths:**

- The projection is accurate to sub-millimetre against pyproj over the full NYC data extent.
- The grid counts are exact and conserved in the auto-fit case.
- DBSCAN and KDE use standard, well-tested libraries.
- The reported metrics reproduce exactly from the saved data.
- The pipeline is deterministic for the fixed config, apart from runtime.
- Phase 3's reconstruction of the 9,024-cell frame matches the saved Phase 2 artifact.

**Weaknesses:**

- The fixed-bounds path is unsafe (H5).
- The KDE CV is mislabeled and leaks (C2).
- The DBSCAN baseline is arbitrary and unstable (H2).
- The comparison metrics are computed over a zero-inflated rectangle (C3).
- There is no uncertainty quantification (M3).

Internal validity is adequate for a descriptive benchmark, not for a validation study.

### 10.2 Construct validity

This is the weakest dimension.

- **Grid vs DBSCAN:** DBSCAN's cell score is a subset count of Grid's cell count. The two are not independent operationalizations. Jaccard 1.0 and Pearson 0.954 are construct artifacts (C1).
- **Grid vs KDE:** KDE is a smoothed version of the same points. Positive correlation is expected. The comparison is between a discrete count and a continuous density on the same grid; the zero structures differ (2,006 vs 8,660 non-zero cells) (C3).
- **KDE vs DBSCAN:** Both are derived from the same points; DBSCAN clusters are local density components, KDE is a global smoothing. Correlation is expected but not a validation of either.
- **Gini:** computed over the rectangular frame including 77.77% zeros. It measures emptiness as much as inequality; it is not exposure-normalized (C3).
- **Agreement vs accuracy:** no ground truth, no external outcome, no manual audit. Agreement among three representations of the same data is not accuracy (H3).

Construct validity fails for the claim "the methods agree" and for the claim "Gini demonstrates reporting inequality." It is acceptable for the narrower claim "under these representations and parameters, the cell-level scores are correlated in this way."

### 10.3 External validity

- One city (NYC), one 10,000-record extract, 31.73 days.
- The extract is the latest 10,000 records, not a random sample or a complete census (Phase 3 report, lines 17 and 449).
- NYC 311 is a reporting stream, not a direct measure of waste generation. Reporting propensity varies by borough, neighborhood, language, tenure, and access.
- The complaint mix is pooled: 63.0% Dirty Condition, 34.0% Illegal Dumping, 1.85% Dumpster, 1.21% Litter Basket. Spatial processes may differ by type.
- The parameters (500 m, eps 300 m, min 10, h 500 m) are NYC-specific and were not selected by a pre-registered, spatially valid procedure.
- No Chennai data, boundary, land mask, or calibration exists in this phase.

External validity is limited to "a preliminary NYC 311 benchmark under these parameters." It does not support transfer to Chennai, other cities, or other time periods without recalibration.

### 10.4 Statistical conclusion validity

- No confidence intervals, no bootstrap, no spatial block resampling.
- No hypothesis tests; if tests were added naively, spatial autocorrelation would invalidate them.
- Metrics are computed on one realization; there is no repeated sampling.
- Parameter choices are not pre-registered; the KDE CV is random; the DBSCAN baseline is arbitrary.
- Multiple metrics are reported without a multiplicity framework, although they are descriptive rather than inferential.
- Ties affect Jaccard without a documented policy (M2).

The results are descriptive. They cannot support probabilistic or causal claims.

### 10.5 Conclusion validity

Supported conclusions:

- The pipeline can compute Grid, DBSCAN, and KDE representations on the NYC extract.
- Under the specified parameters, the cell-level scores have the reported correlations and overlaps.
- The 500 m frame is a 9,024-cell padded rectangle with 77.77% zero cells.
- The DBSCAN output is highly parameter-dependent and contains at least one very large chained cluster.
- The KDE bandwidth choice materially changes the comparison.
- The top cell's count is sensitive to the 232 burst flags, although its rank is stable.

Unsupported conclusions:

- "Grid and DBSCAN independently agree."
- "Jaccard 1.0 / Pearson 0.954 validates the methods."
- "200 m is the optimal KDE bandwidth selected by spatial CV."
- "The KDE result is robust to bandwidth."
- "Gini 0.887 demonstrates reporting inequality."
- "The methods are robust across scale/parameters."
- "165 DBSCAN clusters are 165 true hotspots."
- "Noise points are non-hotspots."
- "The 9,024-cell grid represents NYC."
- "The results transfer to Chennai."
- "Phase 2 is production-ready."
- "Phase 2 validates Phase 3."

### 10.6 Relationship to Phase 3

Phase 3 is outside this audit and remains frozen. Phase 3 reuses the 9,024-cell geometry and cell identities, not the Phase 2 scores; it recomputes temporal scores from the 9,768-record primary universe. It already documents the 9,024-cell rectangular frame, the 77.77% zero rate, and the 153-to-113 top-cell change. This audit does not reopen Phase 3 and does not invalidate its temporal evaluation. It does mean that Phase 2 cannot be cited as independent spatial validation for Phase 3, and that any Phase 2-derived "hotspot" narrative must carry the same zero-frame and parameter caveats.

### 10.7 Test evidence

The 20 passing spatial tests are necessary but not sufficient. They establish implementation behavior, not scientific validity. The adapter test's correlation thresholds are especially important to interpret correctly: they assert that the synthetic fixture produces the expected coupling, not that the coupling is meaningful.

---

## 11. Chennai transferability specification

**Status: proposal only. No Chennai data were acquired, processed, or analyzed. No Chennai experiment was run. No Chennai result is claimed.**

### 11.1 CRS and projection

- Chennai is at approximately 13.08 N, 80.27 E.
- The correct UTM zone is **44N, EPSG:32644**, central meridian 81 E.
- A pyproj check for central Chennai gives approximately `(420938.05, 1446395.14)` in EPSG:32644.
- Do not reuse the hardcoded zone-18N transform. Either:
  - use `pyproj` with an explicit `Transformer.from_crs(4326, 32644, always_xy=True)`, or
  - generalize the Snyder implementation with zone/central-meridian parameters and validate against pyproj.
- Validate over the full Chennai extent, not only the city center.
- Preserve `[longitude, latitude]` axis order in GeoJSON.
- Record the CRS and transformation parameters in the Chennai config and provenance metadata.

### 11.2 Geographic frame and land mask

- Define the study boundary from the Greater Chennai Corporation administrative boundary (wards/zones), not from the data extent.
- Use a fixed origin and fixed bounds for all resolutions; do not refit bounds per resolution or per data update.
- Build a land mask from authoritative boundary/water data (Bay of Bengal, Cooum/Adyar rivers, canals, lakes, ports, airports).
- Clip points to the land boundary and reject or flag points outside; do not silently drop them (H5).
- Report both:
  - the full land-cell frame (all land cells, including zero-report cells);
  - the active-cell frame (cells with at least one report in the analysis window).
- Do not describe the rectangular bounding box as "Chennai." Use "land-masked Greater Chennai frame."

### 11.3 Spatial units and MAUP

- Primary policy unit: corporation ward/zone, because that is the unit at which collection and enforcement decisions are made.
- Secondary units: fixed-origin metric grids at 250 m, 500 m, and 1,000 m, all sharing the same origin and nested where possible.
- Optional: geohash or road-network cells as a robustness check, not as the primary frame.
- Test MAUP explicitly:
  - compare ward-level and grid-level rankings;
  - compare nested 250/500/1,000 m grids sharing an origin;
  - test boundary/centroid assignment sensitivity (e.g., points near cell edges);
  - report rank correlation and top-k overlap across units.

### 11.4 Data requirements

Before any Chennai experiment, obtain and document:

- complaint/incident records with timestamp, latitude, longitude, complaint type/category, ward, status, and source;
- data-sharing permission, ethics/IRB review if human-subject data are involved, and a provenance record;
- geocoding quality: coordinate source, precision, and known errors;
- duplicate/burst flags: define the spatio-temporal window; keep flags; never treat them as confirmed duplicates without an audit;
- exposure covariates: population, road length, collection points/bins, commercial density, land use;
- temporal coverage: at least one full seasonal cycle if possible, including the northeast monsoon (October-December);
- reporting-process metadata: how complaints are received, whether duplicates are merged, and whether the extract is complete or truncated.

### 11.5 Duplicate/burst policy

- Pre-specify the primary universe: all records or flagged-excluded.
- If flagged-excluded is primary, report the all-record variant as sensitivity (and vice versa).
- Report the top-cell and top-cluster deltas, not only aggregate counts.
- Do not claim that flagged records are confirmed duplicates unless a manual audit establishes that.
- Document the burst window, grouping rule, and anchor selection.

### 11.6 DBSCAN recalibration

- Do not transfer eps=300 m/min_samples=10 from NYC.
- Use a k-distance plot and local density diagnostics to choose a candidate range.
- Test a grid of eps and min_samples around the candidate range.
- Report:
  - cluster count;
  - noise ratio;
  - cluster size distribution;
  - largest cluster size and footprint;
  - chaining diagnostics (e.g., number of clusters above a footprint threshold);
  - stability under row order and small parameter perturbations.
- Consider HDBSCAN or OPTICS as a sensitivity analysis, not as a replacement without justification.
- Do not call noise points "non-hotspots"; call them "points not meeting the density criterion at the chosen parameters."
- Avoid using raw cluster IDs as stable identifiers across runs.

### 11.7 KDE recalibration

- Do not transfer h=500 m or the NYC CV result.
- Candidate bandwidths should span the local hotspot scale (e.g., 100-2,000 m), with the final range justified by the ward/grid scale and the k-distance/density diagnostics.
- Replace random KFold with spatially blocked CV:
  - contiguous spatial blocks (e.g., 5 folds by ward or by contiguous zones);
  - a buffer of at least one bandwidth between training and validation;
  - report the full CV surface, not only the argmax;
  - report downstream top-k/Jaccard metrics, not only log-likelihood.
- Use a land mask and evaluate only on land cells, or apply an explicit edge correction.
- State clearly that KDE density is not a count; if comparing to counts, use expected counts on the same grid and state the conversion.
- Report bandwidth sensitivity for all downstream claims.

### 11.8 Comparison and evaluation design

- Pre-register the primary metric, support (land-masked full frame vs active cells), top-k values, tie policy, and parameter grid before seeing confirmatory results.
- Compute metrics on a common support:
  - Grid count vs KDE expected count (both in count units) or Grid density vs KDE density (both in per-km2 units);
  - DBSCAN clustered count as a separate representation, with the subset relationship to Grid made explicit;
  - do not present Grid/DBSCAN correlation as independent agreement.
- Report both full-land-frame and active-cell metrics.
- Use explicit tie policies for top-k Jaccard (e.g., deterministic secondary key by cell ID, and a sensitivity check under the opposite tie-break).
- Use spatially blocked bootstrap or block resampling for confidence intervals.
- Do not use naive p-values that ignore spatial autocorrelation.
- If an external outcome exists (collection tonnage, clean-up records, enforcement actions), validate against it. If not, conduct a manual audit of a stratified sample of top cells/clusters and report inter-rater agreement.
- Distinguish descriptive, exploratory, and confirmatory analyses.

### 11.9 Chennai-specific risks

| Risk | Why it matters | Mitigation |
|---|---|---|
| Reporting bias | Complaints reflect access, awareness, language, and trust, not only waste | Exposure normalization; reporting-propensity sensitivity |
| Coastal geometry | Bay of Bengal; KDE mass disperses into water; edge cells attenuated | Land mask; edge correction; coastal buffer |
| Monsoon seasonality | Spatial patterns may shift between dry and monsoon periods | Temporal stratification; full seasonal coverage |
| Ward size heterogeneity | Wards differ in area/population; MAUP | Ward-level exposure normalization; nested grids |
| Informal settlements | Formal address/geocoding may be sparse | Field validation; alternative data sources; uncertainty reporting |
| Road-network structure | Euclidean distance may not reflect collection access | Network-distance sensitivity; road-segment aggregation |
| Category mix | Different complaint types may have different spatial processes | Stratify or justify pooling |
| Data access/licensing | Chennai data may not be publicly available at the same granularity | Secure permission and provenance before analysis |
| Coordinate precision | Geocoding may be address-level or ward-centroid | Record precision; do not over-interpret fine grids |

### 11.10 Chennai readiness verdict

**Not ready.** The minimum prerequisites are:

1. data-sharing/ethics approval and a documented Chennai extract;
2. authoritative corporation boundary and land/water mask;
3. EPSG:32644 transformation validated against pyproj over the full extent;
4. a pre-specified duplicate/burst policy with both universes;
5. a pre-registered spatial unit, grid origin, and metric set;
6. DBSCAN and KDE calibration on Chennai, with spatially blocked CV and parameter surfaces;
7. external validation or a manual top-cell audit;
8. a written claim boundary that distinguishes descriptive from confirmatory results.

Until these exist, no Chennai transferability claim is permitted.

---

## 12. Prioritized corrective actions

### 12.1 Critical

#### C1. Stop treating Grid/DBSCAN agreement as independent validation

**Evidence:** `spatial_adapter.py:171-201`; 84.20% identical cell counts; top-20 99.88% clustered; 19/20 fully clustered; Jaccard@20 1.0; Pearson 0.954.

**Required action (choose one):**

- **Preferred:** reframe Phase 2 as a descriptive comparison of three representations, remove all "agreement," "convergence," "independent confirmation," and "validation" language, and state explicitly that Grid and DBSCAN share the same points and that DBSCAN's cell score is a clustered subset of the Grid count.
- **Alternative:** redesign the comparison around an external outcome or ground truth, so that "agreement" is replaced by accuracy against an independent criterion. Adding more correlations between the same three representations will not fix the construct.

**Acceptance criterion:** no paper sentence claims independent method agreement; the structural relationship is stated in the methods and limitations; any remaining correlation is labeled descriptive.

#### C2. Replace the random-fold KDE CV and reconcile the bandwidth

**Evidence:** `kde_estimator.py:275, 288, 300`; random `KFold(shuffle=True)`; 200 m selected but 500 m used (`spatial_config.yaml:48`; `exp1_spatial_comparison.py:80, 112, 246`); blocked diagnostics select 1,000 m.

**Required action:**

- implement spatially blocked CV with contiguous blocks and a buffer of at least one bandwidth;
- report the full CV surface and the downstream Grid/KDE metrics for every candidate;
- either use the selected bandwidth consistently in the comparison or explicitly justify 500 m as a pre-specified scale, not as a CV optimum;
- remove the "spatial cross-validated" claim from the current implementation;
- make figure titles data-driven, not hardcoded.

**Acceptance criterion:** the CV method is spatial by construction; the bandwidth used in the reported experiment is the same as the one justified in the text; the sensitivity table is reported; no "optimal bandwidth" claim without a valid selection procedure.

#### C3. Recompute metrics on a common, meaningful support

**Evidence:** 9,024-cell rectangular frame; 7,018 zeros (77.77%); full-grid Gini 0.8869/0.8136/0.9505 vs active-cell 0.4914/0.3914/0.7775; Grid 2,006 non-zero vs KDE 8,660; 1,172 active Grid cells with zero DBSCAN.

**Required action:**

- report a land-masked or active-cell metric table alongside the full-frame table;
- state the support and zero structure for every metric;
- replace or supplement the full-frame Gini with a Lorenz/Gini computed on inhabited/land cells, and report the zero-inflation separately;
- compute Grid/KDE comparisons in common units (count vs expected count, or density vs density);
- add an explicit tie policy for Jaccard;
- add spatially blocked bootstrap confidence intervals.

**Acceptance criterion:** every metric has a stated support and unit; Gini is not presented as a reporting-inequality measure without the zero-frame caveat; Grid/DBSCAN is not presented as independent.

### 12.2 High

#### H1. Report both data universes

Rerun Phase 2 on all 10,000 and flagged-excluded 9,768 records. Report Grid, DBSCAN, KDE, top-cell, and top-cluster deltas. At minimum, report the top cell 153-to-113 change and the DBSCAN 165-to-161 cluster change.

**Acceptance criterion:** both universes appear in the results; the primary universe is justified; no claim depends on the unflagged universe alone.

#### H2. Justify or sensitivity-test DBSCAN

Add a k-distance plot and a domain rationale for eps/min_samples; report the full parameter surface for the comparison metrics, not only cluster counts; report largest-cluster size and footprint; discuss chaining; test stability under row order and small perturbations.

**Acceptance criterion:** the baseline parameters are justified, or the results are presented as one point on a reported surface; no "165 hotspots" claim.

#### H3. Add external validation or narrow the claims

If an independent outcome exists, validate top cells/clusters against it. If not, conduct a manual audit of a stratified sample and report agreement/uncertainty. Otherwise, remove "validated," "accurate," and "confirmed" language.

**Acceptance criterion:** every accuracy/validation claim has an external criterion; descriptive claims are labeled descriptive.

#### H4. Land mask and coastal/edge treatment

Build a land mask; report land-masked metrics; apply an edge correction or at least quantify edge attenuation; do not interpret water-cell density as hotspot evidence.

**Acceptance criterion:** the frame is described as a rectangular scaffold or a land mask, not as the city; KDE edge behavior is reported.

#### H5. Validate fixed bounds and prevent silent point loss

Add a check that every point lies inside `bounds_utm`; either clip with an explicit count or raise an error. Make `include_empty_cells=True` and `False` agree on the point total. Add regression tests for shifted/tiny bounds.

**Acceptance criterion:** no silent loss; out-of-bounds counts are logged or rejected; tests cover the failure mode.

### 12.3 Medium

#### M1. Fixed-origin multi-resolution MAUP test

Use one origin and nested 250/500/1,000 m grids; compare rankings and top-k overlap. Do not infer scale robustness from resolution-specific auto-bounds.

#### M2. Explicit Jaccard tie policy

Define a deterministic secondary key and report sensitivity under at least one alternative tie-break. The current `argsort` order is an artifact of the Grid-count sort.

#### M3. Uncertainty and spatial dependence

Add spatially blocked bootstrap confidence intervals for the main metrics; avoid naive p-values; report the number of independent spatial units, not just 9,024 cells.

#### M4. KDE padding and zero-count top cells

Either implement the documented `3 * bandwidth` padding or correct the docstring; report edge attenuation; disclose that KDE top-20 includes zero-count cells at 500 m.

#### M5. Figure and config consistency

Replace hardcoded "h=500m," "eps=300m," and "min=10" figure titles with values read from the config. Fix the DBSCAN panel, which currently plots all points with the label "Noise / Sparse" (`exp1_spatial_comparison.py:218-221`) and only top-15 centroids. The figure should distinguish noise from clustered points or label the gray layer as "all reports."

#### M6. Integrate Phase 2 into reproduction

Add `exp1` and `exp2` to `run_all.py` or a documented Phase 2 runner; update `research/README.md` with the Phase 2 pipeline and outputs. The current one-command reproduction does not reproduce Phase 2.

#### M7. Do not select DBSCAN by maximum cluster count

`exp2` returns `dbscan_df.sort_values("n_clusters", ascending=False).iloc[0]` as "best." More clusters is not a quality criterion; it selects the most fragmented solution. Replace with a pre-specified criterion or remove the "best" label. Also avoid raw cluster IDs as stable identifiers; the largest cluster footprint is 21.9 km2 at baseline.

### 12.4 Low

#### L1. Correct min_samples documentation

State that sklearn's `min_samples` includes the point itself.

#### L2. Remove the GeoJSON `crs` member or stop claiming RFC 7946

RFC 7946 says a CRS object MUST NOT be included; `geojson_exporter.py:23-26` includes one. Either remove it or change the compliance claim.

#### L3. CRS dependency and tests

Add `pyproj` as an optional validation dependency (or use it directly), and add a sub-metre pyproj comparison test. The current tests only require 1 m benchmark agreement.

#### L4. Cell ID stability

Document that cell IDs depend on the data-derived origin and `int(res)`; use a fixed administrative origin and a resolution key for Chennai; avoid using IDs as stable cross-version identifiers.

#### L5. Claim and documentation hygiene

Fix the "top 10 zones" wording in `paper_claims.md:32` if the analysis unit is 500 m cells; replace the vague "Gini coefficient reported" with the exact value and support, or remove it. Clarify that runtime metrics are not directly comparable (KDE fit excludes evaluation; Grid benchmark is active-cell only; DBSCAN includes summary construction).

---

## 13. Permitted and prohibited paper claims

### 13.1 Permitted claims (with exact qualification)

| Claim | Permitted wording | Required qualification |
|---|---|---|
| Implementation | "We implement Grid, DBSCAN, and Gaussian KDE representations of NYC 311 waste reports on a common 500 m UTM 18N tessellation." | State EPSG:32618, 10,000-record extract, 9,024 cells. |
| Descriptive comparison | "Under eps=300 m, min_samples=10, and h=500 m, Grid and DBSCAN cell scores are highly correlated (Pearson 0.954; Spearman 0.665); KDE is less concordant (Pearson 0.744; Spearman 0.693; Jaccard@20 0.176)." | Call it descriptive; state that Grid/DBSCAN share the same points and that DBSCAN is a clustered subset. |
| Parameter sensitivity | "The comparison is sensitive to parameterization: across 12 DBSCAN settings, Grid/DBSCAN Pearson ranged 0.633-0.998 and Jaccard@20 0.538-1.000; across six KDE bandwidths, Grid/KDE Pearson ranged 0.632-0.960 and Jaccard@20 0.053-0.600." | Label as audit/sensitivity results; do not present one setting as robust. |
| Frame description | "The 9,024-cell 500 m frame is a padded rectangular UTM bounding box; 77.77% of cells have zero reports over 31.73 days." | Do not call it NYC land area or a complete census. |
| Gini with support | "Over all 9,024 cells, the Gini of the Grid score is 0.887; over the 2,006 active cells it is 0.491. The full-frame value is dominated by structural zeros." | Report both supports; do not claim reporting inequality from the full-frame value alone. |
| Burst sensitivity | "Excluding 232 flagged burst records reduces the top cell from 153 to 113 reports (-26.14%) while it remains rank 1; DBSCAN clusters fall from 165 to 161." | State that flags are candidates, not confirmed duplicates; report both universes. |
| Projection validation | "The custom EPSG:4326-to-EPSG:32618 transform agrees with pyproj to within 0.0002 m over the 10,000-point NYC extent." | Add this as a methods validation; do not generalize to other zones. |
| Implementation reproducibility | "The reported counts and metrics reproduce exactly from the saved unified tessellation." | Runtime is hardware-dependent and not part of the claim. |
| Limitations | "This is a single-city, single-extract, descriptive benchmark with no ground truth; agreement among representations is not accuracy." | Mandatory in the discussion. |

### 13.2 Prohibited claims

| Prohibited claim | Why |
|---|---|
| "Grid, DBSCAN, and KDE independently confirm the same hotspots." | Grid/DBSCAN are mechanically coupled; KDE is a smoothed version of the same points. |
| "Jaccard@20 = 1.0 or Pearson = 0.954 validates DBSCAN/Grid." | The metrics are structurally induced and are not compared to ground truth. |
| "The methods converge / agree strongly / are consistent." | "Agreement" is construct-dependent and parameter-dependent; use "descriptive correlation" instead. |
| "KDE bandwidth was selected by spatial cross-validation." | The implementation uses random KFold. |
| "200 m is the optimal KDE bandwidth." | The selection procedure is invalid; the reported experiment uses 500 m; blocked diagnostics select 1,000 m. |
| "The KDE result is robust to bandwidth." | Grid/KDE Pearson ranges 0.632-0.960 and Jaccard@20 0.053-0.600 across bandwidths. |
| "Gini 0.887 demonstrates reporting inequality." | The full-frame Gini is dominated by 77.77% structural zeros and is not exposure-normalized. |
| "The results are robust across grid resolutions." | The 300/500/1,000 m grids have different origins and are not nested; the sensitivity table does not test a common frame. |
| "165 DBSCAN clusters are 165 true hotspots." | The cluster count is parameter-dependent (19-462) and the largest cluster is a 21.9 km2 chained component. |
| "Noise points are non-hotspots." | DBSCAN noise is relative to eps/min_samples; changing eps changes the noise rate from 2.93% to 93.54%. |
| "The 9,024-cell grid represents NYC." | It is a padded rectangle including water and unpopulated areas. |
| "The 10,000-record extract is a complete census." | It is the latest 10,000 records over 31.73 days, not a complete municipal census. |
| "The results transfer to Chennai." | No Chennai data, boundary, land mask, CRS validation, or calibration exists. |
| "Phase 2 is production-ready / validated for deployment." | No external validation, no integration, no operational evaluation; the app uses a different geohash/radius engine. |
| "Phase 2 validates Phase 3." | Phase 3 uses the geometry, not the Phase 2 scores; Phase 2 has no ground truth. |
| "Phase 4 has started." | No Phase 4 work was performed. |

### 13.3 Safe one-sentence summary for the paper

> "On a 10,000-record NYC 311 waste extract, we computed Grid, DBSCAN, and Gaussian KDE representations on a common 500 m UTM 18N tessellation; the cell-level scores are strongly correlated in the reported parameterization, but the comparison is descriptive, is sensitive to DBSCAN and KDE parameterization, and is not an external validation of hotspot accuracy."

---

## Appendix A. Commands and outcomes

| Command | Outcome |
|---|---|
| `python -c "..."` environment check | Python 3.11.5; numpy 1.26.4; pandas 3.0.5; scipy 1.11.1; sklearn 1.9.0; pyproj absent |
| `python -m pip install --quiet --target ... pyproj` | pyproj installed into a temporary target outside the repository |
| `python phase2_audit_repro.py` | Reproduced 10,000 rows, grid 9,024/2,006, DBSCAN 165/6,531/3,469, all metrics, KDE CV, and bandwidth-200 metrics |
| `python -c "... pyproj ..."` | Custom transform vs pyproj max 0.0001581879 m; round-trip sub-mm |
| `python dbscan_sens_audit.py` | 12-config Grid/DBSCAN comparison table; Pearson 0.6331-0.9980, Spearman 0.1328-0.9535, Jaccard 0.5385-1.0 |
| `python kde_bw_audit.py` | Six-bandwidth Grid/KDE table; Pearson 0.6315-0.9604, Jaccard 0.0526-0.6000 |
| `python final_checks.py` | Burst/top-20/cluster/fixed-bounds checks; largest cluster 832 / 21.909 km2; fixed-bounds silent loss confirmed |
| `python -B -m pytest ... -q -p no:cacheprovider` | 20 passed in 20.41 s |
| `git status --short research` | No pre-existing research file was modified; the only new research file is this report |
| `Get-FileHash ...` | SHA-256 values recorded in Section 3.4 |

## Appendix B. Files inspected

| File | Inspection |
|---|---|
| `research/spatial/coordinate_transform.py` | Full read; CRS constants, forward/inverse, axis order |
| `research/spatial/grid_aggregator.py` | Full read; bounds, cell assignment, empty cells, geohash |
| `research/spatial/spatial_adapter.py` | Full read; mapping, normalization, Gini, Jaccard |
| `research/spatial/dbscan_clusterer.py` | Full read; DBSCAN, summaries, sweep |
| `research/spatial/kde_estimator.py` | Full read; KDE, grid evaluation, heuristics, CV |
| `research/spatial/geojson_exporter.py` | Full read; CRS member, geometry export |
| `research/spatial/__init__.py` | Read |
| `research/experiments/exp1_spatial_comparison.py` | Full read; 10,000 records, config use, figures |
| `research/experiments/exp2_parameter_sensitivity.py` | Full read; grid/DBSCAN/KDE sensitivity |
| `research/experiments/exp5_duplicate_sensitivity.py` | Grep-level inspection; Phase 3 context only |
| `research/configs/spatial_config.yaml` | Full read |
| `research/config.yaml` | Full read; synthetic-engine config, not Phase 2 |
| `research/run_all.py` | Partial read/grep; Phase 2 not invoked |
| `research/README.md` | Full read; no Phase 2 pipeline |
| `research/paper_claims.md` | Full read; vague Gini/zones claim |
| `research/results/spatial/spatial_comparison_metrics.json` | Full read |
| `research/results/spatial/unified_tessellation_scores.csv` | Parsed and analyzed |
| `research/results/spatial/kde_bandwidth_sensitivity.csv` | Parsed and reproduced |
| `research/results/spatial/grid_resolution_sensitivity.csv` | Parsed and reproduced |
| `research/results/spatial/dbscan_sensitivity_results.csv` | Parsed and reproduced |
| `research/data/nyc311/cleaned/nyc311_cleaned.csv` | Parsed and analyzed |
| `research/data/nyc311/cleaned/metadata.json` | Full read |
| `research/data/nyc311/DATA_QUALITY_REPORT.md` | Partial read |
| `research/data_foundation/cleaner.py` | Full read; burst flags |
| `research/data_foundation/validator.py` | Full read; coordinate validation |
| `research/data_foundation/config.py` | Full read; bbox |
| `research/data_foundation/loader.py` | Full read; provenance |
| `research/tests/test_coordinate_transform.py` | Full read; tests |
| `research/tests/test_grid.py` | Full read; tests |
| `research/tests/test_dbscan.py` | Full read; tests |
| `research/tests/test_kde.py` | Full read; tests |
| `research/tests/test_spatial_adapter.py` | Full read; tests |
| `research/tests/test_pipeline_e2e.py` | Grep-level; side-effect awareness |
| `research/tests/conftest.py` | Full read; path setup |
| `research/requirements.txt` | Full read; no pyproj/GIS dependency |
| `research/reports/phase3_independent_audit.md` | Read; audit precedent |
| `research/reports/phase3_feasibility_report.md` | Grep/partial; Phase 2 frame and 9,768/10,000 context |
| `research/reports/phase3_experimental_report.md` | Grep/partial; Phase 3 primary universe |
| `docs/review1/implementation_inventory.md` | Grep/partial; Phase 2 not integrated into app |

## Appendix C. Audit evidence boundaries

- The audit did not rerun `exp1_spatial_comparison.py` as a script, because that would write into `research/results/spatial/`. It reproduced the same computations in memory and temp scripts.
- The audit did not rerun `exp2_parameter_sensitivity.py` as a script, for the same reason. It reproduced the saved CV and sweep values and added independent comparison-metric sweeps.
- The audit did not acquire, inspect, or process Chennai data.
- The audit did not modify Phase 1, Phase 2 source, Phase 3 source/results, the cleaned dataset, configs, or figures.
- The audit did not start Phase 4.
- The audit did not establish production readiness and does not imply it.

## Appendix D. Minimum additional experiments

These are the minimum experiments needed before Phase 2 can support anything beyond a descriptive preliminary benchmark. They are proposed, not executed.

| ID | Experiment | Purpose | Minimum output |
|---|---|---|---|
| E1 | Rerun Phase 2 on 10,000 and 9,768 universes | Quantify burst sensitivity | Full metric table, top-cell/top-cluster deltas |
| E2 | Buffered spatially blocked KDE CV | Replace random KFold | CV surface; selected bandwidth; downstream metrics |
| E3 | DBSCAN parameter surface with comparison metrics | Replace arbitrary baseline | Pearson/Spearman/Jaccard/Gini by eps/min; k-distance plot; largest-cluster footprint |
| E4 | Common-support metrics (land-masked/active cells) | Fix Gini/zero-frame | Full-frame and active-cell tables; explicit units |
| E5 | Fixed-origin nested 250/500/1,000 m grids | Test MAUP | Rank/top-k stability across scales |
| E6 | External validation or manual top-cell audit | Replace agreement with accuracy | Accuracy/agreement estimate and uncertainty |
| E7 | Spatially blocked bootstrap | Quantify uncertainty | CIs for primary metrics |

For Chennai, add the prerequisites in Section 11.10 before any experiment.
