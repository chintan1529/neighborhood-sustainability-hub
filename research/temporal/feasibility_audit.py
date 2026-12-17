"""
Phase 3 Feasibility Audit
=========================
Reproducible audit of the cleaned NYC 311 benchmark and the Phase 2 500 m
evaluation tessellation before any temporal scoring model is implemented.

The audit answers the questions required for the Phase 3 feasibility report:

- exact temporal coverage and daily report volumes;
- report-count distribution over the fixed 500 m tessellation;
- burst-duplicate counts and the effect of excluding flagged duplicates;
- number of future incident-positive cells under candidate observation
  windows and prediction horizons;
- whether enough non-overlapping chronological windows exist for
  validation and final testing;
- preliminary persistence/recency diagnostics that indicate whether a
  temporal evaluation is meaningful at all.

The module deliberately contains no frequency/recency scorer, no ranking
metric, and no model-fitting code.  Those belong to Stage 2 and must not be
selected before this audit has been reviewed.

Usage
-----
    python research/temporal/feasibility_audit.py
    python -m research.temporal.feasibility_audit

Outputs
-------
    research/results/temporal/feasibility/feasibility_summary.json
    research/results/temporal/feasibility/daily_counts.csv
    research/results/temporal/feasibility/cell_counts.csv
    research/results/temporal/feasibility/candidate_windows.csv
    research/results/temporal/feasibility/primary_windows.csv
    research/results/temporal/feasibility/frequency_strata.csv
    research/results/temporal/feasibility/recency_by_frequency_stratum.csv
"""
from __future__ import annotations

import argparse
import json
import math
import sys
from pathlib import Path
from typing import Any, Dict, Iterable, List, Sequence, Tuple

import numpy as np
import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from research.spatial.coordinate_transform import add_utm_coordinates
from research.spatial.grid_aggregator import MetricGridAggregator

UTC = "UTC"
CLEANED_CSV = PROJECT_ROOT / "research/data/nyc311/cleaned/nyc311_cleaned.csv"
PHASE2_TESSELLATION_CSV = (
    PROJECT_ROOT / "research/results/spatial/unified_tessellation_scores.csv"
)
DEFAULT_OUTPUT_DIR = PROJECT_ROOT / "research/results/temporal/feasibility"

# Candidate temporal configurations.  These are audit candidates, not the
# final design; the report selects a primary design from the measured results.
OBSERVATION_WINDOWS_DAYS = (7, 10, 14, 21)
PREDICTION_HORIZONS_DAYS = (1, 2, 3, 7)

# Proposed primary design evaluated in detail by this audit.
PRIMARY_OBSERVATION_DAYS = 14
PRIMARY_HORIZON_DAYS = 2
PRIMARY_ORIGINS = tuple(
    pd.Timestamp(f"2026-04-{day:02d}", tz=UTC) for day in (4, 6, 8, 10, 12, 14, 16, 18)
)
PRIMARY_VALIDATION_ORIGINS = PRIMARY_ORIGINS[:4]
PRIMARY_TEST_ORIGINS = PRIMARY_ORIGINS[4:]

# Frequency strata used for the conditional recency diagnostic.  Equal-sized
# quartiles are unusable because many cells share the same low integer count.
FREQUENCY_BINS = (1, 2, 3, 5, 10, 20, np.inf)
FREQUENCY_LABELS = ("1", "2", "3-4", "5-9", "10-19", "20+")

RECENCY_DAYS = (1, 2, 3, 7, 14)


# ---------------------------------------------------------------------------
# Data loading and spatial alignment
# ---------------------------------------------------------------------------
def _display_path(path: Path | str) -> str:
    """Return a project-relative path when possible, for portable provenance."""
    resolved = Path(path).resolve()
    try:
        return resolved.relative_to(PROJECT_ROOT).as_posix()
    except ValueError:
        return resolved.as_posix()


