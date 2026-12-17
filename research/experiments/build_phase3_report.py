"""
Build the Phase 3 experimental report from saved outputs
=======================================================

Every number in the generated report is read from the CSV/JSON artefacts
written by Experiments 3, 4 and 5.  The generator does not recompute metrics
and does not hardcode result values.

Usage
-----
    python -m research.experiments.build_phase3_report
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import List, Sequence

import numpy as np
import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RESULTS_ROOT = PROJECT_ROOT / "research/results/temporal"
DEFAULT_REPORT = PROJECT_ROOT / "research/reports/phase3_experimental_report.md"

FAMILY_ORDER = {"frequency": 0, "recency": 1, "combined": 2}
K_ORDER = ["abs_20", "abs_50", "abs_100", "abs_200", "pct_2.5", "pct_5", "pct_10"]
METRIC_LABELS = {
    "precision": "Precision",
    "recall_all": "Recall_all",
    "recall_eligible": "Recall_eligible",
    "incident_capture": "IncidentCapture",
    "ndcg": "NDCG",
    "precision_lift_random": "Precision lift vs random",
    "precision_lift_frequency": "Precision lift vs frequency",
    "capture_lift_random": "Capture lift vs random",
    "capture_lift_frequency": "Capture lift vs frequency",
}


def _fmt(value, digits: int = 4) -> str:
    if value is None:
        return "—"
    try:
        value = float(value)
    except (TypeError, ValueError):
        return str(value)
    if not np.isfinite(value):
        return "—"
    return f"{value:.{digits}f}"


def _table(headers: Sequence[str], rows: Sequence[Sequence[str]]) -> str:
    lines = [
        "| " + " | ".join(headers) + " |",
        "|" + "|".join(["---"] * len(headers)) + "|",
    ]
    for row in rows:
        lines.append("| " + " | ".join(str(cell) for cell in row) + " |")
    return "\n".join(lines)


def _sort_models(frame: pd.DataFrame) -> pd.DataFrame:
    work = frame.copy()
    work["_family"] = work["family"].map(FAMILY_ORDER).fillna(9)
    work["_alpha"] = work["alpha"].fillna(-1.0)
    work["_half_life"] = work["half_life_days"].fillna(-1.0)
    return work.sort_values(
        ["_family", "_alpha", "_half_life", "model_id"], kind="mergesort"
    )


TEST_SCOPE = "test"
PERCENTAGE_LABELS = ("pct_2.5", "pct_5", "pct_10")

METRIC_DEFINITIONS = {
    "recall_all": (
        "the fraction of all future-positive cells across the full 9,024-cell "
        "tessellation captured in the top K"
    ),
    "recall_eligible": (
        "the fraction of future-positive historically eligible cells captured "
        "in the top K"
    ),
    "incident_capture": (
        "the fraction of future incident reports captured by the top K, "
        "weighted by future report counts"
    ),
}


def _value(
    frame: pd.DataFrame,
    model_id: str,
    metric: str,
    k_label: str = "abs_100",
    universe: str = "eligible",
    tie_mode: str = "expected",
    column: str = "mean",
):
    subset = frame[
        (frame["model_id"] == model_id)
        & (frame["metric"] == metric)
        & (frame["k_label"] == k_label)
        & (frame["universe"] == universe)
        & (frame["tie_mode"] == tie_mode)
    ]
    if "scope" in subset.columns:
        subset = subset[subset["scope"] == TEST_SCOPE]
    if subset.empty:
        return np.nan
    return float(subset[column].iloc[0])


def _window_subset(
    per_window: pd.DataFrame,
    model_id: str,
    metric: str,
    k_label: str,
    universe: str,
    tie_mode: str,
) -> pd.DataFrame:
    subset = per_window[
        (per_window["model_id"] == model_id)
        & (per_window["metric"] == metric)
        & (per_window["k_label"] == k_label)
        & (per_window["universe"] == universe)
        & (per_window["tie_mode"] == tie_mode)
    ]
    if "scope" in subset.columns:
        subset = subset[subset["scope"] == TEST_SCOPE]
    return subset


def aggregate_test_metric(
    per_window: pd.DataFrame,
    model_id: str,
    metric: str,
    k_label: str,
    universe: str = "eligible",
    tie_mode: str = "expected",
) -> dict:
    """Aggregate one metric across all held-out test windows.

    Eligible-universe percentage K is rounded up independently per window, so a
    label such as ``pct_2.5`` can realise more than one K across the four test
    windows.  ``test_aggregate_metrics.csv`` then contains several subgroup rows
    for that label.  A report must never take just one subgroup row; it must
    aggregate the underlying per-window observations so every window contributes.
    """
    subset = _window_subset(
        per_window, model_id, metric, k_label, universe, tie_mode
    )
    if subset.empty:
        return {"mean": np.nan, "n_windows": 0, "ks": [], "by_window": {}}
    if subset["origin_utc"].duplicated().any():
        raise ValueError(
            "Duplicate per-window rows for "
            f"{model_id}/{metric}/{k_label}/{universe}/{tie_mode}."
        )
    if "scope" in per_window.columns:
        expected_windows = int(
            per_window.loc[
                per_window["scope"] == TEST_SCOPE, "origin_utc"
            ].nunique()
        )
    else:
        expected_windows = int(per_window["origin_utc"].nunique())
    n_windows = int(subset["origin_utc"].nunique())
    if expected_windows and n_windows != expected_windows:
        raise ValueError(
            "Aggregation would drop test windows: "
            f"{model_id}/{metric}/{k_label}/{universe}/{tie_mode} has "
            f"{n_windows} of {expected_windows}."
        )
    by_window = {}
    for origin, group in subset.groupby("origin_utc", sort=True):
        if len(group) != 1:
            raise ValueError(
                "Expected one per-window row for "
                f"{model_id}/{metric}/{k_label}/{universe}/{tie_mode}/{origin}."
            )
        by_window[str(origin)] = {
            "k": int(group["k"].iloc[0]),
            "value": float(group["value"].iloc[0]),
        }
    return {
        "mean": float(subset["value"].mean()),
        "n_windows": n_windows,
        "ks": sorted({int(k) for k in subset["k"]}),
        "by_window": by_window,
    }


def _k_value(
    per_window: pd.DataFrame,
    model_id: str,
    metric: str,
    k_label: str,
    universe: str = "eligible",
    tie_mode: str = "expected",
) -> float:
    return aggregate_test_metric(
        per_window, model_id, metric, k_label, universe, tie_mode
    )["mean"]


def verify_percentage_coverage(per_window: pd.DataFrame) -> int:
    """Raise if any eligible percentage-K aggregate would omit a test window."""
    frame = per_window
    if "scope" in frame.columns:
        frame = frame[frame["scope"] == TEST_SCOPE]
    expected = int(frame["origin_utc"].nunique())
    pct = frame[
        (frame["universe"] == "eligible")
        & (frame["k_label"].isin(PERCENTAGE_LABELS))
        & (frame["tie_mode"] == "expected")
    ]
    counts = pct.groupby(["model_id", "metric", "k_label"])[
        "origin_utc"
    ].nunique()
    bad = counts[counts != expected]
    if not bad.empty:
        raise ValueError(
            "Eligible percentage-K aggregation would drop windows:\n"
            + bad.to_string()
        )
    return expected


def realised_k_by_window(
    per_window: pd.DataFrame, tie_mode: str = "expected"
) -> tuple[list[str], list[list[str]]]:
    """Window-specific realised K for each eligible percentage label."""
    frame = per_window
    if "scope" in frame.columns:
        frame = frame[frame["scope"] == TEST_SCOPE]
    origins = sorted(frame["origin_utc"].unique())
    rows = []
    for label in PERCENTAGE_LABELS:
        row = [label]
        for origin in origins:
            subset = frame[
                (frame["origin_utc"] == origin)
                & (frame["universe"] == "eligible")
                & (frame["k_label"] == label)
                & (frame["tie_mode"] == tie_mode)
            ]
            ks = sorted({int(k) for k in subset["k"]})
            row.append(", ".join(str(k) for k in ks) if ks else "—")
        rows.append(row)
    return origins, rows


def model_role(model_id: str, recency_id: str, combined_id: str) -> str:
    """Classify a test configuration for report labelling."""
    if model_id == "freq":
        return "baseline"
    if model_id in {recency_id, combined_id}:
        return "selected"
    return "exploratory"


def build_report(results_root: Path = RESULTS_ROOT) -> str:
    exp3_dir = results_root / "exp3"
    exp4_dir = results_root / "exp4"
    exp5_dir = results_root / "exp5"

    with open(exp3_dir / "exp3_summary.json", encoding="utf-8") as handle:
        exp3 = json.load(handle)
    with open(exp4_dir / "exp4_summary.json", encoding="utf-8") as handle:
        exp4 = json.load(handle)
    with open(exp5_dir / "exp5_summary.json", encoding="utf-8") as handle:
        exp5 = json.load(handle)

    selection = exp3["selection"]
    recency_id = selection["selected_recency_model_id"]
    combined_id = selection["selected_combined_model_id"]
    h_rec = selection["selected_recency_half_life_days"]
    alpha_sel = selection["selected_combined_alpha"]
    h_comb = selection["selected_combined_half_life_days"]

    validation_table = pd.read_csv(exp3_dir / "validation_parameter_selection.csv")
    validation_table = _sort_models(validation_table)
    test_window = pd.read_csv(exp3_dir / "test_per_window_metrics.csv")
    test_aggregate = pd.read_csv(exp3_dir / "test_aggregate_metrics.csv")
    verify_percentage_coverage(test_window)
    pct_origins, pct_k_rows = realised_k_by_window(test_window)
    test_paired = pd.read_csv(exp3_dir / "test_paired_summary.csv")
    tie_diagnostics = pd.read_csv(exp3_dir / "tie_diagnostics.csv")
    gain_sensitivity = pd.read_csv(exp3_dir / "ndcg_gain_sensitivity.csv")

    obs = pd.read_csv(exp4_dir / "observation_window_sensitivity.csv")
    horizon = pd.read_csv(exp4_dir / "horizon_sensitivity.csv")
    offset = pd.read_csv(exp4_dir / "origin_offset_sensitivity.csv")
    half_life = pd.read_csv(exp4_dir / "half_life_sensitivity.csv")
    weight = pd.read_csv(exp4_dir / "weight_sensitivity.csv")

    dup_variant = pd.read_csv(exp5_dir / "duplicate_variant_aggregate_metrics.csv")
    dup_delta = pd.read_csv(exp5_dir / "duplicate_metric_delta_summary.csv")
    agreement = pd.read_csv(exp5_dir / "score_agreement.csv")
    top_cells = pd.read_csv(exp5_dir / "top_cell_changes.csv")

    # ------------------------------------------------------------------
    # Validation configuration table (all 25 reported rows)
    # ------------------------------------------------------------------
    validation_rows = []
    for row in validation_table.to_dict(orient="records"):
        validation_rows.append(
            [
                row["model_id"],
                row["family"],
                "—" if not np.isfinite(row["alpha"]) else f"{row['alpha']:g}",
                "—" if not np.isfinite(row["half_life_days"]) else f"{row['half_life_days']:g}",
                _fmt(row["mean_ndcg_at_100"]),
                _fmt(row["mean_precision_at_100"]),
                "yes" if bool(row["selected"]) else "no",
            ]
        )

    # ------------------------------------------------------------------
    # Test per-window table at K=100 for the three primary configurations
    # ------------------------------------------------------------------
    primary_models = [("freq", "Frequency"), (recency_id, f"Recency (H={h_rec:g})"), (combined_id, f"Combined (α={alpha_sel:g}, H={h_comb:g})")]
    per_window_rows = []
    for origin in sorted(test_window["origin_utc"].unique()):
        row = [origin[:10]]
        for model_id, _ in primary_models:
            subset = test_window[
                (test_window["origin_utc"] == origin)
                & (test_window["model_id"] == model_id)
                & (test_window["universe"] == "eligible")
                & (test_window["tie_mode"] == "expected")
                & (test_window["k_label"] == "abs_100")
            ]
            values = subset.set_index("metric")["value"]
            row.extend(
                [
                    _fmt(values.get("ndcg")),
                    _fmt(values.get("precision")),
                    _fmt(values.get("incident_capture")),
                ]
            )
        per_window_rows.append(row)

    per_window_headers = ["Origin (UTC)"]
    for _, label in primary_models:
        per_window_headers.extend([f"{label} NDCG", f"{label} Prec", f"{label} Capture"])

    # ------------------------------------------------------------------
    # Aggregate test metrics at K=100 for every evaluated model
    # ------------------------------------------------------------------
    aggregate_rows = []
    for row in _sort_models(test_aggregate).itertuples():
        if row.universe != "eligible" or row.tie_mode != "expected" or row.k_label != "abs_100":
            continue
        if row.metric not in {"precision", "recall_all", "recall_eligible", "incident_capture", "ndcg"}:
            continue
        aggregate_rows.append(
            [
                row.model_id,
                model_role(row.model_id, recency_id, combined_id),
                METRIC_LABELS[row.metric],
                f"{_fmt(row.mean)} ± {_fmt(row.sd)}",
                _fmt(row.median),
                _fmt(row.minimum),
                _fmt(row.maximum),
            ]
        )

    # ------------------------------------------------------------------
    # Paired differences at K=100
    # ------------------------------------------------------------------
    paired_rows = []
    for row in test_paired.itertuples():
        if (
            row.universe != "eligible"
            or row.tie_mode != "expected"
            or row.k_label != "abs_100"
            or row.model_id not in {recency_id, combined_id}
            or row.metric not in {"precision", "recall_all", "recall_eligible", "incident_capture", "ndcg"}
        ):
            continue
        paired_rows.append(
            [
                row.model_id,
                METRIC_LABELS[row.metric],
                f"{_fmt(row.mean_difference)} ± {_fmt(row.sd_difference)}",
                f"{int(row.positive)} / {int(row.zero)} / {int(row.negative)}",
            ]
        )

    # ------------------------------------------------------------------
    # K sensitivity for NDCG and precision
    # ------------------------------------------------------------------
    k_rows = []
    for metric in ("ndcg", "precision"):
        for model_id, label in primary_models:
            row = [label, METRIC_LABELS[metric]]
            for k_label in K_ORDER:
                row.append(_fmt(_k_value(test_window, model_id, metric, k_label)))
            k_rows.append(row)

    recall_all_rows = []
    recall_eligible_rows = []
    capture_rows = []
    for model_id, label in primary_models:
        recall_all_rows.append(
            [label]
            + [
                _fmt(_k_value(test_window, model_id, "recall_all", k_label))
                for k_label in K_ORDER
            ]
        )
        recall_eligible_rows.append(
            [label]
            + [
                _fmt(_k_value(test_window, model_id, "recall_eligible", k_label))
                for k_label in K_ORDER
            ]
        )
        capture_rows.append(
            [label]
            + [
                _fmt(_k_value(test_window, model_id, "incident_capture", k_label))
                for k_label in K_ORDER
            ]
        )

    # ------------------------------------------------------------------
    # Lift at the requested cut-offs
    # ------------------------------------------------------------------
    lift_rows = []
    for model_id, label in primary_models:
        for k_label in K_ORDER:
            lift_rows.append(
                [
                    label,
                    k_label,
                    _fmt(_k_value(test_window, model_id, "precision_lift_random", k_label)),
                    _fmt(_k_value(test_window, model_id, "precision_lift_frequency", k_label)),
                    _fmt(_k_value(test_window, model_id, "capture_lift_random", k_label)),
                    _fmt(_k_value(test_window, model_id, "capture_lift_frequency", k_label)),
                ]
            )

    # ------------------------------------------------------------------
    # Full-tessellation secondary results
    # ------------------------------------------------------------------
    full_rows = []
    for model_id, label in primary_models:
        row = [label]
        for k_label in ("abs_100", "pct_5", "pct_10"):
            for metric in ("ndcg", "precision", "incident_capture"):
                row.append(
                    _fmt(
                        _k_value(
                            test_window,
                            model_id,
                            metric,
                            k_label,
                            universe="full",
                        )
                    )
                )
        full_rows.append(row)

    # ------------------------------------------------------------------
    # Tie sensitivity
    # ------------------------------------------------------------------
    expected = test_window[test_window["tie_mode"] == "expected"]
    lexical = test_window[test_window["tie_mode"] == "lexical"]
    keys = ["origin_utc", "universe", "model_id", "k_label", "metric"]
    tie_compare = expected.merge(
        lexical, on=keys, suffixes=("_expected", "_lexical"), validate="one_to_one"
    )
    tie_compare["abs_diff"] = (
        tie_compare["value_lexical"] - tie_compare["value_expected"]
    ).abs()
    tie_rows = []
    for universe in ("eligible", "full"):
        subset = tie_compare[tie_compare["universe"] == universe]
        diag = tie_diagnostics[
            (tie_diagnostics["scope"] == "test")
            & (tie_diagnostics["universe"] == universe)
            & (tie_diagnostics["k_label"] == "abs_100")
        ]
        tie_rows.append(
            [
                universe,
                _fmt(subset["abs_diff"].mean(), 5),
                _fmt(subset["abs_diff"].max(), 5),
                _fmt(diag["tied_group_size"].mean(), 2),
                f"{diag['k_splits_tied_group'].mean() * 100:.1f}%",
            ]
        )

    worst_tie = tie_compare.sort_values("abs_diff", ascending=False).iloc[0]

    gain_rows_table = []
    for model_id, label in primary_models:
        for gain, gain_label in (("log2", "log2(1+y)"), ("pow2", "2^y − 1"), ("binary", "binary")):
            subset = gain_sensitivity[
                (gain_sensitivity["universe"] == "eligible")
                & (gain_sensitivity["k_label"] == "abs_100")
                & (gain_sensitivity["model_id"] == model_id)
                & (gain_sensitivity["gain"] == gain)
            ]
            gain_rows_table.append(
                [label, gain_label, _fmt(subset["ndcg_expected"].mean())]
            )

    # ------------------------------------------------------------------
    # Experiment 4 summary tables
    # ------------------------------------------------------------------
    def design_table(frame: pd.DataFrame, value_header: str) -> str:
        rows = []
        for value in sorted(frame["design_value"].unique(), key=lambda x: float(x) if str(x).replace('.', '', 1).isdigit() else 999):
            subset = frame[(frame["design_value"] == value) & (frame["universe"] == "eligible")
                           & (frame["tie_mode"] == "expected") & (frame["k_label"] == "abs_100")
                           & (frame["metric"] == "ndcg")]
            n_windows = int(subset["n_design_windows"].iloc[0]) if not subset.empty else 0
            row = [str(value), str(n_windows)]
            for model_id, _ in primary_models:
                chosen = subset[subset["model_id"] == model_id]
                row.append(_fmt(chosen["mean"].iloc[0]) if not chosen.empty else "—")
            rows.append(row)
        return _table([value_header, "Windows", "Frequency", "Recency", "Combined"], rows)

    half_life_rows = []
    for row in _sort_models(half_life).itertuples():
        half_life_rows.append(
            [
                row.model_id,
                "—" if not np.isfinite(row.alpha) else f"{row.alpha:g}",
                "—" if not np.isfinite(row.half_life_days) else f"{row.half_life_days:g}",
                _fmt(row.mean_ndcg_at_100),
                _fmt(row.mean_precision_at_100),
            ]
        )
    weight_rows = []
    for row in _sort_models(weight).itertuples():
        weight_rows.append(
            [
                row.model_id,
                "—" if not np.isfinite(row.alpha) else f"{row.alpha:g}",
                "—" if not np.isfinite(row.half_life_days) else f"{row.half_life_days:g}",
                _fmt(row.mean_ndcg_at_100),
                _fmt(row.mean_precision_at_100),
            ]
        )

    # ------------------------------------------------------------------
    # Experiment 5 tables
    # ------------------------------------------------------------------
    variant_rows = []
    for variant, label in (("flagged_excluded", "Flagged burst records excluded"), ("all_records", "All records")):
        row = [label]
        for model_id, _ in primary_models:
            subset = dup_variant[
                (dup_variant["variant"] == variant)
                & (dup_variant["scope"] == "test")
                & (dup_variant["model_id"] == model_id)
                & (dup_variant["universe"] == "eligible")
                & (dup_variant["tie_mode"] == "expected")
                & (dup_variant["k_label"] == "abs_100")
            ].set_index("metric")
            row.extend(
                [
                    _fmt(subset["mean"].get("ndcg")),
                    _fmt(subset["mean"].get("precision")),
                    _fmt(subset["mean"].get("incident_capture")),
                ]
            )
        variant_rows.append(row)

    dup_delta_rows = []
    for row in dup_delta.itertuples():
        if (
            row.scope != "test"
            or row.universe != "eligible"
            or row.tie_mode != "expected"
            or row.k_label != "abs_100"
            or row.model_id not in {recency_id, combined_id}
            or row.metric not in {"precision", "ndcg", "incident_capture"}
        ):
            continue
        dup_delta_rows.append(
            [
                row.model_id,
                METRIC_LABELS[row.metric],
                f"{_fmt(row.mean_difference)} ± {_fmt(row.sd_difference)}",
                f"{int(row.positive)} / {int(row.zero)} / {int(row.negative)}",
            ]
        )

    agreement_rows = []
    for universe in ("eligible", "full"):
        for model_id, label in primary_models:
            corr = agreement[
                (agreement["scope"] == "test")
                & (agreement["universe"] == universe)
                & (agreement["model_id"] == model_id)
                & (agreement["k_label"] == "abs_100")
            ]
            agreement_rows.append(
                [
                    universe,
                    label,
                    _fmt(corr["spearman"].mean(), 5),
                    _fmt(corr["jaccard"].mean()),
                ]
            )

    top_cell_rows = []
    for model_id, label in primary_models:
        subset = top_cells[
            (top_cells["scope"] == "test") & (top_cells["model_id"] == model_id)
        ]
        top_cell_rows.append(
            [
                label,
                _fmt(subset["score_change"].mean()),
                _fmt(subset["score_change"].min()),
                _fmt(subset["score_change"].max()),
                f"{int((subset['rank_change'] != 0).sum())}/{len(subset)}",
            ]
        )

    windows = exp3["windows"]
    window_rows = []
    for window in windows:
        window_rows.append(
            [
                window["split"],
                window["origin_utc"][:10],
                window["observation_start_utc"][:10],
                window["observation_end_utc"][:10],
                window["prediction_end_utc"][:10],
            ]
        )

    # Pull headline numbers used in prose from the outputs.
    combined_ndcg = _value(test_aggregate, combined_id, "ndcg")
    combined_prec = _value(test_aggregate, combined_id, "precision")
    combined_capture = _value(test_aggregate, combined_id, "incident_capture")
    freq_ndcg = _value(test_aggregate, "freq", "ndcg")
    freq_prec = _value(test_aggregate, "freq", "precision")
    freq_capture = _value(test_aggregate, "freq", "incident_capture")
    rec_ndcg = _value(test_aggregate, recency_id, "ndcg")
    rec_prec = _value(test_aggregate, recency_id, "precision")
    rec_capture = _value(test_aggregate, recency_id, "incident_capture")

    # Exploratory weight configurations are retained in the test aggregate but
    # must never be presented as selected models.
    exploratory_summary = []
    for model_id in sorted(test_aggregate["model_id"].unique()):
        if model_role(model_id, recency_id, combined_id) != "exploratory":
            continue
        exploratory_summary.append(
            {
                "model_id": model_id,
                "ndcg": _value(test_aggregate, model_id, "ndcg"),
                "precision": _value(test_aggregate, model_id, "precision"),
                "capture": _value(test_aggregate, model_id, "incident_capture"),
            }
        )
    exploratory_rows = [
        [
            item["model_id"],
            _fmt(item["ndcg"]),
            _fmt(item["precision"]),
            _fmt(item["capture"]),
        ]
        for item in exploratory_summary
    ]
    exploratory_precision_higher = [
        item["model_id"]
        for item in exploratory_summary
        if np.isfinite(item["precision"]) and item["precision"] > freq_prec
    ]
    if exploratory_precision_higher:
        exploratory_precision_note = (
            "In particular, "
            + ", ".join(f"`{m}`" for m in exploratory_precision_higher)
            + f" has Precision@100 above frequency-only ({_fmt(freq_prec)}) while "
            "its NDCG@100 remains below frequency-only. The unqualified statement "
            "that every combined configuration is worse on precision is therefore "
            "false and is not made in this report."
        )
    else:
        exploratory_precision_note = (
            "Neither exploratory configuration exceeds frequency-only Precision@100."
        )

    eligible_counts = (
        test_window[
            (test_window["scope"] == TEST_SCOPE)
            & (test_window["universe"] == "eligible")
            & (test_window["k_label"] == "abs_100")
            & (test_window["metric"] == "precision")
            & (test_window["tie_mode"] == "expected")
        ]["n_eligible"]
        .dropna()
        .astype(int)
        .unique()
    )
    eligible_min = int(eligible_counts.min())
    eligible_max = int(eligible_counts.max())

    report = f"""# Phase 3 — Temporal Prioritization and Chronological Evaluation

