"""
Spatial Evaluation Adapter & Unified Tessellation Framework
===========================================================
Defines the common spatial evaluation framework that maps Grid, DBSCAN, and KDE
onto an identical, immutable spatial tessellation for rigorous scientific comparison.

Methodological Translation of DBSCAN to Common Units:
----------------------------------------------------
DBSCAN produces discrete point labels (-1 for noise, >= 0 for clusters).
Translating these point-level cluster assignments to cell-based evaluation units
without introducing arbitrary spatial distortion requires explicit justification:

1. Rejection of Bounding Boxes:
   Drawing bounding boxes around DBSCAN clusters is methodologically invalid because:
   - Clusters are non-convex and follow street networks and topography.
   - Bounding boxes include large swaths of unpopulated or non-hotspot terrain,
     falsely elevating scores of unrelated cells (the "over-generalization fallacy").

2. Point-in-Cell Clustered Accumulation:
   Each cell c_i in the evaluation tessellation aggregates only the verified cluster
   member points falling within its exact metric bounds:
       s_dbscan_count(c_i) = sum_{p_k in c_i} 1{cluster(p_k) >= 0}
   Noise points contribute 0. A cell with only noise points receives a score of 0.

3. Cluster-Weighted Intensity:
   Points belonging to large, systemic dumping clusters carry higher civic significance
   than marginal clusters. The cluster-weighted score scales each point by the log-size
   of its parent cluster:
       s_dbscan_weighted(c_i) = sum_{p_k in c_i, cluster(p_k) >= 0} ln(1 + |Cluster(p_k)|)

4. Standardization:
   All three algorithm representations (Grid count, KDE density, DBSCAN cluster intensity)
   are min-max normalized onto [0.0, 1.0] across the identical set of M evaluation cells.
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple, Union
import numpy as np
import pandas as pd
from scipy.stats import pearsonr, spearmanr

from .coordinate_transform import (
    to_latlon_wgs84,
    to_utm_zone_18n,
)
from .dbscan_clusterer import DBSCANClusterer
from .grid_aggregator import MetricGridAggregator, MetricGridSpec
from .kde_estimator import KDEEstimator


def compute_gini_coefficient(values: np.ndarray) -> float:
    """
    Compute Gini coefficient of spatial concentration for an array of values.
    Returns value in [0, 1], where 0 = perfectly uniform, 1 = maximum concentration.
    """
    arr = np.asarray(values, dtype=float).flatten()
    arr = arr[arr >= 0]
    if len(arr) == 0 or np.sum(arr) == 0:
        return 0.0

    sorted_arr = np.sort(arr)
    n = len(sorted_arr)
    index = np.arange(1, n + 1)
    return float((2.0 * np.sum(index * sorted_arr)) / (n * np.sum(sorted_arr)) - (n + 1.0) / n)


def compute_jaccard_top_k(scores_a: np.ndarray, scores_b: np.ndarray, k: int) -> float:
    """Compute Jaccard similarity index of top-K ranked cells between two score vectors."""
    k = min(k, len(scores_a))
    top_a = set(np.argsort(scores_a)[-k:])
    top_b = set(np.argsort(scores_b)[-k:])
    intersection = len(top_a.intersection(top_b))
    union = len(top_a.union(top_b))
    return float(intersection / union) if union > 0 else 0.0


class SpatialEvaluationAdapter:
    """
    Unifies Grid, DBSCAN, and KDE onto a common evaluation tessellation.
    """

    def __init__(
        self,
        resolution_m: float = 500.0,
        bounds_utm: Optional[Tuple[float, float, float, float]] = None,
        padding_m: float = 500.0,
    ):
        """
        Parameters
        ----------
        resolution_m : float
            Resolution of the common evaluation cells in metres.
        bounds_utm : tuple of float, optional
            Fixed bounds (min_x, min_y, max_x, max_y) in UTM metres.
        padding_m : float
            Padding added to bounding box.
        """
        self.resolution_m = float(resolution_m)
        self.bounds_utm = bounds_utm
        self.padding_m = float(padding_m)
        self.grid_aggregator = MetricGridAggregator(
            resolution_m=self.resolution_m,
            bounds_utm=self.bounds_utm,
            padding_m=self.padding_m,
        )
        self.grid_spec_: Optional[MetricGridSpec] = None

    def fit_tessellation(self, df: pd.DataFrame) -> MetricGridSpec:
        """Establish the fixed spatial evaluation tessellation from input data."""
        if "utm_x" in df.columns and "utm_y" in df.columns:
            ux = df["utm_x"].values.astype(float)
            uy = df["utm_y"].values.astype(float)
        else:
            ux, uy = to_utm_zone_18n(df["latitude"].values, df["longitude"].values)

        self.grid_spec_ = self.grid_aggregator.fit_spec(ux, uy)
        return self.grid_spec_

    def evaluate_all(
        self,
        df: pd.DataFrame,
        dbscan_eps_m: float = 300.0,
        dbscan_min_samples: int = 10,
        kde_bandwidth_m: float = 500.0,
    ) -> Tuple[pd.DataFrame, Dict[str, Any]]:
        """
        Run Grid, DBSCAN, and KDE on the dataset and map all outputs to the common tessellation.

        Returns
        -------
        unified_df : pd.DataFrame
            DataFrame where every row is an identical evaluation cell containing
            standardized scores for all three algorithms.
        comparison_metrics : dict
            Spatial correlations, Jaccard overlaps, and concentration metrics.
        """
        if self.grid_spec_ is None:
            self.fit_tessellation(df)

        spec = self.grid_spec_

        # 1. Full baseline Grid aggregation on common tessellation
        grid_summary, grid_assignments = self.grid_aggregator.aggregate(
            df, include_empty_cells=True
        )

        # 2. DBSCAN Clustering
        dbscan = DBSCANClusterer(eps_m=dbscan_eps_m, min_samples=dbscan_min_samples)
        c_summary, dbscan_labels, dbscan_meta = dbscan.fit_predict(df)

        # Attach cluster info to points
        cluster_size_map = {}
        if len(c_summary) > 0:
            cluster_size_map = dict(zip(c_summary["cluster_id"], c_summary["size"]))

        point_df = pd.DataFrame({
            "cell_id": grid_assignments.values,
            "dbscan_label": dbscan_labels.values,
        })
        point_df["is_clustered"] = point_df["dbscan_label"] >= 0
        point_df["cluster_size"] = point_df["dbscan_label"].map(
            lambda cid: cluster_size_map.get(cid, 0)
        )
        point_df["cluster_weight"] = np.where(
            point_df["is_clustered"],
            np.log1p(point_df["cluster_size"].astype(float)),
            0.0,
        )

        # Aggregate DBSCAN metrics per cell
        dbscan_cell_counts = point_df.groupby("cell_id")["is_clustered"].sum()
        dbscan_cell_weights = point_df.groupby("cell_id")["cluster_weight"].sum()

        # 3. Gaussian KDE Evaluation
        kde = KDEEstimator(bandwidth_m=kde_bandwidth_m)
        kde.fit(df)
        kde_grid_df = kde.evaluate_on_grid(spec)

        # Merge all three on cell_id
        unified = grid_summary.copy()
        unified = unified.merge(
            kde_grid_df[["cell_id", "kde_density_m2", "kde_expected_count", "kde_density_per_km2", "kde_normalized_score"]],
            on="cell_id",
            how="left",
        )

        unified["dbscan_clustered_count"] = unified["cell_id"].map(dbscan_cell_counts).fillna(0).astype(int)
        unified["dbscan_weighted_intensity"] = unified["cell_id"].map(dbscan_cell_weights).fillna(0.0).astype(float)

        # Standardize scores to [0, 1]
        # Grid score
        g_max = unified["count"].max()
        unified["grid_score"] = unified["count"] / g_max if g_max > 0 else 0.0

        # KDE score (already normalized to [0, 1])
        unified["kde_score"] = unified["kde_normalized_score"]

        # DBSCAN scores
        d_cnt_max = unified["dbscan_clustered_count"].max()
        unified["dbscan_score"] = (
            unified["dbscan_clustered_count"] / d_cnt_max if d_cnt_max > 0 else 0.0
        )

        d_wt_max = unified["dbscan_weighted_intensity"].max()
        unified["dbscan_weighted_score"] = (
            unified["dbscan_weighted_intensity"] / d_wt_max if d_wt_max > 0 else 0.0
        )

        # Compute Comparative Metrics
        grid_scores = unified["grid_score"].values
        kde_scores = unified["kde_score"].values
        dbscan_scores = unified["dbscan_score"].values
        dbscan_weighted_scores = unified["dbscan_weighted_score"].values

        spearman_grid_kde, _ = spearmanr(grid_scores, kde_scores)
        spearman_grid_dbscan, _ = spearmanr(grid_scores, dbscan_scores)
        spearman_kde_dbscan, _ = spearmanr(kde_scores, dbscan_scores)

        pearson_grid_kde, _ = pearsonr(grid_scores, kde_scores)
        pearson_grid_dbscan, _ = pearsonr(grid_scores, dbscan_scores)
        pearson_kde_dbscan, _ = pearsonr(kde_scores, dbscan_scores)

        comparison_metrics = {
            "total_evaluation_cells": len(unified),
            "cell_resolution_m": self.resolution_m,
            "spearman_rank_correlation": {
                "grid_vs_kde": float(spearman_grid_kde),
                "grid_vs_dbscan": float(spearman_grid_dbscan),
                "kde_vs_dbscan": float(spearman_kde_dbscan),
            },
            "pearson_correlation": {
                "grid_vs_kde": float(pearson_grid_kde),
                "grid_vs_dbscan": float(pearson_grid_dbscan),
                "kde_vs_dbscan": float(pearson_kde_dbscan),
            },
            "jaccard_similarity_top20": {
                "grid_vs_kde": compute_jaccard_top_k(grid_scores, kde_scores, 20),
                "grid_vs_dbscan": compute_jaccard_top_k(grid_scores, dbscan_scores, 20),
                "kde_vs_dbscan": compute_jaccard_top_k(kde_scores, dbscan_scores, 20),
            },
            "jaccard_similarity_top50": {
                "grid_vs_kde": compute_jaccard_top_k(grid_scores, kde_scores, 50),
                "grid_vs_dbscan": compute_jaccard_top_k(grid_scores, dbscan_scores, 50),
                "kde_vs_dbscan": compute_jaccard_top_k(kde_scores, dbscan_scores, 50),
            },
            "gini_coefficient": {
                "grid": compute_gini_coefficient(grid_scores),
                "kde": compute_gini_coefficient(kde_scores),
                "dbscan": compute_gini_coefficient(dbscan_scores),
            },
            "dbscan_audit": dbscan_meta,
        }

        return unified, comparison_metrics

