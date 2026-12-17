"""
NHS ML Research — Experiment 2: Parameter Sensitivity Experiments
==================================================================
Empirical sensitivity analysis across:
  - Grid Resolutions (300m, 500m, 1000m)
  - DBSCAN Hyperparameters (eps: 100-500m, min_samples: 5-20)
  - Gaussian KDE Bandwidths (h: 100-1000m, with 5-fold cross-validation)

Outputs:
  - CSV sensitivity tables
  - Publication-quality diagnostic figures
"""
from __future__ import annotations

import json
from pathlib import Path
import sys
import time

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
import yaml

from research.spatial.coordinate_transform import add_utm_coordinates
from research.spatial.dbscan_clusterer import run_dbscan_parameter_sweep
from research.spatial.grid_aggregator import MetricGridAggregator
from research.spatial.kde_estimator import KDEEstimator


def run_parameter_sensitivity_experiment(
    config_path: Path | str | None = None,
) -> Dict[str, Any]:
    """Run Experiment 2 sensitivity suite and save all outputs."""
    if config_path is None:
        config_path = PROJECT_ROOT / "research" / "configs" / "spatial_config.yaml"

    with open(config_path, "r", encoding="utf-8") as f:
        cfg = yaml.safe_load(f)

    data_path = PROJECT_ROOT / cfg["dataset"]["input_cleaned_csv"]
    results_dir = PROJECT_ROOT / cfg["outputs"]["results_dir"]
    figures_dir = PROJECT_ROOT / cfg["outputs"]["figures_dir"]

    results_dir.mkdir(parents=True, exist_ok=True)
    figures_dir.mkdir(parents=True, exist_ok=True)

    print("=" * 80)
    print("   NHS ML RESEARCH — EXP 2: PARAMETER SENSITIVITY EXPERIMENTS           ")
    print("=" * 80)

    df_raw = pd.read_csv(data_path)
    df = add_utm_coordinates(df_raw)
    print(f"Loaded and projected {len(df):,} records.\n")

    # 1. Grid Resolution Sensitivity
    print("[1/3] Running Grid Resolution Sensitivity (300m, 500m, 1000m)...")
    res_candidates = cfg["grid_aggregation"]["investigation_resolutions_m"]
    grid_records = []
    for res in res_candidates:
        t0 = time.perf_counter()
        agg = MetricGridAggregator(resolution_m=res)
        summary, _ = agg.aggregate(df, include_empty_cells=False)
        full_summary, _ = agg.aggregate(df, include_empty_cells=True)
        elapsed = time.perf_counter() - t0

        grid_records.append({
            "resolution_m": float(res),
            "cell_area_km2": float((res**2) / 1e6),
            "active_cells": len(summary),
            "total_cells_in_tessellation": agg.grid_spec.total_cells,
            "max_incident_count": int(summary["count"].max()),
            "max_density_per_km2": float(summary["density_per_km2"].max()),
            "sparsity_pct": float((1.0 - len(summary) / agg.grid_spec.total_cells) * 100.0),
            "runtime_seconds": float(elapsed),
        })
        print(f"  - Resolution {int(res)}m: {len(summary):,} active cells, max density: {summary['density_per_km2'].max():.1f} / km² ({elapsed:.4f}s)")

    grid_df = pd.DataFrame(grid_records)
    grid_csv_path = results_dir / "grid_resolution_sensitivity.csv"
    grid_df.to_csv(grid_csv_path, index=False)
    print(f"Saved grid sensitivity to: {grid_csv_path}")

    # 2. DBSCAN Sensitivity Sweep
    print("\n[2/3] Running DBSCAN Hyperparameter Sweep (16 configurations)...")
    eps_vals = cfg["dbscan_clustering"]["parameter_sweep"]["eps_m_candidates"]
    min_pts_vals = cfg["dbscan_clustering"]["parameter_sweep"]["min_samples_candidates"]

    t0 = time.perf_counter()
    dbscan_df = run_dbscan_parameter_sweep(df, eps_values=eps_vals, min_samples_values=min_pts_vals)
    dbscan_total_time = time.perf_counter() - t0
    print(f"DBSCAN 16-run sweep completed in {dbscan_total_time:.2f}s.")

    dbscan_csv_path = results_dir / "dbscan_sensitivity_results.csv"
    dbscan_df.to_csv(dbscan_csv_path, index=False)
    print(f"Saved DBSCAN sensitivity to: {dbscan_csv_path}")

    # 3. Gaussian KDE Bandwidth Sensitivity & 5-Fold Cross-Validation
    print("\n[3/3] Running Gaussian KDE Bandwidth Sensitivity & 5-Fold Cross-Validation...")
    bw_vals = cfg["kde_estimation"]["parameter_sweep"]["bandwidth_m_candidates"]

    heuristics = KDEEstimator.compute_bandwidth_heuristics(df)
    print(f"  - Silverman's Rule of Thumb: {heuristics['silverman_m']:.2f} m")
    print(f"  - Scott's Factor:             {heuristics['scott_m']:.2f} m")

    t0 = time.perf_counter()
    kde_cv_df = KDEEstimator.cross_validate_bandwidth(
        df, bandwidth_candidates=bw_vals, n_splits=cfg["kde_estimation"]["cv_splits"]
    )
    kde_total_time = time.perf_counter() - t0
    print(f"KDE 5-fold CV sweep completed in {kde_total_time:.2f}s.")
    print("KDE Cross-Validation Results:")
    for _, r in kde_cv_df.iterrows():
        print(f"  - h = {int(r['bandwidth_m'])}m: Log-Likelihood = {r['mean_val_log_likelihood']:.4f} ± {r['std_val_log_likelihood']:.4f}")

    kde_csv_path = results_dir / "kde_bandwidth_sensitivity.csv"
    kde_cv_df.to_csv(kde_csv_path, index=False)
    print(f"Saved KDE sensitivity to: {kde_csv_path}")

    # 4. Generate Diagnostic Sensitivity Figures
    print("\nGenerating publication sensitivity figures...")
    generate_sensitivity_figures(grid_df, dbscan_df, kde_cv_df, heuristics, figures_dir)
    print(f"Saved sensitivity figures to: {figures_dir}")

    print("\n" + "=" * 80)
    print("EXPERIMENT 2 COMPLETE: Sensitivity suite completed successfully.")
    print("=" * 80)

    return {
        "grid_sensitivity": grid_records,
        "dbscan_best_config": dbscan_df.sort_values("n_clusters", ascending=False).iloc[0].to_dict(),
        "kde_heuristics": heuristics,
        "kde_best_cv_bandwidth_m": float(kde_cv_df.iloc[0]["bandwidth_m"]),
    }


