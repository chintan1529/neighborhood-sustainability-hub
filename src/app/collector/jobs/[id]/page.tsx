import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  MapPin,
  Clock,
  Package,
  ArrowLeft,
  CheckCircle,
  XCircle,
  Play,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import Link from "next/link";
import { getCategoryToken } from "@/lib/design-tokens";

interface JobDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function JobDetailPage({ params }: JobDetailPageProps) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  // Fetch the job details
  const { data: job, error } = await supabase
    .from("waste_reports")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !job) {
    notFound();
  }

  // Verify this job is assigned to the current collector
  if (job.assigned_to !== user.id) {
    redirect("/collector");
  }

  const wasteType = job.confirmed_class || job.predicted_class || "mixed";
  const cat = getCategoryToken(wasteType);

  const statusStyles: Record<string, string> = {
    assigned: "border-[#4A7A8C] text-[#4A7A8C] bg-[#4A7A8C]/10",
    in_progress: "border-[#A89874] text-[#A89874] bg-[#A89874]/10",
    completed: "border-[#5B7B54] text-[#5B7B54] bg-[#5B7B54]/10",
    cancelled: "border-[#8A6D7C] text-[#8A6D7C] bg-[#8A6D7C]/10",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link
          href="/collector"
          className="inline-flex items-center gap-1.5 text-xs text-[#9FA99D] hover:text-[#EBE7DF] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Collector Dispatches
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#333D35] pb-5">
        <div>
          <h2 className="font-serif text-3xl text-[#EBE7DF] capitalize">
            {cat.name} Pickup Assignment
          </h2>
          <p className="text-xs font-mono text-[#9FA99D] mt-1">
            Ticket ID: {job.id}
          </p>
        </div>
        <span
          className={`inline-flex items-center px-2.5 py-1 text-xs font-mono border self-start sm:self-auto ${
            statusStyles[job.status] || "border-[#333D35] text-[#9FA99D]"
          }`}
        >
          {job.status === "in_progress" ? "In Progress" : job.status}
        </span>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Job Details Card */}
        <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-6">
          <div>
            <h3 className="font-serif text-lg text-[#EBE7DF]">
              Manifest & Location
            </h3>
            <p className="text-xs text-[#9FA99D] mt-0.5">
              Verified coordinates and reporter notes for pickup
            </p>
          </div>

          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 text-[#9FA99D] mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs text-[#9FA99D]">Address</p>
                <p className="text-[#EBE7DF] font-medium mt-0.5">
                  {job.address_text || "No address specified"}
                </p>
                {job.landmark && (
                  <p className="text-xs text-[#9FA99D] mt-0.5">
                    Landmark: {job.landmark}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Package className="h-4 w-4 text-[#9FA99D] mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs text-[#9FA99D]">Classification</p>
                <p className="text-[#EBE7DF] font-medium mt-0.5 capitalize">
                  {cat.name} Stream
                </p>
                {job.quantity_estimate && (
                  <p className="text-xs text-[#9FA99D] mt-0.5">
                    Quantity: {job.quantity_estimate}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="h-4 w-4 text-[#9FA99D] mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-xs text-[#9FA99D]">Timeline</p>
                <p className="text-[#EBE7DF] mt-0.5 text-xs font-mono">
                  Reported: {formatDate(job.created_at)}
                </p>
                {job.assigned_at && (
                  <p className="text-[#9FA99D] text-xs font-mono mt-0.5">
                    Assigned: {formatDate(job.assigned_at)}
                  </p>
                )}
              </div>
            </div>

            {job.notes && (
              <div className="pt-3 border-t border-[#333D35]">
                <p className="text-xs text-[#9FA99D] mb-1">Notes from Reporter</p>
                <p className="text-xs text-[#EBE7DF] leading-relaxed italic bg-[#161D18] p-3 border border-[#333D35]">
                  &ldquo;{job.notes}&rdquo;
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Actions Card */}
        <div className="bg-[#232B25] border border-[#333D35] p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-serif text-lg text-[#EBE7DF]">
              Operational Controls
            </h3>
            <p className="text-xs text-[#9FA99D] mt-0.5">
              Advance the dispatch status lifecycle
            </p>

            <div className="mt-6 space-y-4">
              {job.status === "assigned" && (
                <form
                  action={async () => {
                    "use server";
                    const sb = await createClient();
                    await sb
                      .from("waste_reports")
                      .update({ status: "in_progress" })
                      .eq("id", id);
                    revalidatePath(`/collector/jobs/${id}`);
                  }}
                >
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium bg-[#EBE7DF] text-[#161D18] hover:bg-[#DCD7CD] transition-colors"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Begin Transit (Mark In Progress)
                  </button>
                </form>
              )}

              {job.status === "in_progress" && (
                <form
                  action={async () => {
                    "use server";
                    const sb = await createClient();
                    const {
                      data: { user: currentUser },
                    } = await sb.auth.getUser();
                    if (!currentUser) return;

                    // Call the complete_report RPC function
                    await sb.rpc("complete_report", {
                      p_report_id: id,
                      p_collector_id: currentUser.id,
                      p_completion_photo_url: null,
                      p_completion_notes: "Completed via collector dashboard",
                    });

                    // Clear the collector's active claim
                    await sb
                      .from("profiles")
                      .update({ active_claim_id: null })
                      .eq("id", currentUser.id);

                    revalidatePath("/collector");
                    redirect("/collector");
                  }}
                >
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium bg-[#5B7B54] text-[#EBE7DF] hover:bg-[#4E6B48] transition-colors"
                  >
                    <CheckCircle className="h-4 w-4" />
                    Complete Pickup & Log Weight
                  </button>
                </form>
              )}

              {(job.status === "assigned" || job.status === "in_progress") && (
                <form
                  action={async () => {
                    "use server";
                    const sb = await createClient();
                    const {
                      data: { user: currentUser },
                    } = await sb.auth.getUser();
                    if (!currentUser) return;

                    await sb
                      .from("waste_reports")
                      .update({
                        status: "pending",
                        assigned_to: null,
                        assigned_at: null,
                      })
                      .eq("id", id);

                    // Clear active claim
                    await sb
                      .from("collector_claims")
                      .update({
                        is_active: false,
                        cancelled_at: new Date().toISOString(),
                      })
                      .eq("report_id", id)
                      .eq("collector_id", currentUser.id);

                    await sb
                      .from("profiles")
                      .update({ active_claim_id: null })
                      .eq("id", currentUser.id);

                    revalidatePath("/collector");
                    redirect("/collector");
                  }}
                >
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs text-[#9FA99D] border border-[#333D35] hover:text-[#EBE7DF] hover:border-[#8A6D7C] transition-colors"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Release Back to Dispatch Pool
                  </button>
                </form>
              )}

              {job.status === "completed" && (
                <div className="text-center py-6 border border-[#333D35] bg-[#161D18]">
                  <CheckCircle className="h-8 w-8 text-[#5B7B54] mx-auto mb-2" />
                  <p className="font-serif text-base text-[#EBE7DF]">
                    Pickup Verified & Completed
                  </p>
                  {job.completed_at && (
                    <p className="text-xs font-mono text-[#9FA99D] mt-1">
                      Finalized on {formatDate(job.completed_at)}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Photo Preview */}
      {job.photo_url && (
        <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-3">
          <h3 className="font-serif text-lg text-[#EBE7DF]">
            Field Photographic Evidence
          </h3>
          <div className="bg-[#161D18] p-2 border border-[#333D35] inline-block">
            <img
              src={job.photo_url}
              alt="Waste verification photograph"
              className="max-h-96 w-auto object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
