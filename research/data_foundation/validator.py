"""
Schema, coordinate, and timestamp validation routines.
"""
from __future__ import annotations

from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

from .config import BoundingBox, NYC_BOUNDING_BOX, REQUIRED_RAW_COLUMNS


class ValidationResult:
    """Container for data validation diagnostics."""

    def __init__(self, total_records: int):
        self.total_records = total_records
        self.valid_mask = np.ones(total_records, dtype=bool)
        self.rejection_reasons: Dict[int, List[str]] = {}

    def add_rejection(self, idx: int, reason: str):
        self.valid_mask[idx] = False
        if idx not in self.rejection_reasons:
            self.rejection_reasons[idx] = []
        self.rejection_reasons[idx].append(reason)

    @property
    def valid_count(self) -> int:
        return int(np.sum(self.valid_mask))

    @property
    def rejected_count(self) -> int:
        return self.total_records - self.valid_count

    def summarize_rejections(self) -> Dict[str, int]:
        counts: Dict[str, int] = {}
        for reasons in self.rejection_reasons.values():
            for r in reasons:
                counts[r] = counts.get(r, 0) + 1
        return counts


def validate_schema(
    df: pd.DataFrame,
    required_columns: Optional[List[str]] = None,
) -> List[str]:
    """
    Validate that all required columns are present in the DataFrame.

    Returns a list of missing column names (empty if valid).
    """
    if required_columns is None:
        required_columns = REQUIRED_RAW_COLUMNS

    missing = [c for c in required_columns if c not in df.columns]
    return missing


def validate_coordinates(
    df: pd.DataFrame,
    bbox: BoundingBox = NYC_BOUNDING_BOX,
    lat_col: str = "latitude",
    lon_col: str = "longitude",
) -> Tuple[pd.Series, pd.Series, pd.Series]:
    """
    Validate and parse geographic coordinates.

    Returns
    -------
    lat_numeric : pd.Series
        Parsed float latitudes (NaN if unparseable).
    lon_numeric : pd.Series
        Parsed float longitudes (NaN if unparseable).
    valid_coord_mask : pd.Series
        Boolean mask indicating if coordinate is numeric, non-null,
        and inside the geographic bounding box.
    """
    lat_num = pd.to_numeric(df[lat_col], errors="coerce")
    lon_num = pd.to_numeric(df[lon_col], errors="coerce")

    # Range and bounding box check
    in_global_bounds = (
        (lat_num >= -90.0) & (lat_num <= 90.0) &
        (lon_num >= -180.0) & (lon_num <= 180.0)
    )

    in_local_bbox = (
        (lat_num >= bbox.min_latitude) & (lat_num <= bbox.max_latitude) &
        (lon_num >= bbox.min_longitude) & (lon_num <= bbox.max_longitude)
    )

    valid_mask = lat_num.notnull() & lon_num.notnull() & in_global_bounds & in_local_bbox

    return lat_num, lon_num, valid_mask


def validate_timestamps(
    df: pd.DataFrame,
    date_col: str = "created_date",
) -> Tuple[pd.Series, pd.Series]:
    """
    Validate and parse timestamp strings.

    Returns
    -------
    parsed_dates : pd.Series
        Parsed datetime objects (NaT if unparseable).
    valid_date_mask : pd.Series
        Boolean mask indicating valid, parseable timestamps.
    """
    parsed = pd.to_datetime(df[date_col], errors="coerce")
    valid_mask = parsed.notnull()
    return parsed, valid_mask
