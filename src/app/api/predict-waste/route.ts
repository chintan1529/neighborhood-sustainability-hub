import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { generatePredictions } from "@/lib/predictive-engine";

export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await requireAuth();
  if (!auth.success) {
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 },
    );
  }

  const role = auth.data.profile.role;
  if (role !== "admin" && role !== "collector") {
    return NextResponse.json(
      { success: false, message: "Insufficient permissions" },
      { status: 403 },
    );
  }

  // A collector must never trigger a global generation run. Without a
  // neighborhood there is no verified source scope to write ownership from.
  if (role === "collector" && !auth.data.profile.neighborhood_id) {
    return NextResponse.json(
      { success: false, message: "Collector neighborhood is not configured" },
      { status: 403 },
    );
  }

  try {
    const result = await generatePredictions({
      neighborhoodId: auth.data.profile.neighborhood_id,
    });

    return NextResponse.json({
      success: true,
      predictions: result.predictions,
      source: result.source,
      threshold: result.threshold,
      filteredOut: result.filteredOut,
      message: `Generated ${result.predictions.length} predictive hotspots`,
    });
  } catch {
    console.error("[PredictWaste] Predictive waste pipeline failed");
    return NextResponse.json(
      { success: false, message: "Failed to generate predictions" },
      { status: 500 },
    );
  }
}
