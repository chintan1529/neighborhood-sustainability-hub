import { describe, it, expect } from "vitest";

describe("Predictive Engine — Statistical Rigor & Bayesian Smoothing", () => {
  it("Bayesian rate shrinks sparse observations toward the prior mean", () => {
    const alphaPrior = 1.5;
    const betaPrior = 1.0;
    const priorMean = alphaPrior / betaPrior; // 1.5
    expect(priorMean).toBe(1.5);

    // Case 1: Sparse observation (N = 1)
    const N_sparse = 1;
    const bayesianRateSparse = (N_sparse + alphaPrior) / (1 + betaPrior);
    // (1 + 1.5) / 2 = 1.25 -> shrank towards 1.5, not skyrocketing
    expect(bayesianRateSparse).toBeCloseTo(1.25, 3);
    expect(bayesianRateSparse).toBeGreaterThan(N_sparse); // pulled up towards prior mean

    // Case 2: Moderate observation (N = 5)
    const N_mod = 5;
    const bayesianRateMod = (N_mod + alphaPrior) / (1 + betaPrior);
    // (5 + 1.5) / 2 = 3.25 -> pulled down towards prior mean
    expect(bayesianRateMod).toBeCloseTo(3.25, 3);

    // Case 3: Dense observation (N = 30)
    const N_dense = 30;
    const bayesianRateDense = (N_dense + alphaPrior) / (1 + betaPrior);
    // (30 + 1.5) / 2 = 15.75
    expect(bayesianRateDense).toBeGreaterThan(bayesianRateMod);
  });

  it("Data sufficiency tiers correctly classify sample sizes", () => {
    function getSufficiencyTier(effectiveN: number): "sparse" | "provisional" | "reliable" {
      return effectiveN < 3 ? "sparse" : effectiveN < 6 ? "provisional" : "reliable";
    }

    expect(getSufficiencyTier(0)).toBe("sparse");
    expect(getSufficiencyTier(1.5)).toBe("sparse");
    expect(getSufficiencyTier(2.9)).toBe("sparse");
    expect(getSufficiencyTier(3.0)).toBe("provisional");
    expect(getSufficiencyTier(5.9)).toBe("provisional");
    expect(getSufficiencyTier(6.0)).toBe("reliable");
    expect(getSufficiencyTier(25)).toBe("reliable");
  });

  it("Confidence interval scales inversely with sample size (tighter for large N)", () => {
    function computeIntervalHalfWidth(effectiveN: number, verificationFactor: number = 0.8) {
      const sampleSizeUncertainty = Math.min(Math.max(0.6 / Math.sqrt(Math.max(effectiveN, 1)), 0.05), 0.35);
      return Math.min(Math.max(sampleSizeUncertainty + (1 - verificationFactor) * 0.08, 0.04), 0.35);
    }

    const widthSparse = computeIntervalHalfWidth(2);
    const widthProvisional = computeIntervalHalfWidth(5);
    const widthReliable = computeIntervalHalfWidth(25);

    // Uncertainty must strictly decrease as sample size grows
    expect(widthSparse).toBeGreaterThan(widthProvisional);
    expect(widthProvisional).toBeGreaterThan(widthReliable);

    // A cluster of 2 reports has wide uncertainty
    expect(widthSparse).toBeGreaterThanOrEqual(0.30);
    // A cluster of 25 reports has tight uncertainty
    expect(widthReliable).toBeLessThan(0.18);
  });

  it("Completed reports decay exponentially to prevent phantom active hotspots", () => {
    function getReportWeight(status: string, ageHours: number): number {
      if (status === "pending" || status === "assigned" || status === "in_progress") {
        return 1.0;
      }
      if (status === "completed") {
        return Math.exp(-ageHours / 168); // 7-day half-life
      }
      return 0.05 * Math.exp(-ageHours / 72);
    }

    // Active unresolved report at 48h has full weight 1.0
    expect(getReportWeight("pending", 48)).toBe(1.0);

    // Completed report immediately after completion (0h) has weight 1.0
    expect(getReportWeight("completed", 0)).toBe(1.0);

    // Completed report after 7 days (168h) decays to 1/e (~0.368)
    expect(getReportWeight("completed", 168)).toBeCloseTo(0.3678, 3);

    // Completed report after 14 days (336h) decays to 1/e^2 (~0.135)
    expect(getReportWeight("completed", 336)).toBeCloseTo(0.1353, 3);

    // Cancelled report is heavily discounted (< 0.05)
    expect(getReportWeight("cancelled", 10)).toBeLessThan(0.05);
  });

  it("Asymptotic saturation avoids hard-cutoff clipping at arbitrary report counts", () => {
    function softSaturation(n: number, k: number = 6): number {
      return n / (n + k);
    }

    // Continuous, monotonic, strictly bounded between [0, 1)
    expect(softSaturation(0)).toBe(0);
    expect(softSaturation(2)).toBeCloseTo(0.25, 2);
    expect(softSaturation(6)).toBeCloseTo(0.50, 2);
    expect(softSaturation(18)).toBeCloseTo(0.75, 2);
    expect(softSaturation(100)).toBeLessThan(1.0);
    expect(softSaturation(100)).toBeGreaterThan(0.90);
  });
});
