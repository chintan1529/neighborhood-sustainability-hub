"""
Dataset Provenance and scientific integrity documentation generator.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict


def generate_provenance_markdown(
    meta: Dict[str, Any],
    audit: Dict[str, Any],
) -> str:
    """Generate Markdown Provenance Statement."""
    lines = [
        "# Dataset Provenance & Integrity Statement",
        "",
        "## 1. Source Identification",
        "",
        "- **Primary Dataset**: NYC 311 Service Requests from 2020 to Present",
        "- **Publisher**: City of New York (Department of Information Technology and Telecommunications / Department of Sanitation)",
        "- **Portal**: [NYC Open Data](https://data.cityofnewyork.us/Social-Services/311-Service-Requests-from-2020-to-Present/erm2-nwe9)",
        "- **API Endpoint**: `https://data.cityofnewyork.us/resource/erm2-nwe9.json`",
        "- **Query Filter**: `complaint_type in ('Dirty Condition', 'Illegal Dumping', 'Sanitation Condition', 'Overflowing Litter Baskets') AND latitude IS NOT NULL`",
        "- **License**: Public Domain ([NYC Open Data Terms of Use](https://www.nyc.gov/home/terms-of-use.page))",
        "",
        "## 2. Integrity & Cryptographic Provenance",
        "",
        f"- **Raw Source File**: `{meta.get('source_path')}`",
        f"- **Raw File Size**: `{meta.get('file_size_bytes', 0):,} bytes`",
        f"- **Raw SHA-256 Hash**: `{meta.get('sha256_hash')}`",
        f"- **Raw Records Extracted**: `{audit.get('raw_record_count', 0):,}`",
        f"- **Cleaned Records Produced**: `{audit.get('valid_record_count', 0):,}`",
        "- **Immutability Guarantee**: The raw source file `nyc311_raw.json` remains strictly untouched. Preprocessing outputs are written to dedicated `cleaned/` artifacts.",
        "",
        "## 3. Scientific Disclaimers & Geographic Domain Boundaries",
        "",
        "> [!IMPORTANT]",
        "> **Geographic Domain Boundary Disclaimer:**",
        "> This dataset strictly reflects municipal service requests in New York City, USA, across the five boroughs (Brooklyn, Queens, Bronx, Manhattan, Staten Island).",
        "> It **is NOT representative of Chennai, Bangalore, or any Indian municipal jurisdiction**.",
        "> Operating assumptions, waste collection infrastructure, civic reporting habits, and physical waste compositions differ fundamentally across geographies.",
        "> This dataset serves exclusively as a **methodological benchmark** for comparing spatial aggregation algorithms (Grid vs. DBSCAN vs. KDE) and temporal prioritization models (Frequency vs. Recency+Frequency) on real-world event arrival processes.",
        "",
        "## 4. Reporting Bias Disclaimer",
        "",
        "- 311 complaints reflect citizen reporting propensity and civic trust rather than objective ground-truth waste tonnage.",
        "- Wealthier and commercially denser neighborhoods frequently generate disproportionate complaint volumes per capita.",
        "- Models evaluated on this data benchmark the system's ability to prioritize incoming citizen complaints, not absolute environmental pollution.",
    ]

    return "\n".join(lines)


def write_metadata_json(
    output_path: Path | str,
    meta: Dict[str, Any],
    audit: Dict[str, Any],
) -> None:
    """Write standardized JSON metadata artifact."""
    payload = {
        "dataset_name": "NYC 311 Sanitation & Dumping Cleaned Benchmark",
        "version": "1.0.0",
        "raw_source": {
            "path": meta.get("source_path"),
            "sha256": meta.get("sha256_hash"),
            "file_size_bytes": meta.get("file_size_bytes"),
            "record_count": meta.get("raw_record_count"),
        },
        "cleaning_audit": audit,
        "geographic_domain": {
            "city": "New York City",
            "state": "New York",
            "country": "United States",
            "bounding_box": {
                "min_latitude": 40.45,
                "max_latitude": 40.95,
                "min_longitude": -74.30,
                "max_longitude": -73.65,
            },
        },
        "temporal_domain": {
            "earliest_utc": audit.get("earliest_timestamp_utc"),
            "latest_utc": audit.get("latest_timestamp_utc"),
            "timespan_days": audit.get("timespan_days"),
            "source_timezone": "America/New_York",
            "standard_timezone": "UTC",
        },
    }

    path = Path(output_path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)
