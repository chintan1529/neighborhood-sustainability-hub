"use client";

import { useState, useTransition } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { submitComplaint } from "@/app/actions/complaints";
import {
  MessageSquareWarning,
  Plus,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Loader2,
  MapPin,
  ChevronDown,
  ChevronUp,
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
    color: "bg-[#161D18] border border-[#4A7A8C]/40 text-[#4A7A8C]",
    icon: Clock,
  },
  under_review: {
    label: "Under Review",
    color: "bg-[#161D18] border border-[#A89874]/40 text-[#A89874]",
    icon: AlertTriangle,
  },
  in_progress: {
    label: "In Progress",
    color: "bg-[#161D18] border border-[#8A6D7C]/40 text-[#8A6D7C]",
    icon: Loader2,
  },
  resolved: {
    label: "Resolved",
    color: "bg-[#161D18] border border-[#5B7B54]/40 text-[#5B7B54]",
    icon: CheckCircle2,
  },
  rejected: {
    label: "Rejected",
    color: "bg-[#161D18] border border-[#333D35] text-[#9FA99D]",
    icon: XCircle,
  },
};

const PRIORITY_LABELS: Record<number, { label: string; color: string }> = {
  1: { label: "Low", color: "text-[#9FA99D]" },
  2: { label: "Medium", color: "text-[#4A7A8C]" },
  3: { label: "High", color: "text-[#A89874]" },
  4: { label: "Urgent", color: "text-[#8A6D7C]" },
  5: { label: "Critical", color: "text-red-400" },
};

