"""
Exponential recency scorer
==========================

Model B of the approved Phase 3 design:

    R_i(t) = sum_j exp(-lambda * age_days_j),  lambda = ln(2) / half_life_days

Only reports inside the same history interval and strictly before the origin
are used.  The scorer asserts this condition before computing anything.
"""
from __future__ import annotations

import math
from typing import Iterable

import numpy as np
import pandas as pd

SECONDS_PER_DAY = 86_400.0


def half_life_to_lambda(half_life_days: float) -> float:
    """Convert a positive half-life in days to the exponential decay rate."""
    half_life_days = float(half_life_days)
    if not math.isfinite(half_life_days) or half_life_days <= 0:
        raise ValueError("half_life_days must be a finite positive number.")
    return math.log(2.0) / half_life_days


def recency_weights(age_days: np.ndarray, half_life_days: float) -> np.ndarray:
    """Weights for non-negative ages in days, using the half-life convention."""
    ages = np.asarray(age_days, dtype=float)
    if np.any(ages < 0):
        raise ValueError("Recency ages must be non-negative.")
    lam = half_life_to_lambda(half_life_days)
    # exp(-lambda * age) is exactly 0.5 at age == half-life.
    return np.exp(-lam * ages)


def recency_scores(
    history: pd.DataFrame,
    cells: Iterable[str],
    origin: pd.Timestamp,
    half_life_days: float,
    cell_col: str = "cell_id",
    time_col: str = "dt",
) -> pd.Series:
    """
    Exponential recency score per cell on the fixed tessellation.

    Parameters
    ----------
    history : DataFrame
        Rows belonging to the history interval ``[origin - obs, origin)``.
    cells : iterable of str
        Complete fixed tessellation; zero-history cells receive 0.0.
    origin : Timestamp
        Prediction origin.  Every history timestamp must be strictly earlier.
    half_life_days : float
        Positive half-life in days (approved candidates: 1, 3, 7, 14).

    Returns
    -------
    Series
        Float scores indexed by ``cell_id`` in the order of ``cells``.
    """
    cell_list = list(cells)
    if len(set(cell_list)) != len(cell_list):
        raise ValueError("cells contains duplicates.")
    origin = pd.Timestamp(origin)
    half_life_to_lambda(half_life_days)  # validate early

    if len(history) == 0:
        out = pd.Series(0.0, index=pd.Index(cell_list, name="cell_id"))
        return out

    times = pd.to_datetime(history[time_col], utc=True)
    if bool((times >= origin).any()):
        raise AssertionError(
            "recency_scores received an observation at or after the origin."
        )

    ages_days = (origin - times).dt.total_seconds().to_numpy() / SECONDS_PER_DAY
    weights = recency_weights(ages_days, half_life_days)
    per_row = pd.DataFrame(
        {
            "cell_id": history[cell_col].to_numpy(),
            "weight": weights,
        }
    )
    grouped = per_row.groupby("cell_id")["weight"].sum()
    out = grouped.reindex(cell_list, fill_value=0.0).astype(float)
    out.index.name = "cell_id"
    return out