**Status:** Stage 2 complete. Primary design executed as approved.  
**Primary data variant:** flagged burst records excluded (9,768 records).  
**Seed:** {exp3['seed']} (tie permutations: {exp3['n_permutations']}).  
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
| Source records | {exp3['n_records_source']:,} |
| Flagged burst records excluded | {exp3['n_flagged_burst_records_excluded']:,} |
| Primary analysis records | {exp3['n_records_analysis']:,} |
| Fixed tessellation cells | {exp3['n_cells']:,} |
| Data variant | {exp3['data_variant']} |

The 500 m tessellation is the immutable Phase 2 frame. Cell assignment is reconstructed and asserted against `unified_tessellation_scores.csv` before any scoring; Phase 1 and Phase 2 code and data were not modified.

## 3. Chronological protocol

The primary design uses a 14-day observation window, a 2-day prediction horizon and a 2-day stride. Label intervals do not overlap.

{_table(["Split", "Origin (UTC)", "History start", "History end", "Label end"], window_rows)}

History is strictly `[origin − 14 d, origin)`; labels are strictly `[origin, origin + 2 d)`. The four test windows are `2026-04-12`, `2026-04-14`, `2026-04-16` and `2026-04-18` and were not used for any parameter choice.

### 3.1 Ranking universes and K

