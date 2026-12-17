"""
Experiment 4 — Temporal parameter sensitivity
=============================================

Four descriptive sensitivity axes:

1. observation window (7, 10, 14, 21 days) at a 2-day horizon;
2. prediction horizon (1, 2, 3, 7 days) at a 14-day observation window;
3. half-life (1, 3, 7, 14 days) on the 14 d / 2 d validation windows;
4. weight alpha (0, 0.25, 0.50, 0.75, 1) on the 14 d / 2 d validation windows.

Observation-window and horizon designs have different numbers of windows and
different label sets.  Their results are descriptive and are not head-to-head
significance tests.  The half-life and weight axes are validation-only; the
frozen selections come from Experiment 3.

Usage
-----
    python -m research.experiments.exp4_temporal_sensitivity
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import List, Sequence

import numpy as np
import pandas as pd

from research.temporal.experiment_core import (
    RESULTS_ROOT,
    SEED,
    N_PERMUTATIONS,
    build_context,
    combined_config,
    evaluate_contexts,
    frequency_config,
    load_analysis_data,
    recency_config,
    variant_frame,
    write_json,
)
from research.temporal.ranking_evaluator import aggregate_metrics
from research.temporal.temporal_splitter import (
    build_windows,
    generate_origins,
    primary_windows,
)

DEFAULT_OUTPUT_DIR = RESULTS_ROOT / "exp4"
FIRST_COMPLETE = pd.Timestamp("2026-03-21", tz="UTC")
LAST_COMPLETE_EXCLUSIVE = pd.Timestamp("2026-04-21", tz="UTC")
OBSERVATION_DAYS = (7, 10, 14, 21)
HORIZONS = (1, 2, 3, 7)
OFFSET_ORIGINS = tuple(
    pd.Timestamp(f"2026-04-{day:02d}", tz="UTC") for day in range(5, 20, 2)
)


def _load_selection(results_root: Path) -> dict:
    path = results_root / "exp3" / "exp3_summary.json"
    if not path.is_file():
        raise FileNotFoundError(
            f"{path} not found. Run Experiment 3 before Experiment 4."
        )
    with open(path, encoding="utf-8") as handle:
        summary = json.load(handle)
    return summary["selection"]


def _configs(selection: dict):
    return [
        frequency_config(),
        recency_config(selection["selected_recency_half_life_days"]),
        combined_config(
            selection["selected_combined_alpha"],
            selection["selected_combined_half_life_days"],
        ),
    ]


def _evaluate_design(
    data,
    cells,
    windows,
    configs,
    design: str,
    design_value,
    n_permutations: int,
    seed: int,
) -> pd.DataFrame:
    half_lives = sorted(
        {config.half_life_days for config in configs if np.isfinite(config.half_life_days)}
    )
    contexts = [build_context(data, window, cells, half_lives) for window in windows]
    rows = evaluate_contexts(
        contexts, configs, n_permutations=n_permutations, seed=seed
    )
    rows["design"] = design
    rows["design_value"] = design_value
    rows["n_design_windows"] = len(windows)
    return rows


def _aggregate(rows: pd.DataFrame) -> pd.DataFrame:
    if rows.empty:
        return rows.copy()
    return (
        rows.groupby(
            [
                "design",
                "design_value",
                "n_design_windows",
                "universe",
                "model_id",
                "family",
                "alpha",
                "half_life_days",
                "k_label",
                "k",
                "metric",
                "tie_mode",
            ],
            dropna=False,
        )["value"]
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


def run(
    output_dir: Path | str = DEFAULT_OUTPUT_DIR,
    results_root: Path | str = RESULTS_ROOT,
    n_permutations: int = N_PERMUTATIONS,
    seed: int = SEED,
) -> dict:
    output_dir = Path(output_dir)
    results_root = Path(results_root)
    output_dir.mkdir(parents=True, exist_ok=True)

    selection = _load_selection(results_root)
    configs = _configs(selection)
    df, cells, tess = load_analysis_data()
    flags_before = df["is_burst_duplicate"].copy()
    data = variant_frame(df, "deduplicated")

    frames: List[pd.DataFrame] = []
    design_windows = {}

    # Axis 1: observation window, horizon fixed at 2 days.
    for obs_days in OBSERVATION_DAYS:
        origins = generate_origins(
            FIRST_COMPLETE,
            LAST_COMPLETE_EXCLUSIVE,
            observation_days=obs_days,
            horizon_days=2,
        )
        windows = build_windows(
            origins, obs_days, 2, splits=["sensitivity"] * len(origins)
        )
        design_windows[f"observation_{obs_days}d_h2d"] = [
            window.as_record() for window in windows
        ]
        frames.append(
            _evaluate_design(
                data,
                cells,
                windows,
                configs,
                "observation_window",
                obs_days,
                n_permutations,
                seed,
            )
        )

    # Axis 2: prediction horizon, observation fixed at 14 days.
    for horizon_days in HORIZONS:
        origins = generate_origins(
            FIRST_COMPLETE,
            LAST_COMPLETE_EXCLUSIVE,
            observation_days=14,
            horizon_days=horizon_days,
        )
        windows = build_windows(
            origins, 14, horizon_days, splits=["sensitivity"] * len(origins)
        )
        design_windows[f"horizon_{horizon_days}d_observation_14d"] = [
            window.as_record() for window in windows
        ]
        frames.append(
            _evaluate_design(
                data,
                cells,
                windows,
                configs,
                "prediction_horizon",
                horizon_days,
                n_permutations,
                seed,
            )
        )

    # Axis 3 (boundary sensitivity): one-day origin offset.
    offset_windows = build_windows(
        OFFSET_ORIGINS, 14, 2, splits=["sensitivity"] * len(OFFSET_ORIGINS)
    )
    design_windows["origin_offset_2026-04-05_to_2026-04-19"] = [
        window.as_record() for window in offset_windows
    ]
    frames.append(
        _evaluate_design(
            data,
            cells,
            offset_windows,
            configs,
            "origin_offset",
            "1-day_offset",
            n_permutations,
            seed,
        )
    )

    per_window = pd.concat(frames, ignore_index=True)
    aggregate = _aggregate(per_window)

    observation = aggregate[aggregate["design"] == "observation_window"]
    horizon = aggregate[aggregate["design"] == "prediction_horizon"]
    offset = aggregate[aggregate["design"] == "origin_offset"]

    selection_table = pd.read_csv(
        results_root / "exp3" / "validation_parameter_selection.csv"
    )
    half_life = selection_table[
        (selection_table["family"] == "recency")
        | (
            (selection_table["family"] == "combined")
            & np.isclose(
                selection_table["alpha"],
                float(selection["selected_combined_alpha"]),
            )
        )
        | (selection_table["family"] == "frequency")
    ].copy()
    weight = selection_table[
        (
            (selection_table["family"] == "combined")
            & np.isclose(
                selection_table["half_life_days"],
                float(selection["selected_combined_half_life_days"]),
            )
        )
        | (selection_table["family"].isin(["frequency", "recency"]))
    ].copy()

    per_window.to_csv(output_dir / "sensitivity_per_window_metrics.csv", index=False)
    observation.to_csv(output_dir / "observation_window_sensitivity.csv", index=False)
    horizon.to_csv(output_dir / "horizon_sensitivity.csv", index=False)
    offset.to_csv(output_dir / "origin_offset_sensitivity.csv", index=False)
    half_life.to_csv(output_dir / "half_life_sensitivity.csv", index=False)
    weight.to_csv(output_dir / "weight_sensitivity.csv", index=False)
    selection_table.to_csv(
        output_dir / "validation_half_life_weight_grid.csv", index=False
    )

    if not df["is_burst_duplicate"].equals(flags_before):
        raise AssertionError("Duplicate flags were mutated during Experiment 4.")

    summary = {
        "experiment": "exp4_temporal_sensitivity",
        "generated_at_utc": pd.Timestamp.now(tz="UTC").isoformat(),
        "seed": int(seed),
        "n_permutations": int(n_permutations),
        "descriptive_only": True,
        "frozen_selection_from_exp3": selection,
        "designs": {
            "observation_window_days": list(OBSERVATION_DAYS),
            "prediction_horizon_days": list(HORIZONS),
            "half_life_days": [1, 3, 7, 14],
            "alpha": [0, 0.25, 0.5, 0.75, 1],
            "origin_offset": [origin.isoformat() for origin in OFFSET_ORIGINS],
        },
        "windows_by_design": design_windows,
        "n_windows_evaluated": int(
            per_window.groupby(["design", "design_value"])["origin_utc"].nunique().sum()
        ),
        "duplicate_flags_preserved": True,
        "note": (
            "Observation-window and horizon designs have different window counts, "
            "test periods and label sets. They are descriptive and are not "
            "head-to-head significance tests."
        ),
    }
    write_json(output_dir / "exp4_summary.json", summary)

    print("Experiment 4 complete.")
    print(f"  Design variants: {len(design_windows)}")
    print(f"  Outputs: {output_dir}")
    return summary


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run Phase 3 Experiment 4.")
    parser.add_argument("--output-dir", default=str(DEFAULT_OUTPUT_DIR))
    parser.add_argument("--results-root", default=str(RESULTS_ROOT))
    parser.add_argument("--permutations", type=int, default=N_PERMUTATIONS)
    parser.add_argument("--seed", type=int, default=SEED)
    args = parser.parse_args(argv)
    run(args.output_dir, args.results_root, args.permutations, args.seed)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
