import { createClient } from "@/lib/supabase/server";
import { requireAdminPageClient } from "@/lib/page-auth";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Award,
  Star,
  Users,
  Zap,
  Trophy,
  Target,
  Flame,
  Shield,
  Crown,
  Medal,
} from "lucide-react";

export const dynamic = "force-dynamic";

// Badge icon mapping
const BADGE_ICONS: Record<string, any> = {
  first_report: Star,
  recycler: Zap,
  community_hero: Trophy,
  streak_master: Flame,
  eco_warrior: Shield,
  neighborhood_champion: Crown,
  collector_star: Medal,
};

export default async function AdminBadgesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  // Use admin client to fetch all badge data
  const adminClient = await requireAdminPageClient();

  // Fetch all badge definitions
  const { data: badges } = await adminClient
    .from("badges")
    .select("*")
    .order("points_reward", { ascending: true });

  // Fetch badge awards count per badge
  const { data: badgeAwards } = await adminClient
    .from("user_badges")
    .select("badge_id");

  // Count awards per badge
  const awardCounts: Record<string, number> = {};
  badgeAwards?.forEach((award: any) => {
    awardCounts[award.badge_id] = (awardCounts[award.badge_id] || 0) + 1;
  });

  // Total unique users with badges
  const { data: uniqueUsers } = await adminClient
    .from("user_badges")
    .select("user_id")
    .limit(1000);

  const uniqueUserCount = new Set(uniqueUsers?.map((u: any) => u.user_id)).size;

  const getTierBadge = (tier: number) => {
    switch (tier) {
      case 5:
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#8A6D7C]/60 bg-[#161D18] text-[#8A6D7C]">Master</span>;
      case 4:
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#4A7A8C]/60 bg-[#161D18] text-[#4A7A8C]">Expert</span>;
      case 3:
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#5B7B54]/60 bg-[#161D18] text-[#5B7B54]">Advanced</span>;
      case 2:
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#A89874]/60 bg-[#161D18] text-[#A89874]">Standard</span>;
      default:
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] text-[#9FA99D]">Entry</span>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#333D35]">
        <h1 className="font-serif text-3xl text-[#EBE7DF]">
          Accreditation & Badges Registry
        </h1>
        <p className="text-xs text-[#9FA99D] mt-1">
          Civic reputation badges, point multipliers, and citizen motivation mechanics
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Distinct Badge Tiers</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#EBE7DF] flex items-center justify-between">
              <span>{badges?.length || 0}</span>
              <Award className="h-4 w-4 text-[#A89874]" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Cumulative Awards</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#EBE7DF] flex items-center justify-between">
              <span>{badgeAwards?.length || 0}</span>
              <Trophy className="h-4 w-4 text-[#5B7B54]" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Accredited Citizens</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#EBE7DF] flex items-center justify-between">
              <span>{uniqueUserCount}</span>
              <Users className="h-4 w-4 text-[#4A7A8C]" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Prime Standard</CardDescription>
            <CardTitle className="font-serif text-xl text-[#EBE7DF] truncate">
              {badges?.[0]?.name || "None"}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Badge Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {badges?.map((badge) => {
          const IconComponent = BADGE_ICONS[badge.slug] || Award;
          const timesAwarded = awardCounts[badge.id] || 0;

          return (
            <Card key={badge.id} className="bg-[#232B25] border-[#333D35] rounded-sm hover:border-[#9FA99D]/40 transition-colors flex flex-col justify-between">
              <CardHeader className="pb-2 border-b border-[#333D35]">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-sm bg-[#161D18] border border-[#333D35] flex items-center justify-center text-[#A89874]">
                      <IconComponent className="h-4 w-4" />
                    </div>
                    <div>
                      <CardTitle className="font-serif text-base text-[#EBE7DF]">{badge.name}</CardTitle>
                      <CardDescription className="text-[10px] font-mono text-[#9FA99D]">
                        {(badge.requirements as any)?.type || "Reputation Requirement"}
                      </CardDescription>
                    </div>
                  </div>
                  {getTierBadge(badge.tier)}
                </div>
              </CardHeader>
              <CardContent className="pt-3">
                <p className="text-xs text-[#9FA99D] mb-3 leading-relaxed">
                  {badge.description}
                </p>
                <div className="flex items-center justify-between text-[11px] font-mono pt-2 border-t border-[#333D35]/50">
                  <div className="flex items-center gap-1 text-[#9FA99D]">
                    <Target className="h-3 w-3 text-[#A89874]" />
                    <span>{badge.points_reward} pts required</span>
                  </div>
                  <div className="flex items-center gap-1 text-[#EBE7DF]">
                    <Users className="h-3 w-3 text-[#5B7B54]" />
                    <span>{timesAwarded} awarded</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Badge Definitions Table */}
      <div className="border border-[#333D35] bg-[#232B25] rounded-sm overflow-hidden">
        <div className="p-4 border-b border-[#333D35] bg-[#19211B]">
          <h3 className="font-serif text-lg text-[#EBE7DF]">Accreditation Matrix</h3>
          <p className="text-xs text-[#9FA99D]">System-level criteria and award thresholds</p>
        </div>
        <Table>
          <TableHeader className="bg-[#19211B] border-b border-[#333D35]">
            <TableRow className="border-b border-[#333D35] hover:bg-transparent">
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Badge Definition</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Category Scope</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Rank Tier</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Threshold Points</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px] text-right">Award Count</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {badges?.map((badge) => (
              <TableRow key={badge.id} className="border-b border-[#333D35] hover:bg-[#19211B]/60 transition-colors">
                <TableCell className="py-3">
                  <div className="flex items-center gap-2">
                    <Award className="h-3.5 w-3.5 text-[#A89874]" />
                    <span className="text-xs font-medium text-[#EBE7DF]">{badge.name}</span>
                  </div>
                </TableCell>
                <TableCell className="py-3 capitalize text-xs text-[#9FA99D] font-mono">
                  {(badge.requirements as any)?.type || "Achievement"}
                </TableCell>
                <TableCell className="py-3">
                  {getTierBadge(badge.tier)}
                </TableCell>
                <TableCell className="py-3 font-mono text-xs text-[#EBE7DF]">{badge.points_reward}</TableCell>
                <TableCell className="py-3 font-mono text-xs text-[#EBE7DF] text-right">{awardCounts[badge.id] || 0}</TableCell>
              </TableRow>
            ))}
            {(!badges || badges.length === 0) && (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center py-8 text-xs text-[#9FA99D]"
                >
                  No badges configured in the system.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
