"""
Historical frequency scorer
===========================

Model A of the approved Phase 3 design: the number of reports observed in a
cell during the history interval.  The scorer only accepts rows that are
already restricted to the history interval and asserts that this is true.
"""
from __future__ import annotations

from typing import Iterable

import numpy as np
import pandas as pd


def frequency_scores(
    history: pd.DataFrame,
    cells: Iterable[str],
    cell_col: str = "cell_id",
    time_col: str = "dt",
    origin: pd.Timestamp | None = None,
) -> pd.Series:
    """
    Count historical reports per cell on the fixed tessellation.

    Parameters
    ----------
    history : DataFrame
        Rows belonging to the history interval.
    cells : iterable of str
        The complete, fixed tessellation.  Every cell is returned, including
        cells with zero history.
    origin : Timestamp, optional
        If supplied, assert that every history timestamp is strictly earlier.
        This is a defensive leakage check, not part of the score.

    Returns
    -------
    Series
        Integer counts indexed by ``cell_id`` in the order of ``cells``.
    """
    cell_list = list(cells)
    if len(set(cell_list)) != len(cell_list):
        raise ValueError("cells contains duplicates.")

    if origin is not None:
        if len(history):
            latest = pd.to_datetime(history[time_col], utc=True).max()
            if latest >= pd.Timestamp(origin):
                raise AssertionError(
                    "frequency_scores received an observation at or after the origin."
                )

    counts = (
        history.groupby(cell_col)
        .size()
        .reindex(cell_list, fill_value=0)
        .astype("int64")
    )
    counts.index.name = "cell_id"
    return counts


def frequency_from_sorted(
    times: np.ndarray,
    cell_index: np.ndarray,
    n_cells: int,
) -> np.ndarray:
    """Fast count helper used by tests and vectorised callers."""
    counts = np.bincount(cell_index, minlength=n_cells)
    if counts.sum() != len(times):
        raise ValueError("Every timestamp must have a cell index.")
    return counts.astype(np.int64)
