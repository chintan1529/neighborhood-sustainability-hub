"""
Metric Coordinate Transformation Module: EPSG:4326 <-> EPSG:32618 (UTM Zone 18N)
=================================================================================
Provides mathematically rigorous, high-precision forward and inverse projections
between geographic coordinates (WGS 84, EPSG:4326) and projected metric coordinates
(WGS 84 / UTM Zone 18N, EPSG:32618) covering the New York City metropolitan region.

CRS Specification:
  - Coordinate Reference System: EPSG:32618 (WGS 84 / UTM Zone 18N)
  - Reference Ellipsoid: WGS 84 (a = 6,378,137.0 m, 1/f = 298.257223563)
  - Projection: Universal Transverse Mercator (Transverse Mercator)
  - Central Meridian: 75°00'00" W (-75.0° decimal)
  - Latitude of Origin: 0°00'00" (Equator)
  - Scale Factor at Central Meridian: 0.9996
  - False Easting: 500,000.0 m
  - False Northing: 0.0 m (Northern Hemisphere)
  - Units: International Metres (m)

Formulation:
  Snyder, J. P. (1987). Map Projections: A Working Manual.
  USGS Professional Paper 1395, pp. 48-64.
"""
from __future__ import annotations

from typing import Tuple, Union
import numpy as np
import pandas as pd

# WGS 84 Ellipsoid constants
WGS84_A = 6378137.0  # Semi-major axis in metres
WGS84_INV_F = 298.257223563  # Inverse flattening
WGS84_F = 1.0 / WGS84_INV_F
WGS84_B = WGS84_A * (1.0 - WGS84_F)  # Semi-minor axis in metres
WGS84_E2 = 2.0 * WGS84_F - WGS84_F**2  # First eccentricity squared
WGS84_E_PRIME2 = WGS84_E2 / (1.0 - WGS84_E2)  # Second eccentricity squared

# UTM Zone 18N Projection constants
UTM18N_CENTRAL_MERIDIAN = -75.0  # Degrees W
UTM18N_SCALE_FACTOR = 0.9996
UTM18N_FALSE_EASTING = 500000.0  # Metres
UTM18N_FALSE_NORTHING = 0.0  # Metres


