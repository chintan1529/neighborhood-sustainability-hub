import { describe, it, expect, beforeEach, vi } from "vitest";
import { NextRequest } from "next/server";

// Shared, hoisted state for the service/client boundaries.
const state = vi.hoisted(() => ({
  user: { id: "collector-1", email: "collector@example.com" } as {
    id: string;
    email: string;
  } | null,
  profile: {
    role: "collector" as string,
    neighborhood_id: "nh-1" as string | null,
    full_name: "Test Collector",
    is_active: true,
  },
  reportRows: [] as Array<Record<string, any>>,
  routePredictions: [] as Array<Record<string, any>>,
  routeScope: null as Record<string, unknown> | null,
  inserts: [] as Array<{ table: string; payload: any }>,
}));

function resolveTable(table: string) {
  if (table === "profiles") {
    return { data: state.profile, error: null };
  }
  if (table === "waste_reports") {
    return { data: state.reportRows, error: null };
  }
  if (table === "transfer_stations") {
    return { data: [], error: null };
  }
  return { data: [], error: null };
}

function makeQuery(table: string) {
  const chain: any = {
    select: () => chain,
    eq: () => chain,
    in: () => chain,
    order: () => chain,
    limit: () => chain,
    single: () => Promise.resolve(resolveTable(table)),
    maybeSingle: () => Promise.resolve(resolveTable(table)),
    insert: (payload: any) => {
      state.inserts.push({ table, payload });
      return Promise.resolve({ error: null });
    },
    then: (onFulfilled: any, onRejected: any) =>
      Promise.resolve(resolveTable(table)).then(onFulfilled, onRejected),
  };
  return chain;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: state.user }, error: null }),
    },
    from: (table: string) => makeQuery(table),
  }),
  createAdminClient: () => ({ from: (table: string) => makeQuery(table) }),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: (table: string) => makeQuery(table) }),
}));

vi.mock("@/lib/predictive-engine", () => ({
  getRouteReadyPredictions: async (scope?: Record<string, unknown>) => {
    state.routeScope = scope ?? null;
    const isNeighborhood = scope?.kind === "neighborhood";
    const neighborhoodId = scope?.neighborhoodId as string | null | undefined;
    if (!isNeighborhood) return state.routePredictions;
    if (!neighborhoodId) return [];
    return state.routePredictions.filter(
      (prediction) =>
        !("neighborhood_id" in prediction) ||
        prediction.neighborhood_id === neighborhoodId,
    );
  },
}));

import { POST as optimizePOST } from "@/app/api/optimize-route/route";
import {
  MAX_ROUTE_STOPS,
  MAX_TWO_OPT_ITERATIONS,
  twoOptImprove,
} from "@/lib/route-optimizer";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

const BASE_TIME = "2026-01-01T00:00:00.000Z";

function requestReport(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    latitude: 12.9,
    longitude: 77.6,
    wasteType: "mixed",
    quantity: "small",
    createdAt: BASE_TIME,
    address: "Client address",
    status: "pending",
    ...overrides,
  };
}

function dbReport(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    latitude: 12.9,
    longitude: 77.6,
    status: "pending",
    assigned_to: null,
    predicted_class: "mixed",
    confirmed_class: null,
    prediction_confidence: 0.8,
    quantity_estimate: "small",
    created_at: BASE_TIME,
    address_text: "DB address",
    ...overrides,
  };
}

function body(overrides: Record<string, unknown> = {}) {
  return {
    collectorLat: 12.91,
    collectorLng: 77.61,
    reports: [],
    ...overrides,
  };
}

