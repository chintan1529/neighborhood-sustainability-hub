"use client";

import { useState, useTransition } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { updateComplaintStatus } from "@/app/actions/complaints";
import {
  MessageSquareWarning,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  MapPin,
  User,
  Filter,
  Send,
} from "lucide-react";

interface Complaint {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  priority: number;
  address_text: string | null;
  admin_response: string | null;
  resolution_notes: string | null;
  created_at: string;
  resolved_at: string | null;
  profiles: { full_name: string; avatar_url: string | null } | null;
  assigned_profile: { full_name: string } | null;
}

const CATEGORIES: Record<string, { label: string; emoji: string }> = {
  missed_pickup: { label: "Missed Pickup", emoji: "🚛" },
  illegal_dumping: { label: "Illegal Dumping", emoji: "🚯" },
  overflowing_bin: { label: "Overflowing Bin", emoji: "🗑️" },
  service_quality: { label: "Service Quality", emoji: "⭐" },
  damaged_bin: { label: "Damaged Bin", emoji: "🔧" },
  noise_complaint: { label: "Noise Complaint", emoji: "🔊" },
  hazardous_waste: { label: "Hazardous Waste", emoji: "☣️" },
  other: { label: "Other", emoji: "📝" },
};

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; icon: any }
> = {
  submitted: {
    label: "Submitted",
    color: "border-[#4A7A8C]/50 text-[#4A7A8C]",
    icon: Clock,
  },
  under_review: {
    label: "Under Review",
    color: "border-[#A89874]/50 text-[#A89874]",
    icon: AlertTriangle,
  },
  in_progress: {
    label: "In Progress",
    color: "border-[#8A6D7C]/50 text-[#8A6D7C]",
    icon: Loader2,
  },
  resolved: {
    label: "Resolved",
    color: "border-[#5B7B54]/50 text-[#5B7B54]",
    icon: CheckCircle2,
  },
  rejected: {
    label: "Dismissed",
    color: "border-[#333D35] text-[#9FA99D]",
    icon: XCircle,
  },
};

const PRIORITY_COLORS: Record<number, string> = {
  1: "border-l-[#333D35]",
  2: "border-l-[#4A7A8C]",
  3: "border-l-[#A89874]",
  4: "border-l-[#987352]",
  5: "border-l-[#8A6D7C]",
};

