import { describe, it, expect, beforeEach, vi } from "vitest";

// ── Hoisted service-role mock boundary ───────────────────────────────────────
// The predictive engine always talks to the database through
// createClient(url, serviceRoleKey). Mocking that boundary lets the tests
// assert the exact filters and insert payloads without a live Supabase.
const state = vi.hoisted(() => ({
  predictions: [] as Array<Record<string, any>>,
  expired: [] as Array<Record<string, any>>,
  reports: [] as Array<Record<string, any>>,
  thresholdRows: [] as Array<Record<string, any>>,
  cycles: [] as Array<Record<string, any>>,
  weights: [] as Array<Record<string, any>>,
  calibration: null as Record<string, any> | null,
  adaptiveWeight: { iteration: 0 } as Record<string, any> | null,
  queries: [] as Array<Record<string, any>>,
  insertedPredictions: [] as Array<Record<string, any>>,
}));

function resolveQuery(table: string, q: Record<string, any>) {
  q.resolved = true;
  if (table === "predicted_reports") {
    // Expiry scan (target_date < now) returns the configured expired rows.
    if (q.hasLt) return { data: state.expired, error: null };
    if (q.inserted) {
      state.insertedPredictions.push(q.inserted);
      return {
        data: {
          id: `inserted-${state.insertedPredictions.length}`,
          ...q.inserted,
        },
        error: null,
      };
    }
    if (q.updated) {
      return { data: { id: q.eq.id, ...q.updated }, error: null };
    }

    let rows = [...state.predictions];
    if (q.eq.neighborhood_id) {
      rows = rows.filter((row) => row.neighborhood_id === q.eq.neighborhood_id);
    }
    if (q.eq.status) {
      rows = rows.filter((row) => row.status === q.eq.status);
    }
    return { data: rows, error: null };
  }

  if (table === "waste_reports") {
    let rows = [...state.reports];
    if (q.eq.neighborhood_id) {
      rows = rows.filter((row) => row.neighborhood_id === q.eq.neighborhood_id);
    }
    return { data: rows, error: null };
  }

  if (table === "location_weights") {
    return { data: state.weights, error: null };
  }

  if (table === "model_calibration") {
    if (q.inserted)
      return { data: { id: "cal-1", ...q.inserted }, error: null };
    if (q.updated) return { data: { id: "cal-1", ...q.updated }, error: null };
    return {
      data: q.single
        ? state.calibration
        : state.calibration
          ? [state.calibration]
          : [],
      error: null,
    };
  }

  if (table === "prediction_thresholds") {
    if (q.inserted) {
      return {
        data: {
          baseline_threshold: 0.6,
          min_threshold: 0.4,
          max_threshold: 0.9,
          learning_rate: 0.05,
          target_pai: 0.75,
          ...q.inserted,
        },
        error: null,
      };
    }
    if (q.updated) return { data: { ...q.updated }, error: null };

    let rows = state.thresholdRows;
    if (q.eq.zone_id) {
      rows = rows.filter((row) => row.zone_id === q.eq.zone_id);
    }
    return {
      data: q.single ? (rows[0] ?? null) : rows,
      error: null,
    };
  }

  if (table === "prediction_cycle_metrics") {
    return { data: state.cycles, error: null };
  }

  if (table === "adaptive_prediction_weights") {
    if (q.inserted) return { data: { ...q.inserted }, error: null };
    return { data: state.adaptiveWeight, error: null };
  }

  return { data: [], error: null };
}

function makeQuery(table: string) {
  const q: Record<string, any> = {
    table,
    eq: {},
    single: false,
    hasLt: false,
    inserted: null,
    updated: null,
  };
  state.queries.push(q);

  const chain: Record<string, any> = {
    select: () => chain,
    eq: (column: string, value: unknown) => {
      q.eq[column] = value;
      return chain;
    },
    order: () => chain,
    limit: () => chain,
    lt: () => {
      q.hasLt = true;
      return chain;
    },
    gte: () => chain,
    lte: () => chain,
    insert: (payload: unknown) => {
      q.inserted = payload;
      return chain;
    },
    update: (payload: unknown) => {
      q.updated = payload;
      return chain;
    },
    upsert: (payload: unknown) => {
      q.inserted = payload;
      return chain;
    },
    single: () => {
      q.single = true;
      return Promise.resolve(resolveQuery(table, q));
    },
    maybeSingle: () => {
      q.single = true;
      return Promise.resolve(resolveQuery(table, q));
    },
    then: (onFulfilled: any, onRejected: any) =>
      Promise.resolve(resolveQuery(table, q)).then(onFulfilled, onRejected),
  };

  return chain;
}

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ from: (table: string) => makeQuery(table) }),
}));

