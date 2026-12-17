// ============================================================================
// Server-side page authorization
//
// Shared by App Router layouts (and by admin pages that create a service-role
// client). This is intentionally separate from src/lib/auth.ts because that
// helper is shaped for API routes and server actions, while page guards need
// next/navigation redirects with route-specific destinations.
// ============================================================================

import { redirect } from "next/navigation";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/database";

/** Public landing page for inactive, missing, or unavailable accounts. */
export const ACCOUNT_UNAVAILABLE_PATH = "/auth/inactive";

export interface PageSession {
  user: { id: string; email: string };
  profile: {
    role: UserRole;
    full_name: string | null;
    avatar_url: string | null;
    neighborhood_id: string | null;
    is_active: boolean;
  };
}

export type PageAuthResult =
  | { ok: true; data: PageSession }
  | {
      ok: false;
      reason: "unauthenticated" | "inactive" | "missing_profile";
    };

/**
 * Resolve the current page session from the server-verified Supabase user.
 *
 * A missing profile and an explicitly inactive profile are both denied. The
 * server-side `auth.getUser()` call is the authority; no client value is read.
 */
export async function loadPageAuth(): Promise<PageAuthResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { ok: false, reason: "unauthenticated" };
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("role, full_name, avatar_url, neighborhood_id, is_active")
    .eq("id", user.id)
    .single();

  if (error || !data) {
    return { ok: false, reason: "missing_profile" };
  }

  const profile = data as {
    role: UserRole;
    full_name: string | null;
    avatar_url: string | null;
    neighborhood_id: string | null;
    is_active: boolean | null;
  };

  if (profile.is_active === false) {
    return { ok: false, reason: "inactive" };
  }

  return {
    ok: true,
    data: {
      user: { id: user.id, email: user.email ?? "" },
      profile: {
        role: profile.role,
        full_name: profile.full_name,
        avatar_url: profile.avatar_url,
        neighborhood_id: profile.neighborhood_id,
        is_active: profile.is_active ?? true,
      },
    },
  };
}

/**
 * Require an active account with one of `allowedRoles`, redirecting otherwise.
 *
 * - unauthenticated -> loginPath (defaults to /auth/login)
 * - inactive / missing profile -> /auth/inactive
 * - wrong role -> forbiddenPath (defaults to /resident)
 */
export async function requirePageAuth(
  allowedRoles: UserRole[],
  options: { loginPath?: string; forbiddenPath?: string } = {},
): Promise<PageSession> {
  const result = await loadPageAuth();

  if (!result.ok) {
    if (result.reason === "unauthenticated") {
      redirect(options.loginPath ?? "/auth/login");
    }

    redirect(ACCOUNT_UNAVAILABLE_PATH);
  }

  if (!allowedRoles.includes(result.data.profile.role)) {
    redirect(options.forbiddenPath ?? "/resident");
  }

  return result.data;
}

/**
 * Return a service-role client only after the current page user is confirmed
 * as an active administrator. Admin pages must use this instead of calling
 * `createAdminClient()` directly so the page cannot render privileged data
 * before the layout guard runs.
 */
export async function requireAdminPageClient() {
  await requirePageAuth(["admin"]);
  return createAdminClient();
}
