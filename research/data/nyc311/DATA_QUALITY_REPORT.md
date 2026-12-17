# Data Quality & Integrity Report: NYC 311 Waste & Dumping Benchmark

## 1. Executive Summary & Audit Overview

- **Source Dataset**: `D:\NHS\research\data\nyc311\nyc311_raw.json`
- **Raw File Size**: `2,632,555 bytes`
- **Raw SHA-256 Checksum**: `991d3689419f7122f37d1681119139e851e76cd0fc384722858891bfbd3fc12c`
- **Raw Record Count**: `10,000`
- **Cleaned Valid Records**: `10,000` (`100.00%` retained)
- **Rejected Records**: `0` (`0.00%` rejected)
- **Exact Duplicates (All Fields)**: `0`
- **Spatio-Temporal Burst Duplicates (≤1h at same spot)**: `232` (`2.32%` flagged)
- **Unique 5-Decimal Locations**: `7,679`
- **Temporal Span**: `2026-03-20T11:11:42Z` to `2026-04-21T04:46:05Z` (`31.7 days`)

## 2. Rejection & Discard Log

**Zero records were rejected.** All 10,000 raw records contained valid coordinates within the NYC metropolitan bounding box and valid parseable timestamps.

## 3. Completeness & Missing Value Profile

Every column in the cleaned dataset was verified for missing or null values:

| Cleaned Column | Data Type | Null Count | Null % | Valid Count |
|---|---|---|---|---|
| `record_id` | `str` | 0 | 0.00% | 10,000 |
| `source_index` | `int64` | 0 | 0.00% | 10,000 |
| `complaint_type` | `str` | 0 | 0.00% | 10,000 |
| `descriptor` | `str` | 0 | 0.00% | 10,000 |
| `borough` | `str` | 0 | 0.00% | 10,000 |
| `status` | `str` | 0 | 0.00% | 10,000 |
| `latitude` | `float64` | 0 | 0.00% | 10,000 |
| `longitude` | `float64` | 0 | 0.00% | 10,000 |
| `created_at_utc` | `str` | 0 | 0.00% | 10,000 |
| `timestamp_utc` | `float64` | 0 | 0.00% | 10,000 |
| `created_at_local` | `str` | 0 | 0.00% | 10,000 |
| `local_hour` | `int64` | 0 | 0.00% | 10,000 |
| `local_day_of_week` | `int64` | 0 | 0.00% | 10,000 |
| `is_weekend` | `bool` | 0 | 0.00% | 10,000 |
| `is_burst_duplicate` | `bool` | 0 | 0.00% | 10,000 |
| `burst_group_id` | `str` | 9555 | 95.55% | 445 |
| `seconds_since_prev_at_loc` | `float64` | 7972 | 79.72% | 2,028 |

## 4. Complaint Category & Sub-Category Distribution

The raw municipal taxonomy has been preserved in its entirety without silent category collapse:

### 4.1 Primary Complaint Types

| Complaint Type | Count | % Share |
|---|---|---|
| **Dirty Condition** | 6,297 | 62.97% |
| **Illegal Dumping** | 3,397 | 33.97% |
| **Dumpster Complaint** | 185 | 1.85% |
| **Litter Basket Complaint** | 121 | 1.21% |

### 4.2 Descriptors (Detailed Waste Condition)

| Descriptor | Primary Complaint Type | Count | % Share |
|---|---|---|---|
| `Trash` | Dirty Condition | 5,618 | 56.18% |
| `Removal Request` | Illegal Dumping | 3,026 | 30.26% |
| `Chronic Dumping` | Illegal Dumping | 371 | 3.71% |
| `Dog Waste` | Dirty Condition | 277 | 2.77% |
| `Broken Glass` | Dirty Condition | 144 | 1.44% |
| `Dirt or Gravel` | Dirty Condition | 142 | 1.42% |
| `Overflowing` | Litter Basket Complaint | 93 | 0.93% |
| `Blocking Sidewalk or Street` | Dumpster Complaint | 88 | 0.88% |
| `Overflowing dumpster` | Dumpster Complaint | 82 | 0.82% |
| `Syringes` | Dirty Condition | 63 | 0.63% |
| `Debris from Car Accident` | Dirty Condition | 53 | 0.53% |
| `Misuse` | Litter Basket Complaint | 28 | 0.28% |
| `Small uncovered dumpster` | Dumpster Complaint | 15 | 0.15% |

## 5. Geographic & Spatial Distribution

### 5.1 Borough Breakdown

| Borough | Incident Count | % Share |
|---|---|---|
| **BROOKLYN** | 3,207 | 32.07% |
| **QUEENS** | 2,771 | 27.71% |
| **BRONX** | 1,816 | 18.16% |
| **MANHATTAN** | 1,500 | 15.00% |
| **STATEN ISLAND** | 704 | 7.04% |
| **UNSPECIFIED** | 2 | 0.02% |

### 5.2 Coordinate Statistics

| Coordinate Axis | Min | Mean | Median | Max | Std Dev |
|---|---|---|---|---|---|
| **Latitude (°N)** | `40.499673` | `40.724426` | `40.717004` | `40.912828` | `0.085020` |
| **Longitude (°W)** | `-74.249898` | `-73.924926` | `-73.925624` | `-73.705302` | `0.089112` |

## 6. Temporal Coverage & Periodicity

- **Earliest Incident (UTC)**: `2026-03-20T11:11:42Z`
- **Latest Incident (UTC)**: `2026-04-21T04:46:05Z`
- **Average Arrival Rate**: `13.13 reports / hour` (`315.2 reports / day`)
- **Weekday vs Weekend**: `75.2% Weekday` vs `24.8% Weekend`
- **Peak Incident Arrival Hour (Local NYC Time)**: `9:00` (`822 reports`)
- **Minimum Incident Arrival Hour (Local NYC Time)**: `2:00` (`48 reports`)

## 7. Duplicate & Burst Reporting Analysis

- **Exact Duplicates across all attributes**: `0`
- **Spatio-Temporal Burst Reports (≤1 hour window)**: `232` reports
- **Scientific Implication**: Civic complaints exhibit strong co-reporting behavior where adjacent residents submit independent reports for the exact same physical dumping event. These rows are explicitly flagged with `is_burst_duplicate=True` and grouped with `burst_group_id`, allowing researchers to toggle between raw volume and deduplicated physical incident events without silent data destruction.

## 8. Chronological Integrity & Leakage Prevention

- The cleaned dataset is **strictly sorted in ascending chronological order** by `timestamp_utc` and `source_index`.
- No random shuffling or future information was used during data processing.
- Data provenance from the raw Socrata API query is fully preserved.