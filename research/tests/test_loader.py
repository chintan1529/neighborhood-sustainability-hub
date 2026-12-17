"""
Tests for research.data_foundation.loader
"""
import hashlib
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

import pytest
import pandas as pd

from research.data_foundation.loader import compute_file_sha256, load_raw_dataset


def test_compute_file_sha256(tmp_path: Path):
    test_file = tmp_path / "test.txt"
    content = b"Neighborhood Sustainability Hub 2026"
    test_file.write_bytes(content)

    expected_hash = hashlib.sha256(content).hexdigest()
    actual_hash = compute_file_sha256(test_file)
    assert actual_hash == expected_hash


def test_compute_file_sha256_missing_file():
    with pytest.raises(FileNotFoundError):
        compute_file_sha256("non_existent_file_xyz_123.json")


def test_load_raw_dataset(tmp_path: Path):
    test_json = tmp_path / "sample.json"
    sample_records = [
        {"complaint_type": "Illegal Dumping", "latitude": "40.7128", "longitude": "-74.0060"},
        {"complaint_type": "Dirty Condition", "latitude": "40.7306", "longitude": "-73.9352"},
    ]
    test_json.write_text(json.dumps(sample_records), encoding="utf-8")

    df, meta = load_raw_dataset(test_json)
    assert isinstance(df, pd.DataFrame)
    assert len(df) == 2
    assert meta["raw_record_count"] == 2
    assert "sha256_hash" in meta
    assert meta["file_size_bytes"] == test_json.stat().st_size


def test_load_raw_dataset_invalid_json_type(tmp_path: Path):
    test_json = tmp_path / "not_array.json"
    test_json.write_text(json.dumps({"error": "not a list"}), encoding="utf-8")

    with pytest.raises(ValueError, match="JSON array"):
        load_raw_dataset(test_json)
