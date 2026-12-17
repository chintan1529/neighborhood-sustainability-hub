"""
Unit Tests for Spatial Evaluation Adapter
=========================================
"""
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import numpy as np
import pandas as pd
import pytest

from research.spatial.coordinate_transform import to_latlon_wgs84
from research.spatial.spatial_adapter import (
    compute_gini_coefficient,
    compute_jaccard_top_k,
    SpatialEvaluationAdapter,
)


@pytest.fixture
def synthetic_adapter_df():
    """Create a synthetic dataset with two clusters and background noise."""
    np.random.seed(99)
    # Cluster 1: 30 points
    c1_x = np.random.normal(583960.0, 50.0, 30)
    c1_y = np.random.normal(4507350.0, 50.0, 30)

    # Cluster 2: 20 points
    c2_x = np.random.normal(585500.0, 50.0, 20)
    c2_y = np.random.normal(4509000.0, 50.0, 20)

    # Noise: 5 points scattered
    n_x = np.array([581000.0, 582000.0, 587000.0, 588000.0, 589000.0])
    n_y = np.array([4504000.0, 4505000.0, 4511000.0, 4512000.0, 4513000.0])

    all_x = np.concatenate([c1_x, c2_x, n_x])
    all_y = np.concatenate([c1_y, c2_y, n_y])

    lats, lons = to_latlon_wgs84(all_x, all_y)

    return pd.DataFrame({
        "latitude": lats,
        "longitude": lons,
        "utm_x": all_x,
        "utm_y": all_y,
    })


def test_gini_and_jaccard_metrics():
    """Verify Gini coefficient and Jaccard similarity utility functions."""
    # Uniform array -> Gini near 0
    uniform_arr = np.ones(100)
    assert abs(compute_gini_coefficient(uniform_arr)) < 0.05

    # Concentrated array -> Gini near 1
    concentrated_arr = np.zeros(100)
    concentrated_arr[-1] = 100.0
    assert compute_gini_coefficient(concentrated_arr) > 0.90

    # Jaccard index
    v1 = np.arange(10)
    v2 = np.arange(10)
    assert compute_jaccard_top_k(v1, v2, 5) == 1.0


def test_spatial_adapter_unification(synthetic_adapter_df):
    """Verify that Grid, DBSCAN, and KDE map onto the exact same evaluation cells."""
    adapter = SpatialEvaluationAdapter(resolution_m=500.0)
    unified_df, metrics = adapter.evaluate_all(
        synthetic_adapter_df,
        dbscan_eps_m=150.0,
        dbscan_min_samples=5,
        kde_bandwidth_m=300.0,
    )

    # Verify identical cell count
    assert len(unified_df) == metrics["total_evaluation_cells"]

    # Verify standardized score bounds [0.0, 1.0]
    for col in ["grid_score", "kde_score", "dbscan_score", "dbscan_weighted_score"]:
        assert (unified_df[col] >= 0.0).all()
        assert (unified_df[col] <= 1.0).all()
        assert np.isclose(unified_df[col].max(), 1.0)

    # Verify presence of comparative correlation metrics
    assert "spearman_rank_correlation" in metrics
    assert "pearson_correlation" in metrics
    assert "jaccard_similarity_top20" in metrics
    assert "gini_coefficient" in metrics

    # Correlation between Grid, KDE, and DBSCAN should be strongly positive
    assert metrics["pearson_correlation"]["grid_vs_kde"] > 0.7
    assert metrics["pearson_correlation"]["grid_vs_dbscan"] > 0.8
    assert metrics["spearman_rank_correlation"]["grid_vs_kde"] > 0.2
    assert metrics["spearman_rank_correlation"]["grid_vs_dbscan"] > 0.5
