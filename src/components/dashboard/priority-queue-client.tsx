"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Clock,
  AlertTriangle,
  Filter,
  MapPin,
  RefreshCw,
  Zap,
  Timer,
  Activity,
  ChevronRight,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { WASTE_CATEGORIES } from "@/lib/constants";
import {
  type PriorityTier,
  getTierLabel,
} from "@/lib/priority-engine";

interface PriorityReport {
  id: string;
  status: string;
  predicted_class: string | null;
  confirmed_class: string | null;
  address_text: string | null;
  quantity_estimate: string | null;
  created_at: string;
  notes: string | null;
  priority: {
    score: number;
    tier: PriorityTier;
    color: string;
    bgColor: string;
    borderColor: string;
    darkBgColor: string;
    darkBorderColor: string;
    icon: string;
    reasons: string[];
    slaStatus: string;
    hoursRemaining: number;
    breakdown: {
      wasteTypeScore: number;
      ageScore: number;
      quantityScore: number;
      densityScore: number;
      confidenceScore: number;
    };
  };
}

interface PrioritySummary {
  total: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
}

const TIER_FILTERS: { value: string; label: string; color: string }[] = [
  { value: "all", label: "All", color: "text-foreground" },
  { value: "critical", label: "Critical", color: "text-red-600" },
  { value: "high", label: "High", color: "text-amber-600" },
  { value: "medium", label: "Medium", color: "text-blue-600" },
  { value: "low", label: "Low", color: "text-emerald-600" },
];

