"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Leaf,
  TreePine,
  Droplets,
  Wind,
  Award,
  TrendingUp,
  Recycle,
  Target,
} from "lucide-react";

// ── Lifecycle Emission & Resource Factors (EPA WARM v15 & DEFRA Standards) ──
// Estimated average kg per pickup report by category
const WEIGHT_PER_REPORT: Record<string, number> = {
  plastic: 0.8,
  cardboard: 1.5,
  paper: 0.5,
  metal: 1.2,
  glass: 1.5,
  organic: 1.0,
  mixed: 0.7,
  hazardous: 0.4,
};

// Net lifecycle GHG avoidance factors (kg CO2e avoided per kg recycled/composted vs landfilling)
// Sources: EPA Waste Reduction Model (WARM) v15; UK DEFRA Conversion Factors
const CO2_SAVINGS_FACTOR_PER_KG: Record<string, number> = {
  plastic: 1.40, // Closed-loop PET/HDPE virgin resin displacement
  cardboard: 2.75, // Paperboard pulping avoidance + avoided landfill methane
  paper: 2.45, // Mixed paper recycling benefit
  metal: 4.10, // Secondary smelting vs virgin ore extraction
  glass: 0.28, // Cullet remelting energy savings
  organic: 0.52, // Aerobic composting vs anaerobic landfill methane
  mixed: 0.15, // Conservative residual recovery estimate
  hazardous: 0.05,
};

// Water conservation factors (liters saved per kg recycled vs virgin production)
const WATER_SAVINGS_FACTOR_PER_KG: Record<string, number> = {
  plastic: 18.5,
  cardboard: 26.0,
  paper: 22.0,
  metal: 12.0,
  glass: 3.5,
  organic: 5.0,
  mixed: 2.0,
  hazardous: 0.5,
};

// Annual CO2 sequestration of 1 mature urban tree (~21.77 kg CO2/year, EPA GHG Calculator)
const KG_CO2_PER_TREE_YEAR = 21.77;

interface CategoryData {
  category: string;
  count: number;
}

interface MonthlyData {
  month: string;
  count: number;
}

interface ImpactDashboardProps {
  totalReports: number;
  totalPoints: number;
  currentStreak: number;
  categoryBreakdown: CategoryData[];
  monthlyActivity: MonthlyData[];
}

const MILESTONES = [
  { target: 10, label: "Getting Started", icon: "🌱" },
  { target: 25, label: "Eco Warrior", icon: "♻️" },
  { target: 50, label: "Green Champion", icon: "🌿" },
  { target: 100, label: "Sustainability Hero", icon: "🏆" },
  { target: 250, label: "Planet Guardian", icon: "🌍" },
];

const CATEGORY_COLORS: Record<string, string> = {
  organic: "#5B7B54",
  plastic: "#4A7A8C",
  paper: "#A89874",
  metal: "#889098",
  glass: "#4E8580",
  cardboard: "#987352",
  mixed: "#8A6D7C",
  hazardous: "#889098",
};

