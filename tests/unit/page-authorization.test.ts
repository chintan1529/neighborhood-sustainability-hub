import { describe, it, expect, beforeEach, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

// ── Hoisted mocks ────────────────────────────────────────────────────────────
const state = vi.hoisted(() => ({
  user: null as { id: string; email: string | null } | null,
  authError: null as { message: string } | null,
  profile: null as
    | {
        role: string;
        full_name: string | null;
        avatar_url: string | null;
        neighborhood_id: string | null;
        is_active: boolean | null;
      }
    | null,
  profileError: null as { message: string } | null,
  createAdminClientCalls: 0,
  redirects: [] as string[],
}));

vi.mock("@/lib/supabase/server", () => {
  const chain: any = {
    select: () => chain,
    eq: () => chain,
    single: () =>
      Promise.resolve({ data: state.profile, error: state.profileError }),
  };

  return {
    createClient: async () => ({
      auth: {
        getUser: async () => ({
          data: { user: state.user },
          error: state.authError,
        }),
      },
      from: () => chain,
    }),
    createAdminClient: () => {
      state.createAdminClientCalls += 1;
      return { admin: true };
    },
  };
});

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    state.redirects.push(url);
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

import {
  loadPageAuth,
  requireAdminPageClient,
  requirePageAuth,
} from "@/lib/page-auth";

beforeEach(() => {
  state.user = { id: "user-1", email: "user@example.com" };
  state.authError = null;
  state.profile = {
    role: "admin",
    full_name: "Test Admin",
    avatar_url: null,
    neighborhood_id: "nh-1",
    is_active: true,
  };
  state.profileError = null;
  state.createAdminClientCalls = 0;
  state.redirects = [];
});

describe("loadPageAuth account decisions", () => {
  it("allows an active admin", async () => {
    const result = await loadPageAuth();

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.profile.role).toBe("admin");
      expect(result.data.profile.is_active).toBe(true);
      expect(result.data.user.email).toBe("user@example.com");
    }
  });

  it("allows an active collector", async () => {
    state.profile = { ...state.profile!, role: "collector" };

    const result = await loadPageAuth();

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.profile.role).toBe("collector");
    }
  });

  it("denies an inactive admin", async () => {
    state.profile = { ...state.profile!, is_active: false };

    const result = await loadPageAuth();

    expect(result).toEqual({ ok: false, reason: "inactive" });
  });

  it("denies an inactive collector", async () => {
    state.profile = {
      ...state.profile!,
      role: "collector",
      is_active: false,
    };

    const result = await loadPageAuth();

    expect(result).toEqual({ ok: false, reason: "inactive" });
  });

  it("denies a missing profile", async () => {
    state.profile = null;
    state.profileError = { message: "no rows" };

    const result = await loadPageAuth();

    expect(result).toEqual({ ok: false, reason: "missing_profile" });
  });

  it("denies an unauthenticated request", async () => {
    state.user = null;

    const result = await loadPageAuth();

    expect(result).toEqual({ ok: false, reason: "unauthenticated" });
  });
});

