import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/utils";
import { CheckCircle, XCircle } from "lucide-react";
import { getCategoryToken } from "@/lib/design-tokens";

export default async function CollectorHistoryPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  // Fetch completed/cancelled claims for this collector
  const { data: completedJobs } = await supabase
    .from("waste_reports")
    .select("*")
    .eq("assigned_to", user.id)
    .in("status", ["completed", "cancelled"])
    .order("completed_at", { ascending: false })
    .limit(50);

  return (
    <div className="space-y-6">
      <div className="border-b border-[#333D35] pb-5">
        <h1 className="font-serif text-3xl text-[#EBE7DF]">
          Historical Field Log
        </h1>
        <p className="text-xs text-[#9FA99D] mt-1">
          Archived ledger of fulfilled and released collection dispatches
        </p>
      </div>

      <div className="bg-[#232B25] border border-[#333D35]">
        <div className="p-5 border-b border-[#333D35]">
          <h2 className="font-serif text-lg text-[#EBE7DF]">Dispatched Work History</h2>
          <p className="text-xs text-[#9FA99D] mt-0.5">Chronological record of verified pickups</p>
        </div>

        <div className="p-5">
          {!completedJobs || completedJobs.length === 0 ? (
            <p className="text-xs text-[#9FA99D] text-center py-12">
              No completed dispatches recorded yet in this cycle.
            </p>
          ) : (
            <div className="divide-y divide-[#333D35]">
              {completedJobs.map((job) => {
                const wasteType = job.confirmed_class || job.predicted_class || "mixed";
                const cat = getCategoryToken(wasteType);
                return (
                  <div
                    key={job.id}
                    className="py-4 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-serif text-base text-[#EBE7DF] capitalize">
                          {cat.name} Stream
                        </span>
                        {job.status === "completed" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono border border-[#5B7B54] text-[#5B7B54] bg-[#5B7B54]/10">
                            <CheckCircle className="h-3 w-3" />
                            Completed
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono border border-[#8A6D7C] text-[#8A6D7C] bg-[#8A6D7C]/10">
                            <XCircle className="h-3 w-3" />
                            Released
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#9FA99D] truncate max-w-md">
                        {job.address_text || "Unspecified pickup coordinates"}
                      </p>
                      <p className="text-[11px] font-mono text-[#9FA99D]">
                        {job.completed_at
                          ? formatDate(job.completed_at)
                          : formatDate(job.updated_at)}
                      </p>
                    </div>

                    <div className="text-right flex-shrink-0">
                      {job.status === "completed" && job.points_awarded > 0 && (
                        <span className="text-xs font-mono px-2 py-1 bg-[#161D18] border border-[#333D35] text-[#EBE7DF]">
                          +{job.points_awarded} pts
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
