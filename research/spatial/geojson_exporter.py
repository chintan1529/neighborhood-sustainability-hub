"""
GeoJSON Serialization Module (RFC 7946 Compliant)
=================================================
Serializes spatial aggregations, DBSCAN clusters, KDE density surfaces, and
unified evaluation tessellations to valid RFC 7946 GeoJSON FeatureCollections
in geographic coordinates (EPSG:4326, [longitude, latitude]).
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Union
import numpy as np
import pandas as pd

from .coordinate_transform import to_latlon_wgs84


def create_feature_collection(features: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Wrap a list of GeoJSON features into a FeatureCollection."""
    return {
        "type": "FeatureCollection",
        "crs": {
            "type": "name",
            "properties": {"name": "urn:ogc:def:crs:OGC:1.3:CRS84"},
        },
        "features": features,
    }


def grid_cells_to_geojson(
    grid_df: pd.DataFrame,
    score_col: Optional[str] = None,
    filter_zero_counts: bool = True,
) -> Dict[str, Any]:
    """
    Convert a metric grid DataFrame into a GeoJSON FeatureCollection of Polygons.

    Parameters
    ----------
    grid_df : pd.DataFrame
        DataFrame with columns [cell_id, utm_min_x, utm_min_y, utm_max_x, utm_max_y, ...].
    score_col : str, optional
        Additional score column to include in properties.
    filter_zero_counts : bool
        If True, only outputs cells with count > 0 or score > 0.

    Returns
    -------
    dict
        GeoJSON FeatureCollection.
    """
    features = []
    df_to_export = grid_df
    if filter_zero_counts and "count" in grid_df.columns:
        df_to_export = grid_df[grid_df["count"] > 0]

    for _, row in df_to_export.iterrows():
        min_x = row["utm_min_x"]
        max_x = row["utm_max_x"]
        min_y = row["utm_min_y"]
        max_y = row["utm_max_y"]

        # Convert 4 corners to lat/lon WGS 84
        corners_x = np.array([min_x, max_x, max_x, min_x, min_x])
        corners_y = np.array([min_y, min_y, max_y, max_y, min_y])
        c_lats, c_lons = to_latlon_wgs84(corners_x, corners_y)

        # RFC 7946: coordinates are [longitude, latitude]
        ring = [[float(lon), float(lat)] for lat, lon in zip(c_lats, c_lons)]

        props = {
            "cell_id": str(row["cell_id"]),
            "col_idx": int(row.get("col_idx", 0)),
            "row_idx": int(row.get("row_idx", 0)),
            "centroid_lat": float(row.get("centroid_lat", 0.0)),
            "centroid_lon": float(row.get("centroid_lon", 0.0)),
        }
        for attr in ["count", "density_per_km2", "grid_score", "kde_score", "dbscan_score", "dbscan_weighted_score"]:
            if attr in row:
                props[attr] = float(row[attr]) if isinstance(row[attr], (float, np.floating)) else int(row[attr])
        if score_col and score_col in row:
            props[score_col] = float(row[score_col])

        features.append({
            "type": "Feature",
            "id": str(row["cell_id"]),
            "geometry": {
                "type": "Polygon",
                "coordinates": [ring],
            },
            "properties": props,
        })

    return create_feature_collection(features)


def geohash_cells_to_geojson(geohash_df: pd.DataFrame) -> Dict[str, Any]:
    """Convert a Geohash summary DataFrame into a GeoJSON FeatureCollection."""
    features = []
    for _, row in geohash_df.iterrows():
        min_lat = float(row["min_lat"])
        max_lat = float(row["max_lat"])
        min_lon = float(row["min_lon"])
        max_lon = float(row["max_lon"])

        ring = [
            [min_lon, min_lat],
            [max_lon, min_lat],
            [max_lon, max_lat],
            [min_lon, max_lat],
            [min_lon, min_lat],
        ]

        props = {
            "cell_id": str(row["cell_id"]),
            "geohash": str(row["geohash"]),
            "precision": int(row["precision"]),
            "centroid_lat": float(row["centroid_lat"]),
            "centroid_lon": float(row["centroid_lon"]),
            "approx_area_km2": float(row["approx_area_km2"]),
            "count": int(row["count"]),
            "density_per_km2": float(row["density_per_km2"]),
        }

        features.append({
            "type": "Feature",
            "id": str(row["cell_id"]),
            "geometry": {
                "type": "Polygon",
                "coordinates": [ring],
            },
            "properties": props,
        })

    return create_feature_collection(features)


def dbscan_clusters_to_geojson(cluster_df: pd.DataFrame) -> Dict[str, Any]:
    """
    Convert DBSCAN cluster summary DataFrame into GeoJSON FeatureCollection.
    Points represent centroids with cluster extent properties, plus bounding polygons.
    """
    features = []
    for _, row in cluster_df.iterrows():
        cid = int(row["cluster_id"])
        clat = float(row["centroid_lat"])
        clon = float(row["centroid_lon"])

        # Point feature for cluster centroid
        features.append({
            "type": "Feature",
            "id": f"DBSCAN_CLUSTER_{cid}_CENTROID",
            "geometry": {
                "type": "Point",
                "coordinates": [clon, clat],
            },
            "properties": {
                "cluster_id": cid,
                "size": int(row["size"]),
                "density_per_km2": float(row["density_per_km2"]),
                "footprint_area_km2": float(row["footprint_area_km2"]),
                "mean_dist_to_centroid_m": float(row["mean_dist_to_centroid_m"]),
                "max_dist_to_centroid_m": float(row["max_dist_to_centroid_m"]),
            },
        })

        # Bounding box polygon feature
        min_x = row["utm_min_x"]
        max_x = row["utm_max_x"]
        min_y = row["utm_min_y"]
        max_y = row["utm_max_y"]

        corners_x = np.array([min_x, max_x, max_x, min_x, min_x])
        corners_y = np.array([min_y, min_y, max_y, max_y, min_y])
        c_lats, c_lons = to_latlon_wgs84(corners_x, corners_y)
        ring = [[float(lon), float(lat)] for lat, lon in zip(c_lats, c_lons)]

        features.append({
            "type": "Feature",
            "id": f"DBSCAN_CLUSTER_{cid}_BBOX",
            "geometry": {
                "type": "Polygon",
                "coordinates": [ring],
            },
            "properties": {
                "cluster_id": cid,
                "feature_type": "bounding_box",
                "size": int(row["size"]),
            },
        })

    return create_feature_collection(features)


def save_geojson(geojson_dict: Dict[str, Any], output_path: Union[str, Path]) -> None:
    """Save a GeoJSON dictionary to file."""
    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(geojson_dict, f, indent=2)