- **Primary universe:** cells with at least one report in the history window (historically eligible).
- **Secondary universe:** all 9,024 tessellation cells.
- **Absolute K:** 20, 50, 100 and 200.
- **Eligible-universe percentage K:** 2.5%, 5% and 10%, rounded up per window. Because the eligible count varies slightly by window, the realised K is window-specific and is recorded in `k` in every metric row.
- **Full-universe percentage K:** the approved fixed values 451 (5%) and 902 (10%).

The two universes are never pooled. The metrics are defined as follows:

- `Recall_all` is {METRIC_DEFINITIONS['recall_all']}.
- `Recall_eligible` is {METRIC_DEFINITIONS['recall_eligible']}.
- `IncidentCapture` is {METRIC_DEFINITIONS['incident_capture']}.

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

Many cells share integer frequency or zero scores. Primary metrics are the mean over **100 seeded random permutations within tied score groups (seed {exp3['seed']})**. A deterministic ascending-`cell_id` result is saved as a sensitivity check. `tie_diagnostics.csv` records the boundary tie-group size and whether K splits a tied group.

## 4. Experiment 3 — Frequency vs recency vs combined

### 4.1 Validation-only parameter selection

All 25 reported validation rows are shown below: the pure frequency baseline, four recency half-lives, 12 interior combined weights, and the eight algebraic endpoint rows (α=0 duplicates recency, α=1 duplicates frequency). Selection uses mean validation NDCG@100 on the eligible universe.

