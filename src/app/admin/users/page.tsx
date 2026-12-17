import { createClient } from "@/lib/supabase/server";
import { requireAdminPageClient } from "@/lib/page-auth";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatDate, getInitials } from "@/lib/utils";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Users, UserCheck, Shield, Truck } from "lucide-react";
import Link from "next/link";
import { updateUserProfile } from "@/app/actions/admin";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  // Use admin client to fetch all profiles
  const adminClient = await requireAdminPageClient();

  const { data: profiles, error } = await adminClient
    .from("profiles")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Fetch profiles error:", error);
  }

  // Calculate stats
  const totalUsers = profiles?.length || 0;
  const residents = profiles?.filter((p) => p.role === "resident").length || 0;
  const collectors =
    profiles?.filter((p) => p.role === "collector").length || 0;
  const admins = profiles?.filter((p) => p.role === "admin").length || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#333D35]">
        <div>
          <h1 className="font-serif text-3xl text-[#EBE7DF]">
            Identity & Access Roster
          </h1>
          <p className="text-xs text-[#9FA99D] mt-1">
            Global account registry, RBAC role assignments, and citizen participation metrics
          </p>
        </div>
        <Link href="/admin/export">
          <Button
            variant="outline"
            className="bg-[#232B25] border-[#333D35] text-[#EBE7DF] hover:bg-[#19211B] rounded-sm text-xs h-9 px-4"
          >
            Export Ledger CSV
          </Button>
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Total Registered</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#EBE7DF] flex items-center justify-between">
              <span>{totalUsers}</span>
              <Users className="h-4 w-4 text-[#4A7A8C]" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Neighborhood Residents</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#EBE7DF] flex items-center justify-between">
              <span>{residents}</span>
              <UserCheck className="h-4 w-4 text-[#5B7B54]" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Certified Collectors</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#EBE7DF] flex items-center justify-between">
              <span>{collectors}</span>
              <Truck className="h-4 w-4 text-[#A89874]" />
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Platform Controllers</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#EBE7DF] flex items-center justify-between">
              <span>{admins}</span>
              <Shield className="h-4 w-4 text-[#8A6D7C]" />
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="rounded-sm border border-[#333D35] bg-[#232B25] overflow-hidden">
        <Table>
          <TableHeader className="bg-[#19211B] border-b border-[#333D35]">
            <TableRow className="border-b border-[#333D35] hover:bg-transparent">
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">User Identity</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Assigned Role</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Reputation Pts</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Dispatches</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Enrolled Date</TableHead>
              <TableHead className="text-right text-[#9FA99D] font-mono text-[11px]">Role Governance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {profiles?.map((profile: any) => {
              const roleColor =
                profile.role === "admin"
                  ? "border-[#8A6D7C]/50 text-[#EBE7DF] bg-[#161D18]"
                  : profile.role === "collector"
                    ? "border-[#4A7A8C]/50 text-[#4A7A8C] bg-[#161D18]"
                    : profile.role === "recycler"
                      ? "border-[#A89874]/50 text-[#A89874] bg-[#161D18]"
                      : "border-[#5B7B54]/50 text-[#5B7B54] bg-[#161D18]";

              return (
                <TableRow key={profile.id} className="border-b border-[#333D35] hover:bg-[#19211B]/60 transition-colors">
                  <TableCell className="py-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8 rounded-sm border border-[#333D35]">
                        <AvatarImage src={profile.avatar_url || ""} />
                        <AvatarFallback className="bg-[#161D18] text-[#EBE7DF] text-xs rounded-sm font-mono">
                          {getInitials(profile.full_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col">
                        <span className="text-xs font-medium text-[#EBE7DF]">
                          {profile.full_name || "Anonymous Member"}
                        </span>
                        <span className="text-[10px] font-mono text-[#9FA99D] truncate max-w-[150px]">
                          {profile.id.substring(0, 8)}...
                        </span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="py-3">
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded-sm border uppercase tracking-wider ${roleColor}`}>
                      {profile.role}
                    </span>
                  </TableCell>
                  <TableCell className="py-3 font-mono text-xs text-[#EBE7DF]">
                    {profile.total_points || 0}
                  </TableCell>
                  <TableCell className="py-3 font-mono text-xs text-[#EBE7DF]">
                    {profile.reports_count || 0}
                  </TableCell>
                  <TableCell className="py-3 font-mono text-xs text-[#9FA99D]">
                    {formatDate(profile.created_at)}
                  </TableCell>
                  <TableCell className="py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      {/* Role Change Buttons */}
                      {profile.role !== "admin" && (
                        <>
                          {profile.role !== "resident" && (
                            <form action={(fd) => void updateUserProfile(fd)}>
                              <input
                                type="hidden"
                                name="userId"
                                value={profile.id}
                              />
                              <input type="hidden" name="role" value="resident" />
                              <Button
                                variant="outline"
                                size="sm"
                                type="submit"
                                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] hover:bg-[#19211B] text-[11px] h-7 px-2.5 rounded-sm"
                              >
                                Assign Resident
                              </Button>
                            </form>
                          )}
                          {profile.role !== "collector" && (
                            <form action={(fd) => void updateUserProfile(fd)}>
                              <input
                                type="hidden"
                                name="userId"
                                value={profile.id}
                              />
                              <input
                                type="hidden"
                                name="role"
                                value="collector"
                              />
                              <Button
                                variant="outline"
                                size="sm"
                                type="submit"
                                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] hover:bg-[#19211B] text-[11px] h-7 px-2.5 rounded-sm"
                              >
                                Assign Collector
                              </Button>
                            </form>
                          )}
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {(!profiles || profiles.length === 0) && (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="text-center py-8 text-xs text-[#9FA99D]"
                >
                  No user identities recorded.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
