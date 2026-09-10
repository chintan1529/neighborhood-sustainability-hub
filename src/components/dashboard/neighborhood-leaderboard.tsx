"use client";

import { Trophy, TrendingUp, Users, Leaf, Medal } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface NeighborhoodData {
  id: string;
  name: string;
  city: string;
  totalScore: number;
  residents: number;
  verifiedReports: number;
}

interface LeaderboardProps {
  data: NeighborhoodData[];
  userNeighborhoodId?: string | null;
}

export function NeighborhoodLeaderboard({
  data,
  userNeighborhoodId,
}: LeaderboardProps) {
  if (!data || data.length === 0) return null;

  return (
    <Card className="border border-[#333D35] bg-[#232B25] shadow-xl overflow-hidden">
      <CardContent className="p-0">
        <div className="divide-y divide-[#333D35]/50">
          <div className="grid grid-cols-12 gap-4 p-4 text-xs font-medium text-[#9FA99D] bg-[#19211B] border-b border-[#333D35]">
            <div className="col-span-1 text-center">Rank</div>
            <div className="col-span-4 pl-2">Ward / Neighborhood</div>
            <div className="col-span-3 justify-end flex">Civic Impact</div>
            <div className="col-span-2 justify-end flex">Residents</div>
            <div className="col-span-2 justify-end flex pr-4">Reports</div>
          </div>

          {data.map((neighborhood, index) => {
            const isUserNh = neighborhood.id === userNeighborhoodId;
            const isTop3 = index < 3;

            return (
              <div
                key={neighborhood.id}
                className={`grid grid-cols-12 gap-4 p-4 items-center transition-colors hover:bg-[#161D18]/80 ${
                  isUserNh ? "bg-[#161D18] border-l-2 border-[#EBE7DF]" : ""
                }`}
              >
                {/* Rank */}
                <div className="col-span-1 flex justify-center">
                  {index === 0 ? (
                    <div className="w-7 h-7 rounded bg-[#A89874]/20 border border-[#A89874]/40 flex items-center justify-center">
                      <Trophy className="w-3.5 h-3.5 text-[#A89874]" />
                    </div>
                  ) : index === 1 ? (
                    <div className="w-7 h-7 rounded bg-[#889098]/20 border border-[#889098]/40 flex items-center justify-center">
                      <Medal className="w-3.5 h-3.5 text-[#889098]" />
                    </div>
                  ) : index === 2 ? (
                    <div className="w-7 h-7 rounded bg-[#987352]/20 border border-[#987352]/40 flex items-center justify-center">
                      <Medal className="w-3.5 h-3.5 text-[#987352]" />
                    </div>
                  ) : (
                    <div className="w-7 h-7 flex items-center justify-center font-serif text-sm text-[#9FA99D]">
                      {index + 1}
                    </div>
                  )}
                </div>

                {/* Neighborhood Name */}
                <div className="col-span-4 pl-2 flex flex-col justify-center">
                  <div className="flex items-center gap-2">
                    <p
                      className={`text-sm font-medium ${
                        isUserNh ? "text-[#EBE7DF]" : isTop3 ? "text-[#EBE7DF]" : "text-[#9FA99D]"
                      }`}
                    >
                      {neighborhood.name}
                    </p>
                    {isUserNh && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#232B25] border border-[#333D35] text-[#EBE7DF]">
                        Your Ward
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#9FA99D]">
                    {neighborhood.city}
                  </p>
                </div>

                {/* Impact Score */}
                <div className="col-span-3 text-right font-serif text-base text-[#EBE7DF] tracking-tight flex items-center justify-end gap-1.5 tabular-nums">
                  <TrendingUp
                    className="w-3.5 h-3.5 text-[#5B7B54]"
                  />
                  <span>
                    {neighborhood.totalScore.toLocaleString()}
                  </span>
                </div>

                {/* Residents */}
                <div className="col-span-2 text-right text-xs text-[#9FA99D] flex items-center justify-end gap-1 tabular-nums">
                  <Users className="w-3.5 h-3.5 opacity-50" />
                  {neighborhood.residents}
                </div>

                {/* Verified Reports */}
                <div className="col-span-2 text-right pr-4 text-sm text-muted-foreground flex items-center justify-end gap-1">
                  <Leaf className="w-3.5 h-3.5 opacity-50" />
                  {neighborhood.verifiedReports}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