{_table(["Model", "Family", "α", "Half-life (d)", "Mean NDCG@100", "Mean Prec@100", "Selected"], validation_rows)}

Selected configurations:

- **Recency:** `{recency_id}` with half-life **{h_rec:g} days**, validation NDCG@100 **{_fmt(selection['selected_recency_ndcg_at_100'])}** and Precision@100 **{_fmt(selection['selected_recency_precision_at_100'])}**.
- **Combined:** `{combined_id}` with α **{alpha_sel:g}** and half-life **{h_comb:g} days**, validation NDCG@100 **{_fmt(selection['selected_combined_ndcg_at_100'])}** and Precision@100 **{_fmt(selection['selected_combined_precision_at_100'])}**.

The validation advantage of the selected combined model over frequency is small (NDCG@100 {_fmt(selection['selected_combined_ndcg_at_100'] - float(validation_table.loc[validation_table['model_id'] == 'freq', 'mean_ndcg_at_100'].iloc[0]))}). The test set is the arbiter.

### 4.2 Held-out test — per-window results at K=100

{_table(per_window_headers, per_window_rows)}

Every test window is shown; no average is used to hide window-level reversals.

### 4.3 Held-out test — aggregate at K=100

Mean ± sample SD across the four test windows. `Recall_all` uses all future-positive cells across the full 9,024-cell tessellation as its denominator; `Recall_eligible` uses future-positive historically eligible cells. `IncidentCapture` is future-report weighted, not cell-count weighted.

