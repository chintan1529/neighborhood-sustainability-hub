"""
Ranking metrics and reproducible tie handling
=============================================

Implements the approved Phase 3 metrics on a single ranking universe:

- Precision@K
- Recall@K with two denominators (all future-positive cells / future-positive eligible cells)
- IncidentCapture@K (future-report weighted)
- NDCG@K with log2(1+y) primary gain
- positive-cell and incident-capture lift helpers

Tie handling
------------
Scores are frequently tied (especially integer frequency scores).  Primary
metrics are the mean over 100 seeded random permutations within tied score
groups (seed 42, documented in the report).  A deterministic lexical
(ascending ``cell_id``) result is always reported as a sensitivity check.

The implementation permutes only the tie groups that intersect the largest
requested K.  This is exactly equivalent to permuting all tie groups for the
requested metrics, and it keeps the procedure fast.
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Callable, Dict, Iterable, List, Sequence, Tuple

import numpy as np

DEFAULT_SEED = 42
DEFAULT_PERMUTATIONS = 100
GAIN_FUNCTIONS: Dict[str, Callable[[np.ndarray], np.ndarray]] = {
    "log2": lambda y: np.log2(1.0 + y),
    "pow2": lambda y: np.power(2.0, y) - 1.0,
    "binary": lambda y: (y > 0).astype(float),
}


@dataclass(frozen=True)
class KSpec:
    """A named cut-off.  ``k`` may exceed the universe size."""

    label: str
    k: int

    def __post_init__(self) -> None:
        if self.k <= 0:
            raise ValueError("K must be positive.")


def gain_values(y: np.ndarray, gain: str = "log2") -> np.ndarray:
    if gain not in GAIN_FUNCTIONS:
        raise ValueError(f"Unknown gain {gain!r}; expected one of {sorted(GAIN_FUNCTIONS)}.")
    return GAIN_FUNCTIONS[gain](np.asarray(y, dtype=float))


def discount_values(max_rank: int) -> np.ndarray:
    """Discount for ranks 1..max_rank: 1 / log2(1 + rank)."""
    ranks = np.arange(1, max_rank + 1, dtype=float)
    return 1.0 / np.log2(1.0 + ranks)


def percentage_k(n: int, pct: float) -> int:
    """Round a percentage of a universe up to at least one cell."""
    if n < 0:
        raise ValueError("n must be non-negative.")
    if pct <= 0:
        raise ValueError("pct must be positive.")
    return max(1, int(math.ceil(n * pct / 100.0)))


def lexical_order(scores: np.ndarray, cell_ids: np.ndarray) -> np.ndarray:
    """Deterministic order: score descending, then cell_id ascending."""
    scores = np.asarray(scores, dtype=float)
    ids = np.asarray(cell_ids).astype(str)
    if len(scores) != len(ids):
        raise ValueError("scores and cell_ids must have the same length.")
    if len(scores) and not np.isfinite(scores).all():
        raise ValueError("scores contain NaN or infinite values.")
    return np.lexsort((ids, -scores))


def _tie_groups(scores: np.ndarray) -> List[np.ndarray]:
    """Indices grouped by descending score; ties share one group."""
    order = np.argsort(-scores, kind="stable")
    sorted_scores = scores[order]
    boundaries = np.flatnonzero(np.diff(sorted_scores) != 0.0) + 1
    return np.split(order, boundaries)


def _single_metrics(
    ranked: np.ndarray,
    y: np.ndarray,
    k_specs: Sequence[KSpec],
    total_pos_all: int,
    total_pos_eligible: int,
    y_total_universe: float,
    idcg: np.ndarray,
    discounts: np.ndarray,
    gain: str,
) -> Dict[Tuple[str, str], float]:
    n = len(ranked)
    y_r = y[ranked]
    z_r = (y_r > 0).astype(float)
    gains = gain_values(y_r, gain)
    cum_pos = np.cumsum(z_r)
    cum_y = np.cumsum(y_r.astype(float))
    cum_dcg = np.cumsum(gains * discounts[:n])

    out: Dict[Tuple[str, str], float] = {}
    for spec, ideal in zip(k_specs, idcg):
        kk = min(spec.k, n)
        idx = kk - 1
        pos = float(cum_pos[idx]) if kk else 0.0
        out[("precision", spec.label)] = pos / float(spec.k)
        out[("recall_all", spec.label)] = (
            pos / float(total_pos_all) if total_pos_all > 0 else float("nan")
        )
        out[("recall_eligible", spec.label)] = (
            pos / float(total_pos_eligible)
            if total_pos_eligible > 0
            else float("nan")
        )
        out[("incident_capture", spec.label)] = (
            float(cum_y[idx]) / y_total_universe
            if y_total_universe > 0
            else float("nan")
        )
        out[("ndcg", spec.label)] = (
            float(cum_dcg[idx]) / float(ideal) if ideal > 0 else float("nan")
        )
    return out


def evaluate_ranking(
    scores: np.ndarray,
    y: np.ndarray,
    cell_ids: np.ndarray,
    k_specs: Sequence[KSpec],
    total_pos_all: int,
    total_pos_eligible: int,
    n_permutations: int = DEFAULT_PERMUTATIONS,
    seed: int = DEFAULT_SEED,
    gain: str = "log2",
) -> Dict[str, object]:
    """
    Evaluate one model on one window and one ranking universe.

    Parameters
    ----------
    scores, y, cell_ids
        Arrays over the *ranking universe only* (eligible cells or all cells).
        ``y`` is the future report count.
    total_pos_all, total_pos_eligible
        Denominators for the two recall definitions.  They are computed from
        the full tessellation and are not restricted to the ranking universe.
    n_permutations, seed
        Random permutations within tied score groups.  The default is the
        approved 100 permutations with seed 42.
    gain
        ``log2`` (primary), ``pow2`` or ``binary``.

    Returns
    -------
    dict with keys ``expected``, ``lexical``, ``diagnostics``, and
    ``n_permutations``.
    """
    scores = np.asarray(scores, dtype=float)
    y = np.asarray(y, dtype=np.int64)
    cell_ids = np.asarray(cell_ids)
    if not (len(scores) == len(y) == len(cell_ids)):
        raise ValueError("scores, y and cell_ids must have equal length.")
    if len(scores) == 0:
        raise ValueError("Cannot evaluate an empty ranking universe.")
    if not np.isfinite(scores).all():
        raise ValueError("scores contain NaN or infinite values.")
    if (y < 0).any():
        raise ValueError("future counts must be non-negative.")
    if n_permutations <= 0:
        raise ValueError("n_permutations must be positive.")
    if not k_specs:
        raise ValueError("At least one K specification is required.")
    if len({spec.label for spec in k_specs}) != len(k_specs):
        raise ValueError("K labels must be unique.")

    n = len(scores)
    top_n = min(max(spec.k for spec in k_specs), n)
    discounts = discount_values(top_n)

    sorted_y = np.sort(y)[::-1]
    ideal_gains = gain_values(sorted_y[:top_n], gain)
    idcg_all = np.cumsum(ideal_gains * discounts[:top_n])
    idcg = np.array(
        [idcg_all[min(spec.k, n) - 1] if min(spec.k, n) else 0.0 for spec in k_specs]
    )

    total_pos_all = int(total_pos_all)
    total_pos_eligible = int(total_pos_eligible)
    if total_pos_all < 0 or total_pos_eligible < 0:
        raise ValueError("Positive-cell denominators must be non-negative.")
    y_total_universe = float(y.sum())

    lex_full = lexical_order(scores, cell_ids)
    lex = lex_full[:top_n]
    lexical = _single_metrics(
        lex,
        y,
        k_specs,
        total_pos_all,
        total_pos_eligible,
        y_total_universe,
        idcg,
        discounts,
        gain,
    )

    # Prefix of tie groups that intersects the largest requested K.  Randomly
    # permuting this prefix is equivalent to permuting all tie groups for the
    # requested cut-offs.
    groups = _tie_groups(scores)
    sizes = np.array([len(group) for group in groups])
    cumulative = np.cumsum(sizes)
    group_count = int(np.searchsorted(cumulative, top_n, side="left") + 1)
    prefix = (
        np.concatenate(groups[:group_count])
        if group_count
        else np.array([], dtype=int)
    )

    rng = np.random.default_rng(seed)
    metric_names = ("precision", "recall_all", "recall_eligible", "incident_capture", "ndcg")
    draws = np.empty((n_permutations, len(k_specs), len(metric_names)), dtype=float)
    for draw in range(n_permutations):
        keys = rng.random(len(prefix))
        local = np.lexsort((keys, -scores[prefix]))
        ranked = prefix[local][:top_n]
        values = _single_metrics(
            ranked,
            y,
            k_specs,
            total_pos_all,
            total_pos_eligible,
            y_total_universe,
            idcg,
            discounts,
            gain,
        )
        for k_idx, spec in enumerate(k_specs):
            for m_idx, metric in enumerate(metric_names):
                draws[draw, k_idx, m_idx] = values[(metric, spec.label)]

    expected: Dict[Tuple[str, str], float] = {}
    for k_idx, spec in enumerate(k_specs):
        for m_idx, metric in enumerate(metric_names):
            column = draws[:, k_idx, m_idx]
            expected[(metric, spec.label)] = (
                float(np.nanmean(column)) if not np.isnan(column).all() else float("nan")
            )

    diagnostics: List[dict] = []
    for spec in k_specs:
        kk = min(spec.k, n)
        boundary_score = float(scores[lex[kk - 1]])
        group = scores == boundary_score
        group_size = int(group.sum())
        group_pos = int((y[group] > 0).sum())
        group_positions = np.flatnonzero(scores[lex_full] == boundary_score)
        first = int(group_positions[0]) + 1 if len(group_positions) else 0
        last = int(group_positions[-1]) + 1 if len(group_positions) else 0
        diagnostics.append(
            {
                "k_label": spec.label,
                "k": int(spec.k),
                "effective_k": int(kk),
                "boundary_score": boundary_score,
                "tied_group_size": group_size,
                "tied_group_future_positive": group_pos,
                "tied_group_first_rank": first,
                "tied_group_last_rank": last,
                "k_splits_tied_group": bool(last > kk),
                "tied_cells_excluded_by_k": int(max(0, last - kk)),
            }
        )

    return {
        "expected": expected,
        "lexical": lexical,
        "diagnostics": diagnostics,
        "n_permutations": int(n_permutations),
        "seed": int(seed),
    }


def positive_lift(precision: float, base_rate: float) -> float:
    """Precision@K divided by the universe positive-cell base rate."""
    if not np.isfinite(base_rate) or base_rate <= 0:
        return float("nan")
    return float(precision) / float(base_rate)


def capture_lift(capture: float, k: int, n_universe: int) -> float:
    """Incident capture divided by the random-prioritisation expectation K/|U|."""
    if n_universe <= 0:
        return float("nan")
    expected = min(k, n_universe) / float(n_universe)
    if expected <= 0:
        return float("nan")
    return float(capture) / expected


def baseline_lift(value: float, baseline: float) -> float:
    """Model value divided by the frequency-baseline value on the same window."""
    if not np.isfinite(baseline) or baseline <= 0:
        return float("nan")
    return float(value) / float(baseline)
