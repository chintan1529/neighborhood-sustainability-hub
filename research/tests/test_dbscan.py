"""
Unit Tests for DBSCAN Density-Based Clusterer
=============================================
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
from research.spatial.dbscan_clusterer import (
    DBSCANClusterer,
    run_dbscan_parameter_sweep,
)


@pytest.fixture
def synthetic_clustering_df():
    """
    Construct synthetic points in UTM coordinates:
      - Cluster 0: 10 points centered around (583960, 4507350) with std=15m
      - Cluster 1: 8 points centered around (586000, 4510000) with std=15m
      - Noise: 2 isolated points separated by > 2000m
    """
    np.random.seed(42)
    # Cluster 0
    c0_x = 583960.0 + np.random.normal(0, 15, 10)
    c0_y = 4507350.0 + np.random.normal(0, 15, 10)

    # Cluster 1
    c1_x = 586000.0 + np.random.normal(0, 15, 8)
    c1_y = 4510000.0 + np.random.normal(0, 15, 8)

    # Noise points
    n_x = [580000.0, 595000.0]
    n_y = [4500000.0, 4525000.0]

    all_x = np.concatenate([c0_x, c1_x, n_x])
    all_y = np.concatenate([c0_y, c1_y, n_y])

    lats, lons = to_latlon_wgs84(all_x, all_y)

    return pd.DataFrame({
        "latitude": lats,
        "longitude": lons,
        "utm_x": all_x,
        "utm_y": all_y,
    })


def test_dbscan_finds_exact_clusters_and_noise(synthetic_clustering_df):
    """Verify DBSCAN identifies 2 clusters and exactly 2 noise points."""
    clusterer = DBSCANClusterer(eps_m=100.0, min_samples=5)
    summary_df, labels, meta = clusterer.fit_predict(synthetic_clustering_df)

    assert meta["n_clusters"] == 2
    assert meta["n_noise_points"] == 2
    assert meta["n_clustered_points"] == 18
    assert len(summary_df) == 2

    # Check cluster sizes: 10 and 8
    sizes = sorted(summary_df["size"].tolist(), reverse=True)
    assert sizes == [10, 8]

    # Verify centroids match expectations
    c0 = summary_df.iloc[0]
    assert abs(c0["centroid_utm_x"] - 583960.0) < 50.0
    assert abs(c0["centroid_utm_y"] - 4507350.0) < 50.0

    # Verify noise points are labeled -1
    assert labels.iloc[-1] == -1
    assert labels.iloc[-2] == -1


def test_dbscan_sensitivity_sweep(synthetic_clustering_df):
    """Verify parameter sensitivity sweep runs and returns expected grid results."""
    results = run_dbscan_parameter_sweep(
        synthetic_clustering_df,
        eps_values=[50.0, 100.0],
        min_samples_values=[5, 12],
    )

    assert len(results) == 4  # 2 x 2 parameter combinations
    assert "eps_m" in results.columns
    assert "min_samples" in results.columns
    assert "n_clusters" in results.columns
    assert "noise_ratio" in results.columns


def test_dbscan_empty_and_single_point():
    """Verify graceful handling of empty DataFrame and single point."""
    empty_df = pd.DataFrame(columns=["latitude", "longitude", "utm_x", "utm_y"])
    clusterer = DBSCANClusterer(eps_m=200.0, min_samples=5)
    summary, labels, meta = clusterer.fit_predict(empty_df)
    assert len(summary) == 0
    assert meta["n_clusters"] == 0

    single_df = pd.DataFrame({
        "latitude": [40.7128],
        "longitude": [-74.0060],
        "utm_x": [583961.6],
        "utm_y": [4507348.4],
    })
    s_summary, s_labels, s_meta = clusterer.fit_predict(single_df)
    assert len(s_summary) == 0
    assert s_meta["n_noise_points"] == 1
    assert s_labels.iloc[0] == -1

