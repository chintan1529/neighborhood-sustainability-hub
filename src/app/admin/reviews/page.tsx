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
import { Star, MessageSquare } from "lucide-react";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminReviewsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const adminClient = await requireAdminPageClient();

  // Fetch reports that have ratings, along with resident and collector details
  const { data: reviews, error } = await adminClient
    .from("waste_reports")
    .select(
      `
            id,
            collector_rating,
            collector_review,
            completed_at,
            resident:profiles!waste_reports_user_id_fkey(full_name),
            collector:profiles!waste_reports_assigned_to_fkey(full_name)
        `,
    )
    .not("collector_rating", "is", null)
    .order("completed_at", { ascending: false });

  if (error) {
    console.error("Fetch reviews error:", error);
  }

  const avgRating =
    reviews && reviews.length > 0
      ? (
          reviews.reduce((acc, r) => acc + (r.collector_rating || 0), 0) /
          reviews.length
        ).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#333D35]">
        <div>
          <h1 className="font-serif text-3xl text-[#EBE7DF]">
            Collector Service Evaluations
          </h1>
          <p className="text-xs text-[#9FA99D] mt-1">
            Citizen ratings and qualitative reviews following completed waste collection dispatches
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 bg-[#232B25] text-[#A89874] px-3 py-1.5 rounded-sm text-xs font-mono border border-[#333D35]">
            <Star className="h-3.5 w-3.5 fill-[#A89874] text-[#A89874]" />
            <span className="font-semibold">{avgRating} / 5.0</span>
            <span className="text-[#9FA99D] ml-1">
              ({reviews?.length || 0} reviews)
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-sm border border-[#333D35] bg-[#232B25] overflow-hidden">
        <Table>
          <TableHeader className="bg-[#19211B] border-b border-[#333D35]">
            <TableRow className="border-b border-[#333D35] hover:bg-transparent">
              <TableHead className="w-[180px] text-[#9FA99D] font-mono text-[11px]">Timestamp</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Field Collector</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Resident Evaluator</TableHead>
              <TableHead className="w-[140px] text-[#9FA99D] font-mono text-[11px]">Evaluation</TableHead>
              <TableHead className="text-[#9FA99D] font-mono text-[11px]">Field Comments</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {reviews && reviews.length > 0 ? (
              reviews.map((review: any) => (
                <TableRow key={review.id} className="border-b border-[#333D35] hover:bg-[#19211B]/60 transition-colors">
                  <TableCell className="py-3 text-xs font-mono text-[#9FA99D]">
                    {review.completed_at
                      ? formatDate(review.completed_at)
                      : "Unknown"}
                  </TableCell>
                  <TableCell className="py-3 text-xs font-medium text-[#EBE7DF]">
                    {review.collector?.full_name || "Unassigned Collector"}
                  </TableCell>
                  <TableCell className="py-3 text-xs text-[#9FA99D]">
                    {review.resident?.full_name || "Community Member"}
                  </TableCell>
                  <TableCell className="py-3">
                    <div className="flex items-center gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3 w-3 ${
                            i < review.collector_rating
                              ? "fill-[#A89874] text-[#A89874]"
                              : "fill-none text-[#333D35]"
                          }`}
                        />
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="py-3">
                    {review.collector_review ? (
                      <div className="flex items-start gap-1.5">
                        <MessageSquare className="h-3.5 w-3.5 text-[#9FA99D] mt-0.5 flex-shrink-0" />
                        <span className="text-xs text-[#EBE7DF] line-clamp-2">
                          &quot;{review.collector_review}&quot;
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-[#9FA99D]/40 font-mono">
                        No verbal comment recorded
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-center py-12 text-xs text-[#9FA99D]"
                >
                  <div className="flex flex-col items-center justify-center gap-1.5">
                    <Star className="h-6 w-6 text-[#9FA99D]/30" />
                    <p>No community reviews recorded yet.</p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
