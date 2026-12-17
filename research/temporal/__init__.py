"""
NHS ML Research — Phase 3: Temporal Prioritization and Chronological Evaluation
==============================================================================

This package will contain the Phase 3 temporal evaluation pipeline:

- chronological rolling-origin splitting;
- historical frequency scoring;
- exponential recency scoring;
- combined frequency/recency scoring;
- future label generation;
- ranking metrics (Precision@K, Recall@K, NDCG@K, Lift);
- experiment and report entry points.

At the feasibility stage only :mod:`feasibility_audit` is implemented.  The
scoring and evaluation modules are added only after the feasibility report has
been reviewed and the experimental design approved.
"""

__version__ = "0.1.0"
