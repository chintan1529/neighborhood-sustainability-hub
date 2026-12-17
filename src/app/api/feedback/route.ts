import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth";
import {
  expireMissedPredictions,
  getPredictionSummary,
} from "@/lib/predictive-engine";

export const dynamic = "force-dynamic";

export async function GET() {
  // Feedback-cycle telemetry is global operational data (including per-collector
  // route metrics), so it is restricted to authenticated administrators.
  const auth = await requireAuth();
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  if (auth.data.profile.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Admin access required" },
      { status: 403 },
    );
  }

  try {
    const summary = await getPredictionSummary();
    const admin = createAdminClient();

    const adminAny = admin as any;
    const [
      { data: feedbackRecords },
      { data: cycleMetrics },
      { data: thresholds },
      { data: routeRuns },
    ] = await Promise.all([
      adminAny
        .from("prediction_feedback_records")
        .select("*")
        .order("evaluated_at", { ascending: false })
        .limit(50),
      adminAny
        .from("prediction_cycle_metrics")
        .select("*")
        .order("cycle_ended_at", { ascending: false })
        .limit(20),
      adminAny
        .from("prediction_thresholds")
        .select("*")
        .order("updated_at", { ascending: false }),
      adminAny
        .from("route_run_metrics")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    return NextResponse.json({
      success: true,
      metrics: summary.metrics,
      feedbackRecords: feedbackRecords ?? [],
      cycleMetrics: cycleMetrics ?? [],
      thresholds: thresholds ?? [],
      routeRuns: routeRuns ?? [],
    });
  } catch {
    console.error("[Feedback:GET] Failed to load feedback telemetry");
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function POST() {
  const auth = await requireAuth();
  if (!auth.success) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  if (auth.data.profile.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Admin access required" },
      { status: 403 },
    );
  }

  try {
    const result = await expireMissedPredictions();
    return NextResponse.json({ success: true, ...result });
  } catch {
    console.error("[Feedback:POST] Failed to expire missed predictions");
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}