export function ImpactDashboard({
  totalReports,
  totalPoints,
  currentStreak,
  categoryBreakdown,
  monthlyActivity,
}: ImpactDashboardProps) {
  // Calculate verified impact metrics per material category
  let totalWeightKg = 0;
  let co2SavedKg = 0;
  let waterSavedL = 0;

  for (const cat of categoryBreakdown) {
    const key = cat.category.toLowerCase();
    const weightPerUnit = WEIGHT_PER_REPORT[key] ?? 0.7;
    const catWeight = cat.count * weightPerUnit;
    totalWeightKg += catWeight;
    co2SavedKg += catWeight * (CO2_SAVINGS_FACTOR_PER_KG[key] ?? 0.15);
    waterSavedL += catWeight * (WATER_SAVINGS_FACTOR_PER_KG[key] ?? 2.0);
  }

  const treesEquivalent = co2SavedKg / KG_CO2_PER_TREE_YEAR;

  // Max for monthly chart
  const maxMonthly = Math.max(...monthlyActivity.map((m) => m.count), 1);

  // Total for pie chart
  const totalCategoryReports =
    categoryBreakdown.reduce((s, c) => s + c.count, 0) || 1;

  // Build CSS conic gradient for donut chart
  let conicParts: string[] = [];
  let cumulative = 0;
  categoryBreakdown.forEach((cat) => {
    const pct = (cat.count / totalCategoryReports) * 100;
    const color = CATEGORY_COLORS[cat.category] || "#6B7280";
    conicParts.push(`${color} ${cumulative}% ${cumulative + pct}%`);
    cumulative += pct;
  });
  const conicGradient =
    conicParts.length > 0 ? conicParts.join(", ") : "#e5e7eb 0% 100%";

  const impactStats = [
    {
      label: "Waste Diverted",
      value: `${totalWeightKg.toFixed(1)} kg`,
      icon: Recycle,
    },
    {
      label: "CO₂ Saved",
      value: `${co2SavedKg.toFixed(1)} kg`,
      icon: Wind,
    },
    {
      label: "Trees Equivalent",
      value: treesEquivalent.toFixed(1),
      icon: TreePine,
    },
    {
      label: "Water Saved",
      value: `${waterSavedL.toFixed(0)} L`,
      icon: Droplets,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Impact Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {impactStats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="bg-[#232B25] border-[#333D35] text-[#EBE7DF]">
              <CardContent className="pt-5 pb-5">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-medium text-[#9FA99D]">
                    {stat.label}
                  </p>
                  <div className="w-7 h-7 rounded bg-[#161D18] border border-[#333D35] flex items-center justify-center">
                    <Icon className="h-3.5 w-3.5 text-[#EBE7DF]" />
                  </div>
                </div>
                <div className="font-serif text-3xl tracking-tight tabular-nums text-[#EBE7DF]">
                  {stat.value}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Category Breakdown — Donut Chart */}
        <Card className="bg-[#232B25] border-[#333D35] text-[#EBE7DF]">
          <CardHeader className="border-b border-[#333D35] pb-4">
            <CardTitle className="font-serif text-xl flex items-center gap-2 text-[#EBE7DF]">
              <Recycle className="h-4 w-4 text-[#9FA99D]" />
              Material Streams Diverted
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="flex items-center gap-6">
              {/* Donut chart */}
              <div
                className="w-28 h-28 rounded-full flex-shrink-0 relative"
                style={{
                  background: `conic-gradient(${conicGradient})`,
                }}
              >
                <div className="absolute inset-3 rounded-full bg-[#232B25] flex items-center justify-center">
                  <div className="text-center">
                    <div className="font-serif text-xl font-normal tabular-nums text-[#EBE7DF]">
                      {totalCategoryReports}
                    </div>
                    <div className="text-[10px] text-[#9FA99D]">
                      reports
                    </div>
                  </div>
                </div>
              </div>

              {/* Legend */}
              <div className="flex-1 space-y-1.5">
                {categoryBreakdown.map((cat) => (
                  <div
                    key={cat.category}
                    className="flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{
                          backgroundColor:
                            CATEGORY_COLORS[cat.category] || "#6B7280",
                        }}
                      />
                      <span className="capitalize text-muted-foreground text-xs">
                        {cat.category}
                      </span>
                    </div>
                    <span className="font-medium text-xs tabular-nums">{cat.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Monthly Activity Chart */}
        <Card className="bg-[#232B25] border-[#333D35] text-[#EBE7DF]">
          <CardHeader className="border-b border-[#333D35] pb-4">
            <CardTitle className="font-serif text-xl flex items-center gap-2 text-[#EBE7DF]">
              <TrendingUp className="h-4 w-4 text-[#9FA99D]" />
              Monthly Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="flex items-end gap-2 h-36">
              {monthlyActivity.map((month) => {
                const height = (month.count / maxMonthly) * 100;
                return (
                  <div
                    key={month.month}
                    className="flex-1 flex flex-col items-center gap-1"
                  >
                    <span className="text-[10px] font-serif text-[#9FA99D] tabular-nums">
                      {month.count}
                    </span>
                    <div
                      className="w-full rounded-t bg-[#4A7A8C] hover:bg-[#EBE7DF] transition-colors duration-150 min-h-[4px]"
                      style={{ height: `${Math.max(height, 4)}%` }}
                    />
                    <span className="text-[10px] text-[#9FA99D]">
                      {month.month}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Milestone Progress */}
        <Card className="bg-[#232B25] border-[#333D35] text-[#EBE7DF]">
          <CardHeader className="border-b border-[#333D35] pb-4">
            <CardTitle className="font-serif text-xl flex items-center gap-2 text-[#EBE7DF]">
              <Target className="h-4 w-4 text-[#9FA99D]" />
              Civic Milestones
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            {MILESTONES.map((milestone) => {
              const achieved = totalReports >= milestone.target;
              const progress = achieved
                ? 100
                : Math.min((totalReports / milestone.target) * 100, 100);
              return (
                <div key={milestone.target} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-[#EBE7DF]">
                      <span>{milestone.icon}</span>
                      <span className="font-medium">{milestone.label}</span>
                    </span>
                    <span className="text-[11px] text-[#9FA99D]">
                      {achieved ? "Verified" : `${totalReports}/${milestone.target}`}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[#161D18] border border-[#333D35]/50 overflow-hidden">
                    <div
                      className="h-full bg-[#5B7B54] transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* SDG Contribution */}
        <Card className="bg-[#232B25] border-[#333D35]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[#EBE7DF] font-serif font-normal text-lg">
              <Leaf className="h-4 w-4 text-[#9FA99D]" />
              SDG Contribution
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-sm text-[#EBE7DF]">
                    SDG 11.6 — Sustainable Cities
                  </div>
                  <div className="text-xs text-[#9FA99D]">
                    Reduce environmental impact of cities
                  </div>
                </div>
                <div className="w-8 h-8 rounded-lg bg-[#161D18] border border-[#333D35] flex items-center justify-center text-xs font-semibold text-[#EBE7DF]">
                  11
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-[#161D18] border border-[#333D35]/50 overflow-hidden">
                <div
                  className="h-full bg-[#4A7A8C] transition-all duration-300"
                  style={{ width: `${Math.min(totalReports * 2, 100)}%` }}
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-sm text-[#EBE7DF]">
                    SDG 12.5 — Responsible Consumption
                  </div>
                  <div className="text-xs text-[#9FA99D]">
                    Reduce waste through recycling &amp; reuse
                  </div>
                </div>
                <div className="w-8 h-8 rounded-lg bg-[#161D18] border border-[#333D35] flex items-center justify-center text-xs font-semibold text-[#EBE7DF]">
                  12
                </div>
              </div>
              <div className="h-1.5 rounded-full bg-[#161D18] border border-[#333D35]/50 overflow-hidden">
                <div
                  className="h-full bg-[#5B7B54] transition-all duration-300"
                  style={{ width: `${Math.min(totalWeightKg * 3, 100)}%` }}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-[#333D35]">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#9FA99D]">Your Impact Score</span>
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-[#9FA99D]" />
                  <span className="font-serif text-xl font-normal text-[#EBE7DF] tabular-nums">
                    {Math.round(
                      totalPoints * 0.1 + totalReports * 5 + currentStreak * 2,
                    )}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