import {
  expireMissedPredictions,
  generatePredictions,
  getPredictionSummary,
  getRouteReadyPredictions,
} from "@/lib/predictive-engine";

function prediction(
  id: string,
  neighborhoodId: string | null,
  extra: Record<string, unknown> = {},
) {
  return {
    id,
    neighborhood_id: neighborhoodId,
    predicted_category: "plastic",
    base_confidence: 0.9,
    final_weight: 0.9,
    latitude: 12.9,
    longitude: 77.6,
    status: "active",
    target_date: "2026-12-13T00:00:00.000Z",
    geohash: `zone-${id}`,
    matched_report_id: null,
    collector_id: null,
    created_at: "2026-12-12T00:00:00.000Z",
    metadata: {},
    ...extra,
  };
}

function sourceReport(
  id: string,
  neighborhoodId: string,
  latitude = 12.9,
  longitude = 77.6,
) {
  return {
    id,
    neighborhood_id: neighborhoodId,
    latitude,
    longitude,
    created_at: new Date().toISOString(),
    predicted_class: "plastic",
    confirmed_class: null,
    status: "pending",
  };
}

beforeEach(() => {
  state.predictions = [];
  state.expired = [];
  state.reports = [];
  state.thresholdRows = [];
  state.cycles = [];
  state.weights = [];
  state.calibration = null;
  state.adaptiveWeight = { iteration: 0 };
  state.queries = [];
  state.insertedPredictions = [];
});

describe("getPredictionSummary neighborhood scope", () => {
  it("queries only the collector's neighborhood and scopes zone telemetry", async () => {
    state.predictions = [
      prediction("own", "nh-1"),
      prediction("other", "nh-2"),
    ];
    state.thresholdRows = [
      { zone_id: "zone-own", threshold: 0.6 },
      { zone_id: "zone-other", threshold: 0.7 },
    ];
    state.cycles = [
      { zone_id: "zone-own", pai: 0.8 },
      { zone_id: "zone-other", pai: 0.2 },
    ];

    const summary = await getPredictionSummary({
      kind: "neighborhood",
      neighborhoodId: "nh-1",
    });

    expect(summary.predictions.map((row) => row.id)).toEqual(["own"]);
    expect(summary.metrics.thresholds.map((row: any) => row.zone_id)).toEqual([
      "zone-own",
    ]);
    expect(summary.metrics.paiHistory.map((row: any) => row.zone_id)).toEqual([
      "zone-own",
    ]);

    const predictionQuery = state.queries.find(
      (query) =>
        query.table === "predicted_reports" &&
        query.eq.neighborhood_id === "nh-1",
    );
    expect(predictionQuery).toBeDefined();
  });

  it("fails closed for a collector with no neighborhood", async () => {
    state.predictions = [prediction("other", "nh-2")];

    const summary = await getPredictionSummary({
      kind: "neighborhood",
      neighborhoodId: null,
    });

    expect(summary.predictions).toEqual([]);
    expect(summary.metrics.thresholds).toEqual([]);
    expect(summary.metrics.paiHistory).toEqual([]);
    expect(
      state.queries.some(
        (query) =>
          query.table === "predicted_reports" &&
          query.resolved &&
          !query.hasLt &&
          !query.inserted,
      ),
    ).toBe(false);
  });

  it("keeps admin scope global", async () => {
    state.predictions = [prediction("a", "nh-1"), prediction("b", "nh-2")];
    state.thresholdRows = [
      { zone_id: "zone-a", threshold: 0.6 },
      { zone_id: "zone-b", threshold: 0.7 },
    ];

    const summary = await getPredictionSummary({ kind: "global" });

    expect(summary.predictions.map((row) => row.id)).toEqual(["a", "b"]);
    expect(summary.metrics.thresholds).toHaveLength(2);
  });

  it("never returns unmapped rows to the route feed", async () => {
    state.predictions = [
      prediction("mapped", "nh-1"),
      prediction("unmapped", null),
    ];

    const routeRows = await getRouteReadyPredictions({
      kind: "neighborhood",
      neighborhoodId: "nh-1",
    });

    expect(routeRows.map((row) => row.id)).toEqual(["mapped"]);
  });
});

