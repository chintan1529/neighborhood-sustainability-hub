import { createClient } from "@/lib/supabase/server";
import { requireAdminPageClient } from "@/lib/page-auth";
import {
  calculateBatchPriority,
  getTierLabel,
  type PriorityInput,
} from "@/lib/priority-engine";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";
import { REPORT_STATUSES } from "@/lib/constants";
import Link from "next/link";
import { ReportViewDialog } from "@/components/admin/report-view-dialog";
import { getCategoryToken } from "@/lib/design-tokens";

// Force dynamic rendering for fresh data
export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  // Use admin client to fetch all reports regardless of RLS
  const adminClient = await requireAdminPageClient();

  const { data: reports, error } = await adminClient
    .from("waste_reports")
    .select("*, profiles!waste_reports_user_id_fkey(full_name)")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Fetch reports error:", error);
  }

  // Calculate priorities for active reports
  const activeReports = (reports || []).filter((r: any) =>
    ["pending", "assigned", "in_progress"].includes(r.status),
  );
  const priorityInputs: PriorityInput[] = activeReports.map((r: any) => ({
    id: r.id,
    wasteType: r.confirmed_class || r.predicted_class || "mixed",
    createdAt: r.created_at,
    quantity: r.quantity_estimate,
    latitude: r.latitude,
    longitude: r.longitude,
    predictionConfidence: r.prediction_confidence,
    status: r.status,
  }));
  const priorities = calculateBatchPriority(priorityInputs);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#333D35]">
        <div>
          <h1 className="font-serif text-3xl text-[#EBE7DF]">
            Incident Dispatches
          </h1>
          <p className="text-xs text-[#9FA99D] mt-1">
            Master waste audit log, multi-tier queue routing, and geographic location triage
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

      <div className="rounded-sm border border-[#333D35] bg-[#232B25] overflow-hidden">
        <Table>
          <TableHeader className="bg-[#19211B] border-b border-[#333D35]">
            <TableRow className="border-b border-[#333D35] hover:bg-transparent">
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Dispatch ID</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Reporter</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Status</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Priority Tier</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Stream</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Coordinates</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Logged</TableHead>
              <TableHead className="text-right text-[#9FA99D] font-mono text-[11px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reports?.map((report: any) => {
              const status = REPORT_STATUSES[
                report.status as keyof typeof REPORT_STATUSES
              ] || {
                label: report.status,
                color: "text-[#9FA99D]",
              };
              const stream = getCategoryToken(
                report.confirmed_class || report.predicted_class || "mixed"
              );

              return (
                <TableRow key={report.id} className="border-b border-[#333D35] hover:bg-[#19211B]/60 transition-colors">
                  <TableCell className="py-3 font-mono text-xs text-[#9FA99D]">
                    {report.id.substring(0, 8)}
                  </TableCell>
                  <TableCell className="py-3 text-xs text-[#EBE7DF]">
                    {report.profiles?.full_name || "Anonymous"}
                  </TableCell>
                  <TableCell className="py-3">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] text-[#EBE7DF]">
                      {status.label}
                    </span>
                  </TableCell>
                  <TableCell className="py-3">
                    {(() => {
                      const p = priorities.get(report.id);
                      if (!p)
                        return (
                          <span className="text-[11px] font-mono text-[#9FA99D]">
                            —
                          </span>
                        );
                      return (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] text-[#EBE7DF] inline-flex items-center gap-1">
                          <span>{p.icon}</span>
                          <span>{getTierLabel(p.tier)}</span>
                          <span className="text-[#9FA99D]">({p.score})</span>
                        </span>
                      );
                    })()}
                  </TableCell>
                  <TableCell className="py-3">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: stream.color }}
                      />
                      <span className="text-xs text-[#EBE7DF] capitalize">
                        {stream.name}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell
                    className="py-3 font-mono text-xs text-[#9FA99D] max-w-[200px] truncate"
                    title={report.address_text}
                  >
                    {report.address_text || "Coordinates logged"}
                  </TableCell>
                  <TableCell className="py-3 font-mono text-xs text-[#9FA99D]">
                    {formatDate(report.created_at)}
                  </TableCell>
                  <TableCell className="py-3 text-right">
                    <ReportViewDialog report={report} />
                  </TableCell>
                </TableRow>
              );
            })}
            {(!reports || reports.length === 0) && (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center py-8 text-xs text-[#9FA99D]"
                >
                  No dispatches recorded.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
