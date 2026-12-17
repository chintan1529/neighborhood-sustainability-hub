"""
Tests for research.data_foundation.cleaner
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

import pandas as pd
import pytest

from research.data_foundation.cleaner import clean_nyc311_dataset


def test_clean_nyc311_dataset_burst_detection():
    # 3 records:
    # 0: at location A at 10:00
    # 1: at location A at 10:30 (<= 1h delta -> burst duplicate)
    # 2: at location A at 12:00 (> 1h delta -> separate event)
    # 3: at location B at 10:15 (different location -> not burst)
    raw_records = pd.DataFrame([
        {
            "complaint_type": "Illegal Dumping",
            "descriptor": "Trash",
            "latitude": "40.712800",
            "longitude": "-74.006000",
            "created_date": "2026-04-20T10:00:00.000",
            "borough": "MANHATTAN",
            "status": "Closed",
        },
        {
            "complaint_type": "Illegal Dumping",
            "descriptor": "Trash",
            "latitude": "40.712800",
            "longitude": "-74.006000",
            "created_date": "2026-04-20T10:30:00.000",
            "borough": "MANHATTAN",
            "status": "Closed",
        },
        {
            "complaint_type": "Illegal Dumping",
            "descriptor": "Trash",
            "latitude": "40.712800",
            "longitude": "-74.006000",
            "created_date": "2026-04-20T12:00:00.000",
            "borough": "MANHATTAN",
            "status": "Closed",
        },
        {
            "complaint_type": "Illegal Dumping",
            "descriptor": "Trash",
            "latitude": "40.800000",
            "longitude": "-73.900000",
            "created_date": "2026-04-20T10:15:00.000",
            "borough": "BRONX",
            "status": "Closed",
        },
    ])

    clean_df, rejections_df, audit = clean_nyc311_dataset(raw_records)

    assert len(rejections_df) == 0
    assert len(clean_df) == 4

    # Verify chronological ordering
    assert clean_df["timestamp_utc"].is_monotonic_increasing

    # Record at 10:30 is a burst duplicate of the 10:00 report
    burst_flags = clean_df["is_burst_duplicate"].tolist()
    assert burst_flags.count(True) == 1
    burst_row = clean_df[clean_df["is_burst_duplicate"] == True].iloc[0]
    assert "10:30" in burst_row["created_at_local"]
    assert burst_row["burst_group_id"] != ""


def test_clean_nyc311_dataset_rejection():
    raw_records = pd.DataFrame([
        {
            "complaint_type": "Illegal Dumping",
            "descriptor": "Trash",
            "latitude": "99.0000",  # Out of bounds
            "longitude": "-74.006000",
            "created_date": "2026-04-20T10:00:00.000",
            "borough": "MANHATTAN",
            "status": "Closed",
        },
        {
            "complaint_type": "Dirty Condition",
            "descriptor": "Trash",
            "latitude": "40.712800",
            "longitude": "-74.006000",
            "created_date": "2026-04-20T10:00:00.000",
            "borough": "MANHATTAN",
            "status": "Closed",
        },
    ])

    clean_df, rejections_df, audit = clean_nyc311_dataset(raw_records)

    assert len(clean_df) == 1
    assert len(rejections_df) == 1
    assert audit["rejected_record_count"] == 1
    assert "COORDINATE_OUT_OF_BOUNDS" in rejections_df["_rejection_reasons"].iloc[0]
