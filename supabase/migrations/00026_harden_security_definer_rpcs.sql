-- ============================================================================
-- 00026_harden_security_definer_rpcs.sql
--
-- P0.7: close confirmed direct-PostgREST privilege gaps in legacy
-- SECURITY DEFINER functions and the model_calibration table.
--
-- The application layer (P0.1-P0.6) authenticates every server action, but the
-- RPCs below are reachable directly through PostgREST. Because they are
-- SECURITY DEFINER, a granted caller could previously act on another user's
-- identity or mutate global prediction calibration without passing through the
-- application. This migration does not edit any already-applied migration.
--
-- Scope (smallest targeted change set):
--   1. accept_marketplace_offer: bind the resident id to auth.uid(), deny
--      inactive accounts, pin search_path, and remove anon/PUBLIC execute.
--   2. claim_report / complete_report: bind the collector id to auth.uid(),
--      reject cross-collector idempotency-key reuse, reject inactive
--      collectors, pin search_path, and remove anon/PUBLIC execute.
--   3. award_points: make it service-role only (it trusts the caller-supplied
--      user id and point value) and pin search_path. apply the same treatment
--      to send_notification (arbitrary notification spam/phishing) and
--      update_user_streak (gamification forgery).
--   4. get_neighborhood_stats: scope authenticated callers to their own
--      neighborhood (admins and service_role keep global access) and pin
--      search_path.
--   5. fn_incremental_risk_update: service-role only (expensive global
--      aggregation) and pin search_path.
--   6. model_calibration: drop the permissive 00012 write/read policies and
--      make writes service-role only.
--   7. Re-pin search_path on the legacy authorization helpers used above.
--
-- Service-role and direct database calls keep working: when auth.uid() is NULL
-- the caller is trusted server-side (the anon role is explicitly revoked, so an
-- unauthenticated PostgREST JWT cannot reach these functions).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Marketplace offer acceptance: resident identity is session-derived
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.accept_marketplace_offer(
    p_offer_id UUID,
    p_resident_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_listing_id UUID;
    v_recycler_id UUID;
    v_price NUMERIC;
    v_weight NUMERIC;
    v_pickup TIMESTAMPTZ;
    v_transaction_id UUID;
BEGIN
    -- Authenticated callers may only accept offers for their own resident id.
    -- Service-role calls have no auth.uid() and are already trusted.
    IF auth.uid() IS NOT NULL AND auth.uid() <> p_resident_id THEN
        RAISE EXCEPTION 'Not authorized to accept offers for another resident'
            USING ERRCODE = '42501';
    END IF;

    IF auth.uid() IS NOT NULL AND NOT public.is_active_account() THEN
        RAISE EXCEPTION 'Account is inactive' USING ERRCODE = '42501';
    END IF;

    -- 1. Lock listing
    SELECT id, weight_kg INTO v_listing_id, v_weight
    FROM marketplace_listings
    WHERE id = (SELECT listing_id FROM marketplace_offers WHERE id = p_offer_id)
      AND resident_id = p_resident_id
      AND status = 'active'
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Listing is no longer available or unauthorized';
    END IF;

    -- 2. Lock offer
    SELECT recycler_id, price_offered, proposed_pickup_time
    INTO v_recycler_id, v_price, v_pickup
    FROM marketplace_offers
    WHERE id = p_offer_id AND status = 'pending'
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer is no longer valid';
    END IF;

    -- 3. Execute changes
    UPDATE marketplace_listings
    SET status = 'accepted', selected_offer_id = p_offer_id, updated_at = NOW()
    WHERE id = v_listing_id;

    UPDATE marketplace_offers
    SET status = 'accepted', updated_at = NOW()
    WHERE id = p_offer_id;

    -- Auto-Reject Competitors
    UPDATE marketplace_offers
    SET status = 'rejected', updated_at = NOW()
    WHERE listing_id = v_listing_id AND id != p_offer_id AND status = 'pending';

    -- 4. Create Transaction Log
    INSERT INTO marketplace_transactions
        (listing_id, offer_id, resident_id, recycler_id, final_price_per_kg,
         total_estimated_price, scheduled_pickup_time)
    VALUES
        (v_listing_id, p_offer_id, p_resident_id, v_recycler_id, v_price,
         (v_price * v_weight), v_pickup)
    RETURNING id INTO v_transaction_id;

    RETURN v_transaction_id;
END;
$$;

REVOKE ALL ON FUNCTION public.accept_marketplace_offer(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_marketplace_offer(UUID, UUID) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Collector claim / completion: collector identity is session-derived
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_report(
  p_report_id UUID,
  p_collector_id UUID,
  p_idempotency_key VARCHAR(255)
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_report waste_reports%ROWTYPE;
  v_collector profiles%ROWTYPE;
  v_existing_claim collector_claims%ROWTYPE;
  v_claim_id UUID;
BEGIN
  -- Authenticated callers may only claim work for their own collector id.
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_collector_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized collector identity');
  END IF;

  IF auth.uid() IS NOT NULL AND NOT public.is_active_account() THEN
    RETURN jsonb_build_object('success', false, 'error', 'Collector account is inactive');
  END IF;

  -- Check idempotency
  SELECT * INTO v_existing_claim
  FROM collector_claims
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    -- An unknown caller supplying another collector's key must not receive
    -- that claim or a success response.
    IF v_existing_claim.collector_id <> p_collector_id THEN
      RETURN jsonb_build_object('success', false, 'error', 'Idempotency key conflict');
    END IF;

    RETURN jsonb_build_object(
      'success', true,
      'claim_id', v_existing_claim.id,
      'message', 'Claim already exists (idempotent)'
    );
  END IF;

  -- Lock and get report
  SELECT * INTO v_report
  FROM waste_reports
  WHERE id = p_report_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Report not found');
  END IF;

  IF v_report.status != 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Report is not available for claiming');
  END IF;

  -- Check collector
  SELECT * INTO v_collector FROM profiles WHERE id = p_collector_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'User is not a collector');
  END IF;

  IF v_collector.role != 'collector' THEN
    RETURN jsonb_build_object('success', false, 'error', 'User is not a collector');
  END IF;

  IF NOT v_collector.is_active THEN
    RETURN jsonb_build_object('success', false, 'error', 'Collector account is inactive');
  END IF;

  IF v_collector.active_claim_id IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Collector already has an active claim');
  END IF;

  IF v_collector.neighborhood_id != v_report.neighborhood_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Report is not in collector neighborhood');
  END IF;

  -- Create claim
  INSERT INTO collector_claims (report_id, collector_id, idempotency_key)
  VALUES (p_report_id, p_collector_id, p_idempotency_key)
  RETURNING id INTO v_claim_id;

  -- Update report
  UPDATE waste_reports
  SET status = 'assigned', assigned_to = p_collector_id, assigned_at = NOW()
  WHERE id = p_report_id;

  -- Update collector active claim
  UPDATE profiles SET active_claim_id = v_claim_id WHERE id = p_collector_id;

  -- Create audit event
  INSERT INTO report_events (report_id, event_type, previous_status, new_status, actor_id, actor_role)
  VALUES (p_report_id, 'claimed', 'pending', 'assigned', p_collector_id, 'collector');

  RETURN jsonb_build_object(
    'success', true,
    'claim_id', v_claim_id,
    'message', 'Report claimed successfully'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.claim_report(UUID, UUID, VARCHAR) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_report(UUID, UUID, VARCHAR) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.complete_report(
  p_report_id UUID,
  p_collector_id UUID,
  p_completion_photo_url TEXT,
  p_completion_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_report waste_reports%ROWTYPE;
  v_claim collector_claims%ROWTYPE;
  v_points INTEGER;
  v_neighborhood_settings JSONB;
BEGIN
  -- Authenticated callers may only complete work for their own collector id.
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_collector_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Unauthorized collector identity');
  END IF;

  IF auth.uid() IS NOT NULL AND NOT public.is_active_account() THEN
    RETURN jsonb_build_object('success', false, 'error', 'Collector account is inactive');
  END IF;

  -- Get report with lock
  SELECT * INTO v_report FROM waste_reports WHERE id = p_report_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Report not found');
  END IF;

  IF v_report.assigned_to != p_collector_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'Report not assigned to this collector');
  END IF;

  IF v_report.status NOT IN ('assigned', 'in_progress') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Report cannot be completed in current status');
  END IF;

  -- Get neighborhood settings for points
  SELECT settings INTO v_neighborhood_settings
  FROM neighborhoods WHERE id = v_report.neighborhood_id;

  v_points := COALESCE((v_neighborhood_settings->>'points_per_report')::INTEGER, 10);

  -- Update report
  UPDATE waste_reports
  SET
    status = 'completed',
    completed_at = NOW(),
    completion_photo_url = p_completion_photo_url,
    completion_notes = p_completion_notes,
    points_awarded = v_points
  WHERE id = p_report_id;

  -- Update claim
  UPDATE collector_claims
  SET completed_at = NOW(), is_active = false
  WHERE report_id = p_report_id AND collector_id = p_collector_id AND is_active = true;

  -- Clear collector's active claim
  UPDATE profiles SET active_claim_id = NULL WHERE id = p_collector_id;

  -- Award points to report creator
  PERFORM award_points(
    v_report.user_id,
    v_points,
    'report_created',
    'Waste report completed',
    p_report_id,
    'report'
  );

  -- Update reporter streak
  PERFORM update_user_streak(v_report.user_id);

  -- Create audit event
  INSERT INTO report_events (report_id, event_type, previous_status, new_status, actor_id, actor_role, notes)
  VALUES (p_report_id, 'completed', v_report.status, 'completed', p_collector_id, 'collector', p_completion_notes);

  RETURN jsonb_build_object(
    'success', true,
    'points_awarded', v_points,
    'message', 'Report completed successfully'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.complete_report(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_report(UUID, UUID, TEXT, TEXT) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 3. award_points: trusts caller-supplied user id and amount -> service-role only
--
-- complete_report is SECURITY DEFINER and executes as its owner, so its
-- internal PERFORM award_points(...) call keeps working after the revoke.
-- ----------------------------------------------------------------------------
ALTER FUNCTION public.award_points(UUID, INTEGER, points_reason, TEXT, UUID, VARCHAR)
  SET search_path = public, extensions, pg_temp;

REVOKE ALL ON FUNCTION public.award_points(UUID, INTEGER, points_reason, TEXT, UUID, VARCHAR)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_points(UUID, INTEGER, points_reason, TEXT, UUID, VARCHAR)
  TO service_role;

-- ----------------------------------------------------------------------------
-- 3b. Legacy notification/streak helpers also trust caller-supplied ids
--
-- send_notification lets any granted caller push arbitrary notifications to
-- any user (spam/phishing). update_user_streak lets any granted caller inflate
-- another user's streak/count. Both are only invoked from SECURITY DEFINER
-- triggers/functions owned by the migration role, which retain execute.
-- ----------------------------------------------------------------------------
ALTER FUNCTION public.send_notification(UUID, TEXT, TEXT, TEXT, UUID, TEXT, TEXT)
  SET search_path = public, extensions, pg_temp;

REVOKE ALL ON FUNCTION public.send_notification(UUID, TEXT, TEXT, TEXT, UUID, TEXT, TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_notification(UUID, TEXT, TEXT, TEXT, UUID, TEXT, TEXT)
  TO service_role;

ALTER FUNCTION public.update_user_streak(UUID)
  SET search_path = public, extensions, pg_temp;

REVOKE ALL ON FUNCTION public.update_user_streak(UUID)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_user_streak(UUID)
  TO service_role;

-- ----------------------------------------------------------------------------
-- 4. get_neighborhood_stats: authenticated callers are neighborhood-scoped
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_neighborhood_stats(p_neighborhood_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_stats JSONB;
BEGIN
  -- Service_role (auth.uid() IS NULL) and admins retain global access. Other
  -- authenticated users must be active and may only read their own
  -- neighborhood aggregate.
  IF auth.uid() IS NOT NULL
     AND (
       NOT public.is_active_account()
       OR (
         NOT public.is_admin()
         AND public.get_my_neighborhood_id() IS DISTINCT FROM p_neighborhood_id
       )
     ) THEN
    RAISE EXCEPTION 'Not authorized for this neighborhood' USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'total_reports', (SELECT COUNT(*) FROM waste_reports WHERE neighborhood_id = p_neighborhood_id),
    'pending_reports', (SELECT COUNT(*) FROM waste_reports WHERE neighborhood_id = p_neighborhood_id AND status = 'pending'),
    'completed_today', (SELECT COUNT(*) FROM waste_reports WHERE neighborhood_id = p_neighborhood_id AND status = 'completed' AND DATE(completed_at) = CURRENT_DATE),
    'completed_this_week', (SELECT COUNT(*) FROM waste_reports WHERE neighborhood_id = p_neighborhood_id AND status = 'completed' AND completed_at >= CURRENT_DATE - INTERVAL '7 days'),
    'avg_completion_hours', (
      SELECT ROUND(AVG(EXTRACT(EPOCH FROM (completed_at - created_at)) / 3600)::numeric, 2)
      FROM waste_reports
      WHERE neighborhood_id = p_neighborhood_id AND status = 'completed' AND completed_at >= CURRENT_DATE - INTERVAL '30 days'
    ),
    'total_residents', (SELECT COUNT(*) FROM profiles WHERE neighborhood_id = p_neighborhood_id AND role = 'resident'),
    'total_collectors', (SELECT COUNT(*) FROM profiles WHERE neighborhood_id = p_neighborhood_id AND role = 'collector'),
    'active_challenges', (SELECT COUNT(*) FROM challenges WHERE (neighborhood_id = p_neighborhood_id OR neighborhood_id IS NULL) AND status = 'active'),
    'sla_compliance_rate', (
      SELECT ROUND(
        100.0 * COUNT(*) FILTER (WHERE EXTRACT(EPOCH FROM (completed_at - created_at)) / 3600 <= 24) / NULLIF(COUNT(*), 0),
        2
      )
      FROM waste_reports
      WHERE neighborhood_id = p_neighborhood_id AND status = 'completed' AND completed_at >= CURRENT_DATE - INTERVAL '30 days'
    )
  ) INTO v_stats;

  RETURN v_stats;
END;
$$;

REVOKE ALL ON FUNCTION public.get_neighborhood_stats(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_neighborhood_stats(UUID) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5. fn_incremental_risk_update: expensive global aggregation -> service-role
--
-- Called by the SECURITY DEFINER trigger, which executes as the function owner,
-- so normal report inserts and status updates keep recalculating risk.
-- ----------------------------------------------------------------------------
ALTER FUNCTION public.fn_incremental_risk_update(TEXT)
  SET search_path = public, extensions, pg_temp;

REVOKE ALL ON FUNCTION public.fn_incremental_risk_update(TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_incremental_risk_update(TEXT)
  TO service_role;

-- ----------------------------------------------------------------------------
-- 6. model_calibration: remove permissive 00012 policies and write grants
--
-- predictive-engine.ts is the only consumer and always uses the service-role
-- client. Authenticated reads stay available through the 00013 policy, which
-- is re-created here idempotently so the table never falls open.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Allow read access to all users" ON public.model_calibration;
DROP POLICY IF EXISTS "Allow update access to service role" ON public.model_calibration;
DROP POLICY IF EXISTS "Allow insert access to service role" ON public.model_calibration;
DROP POLICY IF EXISTS "model_calibration_select_authenticated" ON public.model_calibration;

CREATE POLICY "model_calibration_select_authenticated"
  ON public.model_calibration
  FOR SELECT
  TO authenticated
  USING (public.is_active_account());

REVOKE ALL ON TABLE public.model_calibration FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.model_calibration TO authenticated;
GRANT ALL ON TABLE public.model_calibration TO service_role;

-- ----------------------------------------------------------------------------
-- 7. Pin search_path on the legacy authorization helpers used above
--
-- These SQL SECURITY DEFINER helpers were created without a pinned search_path
-- in 00002 and are reachable from RLS predicates and the functions above.
-- ----------------------------------------------------------------------------
ALTER FUNCTION public.get_my_neighborhood_id() SET search_path = public, pg_temp;
ALTER FUNCTION public.get_my_role() SET search_path = public, pg_temp;
ALTER FUNCTION public.is_admin() SET search_path = public, pg_temp;
ALTER FUNCTION public.is_collector() SET search_path = public, pg_temp;

-- Trigger-only and read-only helpers. They are either not directly callable
-- through PostgREST (trigger return type) or expose only public marketplace
-- data, but pinning removes the caller-controlled search_path entirely.
ALTER FUNCTION public.create_default_notification_preferences() SET search_path = public, pg_temp;
ALTER FUNCTION public.notify_report_status_change() SET search_path = public, pg_temp;
ALTER FUNCTION public.update_conversation_last_message() SET search_path = public, pg_temp;
ALTER FUNCTION public.create_report_conversation() SET search_path = public, pg_temp;
ALTER FUNCTION public.notify_new_message() SET search_path = public, pg_temp;
ALTER FUNCTION public.trigger_risk_update_on_report() SET search_path = public, pg_temp;
ALTER FUNCTION public.get_suggested_price(waste_category, geography, INTEGER) SET search_path = public, pg_temp;
ALTER FUNCTION public.get_listing_urgency_score(UUID, geography) SET search_path = public, pg_temp;
