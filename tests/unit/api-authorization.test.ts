import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";

// ── Shared, hoisted mock state ────────────────────────────────────────────────
const state = vi.hoisted(() => ({
  user: null as { id: string; email: string } | null,
  authError: null as { message: string } | null,
  profile: null as {
    role: string;
    neighborhood_id: string | null;
    full_name: string | null;
    is_active: boolean;
  } | null,
  profileError: null as { message: string } | null,
  reports: [] as Array<Record<string, unknown>>,
  reportsError: null as { message: string } | null,
  transferStations: [] as Array<Record<string, unknown>>,
  summaryError: null as Error | null,
  expireError: null as Error | null,
  routePredictions: [] as Array<Record<string, unknown>>,
  summaryPredictions: [] as Array<Record<string, unknown>>,
  summaryScope: null as Record<string, unknown> | null,
  routeScope: null as Record<string, unknown> | null,
  calls: {
    generate: 0,
    summary: 0,
    expire: 0,
    seed: 0,
    recalc: 0,
    routePredictions: 0,
  },
}));

function resolveTable(table: string, q: any) {
  if (table === "profiles") {
    return { data: state.profile, error: state.profileError };
  }

  if (table === "waste_reports") {
    let rows = [...state.reports];
    if (q.ids) rows = rows.filter((row) => q.ids.includes(row.id));
    if (q.eq.user_id) rows = rows.filter((row) => row.user_id === q.eq.user_id);
    if (q.eq.status) rows = rows.filter((row) => row.status === q.eq.status);
    if (q.statuses) {
      rows = rows.filter((row) => q.statuses.includes(row.status));
    }
    return { data: rows, error: state.reportsError };
  }

  if (table === "transfer_stations") {
    return { data: state.transferStations, error: null };
  }

  return { data: [], error: null };
}

function makeQuery(table: string) {
  const q: any = { eq: {}, ids: null, statuses: null };

  const chain: any = {
    select: () => chain,
    eq: (column: string, value: unknown) => {
      q.eq[column] = value;
      return chain;
    },
    in: (column: string, values: unknown[]) => {
      if (column === "id") q.ids = values;
      if (column === "status") q.statuses = values;
      return chain;
    },
    order: () => chain,
    limit: () => chain,
    gte: () => chain,
    lte: () => chain,
    insert: () => chain,
    update: () => chain,
    delete: () => chain,
    single: () => Promise.resolve(resolveTable(table, q)),
    maybeSingle: () => Promise.resolve(resolveTable(table, q)),
    then: (onFulfilled: any, onRejected: any) =>
      Promise.resolve(resolveTable(table, q)).then(onFulfilled, onRejected),
  };

  return chain;
}

// ── External boundaries only ──────────────────────────────────────────────────
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: state.user },
        error: state.authError,
      }),
    },
    from: (table: string) => makeQuery(table),
  }),
  createAdminClient: () => ({ from: (table: string) => makeQuery(table) }),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: (table: string) => makeQuery(table) }),
}));

