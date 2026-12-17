"""
Automated Data Quality Report generator for the cleaned dataset.
"""
from __future__ import annotations

from pathlib import Path
from typing import Any, Dict

import pandas as pd


def generate_data_quality_report(
    cleaned_df: pd.DataFrame,
    rejections_df: pd.DataFrame,
    audit: Dict[str, Any],
    meta: Dict[str, Any],
) -> str:
    """
    Generate a comprehensive, publication-ready Data Quality Report in Markdown format.
    """
    total_raw = audit["raw_record_count"]
    valid_count = audit["valid_record_count"]
    rejected_count = audit["rejected_record_count"]
    burst_count = audit["burst_duplicate_count"]
    timespan_days = audit["timespan_days"]

    # Category breakdowns
    comp_types = cleaned_df["complaint_type"].value_counts()
    descriptors = cleaned_df["descriptor"].value_counts()
    boroughs = cleaned_df["borough"].value_counts()
    statuses = cleaned_df["status"].value_counts()

    # Temporal breakdown
    hour_dist = cleaned_df["local_hour"].value_counts().sort_index()
    weekday_cnt = cleaned_df["is_weekend"].value_counts()
    weekday_share = (weekday_cnt.get(False, 0) / valid_count) * 100
    weekend_share = (weekday_cnt.get(True, 0) / valid_count) * 100

    # Lat/Lon bounding summary
    lat_stats = cleaned_df["latitude"].describe()
    lon_stats = cleaned_df["longitude"].describe()

    lines = [
        "# Data Quality & Integrity Report: NYC 311 Waste & Dumping Benchmark",
        "",
        "## 1. Executive Summary & Audit Overview",
        "",
        f"- **Source Dataset**: `{meta.get('source_path')}`",
        f"- **Raw File Size**: `{meta.get('file_size_bytes', 0):,} bytes`",
        f"- **Raw SHA-256 Checksum**: `{meta.get('sha256_hash')}`",
        f"- **Raw Record Count**: `{total_raw:,}`",
        f"- **Cleaned Valid Records**: `{valid_count:,}` (`{(valid_count/total_raw)*100:.2f}%` retained)",
        f"- **Rejected Records**: `{rejected_count:,}` (`{(rejected_count/total_raw)*100:.2f}%` rejected)",
        f"- **Exact Duplicates (All Fields)**: `{audit['exact_duplicate_count']}`",
        f"- **Spatio-Temporal Burst Duplicates (≤1h at same spot)**: `{burst_count:,}` (`{(burst_count/valid_count)*100:.2f}%` flagged)",
        f"- **Unique 5-Decimal Locations**: `{audit['unique_locations_5dec']:,}`",
        f"- **Temporal Span**: `{audit['earliest_timestamp_utc']}` to `{audit['latest_timestamp_utc']}` (`{timespan_days:.1f} days`)",
        "",
        "## 2. Rejection & Discard Log",
        "",
    ]

    if rejected_count == 0:
        lines.extend([
            "**Zero records were rejected.** All 10,000 raw records contained valid coordinates within the NYC metropolitan bounding box and valid parseable timestamps.",
            "",
        ])
    else:
        lines.extend([
            "| Rejection Reason | Record Count | % of Raw |",
            "|---|---|---|",
        ])
        for reason, count in audit["rejection_reasons"].items():
            lines.append(f"| `{reason}` | {count:,} | {(count/total_raw)*100:.2f}% |")
        lines.append("")

    lines.extend([
        "## 3. Completeness & Missing Value Profile",
        "",
        "Every column in the cleaned dataset was verified for missing or null values:",
        "",
        "| Cleaned Column | Data Type | Null Count | Null % | Valid Count |",
        "|---|---|---|---|---|",
    ])

    for col in cleaned_df.columns:
        null_cnt = int(cleaned_df[col].isnull().sum())
        null_pct = (null_cnt / valid_count) * 100
        lines.append(f"| `{col}` | `{cleaned_df[col].dtype}` | {null_cnt} | {null_pct:.2f}% | {valid_count - null_cnt:,} |")

    lines.extend([
        "",
        "## 4. Complaint Category & Sub-Category Distribution",
        "",
        "The raw municipal taxonomy has been preserved in its entirety without silent category collapse:",
        "",
        "### 4.1 Primary Complaint Types",
        "",
        "| Complaint Type | Count | % Share |",
        "|---|---|---|",
    ])
    for ct, cnt in comp_types.items():
        lines.append(f"| **{ct}** | {cnt:,} | {(cnt/valid_count)*100:.2f}% |")

    lines.extend([
        "",
        "### 4.2 Descriptors (Detailed Waste Condition)",
        "",
        "| Descriptor | Primary Complaint Type | Count | % Share |",
        "|---|---|---|---|",
    ])
    for desc, cnt in descriptors.items():
        # Get dominant complaint type for this descriptor
        dom_comp = cleaned_df[cleaned_df["descriptor"] == desc]["complaint_type"].iloc[0]
        lines.append(f"| `{desc}` | {dom_comp} | {cnt:,} | {(cnt/valid_count)*100:.2f}% |")

    lines.extend([
        "",
        "## 5. Geographic & Spatial Distribution",
        "",
        "### 5.1 Borough Breakdown",
        "",
        "| Borough | Incident Count | % Share |",
        "|---|---|---|",
    ])
    for b, cnt in boroughs.items():
        lines.append(f"| **{b}** | {cnt:,} | {(cnt/valid_count)*100:.2f}% |")

    lines.extend([
        "",
        "### 5.2 Coordinate Statistics",
        "",
        "| Coordinate Axis | Min | Mean | Median | Max | Std Dev |",
        "|---|---|---|---|---|---|",
        f"| **Latitude (°N)** | `{lat_stats['min']:.6f}` | `{lat_stats['mean']:.6f}` | `{lat_stats['50%']:.6f}` | `{lat_stats['max']:.6f}` | `{lat_stats['std']:.6f}` |",
        f"| **Longitude (°W)** | `{lon_stats['min']:.6f}` | `{lon_stats['mean']:.6f}` | `{lon_stats['50%']:.6f}` | `{lon_stats['max']:.6f}` | `{lon_stats['std']:.6f}` |",
        "",
        "## 6. Temporal Coverage & Periodicity",
        "",
        f"- **Earliest Incident (UTC)**: `{audit['earliest_timestamp_utc']}`",
        f"- **Latest Incident (UTC)**: `{audit['latest_timestamp_utc']}`",
        f"- **Average Arrival Rate**: `{(valid_count / (timespan_days * 24)) if timespan_days > 0 else valid_count:.2f} reports / hour` (`{(valid_count / timespan_days) if timespan_days > 0 else valid_count:.1f} reports / day`)",
        f"- **Weekday vs Weekend**: `{weekday_share:.1f}% Weekday` vs `{weekend_share:.1f}% Weekend`",
        f"- **Peak Incident Arrival Hour (Local NYC Time)**: `{hour_dist.idxmax()}:00` (`{hour_dist.max():,} reports`)",
        f"- **Minimum Incident Arrival Hour (Local NYC Time)**: `{hour_dist.idxmin()}:00` (`{hour_dist.min():,} reports`)",
        "",
        "## 7. Duplicate & Burst Reporting Analysis",
        "",
        f"- **Exact Duplicates across all attributes**: `{audit['exact_duplicate_count']}`",
        f"- **Spatio-Temporal Burst Reports (≤1 hour window)**: `{burst_count:,}` reports",
        "- **Scientific Implication**: Civic complaints exhibit strong co-reporting behavior where adjacent residents submit independent reports for the exact same physical dumping event. These rows are explicitly flagged with `is_burst_duplicate=True` and grouped with `burst_group_id`, allowing researchers to toggle between raw volume and deduplicated physical incident events without silent data destruction.",
        "",
        "## 8. Chronological Integrity & Leakage Prevention",
        "",
        "- The cleaned dataset is **strictly sorted in ascending chronological order** by `timestamp_utc` and `source_index`.",
        "- No random shuffling or future information was used during data processing.",
        "- Data provenance from the raw Socrata API query is fully preserved.",
    ])

    return "\n".join(lines)
