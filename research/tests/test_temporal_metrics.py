"""Hand-calculated ranking metrics, lift definitions and tie handling."""
from __future__ import annotations

import math

import numpy as np
import pandas as pd
import pytest

from research.temporal.temporal_metrics import (
    KSpec,
    baseline_lift,
    capture_lift,
    discount_values,
    evaluate_ranking,
    gain_values,
    lexical_order,
    percentage_k,
    positive_lift,
)


def _result(scores, y, ids, specs, total_all=None, total_eligible=None):
    y = np.asarray(y, dtype=np.int64)
    n_pos = int((y > 0).sum())
    return evaluate_ranking(
        scores=np.asarray(scores, dtype=float),
        y=y,
        cell_ids=np.asarray(ids),
        k_specs=specs,
        total_pos_all=n_pos if total_all is None else total_all,
        total_pos_eligible=n_pos if total_eligible is None else total_eligible,
        n_permutations=100,
        seed=42,
    )


def test_gain_and_discount_functions():
    y = np.array([0, 1, 3])
    assert gain_values(y, "log2").tolist() == pytest.approx([0, 1, 2])
    assert gain_values(y, "pow2").tolist() == pytest.approx([0, 1, 7])
    assert gain_values(y, "binary").tolist() == pytest.approx([0, 1, 1])
    assert discount_values(3).tolist() == pytest.approx(
        [1.0, 1.0 / math.log2(3), 1.0 / math.log2(4)]
    )
    with pytest.raises(ValueError):
        gain_values(y, "unknown")


def test_hand_calculated_metrics_at_k2():
    scores = [4, 3, 2, 1]
    y = [3, 0, 1, 0]
    ids = ["A", "B", "C", "D"]
    result = _result(scores, y, ids, [KSpec("k2", 2)], total_all=2, total_eligible=2)
    expected = result["expected"]
    assert expected[("precision", "k2")] == pytest.approx(0.5)
    assert expected[("recall_all", "k2")] == pytest.approx(0.5)
    assert expected[("recall_eligible", "k2")] == pytest.approx(0.5)
    assert expected[("incident_capture", "k2")] == pytest.approx(3.0 / 4.0)
    idcg = 2.0 + 1.0 / math.log2(3)
    assert expected[("ndcg", "k2")] == pytest.approx(2.0 / idcg)
    # No ties, so the lexical sensitivity must match exactly.
    for key, value in expected.items():
        assert result["lexical"][key] == pytest.approx(value)


def test_gain_choice_changes_only_ndcg():
    scores = [4, 3, 2, 1]
    y = [3, 0, 1, 0]
    ids = ["A", "B", "C", "D"]
    gains = {
        "log2": lambda counts: [math.log2(1 + c) if c else 0.0 for c in counts],
        "pow2": lambda counts: [2.0**c - 1 if c else 0.0 for c in counts],
        "binary": lambda counts: [1.0 if c else 0.0 for c in counts],
    }
    ranked = [3, 0]
    ideal = [3, 1]
    discounts = [1.0, 1.0 / math.log2(3)]
    for gain, fn in gains.items():
        result = evaluate_ranking(
            scores=np.asarray(scores, dtype=float),
            y=np.asarray(y, dtype=np.int64),
            cell_ids=np.asarray(ids),
            k_specs=[KSpec("k2", 2)],
            total_pos_all=2,
            total_pos_eligible=2,
            n_permutations=1,
            seed=42,
            gain=gain,
        )
        expected = result["expected"]
        numerator = sum(g * d for g, d in zip(fn(ranked), discounts))
        denominator = sum(g * d for g, d in zip(fn(ideal), discounts))
        assert expected[("ndcg", "k2")] == pytest.approx(numerator / denominator)
        assert expected[("precision", "k2")] == pytest.approx(0.5)
        assert expected[("incident_capture", "k2")] == pytest.approx(3.0 / 4.0)


def test_hand_calculated_metrics_at_full_k():
    result = _result(
        [4, 3, 2, 1], [3, 0, 1, 0], ["A", "B", "C", "D"], [KSpec("k4", 4)],
        total_all=2, total_eligible=2,
    )
    expected = result["expected"]
    assert expected[("precision", "k4")] == pytest.approx(0.5)
    assert expected[("recall_all", "k4")] == pytest.approx(1.0)
    assert expected[("incident_capture", "k4")] == pytest.approx(1.0)
    idcg = 2.0 + 1.0 / math.log2(3)
    assert expected[("ndcg", "k4")] == pytest.approx(2.5 / idcg)


