"use client";

import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Cell,
} from "recharts";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  AlertTriangle,
  Shield,
  Activity,
  MapPin,
  TrendingUp,
  Zap,
  Eye,
  BarChart3,
  Globe,
} from "lucide-react";
import { CATEGORY_COLORS } from "@/lib/design-tokens";

// ── Types ──────────────────────────────────────────────────────────────────────

interface RiskKPIs {
  totalZones: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  avgScore: number;
  totalUnresolved: number;
}

interface DailyTrend {
  date: string;
  submitted: number;
  completed: number;
}

interface CategoryWeek {
  week: string;
  plastic: number;
  organic: number;
  metal: number;
  paper: number;
  glass: number;
  cardboard: number;
  mixed: number;
}

interface ZoneDensity {
  zone_id: string;
  report_count: number;
  risk_level: string;
  risk_score: number;
}

interface GovernmentBenchmark {
  city: string;
  state: string;
  cleanliness_rank: number;
  cleanliness_score: number;
  waste_processed_tpd: number;
  door_to_door_coverage_pct: number;
  source_segregation_pct: number;
  population_lakhs: number;
}

interface MismatchZone {
  zone_id: string;
  risk_score: number;
  risk_level: string;
  report_count: number;
  city: string;
  gov_cleanliness_score: number;
  mismatch_type: string;
  mismatch_severity: number;
}

interface ForecastPoint {
  day: string;
  predicted: number;
  lower: number;
  upper: number;
}

interface IntelligenceChartsProps {
  riskKpis: RiskKPIs;
  dailyTrend: DailyTrend[];
  categoryWeekly: CategoryWeek[];
  topZones: ZoneDensity[];
  benchmarks: GovernmentBenchmark[];
  mismatches: MismatchZone[];
  forecast: ForecastPoint[];
  platformCity: string;
}

// ── Shared ─────────────────────────────────────────────────────────────────────

const RISK_COLORS: Record<string, string> = {
  critical: "#8A6D7C",
  high: "#987352",
  medium: "#A89874",
  low: "#5B7B54",
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload) return null;
  return (
    <div className="bg-[#161D18] border border-[#333D35] rounded-sm p-3 shadow-2xl text-xs text-[#EBE7DF]">
      <p className="font-serif text-sm mb-1 text-[#EBE7DF]">{label}</p>
      {payload.map((entry: any, i: number) => (
        <p
          key={i}
          className="flex items-center gap-1.5 font-mono text-[11px] mt-0.5"
          style={{ color: entry.color }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full inline-block"
            style={{ backgroundColor: entry.color }}
          />
          {entry.name}: <span className="font-semibold text-[#EBE7DF]">{entry.value}</span>
        </p>
      ))}
    </div>
  );
};

// ── KPI Card ───────────────────────────────────────────────────────────────────

