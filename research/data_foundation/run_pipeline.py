"""
Execution script for Phase 1 Data Foundation pipeline.
Run directly via:
    python -m research.data_foundation.run_pipeline
or
    python research/data_foundation/run_pipeline.py
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

# Add project root to path
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from research.data_foundation.cleaner import clean_nyc311_dataset
from research.data_foundation.data_dictionary import generate_data_dictionary_markdown
from research.data_foundation.loader import load_raw_dataset
from research.data_foundation.provenance import (
    generate_provenance_markdown,
    write_metadata_json,
)
from research.data_foundation.quality_report import generate_data_quality_report


def run_data_foundation_pipeline(
    raw_path: Path | None = None,
    output_dir: Path | None = None,
    docs_dir: Path | None = None,
) -> None:
    """Run the complete Phase 1 Data Foundation pipeline.

    ``docs_dir`` is where the generated documentation artefacts are written.
    It defaults to the repository research data directory so the documented
    command keeps its existing behaviour, but tests can point it at a temporary
    directory to avoid overwriting the real Phase 1 artefacts.
    """
    if raw_path is None:
        raw_path = PROJECT_ROOT / "research" / "data" / "nyc311" / "nyc311_raw.json"

    if output_dir is None:
        output_dir = PROJECT_ROOT / "research" / "data" / "nyc311" / "cleaned"

    if docs_dir is None:
        docs_dir = PROJECT_ROOT / "research" / "data" / "nyc311"

    output_dir.mkdir(parents=True, exist_ok=True)
    docs_dir.mkdir(parents=True, exist_ok=True)
    doc_dir = docs_dir

    print("================================================================================")
    print("           NHS ML RESEARCH — PHASE 1: DATA FOUNDATION PIPELINE                 ")
    print("================================================================================")
    print(f"Loading raw dataset from: {raw_path}")

    # 1. Load raw data with SHA-256 verification
    raw_df, meta = load_raw_dataset(raw_path)
    print(f"Raw records loaded: {len(raw_df):,}")
    print(f"SHA-256 Checksum:   {meta['sha256_hash']}")

    # 2. Clean and validate dataset
    print("\nExecuting validation, normalization, and duplicate detection...")
    cleaned_df, rejections_df, audit = clean_nyc311_dataset(raw_df)

    print(f"Validation complete: {audit['valid_record_count']:,} valid, {audit['rejected_record_count']} rejected.")
    print(f"Spatio-temporal burst duplicates flagged (<=1h): {audit['burst_duplicate_count']:,}")
    print(f"Unique incident locations: {audit['unique_locations_5dec']:,}")
    print(f"UTC Timespan: {audit['earliest_timestamp_utc']} to {audit['latest_timestamp_utc']} ({audit['timespan_days']} days)")

    # 3. Export cleaned dataset (CSV and JSON)
    csv_path = output_dir / "nyc311_cleaned.csv"
    json_path = output_dir / "nyc311_cleaned.json"

    print(f"\nExporting cleaned dataset to:\n  - {csv_path}\n  - {json_path}")
    cleaned_df.to_csv(csv_path, index=False)
    cleaned_df.to_json(json_path, orient="records", indent=2)

    if len(rejections_df) > 0:
        rejections_path = output_dir / "nyc311_rejections.csv"
        rejections_df.to_csv(rejections_path, index=False)
        print(f"  - {rejections_path} ({len(rejections_df)} rows)")

    # 4. Generate metadata.json
    metadata_path = output_dir / "metadata.json"
    write_metadata_json(metadata_path, meta, audit)
    print(f"Exported metadata to: {metadata_path}")

    # 5. Generate Documentation deliverables
    data_dict_path = doc_dir / "DATA_DICTIONARY.md"
    quality_report_path = doc_dir / "DATA_QUALITY_REPORT.md"
    provenance_path = doc_dir / "PROVENANCE.md"

    with open(data_dict_path, "w", encoding="utf-8") as f:
        f.write(generate_data_dictionary_markdown())
    print(f"Exported Data Dictionary to: {data_dict_path}")

    with open(quality_report_path, "w", encoding="utf-8") as f:
        f.write(generate_data_quality_report(cleaned_df, rejections_df, audit, meta))
    print(f"Exported Quality Report to:  {quality_report_path}")

    with open(provenance_path, "w", encoding="utf-8") as f:
        f.write(generate_provenance_markdown(meta, audit))
    print(f"Exported Provenance to:      {provenance_path}")

    print("\n================================================================================")
    print("PHASE 1 EXECUTION COMPLETE: Data foundation successfully established.")
    print("================================================================================")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run Phase 1 Data Foundation Pipeline")
    parser.add_argument("--raw-path", type=Path, default=None, help="Path to raw JSON dataset")
    parser.add_argument("--output-dir", type=Path, default=None, help="Output directory for cleaned data")
    parser.add_argument("--docs-dir", type=Path, default=None, help="Output directory for generated documentation")
    args = parser.parse_args()

    run_data_foundation_pipeline(
        raw_path=args.raw_path,
        output_dir=args.output_dir,
        docs_dir=args.docs_dir,
    )