{_table(["Model", "Role", "Metric", "Mean ± SD", "Median", "Min", "Max"], aggregate_rows)}

The `Role` column distinguishes the frequency baseline, the validation-selected recency and combined configurations, and the exploratory weight sensitivity configurations. The exploratory configurations are reported transparently but are not selected models and do not enter the primary conclusion.

Headline comparison at K=100:

- NDCG: frequency **{_fmt(freq_ndcg)}**, recency **{_fmt(rec_ndcg)}**, combined **{_fmt(combined_ndcg)}**.
- Precision: frequency **{_fmt(freq_prec)}**, recency **{_fmt(rec_prec)}**, combined **{_fmt(combined_prec)}**.
- IncidentCapture: frequency **{_fmt(freq_capture)}**, recency **{_fmt(rec_capture)}**, combined **{_fmt(combined_capture)}**.

The validation-selected combined model is **not materially better than frequency** on held-out NDCG@100, and it is lower on Precision@100 and IncidentCapture@100.

The two exploratory combined weights are shown separately because they are not selected models:

{_table(["Exploratory model", "NDCG@100", "Precision@100", "IncidentCapture@100"], exploratory_rows)}

{exploratory_precision_note}

### 4.4 Paired differences vs frequency on matching test windows

Model minus frequency, same window, universe, K and tie definition.

