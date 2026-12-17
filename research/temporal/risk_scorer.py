"""
Combined frequency-recency risk scorer
======================================

Model C of the approved Phase 3 design:

    RF_i(t) = alpha * F_norm_i(t) + beta * R_norm_i(t),  beta = 1 - alpha

Normalisation divides by the historical maximum over all 9,024 cells:

    F_norm_i = F_i / max_j F_j,   R_norm_i = R_i / max_j R_j

The maxima are computed from history only.  Zeros are preserved, which matters
because most tessellation cells have no historical reports.
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Iterable

import numpy as np
import pandas as pd

from research.temporal.frequency_scorer import frequency_scores
from research.temporal.recency_scorer import recency_scores


def normalize_by_max(scores: pd.Series) -> pd.Series:
    """Divide by the maximum; return zeros when the maximum is zero/non-finite."""
    values = scores.astype(float)
    finite = values[np.isfinite(values)]
    maximum = float(finite.max()) if len(finite) else 0.0
    if maximum <= 0.0:
        return pd.Series(0.0, index=values.index, name=values.name)
    normalized = values / maximum
    normalized[~np.isfinite(normalized)] = 0.0
    return normalized


def combined_scores(
    frequency: pd.Series,
    recency: pd.Series,
    alpha: float,
) -> pd.Series:
    """
    Normalised convex combination of frequency and recency.

    Endpoints are exact: alpha=1 returns the normalised frequency vector and
    alpha=0 returns the normalised recency vector.
    """
    alpha = float(alpha)
    if not math.isfinite(alpha) or not (0.0 <= alpha <= 1.0):
        raise ValueError("alpha must be finite and in [0, 1].")
    if not frequency.index.equals(recency.index):
        raise ValueError("frequency and recency must share the same cell index.")

    f_norm = normalize_by_max(frequency)
    r_norm = normalize_by_max(recency)
    beta = 1.0 - alpha
    score = alpha * f_norm + beta * r_norm
    score.name = "score"
    return score


@dataclass(frozen=True)
class ScoreTable:
    """Per-cell scores and their components for one window and model."""

    frame: pd.DataFrame

    @property
    def scores(self) -> pd.Series:
        return self.frame.set_index("cell_id")["score"]


def build_score_table(
    cells: Iterable[str],
    frequency: pd.Series,
    recency: pd.Series,
    alpha: float,
    half_life_days: float,
    origin: pd.Timestamp,
) -> ScoreTable:
    """Assemble a per-cell score table with components and normalised values."""
    cell_list = list(cells)
    frame = pd.DataFrame(
        {
            "cell_id": cell_list,
            "frequency": frequency.reindex(cell_list).to_numpy(dtype=float),
            "recency": recency.reindex(cell_list).to_numpy(dtype=float),
        }
    )
    frame["frequency_norm"] = normalize_by_max(frame["frequency"]).to_numpy()
    frame["recency_norm"] = normalize_by_max(frame["recency"]).to_numpy()
    frame["score"] = (
        float(alpha) * frame["frequency_norm"]
        + (1.0 - float(alpha)) * frame["recency_norm"]
    )
    frame["alpha"] = float(alpha)
    frame["half_life_days"] = float(half_life_days)
    frame["origin_utc"] = pd.Timestamp(origin).isoformat()
    return ScoreTable(frame=frame)


def build_primary_score_table(
    history: pd.DataFrame,
    cells: Iterable[str],
    origin: pd.Timestamp,
    alpha: float,
    half_life_days: float,
) -> ScoreTable:
    """Compute F and R from history, then combine them."""
    cell_list = list(cells)
    freq = frequency_scores(history, cell_list, origin=origin)
    rec = recency_scores(history, cell_list, origin, half_life_days)
    return build_score_table(cell_list, freq, rec, alpha, half_life_days, origin)
