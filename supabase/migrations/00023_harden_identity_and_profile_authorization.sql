-- ============================================================================
-- 00023_harden_identity_and_profile_authorization.sql
--
-- P0.1 identity hardening. This migration supersedes the signup behaviour in
-- 00022 and the self-service profile policy in 00002 without editing either
-- already-applied migration.
--
--   1. Public signup may only resolve to resident / collector / recycler.
--      Missing, malformed or privileged role metadata falls back to resident.
--      Administrators cannot be provisioned from client-controlled metadata.
--   2. Account owners may not change their own role, neighborhood_id or
--      is_active flag through a normal profile update.
--   3. Neighborhood assignment remains possible through a trusted,
--      admin-only SECURITY DEFINER function.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Database-controlled signup role assignment
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  requested_role text;
  resolved_role public.user_role;
BEGIN
  -- Client metadata is only ever consulted for the non-privileged allowlist.
  requested_role := trim(lower(coalesce(NEW.raw_user_meta_data->>'role', '')));

  resolved_role := CASE requested_role
    WHEN 'resident'  THEN 'resident'::public.user_role
    WHEN 'collector' THEN 'collector'::public.user_role
    WHEN 'recycler'  THEN 'recycler'::public.user_role
    ELSE 'resident'::public.user_role
  END;

  INSERT INTO public.profiles (id, full_name, avatar_url, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.raw_user_meta_data->>'avatar_url',
    resolved_role
  );

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 2. Pin privileged columns on self-service profile updates
--
-- The subqueries read the pre-update row (the new row version is not visible
-- to the same command), so these comparisons pin the existing values while
-- leaving display name, phone, avatar and other editable fields untouched.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;

CREATE POLICY "profiles_update_own"
  ON public.profiles
  FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role IS NOT DISTINCT FROM (
      SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()
    )
    AND neighborhood_id IS NOT DISTINCT FROM (
      SELECT p.neighborhood_id FROM public.profiles p WHERE p.id = auth.uid()
    )
    AND is_active IS NOT DISTINCT FROM (
      SELECT p.is_active FROM public.profiles p WHERE p.id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 3. Trusted administrative neighborhood assignment
--
-- Bypasses the self-service pin above only for an authenticated administrator.
-- Service-role and direct database operations retain their existing ability to
-- provision accounts and neighborhoods.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_user_neighborhood(
  p_user_id uuid,
  p_neighborhood_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;

  IF p_neighborhood_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.neighborhoods WHERE id = p_neighborhood_id
  ) THEN
    RAISE EXCEPTION 'Neighborhood not found' USING ERRCODE = '23503';
  END IF;

  UPDATE public.profiles
  SET neighborhood_id = p_neighborhood_id
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_user_neighborhood(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_user_neighborhood(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_neighborhood(uuid, uuid) TO service_role;
