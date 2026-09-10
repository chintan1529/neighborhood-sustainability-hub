"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Eye, MapPin, Calendar, User, Tag, FileText } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { REPORT_STATUSES } from "@/lib/constants";
import { getCategoryToken } from "@/lib/design-tokens";

interface ReportViewDialogProps {
  report: any;
}

export function ReportViewDialog({ report }: ReportViewDialogProps) {
  const [open, setOpen] = useState(false);

  const status = REPORT_STATUSES[
    report.status as keyof typeof REPORT_STATUSES
  ] || {
    label: report.status,
    color: "text-[#9FA99D]",
  };

  const categoryToken = getCategoryToken(
    report.confirmed_class || report.predicted_class || "mixed"
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="text-[#9FA99D] hover:text-[#EBE7DF] hover:bg-[#161D18] h-7 px-2 rounded-sm text-xs"
        >
          <Eye className="h-3.5 w-3.5 mr-1 text-[#9FA99D]" />
          Inspect
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[540px] bg-[#232B25] border-[#333D35] text-[#EBE7DF] rounded-sm">
        <DialogHeader className="border-b border-[#333D35] pb-3">
          <DialogTitle className="font-serif text-xl text-[#EBE7DF] flex items-center gap-2">
            <FileText className="h-4 w-4 text-[#9FA99D]" />
            Incident Dispatch Record
          </DialogTitle>
          <DialogDescription className="font-mono text-xs text-[#9FA99D]">
            System Identifier: {report.id}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-3 text-xs">
          {/* Status */}
          <div className="flex items-center justify-between py-1 border-b border-[#333D35]/50">
            <span className="text-[#9FA99D]">Lifecycle Stage</span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] text-[#EBE7DF]">
              {status.label}
            </span>
          </div>

          {/* Category */}
          <div className="flex items-center justify-between py-1 border-b border-[#333D35]/50">
            <span className="text-[#9FA99D] flex items-center gap-1.5">
              <Tag className="h-3.5 w-3.5 text-[#9FA99D]" />
              Material Stream
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: categoryToken.color }}
              />
              <span className="font-medium text-[#EBE7DF] capitalize">
                {categoryToken.name}
              </span>
            </div>
          </div>

          {/* User */}
          <div className="flex items-center justify-between py-1 border-b border-[#333D35]/50">
            <span className="text-[#9FA99D] flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-[#9FA99D]" />
              Origin Reporter
            </span>
            <span className="font-medium text-[#EBE7DF]">
              {report.profiles?.full_name || "Anonymous Resident"}
            </span>
          </div>

          {/* Location */}
          <div className="flex items-center justify-between py-1 border-b border-[#333D35]/50">
            <span className="text-[#9FA99D] flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#9FA99D]" />
              Coordinates / Street
            </span>
            <span className="font-mono text-[11px] text-[#EBE7DF] max-w-[260px] text-right truncate">
              {report.address_text || "Unspecified GPS node"}
            </span>
          </div>

          {/* Date */}
          <div className="flex items-center justify-between py-1 border-b border-[#333D35]/50">
            <span className="text-[#9FA99D] flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[#9FA99D]" />
              Logged Timestamp
            </span>
            <span className="font-mono text-[11px] text-[#9FA99D]">
              {formatDate(report.created_at)}
            </span>
          </div>

          {/* Quantity */}
          {report.quantity_estimate && (
            <div className="flex items-center justify-between py-1 border-b border-[#333D35]/50">
              <span className="text-[#9FA99D]">Assessed Weight</span>
              <span className="font-mono text-[11px] text-[#EBE7DF]">
                {report.quantity_estimate} kg
              </span>
            </div>
          )}

          {/* Notes */}
          {report.notes && (
            <div className="pt-2 border-b border-[#333D35]/50 pb-2">
              <span className="text-[#9FA99D]">Field Notes</span>
              <p className="mt-1 text-xs text-[#EBE7DF] bg-[#161D18] p-2.5 rounded-sm border border-[#333D35]">
                {report.notes}
              </p>
            </div>
          )}

          {/* Image */}
          {report.image_url && (
            <div className="pt-2">
              <span className="text-[#9FA99D]">Photographic Evidence</span>
              <img
                src={report.image_url}
                alt="Field dispatch photograph"
                className="mt-2 rounded-sm border border-[#333D35] max-h-[200px] w-full object-cover"
              />
            </div>
          )}

          {/* Coordinates */}
          {report.latitude && report.longitude && (
            <div className="pt-2 text-[10px] font-mono text-[#9FA99D]">
              Centroid: {report.latitude.toFixed(6)}, {report.longitude.toFixed(6)}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