function post(payload: unknown) {
  return new NextRequest("http://localhost/api/optimize-route", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
}

// Bypasses JSON serialization so non-finite numbers can be exercised.
function postDirect(payload: unknown) {
  return { json: async () => payload } as any;
}

function activePrediction(id: string, latitude: number, longitude: number) {
  return {
    id,
    latitude,
    longitude,
    predicted_category: "plastic",
    geohash: `zone-${id}`,
    base_confidence: 0.9,
    final_weight: 0.9,
  };
}

let userCounter = 0;

beforeEach(() => {
  userCounter += 1;
  state.user = {
    id: `collector-${userCounter}`,
    email: "collector@example.com",
  };
  state.profile = {
    role: "collector",
    neighborhood_id: "nh-1",
    full_name: "Test Collector",
    is_active: true,
  };
  state.reportRows = [];
  state.routePredictions = [];
  state.routeScope = null;
  state.inserts = [];
});

describe("optimize-route coordinate validation", () => {
  it("rejects a missing latitude", async () => {
    const report = requestReport("r1");
    delete (report as any).latitude;

    const response = await optimizePOST(
      post(body({ reports: [report] })),
    );
    expect(response.status).toBe(400);
  });

  it("rejects a null coordinate", async () => {
    const response = await optimizePOST(
      post(body({ reports: [requestReport("r1", { latitude: null })] })),
    );
    expect(response.status).toBe(400);
  });

  it("rejects non-finite coordinates", async () => {
    const response = await optimizePOST(
      postDirect(
        body({ reports: [requestReport("r1", { latitude: Infinity })] }),
      ),
    );
    expect(response.status).toBe(400);
  });

  it("rejects out-of-range latitude and longitude", async () => {
    const badLat = await optimizePOST(
      post(body({ reports: [requestReport("r1", { latitude: 91 })] })),
    );
    expect(badLat.status).toBe(400);

    const badLng = await optimizePOST(
      post(body({ reports: [requestReport("r1", { longitude: 181 })] })),
    );
    expect(badLng.status).toBe(400);
  });

  it("rejects invalid coordinates supplied by the database", async () => {
    state.reportRows = [dbReport("r1", { latitude: null })];
    const response = await optimizePOST(
      post(body({ reports: [requestReport("r1")] })),
    );
    expect(response.status).toBe(400);
  });
});

describe("optimize-route request trust boundary", () => {
  it("rejects client-supplied ownership fields", async () => {
    const response = await optimizePOST(
      post(
        body({
          neighborhood_id: "nh-2",
          reports: [requestReport("r1", { assigned_to: "collector-2" })],
        }),
      ),
    );
    expect(response.status).toBe(400);
  });

  it("deduplicates repeated report ids", async () => {
    state.reportRows = [dbReport("r1")];

    const response = await optimizePOST(
      post(body({ reports: [requestReport("r1"), requestReport("r1")] })),
    );
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.route.totalStops).toBe(1);
    expect(result.route.stops[0].report.id).toBe("r1");
  });
  it("deduplicates repeated prediction ids", async () => {
    state.routePredictions = [
      activePrediction("dup", 12.9, 77.6),
      activePrediction("dup", 12.9, 77.6),
    ];

    const response = await optimizePOST(post(body({ reports: [] })));
    expect(response.status).toBe(200);
    const result = await response.json();
    const ids = result.route.stops.map(
      (stop: { report: { id: string } }) => stop.report.id,
    );
    expect(ids.filter((id: string) => id === "pred-dup")).toHaveLength(1);
  });
});

describe("optimize-route eligibility", () => {
  it("excludes completed and cancelled reports", async () => {
    state.reportRows = [
      dbReport("done", { status: "completed" }),
      dbReport("cancelled", { status: "cancelled" }),
    ];

    const response = await optimizePOST(
      post(
        body({
          reports: [requestReport("done"), requestReport("cancelled")],
        }),
      ),
    );
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.route.totalStops).toBe(0);
  });

  it("excludes reports assigned to another collector", async () => {
    state.reportRows = [
      dbReport("other", { status: "assigned", assigned_to: "another-collector" }),
    ];

    const response = await optimizePOST(
      post(body({ reports: [requestReport("other")] })),
    );
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.route.totalStops).toBe(0);
  });

  it("includes reports assigned to the requesting collector", async () => {
    state.reportRows = [
      dbReport("mine", { status: "assigned", assigned_to: state.user!.id }),
      dbReport("pending"),
    ];

    const response = await optimizePOST(
      post(body({ reports: [requestReport("mine"), requestReport("pending")] })),
    );
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.route.totalStops).toBe(2);
    const ids = result.route.stops.map(
      (stop: { report: { id: string } }) => stop.report.id,
    );
    expect(ids).toContain("mine");
    expect(ids).toContain("pending");
  });
});

