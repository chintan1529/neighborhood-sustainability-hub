"""Duplicate-flag preservation and variant handling."""
from __future__ import annotations

from pathlib import Path

import pandas as pd

from research.temporal.experiment_core import variant_frame

PROJECT_ROOT = Path(__file__).resolve().parents[2]
CLEANED_CSV = PROJECT_ROOT / "research/data/nyc311/cleaned/nyc311_cleaned.csv"


def test_source_duplicate_flags_are_preserved_by_variant_filtering():
    df = pd.read_csv(CLEANED_CSV)
    assert len(df) == 10_000
    assert int(df["is_burst_duplicate"].sum()) == 232
    original_flags = df["is_burst_duplicate"].copy()

    excluded = variant_frame(df, "deduplicated")
    assert len(excluded) == 9_768
    assert not excluded["is_burst_duplicate"].any()
    # The source frame is untouched, and flags remain in the filtered frame.
    assert df["is_burst_duplicate"].equals(original_flags)
    assert "is_burst_duplicate" in excluded.columns

    retained = variant_frame(df, "all_records")
    assert len(retained) == 10_000
    assert int(retained["is_burst_duplicate"].sum()) == 232
    assert df["is_burst_duplicate"].equals(original_flags)


def test_unknown_variant_is_rejected():
    df = pd.DataFrame({"is_burst_duplicate": [True, False]})
    try:
        variant_frame(df, "random_split")
    except ValueError as exc:
        assert "Unknown data variant" in str(exc)
    else:
        raise AssertionError("Expected ValueError for an unknown variant.")
