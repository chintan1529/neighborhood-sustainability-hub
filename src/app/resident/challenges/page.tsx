import { createClient } from "@/lib/supabase/server";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trophy, Calendar, Users } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { joinChallenge } from "@/app/actions/challenges";

// Force dynamic rendering to always show fresh participation data
export const dynamic = "force-dynamic";

export default async function ChallengesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  // Fetch active challenges
  const { data: challenges, error: challengesError } = await supabase
    .from("challenges")
    .select("*")
    .eq("status", "active");

  if (challengesError) {
    console.error("Challenges fetch error:", challengesError);
  }

  // Fetch user participation
  let participations: any[] = [];
  if (challenges && challenges.length > 0) {
    const challengeIds = challenges.map((c) => c.id);
    console.log(
      "Fetching participations for user:",
      user.id,
      "challenges:",
      challengeIds,
    );

    const { data: p, error: pError } = await supabase
      .from("challenge_participants")
      .select("*")
      .eq("user_id", user.id)
      .in("challenge_id", challengeIds);

    if (pError) {
      console.error("Participations fetch error:", pError);
    }
    console.log("Participations found:", p);
    participations = p || [];
  }

  return (
    <div className="space-y-6">
      <div className="pb-2 border-b border-[#333D35]/50">
        <h1 className="font-serif text-3xl font-normal tracking-tight text-[#EBE7DF]">Challenges</h1>
        <p className="text-sm text-[#9FA99D] mt-1">
          Join community challenges to earn verification points and regional milestones.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {challenges?.map((challenge) => {
          const participation = participations.find(
            (p) => p.challenge_id === challenge.id,
          );
          const isEnrolled = !!participation;
          const progress = participation
            ? Math.min(
                (participation.current_count / challenge.target_count) * 100,
                100,
              )
            : 0;

          return (
            <Card key={challenge.id} className="flex flex-col bg-[#232B25] border-[#333D35] rounded-sm">
              <CardHeader className="border-b border-[#333D35]/50 pb-4">
                <div className="flex justify-between items-start">
                  <CardTitle className="font-serif text-xl font-normal text-[#EBE7DF]">{challenge.title}</CardTitle>
                  <span
                    className="flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-sm border border-[#A89874]/40 bg-[#161D18] text-[#A89874]"
                  >
                    <Trophy className="h-3 w-3" />
                    {challenge.reward_points} pts
                  </span>
                </div>
                <CardDescription className="line-clamp-2 text-xs text-[#9FA99D] mt-2">
                  {challenge.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1 space-y-4 pt-4">
                <div className="space-y-2 text-xs text-[#9FA99D]">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-[#9FA99D]" />
                    <span>Ends {formatDate(challenge.ends_at)}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="h-3.5 w-3.5 text-[#9FA99D]" />
                    <span>
                      {challenge.neighborhood_id
                        ? "Neighborhood Exclusive"
                        : "Global Challenge"}
                    </span>
                  </div>
                </div>

                {isEnrolled && (
                  <div className="space-y-1.5 pt-2">
                    <div className="flex justify-between text-xs font-mono text-[#EBE7DF]">
                      <span>Progress</span>
                      <span>{Math.round(progress)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#161D18] border border-[#333D35]/50 overflow-hidden">
                      <div
                        className="h-full bg-[#5B7B54] transition-all duration-300"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[#9FA99D] text-center pt-1 font-mono">
                      {participation.current_count} of {challenge.target_count}{" "}
                      items reported
                    </p>
                  </div>
                )}
              </CardContent>
              <CardFooter className="pt-0 border-t border-[#333D35]/50 pt-4">
                {isEnrolled ? (
                  <Button className="w-full bg-[#161D18] text-[#9FA99D] border border-[#333D35] rounded-sm hover:bg-[#161D18]" variant="secondary" disabled>
                    {progress >= 100 ? "Completed" : "Enrolled"}
                  </Button>
                ) : (
                  <form
                    action={(fd) => void joinChallenge(fd)}
                    className="w-full"
                  >
                    <input
                      type="hidden"
                      name="challengeId"
                      value={challenge.id}
                    />
                    <Button type="submit" className="w-full bg-[#EBE7DF] text-[#161D18] hover:bg-[#EBE7DF]/90 font-medium rounded-sm shadow-none">
                      Join Challenge
                    </Button>
                  </form>
                )}
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