def _native(value: Any) -> Any:
    """Convert numpy/pandas scalar types into JSON-serialisable Python values."""
    if value is None:
        return None
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating, float)):
        value = float(value)
        return None if math.isnan(value) or math.isinf(value) else value
    if isinstance(value, (np.bool_,)):
        return bool(value)
    if isinstance(value, (pd.Timestamp,)):
        return value.isoformat()
    if isinstance(value, dict):
        return {str(k): _native(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_native(v) for v in value]
    return value


def load_phase2_tessellation(
    path: Path | str = PHASE2_TESSELLATION_CSV,
) -> Tuple[pd.DataFrame, Tuple[float, float, float, float], float]:
    """
    Load the Phase 2 unified 500 m tessellation and recover its exact bounds.

    The tessellation is treated as immutable.  Reusing the saved Phase 2
    output is important: refitting bounds from a filtered temporal subset
    would change cell identities and break comparability with Phase 2.
    """
    path = Path(path)
    if not path.is_file():
        raise FileNotFoundError(
            f"Phase 2 tessellation not found at {path}. Run Phase 2 before Phase 3."
        )

    tess = pd.read_csv(path)
    required = {
        "cell_id",
        "col_idx",
        "row_idx",
        "utm_min_x",
        "utm_min_y",
        "utm_max_x",
        "utm_max_y",
        "count",
    }
    missing = required.difference(tess.columns)
    if missing:
        raise ValueError(f"Phase 2 tessellation is missing columns: {sorted(missing)}")
    if tess["cell_id"].duplicated().any():
        raise ValueError("Phase 2 tessellation contains duplicate cell_id values.")

    width = (tess["utm_max_x"] - tess["utm_min_x"]).round(6).unique()
    height = (tess["utm_max_y"] - tess["utm_min_y"]).round(6).unique()
    if len(width) != 1 or len(height) != 1 or not np.isclose(width[0], height[0]):
        raise ValueError(f"Tessellation is not a square metric grid: {width}, {height}")

    resolution_m = float(width[0])
    bounds = (
        float(tess["utm_min_x"].min()),
        float(tess["utm_min_y"].min()),
        float(tess["utm_max_x"].max()),
        float(tess["utm_max_y"].max()),
    )
    n_cols = int(tess["col_idx"].nunique())
    n_rows = int(tess["row_idx"].nunique())
    if n_cols * n_rows != len(tess):
        raise ValueError(
            f"Tessellation is not rectangular: {n_cols} x {n_rows} != {len(tess)}"
        )

    return tess.sort_values("cell_id").reset_index(drop=True), bounds, resolution_m


def load_cleaned_dataset(
    path: Path | str = CLEANED_CSV,
    tessellation_path: Path | str = PHASE2_TESSELLATION_CSV,
) -> Tuple[pd.DataFrame, List[str], pd.DataFrame]:
    """
    Load the cleaned benchmark, parse UTC timestamps, and attach the exact
    Phase 2 500 m cell assignment to every record.
    """
    path = Path(path)
    if not path.is_file():
        raise FileNotFoundError(f"Cleaned dataset not found at {path}")

    df = pd.read_csv(path)
    required = {
        "created_at_utc",
        "timestamp_utc",
        "latitude",
        "longitude",
        "is_burst_duplicate",
        "burst_group_id",
    }
    missing = required.difference(df.columns)
    if missing:
        raise ValueError(f"Cleaned dataset is missing columns: {sorted(missing)}")

    if df["created_at_utc"].isna().any():
        raise ValueError("created_at_utc contains missing values.")
    if not df["is_burst_duplicate"].isin([True, False]).all():
        raise ValueError("is_burst_duplicate must be boolean.")

    df = df.copy()
    df["dt"] = pd.to_datetime(df["created_at_utc"], utc=True)
    epoch_from_dt = (
        df["dt"] - pd.Timestamp("1970-01-01", tz=UTC)
    ).dt.total_seconds()
    if not np.allclose(epoch_from_dt.values, df["timestamp_utc"].values, atol=1.0):
        raise ValueError("timestamp_utc and created_at_utc are inconsistent.")

    tess, bounds, resolution_m = load_phase2_tessellation(tessellation_path)
    cells = tess["cell_id"].tolist()

    df = add_utm_coordinates(df, lat_col="latitude", lon_col="longitude")
    aggregator = MetricGridAggregator(
        resolution_m=resolution_m,
        bounds_utm=bounds,
        padding_m=0.0,
    )
    grid_summary, assignments = aggregator.aggregate(
        df,
        utm_x_col="utm_x",
        utm_y_col="utm_y",
        include_empty_cells=True,
    )
    df["cell_id"] = assignments.reindex(df.index).values

    # Verify that the reconstructed grid is identical to the saved Phase 2
    # tessellation, not merely similar.
    if len(grid_summary) != len(tess):
        raise ValueError(
            f"Reconstructed tessellation has {len(grid_summary)} cells; "
            f"Phase 2 saved {len(tess)}."
        )
    reconstructed = grid_summary.set_index("cell_id")["count"].sort_index()
    saved = tess.set_index("cell_id")["count"].sort_index()
    if not reconstructed.index.equals(saved.index):
        raise ValueError("Reconstructed cell identifiers do not match Phase 2.")
    if not np.array_equal(reconstructed.values, saved.values):
        raise ValueError("Reconstructed cell counts do not match Phase 2.")

    if set(df["cell_id"].unique()).difference(cells):
        raise ValueError("At least one record was assigned outside the Phase 2 grid.")
    if len(df) != int(tess["count"].sum()):
        raise ValueError("Record count does not equal the Phase 2 count total.")

    return df, cells, tess


# ---------------------------------------------------------------------------
# Basic audit tables
# ---------------------------------------------------------------------------
def cell_count_distribution(counts: pd.Series) -> Dict[str, Any]:
    """Summarise zero/one/multiple-report cells over the fixed tessellation."""
    n = int(len(counts))
    zero = int((counts == 0).sum())
    one = int((counts == 1).sum())
    multiple = int((counts >= 2).sum())
    active = counts[counts > 0]
    return {
        "n_cells": n,
        "zero_count": zero,
        "zero_pct": round(100.0 * zero / n, 4),
        "one_count": one,
        "one_pct": round(100.0 * one / n, 4),
        "multiple_count": multiple,
        "multiple_pct": round(100.0 * multiple / n, 4),
        "active_cells": int(active.size),
        "active_pct": round(100.0 * active.size / n, 4),
        "total_reports": int(counts.sum()),
        "max_reports": int(counts.max()),
        "mean_reports_active": round(float(active.mean()), 4) if len(active) else 0.0,
        "median_reports_active": float(active.median()) if len(active) else 0.0,
        "p95_reports_active": float(active.quantile(0.95)) if len(active) else 0.0,
    }


def make_daily_counts(df: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, Any]]:
    """Build daily UTC counts and complete-day summary statistics."""
    work = df.copy()
    work["date_utc"] = work["dt"].dt.floor("D")
    daily = (
        work.groupby("date_utc")
        .size()
        .rename("reports")
        .reset_index()
        .sort_values("date_utc")
    )

    first_complete = df["dt"].min().ceil("D")
    last_complete_exclusive = df["dt"].max().floor("D")
    daily["is_complete_utc_day"] = (
        (daily["date_utc"] >= first_complete)
        & (daily["date_utc"] < last_complete_exclusive)
    )
    daily["is_first_day"] = daily["date_utc"] == daily["date_utc"].min()
    daily["is_last_day"] = daily["date_utc"] == daily["date_utc"].max()

    complete = daily.loc[daily["is_complete_utc_day"], "reports"]
    summary = {
        "distinct_utc_dates": int(daily["date_utc"].nunique()),
        "complete_utc_days": int(daily["is_complete_utc_day"].sum()),
        "first_complete_utc_day": first_complete.isoformat(),
        "last_complete_utc_day": (last_complete_exclusive - pd.Timedelta(days=1))
        .isoformat(),
        "complete_day_reports_total": int(complete.sum()),
        "complete_day_reports_mean": round(float(complete.mean()), 4),
        "complete_day_reports_std": round(float(complete.std(ddof=1)), 4),
        "complete_day_reports_min": int(complete.min()),
        "complete_day_reports_max": int(complete.max()),
        "complete_day_reports_median": float(complete.median()),
        "first_day_reports_partial": int(daily.loc[daily["is_first_day"], "reports"].iloc[0]),
        "last_day_reports_partial": int(daily.loc[daily["is_last_day"], "reports"].iloc[0]),
    }
    return daily, summary