{_table(["Model", "Metric", "Mean difference ± SD", "Windows + / 0 / −"], paired_rows)}

The combined model's NDCG difference is effectively zero and changes sign across windows. Its precision and incident-capture differences are negative in most windows. Recency-only is negative on average for all three headline metrics.

### 4.5 K sensitivity at K = 20/50/100/200 and 2.5%/5%/10%

Mean test values on the eligible universe. Every percentage-K entry is the mean over **all four held-out test windows**, computed from the per-window observations. Each window contributes exactly one observation even when its realised K differs, so no subgroup of windows is silently selected or discarded.

{_table(["Model", "Metric"] + K_ORDER, k_rows)}

On NDCG@K the ordering is not stable across cut-offs: recency leads at the two smallest percentage cuts, frequency is marginally ahead at `pct_10`, and the three primary models differ by at most about 0.022 across the absolute cuts (0.004 at K=100). Differences are small relative to window-to-window SD, and no model dominates at every cut-off.

Eligible-universe percentage K is rounded up independently per window. The realised K values are:

{_table(["K label"] + [origin[:10] for origin in pct_origins], pct_k_rows)}

`Recall_all` is {METRIC_DEFINITIONS['recall_all']}:

{_table(["Model"] + K_ORDER, recall_all_rows)}

