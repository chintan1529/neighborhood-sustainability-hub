"""
Chronological temporal windows for Phase 3
==========================================

The Phase 3 design uses rolling-origin evaluation on a fixed 500 m
tessellation.  Every window has:

- a history interval ``[origin - observation_days, origin)`` used only for
  scoring;
- a label interval ``[origin, origin + horizon_days)`` used only for labels.

The half-open intervals and the strict ``dt < origin`` history condition are
the primary leakage safeguard.  This module centralises window construction
and the associated invariant checks so that every experiment uses identical
boundaries.

No random splitting is provided: all splits are chronological.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable, List, Sequence

import numpy as np
import pandas as pd

UTC = "UTC"

# The approved primary design (see phase3_feasibility_report.md, section 6.2).
PRIMARY_OBSERVATION_DAYS = 14
PRIMARY_HORIZON_DAYS = 2
PRIMARY_STRIDE_DAYS = 2
PRIMARY_ORIGINS: tuple[pd.Timestamp, ...] = tuple(
    pd.Timestamp(f"2026-04-{day:02d}", tz=UTC) for day in (4, 6, 8, 10, 12, 14, 16, 18)
)
PRIMARY_VALIDATION_ORIGINS = PRIMARY_ORIGINS[:4]
PRIMARY_TEST_ORIGINS = PRIMARY_ORIGINS[4:]

VALID_SPLITS = frozenset({"validation", "test", "sensitivity"})


def _as_utc(ts: pd.Timestamp | str) -> pd.Timestamp:
    value = pd.Timestamp(ts)
    if value.tzinfo is None:
        return value.tz_localize(UTC)
    return value.tz_convert(UTC)


@dataclass(frozen=True)
class TemporalWindow:
    """A single rolling-origin window with exact half-open boundaries."""

    origin: pd.Timestamp
    observation_days: int = PRIMARY_OBSERVATION_DAYS
    horizon_days: int = PRIMARY_HORIZON_DAYS
    split: str = "validation"
    index: int = 0

    def __post_init__(self) -> None:
        object.__setattr__(self, "origin", _as_utc(self.origin))
        if self.observation_days <= 0:
            raise ValueError("observation_days must be positive.")
        if self.horizon_days <= 0:
            raise ValueError("horizon_days must be positive.")
        if self.split not in VALID_SPLITS:
            raise ValueError(
                f"split must be one of {sorted(VALID_SPLITS)}, got {self.split!r}."
            )
        if self.index < 0:
            raise ValueError("index must be non-negative.")

    @property
    def history_start(self) -> pd.Timestamp:
        return self.origin - pd.Timedelta(days=self.observation_days)

    @property
    def history_end(self) -> pd.Timestamp:
        return self.origin

    @property
    def label_start(self) -> pd.Timestamp:
        return self.origin

    @property
    def label_end(self) -> pd.Timestamp:
        return self.origin + pd.Timedelta(days=self.horizon_days)

    def history_mask(self, df: pd.DataFrame, time_col: str = "dt") -> np.ndarray:
        """Boolean mask for rows strictly inside the history interval."""
        values = pd.to_datetime(df[time_col], utc=True)
        return ((values >= self.history_start) & (values < self.history_end)).to_numpy()

    def label_mask(self, df: pd.DataFrame, time_col: str = "dt") -> np.ndarray:
        """Boolean mask for rows inside the half-open label interval."""
        values = pd.to_datetime(df[time_col], utc=True)
        return ((values >= self.label_start) & (values < self.label_end)).to_numpy()

    def as_record(self) -> dict:
        return {
            "split": self.split,
            "window_index": self.index,
            "origin_utc": self.origin.isoformat(),
            "observation_days": self.observation_days,
            "horizon_days": self.horizon_days,
            "observation_start_utc": self.history_start.isoformat(),
            "observation_end_utc": self.history_end.isoformat(),
            "prediction_start_utc": self.label_start.isoformat(),
            "prediction_end_utc": self.label_end.isoformat(),
        }


def generate_origins(
    first_complete: pd.Timestamp | str,
    last_complete_exclusive: pd.Timestamp | str,
    observation_days: int,
    horizon_days: int,
    stride_days: int | None = None,
) -> List[pd.Timestamp]:
    """
    Return origins whose full history and full label interval are observed.

    This mirrors the feasibility audit exactly.  Origins advance by
    ``stride_days`` (default: the horizon), so label intervals never overlap
    when the default stride is used.
    """
    if observation_days <= 0 or horizon_days <= 0:
        raise ValueError("observation_days and horizon_days must be positive.")
    stride = horizon_days if stride_days is None else stride_days
    if stride <= 0:
        raise ValueError("stride_days must be positive.")

    first = _as_utc(first_complete)
    last = _as_utc(last_complete_exclusive)
    origins: List[pd.Timestamp] = []
    origin = first + pd.Timedelta(days=observation_days)
    while origin + pd.Timedelta(days=horizon_days) <= last:
        origins.append(origin)
        origin = origin + pd.Timedelta(days=stride)
    return origins


def build_windows(
    origins: Sequence[pd.Timestamp | str],
    observation_days: int,
    horizon_days: int,
    splits: Sequence[str] | None = None,
) -> List[TemporalWindow]:
    """Build validated windows with one split label per origin."""
    if splits is None:
        splits = ["validation"] * len(origins)
    if len(splits) != len(origins):
        raise ValueError("splits and origins must have the same length.")
    windows = [
        TemporalWindow(
            origin=origin,
            observation_days=observation_days,
            horizon_days=horizon_days,
            split=split,
            index=i,
        )
        for i, (origin, split) in enumerate(zip(origins, splits))
    ]
    assert_chronological(windows)
    return windows


def primary_windows() -> List[TemporalWindow]:
    """The approved eight primary windows: four validation, four test."""
    splits = ["validation"] * len(PRIMARY_VALIDATION_ORIGINS) + [
        "test"
    ] * len(PRIMARY_TEST_ORIGINS)
    return build_windows(
        PRIMARY_ORIGINS,
        PRIMARY_OBSERVATION_DAYS,
        PRIMARY_HORIZON_DAYS,
        splits,
    )


def assert_chronological(windows: Sequence[TemporalWindow]) -> None:
    """Assert increasing origins and non-overlapping label intervals."""
    if not windows:
        raise ValueError("At least one window is required.")
    for previous, current in zip(windows[:-1], windows[1:]):
        if current.origin <= previous.origin:
            raise ValueError(
                "Window origins must be strictly increasing: "
                f"{previous.origin} -> {current.origin}."
            )
        if current.label_start < previous.label_end:
            raise ValueError(
                "Label intervals overlap: "
                f"[{previous.label_start}, {previous.label_end}) and "
                f"[{current.label_start}, {current.label_end})."
            )
    for window in windows:
        if window.history_end != window.label_start:
            raise ValueError("History must end exactly at the origin.")


def assert_no_leakage(
    df: pd.DataFrame,
    window: TemporalWindow,
    time_col: str = "dt",
) -> None:
    """
    Assert that no history observation occurs at or after the origin.

    The future interval is deliberately not inspected here: it is allowed to
    contain observations, but those rows are only ever used to build labels.
    """
    hist = df.loc[window.history_mask(df, time_col)]
    if len(hist) and bool((pd.to_datetime(hist[time_col], utc=True) >= window.origin).any()):
        raise AssertionError("History contains observations at or after the origin.")
    lab = df.loc[window.label_mask(df, time_col)]
    if len(lab) and bool((pd.to_datetime(lab[time_col], utc=True) < window.origin).any()):
        raise AssertionError("Label interval contains observations before the origin.")


def assert_windows_identical(
    left: Iterable[TemporalWindow], right: Iterable[TemporalWindow]
) -> None:
    """Assert two window sequences share exact boundaries and splits."""
    left = list(left)
    right = list(right)
    if len(left) != len(right):
        raise AssertionError("Window sequences have different lengths.")
    for a, b in zip(left, right):
        if a != b:
            raise AssertionError(f"Window mismatch: {a} != {b}")
