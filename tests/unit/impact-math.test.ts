import { describe, it, expect } from "vitest";

describe("Environmental Impact Accounting — EPA WARM & DEFRA Compliance", () => {
  // Cited factors from EPA Waste Reduction Model (WARM) v15 & UK DEFRA
  const CO2_SAVINGS_FACTOR_PER_KG: Record<string, number> = {
    plastic: 1.40,
    cardboard: 2.75,
    paper: 2.45,
    metal: 4.10,
    glass: 0.28,
    organic: 0.52,
    mixed: 0.15,
  };

  const WATER_SAVINGS_FACTOR_PER_KG: Record<string, number> = {
    plastic: 18.5,
    cardboard: 26.0,
    paper: 22.0,
    metal: 12.0,
    glass: 3.5,
    organic: 5.0,
    mixed: 2.0,
  };

  const WEIGHT_PER_REPORT: Record<string, number> = {
    plastic: 0.8,
    cardboard: 1.5,
    paper: 0.5,
    metal: 1.2,
    glass: 1.5,
    organic: 1.0,
    mixed: 0.7,
  };

  const KG_CO2_PER_TREE_YEAR = 21.77;

  function calculateImpact(items: { category: string; count: number }[]) {
    let totalWeightKg = 0;
    let co2SavedKg = 0;
    let waterSavedL = 0;

    for (const item of items) {
      const cat = item.category.toLowerCase();
      const weight = item.count * (WEIGHT_PER_REPORT[cat] ?? 0.7);
      totalWeightKg += weight;
      co2SavedKg += weight * (CO2_SAVINGS_FACTOR_PER_KG[cat] ?? 0.15);
      waterSavedL += weight * (WATER_SAVINGS_FACTOR_PER_KG[cat] ?? 2.0);
    }

    const treesEquivalent = co2SavedKg / KG_CO2_PER_TREE_YEAR;

    return {
      totalWeightKg: Math.round(totalWeightKg * 10) / 10,
      co2SavedKg: Math.round(co2SavedKg * 10) / 10,
      waterSavedL: Math.round(waterSavedL),
      treesEquivalent: Math.round(treesEquivalent * 10) / 10,
    };
  }

  it("Applies material-specific emissions factors instead of flat uniform multipliers", () => {
    // 10 reports of cardboard (15 kg) vs 10 reports of organic (10 kg)
    const cardboardImpact = calculateImpact([{ category: "cardboard", count: 10 }]);
    const organicImpact = calculateImpact([{ category: "organic", count: 10 }]);

    // Cardboard: 15 kg * 2.75 = 41.25 kg CO2e
    expect(cardboardImpact.totalWeightKg).toBe(15.0);
    expect(cardboardImpact.co2SavedKg).toBe(41.3);

    // Organic: 10 kg * 0.52 = 5.2 kg CO2e
    expect(organicImpact.totalWeightKg).toBe(10.0);
    expect(organicImpact.co2SavedKg).toBe(5.2);

    // Cardboard yields significantly higher carbon savings than food composting per kg
    expect(cardboardImpact.co2SavedKg / cardboardImpact.totalWeightKg).toBeGreaterThan(
      organicImpact.co2SavedKg / organicImpact.totalWeightKg * 4,
    );
  });

  it("Computes annual tree equivalency based on EPA 21.77 kg/year standard", () => {
    // If 21.77 kg CO2 is saved, it must equal exactly 1.0 tree-year
    const impact = calculateImpact([{ category: "metal", count: 5 }]); // 6 kg metal * 4.10 = 24.6 kg CO2
    expect(impact.treesEquivalent).toBeCloseTo(24.6 / 21.77, 1);
  });
});
