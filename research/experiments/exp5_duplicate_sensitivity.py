"""
Experiment 5 — Duplicate sensitivity
====================================

Re-runs the frozen Experiment 3 configurations under two data variants:

- primary: flagged burst records excluded (9,768 records);
- sensitivity: all records (10,000 records).

Parameters are frozen from the deduplicated validation selection.  The
all-records variant is never used to reselect parameters.  Reported outputs:

- per-window metric deltas;
- paired-delta summaries;
- Spearman rank correlation of score vectors;
- top-K Jaccard overlap;
- change in the top cell's score and rank.

Usage
-----
    python -m research.experiments.exp5_duplicate_sensitivity
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import List, Sequence

import numpy as np
import pandas as pd

from research.temporal.experiment_core import (
    N_PERMUTATIONS,
    RESULTS_ROOT,
    SEED,
    build_context,
    configs_for_test,
    evaluate_contexts,
    load_analysis_data,
    variant_frame,
    write_json,
)
from research.temporal.ranking_evaluator import (
    aggregate_metrics,
    k_specs_eligible,
)
from research.temporal.temporal_metrics import lexical_order
from research.temporal.temporal_splitter import primary_windows

DEFAULT_OUTPUT_DIR = RESULTS_ROOT / "exp5"


def _load_selection(results_root: Path) -> dict:
    path = results_root / "exp3" / "exp3_summary.json"
    if not path.is_file():
        raise FileNotFoundError(
            f"{path} not found. Run Experiment 3 before Experiment 5."
        )
    with open(path, encoding="utf-8") as handle:
        return json.load(handle)["selection"]


def _spearman(left: np.ndarray, right: np.ndarray) -> float:
    if len(left) < 2:
        return float("nan")
    left_rank = pd.Series(left).rank(method="average").to_numpy(dtype=float)
    right_rank = pd.Series(right).rank(method="average").to_numpy(dtype=float)
    if left_rank.std() == 0 or right_rank.std() == 0:
        return float("nan")
    return float(np.corrcoef(left_rank, right_rank)[0, 1])


def _jaccard(left: set, right: set) -> float:
    union = left | right
    if not union:
        return float("nan")
    return len(left & right) / len(union)


def _agreement_tables(
    dedup_contexts,
    all_contexts,
    configs,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    from research.temporal.temporal_metrics import KSpec

    agreement_rows: List[dict] = []
    top_cell_rows: List[dict] = []
    for dedup_context, all_context in zip(dedup_contexts, all_contexts):
        assert dedup_context.window == all_context.window
        for config in configs:
            dedup_frame = dedup_context.score_frame(config).sort_values("cell_id")
            all_frame = all_context.score_frame(config).sort_values("cell_id")
            if not dedup_frame["cell_id"].equals(all_frame["cell_id"]):
                raise AssertionError("Score frames use different cell orders.")

            ids = dedup_frame["cell_id"].to_numpy()
            dedup_scores = dedup_frame["score"].to_numpy(dtype=float)
            all_scores = all_frame["score"].to_numpy(dtype=float)
            eligible = dedup_frame["frequency"].to_numpy(dtype=float) > 0

            for universe, mask in (
                ("full", np.ones(len(ids), dtype=bool)),
                ("eligible", eligible),
            ):
                if not mask.any():
                    continue
                correlation = _spearman(dedup_scores[mask], all_scores[mask])
                dedup_order = lexical_order(dedup_scores[mask], ids[mask])
                all_order = lexical_order(all_scores[mask], ids[mask])
                if universe == "eligible":
                    specs = k_specs_eligible(int(mask.sum()))
                else:
                    specs = [KSpec(f"abs_{k}", k) for k in (20, 50, 100, 200)]
                for spec in specs:
                    kk = min(spec.k, int(mask.sum()))
                    left = set(ids[mask][dedup_order[:kk]])
                    right = set(ids[mask][all_order[:kk]])
                    agreement_rows.append(
                        {
                            "scope": dedup_context.window.split,
                            "origin_utc": dedup_context.window.origin.isoformat(),
                            "model_id": config.model_id,
                            "universe": universe,
                            "n_cells": int(mask.sum()),
                            "spearman": correlation,
                            "k_label": spec.label,
                            "k": int(spec.k),
                            "jaccard": _jaccard(left, right),
                        }
                    )

            # Top cell by deterministic lexical order over the full frame.
            order = lexical_order(dedup_scores, ids)
            top_index = order[0]
            dedup_rank = np.empty(len(ids), dtype=np.int64)
            all_rank = np.empty(len(ids), dtype=np.int64)
            dedup_rank[lexical_order(dedup_scores, ids)] = np.arange(1, len(ids) + 1)
            all_rank[lexical_order(all_scores, ids)] = np.arange(1, len(ids) + 1)
            top_cell_rows.append(
                {
                    "scope": dedup_context.window.split,
                    "origin_utc": dedup_context.window.origin.isoformat(),
                    "model_id": config.model_id,
                    "top_cell_id": str(ids[top_index]),
                    "score_dedup": float(dedup_scores[top_index]),
                    "score_all": float(all_scores[top_index]),
                    "score_change": float(
                        all_scores[top_index] - dedup_scores[top_index]
                    ),
                    "rank_dedup": int(dedup_rank[top_index]),
                    "rank_all": int(all_rank[top_index]),
                    "rank_change": int(dedup_rank[top_index] - all_rank[top_index]),
                }
            )
    return pd.DataFrame(agreement_rows), pd.DataFrame(top_cell_rows)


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
    configs = configs_for_test(selection)
    df, cells, tess = load_analysis_data()
    flags_before = df["is_burst_duplicate"].copy()
    windows = primary_windows()
    half_lives = sorted(
        {config.half_life_days for config in configs if np.isfinite(config.half_life_days)}
    )

    variants = {
        "flagged_excluded": variant_frame(df, "deduplicated"),
        "all_records": variant_frame(df, "all_records"),
    }
    contexts = {
        name: [
            build_context(data, window, cells, half_lives) for window in windows
        ]
        for name, data in variants.items()
    }

    frames: List[pd.DataFrame] = []
    for name, data_contexts in contexts.items():
        rows = evaluate_contexts(
            data_contexts, configs, n_permutations=n_permutations, seed=seed
        )
        rows["variant"] = name
        frames.append(rows)
    metrics = pd.concat(frames, ignore_index=True)
    metrics.to_csv(output_dir / "duplicate_variant_metrics.csv", index=False)

    # Paired deltas: all records minus flagged-excluded, same window/model/K.
    keys = ["origin_utc", "universe", "model_id", "k_label", "tie_mode", "metric"]
    left = metrics[metrics["variant"] == "all_records"][keys + ["value", "scope", "window_index", "k"]]
    right = metrics[metrics["variant"] == "flagged_excluded"][keys + ["value"]].rename(
        columns={"value": "reference_value"}
    )
    delta = left.merge(right, on=keys, how="inner", validate="many_to_one")
    delta["difference"] = delta["value"] - delta["reference_value"]
    delta.to_csv(output_dir / "duplicate_metric_deltas.csv", index=False)

    delta_summary = (
        delta.groupby(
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
        delta.assign(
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
    delta_summary = delta_summary.merge(
        counts,
        on=["scope", "universe", "model_id", "k_label", "k", "metric", "tie_mode"],
        how="left",
        validate="one_to_one",
    )
    delta_summary.to_csv(output_dir / "duplicate_metric_delta_summary.csv", index=False)

    agreement, top_cells = _agreement_tables(
        contexts["flagged_excluded"], contexts["all_records"], configs
    )
    agreement.to_csv(output_dir / "score_agreement.csv", index=False)
    top_cells.to_csv(output_dir / "top_cell_changes.csv", index=False)

    if not df["is_burst_duplicate"].equals(flags_before):
        raise AssertionError("Duplicate flags were mutated during Experiment 5.")

    aggregate = aggregate_metrics(metrics, extra_group_keys=("variant",))
    aggregate.to_csv(output_dir / "duplicate_variant_aggregate_metrics.csv", index=False)

    summary = {
        "experiment": "exp5_duplicate_sensitivity",
        "generated_at_utc": pd.Timestamp.now(tz="UTC").isoformat(),
        "seed": int(seed),
        "n_permutations": int(n_permutations),
        "frozen_selection_from_exp3": selection,
        "variants": {
            "primary": "flagged burst records excluded (9,768)",
            "sensitivity": "all records (10,000)",
        },
        "n_records_source": int(len(df)),
        "n_flagged_burst_records": int(df["is_burst_duplicate"].sum()),
        "n_records_flagged_excluded": int(len(variants["flagged_excluded"])),
        "windows": [window.as_record() for window in windows],
        "configs": [config.model_id for config in configs],
        "duplicate_flags_preserved": True,
        "note": (
            "Parameters were frozen from the deduplicated validation selection. "
            "The all-records test data were not used to reselect or tune anything."
        ),
    }
    write_json(output_dir / "exp5_summary.json", summary)

    print("Experiment 5 complete.")
    print(
        "  Variants: flagged_excluded="
        f"{len(variants['flagged_excluded']):,}, all_records={len(variants['all_records']):,}"
    )
    print(f"  Outputs: {output_dir}")
    return summary


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run Phase 3 Experiment 5.")
    parser.add_argument("--output-dir", default=str(DEFAULT_OUTPUT_DIR))
    parser.add_argument("--results-root", default=str(RESULTS_ROOT))
    parser.add_argument("--permutations", type=int, default=N_PERMUTATIONS)
    parser.add_argument("--seed", type=int, default=SEED)
    args = parser.parse_args(argv)
    run(args.output_dir, args.results_root, args.permutations, args.seed)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
