import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, MapPin, Shield } from "lucide-react";
import Link from "next/link";

interface RiskZoneItem {
  zone_id: string;
  risk_score: number;
  risk_level: string;
  report_count: number;
  unresolved_count: number;
  dominant_category: string | null;
}

const RISK_LABELS: Record<string, { label: string; dot: string }> = {
  critical: { label: "Critical", dot: "bg-red-400" },
  high: { label: "High", dot: "bg-[#A89874]" },
  medium: { label: "Medium", dot: "bg-[#889098]" },
  low: { label: "Low", dot: "bg-[#5B7B54]" },
};

interface RiskZonesWidgetProps {
  zones: RiskZoneItem[];
  showViewAll?: boolean;
  viewAllHref?: string;
  role?: "admin" | "collector";
}

export function RiskZonesWidget({
  zones,
  showViewAll = true,
  viewAllHref = "/admin/intelligence",
  role = "admin",
}: RiskZonesWidgetProps) {
  if (zones.length === 0) {
    return (
      <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
        <CardHeader className="pb-2 border-b border-[#333D35]/50">
          <CardTitle className="font-serif text-lg font-normal text-[#EBE7DF] flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#9FA99D]" />
            Risk Zones
          </CardTitle>
        </CardHeader>
        <CardContent className="text-center py-8">
          <div className="w-10 h-10 rounded-sm bg-[#161D18] border border-[#333D35] flex items-center justify-center mx-auto mb-2">
            <Shield className="w-4 h-4 text-[#5B7B54]" />
          </div>
          <p className="text-sm font-medium text-[#EBE7DF]">All Clear</p>
          <p className="text-xs text-[#9FA99D] mt-1">
            No high-risk zones currently reported in your sector.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
      <CardHeader className="pb-3 border-b border-[#333D35]/50">
        <div className="flex justify-between items-center">
          <CardTitle className="font-serif text-lg font-normal text-[#EBE7DF] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#9FA99D]" />
            {role === "collector" ? "Priority Zones" : "Risk Alerts"}
          </CardTitle>
          {showViewAll && (
            <Link
              href={viewAllHref}
              className="text-xs text-[#9FA99D] hover:text-[#EBE7DF] transition-colors"
            >
              View All
            </Link>
          )}
        </div>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="space-y-2">
          {zones.slice(0, 3).map((zone) => {
            const config = RISK_LABELS[zone.risk_level] || RISK_LABELS.low;
            return (
              <div
                key={zone.zone_id}
                className="flex items-center gap-3 p-3 rounded-sm border border-[#333D35] bg-[#161D18] hover:border-[#9FA99D]/40 transition-colors"
              >
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  <div className={`w-2 h-2 rounded-full ${config.dot} shrink-0`} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="text-sm font-medium text-[#EBE7DF] truncate">
                        Zone {zone.zone_id}
                      </p>
                      <span className="text-[10px] font-mono px-1.5 py-0 rounded-sm border border-[#333D35] bg-[#232B25] text-[#9FA99D]">
                        {config.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#9FA99D] font-mono">
                      <span>{zone.report_count} reports</span>
                      <span className="text-[#333D35]">·</span>
                      <span>{zone.unresolved_count} unresolved</span>
                      {zone.dominant_category && (
                        <>
                          <span className="text-[#333D35]">·</span>
                          <span className="capitalize">
                            {zone.dominant_category}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {role === "collector" && (
                  <Link
                    href="/collector/map"
                    className="text-xs text-[#9FA99D] hover:text-[#EBE7DF] flex items-center gap-1 shrink-0 transition-colors"
                  >
                    <MapPin className="w-3 h-3" /> Map
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
