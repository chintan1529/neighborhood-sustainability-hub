"""
NHS ML Research — Experiment 1: Spatial Method Comparison
==========================================================
Conducts comparative empirical evaluation of Grid, DBSCAN, and Gaussian KDE
hotspot identification algorithms on the cleaned NYC 311 waste dataset (10,000 records).

Outputs:
  - Unified evaluation tessellation CSV (500m cells)
  - Comparative metrics summary (runtime, rank correlations, Jaccard overlaps, Gini)
  - RFC 7946 compliant GeoJSON layers
  - Publication-quality multi-panel visualization figures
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
from research.spatial.dbscan_clusterer import DBSCANClusterer
from research.spatial.geojson_exporter import (
    dbscan_clusters_to_geojson,
    grid_cells_to_geojson,
    save_geojson,
)
from research.spatial.grid_aggregator import MetricGridAggregator
from research.spatial.kde_estimator import KDEEstimator
from research.spatial.spatial_adapter import SpatialEvaluationAdapter


def run_spatial_comparison_experiment(
    config_path: Path | str | None = None,
) -> Dict[str, Any]:
    """Execute Experiment 1 and generate all research outputs."""
    if config_path is None:
        config_path = PROJECT_ROOT / "research" / "configs" / "spatial_config.yaml"

    with open(config_path, "r", encoding="utf-8") as f:
        cfg = yaml.safe_load(f)

    data_path = PROJECT_ROOT / cfg["dataset"]["input_cleaned_csv"]
    results_dir = PROJECT_ROOT / cfg["outputs"]["results_dir"]
    geojson_dir = PROJECT_ROOT / cfg["outputs"]["geojson_dir"]
    figures_dir = PROJECT_ROOT / cfg["outputs"]["figures_dir"]

    results_dir.mkdir(parents=True, exist_ok=True)
    geojson_dir.mkdir(parents=True, exist_ok=True)
    figures_dir.mkdir(parents=True, exist_ok=True)

    print("=" * 80)
    print("   NHS ML RESEARCH — EXP 1: GEOSPATIAL HOTSPOT METHOD COMPARISON       ")
    print("=" * 80)
    print(f"Loading cleaned dataset from: {data_path}")

    df_raw = pd.read_csv(data_path)
    print(f"Loaded {len(df_raw):,} records.")

    # 1. Coordinate projection to EPSG:32618 (UTM Zone 18N)
    print("\n[1/5] Projecting coordinates to EPSG:32618 (UTM Zone 18N)...")
    t0 = time.perf_counter()
    df = add_utm_coordinates(df_raw, lat_col="latitude", lon_col="longitude")
    proj_time = time.perf_counter() - t0
    print(f"Projected {len(df):,} points in {proj_time:.4f}s.")

    # 2. Benchmark Individual Algorithm Runtimes & Outputs
    eval_res_m = float(cfg["grid_aggregation"]["evaluation_resolution_m"])
    dbscan_eps = float(cfg["dbscan_clustering"]["default_eps_m"])
    dbscan_min_pts = int(cfg["dbscan_clustering"]["default_min_samples"])
    kde_bw = float(cfg["kde_estimation"]["default_bandwidth_m"])

    print("\n[2/5] Benchmarking Algorithm A (Metric Grid Aggregation)...")
    t_start = time.perf_counter()
    grid_agg = MetricGridAggregator(resolution_m=eval_res_m)
    grid_summary, grid_assignments = grid_agg.aggregate(df, include_empty_cells=False)
    runtime_grid = time.perf_counter() - t_start
    print(f"  - Grid (500m): {len(grid_summary):,} active cells, runtime: {runtime_grid:.4f}s")

    print("\n[3/5] Benchmarking Algorithm B (DBSCAN Clustering)...")
    t_start = time.perf_counter()
    dbscan = DBSCANClusterer(eps_m=dbscan_eps, min_samples=dbscan_min_pts)
    c_summary, dbscan_labels, dbscan_audit = dbscan.fit_predict(df)
    runtime_dbscan = time.perf_counter() - t_start
    print(f"  - DBSCAN (eps={dbscan_eps}m, min={dbscan_min_pts}): {dbscan_audit['n_clusters']} clusters, "
          f"{dbscan_audit['n_noise_points']:,} noise points ({dbscan_audit['noise_ratio']*100:.1f}%), "
          f"runtime: {runtime_dbscan:.4f}s")

    print("\n[4/5] Benchmarking Algorithm C (Gaussian Kernel Density Estimation)...")
    t_start = time.perf_counter()
    kde = KDEEstimator(bandwidth_m=kde_bw)
    kde.fit(df)
    runtime_kde_fit = time.perf_counter() - t_start
    print(f"  - KDE fit (h={kde_bw}m): runtime: {runtime_kde_fit:.4f}s")

    # 3. Unify on Common Spatial Evaluation Tessellation
    print("\n[5/5] Mapping all methods onto unified 500m evaluation tessellation...")
    adapter = SpatialEvaluationAdapter(resolution_m=eval_res_m)
    unified_df, comp_metrics = adapter.evaluate_all(
        df,
        dbscan_eps_m=dbscan_eps,
        dbscan_min_samples=dbscan_min_pts,
        kde_bandwidth_m=kde_bw,
    )

    runtimes = {
        "grid_runtime_seconds": float(runtime_grid),
        "dbscan_runtime_seconds": float(runtime_dbscan),
        "kde_fit_runtime_seconds": float(runtime_kde_fit),
        "total_records_processed": len(df),
    }
    comp_metrics["runtimes"] = runtimes

    # Print Comparative Findings
    print("\n" + "-" * 60)
    print("           SPATIAL COMPARISON METRICS SUMMARY                  ")
    print("-" * 60)
    print(f"Total Common Evaluation Cells: {comp_metrics['total_evaluation_cells']:,} (500m x 500m)")
    print(f"Spearman Rank Correlation (Grid vs KDE):    {comp_metrics['spearman_rank_correlation']['grid_vs_kde']:.4f}")
    print(f"Spearman Rank Correlation (Grid vs DBSCAN): {comp_metrics['spearman_rank_correlation']['grid_vs_dbscan']:.4f}")
    print(f"Spearman Rank Correlation (KDE vs DBSCAN):  {comp_metrics['spearman_rank_correlation']['kde_vs_dbscan']:.4f}")
    print(f"Pearson Correlation (Grid vs KDE):          {comp_metrics['pearson_correlation']['grid_vs_kde']:.4f}")
    print(f"Pearson Correlation (Grid vs DBSCAN):       {comp_metrics['pearson_correlation']['grid_vs_dbscan']:.4f}")
    print(f"Pearson Correlation (KDE vs DBSCAN):        {comp_metrics['pearson_correlation']['kde_vs_dbscan']:.4f}")
    print(f"Jaccard Overlap @ Top 20 Hotspots (Grid vs KDE):    {comp_metrics['jaccard_similarity_top20']['grid_vs_kde']:.4f}")
    print(f"Jaccard Overlap @ Top 20 Hotspots (Grid vs DBSCAN): {comp_metrics['jaccard_similarity_top20']['grid_vs_dbscan']:.4f}")
    print(f"Gini Spatial Concentration (Grid):   {comp_metrics['gini_coefficient']['grid']:.4f}")
    print(f"Gini Spatial Concentration (KDE):    {comp_metrics['gini_coefficient']['kde']:.4f}")
    print(f"Gini Spatial Concentration (DBSCAN): {comp_metrics['gini_coefficient']['dbscan']:.4f}")

    # 4. Export Artifacts
    # CSV Data
    unified_csv_path = results_dir / "unified_tessellation_scores.csv"
    unified_df.to_csv(unified_csv_path, index=False)
    print(f"\nSaved unified evaluation scores to: {unified_csv_path}")

    # JSON Metrics
    metrics_path = results_dir / "spatial_comparison_metrics.json"
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(comp_metrics, f, indent=2)
    print(f"Saved comparison metrics to: {metrics_path}")

    # GeoJSON Layers
    grid_geojson = grid_cells_to_geojson(grid_summary)
    save_geojson(grid_geojson, geojson_dir / "grid_500m_hotspots.geojson")

    dbscan_geojson = dbscan_clusters_to_geojson(c_summary)
    save_geojson(dbscan_geojson, geojson_dir / "dbscan_clusters.geojson")

    unified_active = unified_df[unified_df["count"] > 0]
    unified_geojson = grid_cells_to_geojson(unified_active)
    save_geojson(unified_geojson, geojson_dir / "unified_tessellation.geojson")
    print(f"Saved GeoJSON layers to: {geojson_dir}")

    # 5. Generate Publication-Quality Visualizations
    print("\nGenerating publication-quality comparison maps...")
    generate_comparison_figures(df, unified_df, c_summary, comp_metrics, figures_dir)
    print(f"Saved publication figures to: {figures_dir}")

    print("\n" + "=" * 80)
    print("EXPERIMENT 1 COMPLETE: All spatial outputs generated successfully.")
    print("=" * 80)
    return comp_metrics


def generate_comparison_figures(
    df: pd.DataFrame,
    unified_df: pd.DataFrame,
    c_summary: pd.DataFrame,
    comp_metrics: Dict[str, Any],
    figures_dir: Path,
) -> None:
    """Generate multi-panel publication figures comparing the 3 spatial representations."""
    sns.set_theme(style="white", palette="muted")
    plt.rcParams.update({"font.sans-serif": "DejaVu Sans", "font.size": 10})

    # Figure 1: Spatial Map Comparison (4-Panel)
    fig, axes = plt.subplots(1, 3, figsize=(18, 6), sharex=True, sharey=True)

    # Convert coordinates to km for cleaner axis labels
    ux_km = df["utm_x"] / 1000.0
    uy_km = df["utm_y"] / 1000.0

    # Panel 1: Metric Grid (500m) incident density
    ax1 = axes[0]
    active_cells = unified_df[unified_df["count"] > 0]
    sc1 = ax1.scatter(
        active_cells["utm_centroid_x"] / 1000.0,
        active_cells["utm_centroid_y"] / 1000.0,
        c=active_cells["grid_score"],
        cmap="YlOrRd",
        s=18,
        alpha=0.85,
        edgecolors="none",
    )
    ax1.set_title("Method A: Metric Grid (500m)\nIncident Count Density Score", fontweight="bold")
    ax1.set_xlabel("UTM Easting (km)")
    ax1.set_ylabel("UTM Northing (km)")
    plt.colorbar(sc1, ax=ax1, fraction=0.046, pad=0.04, label="Standardized Score [0, 1]")

    # Panel 2: DBSCAN Clusters
    ax2 = axes[1]
    # Plot noise in subtle gray
    noise_pts = df[df.index.isin(df.index)]  # All points
    ax2.scatter(ux_km, uy_km, c="#d0d0d0", s=3, alpha=0.3, label="Noise / Sparse")

    # Plot top clusters
    if len(c_summary) > 0:
        top_clusters = c_summary.head(15)
        sc2 = ax2.scatter(
            top_clusters["centroid_utm_x"] / 1000.0,
            top_clusters["centroid_utm_y"] / 1000.0,
            s=np.clip(top_clusters["size"] * 1.5, 30, 300),
            c=top_clusters["size"],
            cmap="viridis",
            alpha=0.9,
            edgecolors="black",
            linewidth=0.8,
            label="Cluster Centroid",
        )
        plt.colorbar(sc2, ax=ax2, fraction=0.046, pad=0.04, label="Cluster Size (Reports)")

    ax2.set_title(f"Method B: DBSCAN (eps=300m, min=10)\n{len(c_summary)} Core Clusters Discovered", fontweight="bold")
    ax2.set_xlabel("UTM Easting (km)")

    # Panel 3: Gaussian KDE
    ax3 = axes[2]
    sc3 = ax3.scatter(
        unified_df["utm_centroid_x"] / 1000.0,
        unified_df["utm_centroid_y"] / 1000.0,
        c=unified_df["kde_score"],
        cmap="magma",
        s=12,
        alpha=0.85,
        edgecolors="none",
    )
    ax3.set_title("Method C: Gaussian KDE (h=500m)\nContinuous Spatial Density Surface", fontweight="bold")
    ax3.set_xlabel("UTM Easting (km)")
    plt.colorbar(sc3, ax=ax3, fraction=0.046, pad=0.04, label="Standardized Density [0, 1]")

    plt.suptitle("NYC 311 Municipal Waste Hotspot Discovery: Method Comparison (EPSG:32618 UTM 18N)",
                 fontsize=14, fontweight="bold", y=1.02)
    plt.tight_layout()
    map_fig_path = figures_dir / "spatial_comparison_maps.png"
    plt.savefig(map_fig_path, dpi=300, bbox_inches="tight")
    plt.close()

    # Figure 2: Spatial Correlation Matrix Heatmap
    fig, ax = plt.subplots(figsize=(6, 5))
    corr_data = np.array([
        [1.0, comp_metrics["pearson_correlation"]["grid_vs_dbscan"], comp_metrics["pearson_correlation"]["grid_vs_kde"]],
        [comp_metrics["pearson_correlation"]["grid_vs_dbscan"], 1.0, comp_metrics["pearson_correlation"]["kde_vs_dbscan"]],
        [comp_metrics["pearson_correlation"]["grid_vs_kde"], comp_metrics["pearson_correlation"]["kde_vs_dbscan"], 1.0],
    ])
    labels = ["Grid (500m)", "DBSCAN", "KDE (500m)"]
    sns.heatmap(
        corr_data,
        annot=True,
        fmt=".3f",
        cmap="Blues",
        xticklabels=labels,
        yticklabels=labels,
        vmin=0.0,
        vmax=1.0,
        ax=ax,
        cbar_kws={"label": "Pearson Correlation (r)"},
    )
    ax.set_title("Cross-Method Spatial Correlation (Common 500m Tessellation)", fontweight="bold")
    plt.tight_layout()
    corr_fig_path = figures_dir / "spatial_correlation_matrix.png"
    plt.savefig(corr_fig_path, dpi=300, bbox_inches="tight")
    plt.close()


if __name__ == "__main__":
    run_spatial_comparison_experiment()