export function ComplaintsClient({ complaints }: { complaints: Complaint[] }) {
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  const handleSubmit = async (formData: FormData) => {
    startTransition(async () => {
      const result = await submitComplaint(formData);
      if (result.error) {
        toast({
          title: "Error",
          description: result.error,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Complaint Submitted",
          description:
            "Your complaint has been registered and will be reviewed shortly.",
        });
        setShowForm(false);
      }
    });
  };

  const activeCount = complaints.filter(
    (c) => !["resolved", "rejected"].includes(c.status),
  ).length;
  const resolvedCount = complaints.filter(
    (c) => c.status === "resolved",
  ).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#333D35]/50">
        <div>
          <h1 className="font-serif text-3xl font-normal tracking-tight text-[#EBE7DF]">
            Service Complaints
          </h1>
          <p className="text-sm text-[#9FA99D] mt-1 font-mono">
            {activeCount} active · {resolvedCount} resolved
          </p>
        </div>
        <Button
          onClick={() => setShowForm(!showForm)}
          className="bg-[#EBE7DF] text-[#161D18] hover:bg-[#EBE7DF]/90 font-medium rounded-sm shadow-none"
        >
          <Plus className="h-4 w-4 mr-1.5" />
          New Complaint
        </Button>
      </div>

      {/* Submission Form */}
      {showForm && (
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="border-b border-[#333D35]/50 pb-3">
            <CardTitle className="font-serif text-lg font-normal text-[#EBE7DF]">Submit a Complaint</CardTitle>
            <CardDescription className="text-xs text-[#9FA99D]">
              Describe the issue and our neighborhood service team will investigate.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4">
            <form action={handleSubmit} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="title" className="text-xs text-[#9FA99D]">Title *</Label>
                  <Input
                    id="title"
                    name="title"
                    placeholder="Brief summary of the issue"
                    required
                    className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm focus-visible:ring-1 focus-visible:ring-[#9FA99D]"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="category" className="text-xs text-[#9FA99D]">Category *</Label>
                  <Select name="category" required>
                    <SelectTrigger className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent className="bg-[#161D18] border-[#333D35] text-[#EBE7DF]">
                      {Object.entries(CATEGORIES).map(
                        ([key, { label, emoji }]) => (
                          <SelectItem key={key} value={key} className="text-xs focus:bg-[#232B25]">
                            {emoji} {label}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="text-xs text-[#9FA99D]">Description *</Label>
                <Textarea
                  id="description"
                  name="description"
                  placeholder="Provide details about the issue — what happened, when, and exact location..."
                  rows={4}
                  required
                  className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm focus-visible:ring-1 focus-visible:ring-[#9FA99D]"
                />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="priority" className="text-xs text-[#9FA99D]">Priority</Label>
                  <Select name="priority" defaultValue="2">
                    <SelectTrigger className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#161D18] border-[#333D35] text-[#EBE7DF]">
                      {Object.entries(PRIORITY_LABELS).map(
                        ([key, { label }]) => (
                          <SelectItem key={key} value={key} className="text-xs focus:bg-[#232B25]">
                            {label}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="address" className="text-xs text-[#9FA99D]">Location (optional)</Label>
                  <Input
                    id="address"
                    name="address"
                    placeholder="Street address or landmark"
                    className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm focus-visible:ring-1 focus-visible:ring-[#9FA99D]"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <Button type="submit" disabled={isPending} className="bg-[#EBE7DF] text-[#161D18] hover:bg-[#EBE7DF]/90 font-medium rounded-sm shadow-none">
                  {isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : null}
                  Submit Complaint
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                  className="bg-[#161D18] border-[#333D35] text-[#9FA99D] hover:text-[#EBE7DF] hover:bg-[#232B25] rounded-sm"
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Complaints List */}
      {complaints.length === 0 ? (
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="text-center py-12">
            <MessageSquareWarning className="h-10 w-10 text-[#9FA99D] mx-auto mb-3" />
            <p className="text-sm text-[#9FA99D]">
              No complaints on record. Your neighborhood is running cleanly!
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {complaints.map((complaint) => {
            const cat = CATEGORIES[complaint.category] || CATEGORIES.other;
            const st =
              STATUS_CONFIG[complaint.status] || STATUS_CONFIG.submitted;
            const StatusIcon = st.icon;
            const pri =
              PRIORITY_LABELS[complaint.priority] || PRIORITY_LABELS[2];
            const isExpanded = expandedId === complaint.id;

            return (
              <Card
                key={complaint.id}
                className={`bg-[#232B25] border-[#333D35] rounded-sm transition-colors cursor-pointer hover:border-[#9FA99D]/40 ${
                  complaint.status === "resolved" ? "opacity-75" : ""
                }`}
                onClick={() => setExpandedId(isExpanded ? null : complaint.id)}
              >
                <CardContent className="py-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <span className="text-2xl flex-shrink-0 mt-0.5">
                        {cat.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-serif text-base font-normal text-[#EBE7DF] truncate">
                            {complaint.title}
                          </h3>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded-sm flex items-center ${st.color}`}
                          >
                            <StatusIcon className="h-3 w-3 mr-1" />
                            {st.label}
                          </span>
                          <span
                            className={`text-[10px] font-mono ${pri.color}`}
                          >
                            {pri.label}
                          </span>
                        </div>
                        <p className="text-xs text-[#9FA99D] mt-1 line-clamp-1">
                          {complaint.description}
                        </p>
                        <div className="flex items-center gap-3 mt-1.5 text-[10px] text-[#9FA99D] font-mono">
                          <span>{cat.label}</span>
                          <span>·</span>
                          <span>
                            {new Date(
                              complaint.created_at,
                            ).toLocaleDateString()}
                          </span>
                          {complaint.address_text && (
                            <>
                              <span>·</span>
                              <span className="flex items-center gap-0.5">
                                <MapPin className="h-2.5 w-2.5" />
                                {complaint.address_text}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-[#9FA99D] flex-shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[#9FA99D] flex-shrink-0" />
                    )}
                  </div>

                  {/* Expanded details */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-[#333D35]/50 space-y-3">
                      <div>
                        <p className="text-[11px] font-mono uppercase tracking-wider text-[#9FA99D] mb-1">
                          Full Description
                        </p>
                        <p className="text-xs text-[#EBE7DF] leading-relaxed">{complaint.description}</p>
                      </div>
                      {complaint.admin_response && (
                        <div className="bg-[#161D18] border border-[#333D35] rounded-sm p-3">
                          <p className="text-xs font-medium text-[#4A7A8C] mb-1">
                            Admin Response
                          </p>
                          <p className="text-xs text-[#EBE7DF]">{complaint.admin_response}</p>
                        </div>
                      )}
                      {complaint.resolution_notes && (
                        <div className="bg-[#161D18] border border-[#5B7B54]/40 rounded-sm p-3">
                          <p className="text-xs font-medium text-[#5B7B54] mb-1">
                            Resolution
                          </p>
                          <p className="text-xs text-[#EBE7DF]">
                            {complaint.resolution_notes}
                          </p>
                        </div>
                      )}
                      {complaint.resolved_at && (
                        <p className="text-[10px] font-mono text-[#9FA99D]">
                          Resolved on{" "}
                          {new Date(complaint.resolved_at).toLocaleString()}
                        </p>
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
