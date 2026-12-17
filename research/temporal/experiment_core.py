"""
Shared experiment core for Phase 3
==================================

Builds window contexts once per window, caches frequency/recency components,
and evaluates configurations with identical labels and universes.  Parameter
selection reads validation metrics only; test labels are not passed to any
selection function.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, Iterable, List, Sequence, Tuple

import numpy as np
import pandas as pd

from research.temporal.feasibility_audit import load_cleaned_dataset
from research.temporal.frequency_scorer import frequency_scores
from research.temporal.future_label_generator import count_labels
from research.temporal.ranking_evaluator import (
    add_lift_metrics,
    aggregate_metrics,
    evaluate_score_table,
)
from research.temporal.recency_scorer import recency_scores
from research.temporal.risk_scorer import normalize_by_max
from research.temporal.temporal_metrics import DEFAULT_PERMUTATIONS, DEFAULT_SEED
from research.temporal.temporal_splitter import assert_no_leakage

PROJECT_ROOT = Path(__file__).resolve().parents[2]
RESULTS_ROOT = PROJECT_ROOT / "research/results/temporal"

HALF_LIVES: Tuple[float, ...] = (1.0, 3.0, 7.0, 14.0)
INTERIOR_ALPHAS: Tuple[float, ...] = (0.25, 0.5, 0.75)
ALL_ALPHAS: Tuple[float, ...] = (0.0, 0.25, 0.5, 0.75, 1.0)
N_PERMUTATIONS = DEFAULT_PERMUTATIONS
SEED = DEFAULT_SEED


@dataclass(frozen=True)
class ModelConfig:
    model_id: str
    family: str
    alpha: float
    half_life_days: float
    role: str = "candidate"


def frequency_config() -> ModelConfig:
    return ModelConfig("freq", "frequency", 1.0, float("nan"), role="baseline")


def recency_config(half_life_days: float) -> ModelConfig:
    return ModelConfig(
        f"recency_H{half_life_days:g}",
        "recency",
        0.0,
        float(half_life_days),
        role="candidate",
    )


def combined_config(alpha: float, half_life_days: float, role: str = "candidate") -> ModelConfig:
    return ModelConfig(
        f"combined_a{alpha:g}_H{half_life_days:g}",
        "combined",
        float(alpha),
        float(half_life_days),
        role=role,
    )


@dataclass
class WindowContext:
    """Cached components for one temporal window and data variant."""

    window: object
    cells: List[str]
    frequency: pd.Series
    recency: Dict[float, pd.Series]
    labels: pd.DataFrame
    eligible: np.ndarray
    score_cache: Dict[Tuple[str, float, float], pd.DataFrame] = field(default_factory=dict)

    def score_frame(self, config: ModelConfig) -> pd.DataFrame:
        key = (config.family, float(config.alpha), float(config.half_life_days))
        if key in self.score_cache:
            return self.score_cache[key].copy()

        if config.family == "frequency":
            recency = self.frequency * 0.0
            half_life = float("nan")
        else:
            if config.half_life_days not in self.recency:
                raise KeyError(
                    f"Recency for half-life {config.half_life_days} was not precomputed."
                )
            recency = self.recency[config.half_life_days]
            half_life = float(config.half_life_days)

        f_norm = normalize_by_max(self.frequency)
        r_norm = normalize_by_max(recency) if config.family != "frequency" else recency
        score = float(config.alpha) * f_norm + (1.0 - float(config.alpha)) * r_norm
        frame = pd.DataFrame(
            {
                "cell_id": self.cells,
                "frequency": self.frequency.reindex(self.cells).to_numpy(dtype=float),
                "recency": recency.reindex(self.cells).to_numpy(dtype=float),
                "frequency_norm": f_norm.reindex(self.cells).to_numpy(dtype=float),
                "recency_norm": r_norm.reindex(self.cells).to_numpy(dtype=float),
                "score": score.reindex(self.cells).to_numpy(dtype=float),
                "alpha": float(config.alpha),
                "half_life_days": half_life,
                "origin_utc": self.window.origin.isoformat(),
            }
        )
        self.score_cache[key] = frame
        return frame.copy()


def load_analysis_data():
    """Load the cleaned 10,000-record extract and the fixed tessellation."""
    return load_cleaned_dataset()


def variant_frame(df: pd.DataFrame, variant: str) -> pd.DataFrame:
    """
    Return the approved data variant.

    ``is_burst_duplicate`` is never mutated.  The primary variant excludes
    flagged burst records; the sensitivity variant retains all records.
    """
    if variant == "all_records":
        return df.copy()
    if variant in {"deduplicated", "flagged_excluded"}:
        return df.loc[~df["is_burst_duplicate"]].copy()
    raise ValueError(f"Unknown data variant {variant!r}.")


def build_context(
    data: pd.DataFrame,
    window,
    cells: Sequence[str],
    half_lives: Iterable[float] = HALF_LIVES,
) -> WindowContext:
    """Build scores and labels for one window without touching future rows in scoring."""
    assert_no_leakage(data, window)
    history = data.loc[window.history_mask(data)]
    freq = frequency_scores(history, cells, origin=window.origin)
    rec = {
        float(h): recency_scores(history, cells, window.origin, float(h))
        for h in half_lives
    }
    labels = count_labels(data, window, cells)
    eligible = freq.to_numpy(dtype=float) > 0
    return WindowContext(
        window=window,
        cells=list(cells),
        frequency=freq,
        recency=rec,
        labels=labels,
        eligible=eligible,
    )


def evaluate_contexts(
    contexts: Sequence[WindowContext],
    configs: Sequence[ModelConfig],
    n_permutations: int = N_PERMUTATIONS,
    seed: int = SEED,
    universes: Sequence[str] = ("eligible", "full"),
) -> pd.DataFrame:
    """Evaluate every configuration on every context and add lift metrics."""
    rows: List[dict] = []
    for context in contexts:
        for config in configs:
            score_frame = context.score_frame(config)
            rows.extend(
                evaluate_score_table(
                    score_frame=score_frame,
                    labels=context.labels,
                    window=context.window,
                    model_id=config.model_id,
                    family=config.family,
                    alpha=config.alpha,
                    half_life_days=config.half_life_days,
                    n_permutations=n_permutations,
                    seed=seed,
                    universes=universes,
                )
            )
    return add_lift_metrics(pd.DataFrame(rows))


def tie_diagnostics(
    contexts: Sequence[WindowContext],
    configs: Sequence[ModelConfig],
    n_permutations: int = N_PERMUTATIONS,
    seed: int = SEED,
) -> pd.DataFrame:
    """Collect K-boundary tie diagnostics for both universes."""
    from research.temporal.ranking_evaluator import k_specs_eligible, k_specs_full
    from research.temporal.temporal_metrics import evaluate_ranking

    rows: List[dict] = []
    for context in contexts:
        merged_labels = context.labels.set_index("cell_id")
        y = (
            merged_labels["future_count"]
            .reindex(context.cells)
            .to_numpy(dtype=np.int64)
        )
        eligible = context.eligible
        for config in configs:
            frame = context.score_frame(config).sort_values("cell_id")
            scores = frame["score"].to_numpy(dtype=float)
            ids = frame["cell_id"].to_numpy()
            for universe, mask, specs in (
                ("eligible", eligible, k_specs_eligible(int(eligible.sum()))),
                (
                    "full",
                    np.ones(len(context.cells), dtype=bool),
                    k_specs_full(),
                ),
            ):
                if not mask.any():
                    continue
                result = evaluate_ranking(
                    scores[mask],
                    y[mask],
                    ids[mask],
                    specs,
                    total_pos_all=int((y > 0).sum()),
                    total_pos_eligible=int(((y > 0) & eligible).sum()),
                    n_permutations=n_permutations,
                    seed=seed,
                )
                for diag in result["diagnostics"]:
                    rows.append(
                        {
                            "origin_utc": context.window.origin.isoformat(),
                            "scope": context.window.split,
                            "universe": universe,
                            "model_id": config.model_id,
                            **diag,
                        }
                    )
    return pd.DataFrame(rows)


def ndcg_gain_sensitivity(
    contexts: Sequence[WindowContext],
    configs: Sequence[ModelConfig],
    gains: Sequence[str] = ("log2", "pow2", "binary"),
    n_permutations: int = N_PERMUTATIONS,
    seed: int = SEED,
) -> pd.DataFrame:
    """
    NDCG under the approved gain alternatives.

    ``log2`` is the primary gain.  ``pow2`` is 2**y - 1 and ``binary`` is
    1[y > 0].  Only NDCG is recomputed; other metrics do not depend on the gain.
    """
    from research.temporal.ranking_evaluator import k_specs_eligible, k_specs_full
    from research.temporal.temporal_metrics import evaluate_ranking

    rows: List[dict] = []
    for context in contexts:
        labels = context.labels.set_index("cell_id")
        y = labels["future_count"].reindex(context.cells).to_numpy(dtype=np.int64)
        eligible = context.eligible
        for config in configs:
            frame = context.score_frame(config).sort_values("cell_id")
            scores = frame["score"].to_numpy(dtype=float)
            ids = frame["cell_id"].to_numpy()
            for universe, mask, specs in (
                ("eligible", eligible, k_specs_eligible(int(eligible.sum()))),
                ("full", np.ones(len(context.cells), dtype=bool), k_specs_full()),
            ):
                if not mask.any():
                    continue
                for gain in gains:
                    result = evaluate_ranking(
                        scores[mask],
                        y[mask],
                        ids[mask],
                        specs,
                        total_pos_all=int((y > 0).sum()),
                        total_pos_eligible=int(((y > 0) & eligible).sum()),
                        n_permutations=n_permutations,
                        seed=seed,
                        gain=gain,
                    )
                    for spec in specs:
                        rows.append(
                            {
                                "scope": context.window.split,
                                "origin_utc": context.window.origin.isoformat(),
                                "universe": universe,
                                "model_id": config.model_id,
                                "gain": gain,
                                "k_label": spec.label,
                                "k": int(spec.k),
                                "ndcg_expected": float(
                                    result["expected"][("ndcg", spec.label)]
                                ),
                                "ndcg_lexical": float(
                                    result["lexical"][("ndcg", spec.label)]
                                ),
                            }
                        )
    return pd.DataFrame(rows)


def validation_selection_table(validation_rows: pd.DataFrame) -> pd.DataFrame:
    """
    Report every validation configuration, including endpoint equivalences.

    Distinct configurations evaluated: frequency, four recency half-lives and
    12 interior combined weights.  The alpha=0 and alpha=1 endpoints are exact
    algebraic duplicates of the pure models; they are included by copying those
    results so the full 5 x 4 weight grid is visible without recomputation.
    """
    agg = aggregate_metrics(validation_rows)
    focus = agg[
        (agg["scope"] == "validation")
        & (agg["universe"] == "eligible")
        & (agg["tie_mode"] == "expected")
        & (agg["metric"].isin(["ndcg", "precision"]))
        & (agg["k_label"] == "abs_100")
    ].copy()
    # pivot_table expands NaN index levels into a cartesian product; use a
    # sentinel for the frequency-only configuration and restore NaN afterwards.
    focus["half_life_key"] = focus["half_life_days"].fillna(-1.0)
    pivot = focus.pivot_table(
        index=["model_id", "family", "alpha", "half_life_key"],
        columns="metric",
        values="mean",
        aggfunc="first",
    ).reset_index()
    pivot["half_life_days"] = pivot["half_life_key"].replace(-1.0, np.nan)
    pivot = pivot.drop(columns=["half_life_key"])

    records: List[dict] = []
    for row in pivot.to_dict(orient="records"):
        records.append(
            {
                "model_id": row["model_id"],
                "family": row["family"],
                "alpha": float(row["alpha"]),
                "half_life_days": (
                    float(row["half_life_days"])
                    if pd.notna(row["half_life_days"])
                    else np.nan
                ),
                "n_parameters": 1 if row["family"] in {"frequency", "recency"} else 2,
                "mean_ndcg_at_100": float(row["ndcg"]),
                "mean_precision_at_100": float(row["precision"]),
                "equivalent_to": "",
                "is_equivalent_endpoint": False,
            }
        )

    table = pd.DataFrame(records)
    freq_row = table[table["family"] == "frequency"].iloc[0]
    recency_rows = table[table["family"] == "recency"].set_index("half_life_days")

    endpoint_rows: List[dict] = []
    for half_life in HALF_LIVES:
        rec = recency_rows.loc[half_life]
        endpoint_rows.append(
            {
                "model_id": f"combined_a0_H{half_life:g}",
                "family": "combined",
                "alpha": 0.0,
                "half_life_days": float(half_life),
                "n_parameters": 2,
                "mean_ndcg_at_100": float(rec["mean_ndcg_at_100"]),
                "mean_precision_at_100": float(rec["mean_precision_at_100"]),
                "equivalent_to": rec["model_id"],
                "is_equivalent_endpoint": True,
            }
        )
        endpoint_rows.append(
            {
                "model_id": f"combined_a1_H{half_life:g}",
                "family": "combined",
                "alpha": 1.0,
                "half_life_days": float(half_life),
                "n_parameters": 2,
                "mean_ndcg_at_100": float(freq_row["mean_ndcg_at_100"]),
                "mean_precision_at_100": float(freq_row["mean_precision_at_100"]),
                "equivalent_to": freq_row["model_id"],
                "is_equivalent_endpoint": True,
            }
        )

    table = pd.concat([table, pd.DataFrame(endpoint_rows)], ignore_index=True)
    return table


def _rank_candidates(frame: pd.DataFrame) -> pd.DataFrame:
    ordered = frame.sort_values(
        ["mean_ndcg_at_100", "mean_precision_at_100", "n_parameters", "half_life_days", "model_id"],
        ascending=[False, False, True, False, True],
        kind="mergesort",
    ).reset_index(drop=True)
    ordered["rank"] = np.arange(1, len(ordered) + 1)
    return ordered


def select_parameters(selection_table: pd.DataFrame) -> dict:
    """Select recency and combined configurations using validation only."""
    recency = selection_table[selection_table["family"] == "recency"].copy()
    combined = selection_table[
        (selection_table["family"] == "combined")
        & (selection_table["alpha"] > 0)
        & (selection_table["alpha"] < 1)
    ].copy()
    if recency.empty or combined.empty:
        raise ValueError("Selection table is missing recency or combined candidates.")

    recency_ranked = _rank_candidates(recency)
    combined_ranked = _rank_candidates(combined)
    rec_choice = recency_ranked.iloc[0]
    comb_choice = combined_ranked.iloc[0]

    return {
        "selection_metric": "mean validation NDCG@100 (eligible universe, expected ties)",
        "tie_break": (
            "higher mean validation Precision@100, then fewer parameters, "
            "then longer half-life, then lexical model_id"
        ),
        "n_recency_candidates": int(len(recency)),
        "n_combined_candidates": int(len(combined)),
        "selected_recency_half_life_days": float(rec_choice["half_life_days"]),
        "selected_recency_model_id": str(rec_choice["model_id"]),
        "selected_recency_ndcg_at_100": float(rec_choice["mean_ndcg_at_100"]),
        "selected_recency_precision_at_100": float(rec_choice["mean_precision_at_100"]),
        "selected_combined_alpha": float(comb_choice["alpha"]),
        "selected_combined_half_life_days": float(comb_choice["half_life_days"]),
        "selected_combined_model_id": str(comb_choice["model_id"]),
        "selected_combined_ndcg_at_100": float(comb_choice["mean_ndcg_at_100"]),
        "selected_combined_precision_at_100": float(comb_choice["mean_precision_at_100"]),
        "seed": SEED,
        "n_permutations": N_PERMUTATIONS,
    }


def configs_for_test(selection: dict) -> List[ModelConfig]:
    """Frozen primary test configurations plus pre-registered exploratory weights."""
    h_rec = float(selection["selected_recency_half_life_days"])
    alpha = float(selection["selected_combined_alpha"])
    h_comb = float(selection["selected_combined_half_life_days"])

    configs = [
        frequency_config(),
        recency_config(h_rec),
        combined_config(alpha, h_comb, role="primary_combined"),
    ]
    for candidate in INTERIOR_ALPHAS:
        if np.isclose(candidate, alpha):
            continue
        configs.append(
            combined_config(candidate, h_comb, role="exploratory_weight")
        )
    return configs


def write_json(path: Path | str, payload: dict) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)

    def native(value):
        if isinstance(value, dict):
            return {str(k): native(v) for k, v in value.items()}
        if isinstance(value, (list, tuple)):
            return [native(v) for v in value]
        if isinstance(value, (np.integer,)):
            return int(value)
        if isinstance(value, (np.floating, float)):
            value = float(value)
            return None if not np.isfinite(value) else value
        if isinstance(value, (np.bool_,)):
            return bool(value)
        if isinstance(value, pd.Timestamp):
            return value.isoformat()
        return value

    with open(path, "w", encoding="utf-8") as handle:
        json.dump(native(payload), handle, indent=2)
