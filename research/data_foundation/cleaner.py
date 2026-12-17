"""
Data cleaner with rejection logging, duplicate detection, and chronological ordering.
"""
from __future__ import annotations

from typing import Any, Dict, List, Tuple

import numpy as np
import pandas as pd

from .config import (
    BURST_DUPLICATE_WINDOW_SECONDS,
    NYC_BOUNDING_BOX,
    VALID_BOROUGHS,
)
from .normalizer import generate_deterministic_record_id, normalize_timestamps
from .validator import (
    validate_coordinates,
    validate_schema,
    validate_timestamps,
    ValidationResult,
)


def clean_nyc311_dataset(
    raw_df: pd.DataFrame,
    bbox=NYC_BOUNDING_BOX,
    burst_window_seconds: int = BURST_DUPLICATE_WINDOW_SECONDS,
    filter_unspecified_boroughs: bool = False,
) -> Tuple[pd.DataFrame, pd.DataFrame, Dict[str, Any]]:
    """
    Clean and validate the raw NYC 311 dataset.

    Parameters
    ----------
    raw_df : pd.DataFrame
        Raw dataset loaded from Socrata JSON.
    bbox : BoundingBox
        Geographic boundary box for coordinate validity.
    burst_window_seconds : int
        Time window (seconds) within which reports at identical locations
        are flagged as burst duplicates.
    filter_unspecified_boroughs : bool
        If True, rejects records with 'Unspecified' borough. If False, preserves
        them with their original value.

    Returns
    -------
    cleaned_df : pd.DataFrame
        Cleaned, normalized, chronologically sorted dataset.
    rejections_df : pd.DataFrame
        DataFrame documenting any rejected records and the exact reason(s).
    audit : dict
        Summary statistics of the cleaning process.
    """
    total_raw = len(raw_df)
    val_result = ValidationResult(total_raw)

    # 1. Schema check
    missing_cols = validate_schema(raw_df)
    if missing_cols:
        raise ValueError(f"Raw data is missing mandatory columns: {missing_cols}")

    # 2. Coordinate validation
    lat_num, lon_num, coord_valid_mask = validate_coordinates(raw_df, bbox=bbox)
    for idx, is_valid in enumerate(coord_valid_mask):
        if not is_valid:
            if pd.isna(lat_num.iloc[idx]) or pd.isna(lon_num.iloc[idx]):
                val_result.add_rejection(idx, "MISSING_OR_NON_NUMERIC_COORDINATE")
            else:
                val_result.add_rejection(idx, "COORDINATE_OUT_OF_BOUNDS")

    # 3. Timestamp validation
    parsed_dates, date_valid_mask = validate_timestamps(raw_df)
    for idx, is_valid in enumerate(date_valid_mask):
        if not is_valid:
            val_result.add_rejection(idx, "INVALID_TIMESTAMP_FORMAT")

    # 4. Optional borough check
    if filter_unspecified_boroughs:
        for idx, b in enumerate(raw_df["borough"]):
            if b not in VALID_BOROUGHS:
                val_result.add_rejection(idx, f"INVALID_BOROUGH_{b}")

    # Build rejections dataframe
    rejected_rows = []
    for idx, reasons in val_result.rejection_reasons.items():
        row_dict = raw_df.iloc[idx].to_dict()
        row_dict["_raw_index"] = idx
        row_dict["_rejection_reasons"] = ";".join(reasons)
        rejected_rows.append(row_dict)

    rejections_df = pd.DataFrame(rejected_rows)

    # Filter to valid rows
    valid_indices = np.where(val_result.valid_mask)[0]
    clean_base = raw_df.iloc[valid_indices].copy().reset_index(drop=True)
    clean_lat = lat_num.iloc[valid_indices].reset_index(drop=True)
    clean_lon = lon_num.iloc[valid_indices].reset_index(drop=True)

    # 5. Timestamp normalization
    (
        utc_iso,
        epoch_seconds,
        local_iso,
        local_hour,
        local_day_of_week,
        is_weekend,
    ) = normalize_timestamps(clean_base["created_date"])

    # 6. Coordinate precision standardization (round to 6 decimal places ~ 0.11m)
    std_lat = clean_lat.round(6)
    std_lon = clean_lon.round(6)

    # Construct clean working dataframe
    working_df = pd.DataFrame({
        "source_index": valid_indices,
        "complaint_type": clean_base["complaint_type"].astype(str).str.strip(),
        "descriptor": clean_base["descriptor"].astype(str).str.strip(),
        "borough": clean_base["borough"].astype(str).str.strip().str.upper(),
        "status": clean_base["status"].astype(str).str.strip(),
        "latitude": std_lat,
        "longitude": std_lon,
        "created_at_utc": utc_iso,
        "timestamp_utc": epoch_seconds,
        "created_at_local": local_iso,
        "local_hour": local_hour.astype(int),
        "local_day_of_week": local_day_of_week.astype(int),
        "is_weekend": is_weekend.astype(bool),
    })

    # 7. Strict chronological ordering (ascending UTC timestamp)
    working_df = working_df.sort_values(
        by=["timestamp_utc", "source_index"], ascending=[True, True]
    ).reset_index(drop=True)

    # 8. Deterministic record ID generation
    record_ids = [
        generate_deterministic_record_id(
            created_date=row["created_at_utc"],
            latitude=row["latitude"],
            longitude=row["longitude"],
            complaint_type=row["complaint_type"],
            source_index=int(row["source_index"]),
        )
        for _, row in working_df.iterrows()
    ]
    working_df.insert(0, "record_id", record_ids)

    # 9. Spatio-temporal burst duplicate detection
    # Discretize coordinates to 5 decimal places (~1.1m) for grouping
    loc_key = (
        working_df["latitude"].round(5).astype(str) + "_" +
        working_df["longitude"].round(5).astype(str) + "_" +
        working_df["complaint_type"]
    )
    working_df["_loc_group"] = loc_key

    is_burst = np.zeros(len(working_df), dtype=bool)
    seconds_diff = np.full(len(working_df), np.nan, dtype=float)
    burst_group_ids = ["" for _ in range(len(working_df))]

    group_counter = 0
    for _, group in working_df.groupby("_loc_group", sort=False):
        if len(group) == 1:
            continue

        timestamps = group["timestamp_utc"].values
        indices = group.index.values

        current_burst_id = ""
        in_burst = False

        for i in range(1, len(group)):
            delta = timestamps[i] - timestamps[i - 1]
            seconds_diff[indices[i]] = delta

            if delta <= burst_window_seconds:
                if not in_burst:
                    group_counter += 1
                    current_burst_id = f"BURST_{group_counter:05d}"
                    burst_group_ids[indices[i - 1]] = current_burst_id
                    is_burst[indices[i - 1]] = False  # Head of burst is the parent incident
                    in_burst = True

                is_burst[indices[i]] = True
                burst_group_ids[indices[i]] = current_burst_id
            else:
                in_burst = False
                current_burst_id = ""

    working_df["is_burst_duplicate"] = is_burst
    working_df["burst_group_id"] = burst_group_ids
    working_df["seconds_since_prev_at_loc"] = seconds_diff
    working_df.drop(columns=["_loc_group"], inplace=True)

    # Compile audit summary
    audit = {
        "raw_record_count": total_raw,
        "valid_record_count": len(working_df),
        "rejected_record_count": val_result.rejected_count,
        "rejection_reasons": val_result.summarize_rejections(),
        "exact_duplicate_count": int(raw_df.duplicated().sum()),
        "burst_duplicate_count": int(np.sum(is_burst)),
        "unique_locations_5dec": int(working_df.groupby(["latitude", "longitude"]).ngroups),
        "earliest_timestamp_utc": working_df["created_at_utc"].min() if len(working_df) else None,
        "latest_timestamp_utc": working_df["created_at_utc"].max() if len(working_df) else None,
        "timespan_days": round(
            (working_df["timestamp_utc"].max() - working_df["timestamp_utc"].min()) / 86400, 2
        ) if len(working_df) else 0.0,
    }

    return working_df, rejections_df, audit
