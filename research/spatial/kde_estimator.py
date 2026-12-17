"""
Gaussian Kernel Density Estimation (KDE) Module
================================================
Implements 2D Gaussian Kernel Density Estimation on projected metric coordinates
(EPSG:32618 UTM Zone 18N) for municipal waste incident hotspot modeling.

Bandwidth Selection Strategy & Theory:
-------------------------------------
1. Metric Bandwidth Invariance:
   The smoothing parameter `bandwidth_m` represents physical kernel standard deviation
   sigma in metres (e.g. 100m, 300m, 500m, 1000m). A 500m bandwidth smoothly disperses
   incident influence across approximately 1,500m (3-sigma rule covers 99.7% of mass).

2. Rule-of-Thumb Heuristics:
   - Silverman's Rule of Thumb for 2D Gaussian Kernel:
     h_silverman = ((4 / (d + 2)) ** (1 / (d + 4))) * sigma_mean * (n ** (-1 / (d + 4)))
     For d = 2:
     h_silverman = (4 / 4) ** (1/6) * sigma_mean * n**(-1/6) = sigma_mean * n**(-1/6)
     where sigma_mean = sqrt((std_x**2 + std_y**2) / 2).
   - Scott's Factor:
     h_scott = sigma_mean * n**(-1/6).

3. Edge Effects & Boundary Attenuation:
   Standard planar KDE places symmetric Gaussian mass around every point. Points near
   water bodies (e.g. Hudson/East River, Atlantic ocean coastline) disperse kernel mass
   into unpopulated water, creating boundary attenuation (underestimating terrestrial density).
   To mitigate edge truncation on evaluation grids, the evaluation domain is padded by at least
   3 * bandwidth_m beyond the incident bounding box.
"""
from __future__ import annotations

import time
from typing import Any, Dict, List, Optional, Tuple, Union
import numpy as np
import pandas as pd
from sklearn.model_selection import KFold
from sklearn.neighbors import KernelDensity

from .coordinate_transform import (
    to_latlon_wgs84,
    to_utm_zone_18n,
)
from .grid_aggregator import MetricGridSpec


