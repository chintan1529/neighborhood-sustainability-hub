import { describe, it, expect } from "vitest";

describe("SLA Compliance & Resolution Time — Survivorship Bias Audit", () => {
  interface ReportRecord {
    id: string;
    created_at: string;
    completed_at: string | null;
    status: "pending" | "assigned" | "in_progress" | "completed" | "cancelled";
  }

  function calculateSLACompliance(reports: ReportRecord[], referenceTime: Date) {
    const completedDurations: number[] = [];
    let compliantCount = 0;
    let breachedCount = 0;

    for (const r of reports) {
      if (r.status === "cancelled") continue;

      const createdTime = new Date(r.created_at).getTime();

      if (r.status === "completed" && r.completed_at) {
        const completedTime = new Date(r.completed_at).getTime();
        // Guard against negative duration from clock drift
        const durationHours = Math.max(0, (completedTime - createdTime) / (1000 * 60 * 60));
        completedDurations.push(durationHours);
        if (durationHours <= 24) {
          compliantCount++;
        } else {
          breachedCount++;
        }
      } else if (["pending", "assigned", "in_progress"].includes(r.status)) {
        // Active unresolved ticket: if age > 24h, it has breached SLA
        const ageHours = (referenceTime.getTime() - createdTime) / (1000 * 60 * 60);
        if (ageHours > 24) {
          breachedCount++;
        }
      }
    }

    const avgCompletionHours =
      completedDurations.length > 0
        ? Math.round(
            (completedDurations.reduce((a, b) => a + b, 0) /
              completedDurations.length) *
              10,
          ) / 10
        : 0;

    const totalEvaluated = compliantCount + breachedCount;
    const slaComplianceRate =
      totalEvaluated > 0 ? Math.round((compliantCount / totalEvaluated) * 100) : 100;

    return {
      compliantCount,
      breachedCount,
      totalEvaluated,
      slaComplianceRate,
      avgCompletionHours,
    };
  }

  it("Accurately accounts for unresolved overdue reports rather than ignoring them (survivorship bias)", () => {
    const ref = new Date("2026-09-06T12:00:00Z");

    const sampleReports: ReportRecord[] = [
      // Report 1: Completed within 6h -> Compliant
      {
        id: "r1",
        created_at: "2026-09-06T00:00:00Z",
        completed_at: "2026-09-06T06:00:00Z",
        status: "completed",
      },
      // Report 2: Completed in 30h -> Breached
      {
        id: "r2",
        created_at: "2026-09-04T00:00:00Z",
        completed_at: "2026-09-05T06:00:00Z",
        status: "completed",
      },
      // Report 3: Created 48h ago, still pending -> Breached!
      {
        id: "r3",
        created_at: "2026-09-04T12:00:00Z",
        completed_at: null,
        status: "pending",
      },
      // Report 4: Created 8h ago, still in_progress -> In grace window (not yet breached)
      {
        id: "r4",
        created_at: "2026-09-06T04:00:00Z",
        completed_at: null,
        status: "in_progress",
      },
      // Report 5: Cancelled report -> Excluded
      {
        id: "r5",
        created_at: "2026-09-01T00:00:00Z",
        completed_at: null,
        status: "cancelled",
      },
    ];

    const result = calculateSLACompliance(sampleReports, ref);

    // Naive engine that only looks at completed reports would calculate:
    // Compliant: 1 (r1), Breached: 1 (r2) -> 50%
    // True defensible calculation:
    // Compliant: 1 (r1), Breached: 2 (r2 + r3 overdue) -> 1 / (1 + 2) = 33.3% -> 33%
    expect(result.compliantCount).toBe(1);
    expect(result.breachedCount).toBe(2);
    expect(result.totalEvaluated).toBe(3);
    expect(result.slaComplianceRate).toBe(33);
  });

  it("Guards against negative durations from clock drift", () => {
    const ref = new Date("2026-09-06T12:00:00Z");
    const driftedReport: ReportRecord[] = [
      {
        id: "drift1",
        created_at: "2026-09-06T10:00:00Z",
        completed_at: "2026-09-06T09:55:00Z", // 5 min earlier due to clock drift
        status: "completed",
      },
    ];

    const result = calculateSLACompliance(driftedReport, ref);
    expect(result.avgCompletionHours).toBe(0); // non-negative
    expect(result.slaComplianceRate).toBe(100);
  });
});