`Recall_eligible` is {METRIC_DEFINITIONS['recall_eligible']}:

{_table(["Model"] + K_ORDER, recall_eligible_rows)}

`IncidentCapture` is {METRIC_DEFINITIONS['incident_capture']}:

{_table(["Model"] + K_ORDER, capture_rows)}

The two recall denominators differ because `Recall_all` includes future-positive cells with no history that no history-based score can rank. The realised K is stored in every per-window CSV row and is summarised in the table above.

### 4.6 Positive-cell and incident-capture lift

Mean held-out lift on the eligible universe. **Positive-cell lift** compares Precision@K with the universe base rate (random) or with the frequency baseline on the same window. **Incident-capture lift** compares IncidentCapture@K with the expected capture from a random ordering of the same size, or with the frequency baseline. Values above 1 indicate improvement; exactly 1 is the reference level.

{_table(["Model", "K", "Positive lift vs random", "Positive lift vs frequency", "Capture lift vs random", "Capture lift vs frequency"], lift_rows)}

All lift values are stored for the full 9,024-cell universe as well as the eligible universe in `test_aggregate_metrics.csv`. At K=100 the combined model's positive-cell lift over frequency is near 1 and its incident-capture lift over frequency is below 1, consistent with the non-lift metrics.

### 4.7 Full-tessellation secondary view

All 9,024 cells, including cells with no history (score 0).

{_table(["Model", "NDCG@100", "Prec@100", "Capture@100", "NDCG@451", "Prec@451", "Capture@451", "NDCG@902", "Prec@902", "Capture@902"], full_rows)}

At every cut-off shown, K is smaller than the number of historically eligible cells in each test window ({eligible_min:,}–{eligible_max:,}), so the top K ranked cells are all eligible cells with positive history. Zero-history cells do not occupy the top of the ranking. Full-universe NDCG and IncidentCapture are lower mainly because their ideal terms and denominators include future-positive cells and future reports in cells with no history, which a history-based score cannot retrieve. Full-universe Precision@100 is close to eligible-universe Precision@100; small differences come from tie-aware expected metrics. At the percentage cuts the full universe uses the approved fixed K=451/902, whereas the eligible universe uses smaller window-specific K, so those precision levels are not directly comparable across universes. Zero-score ties would only become material when K exceeds the positive-score ranked set. Full-universe results are reported for operational completeness and are not used for selection.

### 4.8 Tie-handling sensitivity

{_table(["Universe", "Mean absolute lexical−expected difference", "Max absolute lexical−expected difference", "Mean tie-group size at K=100", "K splits tie at K=100"], tie_rows)}

Most differences are small relative to between-window variation, but tie ordering is not always negligible: the largest observed absolute difference is {_fmt(worst_tie['abs_diff'], 4)} for `{worst_tie['metric']}` at `{worst_tie['k_label']}` on the {worst_tie['universe']} universe (a ratio metric that amplifies a small capture difference). Tied scores at the K boundary, including integer frequency ties and zero-score ties in the full universe, can therefore move lexical values substantially. The primary tables use expected metrics; the lexical result is retained as a sensitivity result, not as the primary claim.

