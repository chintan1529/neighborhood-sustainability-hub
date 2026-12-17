"""
Per-window ranking evaluation
=============================

Turns score tables and future labels into long-form metric rows, adds both
lift definitions, and aggregates only over matching evaluation windows.

Universe definitions
--------------------
- ``eligible``: cells with at least one report in the history interval.  This
  is the primary ranking universe.
- ``full``: all 9,024 tessellation cells.  This is a secondary, operationally
  pessimistic view because historically inactive cells cannot be ranked by a
  frequency/recency score and many receive score 0.

The two universes are never pooled.
"""
from __future__ import annotations

from typing import Iterable, List, Sequence

import numpy as np
import pandas as pd

from research.temporal.temporal_metrics import (
    DEFAULT_PERMUTATIONS,
    DEFAULT_SEED,
    KSpec,
    baseline_lift,
    capture_lift,
    evaluate_ranking,
    positive_lift,
)

ROW_KEYS = [
    "scope",
    "window_index",
    "origin_utc",
    "universe",
    "model_id",
    "family",
    "alpha",
    "half_life_days",
    "k_label",
    "k",
    "metric",
    "tie_mode",
]


def k_specs_eligible(n_eligible: int) -> List[KSpec]:
    """Approved K set for the primary eligible universe."""
    specs = [KSpec(f"abs_{k}", k) for k in (20, 50, 100, 200)]
    for pct, label in ((2.5, "pct_2.5"), (5.0, "pct_5"), (10.0, "pct_10")):
        value = max(1, int(np.ceil(n_eligible * pct / 100.0)))
        specs.append(KSpec(label, value))
    return specs


def k_specs_full() -> List[KSpec]:
    """
    Approved K set for the secondary full-tessellation universe.

    The feasibility report names 451 and 902 cells for 5% and 10% of 9,024.
    Those exact fixed values are retained here; absolute Ks are identical to
    the primary set.
    """
    return [
        KSpec("abs_20", 20),
        KSpec("abs_50", 50),
        KSpec("abs_100", 100),
        KSpec("abs_200", 200),
        KSpec("pct_5", 451),
        KSpec("pct_10", 902),
    ]


def evaluate_score_table(
    score_frame: pd.DataFrame,
    labels: pd.DataFrame,
    window,
    model_id: str,
    family: str,
    alpha: float,
    half_life_days: float,
    n_permutations: int = DEFAULT_PERMUTATIONS,
    seed: int = DEFAULT_SEED,
    universes: Sequence[str] = ("eligible", "full"),
) -> List[dict]:
    """Evaluate one score table on both universes and return long-form rows."""
    merged = score_frame.merge(labels, on="cell_id", how="left", validate="one_to_one")
    if merged["future_count"].isna().any():
        raise ValueError("Labels are missing for at least one cell.")
    merged["future_count"] = merged["future_count"].astype(np.int64)
    merged["future_positive"] = merged["future_positive"].astype(bool)
    merged = merged.sort_values("cell_id").reset_index(drop=True)

    eligible = merged["frequency"].to_numpy(dtype=float) > 0
    scores_all = merged["score"].to_numpy(dtype=float)
    y_all = merged["future_count"].to_numpy(dtype=np.int64)
    ids_all = merged["cell_id"].to_numpy()

    n_eligible = int(eligible.sum())
    n_pos_all = int((y_all > 0).sum())
    n_pos_eligible = int(((y_all > 0) & eligible).sum())

    rows: List[dict] = []
    for universe in universes:
        if universe == "eligible":
            mask = eligible
            specs = k_specs_eligible(n_eligible)
        elif universe == "full":
            mask = np.ones(len(merged), dtype=bool)
            specs = k_specs_full()
        else:
            raise ValueError(f"Unknown universe {universe!r}.")

        if not mask.any():
            continue

        result = evaluate_ranking(
            scores=scores_all[mask],
            y=y_all[mask],
            cell_ids=ids_all[mask],
            k_specs=specs,
            total_pos_all=n_pos_all,
            total_pos_eligible=n_pos_eligible,
            n_permutations=n_permutations,
            seed=seed,
        )

        n_universe = int(mask.sum())
        y_universe = int(y_all[mask].sum())
        base_rate = (
            n_pos_eligible / n_eligible if universe == "eligible" else n_pos_all / len(merged)
        )
        for tie_mode in ("expected", "lexical"):
            values = result[tie_mode]
            for spec in specs:
                for metric in ("precision", "recall_all", "recall_eligible", "incident_capture", "ndcg"):
                    rows.append(
                        {
                            "scope": window.split,
                            "window_index": window.index,
                            "origin_utc": window.origin.isoformat(),
                            "universe": universe,
                            "model_id": model_id,
                            "family": family,
                            "alpha": float(alpha),
                            "half_life_days": (
                                float(half_life_days)
                                if np.isfinite(half_life_days)
                                else np.nan
                            ),
                            "k_label": spec.label,
                            "k": int(spec.k),
                            "metric": metric,
                            "tie_mode": tie_mode,
                            "value": float(values[(metric, spec.label)]),
                            "n_universe": n_universe,
                            "n_eligible": n_eligible,
                            "n_pos_all": n_pos_all,
                            "n_pos_eligible": n_pos_eligible,
                            "n_future_reports_universe": y_universe,
                            "base_rate": float(base_rate),
                        }
                    )
    return rows