def duplicate_summary(
    df: pd.DataFrame,
    cells: Sequence[str],
    counts_all: pd.Series,
    counts_dedup: pd.Series,
) -> Dict[str, Any]:
    """Audit burst-duplicate flags and their spatial concentration."""
    flagged = df[df["is_burst_duplicate"]]
    group_rows = df[df["burst_group_id"].notna()]
    unique_groups = group_rows["burst_group_id"].nunique()
    group_sizes = group_rows.groupby("burst_group_id").size()

    if not group_rows.empty:
        anchors_per_group = (
            group_rows[~group_rows["is_burst_duplicate"]]
            .groupby("burst_group_id")
            .size()
        )
        groups_with_one_anchor = int((anchors_per_group == 1).sum())
    else:
        groups_with_one_anchor = 0

    diff = (counts_all - counts_dedup).reindex(cells).fillna(0).astype(int)
    affected_cells = int((diff > 0).sum())
    if affected_cells:
        top_cell = str(diff.idxmax())
        top_diff = int(diff.max())
        all_top = int(counts_all.loc[top_cell])
        dedup_top = int(counts_dedup.loc[top_cell])
        top_reduction_pct = round(100.0 * top_diff / all_top, 4) if all_top else 0.0
    else:
        top_cell, top_diff, all_top, dedup_top, top_reduction_pct = "", 0, 0, 0, 0.0

    return {
        "flagged_duplicate_records": int(len(flagged)),
        "flagged_duplicate_pct": round(100.0 * len(flagged) / len(df), 4),
        "burst_group_rows": int(len(group_rows)),
        "unique_burst_groups": int(unique_groups),
        "unflagged_anchors": int(len(group_rows) - len(flagged)),
        "groups_with_exactly_one_anchor": groups_with_one_anchor,
        "group_size_distribution": {
            str(int(k)): int(v)
            for k, v in group_sizes.value_counts().sort_index().items()
        },
        "unique_coordinates_all": int(
            df[["latitude", "longitude"]].drop_duplicates().shape[0]
        ),
        "unique_coordinates_dedup": int(
            df.loc[~df["is_burst_duplicate"], ["latitude", "longitude"]]
            .drop_duplicates()
            .shape[0]
        ),
        "records_after_excluding_flagged": int((~df["is_burst_duplicate"]).sum()),
        "cells_affected_by_duplicates": affected_cells,
        "max_duplicates_in_one_cell": top_diff,
        "top_duplicate_cell": top_cell,
        "top_duplicate_cell_all_count": all_top,
        "top_duplicate_cell_dedup_count": dedup_top,
        "top_duplicate_cell_reduction_pct": top_reduction_pct,
    }