class KDEEstimator:
    """
    Gaussian Kernel Density Estimator operating in metric projected space.
    """

    def __init__(
        self,
        bandwidth_m: float = 500.0,
        kernel: str = "gaussian",
        metric: str = "euclidean",
        atol: float = 0.0,
        rtol: float = 0.0,
    ):
        """
        Parameters
        ----------
        bandwidth_m : float
            Gaussian kernel bandwidth (standard deviation) in metres.
        kernel : str
            Kernel shape ('gaussian').
        metric : str
            Distance metric ('euclidean').
        atol, rtol : float
            Tolerance parameters for fast tree-based KDE evaluation in scikit-learn.
        """
        if bandwidth_m <= 0:
            raise ValueError(f"bandwidth_m must be positive, got {bandwidth_m}")

        self.bandwidth_m = float(bandwidth_m)
        self.kernel = kernel
        self.metric = metric
        self.atol = atol
        self.rtol = rtol

        self.model = KernelDensity(
            bandwidth=self.bandwidth_m,
            kernel=self.kernel,
            metric=self.metric,
            atol=self.atol,
            rtol=self.rtol,
        )
        self.training_coords_: Optional[np.ndarray] = None
        self.n_samples_: int = 0
        self.last_fit_time_: float = 0.0
        self.last_eval_time_: float = 0.0

    def fit(
        self,
        df: pd.DataFrame,
        lat_col: str = "latitude",
        lon_col: str = "longitude",
        utm_x_col: str = "utm_x",
        utm_y_col: str = "utm_y",
    ) -> "KDEEstimator":
        """Fit the KDE model on metric coordinates."""
        if len(df) == 0:
            raise ValueError("Cannot fit KDE on empty dataset.")

        if utm_x_col in df.columns and utm_y_col in df.columns:
            coords = df[[utm_x_col, utm_y_col]].values.astype(float)
        else:
            ux, uy = to_utm_zone_18n(df[lat_col].values, df[lon_col].values)
            coords = np.column_stack([ux, uy])

        start_time = time.perf_counter()
        self.model.fit(coords)
        self.last_fit_time_ = time.perf_counter() - start_time
        self.training_coords_ = coords
        self.n_samples_ = len(coords)
        return self

    def predict_density(
        self,
        eval_coords_utm: np.ndarray,
    ) -> Tuple[np.ndarray, np.ndarray]:
        """
        Evaluate log-density and probability density at target metric coordinates.

        Parameters
        ----------
        eval_coords_utm : np.ndarray
            Array of shape (M, 2) containing [utm_x, utm_y] query positions.

        Returns
        -------
        log_density : np.ndarray
            Natural log of density ln(f(x, y)).
        density : np.ndarray
            Probability density f(x, y) in units of m^-2.
        """
        if self.training_coords_ is None:
            raise RuntimeError("KDE model must be fitted before calling predict_density.")

        start_time = time.perf_counter()
        log_dens = self.model.score_samples(eval_coords_utm)
        dens = np.exp(log_dens)
        self.last_eval_time_ = time.perf_counter() - start_time

        return log_dens, dens

    def evaluate_on_grid(
        self,
        grid_spec: MetricGridSpec,
        top_percentiles: List[float] = [0.05, 0.10, 0.20],
    ) -> pd.DataFrame:
        """
        Evaluate the KDE surface over all cell centroids of a regular evaluation grid.

        Parameters
        ----------
        grid_spec : MetricGridSpec
            Target grid specification.
        top_percentiles : list of float
            Percentiles for high-density hotspot region classification (e.g. 0.05 = top 5%).

        Returns
        -------
        pd.DataFrame
            DataFrame indexed by cell_id with density evaluations and normalized scores.
        """
        if self.training_coords_ is None:
            raise RuntimeError("KDE model must be fitted before evaluate_on_grid.")

        res = grid_spec.resolution_m
        col_coords = grid_spec.min_x + (np.arange(grid_spec.n_cols) + 0.5) * res
        row_coords = grid_spec.min_y + (np.arange(grid_spec.n_rows) + 0.5) * res

        gx, gy = np.meshgrid(col_coords, row_coords)
        eval_pts = np.column_stack([gx.ravel(), gy.ravel()])

        log_dens, dens = self.predict_density(eval_pts)

        # Expected count in each cell = N * density(x, y) * cell_area_m2
        cell_area_m2 = res**2
        expected_counts = self.n_samples_ * dens * cell_area_m2
        expected_density_per_km2 = dens * self.n_samples_ * 1e6

        # Min-max normalized density score [0, 1] across cells
        d_min = np.min(dens)
        d_max = np.max(dens)
        norm_score = (dens - d_min) / (d_max - d_min) if (d_max > d_min) else np.zeros_like(dens)

        # Convert evaluation points back to WGS 84
        clats, clons = to_latlon_wgs84(eval_pts[:, 0], eval_pts[:, 1])

        # Generate cell IDs
        c_indices = np.tile(np.arange(grid_spec.n_cols), grid_spec.n_rows)
        r_indices = np.repeat(np.arange(grid_spec.n_rows), grid_spec.n_cols)
        cell_ids = [
            f"GRID_{int(res)}M_C{c:04d}_R{r:04d}"
            for c, r in zip(c_indices, r_indices)
        ]

        df_grid = pd.DataFrame({
            "cell_id": cell_ids,
            "col_idx": c_indices,
            "row_idx": r_indices,
            "utm_centroid_x": eval_pts[:, 0],
            "utm_centroid_y": eval_pts[:, 1],
            "centroid_lat": clats,
            "centroid_lon": clons,
            "kde_log_density": log_dens,
            "kde_density_m2": dens,
            "kde_expected_count": expected_counts,
            "kde_density_per_km2": expected_density_per_km2,
            "kde_normalized_score": norm_score,
        })

        # Add percentile flags
        for pct in top_percentiles:
            pct_label = f"is_hotspot_top{int(pct * 100):02d}"
            threshold = np.quantile(dens, 1.0 - pct)
            df_grid[pct_label] = df_grid["kde_density_m2"] >= threshold

        return df_grid.sort_values("kde_density_m2", ascending=False).reset_index(drop=True)

    @staticmethod
    def compute_bandwidth_heuristics(
        df: pd.DataFrame,
        lat_col: str = "latitude",
        lon_col: str = "longitude",
        utm_x_col: str = "utm_x",
        utm_y_col: str = "utm_y",
    ) -> Dict[str, float]:
        """
        Compute theoretical rule-of-thumb bandwidths for 2D Gaussian KDE.

        Returns
        -------
        dict
            {"silverman_m": float, "scott_m": float, "sigma_x_m": float, "sigma_y_m": float}
        """
        if utm_x_col in df.columns and utm_y_col in df.columns:
            ux = df[utm_x_col].values.astype(float)
            uy = df[utm_y_col].values.astype(float)
        else:
            ux, uy = to_utm_zone_18n(df[lat_col].values, df[lon_col].values)

        n = len(ux)
        if n < 2:
            return {"silverman_m": 500.0, "scott_m": 500.0, "sigma_x_m": 0.0, "sigma_y_m": 0.0}

        std_x = float(np.std(ux, ddof=1))
        std_y = float(np.std(uy, ddof=1))
        sigma_mean = np.sqrt((std_x**2 + std_y**2) / 2.0)

        # For 2D: n**(-1/6)
        factor = n ** (-1.0 / 6.0)
        silverman = float(sigma_mean * factor)
        scott = float(sigma_mean * factor)

        return {
            "silverman_m": silverman,
            "scott_m": scott,
            "sigma_x_m": std_x,
            "sigma_y_m": std_y,
        }

    @staticmethod
    def cross_validate_bandwidth(
        df: pd.DataFrame,
        bandwidth_candidates: List[float] = [100.0, 200.0, 300.0, 500.0, 750.0, 1000.0],
        n_splits: int = 5,
        lat_col: str = "latitude",
        lon_col: str = "longitude",
        utm_x_col: str = "utm_x",
        utm_y_col: str = "utm_y",
    ) -> pd.DataFrame:
        """
        Evaluate candidate bandwidths using K-fold spatial cross-validated log-likelihood.

        Returns
        -------
        pd.DataFrame
            Comparison table with mean validation log-likelihood and standard deviation.
        """
        if utm_x_col in df.columns and utm_y_col in df.columns:
            coords = df[[utm_x_col, utm_y_col]].values.astype(float)
        else:
            ux, uy = to_utm_zone_18n(df[lat_col].values, df[lon_col].values)
            coords = np.column_stack([ux, uy])

        kf = KFold(n_splits=n_splits, shuffle=True, random_state=42)
        records = []

        for bw in bandwidth_candidates:
            fold_scores = []
            start = time.perf_counter()
            for train_idx, val_idx in kf.split(coords):
                train_pts = coords[train_idx]
                val_pts = coords[val_idx]

                kde = KernelDensity(bandwidth=bw, kernel="gaussian")
                kde.fit(train_pts)
                val_score = kde.score(val_pts)  # Total log-likelihood
                fold_scores.append(val_score / len(val_pts))  # Mean per sample

            elapsed = time.perf_counter() - start
            records.append({
                "bandwidth_m": bw,
                "mean_val_log_likelihood": float(np.mean(fold_scores)),
                "std_val_log_likelihood": float(np.std(fold_scores)),
                "runtime_seconds": float(elapsed),
            })

        res_df = pd.DataFrame(records).sort_values("mean_val_log_likelihood", ascending=False).reset_index(drop=True)
        return res_df
