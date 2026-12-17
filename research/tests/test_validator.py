"""
Tests for research.data_foundation.validator
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

import pandas as pd
import pytest

from research.data_foundation.config import NYC_BOUNDING_BOX, BoundingBox
from research.data_foundation.validator import (
    validate_coordinates,
    validate_schema,
    validate_timestamps,
    ValidationResult,
)


def test_validate_schema_valid():
    df = pd.DataFrame(columns=[
        "complaint_type", "descriptor", "latitude", "longitude",
        "created_date", "borough", "status"
    ])
    missing = validate_schema(df)
    assert len(missing) == 0


def test_validate_schema_missing_columns():
    df = pd.DataFrame(columns=["complaint_type", "latitude"])
    missing = validate_schema(df)
    assert "longitude" in missing
    assert "created_date" in missing


def test_validate_coordinates():
    df = pd.DataFrame({
        "latitude": ["40.7128", "45.0000", "invalid", None],
        "longitude": ["-74.0060", "-73.9352", "-73.9352", "-73.9352"],
    })

    lat_num, lon_num, mask = validate_coordinates(df, bbox=NYC_BOUNDING_BOX)

    assert mask.iloc[0] == True   # Within NYC
    assert mask.iloc[1] == False  # Lat 45.0 is out of NYC bounds
    assert mask.iloc[2] == False  # Non-numeric
    assert mask.iloc[3] == False  # Null


def test_validate_timestamps():
    df = pd.DataFrame({
        "created_date": [
            "2026-04-21T00:46:05.000",
            "not-a-date",
            None,
        ]
    })
    parsed, mask = validate_timestamps(df)
    assert mask.iloc[0] == True
    assert mask.iloc[1] == False
    assert mask.iloc[2] == False


def test_validation_result_aggregation():
    res = ValidationResult(total_records=5)
    assert res.valid_count == 5
    assert res.rejected_count == 0

    res.add_rejection(1, "MISSING_COORDINATE")
    res.add_rejection(3, "OUT_OF_BOUNDS")
    res.add_rejection(3, "INVALID_TIMESTAMP")

    assert res.valid_count == 3
    assert res.rejected_count == 2
    summary = res.summarize_rejections()
    assert summary["MISSING_COORDINATE"] == 1
    assert summary["OUT_OF_BOUNDS"] == 1
    assert summary["INVALID_TIMESTAMP"] == 1
