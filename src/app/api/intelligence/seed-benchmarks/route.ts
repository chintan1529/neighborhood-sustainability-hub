import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { seedGovernmentBenchmarks } from "@/lib/seed-government-data";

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
    const result = await seedGovernmentBenchmarks();

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch {
    console.error("[Intelligence:SeedBenchmarks] Benchmark seeding failed");
    return NextResponse.json({ error: "Seeding failed" }, { status: 500 });
  }
}
