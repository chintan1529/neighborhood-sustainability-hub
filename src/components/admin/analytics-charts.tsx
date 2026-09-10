"use client";

import {
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  TrendingUp,
  TrendingDown,
  Users,
  FileText,
  CheckCircle,
  Clock,
  Star,
  AlertTriangle,
  Zap,
  Activity,
} from "lucide-react";

// ── Types ──
interface AnalyticsDashboardProps {
  kpis: {
    totalReports: number;
    completedReports: number;
    pendingReports: number;
    totalUsers: number;
    totalCollectors: number;
    resolutionRate: number;
    avgCompletionHours: number;
    slaComplianceRate: number;
    reportsThisWeek: number;
    reportsLastWeek: number;
    avgCollectorRating: number;
    totalReviews: number;
  };
  dailyActivity: { date: string; reports: number; completed: number }[];
  categoryDistribution: { name: string; value: number; color: string }[];
  collectorLeaderboard: {
    name: string;
    completedJobs: number;
    avgRating: number;
    avgHours: number;
  }[];
  feedbackMetrics?: {
    globalPai: number;
    avgThreshold: number;
    verifiedPredictions: number;
    missedPredictions: number;
    routeEfficiencyGain: number;
  };
  paiHistory?: { label: string; pai: number; threshold: number }[];
}

function KpiCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  trendLabel,
  accentColor = "#9FA99D",
}: {
  title: string;
  value: string | number;
  subtitle: string;
  icon: any;
  trend?: number;
  trendLabel?: string;
  accentColor?: string;
}) {
  const isPositive = trend && trend > 0;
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
        {trend !== undefined && (
          <div
            className={`mt-2.5 flex items-center gap-1 text-[11px] font-mono ${
              isPositive ? "text-[#5B7B54]" : "text-[#8A6D7C]"
            }`}
          >
            {isPositive ? (
              <TrendingUp className="h-3 w-3" />
            ) : (
              <TrendingDown className="h-3 w-3" />
            )}
            <span>
              {isPositive ? "+" : ""}
              {trend}%
            </span>
            <span className="text-[#9FA99D]/70 font-normal ml-1">
              {trendLabel}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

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

export function AnalyticsDashboard({
  kpis,
  dailyActivity,
  categoryDistribution,
  collectorLeaderboard,
  feedbackMetrics,
  paiHistory = [],
}: AnalyticsDashboardProps) {
  const weeklyTrend =
    kpis.reportsLastWeek > 0
      ? Math.round(
          ((kpis.reportsThisWeek - kpis.reportsLastWeek) /
            kpis.reportsLastWeek) *
            100,
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Primary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          title="Incident Dispatches"
          value={kpis.totalReports}
          subtitle={`${kpis.reportsThisWeek} logged this week`}
          icon={FileText}
          trend={weeklyTrend}
          trendLabel="vs last week"
          accentColor="#4A7A8C"
        />
        <KpiCard
          title="Resolution Rate"
          value={`${kpis.resolutionRate}%`}
          subtitle={`${kpis.completedReports} verified cleared`}
          icon={CheckCircle}
          accentColor="#5B7B54"
        />
        <KpiCard
          title="Turnaround Time"
          value={`${kpis.avgCompletionHours}h`}
          subtitle="Dispatch-to-clearance avg"
          icon={Clock}
          accentColor="#A89874"
        />
        <KpiCard
          title="SLA Adherence"
          value={`${kpis.slaComplianceRate}%`}
          subtitle="Within 24h cycle target"
          icon={kpis.slaComplianceRate >= 80 ? Zap : AlertTriangle}
          accentColor={kpis.slaComplianceRate >= 80 ? "#5B7B54" : "#8A6D7C"}
        />
      </div>

      {feedbackMetrics && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <KpiCard
            title="Global PAI Index"
            value={feedbackMetrics.globalPai.toFixed(3)}
            subtitle="Predictive accuracy index"
            icon={Activity}
            accentColor="#4E8580"
          />
          <KpiCard
            title="Gating Threshold"
            value={feedbackMetrics.avgThreshold.toFixed(2)}
            subtitle="Zone confidence floor"
            icon={Zap}
            accentColor="#4A7A8C"
          />
          <KpiCard
            title="Confirmed Hotspots"
            value={feedbackMetrics.verifiedPredictions}
            subtitle="Ground-truth matches"
            icon={CheckCircle}
            accentColor="#5B7B54"
          />
          <KpiCard
            title="Unmatched Cycles"
            value={feedbackMetrics.missedPredictions}
            subtitle="Expired without match"
            icon={AlertTriangle}
            accentColor="#8A6D7C"
          />
          <KpiCard
            title="Route Efficiency"
            value={`${feedbackMetrics.routeEfficiencyGain.toFixed(1)}%`}
            subtitle="Logistics distance saved"
            icon={TrendingUp}
            accentColor="#987352"
          />
        </div>
      )}

      {/* Secondary row KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          title="Registered Residents"
          value={kpis.totalUsers}
          subtitle="Reporting neighborhood units"
          icon={Users}
          accentColor="#889098"
        />
        <KpiCard
          title="Active Collectors"
          value={kpis.totalCollectors}
          subtitle="Deployable field team"
          icon={Activity}
          accentColor="#5B7B54"
        />
        <KpiCard
          title="Citizen Rating"
          value={
            kpis.avgCollectorRating > 0
              ? kpis.avgCollectorRating.toFixed(1)
              : "—"
          }
          subtitle={`${kpis.totalReviews} community evaluations`}
          icon={Star}
          accentColor="#A89874"
        />
        <KpiCard
          title="Pending Queue"
          value={kpis.pendingReports}
          subtitle="Awaiting collector intake"
          icon={AlertTriangle}
          accentColor={kpis.pendingReports > 10 ? "#8A6D7C" : "#9FA99D"}
        />
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* 7-Day Activity Area Chart */}
        <Card className="lg:col-span-3 bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="pb-2 border-b border-[#333D35]">
            <CardTitle className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#4A7A8C]" />
              7-Day Dispatch Telemetry
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart
                data={dailyActivity}
                margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="reportGradient"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="5%" stopColor="#4A7A8C" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#161D18" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient
                    id="completedGradient"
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
                  tick={{ fontSize: 11, fill: "#9FA99D" }}
                  stroke="#333D35"
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#9FA99D" }}
                  stroke="#333D35"
                  allowDecimals={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="reports"
                  name="Submitted"
                  stroke="#4A7A8C"
                  strokeWidth={2}
                  fill="url(#reportGradient)"
                />
                <Area
                  type="monotone"
                  dataKey="completed"
                  name="Completed"
                  stroke="#5B7B54"
                  strokeWidth={2}
                  fill="url(#completedGradient)"
                />
                <Legend
                  iconSize={8}
                  wrapperStyle={{ fontSize: "11px", color: "#9FA99D" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Category Distribution Donut */}
        <Card className="lg:col-span-2 bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="pb-2 border-b border-[#333D35]">
            <CardTitle className="font-serif text-lg text-[#EBE7DF]">
              Stream Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={categoryDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                  dataKey="value"
                  nameKey="name"
                  strokeWidth={0}
                >
                  {categoryDistribution.map((entry, index) => (
                    <Cell key={index} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.[0]) return null;
                    return (
                      <div className="bg-[#161D18] border border-[#333D35] rounded-sm p-2.5 shadow-2xl text-xs text-[#EBE7DF]">
                        <p className="font-serif text-sm capitalize text-[#EBE7DF]">
                          {payload[0].name}
                        </p>
                        <p className="font-mono text-[11px] text-[#9FA99D]">
                          {payload[0].value} dispatches
                        </p>
                      </div>
                    );
                  }}
                />
                <Legend
                  iconSize={8}
                  layout="vertical"
                  verticalAlign="middle"
                  align="right"
                  wrapperStyle={{ fontSize: "11px" }}
                  formatter={(value: string) => (
                    <span className="capitalize text-[#9FA99D] font-mono text-[11px]">
                      {value}
                    </span>
                  )}
                />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {paiHistory.length > 0 && (
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="pb-2 border-b border-[#333D35]">
            <CardTitle className="font-serif text-lg text-[#EBE7DF]">
              Algorithmic Convergence (PAI vs Threshold)
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={paiHistory}>
                <CartesianGrid
                  strokeDasharray="2 2"
                  stroke="#333D35"
                  opacity={0.6}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "#9FA99D" }}
                  stroke="#333D35"
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#9FA99D" }}
                  stroke="#333D35"
                  domain={[0, 1]}
                />
                <Tooltip content={<CustomTooltip />} />
                <Legend
                  iconSize={8}
                  wrapperStyle={{ fontSize: "11px", color: "#9FA99D" }}
                />
                <Area
                  type="monotone"
                  dataKey="pai"
                  name="PAI Index"
                  stroke="#4E8580"
                  fillOpacity={0.2}
                  fill="#4E8580"
                />
                <Area
                  type="monotone"
                  dataKey="threshold"
                  name="Confidence Gate"
                  stroke="#4A7A8C"
                  fillOpacity={0.12}
                  fill="#4A7A8C"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}

      {/* Collector Leaderboard */}
      <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
        <CardHeader className="pb-3 border-b border-[#333D35]">
          <CardTitle className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
            <Star className="h-4 w-4 text-[#A89874]" />
            Field Collector Performance Rank
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {collectorLeaderboard.length === 0 ? (
            <p className="text-xs text-[#9FA99D] text-center py-6">
              No collector operations recorded for this period.
            </p>
          ) : (
            <div className="space-y-2">
              {collectorLeaderboard.map((collector, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between gap-4 p-3 rounded-sm bg-[#19211B] border border-[#333D35] hover:border-[#9FA99D]/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-7 h-7 rounded-sm flex items-center justify-center text-xs font-mono text-[#EBE7DF] bg-[#161D18] border border-[#333D35]"
                    >
                      {i + 1}
                    </div>
                    <div>
                      <p className="font-medium text-xs text-[#EBE7DF]">{collector.name}</p>
                      <p className="text-[11px] font-mono text-[#9FA99D]">
                        {collector.completedJobs} dispatches resolved
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="flex items-center gap-1">
                        {[...Array(5)].map((_, s) => (
                          <Star
                            key={s}
                            className={`h-3 w-3 ${
                              s < Math.round(collector.avgRating)
                                ? "fill-[#A89874] text-[#A89874]"
                                : "fill-none text-[#333D35]"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[10px] font-mono text-[#9FA99D] mt-0.5">
                        {collector.avgRating > 0
                          ? `${collector.avgRating.toFixed(1)} / 5.0`
                          : "No evaluations"}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] text-[#9FA99D]">
                      avg {collector.avgHours}h
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