describe("optimize-route resource bounds", () => {
  it("enforces the combined route-stop cap", async () => {
    const reports = Array.from({ length: 40 }, (_, index) =>
      dbReport(`r${index}`, {
        latitude: 10 + index * 0.001,
        longitude: 70 + index * 0.001,
      }),
    );
    state.reportRows = reports;
    state.routePredictions = Array.from({ length: 20 }, (_, index) =>
      activePrediction(`p${index}`, 20 + index * 0.001, 80 + index * 0.001),
    );

    const response = await optimizePOST(
      post(
        body({
          reports: reports.map((_row, index) =>
            requestReport(`r${index}`, {
              latitude: 10 + index * 0.001,
              longitude: 70 + index * 0.001,
            }),
          ),
        }),
      ),
    );
    expect(response.status).toBe(200);
    const result = await response.json();
    expect(result.route.stops).toHaveLength(MAX_ROUTE_STOPS);
    expect(result.route.totalStops).toBe(MAX_ROUTE_STOPS);
  });

  it("bounds 2-opt work with an iteration cap", () => {
    const matrix = [
      [0, 10, 1],
      [10, 0, 10],
      [1, 10, 0],
    ];
    const tour = [0, 1, 2];

    // Zero passes means the tour is returned unchanged even when an
    // improving swap exists.
    expect(twoOptImprove(tour, matrix, 0)).toEqual(tour);
    // The default bounded solver still finds the improvement.
    expect(twoOptImprove(tour, matrix)).toEqual([0, 2, 1]);
    expect(Number.isFinite(MAX_TWO_OPT_ITERATIONS)).toBe(true);
    expect(MAX_TWO_OPT_ITERATIONS).toBeGreaterThan(0);
    expect(MAX_TWO_OPT_ITERATIONS).toBeLessThanOrEqual(100);
  });

  it("rate-limits per user and returns Retry-After", async () => {
    const userId = "rate-limited-user";
    state.user = { id: userId, email: "rate@example.com" };

    for (let i = 0; i < RATE_LIMITS.routeOptimize.maxTokens; i++) {
      checkRateLimit(`optimize-route:${userId}`, RATE_LIMITS.routeOptimize);
    }

    const response = await optimizePOST(
      post(body({ collectorLat: 12.9, collectorLng: 77.6, reports: [] })),
    );
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBeTruthy();
  });
});

describe("optimize-route neighborhood isolation", () => {
  it("only injects the collector's neighborhood predictions", async () => {
    state.profile = {
      role: "collector",
      neighborhood_id: "nh-1",
      full_name: "Test Collector",
      is_active: true,
    };
    state.routePredictions = [
      { ...activePrediction("own", 12.9, 77.6), neighborhood_id: "nh-1" },
      { ...activePrediction("other", 12.95, 77.65), neighborhood_id: "nh-2" },
    ];

    const response = await optimizePOST(post(body({ reports: [] })));
    expect(response.status).toBe(200);
    const result = await response.json();
    const ids = result.route.stops.map(
      (stop: { report: { id: string } }) => stop.report.id,
    );
    expect(ids).toContain("pred-own");
    expect(ids).not.toContain("pred-other");
    expect(state.routeScope).toEqual({
      kind: "neighborhood",
      neighborhoodId: "nh-1",
    });
  });
});
