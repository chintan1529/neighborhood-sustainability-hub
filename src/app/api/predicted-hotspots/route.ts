import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getPredictionSummary } from "@/lib/predictive-engine";

export const dynamic = "force-dynamic";

// Hard cap for user-controlled page size. Consumers request 3; anything larger
// is clamped so a single request cannot force the engine to serialize the whole
// prediction table.
const MAX_HOTSPOT_LIMIT = 50;
const DEFAULT_HOTSPOT_LIMIT = 6;

// Fields the dispatch UI renders. Operational columns (matched report,
// collector, neighborhood ownership) are never returned here.
function toPublicPrediction(prediction: Record<string, any>) {
  return {
    id: prediction.id,
    geohash: prediction.geohash ?? null,
    predicted_category: prediction.predicted_category ?? null,
    base_confidence: prediction.base_confidence,
    final_weight: prediction.final_weight,
    latitude: prediction.latitude,
    longitude: prediction.longitude,
    target_date: prediction.target_date,
    status: prediction.status,
    metadata: prediction.metadata ?? null,
  };
}

export async function GET(request: NextRequest) {
  // Hotspot dispatch feed is consumed by the collector/admin queue UI.
  const auth = await requireAuth();
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  if (
    auth.data.profile.role !== "collector" &&
    auth.data.profile.role !== "admin"
  ) {
    return NextResponse.json(
      { success: false, error: "Forbidden" },
      { status: 403 },
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const rawLimit = Number(searchParams.get("limit") ?? DEFAULT_HOTSPOT_LIMIT);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(MAX_HOTSPOT_LIMIT, Math.max(1, Math.trunc(rawLimit)))
      : DEFAULT_HOTSPOT_LIMIT;
    const requestedStatus = searchParams.get("status");
    // Preserve the existing exact-match filter; an unknown value simply
    // matches nothing rather than widening the result set.
    const status = requestedStatus;
    const scope =
      auth.data.profile.role === "admin"
        ? ({ kind: "global" } as const)
        : ({
            kind: "neighborhood",
            neighborhoodId: auth.data.profile.neighborhood_id ?? null,
          } as const);
    const { predictions, metrics } = await getPredictionSummary(scope);

    const filtered = (predictions as Array<Record<string, any>>)
      .filter((prediction) => (status ? prediction.status === status : true))
      .slice(0, limit)
      .map(toPublicPrediction);

    // Collectors receive only the operational counters the dispatch UI needs.
    // Global model internals (adaptive weights, thresholds, cycle history) stay
    // administrator-only.
    const responseMetrics =
      auth.data.profile.role === "admin"
        ? metrics
        : {
            active: metrics.active,
            verified: metrics.verified,
            missed: metrics.missed,
            accuracy: metrics.accuracy,
            calibrationMultiplier: metrics.calibrationMultiplier,
            threshold: metrics.threshold,
          };

    const feedbackStatement =
      metrics.accuracy !== null
        ? `Closed-loop feedback active: ${metrics.accuracy}% of generated hotspots have been verified so far.`
        : `Closed-loop feedback active: waiting for more verified reports to stabilize hotspot accuracy.`;

    return NextResponse.json({
      success: true,
      predictions: filtered,
      metrics: responseMetrics,
      feedbackStatement,
    });
  } catch {
    console.error("[PredictedHotspots] Failed to load hotspots");
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}
