import { createClient } from "@/lib/supabase/server";
import { requireAdminPageClient } from "@/lib/page-auth";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/utils";
import { Trash2, Trophy, Users } from "lucide-react";
import { updateChallengeStatus, deleteChallenge } from "@/app/actions/admin";
import { ChallengeFormDialog } from "@/components/admin/challenge-form-dialog";

export const dynamic = "force-dynamic";

export default async function AdminChallengesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  // Use admin client to fetch all challenges regardless of RLS
  const adminClient = await requireAdminPageClient();

  // Fetch all challenges with participant count
  const { data: challenges, error } = await adminClient
    .from("challenges")
    .select(
      `
            *,
            challenge_participants(count)
        `,
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Fetch challenges error:", error);
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#5B7B54]/60 bg-[#161D18] text-[#5B7B54]">Active</span>;
      case "completed":
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#4A7A8C]/60 bg-[#161D18] text-[#4A7A8C]">Concluded</span>;
      case "cancelled":
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#8A6D7C]/60 bg-[#161D18] text-[#8A6D7C]">Archived</span>;
      default:
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] text-[#9FA99D]">Draft</span>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#333D35]">
        <div>
          <h1 className="font-serif text-3xl text-[#EBE7DF]">
            Community Challenges
          </h1>
          <p className="text-xs text-[#9FA99D] mt-1">
            Neighborhood incentive drives, municipal sorting competitions, and citizen engagement campaigns
          </p>
        </div>
        <ChallengeFormDialog />
      </div>

      {/* Stats Cards */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Total Campaigns</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#EBE7DF]">
              {challenges?.length || 0}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Currently Active</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#5B7B54]">
              {challenges?.filter((c) => c.status === "active").length || 0}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Draft Stage</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#9FA99D]">
              {challenges?.filter((c) => c.status === "draft").length || 0}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Completed</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#4A7A8C]">
              {challenges?.filter((c) => c.status === "completed").length || 0}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Challenges Table */}
      <div className="border border-[#333D35] bg-[#232B25] rounded-sm overflow-hidden">
        <div className="p-4 border-b border-[#333D35] bg-[#19211B]">
          <h3 className="font-serif text-lg text-[#EBE7DF]">Campaign Roster</h3>
          <p className="text-xs text-[#9FA99D]">Active and historical engagement initiatives</p>
        </div>
        <Table>
          <TableHeader className="bg-[#19211B] border-b border-[#333D35]">
            <TableRow className="border-b border-[#333D35] hover:bg-transparent">
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Challenge Name</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Category</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Lifecycle</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Volume Goal</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Bounty</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Cohort</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Timeline</TableHead>
              <TableHead className="text-right text-[#9FA99D] font-mono text-[11px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {challenges?.map((challenge) => (
              <TableRow key={challenge.id} className="border-b border-[#333D35] hover:bg-[#19211B]/60 transition-colors">
                <TableCell className="py-3">
                  <div className="font-medium text-xs text-[#EBE7DF]">{challenge.title}</div>
                  <div className="text-[11px] font-mono text-[#9FA99D] truncate max-w-[200px]">
                    {challenge.description}
                  </div>
                </TableCell>
                <TableCell className="py-3 capitalize text-xs text-[#9FA99D] font-mono">{challenge.type}</TableCell>
                <TableCell className="py-3">
                  {getStatusBadge(challenge.status)}
                </TableCell>
                <TableCell className="py-3 font-mono text-xs text-[#EBE7DF]">{challenge.target_count} units</TableCell>
                <TableCell className="py-3">
                  <span
                    className="inline-flex items-center text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#A89874]/60 bg-[#161D18] text-[#A89874]"
                  >
                    <Trophy className="h-3 w-3 mr-1" />
                    {challenge.reward_points} pts
                  </span>
                </TableCell>
                <TableCell className="py-3">
                  <div className="flex items-center gap-1 text-xs font-mono text-[#EBE7DF]">
                    <Users className="h-3.5 w-3.5 text-[#9FA99D]" />
                    {(challenge.challenge_participants as any)?.[0]?.count || 0}
                  </div>
                </TableCell>
                <TableCell className="py-3 text-[11px] font-mono text-[#9FA99D]">
                  <div>{formatDate(challenge.starts_at)}</div>
                  <div className="text-[10px] text-[#9FA99D]/70">
                    to {formatDate(challenge.ends_at)}
                  </div>
                </TableCell>
                <TableCell className="py-3 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    {challenge.status === "draft" && (
                      <form action={(fd) => void updateChallengeStatus(fd)}>
                        <input
                          type="hidden"
                          name="challengeId"
                          value={challenge.id}
                        />
                        <input type="hidden" name="status" value="active" />
                        <Button
                          size="sm"
                          variant="outline"
                          className="bg-[#161D18] border-[#5B7B54]/60 text-[#5B7B54] hover:bg-[#5B7B54]/20 rounded-sm text-[11px] h-7 px-2"
                        >
                          Activate
                        </Button>
                      </form>
                    )}
                    {challenge.status === "active" && (
                      <form action={(fd) => void updateChallengeStatus(fd)}>
                        <input
                          type="hidden"
                          name="challengeId"
                          value={challenge.id}
                        />
                        <input
                          type="hidden"
                          name="status"
                          value="completed"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          className="bg-[#161D18] border-[#4A7A8C]/60 text-[#4A7A8C] hover:bg-[#4A7A8C]/20 rounded-sm text-[11px] h-7 px-2"
                        >
                          Conclude
                        </Button>
                      </form>
                    )}
                    <form action={(fd) => void deleteChallenge(fd)}>
                      <input
                        type="hidden"
                        name="challengeId"
                        value={challenge.id}
                      />
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-[#9FA99D] hover:text-[#8A6D7C] hover:bg-[#161D18] h-7 w-7 p-0 rounded-sm"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </form>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {(!challenges || challenges.length === 0) && (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center py-8 text-xs text-[#9FA99D]"
                >
                  No challenges configured. Initiate a campaign to activate citizen participation.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