def to_utm_zone_18n(
    lat: Union[float, int, np.ndarray, pd.Series],
    lon: Union[float, int, np.ndarray, pd.Series],
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Transform geographic WGS 84 coordinates (EPSG:4326) to projected metric
    coordinates in UTM Zone 18N (EPSG:32618).

    Parameters
    ----------
    lat : float, array-like
        Latitude in decimal degrees (-90.0 to +90.0).
    lon : float, array-like
        Longitude in decimal degrees (-180.0 to +180.0).

    Returns
    -------
    easting : np.ndarray
        UTM Zone 18N Easting (x) in metres.
    northing : np.ndarray
        UTM Zone 18N Northing (y) in metres.
    """
    lat_arr = np.asarray(lat, dtype=float)
    lon_arr = np.asarray(lon, dtype=float)

    is_scalar = lat_arr.ndim == 0 and lon_arr.ndim == 0
    if lat_arr.shape != lon_arr.shape:
        raise ValueError(
            f"Shape mismatch: lat shape {lat_arr.shape} != lon shape {lon_arr.shape}"
        )

    # Validate coordinate range
    if np.any((lat_arr < -90.0) | (lat_arr > 90.0)):
        raise ValueError("Latitude values must be within [-90.0, 90.0] degrees.")
    if np.any((lon_arr < -180.0) | (lon_arr > 180.0)):
        raise ValueError("Longitude values must be within [-180.0, 180.0] degrees.")

    lat_rad = np.radians(lat_arr)
    lon_rad = np.radians(lon_arr)
    lon0_rad = np.radians(UTM18N_CENTRAL_MERIDIAN)
    dlon = lon_rad - lon0_rad

    sin_lat = np.sin(lat_rad)
    cos_lat = np.cos(lat_rad)
    tan_lat = np.tan(lat_rad)

    # Radius of curvature in prime vertical
    N = WGS84_A / np.sqrt(1.0 - WGS84_E2 * sin_lat**2)
    T = tan_lat**2
    C = WGS84_E_PRIME2 * cos_lat**2
    A = cos_lat * dlon

    # True meridian distance M from equator to latitude
    e2 = WGS84_E2
    e4 = e2**2
    e6 = e2**3
    M = WGS84_A * (
        (1.0 - e2 / 4.0 - 3.0 * e4 / 64.0 - 5.0 * e6 / 256.0) * lat_rad
        - (3.0 * e2 / 8.0 + 3.0 * e4 / 32.0 + 45.0 * e6 / 1024.0) * np.sin(2.0 * lat_rad)
        + (15.0 * e4 / 256.0 + 45.0 * e6 / 1024.0) * np.sin(4.0 * lat_rad)
        - (35.0 * e6 / 3072.0) * np.sin(6.0 * lat_rad)
    )

    k0 = UTM18N_SCALE_FACTOR
    x = UTM18N_FALSE_EASTING + k0 * N * (
        A
        + (1.0 - T + C) * (A**3) / 6.0
        + (5.0 - 18.0 * T + T**2 + 72.0 * C - 58.0 * WGS84_E_PRIME2) * (A**5) / 120.0
    )
    y = UTM18N_FALSE_NORTHING + k0 * (
        M
        + N * tan_lat * (
            (A**2) / 2.0
            + (5.0 - T + 9.0 * C + 4.0 * C**2) * (A**4) / 24.0
            + (61.0 - 58.0 * T + T**2 + 600.0 * C - 330.0 * WGS84_E_PRIME2) * (A**6) / 720.0
        )
    )

    if is_scalar:
        return float(x), float(y)
    return x, y


def to_latlon_wgs84(
    easting: Union[float, int, np.ndarray, pd.Series],
    northing: Union[float, int, np.ndarray, pd.Series],
) -> Tuple[np.ndarray, np.ndarray]:
    """
    Inverse transform projected metric coordinates in UTM Zone 18N (EPSG:32618)
    back to geographic WGS 84 coordinates (EPSG:4326).

    Parameters
    ----------
    easting : float, array-like
        UTM Zone 18N Easting (x) in metres.
    northing : float, array-like
        UTM Zone 18N Northing (y) in metres.

    Returns
    -------
    lat : np.ndarray
        Latitude in decimal degrees.
    lon : np.ndarray
        Longitude in decimal degrees.
    """
    x_arr = np.asarray(easting, dtype=float)
    y_arr = np.asarray(northing, dtype=float)

    is_scalar = x_arr.ndim == 0 and y_arr.ndim == 0
    if x_arr.shape != y_arr.shape:
        raise ValueError(
            f"Shape mismatch: easting shape {x_arr.shape} != northing shape {y_arr.shape}"
        )

    k0 = UTM18N_SCALE_FACTOR
    e2 = WGS84_E2
    e_prime2 = WGS84_E_PRIME2

    # Footprint latitude calculation
    e1 = (1.0 - np.sqrt(1.0 - e2)) / (1.0 + np.sqrt(1.0 - e2))
    M = (y_arr - UTM18N_FALSE_NORTHING) / k0
    mu = M / (WGS84_A * (1.0 - e2 / 4.0 - 3.0 * e2**2 / 64.0 - 5.0 * e2**3 / 256.0))

    phi1 = (
        mu
        + (3.0 * e1 / 2.0 - 27.0 * e1**3 / 32.0) * np.sin(2.0 * mu)
        + (21.0 * e1**2 / 16.0 - 55.0 * e1**4 / 32.0) * np.sin(4.0 * mu)
        + (151.0 * e1**3 / 96.0) * np.sin(6.0 * mu)
        + (1097.0 * e1**4 / 512.0) * np.sin(8.0 * mu)
    )

    cos_phi1 = np.cos(phi1)
    sin_phi1 = np.sin(phi1)
    tan_phi1 = np.tan(phi1)

    C1 = e_prime2 * cos_phi1**2
    T1 = tan_phi1**2
    N1 = WGS84_A / np.sqrt(1.0 - e2 * sin_phi1**2)
    R1 = WGS84_A * (1.0 - e2) / ((1.0 - e2 * sin_phi1**2)**1.5)
    D = (x_arr - UTM18N_FALSE_EASTING) / (N1 * k0)

    lat_rad = phi1 - (N1 * tan_phi1 / R1) * (
        (D**2) / 2.0
        - (5.0 + 3.0 * T1 + 10.0 * C1 - 4.0 * C1**2 - 9.0 * e_prime2) * (D**4) / 24.0
        + (61.0 + 90.0 * T1 + 298.0 * C1 + 45.0 * T1**2 - 252.0 * e_prime2 - 3.0 * C1**2)
        * (D**6) / 720.0
    )

    lon0_rad = np.radians(UTM18N_CENTRAL_MERIDIAN)
    lon_rad = lon0_rad + (
        D
        - (1.0 + 2.0 * T1 + C1) * (D**3) / 6.0
        + (5.0 - 2.0 * C1 + 28.0 * T1 - 3.0 * C1**2 + 8.0 * e_prime2 + 24.0 * T1**2)
        * (D**5) / 120.0
    ) / cos_phi1

    lat_deg = np.degrees(lat_rad)
    lon_deg = np.degrees(lon_rad)

    if is_scalar:
        return float(lat_deg), float(lon_deg)
    return lat_deg, lon_deg


def add_utm_coordinates(
    df: pd.DataFrame,
    lat_col: str = "latitude",
    lon_col: str = "longitude",
    x_col: str = "utm_x",
    y_col: str = "utm_y",
) -> pd.DataFrame:
    """
    Add projected metric UTM Zone 18N coordinates (x_col, y_col) to a DataFrame.
    Preserves original latitude and longitude unchanged.

    Parameters
    ----------
    df : pd.DataFrame
        DataFrame containing geographic coordinates.
    lat_col : str
        Name of latitude column in decimal degrees.
    lon_col : str
        Name of longitude column in decimal degrees.
    x_col : str
        Target column name for UTM Easting (metres).
    y_col : str
        Target column name for UTM Northing (metres).

    Returns
    -------
    pd.DataFrame
        Copy of DataFrame with metric projected coordinate columns appended.
    """
    out_df = df.copy()
    x, y = to_utm_zone_18n(out_df[lat_col].values, out_df[lon_col].values)
    out_df[x_col] = x
    out_df[y_col] = y
    return out_df

