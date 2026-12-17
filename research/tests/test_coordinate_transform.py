"""
Unit Tests for Coordinate Transformation Module (EPSG:4326 <-> EPSG:32618)
==========================================================================
"""
import sys
from pathlib import Path

# Add project root to path
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import numpy as np
import pandas as pd
import pytest

from research.spatial.coordinate_transform import (
    add_utm_coordinates,
    to_latlon_wgs84,
    to_utm_zone_18n,
    UTM18N_CENTRAL_MERIDIAN,
    WGS84_A,
)


# Known benchmark coordinates in NYC (WGS 84 vs expected UTM 18N)
BENCHMARKS = [
    {
        "name": "NYC City Hall",
        "lat": 40.712776,
        "lon": -74.005974,
        "approx_utm_x": 583961.60,
        "approx_utm_y": 4507348.36,
    },
    {
        "name": "Empire State Building",
        "lat": 40.748441,
        "lon": -73.985655,
        "approx_utm_x": 585632.16,
        "approx_utm_y": 4511327.04,
    },
    {
        "name": "Statue of Liberty",
        "lat": 40.689247,
        "lon": -74.044502,
        "approx_utm_x": 580735.64,
        "approx_utm_y": 4504700.38,
    },
    {
        "name": "Yankee Stadium (Bronx)",
        "lat": 40.829643,
        "lon": -73.926175,
        "approx_utm_x": 590543.23,
        "approx_utm_y": 4520400.87,
    },
]


def test_forward_projection_benchmarks():
    """Verify forward UTM projection against known NYC geographical landmarks."""
    for b in BENCHMARKS:
        x, y = to_utm_zone_18n(b["lat"], b["lon"])
        # Validate that Easting and Northing match within 1 metre
        assert abs(x - b["approx_utm_x"]) < 1.0, f"Easting mismatch for {b['name']}: {x} vs {b['approx_utm_x']}"
        assert abs(y - b["approx_utm_y"]) < 1.0, f"Northing mismatch for {b['name']}: {y} vs {b['approx_utm_y']}"


def test_roundtrip_precision():
    """Verify that (lat, lon) -> (x, y) -> (lat, lon) has sub-millimeter precision."""
    lats = np.array([40.5, 40.7, 40.75, 40.85, 40.9])
    lons = np.array([-74.2, -74.0, -73.95, -73.85, -73.7])

    x, y = to_utm_zone_18n(lats, lons)
    lat_rec, lon_rec = to_latlon_wgs84(x, y)

    np.testing.assert_allclose(lat_rec, lats, atol=1e-8, err_msg="Latitude roundtrip error")
    np.testing.assert_allclose(lon_rec, lons, atol=1e-8, err_msg="Longitude roundtrip error")


def test_scalar_and_vector_equivalence():
    """Verify that scalar input and 1D vectorized array produce identical results."""
    lat_val = 40.7128
    lon_val = -74.0060

    x_scalar, y_scalar = to_utm_zone_18n(lat_val, lon_val)
    x_vec, y_vec = to_utm_zone_18n(np.array([lat_val]), np.array([lon_val]))

    assert isinstance(x_scalar, float)
    assert isinstance(y_scalar, float)
    assert isinstance(x_vec, np.ndarray)
    assert np.isclose(x_scalar, x_vec[0])
    assert np.isclose(y_scalar, y_vec[0])


def test_invalid_coordinates_raise_error():
    """Verify that out-of-bounds latitude/longitude values raise ValueError."""
    with pytest.raises(ValueError, match="Latitude"):
        to_utm_zone_18n(95.0, -74.0)

    with pytest.raises(ValueError, match="Longitude"):
        to_utm_zone_18n(40.7, 190.0)

    with pytest.raises(ValueError, match="Shape mismatch"):
        to_utm_zone_18n(np.array([40.0, 41.0]), np.array([-74.0]))


def test_add_utm_coordinates_dataframe():
    """Verify that add_utm_coordinates appends UTM columns preserving original data."""
    df = pd.DataFrame({
        "id": [1, 2],
        "latitude": [40.7128, 40.7484],
        "longitude": [-74.0060, -73.9857],
    })

    result = add_utm_coordinates(df)
    assert "utm_x" in result.columns
    assert "utm_y" in result.columns
    assert "latitude" in result.columns
    assert "longitude" in result.columns
    assert len(result) == 2
    assert result["utm_x"].iloc[0] > 500000.0  # East of central meridian (75W)
    assert result["utm_y"].iloc[0] > 4000000.0  # Approx 4.5M metres North of equator
