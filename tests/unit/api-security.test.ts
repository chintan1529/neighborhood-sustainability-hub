import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

// Shared, hoisted state so the module mocks can see it.
const state = vi.hoisted(() => ({
  user: null as { id: string; email: string } | null,
  role: null as string | null,
  profileError: false,
  visibleReportIds: [] as string[],
  calls: {
    createAdminClient: 0,
    getPredictionSummary: 0,
    expireMissedPredictions: 0,
    generatePredictions: 0,
    serviceTables: [] as string[],
  },
}));

vi.mock("@/lib/supabase/server", () => {
  const resultFor = (table: string) => {
    if (table === "profiles") {
      if (state.profileError) {
        return { data: null, error: { message: "profile lookup failed" } };
      }
      return {
        data: {
          role: state.role,
          neighborhood_id: "nh-1",
          full_name: "Test User",
        },
        error: null,
      };
    }
    if (table === "waste_reports") {
      return {
        data: state.visibleReportIds.map((id) => ({
          id,
          latitude: 12.9716,
          longitude: 77.5946,
          status: "pending",
          predicted_class: "mixed",
          confirmed_class: null,
          prediction_confidence: 0.8,
          quantity_estimate: "medium",
          created_at: "2026-12-12T00:00:00.000Z",
          address_text: "Test address",
        })),
        error: null,
      };
    }
    return { data: [], error: null };
  };

  const chainFor = (table: string) => {
    const result = resultFor(table);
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
        getUser: async () => ({ data: { user: state.user }, error: null }),
      },
      from: (table: string) => chainFor(table),
    }),
    createAdminClient: () => {
      state.calls.createAdminClient += 1;
      return { from: (table: string) => chainFor(table) };
    },
  };
});

vi.mock("@/lib/predictive-engine", () => ({
  getPredictionSummary: async () => {
    state.calls.getPredictionSummary += 1;
    return { metrics: { accuracy: 0.5 }, predictions: [] };
  },
  expireMissedPredictions: async () => {
    state.calls.expireMissedPredictions += 1;
    return { expiredCount: 0 };
  },
  generatePredictions: async () => {
    state.calls.generatePredictions += 1;
    return {
      predictions: [],
      candidateCount: 0,
      filteredOut: 0,
      rescuedCount: 0,
      source: "test",
      threshold: 0.6,
      weights: {},
    };
  },
  getRouteReadyPredictions: async () => [],
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (table: string) => {
      state.calls.serviceTables.push(table);
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        insert: () => Promise.resolve({ error: null }),
        then: (onFulfilled: any, onRejected: any) =>
          Promise.resolve({ data: [], error: null }).then(
            onFulfilled,
            onRejected,
          ),
      };
      return chain;
    },
  }),
}));

import { GET as feedbackGET, POST as feedbackPOST } from "@/app/api/feedback/route";
import { POST as optimizeRoutePOST } from "@/app/api/optimize-route/route";
import { GET as cronGET } from "@/app/api/cron/predictions/route";

const VALID_REPORT = {
  id: "11111111-1111-1111-1111-111111111111",
  latitude: 12.9716,
  longitude: 77.5946,
  wasteType: "mixed",
  quantity: "medium",
  createdAt: "2026-12-12T00:00:00.000Z",
  address: "Test address",
  status: "pending",
};

function requestWithBody(body: unknown) {
  return { json: async () => body } as any;
}

function requestWithHeaders(headers: Record<string, string> = {}) {
  return { headers: new Headers(headers) } as any;
}

beforeEach(() => {
  state.user = null;
  state.role = null;
  state.profileError = false;
  state.visibleReportIds = [];
  state.calls = {
    createAdminClient: 0,
    getPredictionSummary: 0,
    expireMissedPredictions: 0,
    generatePredictions: 0,
    serviceTables: [],
  };
  delete process.env.CRON_SECRET;
});

afterEach(() => {
  delete process.env.CRON_SECRET;
  vi.restoreAllMocks();
});

describe("Task 1 — /api/debug-db is removed", () => {
  it("does not ship a debug-db route handler", () => {
    const routePath = resolve(
      process.cwd(),
      "src/app/api/debug-db/route.ts",
    );
    const routeDirectory = resolve(process.cwd(), "src/app/api/debug-db");
    expect(existsSync(routePath)).toBe(false);
    expect(existsSync(routeDirectory)).toBe(false);
  });
});

