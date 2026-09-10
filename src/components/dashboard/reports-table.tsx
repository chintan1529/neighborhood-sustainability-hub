"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/utils";
import { REPORT_STATUSES, WASTE_CATEGORIES } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { BeforeAfterSlider } from "@/components/ui/before-after-slider";
import { ArrowLeftRight, Image as ImageIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface ReportsTableProps {
  reports: any[];
}

export function ReportsTable({ reports }: ReportsTableProps) {
  const supabase = createClient();

  if (reports.length === 0) {
    return (
      <div className="text-center py-12 border border-[#333D35] rounded-sm bg-[#161D18]">
        <p className="text-sm text-[#9FA99D]">No reports found.</p>
      </div>
    );
  }

  return (
    <div className="rounded-sm border border-[#333D35] bg-[#232B25] overflow-hidden">
      <Table>
        <TableHeader className="bg-[#161D18] border-b border-[#333D35]">
          <TableRow className="border-[#333D35] hover:bg-transparent">
            <TableHead className="text-[#9FA99D] font-mono text-[11px] uppercase tracking-wider">Date</TableHead>
            <TableHead className="text-[#9FA99D] font-mono text-[11px] uppercase tracking-wider">Category</TableHead>
            <TableHead className="text-[#9FA99D] font-mono text-[11px] uppercase tracking-wider">Status</TableHead>
            <TableHead className="text-[#9FA99D] font-mono text-[11px] uppercase tracking-wider">Points</TableHead>
            <TableHead className="text-[#9FA99D] font-mono text-[11px] uppercase tracking-wider">Location</TableHead>
            <TableHead className="text-right text-[#9FA99D] font-mono text-[11px] uppercase tracking-wider">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {reports.map((report) => {
            const status =
              REPORT_STATUSES[report.status as keyof typeof REPORT_STATUSES];
            const category = report.confirmed_class
              ? WASTE_CATEGORIES[
                  report.confirmed_class as keyof typeof WASTE_CATEGORIES
                ]
              : null;

            return (
              <TableRow key={report.id} className="border-[#333D35]/50 hover:bg-[#161D18]/50 transition-colors">
                <TableCell className="font-mono text-xs text-[#EBE7DF]">
                  {formatDate(report.created_at)}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    {category && <span className="text-sm">{category.icon}</span>}
                    <span className="capitalize text-sm text-[#EBE7DF]">
                      {report.confirmed_class || "Processing"}
                    </span>
                  </div>
                </TableCell>
                <TableCell>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] border bg-[#161D18] ${status.color.replace("text-", "border-").replace("emerald", "emerald-600").replace("blue", "sky-600")} text-[#EBE7DF]`}
                  >
                    {status.label}
                  </span>
                </TableCell>
                <TableCell className="font-mono text-sm text-[#EBE7DF]">
                  {report.points_awarded || "—"}
                </TableCell>
                <TableCell
                  className="max-w-[200px] truncate text-xs text-[#9FA99D]"
                  title={report.address_text}
                >
                  {report.address_text || "Unknown location"}
                </TableCell>
                <TableCell className="text-right">
                  {report.status === "completed" &&
                  report.completion_photo_url &&
                  report.photo_url ? (
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1.5 text-xs text-[#EBE7DF] hover:text-white bg-[#161D18] hover:bg-[#161D18]/80 border-[#333D35]"
                        >
                          <ArrowLeftRight className="h-3 w-3" />
                          View Cleanup
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-3xl sm:max-w-4xl p-0 overflow-hidden bg-[#121714] border-[#333D35]">
                        <DialogHeader className="p-4 inset-x-0 absolute top-0 z-50 bg-gradient-to-b from-[#121714]/90 to-transparent pointer-events-none">
                          <DialogTitle className="text-[#EBE7DF] text-lg font-serif font-normal">
                            Cleanup Verification
                          </DialogTitle>
                        </DialogHeader>
                        <div className="w-full h-full flex items-center justify-center p-4 pt-16 pb-12">
                          <BeforeAfterSlider
                            beforeImage={
                              supabase.storage
                                .from("report-photos")
                                .getPublicUrl(report.photo_url).data.publicUrl
                            }
                            afterImage={
                              supabase.storage
                                .from("proofs")
                                .getPublicUrl(report.completion_photo_url).data
                                .publicUrl
                            }
                            className="max-h-[70vh] w-auto mx-auto object-contain rounded-sm border border-[#333D35]"
                          />
                        </div>
                      </DialogContent>
                    </Dialog>
                  ) : report.photo_url ? (
                    <div className="flex items-center justify-end">
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0 text-[#9FA99D] hover:text-[#EBE7DF] hover:bg-[#161D18]"
                          >
                            <ImageIcon className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl bg-[#121714] border-[#333D35] p-4">
                          <img
                            src={
                              supabase.storage
                                .from("report-photos")
                                .getPublicUrl(report.photo_url).data.publicUrl
                            }
                            alt="Report Item"
                            className="w-full max-h-[70vh] object-contain rounded-sm border border-[#333D35]"
                          />
                        </DialogContent>
                      </Dialog>
                    </div>
                  ) : (
                    <span className="text-[#9FA99D]/50 text-xs">—</span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