describe("requirePageAuth redirects", () => {
  it("sends unauthenticated users to the login path", async () => {
    state.user = null;

    await expect(requirePageAuth(["admin"])).rejects.toThrow(
      "NEXT_REDIRECT:/auth/login",
    );
    expect(state.redirects).toEqual(["/auth/login"]);
  });

  it("supports the recycler login path", async () => {
    state.user = null;

    await expect(
      requirePageAuth(["recycler"], { loginPath: "/auth/login/recycler" }),
    ).rejects.toThrow("NEXT_REDIRECT:/auth/login/recycler");
    expect(state.redirects).toEqual(["/auth/login/recycler"]);
  });

  it("sends inactive accounts to the account-unavailable page", async () => {
    state.profile = { ...state.profile!, is_active: false };

    await expect(requirePageAuth(["admin"])).rejects.toThrow(
      "NEXT_REDIRECT:/auth/inactive",
    );
    expect(state.redirects).toEqual(["/auth/inactive"]);
  });

  it("sends missing profiles to the account-unavailable page", async () => {
    state.profile = null;
    state.profileError = { message: "no rows" };

    await expect(requirePageAuth(["admin"])).rejects.toThrow(
      "NEXT_REDIRECT:/auth/inactive",
    );
    expect(state.redirects).toEqual(["/auth/inactive"]);
  });

  it("keeps the wrong-role redirect for admin areas", async () => {
    state.profile = { ...state.profile!, role: "resident" };

    await expect(requirePageAuth(["admin"])).rejects.toThrow(
      "NEXT_REDIRECT:/resident",
    );
    expect(state.redirects).toEqual(["/resident"]);
  });

  it("supports a route-specific forbidden path", async () => {
    state.profile = { ...state.profile!, role: "collector" };

    await expect(
      requirePageAuth(["resident"], { forbiddenPath: "/" }),
    ).rejects.toThrow("NEXT_REDIRECT:/");
    expect(state.redirects).toEqual(["/"]);
  });

  it("returns the session for an allowed active role", async () => {
    const session = await requirePageAuth(["admin"]);

    expect(session.profile.role).toBe("admin");
    expect(state.redirects).toEqual([]);
  });
});

describe("requireAdminPageClient", () => {
  it("creates the service-role client only for an active admin", async () => {
    const client = await requireAdminPageClient();

    expect(client).toEqual({ admin: true });
    expect(state.createAdminClientCalls).toBe(1);
  });

  it("redirects an inactive admin before creating the service-role client", async () => {
    state.profile = { ...state.profile!, is_active: false };

    await expect(requireAdminPageClient()).rejects.toThrow(
      "NEXT_REDIRECT:/auth/inactive",
    );
    expect(state.createAdminClientCalls).toBe(0);
  });

  it("redirects a non-admin before creating the service-role client", async () => {
    state.profile = { ...state.profile!, role: "collector" };

    await expect(requireAdminPageClient()).rejects.toThrow(
      "NEXT_REDIRECT:/resident",
    );
    expect(state.createAdminClientCalls).toBe(0);
  });
});

// ── Structural wiring checks ─────────────────────────────────────────────────
function read(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return full.endsWith(".tsx") ? [full] : [];
  });
}

describe("page guards are wired into the application", () => {
  const layouts = [
    "src/app/admin/layout.tsx",
    "src/app/collector/layout.tsx",
    "src/app/recycler/layout.tsx",
    "src/app/resident/layout.tsx",
  ];

  it.each(layouts)("%s delegates to requirePageAuth", (file) => {
    const source = read(file);

    expect(source).toContain("requirePageAuth");
    expect(source).not.toContain("createClient(");
    expect(source).not.toMatch(/\.select\("role, full_name, avatar_url"\)/);
  });

  it("no admin page calls createAdminClient directly", () => {
    const files = walk(resolve(process.cwd(), "src/app/admin"));

    for (const file of files) {
      expect(readFileSync(file, "utf8")).not.toContain("createAdminClient(");
    }
  });

  it("the ten service-role admin pages use requireAdminPageClient", () => {
    const expected = [
      "src/app/admin/page.tsx",
      "src/app/admin/users/page.tsx",
      "src/app/admin/workshops/page.tsx",
      "src/app/admin/intelligence/page.tsx",
      "src/app/admin/transfer-stations/page.tsx",
      "src/app/admin/reviews/page.tsx",
      "src/app/admin/reports/page.tsx",
      "src/app/admin/complaints/page.tsx",
      "src/app/admin/badges/page.tsx",
      "src/app/admin/challenges/page.tsx",
    ];

    for (const file of expected) {
      expect(read(file)).toContain("requireAdminPageClient()");
    }
  });

  it("middleware checks is_active and redirects unavailable accounts", () => {
    const source = read("src/lib/supabase/middleware.ts");

    expect(source).toContain('select("role, is_active")');
    expect(source).toContain('"/auth/inactive"');
    expect(source).toContain("profile.is_active === false");
  });

  it("the account-unavailable page offers a server-side sign out", () => {
    const source = read("src/app/auth/inactive/page.tsx");

    expect(source).toContain("signout");
    expect(source).toContain("<form action={signout}>");
  });
});
