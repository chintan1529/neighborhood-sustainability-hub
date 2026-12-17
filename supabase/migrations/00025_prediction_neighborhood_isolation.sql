-- ============================================================================
-- 00025_prediction_neighborhood_isolation.sql
--
-- P0.4: make predictive hotspots neighborhood-scoped so a collector can only
-- read predictions that belong to their own neighborhood, while administrators
-- keep global visibility and the trusted service-role generation workflow keeps
-- full access.
--
-- This migration does not edit any already-applied migration. It builds on
-- 00024_harden_prediction_rls.sql, which removed the permissive policies and
-- limited authenticated SELECT to active collectors/admins.
--
-- Ownership source (verified only):
--   * predicted_reports.neighborhood_id is backfilled exclusively from the
--     prediction's matched_report_id -> waste_reports.neighborhood_id link.
--     That link is written by the feedback verifier only after a prediction is
--     matched to a real report, so it is a verified relationship.
--   * No ownership is inferred from geohash, latitude/longitude, collector_id,
--     or any other heuristic. Coordinate proximity does not prove which
--     neighborhood a prediction belongs to.
--
-- Unmapped rows:
--   * Predictions with no matched_report_id (including every currently active
--     prediction) remain neighborhood_id = NULL after this migration.
--   * A NULL neighborhood is intentionally not readable by collectors. It stays
--     visible to admins and service_role. The next successful generation run
--     will populate neighborhood_id for clusters whose source reports all agree
--     on a single neighborhood; ambiguous clusters stay NULL and fail closed.
--
-- Result:
--   * active collectors: SELECT only rows whose neighborhood_id equals their
--     profile neighborhood_id (missing profile/neighborhood -> no rows);
--   * active admins: SELECT all predictions (global visibility);
--   * service_role: unchanged full access (bypasses RLS);
--   * authenticated: still SELECT-only, no INSERT/UPDATE/DELETE;
--   * no policy uses a blanket true predicate.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Ownership column
--
-- Nullable by design: a prediction may be generated from reports whose
-- neighborhoods cannot be proven to agree. Such rows must stay unmapped rather
-- than be assigned a fabricated owner.
-- ----------------------------------------------------------------------------
ALTER TABLE public.predicted_reports
  ADD COLUMN IF NOT EXISTS neighborhood_id UUID
  REFERENCES public.neighborhoods(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.predicted_reports.neighborhood_id IS
  'Neighborhood that owns this prediction. Populated from a verified source relationship (matched report or unanimous source-report cluster). NULL means unmapped and is unreadable to collectors.';

-- Prediction reads and route feeds filter by (neighborhood_id, status).
CREATE INDEX IF NOT EXISTS idx_predicted_reports_neighborhood
  ON public.predicted_reports(neighborhood_id);
CREATE INDEX IF NOT EXISTS idx_predicted_reports_neighborhood_status
  ON public.predicted_reports(neighborhood_id, status);

-- ----------------------------------------------------------------------------
-- 2. Verified backfill
--
-- Only predictions already matched to a real report can be mapped, and only
-- from that report's stored neighborhood_id. Everything else stays NULL.
-- ----------------------------------------------------------------------------
UPDATE public.predicted_reports AS prediction
SET neighborhood_id = report.neighborhood_id
FROM public.waste_reports AS report
WHERE prediction.neighborhood_id IS NULL
  AND prediction.matched_report_id IS NOT NULL
  AND report.id = prediction.matched_report_id
  AND report.neighborhood_id IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 3. Neighborhood-scoped SELECT policy
--
-- Replaces the P0.3 "any active collector or admin" predicate with:
--   admin  -> global
--   collector -> own neighborhood only, and never NULL-neighborhood rows
-- The policy name is kept so the P0.3 regression suite continues to assert a
-- single scoped SELECT policy exists.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "predicted_reports_select_active_staff"
  ON public.predicted_reports;

CREATE POLICY "predicted_reports_select_active_staff"
  ON public.predicted_reports
  FOR SELECT
  TO authenticated
  USING (
    public.is_active_account()
    AND (
      public.get_my_role() = 'admin'::public.user_role
      OR (
        public.get_my_role() = 'collector'::public.user_role
        AND predicted_reports.neighborhood_id IS NOT NULL
        AND predicted_reports.neighborhood_id = public.get_my_neighborhood_id()
      )
    )
  );

-- Privileges are unchanged from 00024: authenticated SELECT only, no writes.
-- Re-assert them here so the final schema is self-documenting and a partial
-- rollback of grants cannot silently widen access.
REVOKE ALL ON TABLE public.predicted_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.predicted_reports TO authenticated;
GRANT ALL ON TABLE public.predicted_reports TO service_role;
