"""
Unit Tests for Gaussian Kernel Density Estimator (KDE)
======================================================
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
from research.spatial.grid_aggregator import MetricGridSpec
from research.spatial.kde_estimator import KDEEstimator


@pytest.fixture
def synthetic_kde_df():
    """Create a concentrated point cluster with 50 points."""
    np.random.seed(123)
    ux = np.random.normal(583960.0, 100.0, 50)
    uy = np.random.normal(4507350.0, 100.0, 50)
    lats, lons = to_latlon_wgs84(ux, uy)
    return pd.DataFrame({
        "latitude": lats,
        "longitude": lons,
        "utm_x": ux,
        "utm_y": uy,
    })


def test_kde_fit_and_grid_evaluation(synthetic_kde_df):
    """Verify KDE fits and evaluates cleanly on a regular evaluation grid."""
    kde = KDEEstimator(bandwidth_m=300.0)
    kde.fit(synthetic_kde_df)

    grid_spec = MetricGridSpec(
        resolution_m=200.0,
        min_x=582000.0,
        max_x=586000.0,
        min_y=4505000.0,
        max_y=4509000.0,
    )

    grid_results = kde.evaluate_on_grid(grid_spec)
    assert len(grid_results) == grid_spec.total_cells
    assert "kde_density_m2" in grid_results.columns
    assert "kde_normalized_score" in grid_results.columns
    assert "is_hotspot_top10" in grid_results.columns

    # Peak density should be near the synthetic cluster center (583960, 4507350)
    peak_cell = grid_results.iloc[0]
    assert abs(peak_cell["utm_centroid_x"] - 583960.0) < 500.0
    assert abs(peak_cell["utm_centroid_y"] - 4507350.0) < 500.0

    # Normalized score at peak should be 1.0
    assert np.isclose(peak_cell["kde_normalized_score"], 1.0)


def test_bandwidth_heuristics(synthetic_kde_df):
    """Verify rule-of-thumb bandwidth calculation."""
    heuristics = KDEEstimator.compute_bandwidth_heuristics(synthetic_kde_df)
    assert "silverman_m" in heuristics
    assert "scott_m" in heuristics
    assert heuristics["silverman_m"] > 0
    assert heuristics["sigma_x_m"] > 0


def test_cross_validation_bandwidth(synthetic_kde_df):
    """Verify K-fold cross-validation runs and produces ranked candidates."""
    cv_df = KDEEstimator.cross_validate_bandwidth(
        synthetic_kde_df,
        bandwidth_candidates=[100.0, 200.0, 400.0],
        n_splits=3,
    )
    assert len(cv_df) == 3
    assert "mean_val_log_likelihood" in cv_df.columns
    # Check that candidates are sorted in descending order of likelihood
    assert cv_df.iloc[0]["mean_val_log_likelihood"] >= cv_df.iloc[-1]["mean_val_log_likelihood"]


def test_empty_dataset_raises_error():
    """Verify empty DataFrame raises ValueError upon fit."""
    empty_df = pd.DataFrame(columns=["latitude", "longitude", "utm_x", "utm_y"])
    kde = KDEEstimator(bandwidth_m=500.0)
    with pytest.raises(ValueError, match="empty dataset"):
        kde.fit(empty_df)

