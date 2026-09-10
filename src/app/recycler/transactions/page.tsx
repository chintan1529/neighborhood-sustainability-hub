import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import {
  Receipt,
  CheckCircle2,
  XCircle,
  Clock,
  IndianRupee,
} from "lucide-react";
import { getCategoryToken } from "@/lib/design-tokens";

export default async function RecyclerTransactionsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login/recycler");

  const { data: transactions, error } = await (supabase as any)
    .from("marketplace_transactions")
    .select(
      `
            *,
            listing:marketplace_listings(title, category, weight_kg),
            resident:profiles!marketplace_transactions_resident_id_fkey(full_name)
        `,
    )
    .eq("recycler_id", user.id)
    .order("created_at", { ascending: false });

  if (error) console.error("Error fetching transactions:", error);

  const completedTotal =
    transactions
      ?.filter((t: any) => t.status === "completed")
      .reduce(
        (sum: number, t: any) => sum + (t.total_estimated_price || 0),
        0,
      ) || 0;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return (
          <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-mono border border-[#5B7B54] text-[#5B7B54] bg-[#5B7B54]/10">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Settled
          </span>
        );
      case "cancelled":
        return (
          <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-mono border border-[#8A6D7C] text-[#8A6D7C] bg-[#8A6D7C]/10">
            <XCircle className="w-3 h-3 mr-1" />
            Cancelled
          </span>
        );
      case "confirmed":
        return (
          <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-mono border border-[#4A7A8C] text-[#4A7A8C] bg-[#4A7A8C]/10">
            <Clock className="w-3 h-3 mr-1" />
            Scheduled
          </span>
        );
      case "picked_up":
        return (
          <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-mono border border-[#A89874] text-[#A89874] bg-[#A89874]/10">
            <Clock className="w-3 h-3 mr-1" />
            In Transit
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-mono border border-[#333D35] text-[#9FA99D]">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#333D35] pb-5">
        <h2 className="font-serif text-3xl text-[#EBE7DF] flex items-center gap-2.5">
          <Receipt className="w-6 h-6 text-[#9FA99D]" />
          Financial Settlement Ledger
        </h2>
        <p className="text-xs text-[#9FA99D] mt-1">
          Auditable registry of completed procurement settlements and weight payouts
        </p>
      </div>

      {/* Summary Card */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="p-5 bg-[#232B25] border border-[#333D35]">
          <p className="text-xs text-[#9FA99D]">Total Procurements</p>
          <p className="font-serif text-3xl font-mono text-[#EBE7DF] mt-1">
            {transactions?.length || 0}
          </p>
        </div>
        <div className="p-5 bg-[#232B25] border border-[#333D35]">
          <p className="text-xs text-[#9FA99D]">Settled Lots</p>
          <p className="font-serif text-3xl font-mono text-[#EBE7DF] mt-1">
            {transactions?.filter((t: any) => t.status === "completed").length || 0}
          </p>
        </div>
        <div className="p-5 bg-[#232B25] border border-[#333D35]">
          <p className="text-xs text-[#9FA99D]">Total Disbursed Volume</p>
          <p className="font-serif text-3xl font-mono text-[#EBE7DF] mt-1 flex items-center">
            <IndianRupee className="w-5 h-5 text-[#9FA99D] mr-0.5" />
            {Math.round(completedTotal).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Transaction List */}
      <div className="bg-[#232B25] border border-[#333D35]">
        <div className="p-5 border-b border-[#333D35]">
          <h3 className="font-serif text-lg text-[#EBE7DF]">Settlement Registry</h3>
          <p className="text-xs text-[#9FA99D] mt-0.5">Chronological settlement manifests</p>
        </div>
        <div className="p-5">
          {!transactions?.length ? (
            <div className="text-center py-12">
              <Receipt className="mx-auto h-8 w-8 text-[#9FA99D] opacity-40 mb-2" />
              <p className="text-xs text-[#9FA99D]">
                No completed material transactions logged yet.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {transactions.map((tx: any) => {
                const cat = getCategoryToken(tx.listing?.category || "mixed");
                return (
                  <div
                    key={tx.id}
                    className="flex flex-col sm:flex-row justify-between sm:items-center bg-[#161D18] border border-[#333D35] p-4 gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                        <h4 className="font-serif text-base text-[#EBE7DF] truncate">
                          {tx.listing?.title || "Materials Batch"}
                        </h4>
                        {getStatusBadge(tx.status)}
                      </div>
                      <p className="text-xs text-[#9FA99D] font-mono">
                        <span style={{ color: cat.color }}>{cat.name}</span> · {tx.listing?.weight_kg}kg ·
                        Generator: {tx.resident?.full_name || "N/A"} ·
                        {new Date(tx.created_at).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                        })}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-mono text-base text-[#EBE7DF]">
                        ₹{Math.round(tx.total_estimated_price)}
                      </p>
                      <p className="text-[11px] font-mono text-[#9FA99D]">
                        ₹{tx.final_price_per_kg}/kg · {tx.payment_mode}
                      </p>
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
