"""
Experiment 3 — Frequency vs recency vs combined
===============================================

Runs the approved primary design:

- 14-day observation, 2-day horizon, eight non-overlapping label blocks;
- four validation windows (2026-04-04/06/08/10) and four held-out test
  windows (2026-04-12/14/16/18);
- flagged burst records excluded in the primary variant;
- eligible-cell universe primary, full 9,024-cell tessellation secondary;
- validation-only selection by mean NDCG@100;
- 100 seeded tie permutations (seed 42), lexical sensitivity.

Usage
-----
    python -m research.experiments.exp3_frequency_vs_recency
"""
from __future__ import annotations

import argparse
from pathlib import Path
from typing import List, Sequence

import numpy as np
import pandas as pd

from research.temporal.experiment_core import (
    HALF_LIVES,
    INTERIOR_ALPHAS,
    N_PERMUTATIONS,
    RESULTS_ROOT,
    SEED,
    ModelConfig,
    build_context,
    combined_config,
    configs_for_test,
    evaluate_contexts,
    frequency_config,
    load_analysis_data,
    ndcg_gain_sensitivity,
    recency_config,
    select_parameters,
    tie_diagnostics,
    validation_selection_table,
    variant_frame,
    write_json,
)
from research.temporal.ranking_evaluator import (
    aggregate_metrics,
    paired_differences,
    paired_summary,
)
from research.temporal.temporal_metrics import lexical_order
from research.temporal.temporal_splitter import primary_windows

DEFAULT_OUTPUT_DIR = RESULTS_ROOT / "exp3"


def _score_vector(context, config: ModelConfig) -> pd.DataFrame:
    frame = context.score_frame(config).sort_values("cell_id").reset_index(drop=True)
    labels = context.labels.set_index("cell_id")
    frame["future_count"] = (
        labels["future_count"].reindex(frame["cell_id"]).to_numpy(dtype=np.int64)
    )
    frame["future_positive"] = frame["future_count"] > 0
    frame["eligible"] = frame["frequency"] > 0
    order = lexical_order(
        frame["score"].to_numpy(dtype=float), frame["cell_id"].to_numpy()
    )
    rank = np.empty(len(frame), dtype=np.int64)
    rank[order] = np.arange(1, len(frame) + 1)
    frame["rank_lexical_full"] = rank
    return frame[
        [
            "cell_id",
            "frequency",
            "recency",
            "frequency_norm",
            "recency_norm",
            "score",
            "future_count",
            "future_positive",
            "eligible",
            "rank_lexical_full",
        ]
    ]


def save_score_vectors(
    contexts: Sequence,
    configs: Sequence[ModelConfig],
    output_dir: Path,
    split: str,
) -> List[str]:
    directory = output_dir / "scores" / split
    directory.mkdir(parents=True, exist_ok=True)
    written: List[str] = []
    for context in contexts:
        origin_tag = context.window.origin.strftime("%Y-%m-%dT%H%M%SZ")
        for config in configs:
            frame = _score_vector(context, config)
            path = directory / f"{origin_tag}_{config.model_id}.csv"
            frame.to_csv(path, index=False, float_format="%.8f")
            written.append(str(path.relative_to(output_dir.parent.parent)))
    return written


