"""
DBSCAN Density-Based Hotspot Clustering Module
==============================================
Applies DBSCAN (Density-Based Spatial Clustering of Applications with Noise)
on projected metric coordinates (EPSG:32618 UTM Zone 18N) for municipal waste incidents.

Methodological Notes:
--------------------
1. Metric Distance Invariance:
   By running DBSCAN directly on projected metric coordinates (x, y in metres),
   the distance parameter `eps` represents true Euclidean distance in metres.
   This avoids the distortion of calculating distances on latitude/longitude degrees.

2. Noise Point Treatment:
   Noise points (label = -1) are treated as isolated, non-hotspot background events.
   They are explicitly segregated from clustered hotspots and must NOT be treated
   as independent hotspots.

3. Cluster Density & Geometry:
   For each discovered cluster, spatial extent is quantified via:
   - Centroid in UTM (metres) and WGS 84 (lat/lon)
   - 2D Convex hull footprint (area in km²)
   - Density: points / km²
   - Mean & maximum distance to centroid
"""
from __future__ import annotations

import time
from typing import Any, Dict, List, Optional, Tuple, Union
import numpy as np
import pandas as pd
from scipy.spatial import ConvexHull, distance
from sklearn.cluster import DBSCAN

from .coordinate_transform import (
    add_utm_coordinates,
    to_latlon_wgs84,
    to_utm_zone_18n,
)


