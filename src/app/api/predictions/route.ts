import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  generatePredictions,
  getPredictionGeoJson,
  getPredictionSummary,
} from "@/lib/predictive-engine";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  // Prediction telemetry includes global operational data (thresholds, adaptive
  // weights and cycle history) sourced through the service-role client, so it is
  // restricted to authenticated administrators.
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
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format");

    if (format === "geojson") {
      return NextResponse.json(await getPredictionGeoJson());
    }

    return NextResponse.json(await getPredictionSummary());
  } catch {
    console.error("[Predictions:GET] Failed to load prediction summary");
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
    const generated = await generatePredictions({
      neighborhoodId: auth.data.profile.neighborhood_id,
    });

    return NextResponse.json({
      success: true,
      ...generated,
    });
  } catch {
    console.error("[Predictions:POST] Failed to generate predictions");
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 },
    );
  }
}
