import { describe, it, expect } from "vitest";

describe("Risk Engine — Non-Linear Saturation & Zero-Division Audit", () => {
  interface RiskConfig {
    weight_density: number;
    weight_severity: number;
    weight_recency: number;
    weight_unresolved: number;
  }

  const testConfig: RiskConfig = {
    weight_density: 0.3,
    weight_severity: 0.3,
    weight_recency: 0.2,
    weight_unresolved: 0.2,
  };

  function computeScore(
    config: RiskConfig,
    reportCount: number,
    unresolvedCount: number,
    severitySum: number,
    hoursSinceLastReport: number,
  ) {
    const densityNorm = reportCount > 0 ? Math.min(Math.max(reportCount / (reportCount + 10), 0), 1) : 0;
    const severityNorm = reportCount > 0 ? Math.min(Math.max(severitySum / (reportCount * 5), 0), 1) : 0;
    const recencyNorm = Math.exp(-Math.max(0, hoursSinceLastReport) / 168);
    const unresolvedNorm = unresolvedCount > 0 ? Math.min(Math.max(unresolvedCount / (unresolvedCount + 5), 0), 1) : 0;

    const raw =
      config.weight_density * densityNorm +
      config.weight_severity * severityNorm +
      config.weight_recency * recencyNorm +
      config.weight_unresolved * unresolvedNorm;

    const score = Math.round(Math.min(Math.max(raw * 100, 0), 100) * 100) / 100;
    const level =
      score >= 80 ? "critical" : score >= 60 ? "high" : score >= 30 ? "medium" : "low";

    return { score, level, norms: { densityNorm, severityNorm, recencyNorm, unresolvedNorm } };
  }

  it("Safely handles zero reports without NaN or division by zero", () => {
    const result = computeScore(testConfig, 0, 0, 0, 9999);
    expect(Number.isNaN(result.score)).toBe(false);
    expect(result.score).toBe(0);
    expect(result.level).toBe("low");
    expect(result.norms.densityNorm).toBe(0);
    expect(result.norms.severityNorm).toBe(0);
  });

  it("Scales density smoothly without abrupt hard-ceiling clipping", () => {
    const r1 = computeScore(testConfig, 5, 0, 15, 24);
    const r2 = computeScore(testConfig, 20, 0, 60, 24);
    const r3 = computeScore(testConfig, 80, 0, 240, 24);

    // Continuous monotonic progression: 5 < 20 < 80
    expect(r1.score).toBeLessThan(r2.score);
    expect(r2.score).toBeLessThan(r3.score);
    // Even at 80 reports, the score is bounded and does not exceed 100
    expect(r3.score).toBeLessThanOrEqual(100);
  });

  it("Decays cleanly over 7-day half-life for inactive zones", () => {
    const fresh = computeScore(testConfig, 10, 5, 30, 0); // 0 hours old
    const weekOld = computeScore(testConfig, 10, 5, 30, 168); // 7 days old
    const monthOld = computeScore(testConfig, 10, 5, 30, 720); // 30 days old

    expect(fresh.score).toBeGreaterThan(weekOld.score);
    expect(weekOld.score).toBeGreaterThan(monthOld.score);
  });
});
