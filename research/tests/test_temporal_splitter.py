"""Exact temporal boundaries and leakage invariants."""
from __future__ import annotations

import pandas as pd
import pytest

from research.temporal.temporal_splitter import (
    PRIMARY_HORIZON_DAYS,
    PRIMARY_OBSERVATION_DAYS,
    PRIMARY_ORIGINS,
    TemporalWindow,
    assert_chronological,
    assert_no_leakage,
    build_windows,
    generate_origins,
    primary_windows,
)

UTC = "UTC"


def test_primary_windows_exact_boundaries():
    windows = primary_windows()
    assert len(windows) == 8
    assert [w.split for w in windows[:4]] == ["validation"] * 4
    assert [w.split for w in windows[4:]] == ["test"] * 4
    assert [w.origin for w in windows] == list(PRIMARY_ORIGINS)

    expected = [
        ("2026-03-21", "2026-04-04", "2026-04-06"),
        ("2026-03-23", "2026-04-06", "2026-04-08"),
        ("2026-03-25", "2026-04-08", "2026-04-10"),
        ("2026-03-27", "2026-04-10", "2026-04-12"),
        ("2026-03-29", "2026-04-12", "2026-04-14"),
        ("2026-03-31", "2026-04-14", "2026-04-16"),
        ("2026-04-02", "2026-04-16", "2026-04-18"),
        ("2026-04-04", "2026-04-18", "2026-04-20"),
    ]
    for window, (start, origin, end) in zip(windows, expected):
        assert window.history_start == pd.Timestamp(start, tz=UTC)
        assert window.origin == pd.Timestamp(origin, tz=UTC)
        assert window.history_end == window.origin
        assert window.label_start == window.origin
        assert window.label_end == pd.Timestamp(end, tz=UTC)
        assert window.observation_days == PRIMARY_OBSERVATION_DAYS
        assert window.horizon_days == PRIMARY_HORIZON_DAYS


def test_label_intervals_do_not_overlap():
    windows = primary_windows()
    assert_chronological(windows)
    for previous, current in zip(windows[:-1], windows[1:]):
        assert current.label_start == previous.label_end


def test_generate_origins_matches_approved_design():
    origins = generate_origins(
        "2026-03-21", "2026-04-21", observation_days=14, horizon_days=2
    )
    assert origins == list(PRIMARY_ORIGINS)
    assert generate_origins("2026-03-21", "2026-04-21", 14, 7) == [
        pd.Timestamp("2026-04-04", tz=UTC),
        pd.Timestamp("2026-04-11", tz=UTC),
    ]


def test_history_and_label_masks_are_strictly_half_open():
    window = TemporalWindow(pd.Timestamp("2026-04-10T00:00:00Z"))
    df = pd.DataFrame(
        {
            "dt": pd.to_datetime(
                [
                    window.history_start - pd.Timedelta(seconds=1),
                    window.history_start,
                    window.origin - pd.Timedelta(seconds=1),
                    window.origin,
                    window.label_end - pd.Timedelta(seconds=1),
                    window.label_end,
                ],
                utc=True,
            )
        }
    )
    history = df.loc[window.history_mask(df), "dt"].tolist()
    labels = df.loc[window.label_mask(df), "dt"].tolist()
    assert history == [
        window.history_start,
        window.origin - pd.Timedelta(seconds=1),
    ]
    assert labels == [
        window.origin,
        window.label_end - pd.Timedelta(seconds=1),
    ]
    assert not set(history).intersection(labels)


def test_assert_no_leakage_accepts_valid_windows():
    window = TemporalWindow(pd.Timestamp("2026-04-10T00:00:00Z"))
    df = pd.DataFrame(
        {
            "dt": pd.to_datetime(
                [
                    window.history_start,
                    window.origin - pd.Timedelta(seconds=1),
                    window.origin,
                    window.label_end,
                ],
                utc=True,
            )
        }
    )
    assert_no_leakage(df, window)


def test_invalid_windows_are_rejected():
    with pytest.raises(ValueError):
        TemporalWindow(pd.Timestamp("2026-04-10"), observation_days=0)
    with pytest.raises(ValueError):
        TemporalWindow(pd.Timestamp("2026-04-10"), horizon_days=0)
    with pytest.raises(ValueError):
        TemporalWindow(pd.Timestamp("2026-04-10"), split="random")


def test_chronological_validation_rejects_overlap():
    first = TemporalWindow(pd.Timestamp("2026-04-04", tz=UTC), index=0)
    overlapping = TemporalWindow(pd.Timestamp("2026-04-05", tz=UTC), index=1)
    with pytest.raises(ValueError):
        assert_chronological([first, overlapping])


def test_build_windows_requires_matching_splits():
    with pytest.raises(ValueError):
        build_windows(PRIMARY_ORIGINS, 14, 2, splits=["validation"])
