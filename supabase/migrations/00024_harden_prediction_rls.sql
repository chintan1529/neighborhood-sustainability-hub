-- ============================================================================
-- 00024_harden_prediction_rls.sql
--
-- P0.3: close the permissive row-level-security surface that migrations 00011
-- and 00013 left on public.predicted_reports and public.location_weights.
--
-- This migration does not edit either already-applied migration. It drops the
-- permissive policies, adds a single scoped read policy for the only
-- authenticated consumer, and fixes table privileges (RLS does not grant them).
--
-- Verified consumers in the repository:
--
--   predicted_reports
--     * SELECT: src/app/collector/map/page.tsx uses the authenticated server
--       client and is reachable only from the collector/admin layout.
--     * SELECT/INSERT/UPDATE: src/lib/predictive-engine.ts uses the service-role
--       client for summaries, expiry, generation, feedback and route input.
--     * No client-side or realtime subscriber selects this table today.
--
--   location_weights
--     * SELECT/INSERT/UPDATE: only src/lib/predictive-engine.ts, always through
--       the service-role client. No authenticated consumer exists.
--
-- Result:
--   * authenticated SELECT on predicted_reports is limited to active
--     collectors and admins;
--   * anon has no privileges on either table;
--   * authenticated cannot INSERT/UPDATE/DELETE either table;
--   * service_role keeps full access and bypasses RLS as before.
--
-- Neighborhood-level prediction isolation is intentionally NOT attempted here:
-- predicted_reports has no trustworthy neighborhood_id. That remains a separate
-- schema/backfill/engine change.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Active-account helper
--
-- SECURITY DEFINER so the policy can read profiles without recursing through
-- profiles RLS. A missing profile resolves to false (deny).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_account()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    (SELECT p.is_active FROM public.profiles p WHERE p.id = auth.uid()),
    false
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_account() TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. predicted_reports: remove every permissive policy, then add one scoped one
--
-- The four drops cover:
--   * 00011 "Allow read access to all users"      (PUBLIC SELECT)
--   * 00011 "Allow updates from authorized users" (PUBLIC UPDATE)
--   * 00011 "Allow all access to service role"    (PUBLIC ALL, misnamed)
--   * 00013 "predicted_reports_select_authenticated" (any authenticated user)
--
-- Dropping all of them guarantees the new policy is the only permissive policy
-- and cannot be OR-ed with a broader one.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow read access to all users" ON public.predicted_reports;
DROP POLICY IF EXISTS "Allow updates from authorized users" ON public.predicted_reports;
DROP POLICY IF EXISTS "Allow all access to service role" ON public.predicted_reports;
DROP POLICY IF EXISTS "predicted_reports_select_authenticated" ON public.predicted_reports;
DROP POLICY IF EXISTS "predicted_reports_select_active_staff" ON public.predicted_reports;

CREATE POLICY "predicted_reports_select_active_staff"
  ON public.predicted_reports
  FOR SELECT
  TO authenticated
  USING (
    public.is_active_account()
    AND public.get_my_role() IN (
      'collector'::public.user_role,
      'admin'::public.user_role
    )
  );

-- Table privileges are independent of RLS. Remove the broad default grants
-- Supabase gives anon/authenticated, then grant back only the read path the
-- collector/admin map needs. No authenticated write policy is created.
REVOKE ALL ON TABLE public.predicted_reports FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.predicted_reports TO authenticated;
GRANT ALL ON TABLE public.predicted_reports TO service_role;

-- ----------------------------------------------------------------------------
-- 3. location_weights: service-role only
--
-- Drops:
--   * 00011 "Allow read access to all users"      (PUBLIC SELECT)
--   * 00011 "Allow all access to service role"    (PUBLIC ALL, misnamed)
--   * 00013 "location_weights_select_authenticated" (any authenticated user)
--
-- No replacement policy is added. With no policy and no table privilege,
-- authenticated and anon are denied; service_role bypasses RLS.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow read access to all users" ON public.location_weights;
DROP POLICY IF EXISTS "Allow all access to service role" ON public.location_weights;
DROP POLICY IF EXISTS "location_weights_select_authenticated" ON public.location_weights;

REVOKE ALL ON TABLE public.location_weights FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.location_weights TO service_role;