# ---------------------------------------------------------------------------
# Chronological window audits
# ---------------------------------------------------------------------------
def _window_origins(
    first_complete: pd.Timestamp,
    last_complete_exclusive: pd.Timestamp,
    obs_days: int,
    horizon_days: int,
    stride_days: int | None = None,
) -> List[pd.Timestamp]:
    """Return origins whose full history and full horizon are observed."""
    stride = horizon_days if stride_days is None else stride_days
    origins: List[pd.Timestamp] = []
    origin = first_complete + pd.Timedelta(days=obs_days)
    while origin + pd.Timedelta(days=horizon_days) <= last_complete_exclusive:
        origins.append(origin)
        origin = origin + pd.Timedelta(days=stride)
    return origins


def candidate_window_table(
    df: pd.DataFrame,
    cells: Sequence[str],
    first_complete: pd.Timestamp,
    last_complete_exclusive: pd.Timestamp,
    observation_windows: Iterable[int] = OBSERVATION_WINDOWS_DAYS,
    horizons: Iterable[int] = PREDICTION_HORIZONS_DAYS,
) -> pd.DataFrame:
    """
    Count non-overlapping chronological windows and future labels for each
    candidate (observation window, prediction horizon) pair.
    """
    records: List[Dict[str, Any]] = []
    for obs_days in observation_windows:
        for horizon_days in horizons:
            origins = _window_origins(
                first_complete,
                last_complete_exclusive,
                obs_days,
                horizon_days,
                stride_days=horizon_days,
            )
            stats: List[Dict[str, Any]] = []
            for origin in origins:
                hist = df[
                    (df["dt"] >= origin - pd.Timedelta(days=obs_days))
                    & (df["dt"] < origin)
                ]
                fut = df[
                    (df["dt"] >= origin)
                    & (df["dt"] < origin + pd.Timedelta(days=horizon_days))
                ]
                hist_cells = set(hist["cell_id"])
                fut_cells = set(fut["cell_id"])
                stats.append(
                    {
                        "hist_reports": int(len(hist)),
                        "hist_cells": len(hist_cells),
                        "fut_reports": int(len(fut)),
                        "fut_pos_cells": len(fut_cells),
                        "pos_with_history": len(fut_cells.intersection(hist_cells)),
                    }
                )

            if not stats:
                records.append(
                    {
                        "observation_days": obs_days,
                        "horizon_days": horizon_days,
                        "n_windows": 0,
                    }
                )
                continue

            frame = pd.DataFrame(stats)
            records.append(
                {
                    "observation_days": obs_days,
                    "horizon_days": horizon_days,
                    "n_windows": len(frame),
                    "hist_reports_mean": round(float(frame["hist_reports"].mean()), 2),
                    "hist_cells_mean": round(float(frame["hist_cells"].mean()), 2),
                    "fut_reports_mean": round(float(frame["fut_reports"].mean()), 2),
                    "fut_pos_cells_mean": round(float(frame["fut_pos_cells"].mean()), 2),
                    "fut_pos_cells_min": int(frame["fut_pos_cells"].min()),
                    "fut_pos_cells_max": int(frame["fut_pos_cells"].max()),
                    "pos_with_history_mean": round(
                        float(frame["pos_with_history"].mean()), 2
                    ),
                    "pos_with_history_share": round(
                        float(frame["pos_with_history"].sum() / frame["fut_pos_cells"].sum()),
                        4,
                    ),
                }
            )
    return pd.DataFrame(records)


