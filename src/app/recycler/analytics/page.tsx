import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import {
  BarChart3,
  TrendingUp,
  ShieldCheck,
  Star,
  IndianRupee,
  Tag,
  Target,
} from "lucide-react";
import { getCategoryToken } from "@/lib/design-tokens";

export default async function RecyclerAnalyticsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login/recycler");

  // Fetch comprehensive stats
  const { data: stats } = await (supabase as any)
    .from("recycler_analytics_summary")
    .select("*")
    .eq("recycler_id", user.id)
    .single();

  // Fetch category breakdown from completed transactions
  const { data: categoryBreakdown } = await (supabase as any)
    .from("marketplace_transactions")
    .select("listing:marketplace_listings(category), total_estimated_price")
    .eq("recycler_id", user.id)
    .eq("status", "completed");

  // Aggregate by category
  const categoryStats: Record<string, { count: number; total: number }> = {};
  categoryBreakdown?.forEach((tx: any) => {
    const cat = tx.listing?.category || "unknown";
    if (!categoryStats[cat]) categoryStats[cat] = { count: 0, total: 0 };
    categoryStats[cat].count++;
    categoryStats[cat].total += tx.total_estimated_price || 0;
  });

  // Fetch recent reviews
  const { data: reviews } = await (supabase as any)
    .from("transaction_reviews")
    .select(
      "*, reviewer:profiles!transaction_reviews_reviewer_id_fkey(full_name)",
    )
    .eq("reviewee_id", user.id)
    .order("created_at", { ascending: false })
    .limit(5);

  const completionRate = stats?.total_transactions
    ? Math.round(
        (stats.completed_transactions / stats.total_transactions) * 100,
      )
    : 0;

  return (
    <div className="space-y-8">
      <div className="border-b border-[#333D35] pb-5">
        <h2 className="font-serif text-3xl text-[#EBE7DF] flex items-center gap-2.5">
          <BarChart3 className="w-6 h-6 text-[#9FA99D]" />
          Operational Telemetry & Yield
        </h2>
        <p className="text-xs text-[#9FA99D] mt-1">
          Yield analytics, material stream settlement values, and counterparty compliance scores
        </p>
      </div>

      {/* Top Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="p-5 bg-[#232B25] border border-[#333D35]">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-[#9FA99D]">Compliance Trust Index</p>
            <ShieldCheck className="w-4 h-4 text-[#5B7B54]" />
          </div>
          <p className="font-serif text-3xl font-mono text-[#EBE7DF]">
            {stats?.trust_score || 0}
            <span className="text-xs text-[#9FA99D] ml-1">/100</span>
          </p>
        </div>

        <div className="p-5 bg-[#232B25] border border-[#333D35]">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-[#9FA99D]">Gross Settled Volume</p>
            <IndianRupee className="w-4 h-4 text-[#9FA99D]" />
          </div>
          <p className="font-serif text-3xl font-mono text-[#EBE7DF]">
            ₹{Math.round(stats?.total_earnings || 0).toLocaleString()}
          </p>
        </div>

        <div className="p-5 bg-[#232B25] border border-[#333D35]">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-[#9FA99D]">Intake Execution Rate</p>
            <Target className="w-4 h-4 text-[#A89874]" />
          </div>
          <p className="font-serif text-3xl font-mono text-[#EBE7DF]">{completionRate}%</p>
        </div>

        <div className="p-5 bg-[#232B25] border border-[#333D35]">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-[#9FA99D]">Quality Index</p>
            <Star className="w-4 h-4 text-[#A89874]" />
          </div>
          <p className="font-serif text-3xl font-mono text-[#EBE7DF]">
            {(stats?.total_rating || 0).toFixed(1)}{" "}
            <span className="text-xs text-[#9FA99D] ml-0.5">★</span>
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Category Breakdown */}
        <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-4">
          <div className="border-b border-[#333D35] pb-3">
            <h3 className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
              <Tag className="w-4 h-4 text-[#9FA99D]" />
              Material Stream Breakdown
            </h3>
            <p className="text-xs text-[#9FA99D] mt-0.5">
              Settlement value and transaction volume per waste stream
            </p>
          </div>

          <div>
            {Object.keys(categoryStats).length === 0 ? (
              <div className="text-center py-10">
                <BarChart3 className="mx-auto h-8 w-8 text-[#9FA99D] opacity-40 mb-2" />
                <p className="text-xs text-[#9FA99D]">
                  No completed material settlements logged yet.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {Object.entries(categoryStats)
                  .sort(([, a], [, b]) => b.total - a.total)
                  .map(([catKey, data]) => {
                    const cat = getCategoryToken(catKey);
                    const maxTotal = Math.max(
                      ...Object.values(categoryStats).map((d) => d.total),
                    );
                    const percentage =
                      maxTotal > 0 ? (data.total / maxTotal) * 100 : 0;
                    return (
                      <div key={catKey} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span
                            className="inline-flex items-center px-2 py-0.5 text-[10px] font-mono border"
                            style={{
                              borderColor: cat.color,
                              color: cat.color,
                              backgroundColor: `${cat.color}15`,
                            }}
                          >
                            {cat.name}
                          </span>
                          <span className="font-mono text-[#EBE7DF]">
                            ₹{Math.round(data.total).toLocaleString()}
                            <span className="text-[#9FA99D] ml-1.5">
                              ({data.count} lots)
                            </span>
                          </span>
                        </div>
                        <div className="w-full bg-[#161D18] h-1.5 border border-[#333D35]">
                          <div
                            className="h-full transition-all duration-500"
                            style={{
                              width: `${percentage}%`,
                              backgroundColor: cat.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>

        {/* Recent Reviews */}
        <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-4">
          <div className="border-b border-[#333D35] pb-3">
            <h3 className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
              <Star className="w-4 h-4 text-[#9FA99D]" />
              Counterparty Audit Reviews
            </h3>
            <p className="text-xs text-[#9FA99D] mt-0.5">
              Verified feedback from generators and municipalities
            </p>
          </div>

          <div>
            {!reviews?.length ? (
              <div className="text-center py-10">
                <Star className="mx-auto h-8 w-8 text-[#9FA99D] opacity-40 mb-2" />
                <p className="text-xs text-[#9FA99D]">No audit records on file yet.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {reviews.map((review: any) => (
                  <div
                    key={review.id}
                    className="bg-[#161D18] border border-[#333D35] p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-xs text-[#EBE7DF]">
                        {review.reviewer?.full_name || "Enterprise Generator"}
                      </p>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3 h-3 ${
                              i < review.rating
                                ? "text-[#A89874] fill-[#A89874]"
                                : "text-[#333D35]"
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    {review.comment && (
                      <p className="text-xs text-[#9FA99D] italic">
                        &ldquo;{review.comment}&rdquo;
                      </p>
                    )}
                    <p className="text-[10px] font-mono text-[#9FA99D]">
                      {new Date(review.created_at).toLocaleDateString("en-IN", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Activity Summary */}
      <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-4">
        <h3 className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-[#9FA99D]" />
          Operations Summary
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="text-center p-4 bg-[#161D18] border border-[#333D35]">
            <p className="font-serif text-2xl font-mono text-[#EBE7DF]">{stats?.total_offers || 0}</p>
            <p className="text-xs text-[#9FA99D] mt-1">Total Tenders Logged</p>
          </div>
          <div className="text-center p-4 bg-[#161D18] border border-[#333D35]">
            <p className="font-serif text-2xl font-mono text-[#EBE7DF]">
              {stats?.accepted_offers || 0}
            </p>
            <p className="text-xs text-[#9FA99D] mt-1">Accepted Bids</p>
          </div>
          <div className="text-center p-4 bg-[#161D18] border border-[#333D35]">
            <p className="font-serif text-2xl font-mono text-[#EBE7DF]">
              {stats?.completed_transactions || 0}
            </p>
            <p className="text-xs text-[#9FA99D] mt-1">Intake Clearances</p>
          </div>
          <div className="text-center p-4 bg-[#161D18] border border-[#333D35]">
            <p className="font-serif text-2xl font-mono text-[#EBE7DF]">
              ₹{Math.round(stats?.monthly_earnings || 0).toLocaleString()}
            </p>
            <p className="text-xs text-[#9FA99D] mt-1">
              Current Cycle Settlement
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
