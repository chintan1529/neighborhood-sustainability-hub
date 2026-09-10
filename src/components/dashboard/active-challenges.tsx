import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Trophy, Target } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface ActiveChallengesProps {
  challenges: any[];
}

export function ActiveChallenges({ challenges }: ActiveChallengesProps) {
  return (
    <Card className="col-span-1 bg-[#232B25] border-[#333D35]">
      <CardHeader className="flex flex-row items-center justify-between pb-3 border-b border-[#333D35]">
        <div className="flex items-center gap-2.5">
          <Trophy className="h-4 w-4 text-[#9FA99D]" />
          <div>
            <CardTitle className="text-lg font-serif font-normal text-[#EBE7DF]">Active Challenges</CardTitle>
            <p className="text-xs text-[#9FA99D] mt-0.5">
              Earn bonus points
            </p>
          </div>
        </div>
        <Button asChild variant="ghost" size="sm" className="text-xs text-[#9FA99D] hover:text-[#EBE7DF] hover:bg-[#161D18]">
          <Link href="/resident/challenges">
            View All
          </Link>
        </Button>
      </CardHeader>

      <CardContent className="pt-4">
        <div className="space-y-2.5">
          {challenges.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <div className="w-10 h-10 rounded-sm bg-[#161D18] border border-[#333D35] flex items-center justify-center mb-3">
                <Target className="h-4 w-4 text-[#9FA99D]" />
              </div>
              <p className="font-medium text-sm text-[#EBE7DF] mb-1">
                No active challenges
              </p>
              <p className="text-xs text-[#9FA99D] max-w-[200px]">
                Check back soon for new sustainability challenges!
              </p>
            </div>
          ) : (
            challenges.map((challenge) => {
              const participation = challenge.participation;
              const progress = participation
                ? Math.min(
                    (participation.current_count / challenge.target_count) *
                      100,
                    100,
                  )
                : 0;
              const isCompleted = progress >= 100;

              return (
                <div
                  key={challenge.id}
                  className="rounded-sm border border-[#333D35] bg-[#161D18] p-3 hover:border-[#9FA99D]/40 transition-colors"
                >
                  {/* Challenge header */}
                  <div className="flex items-start justify-between gap-3 mb-2.5">
                    <div className="flex-1 min-w-0">
                      <h4 className="font-medium text-sm text-[#EBE7DF] truncate">
                        {challenge.title}
                      </h4>
                      <span className="text-xs text-[#9FA99D]">
                        Ends {formatDate(challenge.ends_at)}
                      </span>
                    </div>
                    <Badge variant="secondary" className="text-[11px] bg-[#232B25] text-[#EBE7DF] border border-[#333D35]">
                      {challenge.reward_points} pts
                    </Badge>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1">
                    <div className="h-1.5 rounded-full bg-[#232B25] border border-[#333D35]/50 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${
                          isCompleted
                            ? "bg-[#5B7B54]"
                            : "bg-[#4A7A8C]"
                        }`}
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[#9FA99D] tabular-nums">
                        {participation?.current_count || 0} / {challenge.target_count}
                      </span>
                      <span
                        className={`font-medium tabular-nums ${isCompleted ? "text-[#5B7B54]" : "text-[#9FA99D]"}`}
                      >
                        {Math.round(progress)}%
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}