def test_k_larger_than_universe():
    result = _result(
        [2, 1], [1, 0], ["A", "B"], [KSpec("k10", 10)],
        total_all=1, total_eligible=1,
    )
    expected = result["expected"]
    assert expected[("precision", "k10")] == pytest.approx(1.0 / 10.0)
    assert expected[("recall_all", "k10")] == pytest.approx(1.0)
    assert expected[("incident_capture", "k10")] == pytest.approx(1.0)
    assert expected[("ndcg", "k10")] == pytest.approx(1.0)


def test_zero_denominators_return_nan():
    result = _result(
        [2, 1], [0, 0], ["A", "B"], [KSpec("k1", 1)],
        total_all=0, total_eligible=0,
    )
    expected = result["expected"]
    assert math.isnan(expected[("recall_all", "k1")])
    assert math.isnan(expected[("recall_eligible", "k1")])
    assert math.isnan(expected[("incident_capture", "k1")])
    assert math.isnan(expected[("ndcg", "k1")])
    assert expected[("precision", "k1")] == 0.0


def test_lift_definitions():
    assert positive_lift(0.5, 0.25) == pytest.approx(2.0)
    assert math.isnan(positive_lift(0.5, 0.0))
    assert capture_lift(0.75, 2, 4) == pytest.approx(1.5)
    assert capture_lift(0.75, 10, 4) == pytest.approx(0.75)  # min(K, |U|)=4
    assert baseline_lift(0.6, 0.3) == pytest.approx(2.0)
    assert math.isnan(baseline_lift(0.6, 0.0))


def test_tie_handling_expected_value_and_lexical_sensitivity():
    # All four cells tie.  One cell is positive.  At K=1 the expected
    # precision is exactly the chance of drawing the positive cell.
    scores = [1.0, 1.0, 1.0, 1.0]
    y = [1, 0, 0, 0]
    ids = ["A", "B", "C", "D"]
    result = _result(scores, y, ids, [KSpec("k1", 1)], total_all=1, total_eligible=1)
    assert result["expected"][("precision", "k1")] == pytest.approx(0.25, abs=0.06)
    assert result["lexical"][("precision", "k1")] == pytest.approx(1.0)
    diagnostics = result["diagnostics"][0]
    assert diagnostics["tied_group_size"] == 4
    assert diagnostics["tied_group_future_positive"] == 1
    assert diagnostics["k_splits_tied_group"] is True
    assert diagnostics["tied_cells_excluded_by_k"] == 3


def test_tie_handling_is_reproducible_with_seed():
    scores = [1.0, 1.0, 1.0, 1.0]
    y = [1, 1, 0, 0]
    ids = ["A", "B", "C", "D"]
    first = _result(scores, y, ids, [KSpec("k2", 2)], total_all=2, total_eligible=2)
    second = _result(scores, y, ids, [KSpec("k2", 2)], total_all=2, total_eligible=2)
    assert first["expected"] == pytest.approx(second["expected"])


def test_group_inside_k_has_no_boundary_split():
    scores = [3.0, 2.0, 2.0, 1.0]
    y = [1, 0, 1, 0]
    result = _result(
        scores, y, ["A", "B", "C", "D"], [KSpec("k2", 2)],
        total_all=2, total_eligible=2,
    )
    diagnostics = result["diagnostics"][0]
    assert diagnostics["tied_group_size"] == 2
    assert diagnostics["k_splits_tied_group"] is True  # K=2 cuts the 2.0 group
    result_k3 = _result(
        scores, y, ["A", "B", "C", "D"], [KSpec("k3", 3)],
        total_all=2, total_eligible=2,
    )
    diagnostics = result_k3["diagnostics"][0]
    assert diagnostics["tied_group_size"] == 2
    assert diagnostics["k_splits_tied_group"] is False


def test_lexical_order_is_deterministic():
    scores = np.array([2.0, 2.0, 1.0])
    ids = np.array(["B", "A", "C"])
    assert lexical_order(scores, ids).tolist() == [1, 0, 2]


def test_percentage_k_rounds_up():
    assert percentage_k(1505, 2.5) == 38
    assert percentage_k(1505, 5.0) == 76
    assert percentage_k(1505, 10.0) == 151
    assert percentage_k(9024, 5.0) == 452


def test_invalid_metric_inputs_are_rejected():
    with pytest.raises(ValueError):
        _result([1.0], [1], ["A"], [])
    with pytest.raises(ValueError):
        _result([np.nan], [1], ["A"], [KSpec("k1", 1)])
    with pytest.raises(ValueError):
        _result([1.0], [1], ["A"], [KSpec("k1", 1)], total_all=-1)
