"""End-to-end score/label separation and selection isolation on a tiny fixture."""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from research.temporal.experiment_core import (
    WindowContext,
    build_context,
    combined_config,
    evaluate_contexts,
    frequency_config,
    recency_config,
    select_parameters,
    configs_for_test,
    validation_selection_table,
)
from research.temporal.temporal_splitter import TemporalWindow

UTC = "UTC"
CELLS = ["A", "B", "C", "D"]
ORIGIN = pd.Timestamp("2026-04-10T00:00:00Z")
WINDOW = TemporalWindow(ORIGIN, split="validation", index=0)


def _fixture(future_scale: float = 1.0) -> pd.DataFrame:
    rows = []
    # History: A has three reports, B has two, C has one, D has none.
    for cell, day in (("A", 1), ("A", 3), ("A", 7), ("B", 2), ("B", 5), ("C", 4)):
        rows.append(
            {
                "cell_id": cell,
                "dt": ORIGIN - pd.Timedelta(days=day),
                "is_burst_duplicate": False,
            }
        )
    # Labels: A two reports, B one, D one, C none (scaled only in magnitude).
    for cell, hour in (("A", 1), ("A", 20), ("B", 5), ("D", 10)):
        rows.append(
            {
                "cell_id": cell,
                "dt": ORIGIN + pd.Timedelta(hours=hour * future_scale),
                "is_burst_duplicate": False,
            }
        )
    return pd.DataFrame(rows)


def test_future_rows_never_change_scores_but_do_change_labels():
    context = build_context(_fixture(), WINDOW, CELLS)
    altered = build_context(_fixture(future_scale=0.1), WINDOW, CELLS)

    pd.testing.assert_series_equal(context.frequency, altered.frequency)
    for half_life in context.recency:
        pd.testing.assert_series_equal(
            context.recency[half_life], altered.recency[half_life]
        )
    # The altered future timestamps are still inside the label interval, so
    # counts are unchanged; the key assertion is that scores do not move.
    pd.testing.assert_frame_equal(context.labels, altered.labels)

    # Removing a future row must change labels without touching scores.
    modified = _fixture().iloc[:-1].copy()
    context_without_last = build_context(modified, WINDOW, CELLS)
    pd.testing.assert_series_equal(context.frequency, context_without_last.frequency)
    assert context.labels["future_count"].sum() > context_without_last.labels[
        "future_count"
    ].sum()


def test_history_contains_strictly_earlier_rows_only():
    context = build_context(_fixture(), WINDOW, CELLS)
    assert context.frequency.to_dict() == {"A": 3, "B": 2, "C": 1, "D": 0}
    assert context.eligible.tolist() == [True, True, True, False]
    assert context.labels.set_index("cell_id").loc["A", "future_count"] == 2


def test_context_evaluation_has_both_universes_and_both_tie_modes():
    context = build_context(_fixture(), WINDOW, CELLS, half_lives=(1.0, 3.0))
    configs = [
        frequency_config(),
        recency_config(1.0),
        combined_config(0.5, 3.0),
    ]
    rows = evaluate_contexts([context], configs, n_permutations=10, seed=42)
    assert set(rows["universe"]) == {"eligible", "full"}
    assert set(rows["tie_mode"]) == {"expected", "lexical"}
    assert set(rows["model_id"]) == {"freq", "recency_H1", "combined_a0.5_H3"}
    assert "precision_lift_random" in set(rows["metric"])
    assert "precision_lift_frequency" in set(rows["metric"])
    assert "capture_lift_random" in set(rows["metric"])
    assert "capture_lift_frequency" in set(rows["metric"])
    eligible = rows[(rows["universe"] == "eligible") & (rows["model_id"] == "freq")]
    assert eligible["n_universe"].iloc[0] == 3
    assert eligible["n_pos_eligible"].iloc[0] == 2


def test_selection_uses_validation_table_only_and_is_deterministic():
    rows = []
    for model_id, family, alpha, half_life, ndcg, precision in (
        ("freq", "frequency", 1.0, np.nan, 0.50, 0.40),
        ("recency_H1", "recency", 0.0, 1.0, 0.55, 0.42),
        ("recency_H3", "recency", 0.0, 3.0, 0.60, 0.43),
        ("combined_a0.25_H3", "combined", 0.25, 3.0, 0.62, 0.44),
        ("combined_a0.5_H3", "combined", 0.5, 3.0, 0.61, 0.45),
    ):
        rows.append(
            {
                "model_id": model_id,
                "family": family,
                "alpha": alpha,
                "half_life_days": half_life,
                "n_parameters": 1 if family != "combined" else 2,
                "mean_ndcg_at_100": ndcg,
                "mean_precision_at_100": precision,
                "equivalent_to": "",
                "is_equivalent_endpoint": False,
            }
        )
    table = pd.DataFrame(rows)
    selection = select_parameters(table)
    assert selection["selected_recency_half_life_days"] == 3.0
    assert selection["selected_combined_model_id"] == "combined_a0.25_H3"
    # Repeated selection is identical.
    assert select_parameters(table) == selection
    configs = configs_for_test(selection)
    ids = [config.model_id for config in configs]
    assert ids[0] == "freq"
    assert "recency_H3" in ids
    assert "combined_a0.25_H3" in ids
    assert len(ids) == len(set(ids))
