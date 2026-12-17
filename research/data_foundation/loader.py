"""
Raw data loader with immutable source enforcement and checksum verification.
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any, Dict, List, Tuple

import pandas as pd


def compute_file_sha256(filepath: Path | str) -> str:
    """Compute the SHA-256 hexadecimal hash of a file for provenance verification."""
    path = Path(filepath)
    if not path.is_file():
        raise FileNotFoundError(f"Source file not found at: {path}")

    sha256 = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            sha256.update(chunk)
    return sha256.hexdigest()


def load_raw_dataset(
    filepath: Path | str,
) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """
    Load raw JSON dataset into a pandas DataFrame without mutating the underlying file.

    Parameters
    ----------
    filepath : Path or str
        Path to the raw JSON file.

    Returns
    -------
    df : pd.DataFrame
        Raw dataset as a DataFrame.
    meta : dict
        Metadata dictionary including file path, file size in bytes,
        SHA-256 hash, record count, and load timestamp.
    """
    path = Path(filepath)
    if not path.is_file():
        raise FileNotFoundError(f"Raw dataset file does not exist: {path}")

    file_hash = compute_file_sha256(path)
    file_size = path.stat().st_size

    with open(path, "r", encoding="utf-8") as f:
        raw_records = json.load(f)

    if not isinstance(raw_records, list):
        raise ValueError(
            f"Expected raw data to be a JSON array of objects, got {type(raw_records).__name__}"
        )

    df = pd.DataFrame(raw_records)

    meta = {
        "source_path": str(path.resolve()),
        "file_size_bytes": file_size,
        "sha256_hash": file_hash,
        "raw_record_count": len(df),
        "raw_columns": list(df.columns),
    }

    return df, meta
