import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { computeAllRiskScores } from "@/lib/risk-scoring-engine";

export async function POST() {
  const auth = await requireAuth();
  if (!auth.success) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (auth.data.profile.role !== "admin") {
    return NextResponse.json(
      { error: "Admin access required" },
      { status: 403 },
    );
  }

  try {
    const result = await computeAllRiskScores();

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch {
    console.error("[Intelligence:Recalculate] Risk recalculation failed");
    return NextResponse.json(
      { error: "Recalculation failed" },
      { status: 500 },
    );
  }
}
