"""
Tests for research.data_foundation.normalizer
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

import pandas as pd
import pytest

from research.data_foundation.normalizer import (
    generate_deterministic_record_id,
    normalize_timestamps,
)


def test_normalize_timestamps_utc_conversion():
    # NYC in April is EDT (UTC-4)
    # 2026-04-21 00:46:05 EDT -> 2026-04-21 04:46:05 UTC
    raw_dates = pd.Series(["2026-04-21T00:46:05.000"])

    utc_iso, epoch_sec, local_iso, local_hour, local_dow, is_weekend = normalize_timestamps(raw_dates)

    assert utc_iso.iloc[0] == "2026-04-21T04:46:05Z"
    assert local_hour.iloc[0] == 0
    assert local_dow.iloc[0] == 1  # 2026-04-21 is Tuesday (0=Mon, 1=Tue)
    assert is_weekend.iloc[0] == False
    assert "-0400" in local_iso.iloc[0] or "-04:00" in local_iso.iloc[0]


def test_generate_deterministic_record_id():
    id1 = generate_deterministic_record_id(
        created_date="2026-04-21T04:46:05Z",
        latitude=40.831527,
        longitude=-73.928863,
        complaint_type="Dirty Condition",
        source_index=0,
    )
    id2 = generate_deterministic_record_id(
        created_date="2026-04-21T04:46:05Z",
        latitude=40.831527,
        longitude=-73.928863,
        complaint_type="Dirty Condition",
        source_index=0,
    )
    assert id1 == id2
    assert id1.startswith("NYC311_")
    assert id1.endswith("_00000")
