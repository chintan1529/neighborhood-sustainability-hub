"""
End-to-end tests for the complete Phase 1 pipeline.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))

import pytest

from research.data_foundation.loader import compute_file_sha256
from research.data_foundation.run_pipeline import run_data_foundation_pipeline

PROJECT_ROOT = Path(__file__).resolve().parents[2]
REAL_DOCS_DIR = PROJECT_ROOT / "research" / "data" / "nyc311"
DOC_NAMES = ("DATA_DICTIONARY.md", "DATA_QUALITY_REPORT.md", "PROVENANCE.md")


def test_pipeline_e2e_execution(tmp_path: Path):
    raw_file = tmp_path / "raw.json"
    sample_records = [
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
            "complaint_type": "Dirty Condition",
            "descriptor": "Trash",
            "latitude": "40.800000",
            "longitude": "-73.900000",
            "created_date": "2026-04-20T11:00:00.000",
            "borough": "BRONX",
            "status": "Closed",
        },
    ]
    raw_file.write_text(json.dumps(sample_records), encoding="utf-8")
    initial_sha = compute_file_sha256(raw_file)

    out_dir = tmp_path / "cleaned"
    docs_dir = tmp_path / "docs"
    real_docs = {name: REAL_DOCS_DIR / name for name in DOC_NAMES}
    real_doc_hashes = {
        name: compute_file_sha256(path)
        for name, path in real_docs.items()
        if path.is_file()
    }

    run_data_foundation_pipeline(
        raw_path=raw_file,
        output_dir=out_dir,
        docs_dir=docs_dir,
    )

    # Immutability check: raw file hash must be identical
    assert compute_file_sha256(raw_file) == initial_sha

    # Isolation regression: the pipeline must not rewrite the real Phase 1
    # documentation with this 2-record synthetic fixture.
    for name, before in real_doc_hashes.items():
        assert compute_file_sha256(real_docs[name]) == before, (
            f"E2E test modified real research artefact {name}"
        )

    for name in DOC_NAMES:
        assert (docs_dir / name).is_file()

    # Artifact generation checks
    csv_file = out_dir / "nyc311_cleaned.csv"
    json_file = out_dir / "nyc311_cleaned.json"
    meta_file = out_dir / "metadata.json"

    assert csv_file.is_file()
    assert json_file.is_file()
    assert meta_file.is_file()

    meta = json.loads(meta_file.read_text(encoding="utf-8"))
    assert meta["raw_source"]["record_count"] == 2
    assert meta["cleaning_audit"]["valid_record_count"] == 2
