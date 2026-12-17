import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { requireAuth } from "@/lib/auth";
import { createClient as createServerClient } from "@/lib/supabase/server";
import {
  calculateBatchPriority,
  type PriorityInput,
} from "@/lib/priority-engine";
import { getRouteReadyPredictions } from "@/lib/predictive-engine";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  MAX_ROUTE_STOPS,
  twoOptImprove,
} from "@/lib/route-optimizer";

// ───── Hard limits ─────
// Only reports that still need collection are eligible route stops.
const ELIGIBLE_REPORT_STATUSES = new Set([
  "pending",
  "assigned",
  "in_progress",
]);

// ───── Types ─────
interface ReportLocation {
  id: string;
  latitude: number;
  longitude: number;
  wasteType: string;
  quantity: string | null;
  createdAt: string;
  address: string;
  status: string;
  predictionConfidence?: number | null;
  isTransferStation?: boolean;
}

interface OptimizedStop {
  index: number;
  report: ReportLocation;
  distanceFromPrev: number; // km
  estimatedTimeFromPrev: number; // minutes
  cumulativeDistance: number;
  cumulativeTime: number;
  cumulativeWeightKg: number;
  estimatedWeightKg: number;
  capacityWarning: boolean;
  priorityScore: number;
  priorityReason: string;
}

// Estimated weight per pickup based on quantity descriptor
const QUANTITY_WEIGHT_KG: Record<string, number> = {
  small: 5,
  medium: 15,
  large: 40,
  bulk: 80,
};

// Request validation. Route optimization is bounded to avoid oversized payloads
// and rejects malformed coordinates before any database or TSP work begins.
// Unknown keys are rejected so client-supplied ownership/neighborhood/metadata
// can never be smuggled into the request.
const reportLocationSchema = z
  .object({
    id: z.string().min(1).max(128),
    latitude: z.number().finite().min(-90).max(90),
    longitude: z.number().finite().min(-180).max(180),
    wasteType: z.string().min(1).max(64),
    quantity: z.string().max(64).nullable().optional(),
    createdAt: z.string().min(1).max(64),
    address: z.string().max(500),
    status: z.string().min(1).max(64),
    predictionConfidence: z.number().min(0).max(1).nullable().optional(),
    isTransferStation: z.boolean().optional(),
  })
  .strict();

const optimizeRouteSchema = z
  .object({
    collectorLat: z.number().finite().min(-90).max(90),
    collectorLng: z.number().finite().min(-180).max(180),
    // The client may request at most the combined stop cap; predictions and
    // waypoints are only added while there is remaining capacity.
    reports: z.array(reportLocationSchema).max(MAX_ROUTE_STOPS),
    maxCapacityKg: z.number().finite().positive().max(100_000).optional(),
  })
  .strict();

// ───── Geo Helpers ─────
function haversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

// ───── Priority Scoring (via shared engine) ─────
function getReportPriorities(
  reports: ReportLocation[],
): Map<string, { score: number; reason: string }> {
  const inputs: PriorityInput[] = reports.map((r) => ({
    id: r.id,
    wasteType: r.wasteType,
    createdAt: r.createdAt,
    quantity: r.quantity,
    latitude: r.latitude,
    longitude: r.longitude,
    predictionConfidence: r.predictionConfidence,
    status: r.status,
  }));

  const batchResults = calculateBatchPriority(inputs);
  const simplified = new Map<string, { score: number; reason: string }>();

  for (const [id, result] of Array.from(batchResults.entries())) {
    simplified.set(id, {
      score: result.score / 100, // Convert 0-100 to 0-1 for TSP weighting
      reason: result.reasons.join(", "),
    });
  }

  return simplified;
}

