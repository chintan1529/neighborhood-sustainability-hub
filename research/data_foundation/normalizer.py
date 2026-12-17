"""
Timestamp and coordinate normalization routines.
"""
from __future__ import annotations

import hashlib
from typing import Tuple

import numpy as np
import pandas as pd

from .config import SOURCE_TIMEZONE, TARGET_TIMEZONE


def normalize_timestamps(
    raw_dates: pd.Series,
    source_tz: str = SOURCE_TIMEZONE,
    target_tz: str = TARGET_TIMEZONE,
) -> Tuple[pd.Series, pd.Series, pd.Series, pd.Series, pd.Series, pd.Series]:
    """
    Normalize raw naive timestamps to target timezone (UTC), preserving local context.

    Parameters
    ----------
    raw_dates : pd.Series
        Raw timestamp series (strings or naive datetime).
    source_tz : str
        Source timezone (default America/New_York).
    target_tz : str
        Target standardized timezone (default UTC).

    Returns
    -------
    utc_iso : pd.Series
        ISO-8601 formatted string in UTC ('2026-04-21T04:46:05Z').
    epoch_seconds : pd.Series
        Float Unix timestamp in seconds since UTC epoch.
    local_iso : pd.Series
        ISO-8601 formatted string in source local time with offset.
    local_hour : pd.Series
        Integer hour of day (0-23) in local time (for diurnal pattern analysis).
    local_day_of_week : pd.Series
        Integer day of week (0=Monday, 6=Sunday) in local time.
    is_weekend : pd.Series
        Boolean flag indicating Saturday or Sunday in local time.
    """
    dt_series = pd.to_datetime(raw_dates, errors="coerce")

    # Localize naive dates to source timezone, then convert to target (UTC)
    if dt_series.dt.tz is None:
        local_dt = dt_series.dt.tz_localize(source_tz, ambiguous="NaT", nonexistent="NaT")
    else:
        local_dt = dt_series.dt.tz_convert(source_tz)

    utc_dt = local_dt.dt.tz_convert(target_tz)

    utc_iso = utc_dt.dt.strftime("%Y-%m-%dT%H:%M:%SZ")
    epoch_seconds = pd.Series([t.timestamp() if pd.notnull(t) else np.nan for t in utc_dt], index=raw_dates.index)
    local_iso = local_dt.dt.strftime("%Y-%m-%dT%H:%M:%S%z")
    local_hour = local_dt.dt.hour
    local_day_of_week = local_dt.dt.dayofweek
    is_weekend = local_day_of_week >= 5

    return utc_iso, epoch_seconds, local_iso, local_hour, local_day_of_week, is_weekend


def generate_deterministic_record_id(
    created_date: str,
    latitude: float,
    longitude: float,
    complaint_type: str,
    source_index: int,
) -> str:
    """Generate a reproducible, deterministic unique identifier for each incident."""
    raw_string = f"{created_date}|{latitude:.6f}|{longitude:.6f}|{complaint_type}|{source_index}"
    digest = hashlib.sha256(raw_string.encode("utf-8")).hexdigest()[:12]
    return f"NYC311_{digest}_{source_index:05d}"