export default function PriorityQueueClient() {
  const [reports, setReports] = useState<PriorityReport[]>([]);
  const [summary, setSummary] = useState<PrioritySummary>({
    total: 0,
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  });
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchPriorities = useCallback(async () => {
    setLoading(true);
    try {
      const tierParam = filter !== "all" ? `&tier=${filter}` : "";
      const res = await fetch(`/api/waste-priority?status=pending${tierParam}`);
      const data = await res.json();
      if (data.success) {
        setReports(data.reports);
        setSummary(data.summary);
      }
    } catch (err) {
      console.error("Failed to fetch priorities:", err);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchPriorities();
  }, [fetchPriorities]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#333D35] pb-4">
        <div>
          <h2 className="font-serif text-2xl text-[#EBE7DF]">
            Dynamic Dispatch Ranking
          </h2>
          <p className="text-xs text-[#9FA99D] mt-0.5">
            Algorithmic score ordering combining degradation half-life and logistical density
          </p>
        </div>
        <button
          onClick={fetchPriorities}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#9FA99D] border border-[#333D35] hover:text-[#EBE7DF] hover:border-[#EBE7DF]/40 transition-colors"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {[
          {
            label: "Total Queue",
            count: summary.total,
            icon: Activity,
          },
          {
            label: "Critical (SLA <2h)",
            count: summary.critical,
            icon: AlertTriangle,
          },
          {
            label: "High Urgency",
            count: summary.high,
            icon: Zap,
          },
          {
            label: "Standard",
            count: summary.medium,
            icon: Clock,
          },
          {
            label: "Low",
            count: summary.low,
            icon: Timer,
          },
        ].map(({ label, count, icon: Icon }) => (
          <div
            key={label}
            className="p-3.5 bg-[#161D18] border border-[#333D35] flex items-center justify-between"
          >
            <div>
              <p className="text-[11px] text-[#9FA99D]">{label}</p>
              <p className="font-serif text-2xl text-[#EBE7DF] mt-1 font-mono font-normal">
                {count}
              </p>
            </div>
            <Icon className="h-4 w-4 text-[#9FA99D]" />
          </div>
        ))}
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-[#333D35] pb-3">
        <Filter className="h-3.5 w-3.5 text-[#9FA99D]" />
        {TIER_FILTERS.map((t) => (
          <button
            key={t.value}
            onClick={() => setFilter(t.value)}
            className={`px-3 py-1 text-xs font-mono transition-colors border ${
              filter === t.value
                ? "bg-[#EBE7DF] text-[#161D18] border-[#EBE7DF]"
                : "text-[#9FA99D] border-[#333D35] hover:text-[#EBE7DF]"
            }`}
          >
            {t.label}
            {t.value !== "all" && (
              <span className="ml-1.5 opacity-60">
                (
                {t.value === "critical"
                  ? summary.critical
                  : t.value === "high"
                    ? summary.high
                    : t.value === "medium"
                      ? summary.medium
                      : summary.low}
                )
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Report List */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 bg-[#161D18] border border-[#333D35] animate-pulse" />
          ))}
        </div>
      ) : reports.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-[#333D35]">
          <Activity className="h-8 w-8 text-[#9FA99D] mx-auto mb-2 opacity-50" />
          <p className="font-serif text-base text-[#EBE7DF]">No Pending Dispatches</p>
          <p className="text-xs text-[#9FA99D] mt-1">
            {filter !== "all"
              ? `No ${filter} priority assignments in this queue.`
              : "All collection tickets are currently resolved or assigned."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => {
            const wasteType =
              report.confirmed_class || report.predicted_class || "mixed";
            const cat =
              WASTE_CATEGORIES[wasteType as keyof typeof WASTE_CATEGORIES];
            const p = report.priority;
            const isExpanded = expandedId === report.id;

            return (
              <div
                key={report.id}
                className="bg-[#161D18] border border-[#333D35] p-4 cursor-pointer hover:border-[#EBE7DF]/40 transition-colors"
                onClick={() => setExpandedId(isExpanded ? null : report.id)}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="min-w-0 flex-1">
                      {/* Title row */}
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-serif text-base text-[#EBE7DF] capitalize">
                          {cat?.label || wasteType} Stream
                        </span>
                        <span className="text-[10px] font-mono px-2 py-0.5 border border-[#333D35] text-[#9FA99D]">
                          {getTierLabel(p.tier)}
                        </span>
                        {p.slaStatus !== "safe" && (
                          <span className="text-[10px] font-mono px-2 py-0.5 border border-[#8A6D7C] text-[#8A6D7C] bg-[#8A6D7C]/10 flex items-center gap-1">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            {p.slaStatus === "breached"
                              ? "SLA Breached"
                              : `${p.hoursRemaining}h remaining`}
                          </span>
                        )}
                      </div>

                      {/* Address */}
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <MapPin className="h-3 w-3 text-[#9FA99D] flex-shrink-0" />
                        <p className="text-xs text-[#9FA99D] truncate">
                          {report.address_text || "Unspecified pickup location"}
                        </p>
                      </div>

                      {/* Priority score bar */}
                      <div className="mt-2.5 flex items-center gap-3">
                        <div className="flex-1 h-1 bg-[#232B25] max-w-[180px]">
                          <div
                            className="h-full bg-[#EBE7DF]"
                            style={{ width: `${p.score}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-mono text-[#9FA99D]">
                          Score: {p.score}/100
                        </span>
                      </div>

                      {/* Expanded: breakdown + reasons */}
                      {isExpanded && (
                        <div className="mt-4 pt-3 border-t border-[#333D35] space-y-3">
                          <div className="grid grid-cols-5 gap-2 bg-[#232B25] p-2.5 border border-[#333D35]">
                            {[
                              { label: "Stream", val: p.breakdown.wasteTypeScore },
                              { label: "Decay", val: p.breakdown.ageScore },
                              { label: "Volume", val: p.breakdown.quantityScore },
                              { label: "Density", val: p.breakdown.densityScore },
                              { label: "Confidence", val: p.breakdown.confidenceScore },
                            ].map((f) => (
                              <div key={f.label} className="text-center">
                                <div className="text-[10px] text-[#9FA99D]">{f.label}</div>
                                <div className="text-xs font-mono text-[#EBE7DF] mt-0.5 font-bold">
                                  {f.val}
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {p.reasons.map((r, i) => (
                              <span
                                key={i}
                                className="text-[10px] px-2 py-0.5 border border-[#333D35] bg-[#232B25] text-[#9FA99D]"
                              >
                                {r}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right side: time + chevron */}
                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <span className="text-[10px] font-mono text-[#9FA99D]">
                      {formatDate(report.created_at)}
                    </span>
                    <ChevronRight
                      className={`h-4 w-4 text-[#9FA99D] transition-transform ${isExpanded ? "rotate-90" : ""}`}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
