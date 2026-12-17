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
import { Trash2, Users, Award } from "lucide-react";
import { updateWorkshopStatus, deleteWorkshop } from "@/app/actions/admin";
import { WorkshopFormDialog } from "@/components/admin/workshop-form-dialog";

export const dynamic = "force-dynamic";

export default async function AdminWorkshopsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const adminClient = await requireAdminPageClient();

  // Fetch all workshops
  const { data: workshops, error } = await adminClient
    .from("workshops")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Fetch workshops error:", error);
  }

  // Fetch registration counts per workshop
  const { data: registrations } = await adminClient
    .from("workshop_registrations")
    .select("workshop_id, status")
    .eq("status", "registered");

  const regCountMap: Record<string, number> = {};
  registrations?.forEach((r: any) => {
    regCountMap[r.workshop_id] = (regCountMap[r.workshop_id] || 0) + 1;
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "upcoming":
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#4A7A8C]/60 bg-[#161D18] text-[#4A7A8C]">Scheduled</span>;
      case "ongoing":
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#5B7B54]/60 bg-[#161D18] text-[#5B7B54]">In Session</span>;
      case "completed":
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#A89874]/60 bg-[#161D18] text-[#A89874]">Concluded</span>;
      case "cancelled":
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#8A6D7C]/60 bg-[#161D18] text-[#8A6D7C]">Cancelled</span>;
      default:
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] text-[#9FA99D]">Draft</span>;
    }
  };

  const workshopList = (workshops as any[]) || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#333D35]">
        <div>
          <h1 className="font-serif text-3xl text-[#EBE7DF]">
            Educational Clinics & Outreach
          </h1>
          <p className="text-xs text-[#9FA99D] mt-1">
            Program civic upcycling workshops, zero-waste seminars, and community training programs
          </p>
        </div>
        <WorkshopFormDialog />
      </div>

      {/* Stats Cards */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-5">
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Total Sessions</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#EBE7DF]">{workshopList.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Scheduled</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#4A7A8C]">
              {workshopList.filter((w: any) => w.status === "upcoming").length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">In Session</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#5B7B54]">
              {workshopList.filter((w: any) => w.status === "ongoing").length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Concluded</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#A89874]">
              {workshopList.filter((w: any) => w.status === "completed").length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="p-4 space-y-1">
            <CardDescription className="text-xs text-[#9FA99D]">Withdrawn</CardDescription>
            <CardTitle className="font-serif text-2xl text-[#8A6D7C]">
              {workshopList.filter((w: any) => w.status === "cancelled").length}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Workshops Table */}
      <div className="border border-[#333D35] bg-[#232B25] rounded-sm overflow-hidden">
        <div className="p-4 border-b border-[#333D35] bg-[#19211B]">
          <h3 className="font-serif text-lg text-[#EBE7DF]">Scheduled Curriculum</h3>
          <p className="text-xs text-[#9FA99D]">Active and historical civic education seminars</p>
        </div>
        <Table>
          <TableHeader className="bg-[#19211B] border-b border-[#333D35]">
            <TableRow className="border-b border-[#333D35] hover:bg-transparent">
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Workshop Title</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Format</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Status</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Venue</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Schedule</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Enrolled</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Dividend</TableHead>
              <TableHead className="text-right text-[#9FA99D] font-mono text-[11px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {workshopList.map((workshop: any) => (
              <TableRow key={workshop.id} className="border-b border-[#333D35] hover:bg-[#19211B]/60 transition-colors">
                <TableCell className="py-3">
                  <div className="font-medium text-xs text-[#EBE7DF] max-w-[240px]">
                    {workshop.title}
                  </div>
                  <div className="text-[11px] font-mono text-[#9FA99D] truncate max-w-[240px]">
                    {workshop.short_description || workshop.description}
                  </div>
                  {workshop.tags && workshop.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {workshop.tags
                        .slice(0, 3)
                        .map((tag: string, i: number) => (
                          <span
                            key={i}
                            className="text-[9px] font-mono px-1 py-0 rounded-sm border border-[#333D35] bg-[#161D18] text-[#9FA99D]"
                          >
                            #{tag}
                          </span>
                        ))}
                    </div>
                  )}
                </TableCell>
                <TableCell className="py-3 capitalize text-xs text-[#9FA99D] font-mono">
                  {workshop.type}
                </TableCell>
                <TableCell className="py-3">
                  {getStatusBadge(workshop.status)}
                </TableCell>
                <TableCell className="py-3">
                  <div className="text-xs text-[#EBE7DF] capitalize">
                    {workshop.location_type}
                  </div>
                  {workshop.location && (
                    <div className="text-[10px] font-mono text-[#9FA99D] truncate max-w-[140px]">
                      {workshop.location}
                    </div>
                  )}
                </TableCell>
                <TableCell className="py-3 text-[11px] font-mono text-[#9FA99D]">
                  <div>{formatDate(workshop.starts_at)}</div>
                  {workshop.ends_at && (
                    <div className="text-[10px] text-[#9FA99D]/70">
                      to {formatDate(workshop.ends_at)}
                    </div>
                  )}
                </TableCell>
                <TableCell className="py-3">
                  <div className="flex items-center gap-1 text-xs font-mono text-[#EBE7DF]">
                    <Users className="h-3.5 w-3.5 text-[#9FA99D]" />
                    <span>{regCountMap[workshop.id] || 0}</span>
                    {workshop.max_participants && (
                      <span className="text-[#9FA99D]">
                        /{workshop.max_participants}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="py-3">
                  <span
                    className="inline-flex items-center text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#A89874]/60 bg-[#161D18] text-[#A89874]"
                  >
                    <Award className="h-3 w-3 mr-1" />
                    {workshop.points_reward} pts
                  </span>
                </TableCell>
                <TableCell className="py-3 text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    {workshop.status === "draft" && (
                      <form action={(fd) => void updateWorkshopStatus(fd)}>
                        <input
                          type="hidden"
                          name="workshopId"
                          value={workshop.id}
                        />
                        <input type="hidden" name="status" value="upcoming" />
                        <Button
                          size="sm"
                          variant="outline"
                          className="bg-[#161D18] border-[#4A7A8C]/60 text-[#4A7A8C] hover:bg-[#4A7A8C]/20 rounded-sm text-[11px] h-7 px-2"
                        >
                          Publish
                        </Button>
                      </form>
                    )}
                    {workshop.status === "upcoming" && (
                      <form action={(fd) => void updateWorkshopStatus(fd)}>
                        <input
                          type="hidden"
                          name="workshopId"
                          value={workshop.id}
                        />
                        <input type="hidden" name="status" value="ongoing" />
                        <Button
                          size="sm"
                          variant="outline"
                          className="bg-[#161D18] border-[#5B7B54]/60 text-[#5B7B54] hover:bg-[#5B7B54]/20 rounded-sm text-[11px] h-7 px-2"
                        >
                          Open Session
                        </Button>
                      </form>
                    )}
                    {workshop.status === "ongoing" && (
                      <form action={(fd) => void updateWorkshopStatus(fd)}>
                        <input
                          type="hidden"
                          name="workshopId"
                          value={workshop.id}
                        />
                        <input
                          type="hidden"
                          name="status"
                          value="completed"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          className="bg-[#161D18] border-[#A89874]/60 text-[#A89874] hover:bg-[#A89874]/20 rounded-sm text-[11px] h-7 px-2"
                        >
                          Conclude
                        </Button>
                      </form>
                    )}
                    {(workshop.status === "upcoming" ||
                      workshop.status === "draft") && (
                      <form action={(fd) => void updateWorkshopStatus(fd)}>
                        <input
                          type="hidden"
                          name="workshopId"
                          value={workshop.id}
                        />
                        <input
                          type="hidden"
                          name="status"
                          value="cancelled"
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-[#9FA99D] hover:text-[#8A6D7C] hover:bg-[#161D18] rounded-sm text-[11px] h-7 px-2"
                        >
                          Cancel
                        </Button>
                      </form>
                    )}
                    <form action={(fd) => void deleteWorkshop(fd)}>
                      <input
                        type="hidden"
                        name="workshopId"
                        value={workshop.id}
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
            {workshopList.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center py-8 text-xs text-[#9FA99D]"
                >
                  No educational sessions registered. Schedule a clinic to begin neighborhood outreach.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
