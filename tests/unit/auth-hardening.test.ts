import { describe, it, expect, beforeEach, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: null as { id: string; email: string } | null,
  authError: null as { message: string } | null,
  profile: null as any,
  profileError: null as { message: string } | null,
  createAdminCalls: 0,
  summaryCalls: 0,
}));

vi.mock("@/lib/supabase/server", () => {
  const chainFor = (table: string) => {
    const result =
      table === "profiles"
        ? { data: state.profile, error: state.profileError }
        : { data: [], error: null };

    const chain: any = {
      select: () => chain,
      eq: () => chain,
      in: () => chain,
      order: () => chain,
      limit: () => chain,
      single: () => Promise.resolve(result),
      then: (onFulfilled: any, onRejected: any) =>
        Promise.resolve(result).then(onFulfilled, onRejected),
    };
    return chain;
  };

  return {
    createClient: async () => ({
      auth: {
        getUser: async () => ({
          data: { user: state.user },
          error: state.authError,
        }),
      },
      from: (table: string) => chainFor(table),
    }),
    createAdminClient: () => {
      state.createAdminCalls += 1;
      return { from: (table: string) => chainFor(table) };
    },
  };
});

vi.mock("@/lib/predictive-engine", () => ({
  getPredictionSummary: async () => {
    state.summaryCalls += 1;
    return { metrics: {} };
  },
  expireMissedPredictions: async () => ({ expiredCount: 0 }),
  generatePredictions: async () => ({
    predictions: [],
    candidateCount: 0,
    filteredOut: 0,
    rescuedCount: 0,
    source: "test",
    threshold: 0.6,
    weights: {},
  }),
  getRouteReadyPredictions: async () => [],
}));

import { requireAuth } from "@/lib/auth";
import { GET as feedbackGET } from "@/app/api/feedback/route";

const ACTIVE_PROFILE = {
  role: "resident",
  neighborhood_id: "nh-1",
  full_name: "Test Resident",
  is_active: true,
};

beforeEach(() => {
  state.user = { id: "user-1", email: "user@example.com" };
  state.authError = null;
  state.profile = { ...ACTIVE_PROFILE };
  state.profileError = null;
  state.createAdminCalls = 0;
  state.summaryCalls = 0;
});

describe("requireAuth account activity", () => {
  it("allows an active authenticated account", async () => {
    const result = await requireAuth();

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.profile.role).toBe("resident");
      expect(result.data.profile.neighborhood_id).toBe("nh-1");
    }
  });

  it("rejects an inactive account", async () => {
    state.profile = { ...ACTIVE_PROFILE, is_active: false };

    const result = await requireAuth();

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("Account inactive");
    }
  });

  it("rejects a missing profile", async () => {
    state.profile = null;
    state.profileError = { message: "no rows" };

    const result = await requireAuth();

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("Profile not found");
    }
  });

  it("rejects an invalid or expired session", async () => {
    state.user = null;
    state.authError = { message: "JWT expired" };

    const result = await requireAuth();

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("Not authenticated");
    }
  });

  it("rejects a missing session", async () => {
    state.user = null;

    const result = await requireAuth();

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe("Not authenticated");
    }
  });
});

describe("routes inherit the activity check", () => {
  it("denies an inactive account at the API boundary", async () => {
    state.user = { id: "admin-1", email: "admin@example.com" };
    state.profile = {
      ...ACTIVE_PROFILE,
      role: "admin",
      is_active: false,
    };

    const response = await feedbackGET();

    expect(response.status).toBe(401);
    expect(state.createAdminCalls).toBe(0);
    expect(state.summaryCalls).toBe(0);
  });

  it("continues to allow an active administrator", async () => {
    state.user = { id: "admin-1", email: "admin@example.com" };
    state.profile = { ...ACTIVE_PROFILE, role: "admin" };

    const response = await feedbackGET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(state.createAdminCalls).toBe(1);
    expect(state.summaryCalls).toBe(1);
  });
});
