"""
Unit Tests for Grid and Geohash Spatial Aggregators
===================================================
"""
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import numpy as np
import pandas as pd
import pytest

from research.spatial.grid_aggregator import (
    decode_geohash,
    encode_geohash,
    GeohashAggregator,
    MetricGridAggregator,
)


@pytest.fixture
def sample_points_df():
    """Create a small deterministic cluster of points in Lower Manhattan."""
    # 4 points very close together (within 100m of City Hall), 1 point further away
    return pd.DataFrame({
        "latitude": [40.7128, 40.7129, 40.7127, 40.7130, 40.7500],
        "longitude": [-74.0060, -74.0061, -74.0059, -74.0060, -73.9800],
    })


def test_geohash_encode_decode():
    """Verify encode and decode invertibility."""
    lat = 40.712776
    lon = -74.005974
    gh6 = encode_geohash(lat, lon, precision=6)
    assert gh6 == "dr5reg"

    clat, clon, (min_lat, max_lat), (min_lon, max_lon) = decode_geohash(gh6)
    assert min_lat <= lat <= max_lat
    assert min_lon <= lon <= max_lon
    assert abs(clat - lat) < 0.01
    assert abs(clon - lon) < 0.01


def test_metric_grid_aggregation_counts(sample_points_df):
    """Verify that close points fall into the same 500m cell."""
    agg = MetricGridAggregator(resolution_m=500.0)
    summary_df, assignments = agg.aggregate(sample_points_df)

    assert len(summary_df) == 2  # 1 cluster cell of 4 points, 1 distant cell of 1 point
    assert summary_df["count"].sum() == 5
    assert summary_df.iloc[0]["count"] == 4
    assert summary_df.iloc[1]["count"] == 1
    assert len(assignments) == 5

    # Density check for 500m cell (area = 0.25 km2)
    # Cell with 4 points: 4 / 0.25 = 16 points / km2
    assert np.isclose(summary_df.iloc[0]["density_per_km2"], 16.0)


def test_metric_grid_resolutions(sample_points_df):
    """Verify aggregation across 300m, 500m, and 1000m resolutions."""
    for res in [300.0, 500.0, 1000.0]:
        agg = MetricGridAggregator(resolution_m=res)
        summary_df, assignments = agg.aggregate(sample_points_df)
        assert summary_df["count"].sum() == len(sample_points_df)
        assert agg.grid_spec.resolution_m == res
        assert agg.grid_spec.cell_area_km2 == (res**2) / 1e6


def test_metric_grid_include_empty_cells(sample_points_df):
    """Verify that include_empty_cells generates a full regular tessellation."""
    agg = MetricGridAggregator(resolution_m=1000.0)
    summary_df, _ = agg.aggregate(sample_points_df, include_empty_cells=True)
    assert len(summary_df) == agg.grid_spec.total_cells
    assert summary_df["count"].sum() == 5
    # Majority of cells should have 0 count
    assert (summary_df["count"] == 0).sum() > 0


def test_geohash_aggregation(sample_points_df):
    """Verify Geohash aggregation at precision 6."""
    gh_agg = GeohashAggregator(precision=6)
    summary_df, assignments = gh_agg.aggregate(sample_points_df)
    assert len(summary_df) >= 1
    assert summary_df["count"].sum() == len(sample_points_df)
    assert "cell_id" in summary_df.columns
    assert summary_df.iloc[0]["cell_id"].startswith("GEOHASH_P6_")


def test_empty_dataframe_handling():
    """Verify that an empty DataFrame is handled gracefully."""
    empty_df = pd.DataFrame(columns=["latitude", "longitude"])
    agg = MetricGridAggregator(resolution_m=500.0)
    summary_df, assignments = agg.aggregate(empty_df)
    assert len(summary_df) == 0
    assert len(assignments) == 0

    gh_agg = GeohashAggregator(precision=6)
    gh_summary, gh_assignments = gh_agg.aggregate(empty_df)
    assert len(gh_summary) == 0
    assert len(gh_assignments) == 0