describe("Task 2 — /api/feedback GET authorization", () => {
  it("rejects unauthenticated callers without touching admin data", async () => {
    const response = await feedbackGET();

    expect(response.status).toBe(401);
    expect(state.calls.createAdminClient).toBe(0);
    expect(state.calls.getPredictionSummary).toBe(0);
  });

  it("rejects an authenticated resident", async () => {
    state.user = { id: "resident-1", email: "resident@example.com" };
    state.role = "resident";

    const response = await feedbackGET();

    expect(response.status).toBe(403);
    expect(state.calls.createAdminClient).toBe(0);
    expect(state.calls.getPredictionSummary).toBe(0);
  });

  it("allows an authenticated administrator", async () => {
    state.user = { id: "admin-1", email: "admin@example.com" };
    state.role = "admin";

    const response = await feedbackGET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(state.calls.getPredictionSummary).toBe(1);
    expect(state.calls.createAdminClient).toBe(1);
  });

  it("preserves the admin-only POST feedback trigger", async () => {
    const unauthenticated = await feedbackPOST();
    expect(unauthenticated.status).toBe(401);
    expect(state.calls.expireMissedPredictions).toBe(0);

    state.user = { id: "admin-1", email: "admin@example.com" };
    state.role = "admin";

    const authorized = await feedbackPOST();
    expect(authorized.status).toBe(200);
    expect(state.calls.expireMissedPredictions).toBe(1);
  });
});

describe("Task 3 — /api/optimize-route authorization and validation", () => {
  it("rejects unauthenticated callers", async () => {
    const response = await optimizeRoutePOST(
      requestWithBody({
        collectorLat: 12.97,
        collectorLng: 77.59,
        reports: [],
      }),
    );

    expect(response.status).toBe(401);
  });

  it("rejects an authenticated resident", async () => {
    state.user = { id: "resident-1", email: "resident@example.com" };
    state.role = "resident";

    const response = await optimizeRoutePOST(
      requestWithBody({
        collectorLat: 12.97,
        collectorLng: 77.59,
        reports: [VALID_REPORT],
      }),
    );

    expect(response.status).toBe(403);
  });

  it("rejects a collector requesting reports outside their scope", async () => {
    state.user = { id: "collector-1", email: "collector@example.com" };
    state.role = "collector";
    state.visibleReportIds = [];

    const response = await optimizeRoutePOST(
      requestWithBody({
        collectorLat: 12.97,
        collectorLng: 77.59,
        reports: [VALID_REPORT],
      }),
    );

    expect(response.status).toBe(403);
  });

  it("rejects malformed request data", async () => {
    state.user = { id: "collector-1", email: "collector@example.com" };
    state.role = "collector";
    state.visibleReportIds = [VALID_REPORT.id];

    const response = await optimizeRoutePOST(
      requestWithBody({
        collectorLat: "not-a-number",
        collectorLng: 77.59,
        reports: [VALID_REPORT],
      }),
    );

    expect(response.status).toBe(400);
  });

  it("allows a collector to optimize their own visible reports", async () => {
    state.user = { id: "collector-1", email: "collector@example.com" };
    state.role = "collector";
    state.visibleReportIds = [VALID_REPORT.id];

    const response = await optimizeRoutePOST(
      requestWithBody({
        collectorLat: 12.97,
        collectorLng: 77.59,
        reports: [VALID_REPORT],
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.route.totalStops).toBe(1);
  });
});

describe("Task 4 — /api/cron/predictions authentication", () => {
  it("fails closed when CRON_SECRET is missing", async () => {
    delete process.env.CRON_SECRET;

    const response = await cronGET(
      requestWithHeaders({ authorization: "Bearer anything" }),
    );

    expect(response.status).toBe(401);
    expect(state.calls.generatePredictions).toBe(0);
    expect(state.calls.expireMissedPredictions).toBe(0);
  });

  it("rejects an incorrect secret", async () => {
    process.env.CRON_SECRET = "correct-secret";

    const response = await cronGET(
      requestWithHeaders({ authorization: "Bearer wrong-secret" }),
    );

    expect(response.status).toBe(401);
    expect(state.calls.generatePredictions).toBe(0);
    expect(state.calls.expireMissedPredictions).toBe(0);
  });

  it("allows execution with the correct secret", async () => {
    process.env.CRON_SECRET = "correct-secret";

    const response = await cronGET(
      requestWithHeaders({ authorization: "Bearer correct-secret" }),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.success).toBe(true);
    expect(state.calls.generatePredictions).toBe(1);
    expect(state.calls.expireMissedPredictions).toBe(1);
  });
});