def add_lift_metrics(rows: Sequence[dict] | pd.DataFrame, baseline_model: str = "freq") -> pd.DataFrame:
    """
    Add positive-cell and incident-capture lift rows against random and the
    frequency baseline on the same window.

    Both lift definitions are kept distinct and explicitly named.
    """
    frame = pd.DataFrame(rows) if not isinstance(rows, pd.DataFrame) else rows.copy()
    if frame.empty:
        return frame

    lift_rows: List[pd.DataFrame] = []
    for metric, prefix in (
        ("precision", "precision"),
        ("incident_capture", "capture"),
    ):
        subset = frame[frame["metric"] == metric].copy()
        if subset.empty:
            continue
        if metric == "precision":
            subset[f"{prefix}_lift_random"] = [
                positive_lift(value, base)
                for value, base in zip(subset["value"], subset["base_rate"])
            ]
        else:
            subset[f"{prefix}_lift_random"] = [
                capture_lift(value, k, n)
                for value, k, n in zip(
                    subset["value"], subset["k"], subset["n_universe"]
                )
            ]

        baseline = subset[subset["model_id"] == baseline_model][
            ["origin_utc", "universe", "k_label", "tie_mode", "value"]
        ].rename(columns={"value": "baseline_value"})
        subset = subset.merge(
            baseline,
            on=["origin_utc", "universe", "k_label", "tie_mode"],
            how="left",
            validate="many_to_one",
        )
        subset[f"{prefix}_lift_frequency"] = [
            baseline_lift(value, base)
            for value, base in zip(subset["value"], subset["baseline_value"])
        ]
        for kind in ("random", "frequency"):
            lifted = subset.drop(
                columns=[
                    "baseline_value",
                    f"{prefix}_lift_random",
                    f"{prefix}_lift_frequency",
                ],
                errors="ignore",
            ).copy()
            lifted["metric"] = f"{prefix}_lift_{kind}"
            lifted["value"] = subset[f"{prefix}_lift_{kind}"].to_numpy()
            lift_rows.append(lifted)

    if lift_rows:
        frame = pd.concat([frame, *lift_rows], ignore_index=True, sort=False)
    return frame


def aggregate_metrics(
    rows: pd.DataFrame, extra_group_keys: Sequence[str] = ()
) -> pd.DataFrame:
    """Mean, SD, median, min and max across matching windows only."""
    if rows.empty:
        return rows.copy()
    group_keys = [
        "scope",
        "universe",
        "model_id",
        "family",
        "alpha",
        "half_life_days",
        "k_label",
        "k",
        "metric",
        "tie_mode",
        *extra_group_keys,
    ]
    grouped = (
        rows.groupby(group_keys, dropna=False)["value"]
        .agg(
            mean="mean",
            sd=lambda x: x.std(ddof=1),
            median="median",
            minimum="min",
            maximum="max",
            n_windows="count",
        )
        .reset_index()
    )
    return grouped


def paired_differences(rows: pd.DataFrame, baseline_model: str = "freq") -> pd.DataFrame:
    """
    Model minus frequency baseline on identical windows, universes, K and
    metric definitions.  No cross-window or cross-universe subtraction.
    """
    if rows.empty:
        return rows.copy()
    keys = ["origin_utc", "universe", "k_label", "tie_mode", "metric"]
    baseline = (
        rows[rows["model_id"] == baseline_model][keys + ["value", "k", "scope", "window_index"]]
        .rename(columns={"value": "baseline_value"})
    )
    model = rows[rows["model_id"] != baseline_model].copy()
    merged = model.merge(
        baseline,
        on=keys,
        how="inner",
        suffixes=("", "_baseline"),
        validate="many_to_one",
    )
    if merged.empty:
        return merged
    merged["difference"] = merged["value"] - merged["baseline_value"]
    return merged


def paired_summary(differences: pd.DataFrame) -> pd.DataFrame:
    """Aggregate paired differences with positive/zero/negative counts."""
    if differences.empty:
        return differences.copy()
    grouped = (
        differences.groupby(
            ["scope", "universe", "model_id", "k_label", "k", "metric", "tie_mode"],
            dropna=False,
        )["difference"]
        .agg(
            mean_difference="mean",
            sd_difference=lambda x: x.std(ddof=1),
            median_difference="median",
            min_difference="min",
            max_difference="max",
            n_windows="count",
        )
        .reset_index()
    )
    counts = (
        differences.assign(
            positive=lambda d: (d["difference"] > 0).astype(int),
            zero=lambda d: (d["difference"] == 0).astype(int),
            negative=lambda d: (d["difference"] < 0).astype(int),
        )
        .groupby(
            ["scope", "universe", "model_id", "k_label", "k", "metric", "tie_mode"],
            dropna=False,
        )[["positive", "zero", "negative"]]
        .sum()
        .reset_index()
    )
    return grouped.merge(
        counts,
        on=["scope", "universe", "model_id", "k_label", "k", "metric", "tie_mode"],
        how="left",
        validate="one_to_one",
    )
