"""
Data Dictionary generator for the cleaned NHS research dataset.
"""
from __future__ import annotations

from typing import List, Tuple


DATA_DICTIONARY_ENTRIES: List[Tuple[str, str, str, str, str]] = [
    (
        "record_id",
        "String",
        "Deterministic, reproducible unique incident identifier (NYC311_{hash}_{index}).",
        "Matches regex `NYC311_[a-f0-9]{12}_[0-9]{5}`",
        "Derived from SHA-256 hash of (created_at, lat, lon, complaint, source_index).",
    ),
    (
        "source_index",
        "Integer",
        "Original 0-indexed position of the record in the raw Socrata JSON download.",
        "0 to 9,999",
        "Preserves 1-to-1 traceability back to raw JSON array.",
    ),
    (
        "complaint_type",
        "String",
        "Official NYC 311 municipal complaint category.",
        "'Dirty Condition', 'Illegal Dumping', 'Dumpster Complaint', 'Litter Basket Complaint'",
        "Directly from NYC 311 `complaint_type` field.",
    ),
    (
        "descriptor",
        "String",
        "Specific condition reported by citizen (e.g. Trash, Removal Request, Chronic Dumping, Dog Waste).",
        "13 discrete condition descriptors",
        "Directly from NYC 311 `descriptor` field.",
    ),
    (
        "borough",
        "String",
        "NYC administrative borough of the incident.",
        "'BRONX', 'BROOKLYN', 'MANHATTAN', 'QUEENS', 'STATEN ISLAND', 'UNSPECIFIED'",
        "Directly from NYC 311 `borough` field (standardized uppercase).",
    ),
    (
        "status",
        "String",
        "Lifecycle status of the complaint at time of dataset fetch.",
        "'Closed', 'In Progress'",
        "Directly from NYC 311 `status` field.",
    ),
    (
        "latitude",
        "Float64",
        "WGS84 geographic latitude in decimal degrees, rounded to 6 decimal places (~0.11m precision).",
        "40.450000 to 40.950000 °N",
        "Parsed and rounded from NYC 311 `latitude` string.",
    ),
    (
        "longitude",
        "Float64",
        "WGS84 geographic longitude in decimal degrees, rounded to 6 decimal places (~0.11m precision).",
        "-74.300000 to -73.650000 °W",
        "Parsed and rounded from NYC 311 `longitude` string.",
    ),
    (
        "created_at_utc",
        "String (ISO-8601)",
        "Standardized UTC timestamp of incident creation.",
        "Format: YYYY-MM-DDTHH:MM:SSZ",
        "Converted from naive local Eastern Time to UTC.",
    ),
    (
        "timestamp_utc",
        "Float64",
        "Unix epoch timestamp (seconds since 1970-01-01T00:00:00Z).",
        "Float seconds (e.g. 1.774e9)",
        "Derived from UTC datetime for high-performance temporal splitting.",
    ),
    (
        "created_at_local",
        "String (ISO-8601 with offset)",
        "Preserved original local time with timezone offset (America/New_York).",
        "Format: YYYY-MM-DDTHH:MM:SS-04:00",
        "Timezone-localized original timestamp.",
    ),
    (
        "local_hour",
        "Integer",
        "Local hour of the day (0 to 23) in NYC Eastern Time.",
        "0 to 23",
        "Extracted from local timestamp for diurnal incident arrival modeling.",
    ),
    (
        "local_day_of_week",
        "Integer",
        "Local day of the week (0 = Monday, 6 = Sunday).",
        "0 to 6",
        "Extracted from local timestamp for day-of-week pattern modeling.",
    ),
    (
        "is_weekend",
        "Boolean",
        "Flag indicating whether report arrived on a Saturday or Sunday.",
        "True or False",
        "True if local_day_of_week in [5, 6].",
    ),
    (
        "is_burst_duplicate",
        "Boolean",
        "Flag indicating if this report arrived within 1 hour of another report at the exact same location with same complaint.",
        "True or False",
        "Computed by spatio-temporal burst detection algorithm.",
    ),
    (
        "burst_group_id",
        "String",
        "Identifier grouping co-located burst reports together.",
        "'' (empty) if not in burst, else 'BURST_00001' .. 'BURST_00232'",
        "Assigned by burst cluster identification.",
    ),
    (
        "seconds_since_prev_at_loc",
        "Float64",
        "Time delta in seconds since the immediately preceding complaint at this exact rounded coordinate.",
        "NaN if first report at location, else positive float",
        "Computed by group-wise time differencing.",
    ),
]


def generate_data_dictionary_markdown() -> str:
    """Generate Markdown Data Dictionary."""
    lines = [
        "# Data Dictionary: Cleaned NYC 311 Geospatial Waste Dataset",
        "",
        "This data dictionary defines every field in the cleaned dataset produced by Phase 1 of the NHS ML Research pipeline.",
        "",
        "| Column Name | Data Type | Description | Value Domain / Format | Provenance / Derivation |",
        "|---|---|---|---|---|",
    ]

    for col, dtype, desc, domain, prov in DATA_DICTIONARY_ENTRIES:
        lines.append(f"| **`{col}`** | `{dtype}` | {desc} | {domain} | {prov} |")

    lines.extend([
        "",
        "## Scientific Conventions",
        "- **Spatial Coordinates:** Expressed in the WGS84 geographic coordinate system (EPSG:4326).",
        "- **Temporal References:** All comparative modeling and chronological splits MUST use `created_at_utc` or `timestamp_utc` to ensure temporal causality.",
        "- **Local Temporal Dynamics:** Diurnal patterns and weekday seasonality should refer to `local_hour` and `is_weekend` to avoid UTC offset artifacts.",
        "- **Deduplication Usage:** Researchers wishing to analyze raw call volume should keep all records (`is_burst_duplicate in [True, False]`). Researchers modeling physical accumulation events may filter for primary incidents (`is_burst_duplicate == False`).",
    ])

    return "\n".join(lines)
