"""
NHS ML Research — Spatial Hotspot Discovery Engine
===================================================
Modular geospatial analytics package implementing:
  - Metric coordinate transformations (EPSG:4326 <-> EPSG:32618 UTM 18N)
  - Regular metric grid and hierarchical Geohash aggregation
  - DBSCAN density-based clustering on projected metric coordinates
  - Gaussian Kernel Density Estimation (KDE) with bandwidth selection
  - Unified spatial evaluation tessellation adapter
  - RFC 7946 compliant GeoJSON serialization
"""

__version__ = "1.0.0"