// ───── TSP Solver: Nearest Neighbor + 2-opt ─────
function buildDistanceMatrix(
  start: { latitude: number; longitude: number },
  reports: ReportLocation[],
): number[][] {
  const allPoints = [
    start,
    ...reports.map((r) => ({ latitude: r.latitude, longitude: r.longitude })),
  ];
  const n = allPoints.length;
  const matrix: number[][] = Array.from({ length: n }, () => Array(n).fill(0));

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = haversineDistance(
        allPoints[i].latitude,
        allPoints[i].longitude,
        allPoints[j].latitude,
        allPoints[j].longitude,
      );
      matrix[i][j] = d;
      matrix[j][i] = d;
    }
  }

  return matrix;
}

function nearestNeighborTSP(
  distMatrix: number[][],
  priorities: number[],
): number[] {
  const n = distMatrix.length;
  const visited = new Set<number>([0]); // Start from index 0 (collector position)
  const tour = [0];

  while (visited.size < n) {
    const current = tour[tour.length - 1];
    let bestNext = -1;
    let bestScore = Infinity;

    for (let j = 0; j < n; j++) {
      if (visited.has(j)) continue;
      // Weight distance by inverse priority (higher priority = lower effective distance)
      const priorityWeight = 1 - (priorities[j] || 0.5) * 0.5; // Range 0.5 to 1.0
      const effectiveDistance = distMatrix[current][j] * priorityWeight;
      if (effectiveDistance < bestScore) {
        bestScore = effectiveDistance;
        bestNext = j;
      }
    }

    if (bestNext !== -1) {
      tour.push(bestNext);
      visited.add(bestNext);
    }
  }

  return tour;
}