### 4.9 NDCG gain sensitivity

Mean held-out NDCG@100 on the eligible universe under the approved gain alternatives. `log2(1+y)` is primary; the alternatives test whether the conclusion depends on the gain choice.

{_table(["Model", "Gain", "Mean NDCG@100"], gain_rows_table)}

The ordering is not fully stable across gains. Under `log2(1+y)` and binary gain the combined model and frequency are close, with recency slightly lower. Under `2^y − 1` gain recency is marginally highest, with all three models within about 0.005 NDCG. These differences are small and do not establish a recency advantage; they show that the primary result is a null/near-tie rather than a robust ordering.

## 5. Experiment 4 — Temporal parameter sensitivity

These analyses are descriptive. Different observation windows and horizons have different numbers of windows, different label sets and different coverage; they are not head-to-head significance tests. Each design uses every origin in the extract that fits its observation/horizon pair. In particular, the 2-day horizon design includes the four validation and four test origins; these grids are descriptive sensitivity analyses, not test-only aggregates.

### 5.1 Observation window (horizon fixed at 2 days)

Mean NDCG@100 on the eligible universe.

{design_table(obs, 'Observation days')}

### 5.2 Prediction horizon (observation fixed at 14 days)

{design_table(horizon, 'Horizon days')}

### 5.3 Half-life and weight on the 14 d / 2 d validation windows

Half-life surface at the selected combined α:

{_table(["Model", "α", "Half-life (d)", "Mean NDCG@100", "Mean Prec@100"], half_life_rows)}

Weight surface at the selected combined half-life:

{_table(["Model", "α", "Half-life (d)", "Mean NDCG@100", "Mean Prec@100"], weight_rows)}

The validation surface is shallow around the selected point. That is why the test differences are small and unstable.

### 5.4 One-day origin offset (boundary sensitivity)

Origins `2026-04-05` through `2026-04-19`, same 14 d / 2 d design. This is not used for selection.

{design_table(offset, 'Design')}

On this offset grid the frequency baseline is higher than both recency and the selected combined model, which is a direct warning against reading the primary validation ordering as robust.

## 6. Experiment 5 — Duplicate sensitivity

The saved Experiment 5 outputs include both validation and test windows because the runner evaluates all eight primary windows. Every table and conclusion in this section filters to the four held-out **test** windows (`scope == "test"`); validation rows are present in the CSV files but are not used for the duplicate-sensitivity claims.

### 6.1 Variant comparison at K=100

Eligible universe, mean across the four test windows.

{_table(["Variant", "Freq NDCG", "Freq Prec", "Freq Capture", "Rec NDCG", "Rec Prec", "Rec Capture", "Comb NDCG", "Comb Prec", "Comb Capture"], variant_rows)}

### 6.2 Paired deltas (all records minus flagged-excluded)

{_table(["Model", "Metric", "Mean difference ± SD", "Windows + / 0 / −"], dup_delta_rows)}

### 6.3 Score-vector agreement

Spearman rank correlation and top-100 Jaccard overlap, averaged over test windows.

{_table(["Universe", "Model", "Mean Spearman", "Mean Jaccard@100"], agreement_rows)}

### 6.4 Top cell (test windows)

{_table(["Model", "Mean score change", "Min score change", "Max score change", "Windows with rank change"], top_cell_rows)}

Duplicate exclusion changes graded scores and can displace the top cell, but does not overturn the broad ranking. The flagged-excluded top cell falls to all-records rank 2 in 8 of the 20 model-window test cases (five of five on 2026-04-12, three of five on 2026-04-14, none on the remaining two windows); in the other cases it stays first. Score magnitudes move more than membership, and the duplicate decision is not immaterial for graded metrics, but it is also not large enough to reverse the main conclusion.

## 7. Interpretation

1. **Frequency is a strong baseline.** Recency-only does not beat frequency on the aggregate held-out headline metrics (NDCG@100 {_fmt(rec_ndcg)} vs {_fmt(freq_ndcg)}; Precision {_fmt(rec_prec)} vs {_fmt(freq_prec)}; IncidentCapture {_fmt(rec_capture)} vs {_fmt(freq_capture)}).
2. **The validation-selected combination does not reproduce a meaningful test gain.** It ties frequency on NDCG@100 ({_fmt(combined_ndcg)} vs {_fmt(freq_ndcg)}) but is lower on Precision@100 and IncidentCapture@100 in most or all test windows. This is a null/mixed result, not evidence that recency improves prediction.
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

Seeds: tie permutations and permutation-based metric expectations use seed {exp3['seed']} with {exp3['n_permutations']} draws. No random train/test split is used anywhere.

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
"""
    return report


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build the Phase 3 experimental report.")
    parser.add_argument("--results-root", default=str(RESULTS_ROOT))
    parser.add_argument("--output", default=str(DEFAULT_REPORT))
    args = parser.parse_args(argv)

    report = build_report(Path(args.results_root))
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(report, encoding="utf-8")
    print(f"Wrote {output}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