def generate_sensitivity_figures(
    grid_df: pd.DataFrame,
    dbscan_df: pd.DataFrame,
    kde_cv_df: pd.DataFrame,
    heuristics: Dict[str, float],
    figures_dir: Path,
) -> None:
    """Generate publication diagnostic figures for parameter sensitivity."""
    sns.set_theme(style="whitegrid", palette="deep")
    plt.rcParams.update({"font.sans-serif": "DejaVu Sans", "font.size": 10})

    # Figure 1: Grid Resolution Sensitivity
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.5))
    x_pos = np.arange(len(grid_df))
    res_labels = [f"{int(r)}m" for r in grid_df["resolution_m"]]

    bars1 = ax1.bar(x_pos, grid_df["active_cells"], color="#2b5c8f", width=0.5, edgecolor="black")
    ax1.set_xticks(x_pos)
    ax1.set_xticklabels(res_labels)
    ax1.set_title("Active Hotspot Cell Count vs. Metric Resolution", fontweight="bold")
    ax1.set_xlabel("Metric Cell Side Length")
    ax1.set_ylabel("Number of Non-Empty Cells")
    for b in bars1:
        ax1.annotate(f"{int(b.get_height()):,}", xy=(b.get_x() + b.get_width() / 2, b.get_height()),
                     xytext=(0, 3), textcoords="offset points", ha="center", fontsize=9)

    bars2 = ax2.bar(x_pos, grid_df["max_density_per_km2"], color="#d95f02", width=0.5, edgecolor="black")
    ax2.set_xticks(x_pos)
    ax2.set_xticklabels(res_labels)
    ax2.set_title("Peak Incident Density vs. Metric Resolution", fontweight="bold")
    ax2.set_xlabel("Metric Cell Side Length")
    ax2.set_ylabel("Peak Density (Reports / km²)")
    for b in bars2:
        ax2.annotate(f"{b.get_height():.0f}", xy=(b.get_x() + b.get_width() / 2, b.get_height()),
                     xytext=(0, 3), textcoords="offset points", ha="center", fontsize=9)

    plt.tight_layout()
    plt.savefig(figures_dir / "grid_resolution_comparison.png", dpi=300, bbox_inches="tight")
    plt.close()

    # Figure 2: DBSCAN Hyperparameter Sensitivity Heatmaps
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13, 5))

    piv_clusters = dbscan_df.pivot(index="min_samples", columns="eps_m", values="n_clusters")
    sns.heatmap(piv_clusters, annot=True, fmt="d", cmap="YlGnBu", ax=ax1, cbar_kws={"label": "Cluster Count"})
    ax1.set_title("DBSCAN: Discovered Clusters Count", fontweight="bold")
    ax1.set_xlabel("Neighborhood Radius eps (metres)")
    ax1.set_ylabel("Core Points min_samples")

    piv_noise = dbscan_df.pivot(index="min_samples", columns="eps_m", values="noise_ratio") * 100.0
    sns.heatmap(piv_noise, annot=True, fmt=".1f", cmap="Reds", ax=ax2, cbar_kws={"label": "Noise Points (%)"})
    ax2.set_title("DBSCAN: Unclustered Noise Percentage (%)", fontweight="bold")
    ax2.set_xlabel("Neighborhood Radius eps (metres)")
    ax2.set_ylabel("Core Points min_samples")

    plt.suptitle("DBSCAN Parameter Sensitivity Surface (EPSG:32618 UTM 18N)", fontsize=13, fontweight="bold", y=1.02)
    plt.tight_layout()
    plt.savefig(figures_dir / "dbscan_parameter_sensitivity.png", dpi=300, bbox_inches="tight")
    plt.close()

    # Figure 3: KDE Bandwidth Cross-Validation Curve
    fig, ax = plt.subplots(figsize=(8, 4.5))
    kde_sorted = kde_cv_df.sort_values("bandwidth_m")
    bw_vals = kde_sorted["bandwidth_m"].values
    mean_ll = kde_sorted["mean_val_log_likelihood"].values
    std_ll = kde_sorted["std_val_log_likelihood"].values

    ax.plot(bw_vals, mean_ll, marker="o", color="#1b9e77", linewidth=2, label="5-Fold Cross-Validated Mean LL")
    ax.fill_between(bw_vals, mean_ll - std_ll, mean_ll + std_ll, alpha=0.2, color="#1b9e77", label="± 1 Std Dev")

    # Mark Silverman and Scott
    silv_val = heuristics["silverman_m"]
    ax.axvline(silv_val, color="#d95f02", linestyle="--", linewidth=1.5,
               label=f"Silverman's Rule ({silv_val:.0f}m)")

    ax.set_title("Gaussian KDE: 5-Fold Cross-Validation Log-Likelihood vs. Bandwidth", fontweight="bold")
    ax.set_xlabel("Kernel Bandwidth h (metres)")
    ax.set_ylabel("Mean Validation Log-Likelihood")
    ax.legend(loc="lower right")
    plt.tight_layout()
    plt.savefig(figures_dir / "kde_bandwidth_sensitivity.png", dpi=300, bbox_inches="tight")
    plt.close()


if __name__ == "__main__":
    run_parameter_sensitivity_experiment()