function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  accentColor = "#9FA99D",
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: any;
  accentColor?: string;
}) {
  return (
    <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
      <CardContent className="pt-4 pb-4 px-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs text-[#9FA99D]">
              {title}
            </p>
            <p className="text-2xl font-serif text-[#EBE7DF]">{value}</p>
            <p className="text-[11px] font-mono text-[#9FA99D]">{subtitle}</p>
          </div>
          <div
            className="w-9 h-9 rounded-sm bg-[#161D18] border border-[#333D35] flex items-center justify-center"
          >
            <Icon className="h-4 w-4" style={{ color: accentColor }} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────

export function IntelligenceCharts({
  riskKpis,
  dailyTrend,
  categoryWeekly,
  topZones,
  benchmarks,
  mismatches,
  forecast,
  platformCity,
}: IntelligenceChartsProps) {
  const platformBenchmark = benchmarks.find(
    (b) => b.city.toLowerCase() === platformCity.toLowerCase(),
  );

  return (
    <div className="space-y-6">
      {/* ── Risk KPIs ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          title="Monitored Sectors"
          value={riskKpis.totalZones}
          subtitle={`${riskKpis.criticalCount + riskKpis.highCount} elevated risk nodes`}
          icon={MapPin}
          accentColor="#4A7A8C"
        />
        <KpiCard
          title="Critical Zones"
          value={riskKpis.criticalCount}
          subtitle={`${riskKpis.highCount} high priority`}
          icon={AlertTriangle}
          accentColor={riskKpis.criticalCount > 0 ? "#8A6D7C" : "#5B7B54"}
        />
        <KpiCard
          title="Composite Risk Index"
          value={riskKpis.avgScore.toFixed(1)}
          subtitle="Cross-sector baseline"
          icon={Activity}
          accentColor="#A89874"
        />
        <KpiCard
          title="Unresolved Queue"
          value={riskKpis.totalUnresolved}
          subtitle="Pending collector dispatch"
          icon={Eye}
          accentColor="#987352"
        />
      </div>

      {/* ── City Benchmark Comparison ── */}
      {platformBenchmark && (
        <Card className="bg-[#19211B] border-[#333D35] rounded-sm">
          <CardContent className="py-4 px-5">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-sm bg-[#161D18] border border-[#333D35] flex items-center justify-center">
                  <Globe className="h-4 w-4 text-[#4A7A8C]" />
                </div>
                <div>
                  <p className="font-serif text-base text-[#EBE7DF]">
                    {platformCity} — Swachh Survekshan Comparative Baseline
                  </p>
                  <p className="text-[11px] font-mono text-[#9FA99D]">
                    National Rank #{platformBenchmark.cleanliness_rank} | Population {platformBenchmark.population_lakhs}L
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-6 text-xs font-mono">
                <div className="text-center">
                  <p className="text-xl font-bold text-[#EBE7DF]">
                    {platformBenchmark.cleanliness_score}
                  </p>
                  <p className="text-[10px] text-[#9FA99D]">
                    Gov Score
                  </p>
                </div>
                <div className="w-px h-8 bg-[#333D35]" />
                <div className="text-center">
                  <p
                    className="text-xl font-bold"
                    style={{
                      color:
                        riskKpis.avgScore >= 60
                          ? "#8A6D7C"
                          : riskKpis.avgScore >= 30
                            ? "#A89874"
                            : "#5B7B54",
                    }}
                  >
                    {riskKpis.avgScore.toFixed(1)}
                  </p>
                  <p className="text-[10px] text-[#9FA99D]">
                    Platform Risk
                  </p>
                </div>
                <div className="w-px h-8 bg-[#333D35]" />
                <div className="text-center">
                  <p className="text-xl font-bold text-[#5B7B54]">
                    {platformBenchmark.source_segregation_pct}%
                  </p>
                  <p className="text-[10px] text-[#9FA99D]">
                    Segregation
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Mismatch Alerts ── */}
      {mismatches.length > 0 && (
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="pb-3 border-b border-[#333D35]">
            <CardTitle className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
              <Zap className="h-4 w-4 text-[#A89874]" />
              Data Divergence Discrepancies
            </CardTitle>
            <CardDescription className="text-xs text-[#9FA99D]">
              Geospatial sectors where ground-truth citizen reports contradict municipal cleanliness scores
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="grid gap-2.5 md:grid-cols-2">
              {mismatches.slice(0, 4).map((m) => (
                <div
                  key={m.zone_id}
                  className="flex items-center gap-3 p-3 bg-[#19211B] border border-[#333D35] rounded-sm"
                >
                  <div
                    className="w-7 h-7 rounded-sm flex items-center justify-center text-xs font-mono text-[#EBE7DF] bg-[#161D18] border border-[#333D35]"
                    style={{ color: RISK_COLORS[m.risk_level] }}
                  >
                    {Math.round(m.risk_score)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[#EBE7DF] truncate">
                      Grid Sector {m.zone_id}
                    </p>
                    <p className="text-[11px] font-mono text-[#9FA99D]">
                      {m.mismatch_type === "high_risk_clean_city"
                        ? `Elevated reports despite ${m.city} high score (${m.gov_cleanliness_score})`
                        : `Low reported volume while ${m.city} underperforms (${m.gov_cleanliness_score})`}
                    </p>
                  </div>
                  <span
                    className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] shrink-0 text-[#EBE7DF]"
                  >
                    {Math.round(m.mismatch_severity * 100)}% divergence
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* ── Charts Row 1: Trend + Zone Density ── */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* 30-day waste volume trend */}
        <Card className="lg:col-span-3 bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="pb-2 border-b border-[#333D35]">
            <CardTitle className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#4A7A8C]" /> 30-Day Material Volume Cycle
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart
                data={dailyTrend}
                margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="intSubmittedGrad"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#4A7A8C" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#161D18" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient
                    id="intCompletedGrad"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#5B7B54" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#161D18" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="2 2"
                  stroke="#333D35"
                  opacity={0.6}
                />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: "#9FA99D" }}
                  stroke="#333D35"
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#9FA99D" }}
                  stroke="#333D35"
                  allowDecimals={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="submitted"
                  name="Submitted"
                  stroke="#4A7A8C"
                  strokeWidth={2}
                  fill="url(#intSubmittedGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Completed"
                  stroke="#5B7B54"
                  strokeWidth={2}
                  fill="url(#intCompletedGrad)"
                />
                <Legend iconSize={8} wrapperStyle={{ fontSize: "11px", color: "#9FA99D" }} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Top zones by density */}
        <Card className="lg:col-span-2 bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="pb-2 border-b border-[#333D35]">
            <CardTitle className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#A89874]" /> Priority Incident Density
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={topZones.slice(0, 8)}
                layout="vertical"
                margin={{ top: 0, right: 10, left: 0, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="2 2"
                  stroke="#333D35"
                  opacity={0.6}
                />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10, fill: "#9FA99D" }}
                  stroke="#333D35"
                />
                <YAxis
                  type="category"
                  dataKey="zone_id"
                  width={60}
                  tick={{ fontSize: 9, fill: "#9FA99D" }}
                  stroke="#333D35"
                />
                <Tooltip content={<CustomTooltip />} />
                <Bar
                  dataKey="report_count"
                  name="Reports"
                  radius={[0, 2, 2, 0]}
                >
                  {topZones.slice(0, 8).map((entry, i) => (
                    <Cell
                      key={i}
                      fill={RISK_COLORS[entry.risk_level] || "#9FA99D"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* ── Charts Row 2: Category Trend + Forecast ── */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Weekly category breakdown */}
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="pb-2 border-b border-[#333D35]">
            <CardTitle className="font-serif text-lg text-[#EBE7DF]">
              Stream Composition (Weekly Breakdown)
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={categoryWeekly}
                margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="2 2"
                  stroke="#333D35"
                  opacity={0.6}
                />
                <XAxis
                  dataKey="week"
                  tick={{ fontSize: 10, fill: "#9FA99D" }}
                  stroke="#333D35"
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#9FA99D" }}
                  stroke="#333D35"
                  allowDecimals={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend iconSize={8} wrapperStyle={{ fontSize: "10px", color: "#9FA99D" }} />
                {Object.entries(CATEGORY_COLORS).map(([cat, color]) => (
                  <Bar
                    key={cat}
                    dataKey={cat}
                    name={cat}
                    stackId="a"
                    fill={color}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* 7-day forecast */}
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="pb-2 border-b border-[#333D35]">
            <CardTitle className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[#4E8580]" /> 7-Day Anticipated Dispatch Rate
            </CardTitle>
            <CardDescription className="text-xs text-[#9FA99D]">
              EWMA projection model with adaptive confidence bounds
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart
                data={forecast}
                margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="forecastBand" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4E8580" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#161D18" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="2 2"
                  stroke="#333D35"
                  opacity={0.6}
                />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 10, fill: "#9FA99D" }}
                  stroke="#333D35"
                />
                <YAxis
                  tick={{ fontSize: 10, fill: "#9FA99D" }}
                  stroke="#333D35"
                  allowDecimals={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="upper"
                  name="Confidence Upper"
                  stroke="none"
                  fill="url(#forecastBand)"
                />
                <Area
                  type="monotone"
                  dataKey="lower"
                  name="Confidence Lower"
                  stroke="none"
                  fill="none"
                />
                <Line
                  type="monotone"
                  dataKey="predicted"
                  name="Anticipated Load"
                  stroke="#4E8580"
                  strokeWidth={2}
                  dot={{ r: 2.5, fill: "#4E8580" }}
                />
                <Legend iconSize={8} wrapperStyle={{ fontSize: "10px", color: "#9FA99D" }} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* ── Government Benchmark Table ── */}
      <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
        <CardHeader className="pb-3 border-b border-[#333D35]">
          <CardTitle className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#A89874]" /> Swachh Survekshan 2024 — Municipal Performance Matrix
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-2">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[#333D35] text-[#9FA99D] font-mono text-[11px]">
                  <th className="text-left py-2.5 px-3 font-normal">Rank</th>
                  <th className="text-left py-2.5 px-3 font-normal">Municipal City</th>
                  <th className="text-left py-2.5 px-3 font-normal">State</th>
                  <th className="text-right py-2.5 px-3 font-normal">Index Score</th>
                  <th className="text-right py-2.5 px-3 font-normal">Processed (TPD)</th>
                  <th className="text-right py-2.5 px-3 font-normal">D2D Coverage</th>
                  <th className="text-right py-2.5 px-3 font-normal">Segregation %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#333D35]">
                {benchmarks.slice(0, 15).map((b) => {
                  const isHighlighted =
                    b.city.toLowerCase() === platformCity.toLowerCase();
                  return (
                    <tr
                      key={b.city}
                      className={`transition-colors ${
                        isHighlighted
                          ? "bg-[#19211B] text-[#EBE7DF]"
                          : "hover:bg-[#19211B]/60 text-[#EBE7DF]"
                      }`}
                    >
                      <td className="py-2.5 px-3">
                        <span
                          className="inline-flex items-center justify-center w-5 h-5 rounded-sm text-[10px] font-mono border border-[#333D35] bg-[#161D18] text-[#EBE7DF]"
                        >
                          {b.cleanliness_rank}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-medium">{b.city}</span>
                        {isHighlighted && (
                          <span
                            className="ml-2 text-[9px] font-mono px-1.5 py-0.2 rounded-sm border border-[#4A7A8C]/50 bg-[#161D18] text-[#4A7A8C]"
                          >
                            LOCAL HUB
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[#9FA99D]">
                        {b.state}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#EBE7DF]">
                        {b.cleanliness_score}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#9FA99D]">
                        {b.waste_processed_tpd.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-[#9FA99D]">
                        {b.door_to_door_coverage_pct}%
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <span
                          className={`font-mono text-xs ${
                            b.source_segregation_pct >= 80
                              ? "text-[#5B7B54]"
                              : b.source_segregation_pct >= 50
                                ? "text-[#A89874]"
                                : "text-[#8A6D7C]"
                          }`}
                        >
                          {b.source_segregation_pct}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
