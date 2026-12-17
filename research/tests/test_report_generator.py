"""Regression tests for the Phase 3 report generator.

These tests exercise the report-assembly logic with small synthetic frames.
They intentionally do not write synthetic observations into the research data
or into the saved experiment outputs.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd
import pytest

from research.experiments import build_phase3_report as report
from research.temporal.temporal_metrics import KSpec, evaluate_ranking

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RESULTS_ROOT = PROJECT_ROOT / "research/results/temporal"


def _synthetic_per_window() -> pd.DataFrame:
    """Four test windows for one percentage label with two realised K values."""
    origins = [
        "2026-04-12T00:00:00+00:00",
        "2026-04-14T00:00:00+00:00",
        "2026-04-16T00:00:00+00:00",
        "2026-04-18T00:00:00+00:00",
    ]
    ks = [38, 37, 37, 38]
    values = [0.50, 0.40, 0.30, 0.20]
    return pd.DataFrame(
        {
            "scope": "test",
            "origin_utc": origins,
            "universe": "eligible",
            "model_id": "freq",
            "k_label": "pct_2.5",
            "k": ks,
            "metric": "ndcg",
            "tie_mode": "expected",
            "value": values,
            "n_eligible": 1480,
        }
    )


def test_percentage_k_aggregation_uses_all_four_windows():
    frame = _synthetic_per_window()
    result = report.aggregate_test_metric(frame, "freq", "ndcg", "pct_2.5")

    assert result["n_windows"] == 4
    assert result["mean"] == pytest.approx(np.mean([0.50, 0.40, 0.30, 0.20]))
    # Mathematically equivalent to a window-count-weighted aggregate.
    assert result["mean"] == pytest.approx(sum([0.50, 0.40, 0.30, 0.20]) / 4.0)


def test_no_subgroup_is_silently_selected_with_iloc_zero():
    frame = _synthetic_per_window()
    result = report.aggregate_test_metric(frame, "freq", "ndcg", "pct_2.5")
    first_subgroup_value = frame.sort_values("k")["value"].iloc[0]

    assert result["mean"] != pytest.approx(first_subgroup_value)
    assert result["mean"] == pytest.approx(0.35)


def test_realised_k_values_are_retained_per_window():
    origins, rows = report.realised_k_by_window(_synthetic_per_window())

    assert origins == [
        "2026-04-12T00:00:00+00:00",
        "2026-04-14T00:00:00+00:00",
        "2026-04-16T00:00:00+00:00",
        "2026-04-18T00:00:00+00:00",
    ]
    assert rows[0] == ["pct_2.5", "38", "37", "37", "38"]


def test_aggregation_rejects_a_missing_test_window():
    frame = _synthetic_per_window()
    frame = frame[frame["origin_utc"] != "2026-04-18T00:00:00+00:00"].copy()
    # A different metric still carries the fourth window, so the expected
    # window count is four while the pct_2.5/ndcg subset has only three.
    decoy = frame.iloc[[0]].copy()
    decoy["origin_utc"] = "2026-04-18T00:00:00+00:00"
    decoy["metric"] = "precision"
    frame = pd.concat([frame, decoy], ignore_index=True)

    with pytest.raises(ValueError, match="drop test windows"):
        report.aggregate_test_metric(frame, "freq", "ndcg", "pct_2.5")


def test_percentage_coverage_check_detects_incomplete_label():
    frame = _synthetic_per_window()
    assert report.verify_percentage_coverage(frame) == 4

    incomplete = frame[frame["origin_utc"] != "2026-04-18T00:00:00+00:00"].copy()
    decoy = incomplete.iloc[[0]].copy()
    decoy["origin_utc"] = "2026-04-18T00:00:00+00:00"
    decoy["metric"] = "precision"
    incomplete = pd.concat([incomplete, decoy], ignore_index=True)

    with pytest.raises(ValueError, match="drop windows"):
        report.verify_percentage_coverage(incomplete)


def test_metric_definitions_match_implementation():
    # Two positive cells inside the ranking universe and one denominator cell
    # outside it.  Incident capture is future-report weighted (3 of 4).
    result = evaluate_ranking(
        scores=np.array([4.0, 3.0, 2.0, 1.0]),
        y=np.array([3, 0, 1, 0]),
        cell_ids=np.array(["A", "B", "C", "D"]),
        k_specs=[KSpec("k2", 2)],
        total_pos_all=3,
        total_pos_eligible=2,
        n_permutations=1,
        seed=42,
    )
    expected = result["expected"]

    assert expected[("recall_all", "k2")] == pytest.approx(1.0 / 3.0)
    assert expected[("recall_eligible", "k2")] == pytest.approx(1.0 / 2.0)
    assert expected[("incident_capture", "k2")] == pytest.approx(3.0 / 4.0)

    assert "all future-positive cells" in report.METRIC_DEFINITIONS["recall_all"]
    assert "future-positive historically eligible cells" in report.METRIC_DEFINITIONS[
        "recall_eligible"
    ]
    assert "future incident reports" in report.METRIC_DEFINITIONS["incident_capture"]
    assert "weighted by future report counts" in report.METRIC_DEFINITIONS[
        "incident_capture"
    ]


def test_exploratory_weights_are_distinguished_from_selected_models():
    recency_id = "recency_H7"
    combined_id = "combined_a0.5_H3"

    assert report.model_role("freq", recency_id, combined_id) == "baseline"
    assert report.model_role(recency_id, recency_id, combined_id) == "selected"
    assert report.model_role(combined_id, recency_id, combined_id) == "selected"
    assert (
        report.model_role("combined_a0.25_H3", recency_id, combined_id)
        == "exploratory"
    )
    assert (
        report.model_role("combined_a0.75_H3", recency_id, combined_id)
        == "exploratory"
    )


@pytest.mark.skipif(
    not (RESULTS_ROOT / "exp3/exp3_summary.json").exists(),
    reason="saved Phase 3 outputs are not present",
)
def test_report_generation_is_reproducible_and_uses_four_window_percentage_k():
    first = report.build_report(RESULTS_ROOT)
    second = report.build_report(RESULTS_ROOT)

    assert first == second

    per_window = pd.read_csv(RESULTS_ROOT / "exp3/test_per_window_metrics.csv")
    aggregate = pd.read_csv(RESULTS_ROOT / "exp3/test_aggregate_metrics.csv")
    expected_mean = report.aggregate_test_metric(
        per_window, "freq", "ndcg", "pct_2.5"
    )["mean"]
    assert report.aggregate_test_metric(
        per_window, "freq", "ndcg", "pct_2.5"
    )["n_windows"] == 4

    line = next(
        line
        for line in first.splitlines()
        if line.startswith("| Frequency | NDCG |")
    )
    cells = [cell.strip() for cell in line.strip("|").split("|")]
    # Frequency, NDCG, abs_20, abs_50, abs_100, abs_200, pct_2.5, pct_5, pct_10
    assert cells[6] == f"{expected_mean:.4f}"

    subgroup = aggregate[
        (aggregate["scope"] == "test")
        & (aggregate["universe"] == "eligible")
        & (aggregate["model_id"] == "freq")
        & (aggregate["metric"] == "ndcg")
        & (aggregate["k_label"] == "pct_2.5")
        & (aggregate["tie_mode"] == "expected")
    ].sort_values("k")
    first_subgroup_mean = float(subgroup["mean"].iloc[0])
    if abs(first_subgroup_mean - expected_mean) > 1e-12:
        assert cells[6] != f"{first_subgroup_mean:.4f}"


@pytest.mark.skipif(
    not (RESULTS_ROOT / "exp3/exp3_summary.json").exists(),
    reason="saved Phase 3 outputs are not present",
)
def test_generated_report_uses_corrected_definitions_and_labels():
    text = report.build_report(RESULTS_ROOT)

    assert "all 9,024 cells as denominator" not in text
    assert "fraction of future-positive cells captured by the top K" not in text
    assert "test contexts are built after selection is frozen" not in text
    assert "combined_a0.75_H3" in text
    assert "exploratory" in text
    assert "0.5375" in text
    assert "not executed" in text