export function AdminComplaintsClient({
  complaints,
}: {
  complaints: Complaint[];
  admins?: { id: string; full_name: string }[];
}) {
  const [filter, setFilter] = useState<string>("all");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [responseText, setResponseText] = useState("");
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  const filtered =
    filter === "all"
      ? complaints
      : complaints.filter((c) => c.status === filter);

  // KPIs
  const total = complaints.length;
  const open = complaints.filter(
    (c) => !["resolved", "rejected"].includes(c.status),
  ).length;
  const resolved = complaints.filter((c) => c.status === "resolved").length;
  const avgResolutionHrs = (() => {
    const resolvedOnes = complaints.filter(
      (c) => c.resolved_at && c.created_at,
    );
    if (resolvedOnes.length === 0) return 0;
    const totalHrs = resolvedOnes.reduce((sum, c) => {
      return (
        sum +
        (new Date(c.resolved_at!).getTime() -
          new Date(c.created_at).getTime()) /
          (1000 * 60 * 60)
      );
    }, 0);
    return Math.round(totalHrs / resolvedOnes.length);
  })();

  const handleAction = async (complaintId: string, status: string) => {
    startTransition(async () => {
      const result = await updateComplaintStatus(
        complaintId,
        status,
        responseText || undefined,
        status === "resolved"
          ? responseText || "Issue resolved by admin."
          : undefined,
      );
      if (result.error) {
        toast({
          title: "Error",
          description: result.error,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Grievance Updated",
          description: `Grievance status updated to ${status.replace("_", " ")}.`,
        });
        setActiveId(null);
        setResponseText("");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-[#333D35]">
        <h1 className="font-serif text-3xl text-[#EBE7DF] flex items-center gap-2.5">
          <MessageSquareWarning className="h-6 w-6 text-[#A89874]" />
          Citizen Grievance Resolution
        </h1>
        <p className="text-xs text-[#9FA99D] mt-1">
          Direct incident escalation, missed pickup triage, and service quality arbitration
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="p-4 space-y-1">
            <p className="font-serif text-2xl text-[#EBE7DF]">{total}</p>
            <p className="text-xs text-[#9FA99D]">Total Grievances</p>
          </CardContent>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="p-4 space-y-1">
            <p className="font-serif text-2xl text-[#A89874]">{open}</p>
            <p className="text-xs text-[#9FA99D]">Active / Open</p>
          </CardContent>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="p-4 space-y-1">
            <p className="font-serif text-2xl text-[#5B7B54]">{resolved}</p>
            <p className="text-xs text-[#9FA99D]">Arbitrated / Resolved</p>
          </CardContent>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="p-4 space-y-1">
            <p className="font-serif text-2xl text-[#EBE7DF]">
              {avgResolutionHrs}
              <span className="text-xs font-mono font-normal text-[#9FA99D] ml-1">
                hours
              </span>
            </p>
            <p className="text-xs text-[#9FA99D]">Mean Turnaround</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <Filter className="h-3.5 w-3.5 text-[#9FA99D] mr-1" />
        {[
          "all",
          "submitted",
          "under_review",
          "in_progress",
          "resolved",
          "rejected",
        ].map((s) => (
          <Button
            key={s}
            variant="outline"
            size="sm"
            className={`text-xs h-7 rounded-sm border ${
              filter === s
                ? "bg-[#232B25] text-[#EBE7DF] border-[#9FA99D]/60"
                : "bg-[#161D18] text-[#9FA99D] border-[#333D35] hover:text-[#EBE7DF]"
            }`}
            onClick={() => setFilter(s)}
          >
            {s === "all" ? "All" : STATUS_CONFIG[s]?.label || s}
            {s !== "all" && (
              <span className="ml-1 opacity-60 font-mono text-[10px]">
                ({complaints.filter((c) => c.status === s).length})
              </span>
            )}
          </Button>
        ))}
      </div>

      {/* Complaints List */}
      {filtered.length === 0 ? (
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="text-center py-12">
            <CheckCircle2 className="h-8 w-8 text-[#5B7B54] mx-auto mb-2 opacity-50" />
            <p className="text-xs text-[#9FA99D]">
              No complaints matching this operational filter.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((complaint) => {
            const cat = CATEGORIES[complaint.category] || CATEGORIES.other;
            const st =
              STATUS_CONFIG[complaint.status] || STATUS_CONFIG.submitted;
            const StatusIcon = st.icon;
            const isActive = activeId === complaint.id;
            const borderColor =
              PRIORITY_COLORS[complaint.priority] || "border-l-[#333D35]";

            return (
              <Card
                key={complaint.id}
                className={`bg-[#232B25] border border-[#333D35] border-l-4 ${borderColor} rounded-sm transition-colors ${
                  isActive ? "border-[#9FA99D]/60 bg-[#19211B]" : "hover:border-[#9FA99D]/30"
                }`}
              >
                <CardContent className="p-4">
                  {/* Main row */}
                  <div
                    className="flex items-start justify-between gap-3 cursor-pointer"
                    onClick={() => setActiveId(isActive ? null : complaint.id)}
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <span className="text-lg flex-shrink-0">{cat.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-medium text-xs text-[#EBE7DF]">
                            {complaint.title}
                          </h3>
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.2 rounded-sm border bg-[#161D18] flex items-center ${st.color}`}
                          >
                            <StatusIcon className="h-3 w-3 mr-1" />
                            {st.label}
                          </span>
                        </div>
                        <p className="text-xs text-[#9FA99D] mt-1 line-clamp-2 leading-relaxed">
                          {complaint.description}
                        </p>
                        <div className="flex items-center gap-2.5 mt-2 text-[10px] font-mono text-[#9FA99D]">
                          <span className="flex items-center gap-1 text-[#EBE7DF]">
                            <User className="h-2.5 w-2.5 text-[#9FA99D]" />
                            {complaint.profiles?.full_name || "Citizen Reporter"}
                          </span>
                          <span>|</span>
                          <span>
                            {new Date(
                              complaint.created_at,
                            ).toLocaleDateString()}
                          </span>
                          <span>|</span>
                          <span>{cat.label}</span>
                          {complaint.address_text && (
                            <>
                              <span>|</span>
                              <span className="flex items-center gap-0.5 truncate max-w-[200px]">
                                <MapPin className="h-2.5 w-2.5 text-[#9FA99D]" />
                                {complaint.address_text}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Expanded admin panel */}
                  {isActive && (
                    <div className="mt-3 pt-3 border-t border-[#333D35] space-y-3">
                      {/* Full description */}
                      <div className="bg-[#161D18] border border-[#333D35] rounded-sm p-3">
                        <p className="text-[10px] font-mono text-[#9FA99D] mb-1">
                          Full Incident Report
                        </p>
                        <p className="text-xs text-[#EBE7DF] leading-relaxed">{complaint.description}</p>
                      </div>

                      {/* Response input */}
                      {!["resolved", "rejected"].includes(complaint.status) && (
                        <div className="space-y-2.5">
                          <Textarea
                            placeholder="Draft formal administrative findings or dispatch resolution orders..."
                            value={responseText}
                            onChange={(e) => setResponseText(e.target.value)}
                            rows={3}
                            className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs"
                          />
                          <div className="flex items-center gap-2 flex-wrap">
                            {complaint.status === "submitted" && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="bg-[#161D18] border-[#A89874]/60 text-[#A89874] hover:bg-[#A89874]/20 rounded-sm text-xs h-8"
                                disabled={isPending}
                                onClick={() =>
                                  handleAction(complaint.id, "under_review")
                                }
                              >
                                <AlertTriangle className="h-3 w-3 mr-1" />
                                Open Review
                              </Button>
                            )}
                            {["submitted", "under_review"].includes(
                              complaint.status,
                            ) && (
                              <Button
                                size="sm"
                                variant="outline"
                                className="bg-[#161D18] border-[#8A6D7C]/60 text-[#8A6D7C] hover:bg-[#8A6D7C]/20 rounded-sm text-xs h-8"
                                disabled={isPending}
                                onClick={() =>
                                  handleAction(complaint.id, "in_progress")
                                }
                              >
                                <Send className="h-3 w-3 mr-1" />
                                Dispatch Crew
                              </Button>
                            )}
                            <Button
                              size="sm"
                              className="bg-[#EBE7DF] hover:bg-[#EBE7DF]/90 text-[#161D18] font-medium rounded-sm text-xs h-8"
                              disabled={isPending}
                              onClick={() =>
                                handleAction(complaint.id, "resolved")
                              }
                            >
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              Mark Arbitrated
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="bg-[#161D18] border-[#333D35] text-[#9FA99D] hover:text-[#8A6D7C] rounded-sm text-xs h-8"
                              disabled={isPending}
                              onClick={() =>
                                handleAction(complaint.id, "rejected")
                              }
                            >
                              <XCircle className="h-3 w-3 mr-1" />
                              Dismiss
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Show existing response */}
                      {complaint.admin_response && (
                        <div className="bg-[#161D18] border border-[#333D35] rounded-sm p-3">
                          <p className="text-[10px] font-mono text-[#9FA99D] mb-1">
                            Official Resolution Notice
                          </p>
                          <p className="text-xs text-[#EBE7DF]">{complaint.admin_response}</p>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
