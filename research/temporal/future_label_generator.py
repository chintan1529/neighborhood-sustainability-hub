"""
Future label generation
=======================

Labels are generated exclusively from the half-open label interval
``[origin, origin + horizon)``.  Score computation never imports this module;
the separation is intentional and testable.
"""
from __future__ import annotations

from typing import Iterable

import numpy as np
import pandas as pd


def future_labels(
    label_rows: pd.DataFrame,
    cells: Iterable[str],
    origin: pd.Timestamp,
    label_end: pd.Timestamp,
    cell_col: str = "cell_id",
    time_col: str = "dt",
) -> pd.DataFrame:
    """
    Count future reports and derive a binary positive label per cell.

    Returns
    -------
    DataFrame
        Columns: ``cell_id``, ``future_count`` (int), ``future_positive``
        (bool), indexed by 0..n-1 in the order of ``cells``.
    """
    cell_list = list(cells)
    if len(set(cell_list)) != len(cell_list):
        raise ValueError("cells contains duplicates.")
    origin = pd.Timestamp(origin)
    label_end = pd.Timestamp(label_end)
    if label_end <= origin:
        raise ValueError("label_end must be strictly after origin.")

    if len(label_rows):
        times = pd.to_datetime(label_rows[time_col], utc=True)
        if bool((times < origin).any()) or bool((times >= label_end).any()):
            raise AssertionError(
                "future_labels received an observation outside "
                f"[{origin}, {label_end})."
            )

    counts = (
        label_rows.groupby(cell_col)
        .size()
        .reindex(cell_list, fill_value=0)
        .astype("int64")
    )
    frame = pd.DataFrame(
        {
            "cell_id": cell_list,
            "future_count": counts.to_numpy(dtype=np.int64),
        }
    )
    frame["future_positive"] = frame["future_count"] > 0
    return frame


def count_labels(
    df: pd.DataFrame,
    window,
    cells: Iterable[str],
    time_col: str = "dt",
) -> pd.DataFrame:
    """Convenience wrapper around a ``TemporalWindow``."""
    rows = df.loc[window.label_mask(df, time_col)]
    return future_labels(rows, cells, window.label_start, window.label_end, time_col=time_col)