def run(
    output_dir: Path | str = DEFAULT_OUTPUT_DIR,
    n_permutations: int = N_PERMUTATIONS,
    seed: int = SEED,
) -> dict:
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    df, cells, tess = load_analysis_data()
    flags_before = df["is_burst_duplicate"].copy()
    data = variant_frame(df, "deduplicated")
    windows = primary_windows()
    validation_windows = [w for w in windows if w.split == "validation"]
    test_windows = [w for w in windows if w.split == "test"]

    validation_contexts = [
        build_context(data, window, cells, half_lives=HALF_LIVES)
        for window in validation_windows
    ]
    test_contexts = [
        build_context(data, window, cells, half_lives=HALF_LIVES)
        for window in test_windows
    ]

    validation_configs: List[ModelConfig] = [frequency_config()]
    validation_configs.extend(recency_config(h) for h in HALF_LIVES)
    validation_configs.extend(
        combined_config(alpha, half_life)
        for alpha in INTERIOR_ALPHAS
        for half_life in HALF_LIVES
    )

    validation_rows = evaluate_contexts(
        validation_contexts,
        validation_configs,
        n_permutations=n_permutations,
        seed=seed,
    )
    validation_table = validation_selection_table(validation_rows)
    selection = select_parameters(validation_table)

    validation_table = validation_table.sort_values(
        ["family", "alpha", "half_life_days", "model_id"], kind="mergesort"
    ).reset_index(drop=True)
    validation_table["selected"] = (
        validation_table["model_id"] == selection["selected_recency_model_id"]
    ) | (
        validation_table["model_id"] == selection["selected_combined_model_id"]
    )

    test_configs = configs_for_test(selection)
    test_rows = evaluate_contexts(
        test_contexts,
        test_configs,
        n_permutations=n_permutations,
        seed=seed,
    )
    gain_rows = ndcg_gain_sensitivity(
        test_contexts,
        test_configs,
        gains=("log2", "pow2", "binary"),
        n_permutations=n_permutations,
        seed=seed,
    )

    validation_aggregate = aggregate_metrics(validation_rows)
    test_aggregate = aggregate_metrics(test_rows)
    test_paired = paired_differences(test_rows)
    test_paired_summary = paired_summary(test_paired)
    validation_paired = paired_differences(validation_rows)
    validation_paired_summary = paired_summary(validation_paired)

    diagnostics = pd.concat(
        [
            tie_diagnostics(
                validation_contexts, validation_configs, n_permutations, seed
            ),
            tie_diagnostics(test_contexts, test_configs, n_permutations, seed),
        ],
        ignore_index=True,
    )

    # Persist analytical tables.
    validation_table.to_csv(output_dir / "validation_parameter_selection.csv", index=False)
    validation_rows.to_csv(output_dir / "validation_per_window_metrics.csv", index=False)
    validation_aggregate.to_csv(output_dir / "validation_aggregate_metrics.csv", index=False)
    validation_paired.to_csv(output_dir / "validation_paired_differences.csv", index=False)
    validation_paired_summary.to_csv(
        output_dir / "validation_paired_summary.csv", index=False
    )
    test_rows.to_csv(output_dir / "test_per_window_metrics.csv", index=False)
    test_aggregate.to_csv(output_dir / "test_aggregate_metrics.csv", index=False)
    test_paired.to_csv(output_dir / "test_paired_differences.csv", index=False)
    test_paired_summary.to_csv(output_dir / "test_paired_summary.csv", index=False)
    diagnostics.to_csv(output_dir / "tie_diagnostics.csv", index=False)
    gain_rows.to_csv(output_dir / "ndcg_gain_sensitivity.csv", index=False)

    score_files = save_score_vectors(
        validation_contexts, validation_configs, output_dir, "validation"
    )
    score_files += save_score_vectors(test_contexts, test_configs, output_dir, "test")

    if not df["is_burst_duplicate"].equals(flags_before):
        raise AssertionError("Duplicate flags were mutated during Experiment 3.")

    summary = {
        "experiment": "exp3_frequency_vs_recency",
        "generated_at_utc": pd.Timestamp.now(tz="UTC").isoformat(),
        "seed": int(seed),
        "n_permutations": int(n_permutations),
        "tie_handling": (
            "expected metrics over random permutations within tied score groups; "
            "deterministic lexical result stored as sensitivity"
        ),
        "data_variant": "flagged burst records excluded",
        "variant_rule": "is_burst_duplicate == False (flags preserved in source)",
        "n_records_source": int(len(df)),
        "n_records_analysis": int(len(data)),
        "n_flagged_burst_records_excluded": int(df["is_burst_duplicate"].sum()),
        "n_cells": int(len(cells)),
        "windows": [w.as_record() for w in windows],
        "k_definitions": {
            "eligible_universe": "absolute 20/50/100/200 plus 2.5%/5%/10% rounded up per window",
            "full_universe": "absolute 20/50/100/200 plus fixed 451 (5%) and 902 (10%) cells",
        },
        "selection": selection,
        "validation_configuration_count": int(len(validation_table)),
        "distinct_validation_configurations_evaluated": int(
            len(validation_configs)
        ),
        "selection_table": validation_table.to_dict(orient="records"),
        "test_models": [
            {
                "model_id": config.model_id,
                "family": config.family,
                "alpha": config.alpha,
                "half_life_days": config.half_life_days,
                "role": config.role,
            }
            for config in test_configs
        ],
        "score_files_written": len(score_files),
        "ndcg_gain_sensitivity_rows": int(len(gain_rows)),
        "duplicate_flags_preserved": True,
    }
    write_json(output_dir / "exp3_summary.json", summary)

    print("Experiment 3 complete.")
    print(
        "  Selected recency half-life: "
        f"{selection['selected_recency_half_life_days']:g} d "
        f"(validation NDCG@100={selection['selected_recency_ndcg_at_100']:.4f})"
    )
    print(
        "  Selected combined model: "
        f"alpha={selection['selected_combined_alpha']:g}, "
        f"H={selection['selected_combined_half_life_days']:g} d "
        f"(validation NDCG@100={selection['selected_combined_ndcg_at_100']:.4f})"
    )
    print(f"  Outputs: {output_dir}")
    return summary


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Run Phase 3 Experiment 3.")
    parser.add_argument("--output-dir", default=str(DEFAULT_OUTPUT_DIR))
    parser.add_argument("--permutations", type=int, default=N_PERMUTATIONS)
    parser.add_argument("--seed", type=int, default=SEED)
    args = parser.parse_args(argv)
    run(args.output_dir, n_permutations=args.permutations, seed=args.seed)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
