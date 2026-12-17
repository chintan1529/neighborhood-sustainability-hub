"""
Spatial Grid & Geohash Aggregator Module
========================================
Implements metric regular grid aggregation (UTM Zone 18N) and hierarchical Geohash
aggregation for municipal incident report density modeling.

Key Differences Between Metric Grids and Geohash Cells:
-------------------------------------------------------
1. Cell Geometry & Area Invariance:
   - Metric Grid (EPSG:32618): Defined directly in international metres.
     Every cell at a given resolution (e.g., 300m, 500m, 1000m) has an exact,
     invariant physical surface area (e.g. 500m x 500m = 0.25 km²). Incident density
     (incidents / km²) is directly comparable across all regions of the municipality.
   - Geohash (WGS 84): Defined by bitwise hierarchical subdivision of geographic
     longitude and latitude degrees. The physical width of a geohash cell varies
     proportionally to cos(latitude). In NYC (lat ~ 40.7° N), cos(lat) ~ 0.758,
     causing Precision-6 cells to be elongated rectangles (~1,220m lon x 610m lat ~ 0.74 km²)
     rather than squares. Furthermore, cell areas distort across latitudes.

2. Orthogonality & Edge Regularity:
   - Metric Grid: Perfectly orthogonal cartesian grid; straightforward spatial convolution,
     neighborhood traversal, and matrix representation for machine learning.
   - Geohash: Tree-structured indexing (base32); excellent for spatial indexing and prefix
     filtering, but irregular in metric distance across varying directions.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple, Union
import numpy as np
import pandas as pd

from .coordinate_transform import (
    add_utm_coordinates,
    to_latlon_wgs84,
    to_utm_zone_18n,
)

BASE32 = "0123456789bcdefghjkmnpqrstuvwxyz"
BASE32_MAP = {c: i for i, c in enumerate(BASE32)}


def encode_geohash(lat: float, lon: float, precision: int = 6) -> str:
    """
    Encode WGS 84 geographic coordinates into a standard Base32 Geohash string.

    Parameters
    ----------
    lat : float
        Latitude in decimal degrees (-90.0 to 90.0).
    lon : float
        Longitude in decimal degrees (-180.0 to 180.0).
    precision : int
        Number of characters in the geohash (default 6).

    Returns
    -------
    str
        Geohash string of length `precision`.
    """
    lat_interval = [-90.0, 90.0]
    lon_interval = [-180.0, 180.0]
    geohash = []
    bits = [16, 8, 4, 2, 1]
    bit = 0
    ch = 0
    even = True

    while len(geohash) < precision:
        if even:
            mid = (lon_interval[0] + lon_interval[1]) / 2.0
            if lon > mid:
                ch |= bits[bit]
                lon_interval[0] = mid
            else:
                lon_interval[1] = mid
        else:
            mid = (lat_interval[0] + lat_interval[1]) / 2.0
            if lat > mid:
                ch |= bits[bit]
                lat_interval[0] = mid
            else:
                lat_interval[1] = mid
        even = not even
        if bit < 4:
            bit += 1
        else:
            geohash.append(BASE32[ch])
            bit = 0
            ch = 0

    return "".join(geohash)


def decode_geohash(geohash: str) -> Tuple[float, float, Tuple[float, float], Tuple[float, float]]:
    """
    Decode a Base32 Geohash string into its center (lat, lon) and bounding box.

    Returns
    -------
    center_lat : float
    center_lon : float
    lat_interval : Tuple[float, float] (min_lat, max_lat)
    lon_interval : Tuple[float, float] (min_lon, max_lon)
    """
    lat_interval = [-90.0, 90.0]
    lon_interval = [-180.0, 180.0]
    even = True

    for c in geohash.lower():
        if c not in BASE32_MAP:
            raise ValueError(f"Invalid geohash character: '{c}' in '{geohash}'")
        cd = BASE32_MAP[c]
        for mask in [16, 8, 4, 2, 1]:
            if even:
                mid = (lon_interval[0] + lon_interval[1]) / 2.0
                if cd & mask:
                    lon_interval[0] = mid
                else:
                    lon_interval[1] = mid
            else:
                mid = (lat_interval[0] + lat_interval[1]) / 2.0
                if cd & mask:
                    lat_interval[0] = mid
                else:
                    lat_interval[1] = mid
            even = not even

    center_lat = (lat_interval[0] + lat_interval[1]) / 2.0
    center_lon = (lon_interval[0] + lon_interval[1]) / 2.0
    return center_lat, center_lon, (lat_interval[0], lat_interval[1]), (lon_interval[0], lon_interval[1])


@dataclass
class MetricGridSpec:
    """Specification of a regular metric evaluation grid in UTM Zone 18N."""
    resolution_m: float
    min_x: float
    max_x: float
    min_y: float
    max_y: float

    @property
    def n_cols(self) -> int:
        return int(np.ceil((self.max_x - self.min_x) / self.resolution_m))

    @property
    def n_rows(self) -> int:
        return int(np.ceil((self.max_y - self.min_y) / self.resolution_m))

    @property
    def total_cells(self) -> int:
        return self.n_cols * self.n_rows

    @property
    def cell_area_km2(self) -> float:
        return (self.resolution_m**2) / 1e6


class MetricGridAggregator:
    """
    Aggregates incident point observations into regular metric grid cells in EPSG:32618.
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
            Cell side length in metres (e.g. 300.0, 500.0, 1000.0).
        bounds_utm : tuple of float, optional
            (min_x, min_y, max_x, max_y) in UTM metres. If None, auto-computed from data.
        padding_m : float
            Outer padding in metres added when auto-computing bounds from data.
        """
        if resolution_m <= 0:
            raise ValueError(f"Resolution must be positive, got {resolution_m}")
        self.resolution_m = float(resolution_m)
        self.bounds_utm = bounds_utm
        self.padding_m = float(padding_m)
        self.grid_spec: Optional[MetricGridSpec] = None

    def fit_spec(
        self,
        utm_x: np.ndarray,
        utm_y: np.ndarray,
    ) -> MetricGridSpec:
        """Compute grid specification covering the bounding box of points."""
        if self.bounds_utm is not None:
            min_x, min_y, max_x, max_y = self.bounds_utm
        else:
            if len(utm_x) == 0:
                raise ValueError("Cannot fit grid bounds on empty point set.")
            min_x = np.floor((np.min(utm_x) - self.padding_m) / self.resolution_m) * self.resolution_m
            max_x = np.ceil((np.max(utm_x) + self.padding_m) / self.resolution_m) * self.resolution_m
            min_y = np.floor((np.min(utm_y) - self.padding_m) / self.resolution_m) * self.resolution_m
            max_y = np.ceil((np.max(utm_y) + self.padding_m) / self.resolution_m) * self.resolution_m

        self.grid_spec = MetricGridSpec(
            resolution_m=self.resolution_m,
            min_x=min_x,
            max_x=max_x,
            min_y=min_y,
            max_y=max_y,
        )
        return self.grid_spec

    def aggregate(
        self,
        df: pd.DataFrame,
        lat_col: str = "latitude",
        lon_col: str = "longitude",
        utm_x_col: str = "utm_x",
        utm_y_col: str = "utm_y",
        include_empty_cells: bool = False,
    ) -> Tuple[pd.DataFrame, pd.Series]:
        """
        Aggregate incidents into metric grid cells.

        Returns
        -------
        grid_summary : pd.DataFrame
            Summary DataFrame indexed by `cell_id` with columns:
            [cell_id, col_idx, row_idx, utm_min_x, utm_min_y, utm_max_x, utm_max_y,
             utm_centroid_x, utm_centroid_y, centroid_lat, centroid_lon, count, density_per_km2]
        cell_assignments : pd.Series
            Series of cell_ids corresponding to each row in the input DataFrame.
        """
        if len(df) == 0:
            empty_cols = [
                "cell_id", "col_idx", "row_idx", "utm_min_x", "utm_min_y", "utm_max_x",
                "utm_max_y", "utm_centroid_x", "utm_centroid_y", "centroid_lat",
                "centroid_lon", "count", "density_per_km2"
            ]
            return pd.DataFrame(columns=empty_cols), pd.Series([], dtype=str)

        # Ensure UTM coordinates are present
        if utm_x_col in df.columns and utm_y_col in df.columns:
            ux = df[utm_x_col].values.astype(float)
            uy = df[utm_y_col].values.astype(float)
        else:
            ux, uy = to_utm_zone_18n(df[lat_col].values, df[lon_col].values)

        if self.grid_spec is None:
            self.fit_spec(ux, uy)

        spec = self.grid_spec
        res = spec.resolution_m

        # Compute integer col and row indices
        col_indices = np.floor((ux - spec.min_x) / res).astype(int)
        row_indices = np.floor((uy - spec.min_y) / res).astype(int)

        # Generate deterministic cell ID
        cell_ids = [
            f"GRID_{int(res)}M_C{c:04d}_R{r:04d}"
            for c, r in zip(col_indices, row_indices)
        ]
        cell_series = pd.Series(cell_ids, index=df.index, name="cell_id")

        # Group and count
        count_series = cell_series.value_counts()

        if include_empty_cells:
            # Build full tessellation including zero-count cells
            all_rows = []
            cell_area = spec.cell_area_km2
            for c in range(spec.n_cols):
                for r in range(spec.n_rows):
                    cid = f"GRID_{int(res)}M_C{c:04d}_R{r:04d}"
                    cnt = count_series.get(cid, 0)
                    c_min_x = spec.min_x + c * res
                    c_max_x = c_min_x + res
                    c_min_y = spec.min_y + r * res
                    c_max_y = c_min_y + res
                    cx = c_min_x + res / 2.0
                    cy = c_min_y + res / 2.0
                    clat, clon = to_latlon_wgs84(cx, cy)
                    all_rows.append({
                        "cell_id": cid,
                        "col_idx": c,
                        "row_idx": r,
                        "utm_min_x": c_min_x,
                        "utm_min_y": c_min_y,
                        "utm_max_x": c_max_x,
                        "utm_max_y": c_max_y,
                        "utm_centroid_x": cx,
                        "utm_centroid_y": cy,
                        "centroid_lat": clat,
                        "centroid_lon": clon,
                        "count": int(cnt),
                        "density_per_km2": float(cnt / cell_area),
                    })
            grid_summary = pd.DataFrame(all_rows).sort_values("count", ascending=False).reset_index(drop=True)
        else:
            # Only cells with at least 1 incident
            cell_df = pd.DataFrame({
                "cell_id": cell_ids,
                "col_idx": col_indices,
                "row_idx": row_indices,
            }).drop_duplicates("cell_id")

            cell_df["count"] = cell_df["cell_id"].map(count_series).astype(int)
            cell_df["utm_min_x"] = spec.min_x + cell_df["col_idx"] * res
            cell_df["utm_max_x"] = cell_df["utm_min_x"] + res
            cell_df["utm_min_y"] = spec.min_y + cell_df["row_idx"] * res
            cell_df["utm_max_y"] = cell_df["utm_min_y"] + res
            cell_df["utm_centroid_x"] = cell_df["utm_min_x"] + res / 2.0
            cell_df["utm_centroid_y"] = cell_df["utm_min_y"] + res / 2.0

            clat, clon = to_latlon_wgs84(
                cell_df["utm_centroid_x"].values,
                cell_df["utm_centroid_y"].values,
            )
            cell_df["centroid_lat"] = clat
            cell_df["centroid_lon"] = clon
            cell_df["density_per_km2"] = cell_df["count"] / spec.cell_area_km2

            grid_summary = cell_df.sort_values("count", ascending=False).reset_index(drop=True)

        return grid_summary, cell_series


class GeohashAggregator:
    """
    Aggregates incident observations into standard Base32 Geohash cells (WGS 84).
    """

    def __init__(self, precision: int = 6):
        """
        Parameters
        ----------
        precision : int
            Geohash length (e.g. 5, 6, 7).
            Precision 6: ~1.2km x 0.6km. Precision 7: ~153m x 153m.
        """
        if precision not in [4, 5, 6, 7, 8]:
            raise ValueError(f"Precision must be between 4 and 8, got {precision}")
        self.precision = precision

    def aggregate(
        self,
        df: pd.DataFrame,
        lat_col: str = "latitude",
        lon_col: str = "longitude",
    ) -> Tuple[pd.DataFrame, pd.Series]:
        """
        Aggregate incidents into Geohash cells.

        Returns
        -------
        geohash_summary : pd.DataFrame
            Summary DataFrame indexed by `cell_id` with columns:
            [cell_id, geohash, precision, centroid_lat, centroid_lon,
             min_lat, max_lat, min_lon, max_lon, approx_area_km2, count, density_per_km2]
        geohash_assignments : pd.Series
            Series of geohash strings for each input row.
        """
        if len(df) == 0:
            empty_cols = [
                "cell_id", "geohash", "precision", "centroid_lat", "centroid_lon",
                "min_lat", "max_lat", "min_lon", "max_lon", "approx_area_km2", "count", "density_per_km2"
            ]
            return pd.DataFrame(columns=empty_cols), pd.Series([], dtype=str)

        lats = df[lat_col].values
        lons = df[lon_col].values

        geohashes = [
            encode_geohash(lat, lon, precision=self.precision)
            for lat, lon in zip(lats, lons)
        ]
        geohash_series = pd.Series(geohashes, index=df.index, name="geohash")
        count_series = geohash_series.value_counts()

        unique_hashes = geohash_series.unique()
        rows = []
        for gh in unique_hashes:
            cnt = int(count_series[gh])
            clat, clon, (min_lat, max_lat), (min_lon, max_lon) = decode_geohash(gh)

            # Convert 4 bounding box corners to UTM to calculate exact metric surface area
            ux_min, uy_min = to_utm_zone_18n(min_lat, min_lon)
            ux_max, uy_max = to_utm_zone_18n(max_lat, max_lon)
            approx_area_km2 = abs(ux_max - ux_min) * abs(uy_max - uy_min) / 1e6
            approx_area_km2 = max(approx_area_km2, 1e-4)

            rows.append({
                "cell_id": f"GEOHASH_P{self.precision}_{gh}",
                "geohash": gh,
                "precision": self.precision,
                "centroid_lat": clat,
                "centroid_lon": clon,
                "min_lat": min_lat,
                "max_lat": max_lat,
                "min_lon": min_lon,
                "max_lon": max_lon,
                "approx_area_km2": float(approx_area_km2),
                "count": cnt,
                "density_per_km2": float(cnt / approx_area_km2),
            })

        summary_df = pd.DataFrame(rows).sort_values("count", ascending=False).reset_index(drop=True)
        return summary_df, geohash_series

