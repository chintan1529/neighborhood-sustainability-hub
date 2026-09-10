import { createClient } from "@/lib/supabase/server";
import { NeighborhoodLeaderboard } from "@/components/dashboard/neighborhood-leaderboard";

export const dynamic = "force-dynamic";

export default async function NeighborhoodsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  // Fetch user's profile to find their neighborhood
  const { data: profile } = await supabase
    .from("profiles")
    .select("neighborhood_id, total_points")
    .eq("id", user.id)
    .single();

  // Fetch all active neighborhoods
  const { data: neighborhoods } = await supabase
    .from("neighborhoods")
    .select("id, name, city");

  const nhMap = new Map(
    neighborhoods?.map((n) => [
      n.id,
      { ...n, totalScore: 0, residents: 0, verifiedReports: 0 },
    ]),
  );

  // Fetch profile stats
  const { data: profiles } = await supabase
    .from("profiles")
    .select("neighborhood_id, total_points, reports_count")
    .eq("role", "resident");

  (profiles || []).forEach((p) => {
    if (p.neighborhood_id && nhMap.has(p.neighborhood_id)) {
      const nh = nhMap.get(p.neighborhood_id)!;
      nh.residents += 1;
      nh.totalScore += p.total_points || 0;
      nh.verifiedReports += p.reports_count || 0;
    }
  });

  const leaderboardRaw = Array.from(nhMap.values()).map((nh) => ({
    ...nh,
    avgScorePerResident:
      nh.residents > 0 ? Math.round(nh.totalScore / nh.residents) : 0,
  })).sort((a, b) => b.totalScore - a.totalScore);

  const userWardIndex = profile?.neighborhood_id
    ? leaderboardRaw.findIndex((n) => n.id === profile.neighborhood_id)
    : -1;
  const myNeighborhoodRank = userWardIndex >= 0 ? userWardIndex + 1 : null;
  const myNeighborhood =
    userWardIndex >= 0 ? leaderboardRaw[userWardIndex] : null;

  return (
    <div className="space-y-8">
      <div className="border-b border-[#333D35] pb-6">
        <h2 className="font-serif text-3xl sm:text-4xl text-[#EBE7DF] tracking-tight">
          Ward Stewardship Leaderboard
        </h2>
        <p className="text-sm text-[#9FA99D] mt-1.5">
          Civic waste diversion rankings and verified pickup density across urban districts
        </p>
      </div>

      {myNeighborhood && myNeighborhoodRank && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#232B25] border border-[#333D35] p-6 text-[#EBE7DF]">
            <p className="text-xs font-medium text-[#9FA99D] mb-2">
              Your Ward Rank
            </p>
            <div className="flex items-baseline gap-2">
              <p className="font-serif text-5xl font-normal text-[#EBE7DF]">#{myNeighborhoodRank}</p>
              <p className="text-sm text-[#9FA99D]">
                of {leaderboardRaw.length} wards
              </p>
            </div>
            <p className="mt-4 text-sm text-[#EBE7DF] font-medium border-t border-[#333D35] pt-3">
              {myNeighborhood.name}, {myNeighborhood.city}
            </p>
          </div>

          <div className="bg-[#232B25] border border-[#333D35] p-6 text-[#EBE7DF]">
            <p className="text-xs font-medium text-[#9FA99D] mb-2">
              Total Impact Score
            </p>
            <p className="font-serif text-4xl font-normal text-[#EBE7DF] tabular-nums">
              {myNeighborhood.totalScore.toLocaleString()}
            </p>
            <p className="mt-4 text-xs text-[#9FA99D] border-t border-[#333D35] pt-3">
              Combined points from {myNeighborhood.residents} active residents
            </p>
          </div>

          <div className="bg-[#232B25] border border-[#333D35] p-6 text-[#EBE7DF]">
            <p className="text-xs font-medium text-[#9FA99D] mb-2">
              Verified Ward Pickups
            </p>
            <p className="font-serif text-4xl font-normal text-[#EBE7DF] tabular-nums">
              {myNeighborhood.verifiedReports.toLocaleString()}
            </p>
            <p className="mt-4 text-xs text-[#9FA99D] border-t border-[#333D35] pt-3">
              Cleanups logged and verified at dry collection centres
            </p>
          </div>
        </div>
      )}

      <NeighborhoodLeaderboard
        data={leaderboardRaw}
        userNeighborhoodId={profile?.neighborhood_id}
      />
    </div>
  );
}
