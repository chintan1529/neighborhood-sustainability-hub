"""Frequency, recency, normalisation and combined-score mathematics."""
from __future__ import annotations

import math

import numpy as np
import pandas as pd
import pytest

from research.temporal.frequency_scorer import frequency_scores
from research.temporal.recency_scorer import (
    half_life_to_lambda,
    recency_scores,
    recency_weights,
)
from research.temporal.risk_scorer import (
    build_score_table,
    combined_scores,
    normalize_by_max,
)

UTC = "UTC"
ORIGIN = pd.Timestamp("2026-04-10T00:00:00Z")
CELLS = ["A", "B", "C"]


def _history(rows):
    return pd.DataFrame(
        {
            "cell_id": [row[0] for row in rows],
            "dt": pd.to_datetime([row[1] for row in rows], utc=True),
        }
    )


def test_frequency_counts_empty_one_and_multiple_cells():
    hist = _history(
        [
            ("A", ORIGIN - pd.Timedelta(days=1)),
            ("A", ORIGIN - pd.Timedelta(days=2)),
            ("B", ORIGIN - pd.Timedelta(hours=1)),
        ]
    )
    counts = frequency_scores(hist, CELLS, origin=ORIGIN)
    assert counts.to_dict() == {"A": 2, "B": 1, "C": 0}
    assert counts.dtype == np.int64


def test_frequency_counts_identical_timestamps_and_duplicate_flags():
    hist = _history(
        [
            ("A", ORIGIN - pd.Timedelta(days=1)),
            ("A", ORIGIN - pd.Timedelta(days=1)),
        ]
    )
    hist["is_burst_duplicate"] = [True, False]
    counts = frequency_scores(hist, CELLS, origin=ORIGIN)
    assert counts["A"] == 2  # filtering is the caller's explicit responsibility
    assert hist["is_burst_duplicate"].tolist() == [True, False]


def test_frequency_rejects_observation_at_or_after_origin():
    hist = _history([("A", ORIGIN)])
    with pytest.raises(AssertionError):
        frequency_scores(hist, CELLS, origin=ORIGIN)


def test_half_life_conversion():
    assert half_life_to_lambda(1.0) == pytest.approx(math.log(2.0))
    assert half_life_to_lambda(14.0) == pytest.approx(math.log(2.0) / 14.0)
    with pytest.raises(ValueError):
        half_life_to_lambda(0)
    with pytest.raises(ValueError):
        half_life_to_lambda(float("nan"))


def test_recency_weights_hand_computed():
    ages = np.array([0.0, 1.0, 2.0, 14.0])
    weights = recency_weights(ages, half_life_days=1.0)
    assert weights == pytest.approx([1.0, 0.5, 0.25, 2.0**-14])
    assert recency_weights(np.array([3.0]), 3.0)[0] == pytest.approx(0.5)
    with pytest.raises(ValueError):
        recency_weights(np.array([-1.0]), 1.0)


def test_recency_scores_match_manual_sum():
    hist = _history(
        [
            ("A", ORIGIN - pd.Timedelta(days=1)),
            ("A", ORIGIN - pd.Timedelta(days=2)),
            ("B", ORIGIN - pd.Timedelta(days=3)),
        ]
    )
    scores = recency_scores(hist, CELLS, ORIGIN, half_life_days=1.0)
    assert scores["A"] == pytest.approx(0.5 + 0.25)
    assert scores["B"] == pytest.approx(0.125)
    assert scores["C"] == 0.0


def test_recency_is_stable_for_large_time_gaps():
    hist = _history([("A", ORIGIN - pd.Timedelta(days=13.999))])
    scores = recency_scores(hist, CELLS, ORIGIN, half_life_days=1.0)
    assert np.isfinite(scores["A"])
    assert scores["A"] == pytest.approx(2.0**-13.999, rel=1e-12)


def test_recency_rejects_future_observation():
    hist = _history([("A", ORIGIN + pd.Timedelta(seconds=1))])
    with pytest.raises(AssertionError):
        recency_scores(hist, CELLS, ORIGIN, half_life_days=1.0)


def test_normalise_by_max_preserves_zeros_and_handles_zero_max():
    values = pd.Series([0.0, 2.0, 4.0], index=["A", "B", "C"])
    normalized = normalize_by_max(values)
    assert normalized.tolist() == [0.0, 0.5, 1.0]
    zero = normalize_by_max(pd.Series([0.0, 0.0], index=["A", "B"]))
    assert zero.tolist() == [0.0, 0.0]


def test_normalise_by_max_is_robust_to_extreme_outlier():
    values = pd.Series([0.0, 1.0, 1000.0], index=["A", "B", "C"])
    normalized = normalize_by_max(values)
    assert normalized["C"] == 1.0
    assert normalized["B"] == pytest.approx(0.001)


def test_combined_endpoints_equal_component_normalisations():
    freq = pd.Series([0.0, 2.0, 4.0], index=CELLS)
    rec = pd.Series([1.0, 3.0, 0.0], index=CELLS)
    f_norm = normalize_by_max(freq)
    r_norm = normalize_by_max(rec)

    assert combined_scores(freq, rec, alpha=1.0).to_numpy() == pytest.approx(
        f_norm.to_numpy()
    )
    assert combined_scores(freq, rec, alpha=0.0).to_numpy() == pytest.approx(
        r_norm.to_numpy()
    )


def test_combined_interior_weights_are_convex():
    freq = pd.Series([0.0, 2.0, 4.0], index=CELLS)
    rec = pd.Series([1.0, 3.0, 0.0], index=CELLS)
    score = combined_scores(freq, rec, alpha=0.25)
    expected = 0.25 * normalize_by_max(freq) + 0.75 * normalize_by_max(rec)
    assert score.to_numpy() == pytest.approx(expected.to_numpy())
    with pytest.raises(ValueError):
        combined_scores(freq, rec, alpha=1.5)
    with pytest.raises(ValueError):
        combined_scores(freq, rec, alpha=-0.1)


def test_score_table_contains_components_and_metadata():
    freq = pd.Series([0, 2, 4], index=CELLS, dtype=float)
    rec = pd.Series([1.0, 3.0, 0.0], index=CELLS)
    table = build_score_table(CELLS, freq, rec, 0.5, 3.0, ORIGIN).frame
    assert list(table["cell_id"]) == CELLS
    assert table["score"].between(0.0, 1.0).all()
    assert (table["alpha"] == 0.5).all()
    assert (table["half_life_days"] == 3.0).all()
    assert (table["origin_utc"] == ORIGIN.isoformat()).all()
