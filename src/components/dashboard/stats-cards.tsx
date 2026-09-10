import { Card, CardContent } from "@/components/ui/card";
import { Trophy, Flame, FileText, Medal } from "lucide-react";
import { formatPoints } from "@/lib/utils";

interface StatsCardsProps {
  stats: {
    totalPoints: number;
    currentStreak: number;
    reportsCount: number;
    rank: number;
  };
}

const statConfig = [
  {
    key: "totalPoints",
    label: "Total Points",
    icon: Trophy,
    format: (v: number) => formatPoints(v),
  },
  {
    key: "currentStreak",
    label: "Current Streak",
    icon: Flame,
    format: (v: number) => `${v}`,
    suffix: "days",
  },
  {
    key: "reportsCount",
    label: "Reports Filed",
    icon: FileText,
    format: (v: number) => String(v),
  },
  {
    key: "rank",
    label: "Neighborhood Rank",
    icon: Medal,
    format: (v: number) => `#${v}`,
  },
] as const;

export function StatsCards({ stats }: StatsCardsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {statConfig.map((config) => {
        const Icon = config.icon;
        const value = stats[config.key];
        return (
          <Card key={config.key} className="card-hover bg-[#232B25] border-[#333D35] text-[#EBE7DF]">
            <CardContent className="pt-5 pb-5">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-medium text-[#9FA99D]">
                  {config.label}
                </p>
                <div className="w-8 h-8 rounded bg-[#161D18] border border-[#333D35] flex items-center justify-center">
                  <Icon className="h-4 w-4 text-[#EBE7DF]" />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-3xl tracking-tight tabular-nums text-[#EBE7DF]">
                  {config.format(value)}
                </span>
                {"suffix" in config && (
                  <span className="text-xs text-[#9FA99D]">
                    {config.suffix}
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