describe("generatePredictions ownership", () => {
  it("writes the verified source neighborhood when scoped", async () => {
    state.reports = [sourceReport("r1", "nh-1"), sourceReport("r2", "nh-1")];

    const result = await generatePredictions({ neighborhoodId: "nh-1" });

    expect(result.predictions.length).toBeGreaterThan(0);
    expect(state.insertedPredictions.length).toBeGreaterThan(0);
    for (const inserted of state.insertedPredictions) {
      expect(inserted.neighborhood_id).toBe("nh-1");
      expect(inserted.metadata.neighborhood_mapping).toBe("verified");
    }

    expect(
      state.queries.some(
        (query) =>
          query.table === "waste_reports" &&
          query.eq.neighborhood_id === "nh-1",
      ),
    ).toBe(true);
  });

  it("leaves ambiguous cross-neighborhood clusters unmapped", async () => {
    // Same geohash cluster, two different source neighborhoods: there is no
    // verified single owner, so the prediction must stay NULL (fail closed).
    state.reports = [sourceReport("r1", "nh-1"), sourceReport("r2", "nh-2")];

    const result = await generatePredictions();

    expect(result.predictions.length).toBeGreaterThan(0);
    expect(state.insertedPredictions.length).toBeGreaterThan(0);
    for (const inserted of state.insertedPredictions) {
      expect(inserted.neighborhood_id).toBeNull();
      expect(inserted.metadata.neighborhood_mapping).toBe("unmapped");
    }
  });

  it("does not merge a known prediction into a different neighborhood", async () => {
    state.predictions = [prediction("existing-other", "nh-2")];
    state.reports = [sourceReport("r1", "nh-1"), sourceReport("r2", "nh-1")];

    await generatePredictions({ neighborhoodId: "nh-1" });

    // The scoped generation queries existing active rows only for nh-1, so the
    // nh-2 row is neither matched nor rewritten.
    expect(
      state.queries.some(
        (query) =>
          query.table === "predicted_reports" &&
          query.eq.status === "active" &&
          query.eq.neighborhood_id === "nh-1" &&
          !query.hasLt,
      ),
    ).toBe(true);
    for (const inserted of state.insertedPredictions) {
      expect(inserted.neighborhood_id).toBe("nh-1");
    }
  });
});

describe("read paths are write-free", () => {
  it("does not expire predictions or create model rows during a summary read", async () => {
    state.predictions = [prediction("a", "nh-1")];
    state.adaptiveWeight = null;

    await getPredictionSummary({ kind: "global" });

    // No expiry scan/update and no adaptive-weight bootstrap insert.
    expect(
      state.queries.some(
        (query) => query.table === "predicted_reports" && query.hasLt,
      ),
    ).toBe(false);
    expect(
      state.queries.some(
        (query) =>
          query.table === "adaptive_prediction_weights" && query.inserted,
      ),
    ).toBe(false);
  });

  it("still expires missed predictions when explicitly invoked", async () => {
    state.expired = [
      prediction("old", "nh-1", {
        status: "active",
        target_date: "2000-01-01T00:00:00.000Z",
        geohash: "zone-old",
      }),
    ];

    const result = await expireMissedPredictions();

    expect(result.expiredCount).toBe(1);
    expect(
      state.queries.some(
        (query) =>
          query.table === "predicted_reports" &&
          query.updated &&
          (query.updated as Record<string, unknown>).status === "missed",
      ),
    ).toBe(true);
    expect(
      state.queries.some(
        (query) =>
          query.table === "prediction_feedback_records" && query.inserted,
      ),
    ).toBe(true);
  });
});