vi.mock("@/lib/predictive-engine", () => ({
  getPredictionSummary: async (scope?: Record<string, unknown>) => {
    state.calls.summary += 1;
    state.summaryScope = scope ?? null;
    if (state.summaryError) throw state.summaryError;

    const isNeighborhood = scope?.kind === "neighborhood";
    const neighborhoodId = scope?.neighborhoodId as string | null | undefined;
    const predictions =
      isNeighborhood && !neighborhoodId
        ? []
        : isNeighborhood
          ? state.summaryPredictions.filter(
              (prediction) => prediction.neighborhood_id === neighborhoodId,
            )
          : state.summaryPredictions;

    return {
      predictions,
      metrics: {
        accuracy: null,
        active: 0,
        verified: 0,
        missed: 0,
        calibrationMultiplier: 0.8,
        threshold: 0.6,
        adaptiveWeights: {},
        thresholds: [],
        paiHistory: [],
      },
    };
  },
  getPredictionGeoJson: async () => ({
    type: "FeatureCollection",
    features: [],
  }),
  getRouteReadyPredictions: async (scope?: Record<string, unknown>) => {
    state.calls.routePredictions += 1;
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
  generatePredictions: async () => {
    state.calls.generate += 1;
    return {
      predictions: [],
      source: "test",
      threshold: 0.6,
      filteredOut: 0,
    };
  },
  expireMissedPredictions: async () => {
    state.calls.expire += 1;
    if (state.expireError) throw state.expireError;
    return { expiredCount: 0 };
  },
}));

vi.mock("@/lib/risk-scoring-engine", () => ({
  computeAllRiskScores: async () => {
    state.calls.recalc += 1;
    return { updated: 0 };
  },
}));

vi.mock("@/lib/seed-government-data", () => ({
  seedGovernmentBenchmarks: async () => {
    state.calls.seed += 1;
    return { inserted: 0 };
  },
}));

// Real handlers + real requireAuth().
import {
  GET as predictionsGET,
  POST as predictionsPOST,
} from "@/app/api/predictions/route";
import { POST as predictWastePOST } from "@/app/api/predict-waste/route";
import { GET as wastePriorityGET } from "@/app/api/waste-priority/route";
import { GET as wasteInsightsGET } from "@/app/api/waste-insights/route";
import { POST as recalculatePOST } from "@/app/api/intelligence/recalculate/route";
import { POST as seedPOST } from "@/app/api/intelligence/seed-benchmarks/route";
import { POST as feedbackPOST } from "@/app/api/feedback/route";
import { GET as hotspotsGET } from "@/app/api/predicted-hotspots/route";
import { POST as optimizePOST } from "@/app/api/optimize-route/route";

// ── Helpers ──────────────────────────────────────────────────────────────────
function profile(
  role: string,
  isActive = true,
  neighborhoodId: string | null = "nh-1",
) {
  return {
    role,
    neighborhood_id: neighborhoodId,
    full_name: "Test User",
    is_active: isActive,
  };
}

function predictionRow(id: string, neighborhoodId: string | null) {
  return {
    id,
    neighborhood_id: neighborhoodId,
    latitude: 12.9,
    longitude: 77.6,
    status: "active",
    predicted_category: "plastic",
    geohash: `zone-${id}`,
    base_confidence: 0.9,
    final_weight: 0.9,
    target_date: "2026-12-14T00:00:00.000Z",
    metadata: { reason: "clustered activity", source: "deterministic" },
  };
}

function report(overrides: Record<string, unknown> = {}) {
  return {
    id: "r1",
    user_id: "user-1",
    neighborhood_id: "nh-1",
    status: "pending",
    predicted_class: "plastic",
    confirmed_class: null,
    prediction_confidence: 0.82,
    quantity_estimate: "large",
    created_at: "2026-01-01T00:00:00.000Z",
    address_text: "DB Address",
    latitude: 12.9,
    longitude: 77.6,
    notes: null,
    ...overrides,
  };
}

function get(url: string) {
  return new NextRequest(url, { method: "GET" });
}

function optimizeRequest(body: Record<string, unknown>) {
  return new NextRequest("http://localhost/api/optimize-route", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const allProtectedCalls = () => [
  predictionsGET(get("http://localhost/api/predictions")),
  predictionsPOST(),
  predictWastePOST(),
  wastePriorityGET(get("http://localhost/api/waste-priority?status=pending")),
  wasteInsightsGET(),
  recalculatePOST(),
  seedPOST(),
  feedbackPOST(),
  hotspotsGET(get("http://localhost/api/predicted-hotspots?limit=3")),
];

beforeEach(() => {
  state.user = { id: "user-1", email: "user@example.com" };
  state.authError = null;
  state.profile = profile("resident");
  state.profileError = null;
  state.reports = [];
  state.reportsError = null;
  state.transferStations = [];
  state.summaryError = null;
  state.expireError = null;
  state.routePredictions = [];
  state.summaryPredictions = [];
  state.summaryScope = null;
  state.routeScope = null;
  state.calls = {
    generate: 0,
    summary: 0,
    expire: 0,
    seed: 0,
    recalc: 0,
    routePredictions: 0,
  };
  delete process.env.HUGGING_FACE_API_TOKEN;
});

afterEach(() => {
  delete process.env.HUGGING_FACE_API_TOKEN;
});

// ── Tests ────────────────────────────────────────────────────────────────────
describe("session verification", () => {
  it("rejects a missing session on every protected route", async () => {
    state.user = null;

    for (const response of await Promise.all(allProtectedCalls())) {
      expect(response.status).toBe(401);
    }
    expect(state.calls.generate).toBe(0);
    expect(state.calls.summary).toBe(0);
  });

  it("rejects an invalid or expired session", async () => {
    state.user = null;
    state.authError = { message: "JWT expired" };

    for (const response of await Promise.all(allProtectedCalls())) {
      expect(response.status).toBe(401);
    }
  });

  it("rejects inactive accounts even when the session is valid", async () => {
    state.profile = profile("admin", false);

    for (const response of await Promise.all(allProtectedCalls())) {
      expect(response.status).toBe(401);
    }

    const optimize = await optimizePOST(optimizeRequest({ reports: [] }));
    expect(optimize.status).toBe(401);
    expect(state.calls.generate).toBe(0);
    expect(state.calls.recalc).toBe(0);
    expect(state.calls.seed).toBe(0);
  });
});

describe("role enforcement", () => {
  it("denies a collector the admin-only routes", async () => {
    state.profile = profile("collector");

    expect(
      (await predictionsGET(get("http://localhost/api/predictions"))).status,
    ).toBe(403);
    expect((await predictionsPOST()).status).toBe(403);
    expect((await recalculatePOST()).status).toBe(403);
    expect((await seedPOST()).status).toBe(403);
    expect((await feedbackPOST()).status).toBe(403);

    expect(state.calls.generate).toBe(0);
    expect(state.calls.recalc).toBe(0);
    expect(state.calls.seed).toBe(0);
    expect(state.calls.expire).toBe(0);
  });

  it("denies a resident the collector/admin dispatch routes", async () => {
    state.profile = profile("resident");

    expect((await predictWastePOST()).status).toBe(403);
    expect(
      (await wastePriorityGET(get("http://localhost/api/waste-priority")))
        .status,
    ).toBe(403);
    expect(
      (await hotspotsGET(get("http://localhost/api/predicted-hotspots")))
        .status,
    ).toBe(403);
    expect((await optimizePOST(optimizeRequest({ reports: [] }))).status).toBe(
      403,
    );
  });

  it("allows admins on collector dispatch routes", async () => {
    state.profile = profile("admin");
    state.reports = [report()];

    const priority = await wastePriorityGET(
      get("http://localhost/api/waste-priority?status=pending"),
    );
    expect(priority.status).toBe(200);
  });
});

describe("authorized active users", () => {
  it("serves admin telemetry and operations", async () => {
    state.profile = profile("admin");

    const summary = await predictionsGET(
      get("http://localhost/api/predictions"),
    );
    expect(summary.status).toBe(200);

    const generated = await predictionsPOST();
    expect(generated.status).toBe(200);
    expect(state.calls.generate).toBe(1);

    expect((await recalculatePOST()).status).toBe(200);
    expect((await seedPOST()).status).toBe(200);
    expect((await feedbackPOST()).status).toBe(200);
  });

  it("serves collector dispatch data", async () => {
    state.profile = profile("collector");
    state.reports = [report()];

    const priorities = await wastePriorityGET(
      get("http://localhost/api/waste-priority?status=pending"),
    );
    expect(priorities.status).toBe(200);
    const priorityBody = await priorities.json();
    expect(priorityBody.reports).toHaveLength(1);
    expect(priorityBody.reports[0].priority).toBeDefined();

    expect((await predictWastePOST()).status).toBe(200);
    expect(
      (
        await hotspotsGET(
          get("http://localhost/api/predicted-hotspots?limit=3"),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await optimizePOST(
          optimizeRequest({
            collectorLat: 12.91,
            collectorLng: 77.61,
            reports: [],
          }),
        )
      ).status,
    ).toBe(200);
  });

  it("serves a resident only their own reports", async () => {
    state.profile = profile("resident");
    state.reports = [
      report(),
      report({ id: "r2", user_id: "user-2", address_text: "Other user" }),
    ];

    const response = await wasteInsightsGET();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.success).toBe(true);
    expect(body.insight.trend.totalReports).toBe(1);
  });
});

describe("optimize-route trusted inputs", () => {
  it("derives stop metadata from the database and ignores forged client values", async () => {
    state.profile = profile("collector");
    state.reports = [report()];

    const response = await optimizePOST(
      optimizeRequest({
        collectorLat: 12.91,
        collectorLng: 77.61,
        reports: [
          {
            id: "r1",
            latitude: 0,
            longitude: 0,
            wasteType: "metal",
            quantity: "bulk",
            createdAt: "1999-01-01T00:00:00.000Z",
            address: "Forged Address",
            status: "completed",
            predictionConfidence: 0.01,
            isTransferStation: true,
          },
        ],
      }),
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.route.stops).toHaveLength(1);

    const stop = body.route.stops[0];
    expect(stop.report.id).toBe("r1");
    expect(stop.report.latitude).toBeCloseTo(12.9, 5);
    expect(stop.report.longitude).toBeCloseTo(77.6, 5);
    expect(stop.report.wasteType).toBe("plastic");
    expect(stop.report.quantity).toBe("large");
    expect(stop.report.status).toBe("pending");
    expect(stop.report.address).toBe("DB Address");
    expect(stop.report.createdAt).toBe("2026-01-01T00:00:00.000Z");
    expect(stop.report.predictionConfidence).toBeCloseTo(0.82, 2);
    expect(stop.report.isTransferStation).toBe(false);
    expect(stop.estimatedWeightKg).toBe(40);
  });

  it("rejects a report id outside the collector's RLS scope", async () => {
    state.profile = profile("collector");
    state.reports = []; // RLS hides other neighborhoods

    const response = await optimizePOST(
      optimizeRequest({
        collectorLat: 12.91,
        collectorLng: 77.61,
        reports: [
          {
            id: "other-neighborhood-report",
            latitude: 1,
            longitude: 1,
            wasteType: "mixed",
            quantity: "small",
            createdAt: "2026-01-01T00:00:00.000Z",
            address: "Elsewhere",
            status: "pending",
          },
        ],
      }),
    );

    expect(response.status).toBe(403);
    const body = await response.json();
    expect(body.error).toBe("Not authorized to optimize these reports");
    expect(state.calls.routePredictions).toBe(0);
  });

  it("rejects unknown report ids for administrators", async () => {
    state.profile = profile("admin");
    state.reports = [];

    const response = await optimizePOST(
      optimizeRequest({
        collectorLat: 12.91,
        collectorLng: 77.61,
        reports: [
          {
            id: "does-not-exist",
            latitude: 1,
            longitude: 1,
            wasteType: "mixed",
            quantity: "small",
            createdAt: "2026-01-01T00:00:00.000Z",
            address: "Nowhere",
            status: "pending",
          },
        ],
      }),
    );

    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe(
      "Unknown report in route request",
    );
  });
});

describe("prediction neighborhood isolation", () => {
  it("scopes collector hotspot reads to their own neighborhood", async () => {
    state.profile = profile("collector", true, "nh-1");
    state.summaryPredictions = [
      predictionRow("pred-own", "nh-1"),
      predictionRow("pred-other", "nh-2"),
      predictionRow("pred-unmapped", null),
    ];

    const response = await hotspotsGET(
      get("http://localhost/api/predicted-hotspots?status=active"),
    );
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.predictions.map((item: { id: string }) => item.id)).toEqual([
      "pred-own",
    ]);
    expect(body.predictions[0]).not.toHaveProperty("neighborhood_id");
    expect(body.predictions[0]).not.toHaveProperty("matched_report_id");
    expect(body.predictions[0]).not.toHaveProperty("collector_id");
    expect(JSON.stringify(body)).not.toContain("pred-other");
    expect(JSON.stringify(body)).not.toContain("pred-unmapped");
    expect(state.summaryScope).toEqual({
      kind: "neighborhood",
      neighborhoodId: "nh-1",
    });
  });

  it("fails closed for a collector with no neighborhood", async () => {
    state.profile = profile("collector", true, null);
    state.summaryPredictions = [predictionRow("pred-other", "nh-2")];

    const response = await hotspotsGET(
      get("http://localhost/api/predicted-hotspots"),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.predictions).toEqual([]);
    expect(state.summaryScope).toEqual({
      kind: "neighborhood",
      neighborhoodId: null,
    });

    const generation = await predictWastePOST();
    expect(generation.status).toBe(403);
    expect(state.calls.generate).toBe(0);
  });

  it("keeps admin hotspot reads global", async () => {
    state.profile = profile("admin", true, null);
    state.summaryPredictions = [
      predictionRow("pred-own", "nh-1"),
      predictionRow("pred-other", "nh-2"),
    ];

    const response = await hotspotsGET(
      get("http://localhost/api/predicted-hotspots"),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.predictions).toHaveLength(2);
    expect(state.summaryScope).toEqual({ kind: "global" });
  });

  it("does not inject other-neighborhood predictions into a collector route", async () => {
    state.profile = profile("collector", true, "nh-1");
    state.routePredictions = [
      predictionRow("pred-own", "nh-1"),
      predictionRow("pred-other", "nh-2"),
    ];

    const response = await optimizePOST(
      optimizeRequest({
        collectorLat: 12.91,
        collectorLng: 77.61,
        reports: [],
      }),
    );
    expect(response.status).toBe(200);

    const body = await response.json();
    const stopIds = body.route.stops.map(
      (stop: { report: { id: string } }) => stop.report.id,
    );
    expect(stopIds).toContain("pred-pred-own");
    expect(stopIds).not.toContain("pred-pred-other");
    expect(state.routeScope).toEqual({
      kind: "neighborhood",
      neighborhoodId: "nh-1",
    });
  });

  it("gives admins global route predictions", async () => {
    state.profile = profile("admin", true, null);
    state.routePredictions = [
      predictionRow("pred-a", "nh-1"),
      predictionRow("pred-b", "nh-2"),
    ];

    const response = await optimizePOST(
      optimizeRequest({
        collectorLat: 12.91,
        collectorLng: 77.61,
        reports: [],
      }),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    const stopIds = body.route.stops.map(
      (stop: { report: { id: string } }) => stop.report.id,
    );
    expect(stopIds).toContain("pred-pred-a");
    expect(stopIds).toContain("pred-pred-b");
    expect(state.routeScope).toEqual({ kind: "global" });
  });
});

describe("prediction response hardening", () => {
  it("clamps an oversized limit to 50", async () => {
    state.profile = profile("collector", true, "nh-1");
    state.summaryPredictions = Array.from({ length: 60 }, (_, index) =>
      predictionRow(`pred-${index}`, "nh-1"),
    );

    const response = await hotspotsGET(
      get(
        "http://localhost/api/predicted-hotspots?status=active&limit=9999",
      ),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.predictions).toHaveLength(50);
  });

  it("coerces non-positive and non-numeric limits to a safe range", async () => {
    state.profile = profile("collector", true, "nh-1");
    state.summaryPredictions = Array.from({ length: 20 }, (_, index) =>
      predictionRow(`pred-${index}`, "nh-1"),
    );

    const zero = await hotspotsGET(
      get("http://localhost/api/predicted-hotspots?limit=0"),
    );
    expect((await zero.json()).predictions).toHaveLength(1);

    const garbage = await hotspotsGET(
      get("http://localhost/api/predicted-hotspots?limit=not-a-number"),
    );
    expect((await garbage.json()).predictions).toHaveLength(6);
  });

  it("returns only UI fields and never global model telemetry to collectors", async () => {
    state.profile = profile("collector", true, "nh-1");
    state.summaryPredictions = [
      {
        ...predictionRow("pred-own", "nh-1"),
        matched_report_id: "report-secret",
        collector_id: "collector-secret",
        created_at: "2026-01-01T00:00:00.000Z",
      },
    ];

    const response = await hotspotsGET(
      get("http://localhost/api/predicted-hotspots?status=active"),
    );
    const body = await response.json();

    const prediction = body.predictions[0];
    expect(Object.keys(prediction).sort()).toEqual(
      [
        "base_confidence",
        "final_weight",
        "geohash",
        "id",
        "latitude",
        "longitude",
        "metadata",
        "predicted_category",
        "status",
        "target_date",
      ].sort(),
    );
    expect(JSON.stringify(body)).not.toContain("report-secret");
    expect(JSON.stringify(body)).not.toContain("collector-secret");
    expect(body.metrics).not.toHaveProperty("adaptiveWeights");
    expect(body.metrics).not.toHaveProperty("thresholds");
    expect(body.metrics).not.toHaveProperty("paiHistory");
  });
});

describe("generic error responses", () => {
  it("does not leak prediction engine/database details", async () => {
    state.profile = profile("collector");
    state.summaryError = new Error("SECRET_INTERNAL_PREDICTION");

    const response = await hotspotsGET(
      get("http://localhost/api/predicted-hotspots?limit=3"),
    );
    const text = await response.text();

    expect(response.status).toBe(500);
    expect(text).toContain("Internal server error");
    expect(text).not.toContain("SECRET_INTERNAL_PREDICTION");
  });

  it("does not leak report query errors", async () => {
    state.profile = profile("collector");
    state.reportsError = { message: "SECRET_INTERNAL_QUERY" };

    const response = await wastePriorityGET(
      get("http://localhost/api/waste-priority?status=pending"),
    );
    const text = await response.text();

    expect(response.status).toBe(500);
    expect(text).toContain("Failed to load priority queue");
    expect(text).not.toContain("SECRET_INTERNAL_QUERY");
  });

  it("does not leak feedback telemetry errors", async () => {
    state.profile = profile("admin");
    state.expireError = new Error("SECRET_INTERNAL_FEEDBACK");

    const response = await feedbackPOST();
    const text = await response.text();

    expect(response.status).toBe(500);
    expect(text).toContain("Internal server error");
    expect(text).not.toContain("SECRET_INTERNAL_FEEDBACK");
  });
});
