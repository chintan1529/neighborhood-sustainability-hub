"use client";

import { useState, useMemo } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Warehouse,
  MapPin,
  Clock,
  Phone,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { getCategoryToken } from "@/lib/design-tokens";

interface TransferStation {
  id: string;
  name: string;
  code: string;
  latitude: number;
  longitude: number;
  address_text: string;
  capacity_tons: number;
  current_load_tons: number;
  operating_hours: string;
  waste_types_accepted: string[];
  is_active: boolean;
  contact_phone: string | null;
  notes: string | null;
}

interface RecentReport {
  latitude: number;
  longitude: number;
  confirmed_class: string;
  created_at: string;
}

function haversine(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const STATUS_CONFIG = {
  low: {
    color: "text-[#5B7B54]",
    border: "border-[#5B7B54]/40",
    label: "Optimal Capacity",
    icon: CheckCircle2,
  },
  medium: {
    color: "text-[#A89874]",
    border: "border-[#A89874]/40",
    label: "Moderate Intake",
    icon: TrendingUp,
  },
  high: {
    color: "text-[#8A6D7C]",
    border: "border-[#8A6D7C]/40",
    label: "Near Maximum Limit",
    icon: AlertTriangle,
  },
};

function getLoadStatus(current: number, capacity: number) {
  const pct = (current / capacity) * 100;
  if (pct < 50) return STATUS_CONFIG.low;
  if (pct < 80) return STATUS_CONFIG.medium;
  return STATUS_CONFIG.high;
}

export function TransferStationsClient({
  stations,
  recentReports,
}: {
  stations: TransferStation[];
  recentReports: RecentReport[];
}) {
  const [selectedStation, setSelectedStation] = useState<string | null>(null);

  // Calculate reports served by each station (nearest station assignment)
  const stationMetrics = useMemo(() => {
    const metrics = new Map<
      string,
      {
        reportCount: number;
        estimatedTons: number;
        categories: Record<string, number>;
      }
    >();

    stations.forEach((s) => {
      metrics.set(s.id, { reportCount: 0, estimatedTons: 0, categories: {} });
    });

    recentReports.forEach((report) => {
      let nearest: string | null = null;
      let minDist = Infinity;

      stations.forEach((s) => {
        const d = haversine(
          report.latitude,
          report.longitude,
          s.latitude,
          s.longitude,
        );
        if (d < minDist) {
          minDist = d;
          nearest = s.id;
        }
      });

      if (nearest && metrics.has(nearest)) {
        const m = metrics.get(nearest)!;
        m.reportCount++;
        m.estimatedTons += 0.015; // ~15kg per report avg
        const cat = report.confirmed_class || "mixed";
        m.categories[cat] = (m.categories[cat] || 0) + 1;
      }
    });

    return metrics;
  }, [stations, recentReports]);

  // Summary KPIs
  const totalCapacity = stations.reduce((sum, s) => sum + s.capacity_tons, 0);
  const totalLoad = stations.reduce((sum, s) => sum + s.current_load_tons, 0);
  const activeStations = stations.filter((s) => s.is_active).length;
  const avgUtilization =
    totalCapacity > 0 ? Math.round((totalLoad / totalCapacity) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#333D35]">
        <div>
          <h1 className="font-serif text-3xl text-[#EBE7DF] flex items-center gap-2.5">
            <Warehouse className="h-6 w-6 text-[#A89874]" />
            Municipal Transfer Stations & Depots
          </h1>
          <p className="text-xs text-[#9FA99D] mt-1">
            Intermediate holding yards that optimize multi-leg municipal haulage and aggregate neighborhood streams
          </p>
        </div>
        <span className="text-xs font-mono px-2.5 py-1 rounded-sm border border-[#5B7B54]/50 bg-[#161D18] text-[#5B7B54]">
          {activeStations} of {stations.length} Nodes Active
        </span>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="p-4 space-y-1">
            <p className="font-serif text-2xl text-[#EBE7DF]">{stations.length}</p>
            <p className="text-xs text-[#9FA99D]">Configured Facilities</p>
          </CardContent>
        </Card>

        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="p-4 space-y-1">
            <p className="font-serif text-2xl text-[#EBE7DF]">
              {totalCapacity}
              <span className="text-xs font-mono font-normal text-[#9FA99D] ml-1">
                tons
              </span>
            </p>
            <p className="text-xs text-[#9FA99D]">Cumulative Capacity</p>
          </CardContent>
        </Card>

        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="p-4 space-y-1">
            <p className="font-serif text-2xl text-[#5B7B54]">
              {avgUtilization}%
            </p>
            <p className="text-xs text-[#9FA99D]">Mean Load Utilization</p>
          </CardContent>
        </Card>

        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="p-4 space-y-1">
            <p className="font-serif text-2xl text-[#4A7A8C]">{recentReports.length}</p>
            <p className="text-xs text-[#9FA99D]">7-Day Incident Tonnage</p>
          </CardContent>
        </Card>
      </div>

      {/* Station Cards Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {stations.map((station) => {
          const metrics = stationMetrics.get(station.id);
          const loadPct =
            station.capacity_tons > 0
              ? (station.current_load_tons / station.capacity_tons) * 100
              : 0;
          const status = getLoadStatus(
            station.current_load_tons,
            station.capacity_tons,
          );
          const StatusIcon = status.icon;
          const isSelected = selectedStation === station.id;

          return (
            <Card
              key={station.id}
              className={`bg-[#232B25] border border-[#333D35] rounded-sm cursor-pointer transition-colors ${
                isSelected
                  ? "border-[#9FA99D] bg-[#19211B]"
                  : "hover:border-[#9FA99D]/40"
              } ${!station.is_active ? "opacity-50" : ""}`}
              onClick={() => setSelectedStation(isSelected ? null : station.id)}
            >
              <CardHeader className="p-4 pb-3 border-b border-[#333D35]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="font-serif text-base text-[#EBE7DF] flex items-center gap-2">
                      {station.name}
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-sm border border-[#333D35] bg-[#161D18] text-[#9FA99D]">
                        {station.code}
                      </span>
                    </CardTitle>
                    <CardDescription className="flex items-center gap-1 mt-1 text-[11px] font-mono text-[#9FA99D]">
                      <MapPin className="h-3 w-3 text-[#5B7B54]" />
                      {station.address_text}
                    </CardDescription>
                  </div>
                  <div
                    className={`flex items-center gap-1 px-2 py-0.5 rounded-sm border bg-[#161D18] text-[10px] font-mono shrink-0 ${status.border} ${status.color}`}
                  >
                    <StatusIcon className="h-3 w-3" />
                    {status.label}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="p-4 space-y-3">
                {/* Capacity bar */}
                <div>
                  <div className="flex justify-between text-xs font-mono mb-1.5">
                    <span className="text-[#9FA99D]">
                      Load Utilization
                    </span>
                    <span className="text-[#EBE7DF]">
                      {station.current_load_tons}t / {station.capacity_tons}t
                    </span>
                  </div>
                  <Progress value={loadPct} className="h-1.5 bg-[#161D18]" />
                </div>

                {/* Info row */}
                <div className="flex items-center gap-4 text-xs font-mono text-[#9FA99D]">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {station.operating_hours}
                  </span>
                  {station.contact_phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {station.contact_phone}
                    </span>
                  )}
                </div>

                {/* Accepted waste types */}
                <div className="flex flex-wrap gap-1">
                  {station.waste_types_accepted.map((type) => {
                    const token = getCategoryToken(type);
                    return (
                      <span
                        key={type}
                        className="text-[10px] font-mono px-1.5 py-0.2 rounded-sm border border-[#333D35] bg-[#161D18] flex items-center gap-1"
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: token.color }}
                        />
                        <span className="text-[#9FA99D] capitalize">{token.name}</span>
                      </span>
                    );
                  })}
                </div>

                {/* Expanded metrics */}
                {isSelected && metrics && (
                  <div className="pt-3 border-t border-[#333D35] space-y-2">
                    <p className="text-[10px] font-mono text-[#9FA99D]">
                      7-Day Intermediate Log
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-[#161D18] border border-[#333D35] rounded-sm p-2 text-center">
                        <p className="font-serif text-lg text-[#EBE7DF]">
                          {metrics.reportCount}
                        </p>
                        <p className="text-[10px] font-mono text-[#9FA99D]">
                          Dispatches Handled
                        </p>
                      </div>
                      <div className="bg-[#161D18] border border-[#333D35] rounded-sm p-2 text-center">
                        <p className="font-serif text-lg text-[#EBE7DF]">
                          {metrics.estimatedTons.toFixed(1)}
                          <span className="text-xs font-mono text-[#9FA99D] ml-0.5">t</span>
                        </p>
                        <p className="text-[10px] font-mono text-[#9FA99D]">
                          Throughput Mass
                        </p>
                      </div>
                    </div>
                    {station.notes && (
                      <p className="text-xs text-[#9FA99D] italic mt-1">
                        Notice: {station.notes}
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
