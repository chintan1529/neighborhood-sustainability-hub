import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";

const ACCOUNT_UNAVAILABLE_PATH = "/auth/inactive";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return request.cookies.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({ name, value, ...options });
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          response.cookies.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({ name, value: "", ...options });
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          response.cookies.set({ name, value: "", ...options });
        },
      },
    },
  );

  // Refresh session if expired
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Protected routes
  const protectedRoutes = ["/resident", "/collector", "/recycler", "/admin"];
  const isProtectedRoute = protectedRoutes.some((route) =>
    request.nextUrl.pathname.startsWith(route),
  );

  // Auth routes redirect if logged in
  const authRoutes = ["/auth/login", "/auth/signup"];
  const isAuthRoute = authRoutes.some((route) =>
    request.nextUrl.pathname.startsWith(route),
  );

  if (isProtectedRoute && !user) {
    const redirectUrl = new URL("/auth/login", request.url);
    redirectUrl.searchParams.set("redirectTo", request.nextUrl.pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // Load the profile once for both protected and auth routes. Activity is
  // database-owned and must be enforced before either role routing branch.
  let profile: { role?: string; is_active?: boolean } | null = null;

  if (user && (isProtectedRoute || isAuthRoute)) {
    const { data } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .single();

    profile = (data as { role?: string; is_active?: boolean } | null) ?? null;
  }

  // Inactive or missing profiles cannot reach protected pages or the
  // logged-in auth redirect. /auth/inactive is public and is not matched here.
  if (
    user &&
    (isProtectedRoute || isAuthRoute) &&
    (!profile || profile.is_active === false)
  ) {
    return NextResponse.redirect(new URL(ACCOUNT_UNAVAILABLE_PATH, request.url));
  }

  // Role-based route enforcement
  if (isProtectedRoute && user) {
    const userRole = profile?.role || "resident";
    const pathname = request.nextUrl.pathname;

    // Define which roles can access which route prefixes
    const routeRoleMap: Record<string, string[]> = {
      "/admin": ["admin"],
      "/collector": ["collector", "admin"],
      "/recycler": ["recycler", "admin"],
      "/resident": ["resident", "admin"],
    };

    for (const [routePrefix, allowedRoles] of Object.entries(routeRoleMap)) {
      if (
        pathname.startsWith(routePrefix) &&
        !allowedRoles.includes(userRole)
      ) {
        // Redirect to the user's own dashboard
        const roleRoutes: Record<string, string> = {
          resident: "/resident",
          collector: "/collector",
          recycler: "/recycler",
          admin: "/admin",
        };
        const redirectPath = roleRoutes[userRole] || "/resident";
        return NextResponse.redirect(new URL(redirectPath, request.url));
      }
    }
  }

  if (isAuthRoute && user) {
    // Get user's role and redirect accordingly
    const roleRoutes: Record<string, string> = {
      resident: "/resident",
      collector: "/collector",
      recycler: "/recycler",
      admin: "/admin",
    };

    const redirectPath = roleRoutes[profile?.role || "resident"] || "/resident";
    return NextResponse.redirect(new URL(redirectPath, request.url));
  }

  return response;
}