def primary_window_table(
    df: pd.DataFrame,
    cells: Sequence[str],
    origins: Sequence[pd.Timestamp] = PRIMARY_ORIGINS,
    obs_days: int = PRIMARY_OBSERVATION_DAYS,
    horizon_days: int = PRIMARY_HORIZON_DAYS,
    validation_origins: Sequence[pd.Timestamp] = PRIMARY_VALIDATION_ORIGINS,
) -> pd.DataFrame:
    """Per-origin statistics for the proposed primary design."""
    rows: List[Dict[str, Any]] = []
    for origin in origins:
        obs_start = origin - pd.Timedelta(days=obs_days)
        horizon_end = origin + pd.Timedelta(days=horizon_days)
        hist = df[(df["dt"] >= obs_start) & (df["dt"] < origin)]
        fut = df[(df["dt"] >= origin) & (df["dt"] < horizon_end)]

        hist_counts = (
            hist.groupby("cell_id").size().reindex(cells, fill_value=0).astype(int)
        )
        fut_counts = (
            fut.groupby("cell_id").size().reindex(cells, fill_value=0).astype(int)
        )
        active = hist_counts > 0
        future_pos = fut_counts > 0
        pos_with_history = int((future_pos & active).sum())
        future_pos_count = int(future_pos.sum())

        row: Dict[str, Any] = {
            "split": "validation" if origin in set(validation_origins) else "test",
            "origin_utc": origin.isoformat(),
            "observation_start_utc": obs_start.isoformat(),
            "observation_end_utc": origin.isoformat(),
            "prediction_end_utc": horizon_end.isoformat(),
            "hist_reports": int(len(hist)),
            "hist_cells": int(active.sum()),
            "fut_reports": int(len(fut)),
            "fut_pos_cells": future_pos_count,
            "pos_with_history": pos_with_history,
            "new_pos_cells": future_pos_count - pos_with_history,
            "pos_with_history_share": (
                round(pos_with_history / future_pos_count, 4)
                if future_pos_count
                else np.nan
            ),
            "base_rate_active": round(float(future_pos[active].mean()), 4)
            if int(active.sum())
            else np.nan,
            "obs_zero_pct": round(100.0 * float((hist_counts == 0).mean()), 4),
            "obs_one_pct": round(100.0 * float((hist_counts == 1).mean()), 4),
            "obs_multiple_pct": round(100.0 * float((hist_counts >= 2).mean()), 4),
            "obs_max_reports": int(hist_counts.max()),
            "fut_max_reports": int(fut_counts.max()),
        }

        for days in RECENCY_DAYS:
            if days > obs_days:
                continue
            recent_cells = set(
                df[
                    (df["dt"] >= origin - pd.Timedelta(days=days))
                    & (df["dt"] < origin)
                ]["cell_id"]
            )
            recent = pd.Series(
                np.isin(cells, list(recent_cells)), index=hist_counts.index
            )
            row[f"pos_last_{days}d"] = int((future_pos & recent).sum())
            a = active & recent
            b = active & ~recent
            if int(a.sum()) and int(b.sum()) and future_pos[b].mean() > 0:
                row[f"risk_ratio_{days}d"] = round(
                    float(future_pos[a].mean() / future_pos[b].mean()), 4
                )
            else:
                row[f"risk_ratio_{days}d"] = np.nan

        rows.append(row)
    return pd.DataFrame(rows)


