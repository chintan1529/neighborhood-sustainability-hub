"""Future-label interval correctness."""
from __future__ import annotations

import pandas as pd
import pytest

from research.temporal.future_label_generator import future_labels

UTC = "UTC"
ORIGIN = pd.Timestamp("2026-04-10T00:00:00Z")
END = ORIGIN + pd.Timedelta(days=2)
CELLS = ["A", "B", "C"]


def _rows(rows):
    return pd.DataFrame(
        {
            "cell_id": [row[0] for row in rows],
            "dt": pd.to_datetime([row[1] for row in rows], utc=True),
        }
    )


def test_future_labels_are_half_open_and_count_reports():
    rows = _rows(
        [
            ("A", ORIGIN),
            ("A", ORIGIN + pd.Timedelta(days=1)),
            ("B", END - pd.Timedelta(seconds=1)),
        ]
    )
    labels = future_labels(rows, CELLS, ORIGIN, END)
    values = labels.set_index("cell_id")
    assert values.loc["A", "future_count"] == 2
    assert values.loc["B", "future_count"] == 1
    assert values.loc["C", "future_count"] == 0
    assert values["future_positive"].tolist() == [True, True, False]
    assert labels["future_count"].dtype == "int64"


def test_future_labels_reject_rows_before_origin():
    rows = _rows([("A", ORIGIN - pd.Timedelta(seconds=1))])
    with pytest.raises(AssertionError):
        future_labels(rows, CELLS, ORIGIN, END)


def test_future_labels_reject_rows_at_or_after_label_end():
    rows = _rows([("A", END)])
    with pytest.raises(AssertionError):
        future_labels(rows, CELLS, ORIGIN, END)


def test_future_labels_empty_interval_returns_zeros():
    labels = future_labels(_rows([]), CELLS, ORIGIN, END)
    assert labels["future_count"].tolist() == [0, 0, 0]
    assert not labels["future_positive"].any()