// ───── Main Route Handler ─────
export async function POST(request: NextRequest) {
  // Only collectors (and administrators acting on their behalf) may optimize
  // collection routes. This prevents residents/recyclers from invoking the
  // engine or reading neighborhood route data.
  const auth = await requireAuth();
  if (!auth.success) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const role = auth.data.profile.role;
  if (role !== "collector" && role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Per-user rate limit (existing token-bucket convention).
  const rateLimit = checkRateLimit(
    `optimize-route:${auth.data.user.id}`,
    RATE_LIMITS.routeOptimize,
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many route requests. Please try again shortly." },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil(rateLimit.resetMs / 1000)),
        },
      },
    );
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON body" },
        { status: 400 },
      );
    }

    const parsed = optimizeRouteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid route request" },
        { status: 400 },
      );
    }

    const {
      collectorLat,
      collectorLng,
      reports: parsedReports,
      maxCapacityKg,
    } = parsed.data;

    // Deduplicate request ids before any authorization or route work.
    const requestedIds = Array.from(
      new Set(parsedReports.map((report) => report.id)),
    );

    // Authoritative stop data comes from the database, never from the request
    // body. Client-supplied wasteType, quantity, status, coordinates, address,
    // confidence and isTransferStation are ignored (they may be stale or forged).
    // Collectors read through RLS; administrators use the service client for
    // oversight. Either way, every requested stop must resolve to a real report.
    let initialReports: ReportLocation[] = [];

    if (requestedIds.length > 0) {
      const supabase =
        role === "admin"
          ? createServiceClient(
              process.env.NEXT_PUBLIC_SUPABASE_URL!,
              process.env.SUPABASE_SERVICE_ROLE_KEY!,
            )
          : await createServerClient();

      const { data: reportRows, error: scopeError } = await supabase
        .from("waste_reports")
        .select(
          "id, latitude, longitude, status, assigned_to, predicted_class, confirmed_class, prediction_confidence, quantity_estimate, created_at, address_text",
        )
        .in("id", requestedIds);

      if (scopeError) {
        return NextResponse.json(
          { error: "Unable to verify report access" },
          { status: 500 },
        );
      }

      const rows = (reportRows ?? []) as Array<{
        id: string;
        latitude: number | null;
        longitude: number | null;
        status: string;
        assigned_to: string | null;
        predicted_class: string | null;
        confirmed_class: string | null;
        prediction_confidence: number | string | null;
        quantity_estimate: string | null;
        created_at: string;
        address_text: string | null;
      }>;
      const byId = new Map(rows.map((row) => [row.id, row]));

      if (requestedIds.some((id) => !byId.has(id))) {
        // Collectors must not learn whether a report outside their RLS scope
        // merely exists, so the denial is identical to any other scope failure.
        if (role === "collector") {
          return NextResponse.json(
            { error: "Not authorized to optimize these reports" },
            { status: 403 },
          );
        }

        return NextResponse.json(
          { error: "Unknown report in route request" },
          { status: 400 },
        );
      }

      // Only eligible, owned stops may enter the route. Completed/cancelled
      // reports and reports assigned to another collector are silently skipped
      // rather than failing the whole request (queues commonly mix statuses).
      for (const id of requestedIds) {
        const row = byId.get(id)!;

        if (!ELIGIBLE_REPORT_STATUSES.has(row.status)) {
          continue;
        }

        if (
          role === "collector" &&
          row.assigned_to &&
          row.assigned_to !== auth.data.user.id
        ) {
          continue;
        }

        const latitude = Number(row.latitude);
        const longitude = Number(row.longitude);
        const validCoordinates =
          row.latitude !== null &&
          row.longitude !== null &&
          Number.isFinite(latitude) &&
          Number.isFinite(longitude) &&
          latitude >= -90 &&
          latitude <= 90 &&
          longitude >= -180 &&
          longitude <= 180;

        if (!validCoordinates) {
          return NextResponse.json(
            { error: "Route reports must have valid coordinates" },
            { status: 400 },
          );
        }

        const confidence =
          row.prediction_confidence === null
            ? null
            : Number(row.prediction_confidence);

        initialReports.push({
          id,
          latitude,
          longitude,
          wasteType: row.confirmed_class || row.predicted_class || "mixed",
          quantity: row.quantity_estimate ?? null,
          createdAt: row.created_at,
          address: row.address_text || "Unknown",
          status: row.status,
          predictionConfidence:
            confidence !== null && Number.isFinite(confidence)
              ? confidence
              : null,
          isTransferStation: false,
        });
      }
    }

    // Vehicle capacity constraint (default 500kg)
    const vehicleCapacity = maxCapacityKg ?? 500;

    // 1. Fetch confidence-filtered AI predicted hotspots and inject them as virtual stops.
    // Collectors only receive predictions from their own neighborhood; a collector
    // without a neighborhood gets none (fail closed). Admins keep global visibility.
    const predictionScope =
      role === "admin"
        ? ({ kind: "global" } as const)
        : ({
            kind: "neighborhood",
            neighborhoodId: auth.data.profile.neighborhood_id ?? null,
          } as const);
    const predictionsRaw = await getRouteReadyPredictions(predictionScope);
    const predictions = predictionsRaw as unknown as Array<{
      id: string;
      latitude: number;
      longitude: number;
      predicted_category: string | null;
      geohash: string | null;
      base_confidence: number | null;
    }>;

    const reports = [...initialReports];
    const seenPredictionIds = new Set<string>();

    if (predictions) {
      for (const p of predictions) {
        // Stop once the combined route cap is reached.
        if (reports.length >= MAX_ROUTE_STOPS) {
          break;
        }

        // Ignore malformed or out-of-range coordinates rather than feeding
        // them into the distance matrix.
        if (
          !Number.isFinite(p.latitude) ||
          !Number.isFinite(p.longitude) ||
          p.latitude < -90 ||
          p.latitude > 90 ||
          p.longitude < -180 ||
          p.longitude > 180
        ) {
          continue;
        }

        // Deduplicate prediction ids so the same hotspot cannot be counted
        // twice if the upstream query changes.
        const predictionId = `pred-${p.id}`;
        if (seenPredictionIds.has(predictionId)) {
          continue;
        }

        // Only inject if no report is already within 200m
        const exists = initialReports.some(
          (r) =>
            haversineDistance(
              r.latitude,
              r.longitude,
              p.latitude,
              p.longitude,
            ) < 0.2,
        );

        if (!exists) {
          seenPredictionIds.add(predictionId);
          reports.push({
            id: predictionId,
            latitude: p.latitude,
            longitude: p.longitude,
            wasteType: p.predicted_category || "mixed",
            quantity: "medium",
            createdAt: new Date().toISOString(),
            address: `AI predicted hotspot (${p.geohash || "unknown"})`,
            status: "predicted",
            predictionConfidence: p.base_confidence,
          });
        }
      }
    }

    // 1b. Inject Transfer Stations as mandatory waypoints when route is long
    try {
      const adminClient = createServiceClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
      );
      const { data: transferStations } = await adminClient
        .from("transfer_stations")
        .select(
          "id, name, latitude, longitude, address_text, capacity_tons, current_load_tons",
        )
        .eq("is_active", true);

      if (
        transferStations &&
        transferStations.length > 0 &&
        reports.length > 0 &&
        reports.length < MAX_ROUTE_STOPS
      ) {
        // Calculate rough route span to decide if transfer stations are needed
        const lats = reports.map((r) => r.latitude);
        const lngs = reports.map((r) => r.longitude);
        const routeSpan = haversineDistance(
          Math.min(...lats),
          Math.min(...lngs),
          Math.max(...lats),
          Math.max(...lngs),
        );

        // Inject transfer station if route spans > 5km (long haul)
        if (routeSpan > 5) {
          // Find centroid of all reports
          const centroidLat = lats.reduce((a, b) => a + b, 0) / lats.length;
          const centroidLng = lngs.reduce((a, b) => a + b, 0) / lngs.length;

          // Pick the nearest transfer station to centroid that isn't at capacity
          const viable = transferStations
            .filter(
              (ts) =>
                Number.isFinite(ts.latitude) &&
                Number.isFinite(ts.longitude) &&
                ts.current_load_tons < ts.capacity_tons * 0.9,
            )
            .map((ts) => ({
              ...ts,
              dist: haversineDistance(
                centroidLat,
                centroidLng,
                ts.latitude,
                ts.longitude,
              ),
            }))
            .sort((a, b) => a.dist - b.dist);

          if (viable.length > 0) {
            const best = viable[0];
            const alreadyInjected = reports.some(
              (r) => r.id === `ts-${best.id}`,
            );
            if (!alreadyInjected) {
              reports.push({
                id: `ts-${best.id}`,
                latitude: best.latitude,
                longitude: best.longitude,
                wasteType: "transfer_station",
                quantity: null,
                createdAt: new Date().toISOString(),
                address: `🏭 ${best.name} (${best.address_text})`,
                status: "transfer_station",
                isTransferStation: true,
              });
              console.log(
                `[Route] Injected transfer station: ${best.name} (${best.dist.toFixed(1)}km from centroid)`,
              );
            }
          }
        }
      }
    } catch {
      console.warn(
        "[Route] Transfer station lookup failed, continuing without transfer stations",
      );
    }

    // Hard safety net: never optimize more than the combined stop cap.
    if (reports.length > MAX_ROUTE_STOPS) {
      reports.length = MAX_ROUTE_STOPS;
    }

    // 2. Priority Scoring (via shared engine)
    const priorities = getReportPriorities(reports);

    // 2. Build distance matrix (index 0 = collector position)
    const distMatrix = buildDistanceMatrix(
      { latitude: collectorLat, longitude: collectorLng },
      reports,
    );

    // 3. Build priority array (index 0 = collector = no priority)
    const priorityArray = [
      0,
      ...reports.map((r) => priorities.get(r.id)?.score || 0.5),
    ];

    // 4. Solve TSP
    let tour = nearestNeighborTSP(distMatrix, priorityArray);
    tour = twoOptImprove(tour, distMatrix);

    // 5. Build response (skip index 0 which is collector start)
    const orderedStops = tour.slice(1);
    const stops: OptimizedStop[] = [];
    let cumulativeDistance = 0;
    let cumulativeTime = 0;
    let cumulativeWeightKg = 0;

    for (let i = 0; i < orderedStops.length; i++) {
      const reportIdx = orderedStops[i] - 1; // Adjust for collector offset
      const report = reports[reportIdx];
      const prevTourIdx = i === 0 ? 0 : orderedStops[i - 1];
      const dist = distMatrix[prevTourIdx][orderedStops[i]];
      const timeMinutes = (dist / 15) * 60; // Assume 15 km/h average city speed

      cumulativeDistance += dist;
      cumulativeTime += timeMinutes + 5; // +5 min per stop for pickup

      // Calculate weight for this stop
      const estimatedWeightKg = report.isTransferStation 
        ? 0 
        : QUANTITY_WEIGHT_KG[report.quantity?.toLowerCase() || "medium"] || 15;
      
      // Reset capacity if we hit a transfer station, otherwise accumulate
      if (report.isTransferStation) {
        cumulativeWeightKg = 0;
      } else {
        cumulativeWeightKg += estimatedWeightKg;
      }

      const priority = priorities.get(report.id) || {
        score: 0.5,
        reason: "standard",
      };

      stops.push({
        index: i + 1,
        report,
        distanceFromPrev: Math.round(dist * 100) / 100,
        estimatedTimeFromPrev: Math.round(timeMinutes),
        cumulativeDistance: Math.round(cumulativeDistance * 100) / 100,
        cumulativeTime: Math.round(cumulativeTime),
        cumulativeWeightKg: Math.round(cumulativeWeightKg),
        estimatedWeightKg,
        capacityWarning: cumulativeWeightKg > vehicleCapacity,
        priorityScore: Math.round(priority.score * 100) / 100,
        priorityReason: priority.reason,
      });
    }

    // Calculate naive (unoptimized) distance for comparison
    let naiveDistance = 0;
    for (let i = 0; i < reports.length; i++) {
      const prevLat = i === 0 ? collectorLat : reports[i - 1].latitude;
      const prevLng = i === 0 ? collectorLng : reports[i - 1].longitude;
      naiveDistance += haversineDistance(
        prevLat,
        prevLng,
        reports[i].latitude,
        reports[i].longitude,
      );
    }

    const timeSaved = Math.max(
      0,
      Math.round(((naiveDistance - cumulativeDistance) / 15) * 60),
    );

    try {
      const admin = createServiceClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
      ) as any;
      await admin.from("route_run_metrics").insert({
        route_date: new Date().toISOString().slice(0, 10),
        total_stops: stops.length,
        total_distance_km: Math.round(cumulativeDistance * 100) / 100,
        naive_distance_km: Math.round(naiveDistance * 100) / 100,
        distance_saved_km:
          Math.round((naiveDistance - cumulativeDistance) * 100) / 100,
        total_time_minutes: Math.round(cumulativeTime),
        time_saved_minutes: timeSaved,
        predicted_stop_count: reports.filter(
          (report) => report.status === "predicted",
        ).length,
        optimization_method:
          "nearest-neighbor + 2-opt with AI priority and predictive hotspot injection",
      });
    } catch {
      console.warn("[Route] Failed to persist route metrics");
    }

    return NextResponse.json({
      success: true,
      route: {
        stops,
        totalStops: stops.length,
        totalDistance: Math.round(cumulativeDistance * 100) / 100,
        totalTime: Math.round(cumulativeTime),
        naiveDistance: Math.round(naiveDistance * 100) / 100,
        timeSaved,
        distanceSaved:
          Math.round((naiveDistance - cumulativeDistance) * 100) / 100,
        transferStationsUsed: reports.filter((r) => r.isTransferStation).length,
        optimizationMethod:
          "nearest-neighbor + 2-opt with AI priority, predictive hotspot injection, and transfer station waypoints",
      },
    });
  } catch {
    console.error("[Route] Optimization failed");
    return NextResponse.json(
      { error: "Failed to optimize route" },
      { status: 500 },
    );
  }
}