def frequency_strata_table(
    df: pd.DataFrame,
    cells: Sequence[str],
    origins: Sequence[pd.Timestamp] = PRIMARY_ORIGINS,
    obs_days: int = PRIMARY_OBSERVATION_DAYS,
    horizon_days: int = PRIMARY_HORIZON_DAYS,
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Pool cell-window observations to measure the future-positive rate by
    historical frequency stratum and the conditional recency effect within
    each stratum.

    Pooling repeats cells across overlapping observation windows.  The
    resulting counts are descriptive cell-window observations, not
    independent locations, and must be interpreted accordingly.
    """
    cell_window_rows: List[Dict[str, Any]] = []
    for origin in origins:
        hist = df[
            (df["dt"] >= origin - pd.Timedelta(days=obs_days))
            & (df["dt"] < origin)
        ]
        fut = df[
            (df["dt"] >= origin)
            & (df["dt"] < origin + pd.Timedelta(days=horizon_days))
        ]
        hist_counts = (
            hist.groupby("cell_id").size().reindex(cells, fill_value=0).astype(int)
        )
        fut_counts = (
            fut.groupby("cell_id").size().reindex(cells, fill_value=0).astype(int)
        )
        active = hist_counts > 0
        if not int(active.sum()):
            continue
        recent_3d = pd.Series(
            np.isin(
                cells,
                list(
                    set(
                        df[
                            (df["dt"] >= origin - pd.Timedelta(days=3))
                            & (df["dt"] < origin)
                        ]["cell_id"]
                    )
                ),
            ),
            index=hist_counts.index,
        )
        for cell in hist_counts.index[active.to_numpy()]:
            cell_window_rows.append(
                {
                    "origin_utc": origin.isoformat(),
                    "cell_id": cell,
                    "historical_frequency": int(hist_counts.loc[cell]),
                    "future_count": int(fut_counts.loc[cell]),
                    "future_positive": bool(fut_counts.loc[cell] > 0),
                    "recent_3d": bool(recent_3d.loc[cell]),
                }
            )

    if not cell_window_rows:
        return pd.DataFrame(), pd.DataFrame()

    pooled = pd.DataFrame(cell_window_rows)
    pooled["frequency_stratum"] = pd.cut(
        pooled["historical_frequency"],
        bins=FREQUENCY_BINS,
        labels=FREQUENCY_LABELS,
        right=False,
    )

    strata = (
        pooled.groupby("frequency_stratum", observed=False)
        .agg(
            n_cell_windows=("future_positive", "size"),
            future_positive_count=("future_positive", "sum"),
            future_count_mean=("future_count", "mean"),
        )
        .reset_index()
    )
    strata["future_positive_rate"] = (
        strata["future_positive_count"] / strata["n_cell_windows"]
    )

    recency_rows: List[Dict[str, Any]] = []
    for stratum, group in pooled.groupby("frequency_stratum", observed=False):
        recent = group[group["recent_3d"]]
        stale = group[~group["recent_3d"]]
        recent_rate = (
            float(recent["future_positive"].mean()) if len(recent) else np.nan
        )
        stale_rate = float(stale["future_positive"].mean()) if len(stale) else np.nan
        recency_rows.append(
            {
                "frequency_stratum": str(stratum),
                "recent_3d_n": int(len(recent)),
                "recent_3d_future_positive_rate": round(recent_rate, 4)
                if not np.isnan(recent_rate)
                else np.nan,
                "stale_n": int(len(stale)),
                "stale_future_positive_rate": round(stale_rate, 4)
                if not np.isnan(stale_rate)
                else np.nan,
                "risk_ratio": round(recent_rate / stale_rate, 4)
                if not np.isnan(recent_rate)
                and not np.isnan(stale_rate)
                and stale_rate > 0
                else np.nan,
            }
        )
    return strata, pd.DataFrame(recency_rows)


def duplicate_label_impact(
    df: pd.DataFrame,
    origins: Sequence[pd.Timestamp] = PRIMARY_ORIGINS,
    obs_days: int = PRIMARY_OBSERVATION_DAYS,
    horizon_days: int = PRIMARY_HORIZON_DAYS,
) -> pd.DataFrame:
    """
    Compare all-record and deduplicated history/label totals under the primary
    temporal windows.  This is a feasibility calculation, not Experiment 5.
    """
    rows: List[Dict[str, Any]] = []
    for variant, data in (
        ("all_records", df),
        ("deduplicated", df[~df["is_burst_duplicate"]]),
    ):
        for origin in origins:
            hist = data[
                (data["dt"] >= origin - pd.Timedelta(days=obs_days))
                & (data["dt"] < origin)
            ]
            fut = data[
                (data["dt"] >= origin)
                & (data["dt"] < origin + pd.Timedelta(days=horizon_days))
            ]
            rows.append(
                {
                    "variant": variant,
                    "origin_utc": origin.isoformat(),
                    "hist_reports": int(len(hist)),
                    "fut_reports": int(len(fut)),
                    "fut_pos_cells": int(fut["cell_id"].nunique()),
                }
            )
    return pd.DataFrame(rows)


def crude_recency_table(
    df: pd.DataFrame,
    cells: Sequence[str],
    origins: Sequence[pd.Timestamp] = PRIMARY_ORIGINS,
    obs_days: int = PRIMARY_OBSERVATION_DAYS,
    horizon_days: int = PRIMARY_HORIZON_DAYS,
) -> pd.DataFrame:
    """
    Pooled crude recency diagnostic within historically active cells.

    For each recency threshold d, compare the future-positive rate of cells
    active in the last d days with cells that are historically active but
    not active in the last d days.  This is descriptive, not a model result.
    """
    rows: List[Dict[str, Any]] = []
    pooled: List[pd.DataFrame] = []
    for origin in origins:
        hist = df[
            (df["dt"] >= origin - pd.Timedelta(days=obs_days))
            & (df["dt"] < origin)
        ]
        fut = df[
            (df["dt"] >= origin)
            & (df["dt"] < origin + pd.Timedelta(days=horizon_days))
        ]
        hist_counts = (
            hist.groupby("cell_id").size().reindex(cells, fill_value=0).astype(int)
        )
        fut_counts = (
            fut.groupby("cell_id").size().reindex(cells, fill_value=0).astype(int)
        )
        active = hist_counts > 0
        future_pos = fut_counts > 0
        for days in RECENCY_DAYS:
            if days > obs_days:
                continue
            recent = pd.Series(
                np.isin(
                    cells,
                    list(
                        set(
                            df[
                                (df["dt"] >= origin - pd.Timedelta(days=days))
                                & (df["dt"] < origin)
                            ]["cell_id"]
                        )
                    ),
                ),
                index=hist_counts.index,
            )
            pooled.append(
                pd.DataFrame(
                    {
                        "days": days,
                        "active": active.values,
                        "recent": recent.values,
                        "future_positive": future_pos.values,
                        "future_count": fut_counts.values,
                    }
                )
            )

    if not pooled:
        return pd.DataFrame()

    all_rows = pd.concat(pooled, ignore_index=True)
    for days, group in all_rows.groupby("days"):
        recent = group[group["active"] & group["recent"]]
        stale = group[group["active"] & ~group["recent"]]
        recent_rate = (
            float(recent["future_positive"].mean()) if len(recent) else np.nan
        )
        stale_rate = float(stale["future_positive"].mean()) if len(stale) else np.nan
        rows.append(
            {
                "recency_days": int(days),
                "recent_n": int(len(recent)),
                "recent_future_positive_rate": round(recent_rate, 4)
                if not np.isnan(recent_rate)
                else np.nan,
                "recent_future_count_mean": round(
                    float(recent["future_count"].mean()), 4
                )
                if len(recent)
                else np.nan,
                "stale_n": int(len(stale)),
                "stale_future_positive_rate": round(stale_rate, 4)
                if not np.isnan(stale_rate)
                else np.nan,
                "stale_future_count_mean": round(
                    float(stale["future_count"].mean()), 4
                )
                if len(stale)
                else np.nan,
                "risk_ratio": round(recent_rate / stale_rate, 4)
                if not np.isnan(recent_rate)
                and not np.isnan(stale_rate)
                and stale_rate > 0
                else np.nan,
            }
        )
    return pd.DataFrame(rows)


# ---------------------------------------------------------------------------
# Orchestration
# ---------------------------------------------------------------------------
def run_audit(
    cleaned_csv: Path | str = CLEANED_CSV,
    tessellation_csv: Path | str = PHASE2_TESSELLATION_CSV,
    output_dir: Path | str = DEFAULT_OUTPUT_DIR,
) -> Dict[str, Any]:
    """Run the complete feasibility audit and write reproducible artefacts."""
    output_dir = Path(output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)

    df, cells, tess = load_cleaned_dataset(cleaned_csv, tessellation_csv)
    dedup = df[~df["is_burst_duplicate"]].copy()

    first_complete = df["dt"].min().ceil("D")
    last_complete_exclusive = df["dt"].max().floor("D")

    counts_all = df.groupby("cell_id").size().reindex(cells, fill_value=0).astype(int)
    counts_dedup = (
        dedup.groupby("cell_id").size().reindex(cells, fill_value=0).astype(int)
    )

    daily_all, daily_summary_all = make_daily_counts(df)
    daily_dedup, daily_summary_dedup = make_daily_counts(dedup)
    daily_all["variant"] = "all_records"
    daily_dedup["variant"] = "deduplicated"
    daily = pd.concat([daily_all, daily_dedup], ignore_index=True)

    candidate_windows = candidate_window_table(
        dedup, cells, first_complete, last_complete_exclusive
    )
    primary_windows = primary_window_table(dedup, cells)
    duplicate_label_rows = duplicate_label_impact(df)
    duplicate_label_totals = {
        str(variant): {
            "hist_reports": int(group["hist_reports"].sum()),
            "fut_reports": int(group["fut_reports"].sum()),
            "fut_pos_cell_windows": int(group["fut_pos_cells"].sum()),
        }
        for variant, group in duplicate_label_rows.groupby("variant")
    }
    strata, recency_by_stratum = frequency_strata_table(dedup, cells)
    crude_recency = crude_recency_table(dedup, cells)

    dataset_summary = {
        "n_records": int(len(df)),
        "n_records_deduplicated": int(len(dedup)),
        "columns": list(df.columns.drop(["dt", "utm_x", "utm_y", "cell_id"])),
        "min_timestamp_utc": df["dt"].min().isoformat(),
        "max_timestamp_utc": df["dt"].max().isoformat(),
        "timespan_days_exact": round(
            (df["dt"].max() - df["dt"].min()).total_seconds() / 86400.0, 6
        ),
        "distinct_local_dates": int(
            pd.to_datetime(df["created_at_local"], utc=True)
            .dt.tz_convert("America/New_York")
            .dt.date.nunique()
        ),
        "max_inter_report_gap_hours": round(
            float(
                df.sort_values("dt")["dt"].diff().dt.total_seconds().max()
                / 3600.0
            ),
            4,
        ),
        "median_inter_report_gap_seconds": round(
            float(
                df.sort_values("dt")["dt"].diff().dt.total_seconds().median()
            ),
            4,
        ),
        "distinct_utc_hours_with_reports": int(df["dt"].dt.floor("h").nunique()),
        "missing_values_by_column": {
            str(col): int(count)
            for col, count in df.isna().sum().items()
            if int(count) > 0
        },
        "missing_values_note": (
            "Only optional fields are blank: burst_group_id is empty for "
            "records that are not part of a burst group, and "
            "seconds_since_prev_at_loc is NaN for the first report at a "
            "location. Required analysis fields are complete."
        ),
        "duplicate_flags": int(df["is_burst_duplicate"].sum()),
        "duplicate_flag_pct": round(
            100.0 * float(df["is_burst_duplicate"].mean()), 4
        ),
    }

    cell_distribution = {
        "all_records": cell_count_distribution(counts_all),
        "deduplicated": cell_count_distribution(counts_dedup),
        "tessellation": {
            "n_cells": int(len(tess)),
            "resolution_m": float(
                (tess["utm_max_x"] - tess["utm_min_x"]).iloc[0]
            ),
            "n_columns": int(tess["col_idx"].nunique()),
            "n_rows": int(tess["row_idx"].nunique()),
            "count_total": int(tess["count"].sum()),
        },
    }

    duplicates = duplicate_summary(df, cells, counts_all, counts_dedup)

    # Exact boundary table for the proposed design.
    boundaries = primary_windows[
        [
            "split",
            "origin_utc",
            "observation_start_utc",
            "observation_end_utc",
            "prediction_end_utc",
        ]
    ].copy()

    summary = {
        "generated_at_utc": pd.Timestamp.now(tz=UTC).isoformat(),
        "provenance": {
            "cleaned_csv": _display_path(cleaned_csv),
            "phase2_tessellation_csv": _display_path(tessellation_csv),
            "n_records": int(len(df)),
            "n_records_deduplicated": int(len(dedup)),
            "tessellation_cells": int(len(tess)),
        },
        "dataset": dataset_summary,
        "daily_counts": {
            "all_records": daily_summary_all,
            "deduplicated": daily_summary_dedup,
        },
        "cell_distribution": cell_distribution,
        "duplicates": duplicates,
        "candidate_windows": candidate_windows.to_dict(orient="records"),
        "primary_design": {
            "observation_days": PRIMARY_OBSERVATION_DAYS,
            "horizon_days": PRIMARY_HORIZON_DAYS,
            "stride_days": PRIMARY_HORIZON_DAYS,
            "data_variant": "deduplicated",
            "first_complete_utc_day": first_complete.isoformat(),
            "last_complete_exclusive_utc_day": last_complete_exclusive.isoformat(),
            "n_windows": int(len(primary_windows)),
            "n_validation_windows": int(
                (primary_windows["split"] == "validation").sum()
            ),
            "n_test_windows": int((primary_windows["split"] == "test").sum()),
            "boundaries": boundaries.to_dict(orient="records"),
        },
        "primary_window_totals": {
            "hist_reports": int(primary_windows["hist_reports"].sum()),
            "hist_cells_mean": round(float(primary_windows["hist_cells"].mean()), 2),
            "fut_reports": int(primary_windows["fut_reports"].sum()),
            "fut_pos_cells": int(primary_windows["fut_pos_cells"].sum()),
            "pos_with_history": int(primary_windows["pos_with_history"].sum()),
            "new_pos_cells": int(primary_windows["new_pos_cells"].sum()),
            "pos_with_history_share": round(
                float(
                    primary_windows["pos_with_history"].sum()
                    / primary_windows["fut_pos_cells"].sum()
                ),
                4,
            ),
            "base_rate_active_mean": round(
                float(primary_windows["base_rate_active"].mean()), 4
            ),
        },
        "duplicate_label_impact": {
            "note": (
                "Feasibility comparison of all-record vs deduplicated history and "
                "future-label totals under the primary windows. This is not "
                "Experiment 5; duplicate flags are preserved in the dataset."
            ),
            "totals": duplicate_label_totals,
            "windows": duplicate_label_rows.to_dict(orient="records"),
        },
        "frequency_strata": strata.to_dict(orient="records"),
        "recency_by_frequency_stratum": recency_by_stratum.to_dict(orient="records"),
        "crude_recency": crude_recency.to_dict(orient="records"),
    }

    # Persist machine-readable outputs.
    with open(output_dir / "feasibility_summary.json", "w", encoding="utf-8") as f:
        json.dump(_native(summary), f, indent=2)

    daily.to_csv(output_dir / "daily_counts.csv", index=False)
    pd.DataFrame(
        {
            "cell_id": cells,
            "count_all_records": counts_all.values,
            "count_deduplicated": counts_dedup.values,
        }
    ).to_csv(output_dir / "cell_counts.csv", index=False)
    candidate_windows.to_csv(output_dir / "candidate_windows.csv", index=False)
    primary_windows.to_csv(output_dir / "primary_windows.csv", index=False)
    strata.to_csv(output_dir / "frequency_strata.csv", index=False)
    recency_by_stratum.to_csv(
        output_dir / "recency_by_frequency_stratum.csv", index=False
    )
    crude_recency.to_csv(output_dir / "crude_recency.csv", index=False)
    boundaries.to_csv(output_dir / "primary_window_boundaries.csv", index=False)
    duplicate_label_rows.to_csv(
        output_dir / "duplicate_label_impact.csv", index=False
    )

    return summary


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Phase 3 feasibility audit for the NHS temporal research pipeline."
    )
    parser.add_argument("--cleaned-csv", default=str(CLEANED_CSV))
    parser.add_argument("--tessellation-csv", default=str(PHASE2_TESSELLATION_CSV))
    parser.add_argument("--output-dir", default=str(DEFAULT_OUTPUT_DIR))
    args = parser.parse_args(argv)

    summary = run_audit(
        cleaned_csv=args.cleaned_csv,
        tessellation_csv=args.tessellation_csv,
        output_dir=args.output_dir,
    )

    print("Phase 3 feasibility audit complete.")
    print(f"  Records: {summary['dataset']['n_records']:,}")
    print(
        "  Temporal coverage: "
        f"{summary['dataset']['min_timestamp_utc']} to "
        f"{summary['dataset']['max_timestamp_utc']}"
    )
    print(
        "  Complete UTC days: "
        f"{summary['daily_counts']['deduplicated']['complete_utc_days']}"
    )
    print(
        "  Cells: "
        f"{summary['cell_distribution']['tessellation']['n_cells']:,} "
        f"({summary['cell_distribution']['deduplicated']['active_cells']:,} active)"
    )
    print(
        "  Primary design: "
        f"{summary['primary_design']['observation_days']}d observation / "
        f"{summary['primary_design']['horizon_days']}d horizon / "
        f"{summary['primary_design']['n_windows']} windows "
        f"({summary['primary_design']['n_validation_windows']} validation, "
        f"{summary['primary_design']['n_test_windows']} test)"
    )
    print(f"  Outputs: {args.output_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