class DBSCANClusterer:
    """
    DBSCAN clustering on metric projected coordinates with spatial cluster metrics.
    """

    def __init__(
        self,
        eps_m: float = 300.0,
        min_samples: int = 10,
        metric: str = "euclidean",
    ):
        """
        Parameters
        ----------
        eps_m : float
            Neighborhood radius in metres (e.g. 100.0, 200.0, 300.0, 500.0).
        min_samples : int
            Minimum number of points required within `eps_m` to form a core point.
        metric : str
            Distance metric ('euclidean' on projected coordinates).
        """
        if eps_m <= 0:
            raise ValueError(f"eps_m must be positive, got {eps_m}")
        if min_samples < 1:
            raise ValueError(f"min_samples must be >= 1, got {min_samples}")

        self.eps_m = float(eps_m)
        self.min_samples = int(min_samples)
        self.metric = metric
        self.model = DBSCAN(eps=self.eps_m, min_samples=self.min_samples, metric=self.metric)
        self.labels_: Optional[np.ndarray] = None
        self.last_runtime_seconds_: float = 0.0

    def fit_predict(
        self,
        df: pd.DataFrame,
        lat_col: str = "latitude",
        lon_col: str = "longitude",
        utm_x_col: str = "utm_x",
        utm_y_col: str = "utm_y",
    ) -> Tuple[pd.DataFrame, pd.Series, Dict[str, Any]]:
        """
        Fit DBSCAN on incidents and extract cluster diagnostics.

        Parameters
        ----------
        df : pd.DataFrame
            Input dataset.
        lat_col : str
            Latitude column.
        lon_col : str
            Longitude column.
        utm_x_col : str
            UTM Easting column (computed if missing).
        utm_y_col : str
            UTM Northing column (computed if missing).

        Returns
        -------
        cluster_summary : pd.DataFrame
            Per-cluster metrics (cluster_id, size, centroid_x, centroid_y, centroid_lat,
            centroid_lon, footprint_area_km2, density_per_km2, mean_dist_m, max_dist_m).
        labels_series : pd.Series
            Cluster label for each input point (-1 = noise, 0, 1, 2, ... = cluster id).
        audit_meta : dict
            Summary statistics (total points, clustered points, noise points, noise ratio, runtime).
        """
        if len(df) == 0:
            empty_cols = [
                "cluster_id", "size", "centroid_utm_x", "centroid_utm_y",
                "centroid_lat", "centroid_lon", "utm_min_x", "utm_min_y",
                "utm_max_x", "utm_max_y", "footprint_area_km2", "density_per_km2",
                "mean_dist_to_centroid_m", "max_dist_to_centroid_m"
            ]
            empty_audit = {
                "total_points": 0,
                "n_clusters": 0,
                "n_clustered_points": 0,
                "n_noise_points": 0,
                "noise_ratio": 0.0,
                "eps_m": self.eps_m,
                "min_samples": self.min_samples,
                "runtime_seconds": 0.0,
            }
            return pd.DataFrame(columns=empty_cols), pd.Series([], dtype=int), empty_audit

        if utm_x_col in df.columns and utm_y_col in df.columns:
            coords = df[[utm_x_col, utm_y_col]].values.astype(float)
        else:
            ux, uy = to_utm_zone_18n(df[lat_col].values, df[lon_col].values)
            coords = np.column_stack([ux, uy])

        start_time = time.perf_counter()
        labels = self.model.fit_predict(coords)
        self.last_runtime_seconds_ = time.perf_counter() - start_time
        self.labels_ = labels

        labels_series = pd.Series(labels, index=df.index, name="dbscan_cluster")

        unique_labels = sorted(list(set(labels)))
        cluster_labels = [lbl for lbl in unique_labels if lbl != -1]

        n_noise = int(np.sum(labels == -1))
        n_clustered = int(len(labels) - n_noise)
        noise_ratio = float(n_noise / len(labels)) if len(labels) > 0 else 0.0

        cluster_records = []
        for cid in cluster_labels:
            mask = labels == cid
            c_coords = coords[mask]
            c_size = len(c_coords)

            cx = float(np.mean(c_coords[:, 0]))
            cy = float(np.mean(c_coords[:, 1]))
            clat, clon = to_latlon_wgs84(cx, cy)

            min_x = float(np.min(c_coords[:, 0]))
            max_x = float(np.max(c_coords[:, 0]))
            min_y = float(np.min(c_coords[:, 1]))
            max_y = float(np.max(c_coords[:, 1]))

            # Distances from centroid to member points
            dists = np.sqrt((c_coords[:, 0] - cx)**2 + (c_coords[:, 1] - cy)**2)
            mean_dist = float(np.mean(dists))
            max_dist = float(np.max(dists))

            # Compute 2D Convex Hull footprint area
            footprint_area_km2 = 0.0
            if c_size >= 3:
                try:
                    hull = ConvexHull(c_coords)
                    # In 2D, hull.volume is polygon area in m²
                    footprint_area_m2 = hull.volume
                    footprint_area_km2 = footprint_area_m2 / 1e6
                except Exception:
                    # Collinear points or degenerate geometry
                    footprint_area_km2 = (np.pi * (self.eps_m**2)) / 1e6
            else:
                footprint_area_km2 = (np.pi * (self.eps_m**2)) / 1e6

            # Avoid division by zero
            safe_area = max(footprint_area_km2, (np.pi * (self.eps_m**2)) / 1e6)
            density = float(c_size / safe_area)

            cluster_records.append({
                "cluster_id": int(cid),
                "size": int(c_size),
                "centroid_utm_x": cx,
                "centroid_utm_y": cy,
                "centroid_lat": float(clat),
                "centroid_lon": float(clon),
                "utm_min_x": min_x,
                "utm_min_y": min_y,
                "utm_max_x": max_x,
                "utm_max_y": max_y,
                "footprint_area_km2": float(footprint_area_km2),
                "density_per_km2": density,
                "mean_dist_to_centroid_m": mean_dist,
                "max_dist_to_centroid_m": max_dist,
            })

        cluster_summary = pd.DataFrame(cluster_records)
        if len(cluster_summary) > 0:
            cluster_summary = cluster_summary.sort_values("size", ascending=False).reset_index(drop=True)

        audit_meta = {
            "total_points": len(df),
            "n_clusters": len(cluster_labels),
            "n_clustered_points": n_clustered,
            "n_noise_points": n_noise,
            "noise_ratio": noise_ratio,
            "eps_m": self.eps_m,
            "min_samples": self.min_samples,
            "runtime_seconds": float(self.last_runtime_seconds_),
        }

        return cluster_summary, labels_series, audit_meta


def run_dbscan_parameter_sweep(
    df: pd.DataFrame,
    eps_values: List[float] = [100.0, 200.0, 300.0, 500.0],
    min_samples_values: List[int] = [5, 10, 15, 20],
) -> pd.DataFrame:
    """
    Conduct parameter sensitivity experiments across eps and min_samples grid.

    Returns
    -------
    pd.DataFrame
        Table summarizing clustering metrics across parameter configurations.
    """
    records = []
    for eps in eps_values:
        for min_samples in min_samples_values:
            clusterer = DBSCANClusterer(eps_m=eps, min_samples=min_samples)
            c_summary, labels, meta = clusterer.fit_predict(df)
            mean_size = float(c_summary["size"].mean()) if len(c_summary) > 0 else 0.0
            max_size = int(c_summary["size"].max()) if len(c_summary) > 0 else 0

            records.append({
                "eps_m": eps,
                "min_samples": min_samples,
                "n_clusters": meta["n_clusters"],
                "n_clustered_points": meta["n_clustered_points"],
                "n_noise_points": meta["n_noise_points"],
                "noise_ratio": meta["noise_ratio"],
                "mean_cluster_size": mean_size,
                "max_cluster_size": max_size,
                "runtime_seconds": meta["runtime_seconds"],
            })

    return pd.DataFrame(records)

