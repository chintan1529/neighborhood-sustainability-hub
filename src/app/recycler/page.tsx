import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Tag,
  ShoppingBag,
  Truck,
  IndianRupee,
  Star,
  ShieldCheck,
  Clock,
  Store,
} from "lucide-react";
import { getCategoryToken } from "@/lib/design-tokens";

export default async function RecyclerDashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login/recycler");

  // Check recycler profile
  const { data: recyclerProfile } = await (supabase as any)
    .from("recycler_profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!recyclerProfile) {
    redirect("/recycler/verification");
  }

  if (recyclerProfile.verification_status === "pending") {
    redirect("/recycler/verification");
  }

  // Fetch dashboard stats
  const { data: stats } = await (supabase as any)
    .from("recycler_analytics_summary")
    .select("*")
    .eq("recycler_id", user.id)
    .single();

  // Fetch recent offers
  const { data: recentOffers } = await (supabase as any)
    .from("marketplace_offers")
    .select(
      `
            id, price_offered, status, created_at,
            listing:marketplace_listings(title, category, weight_kg)
        `,
    )
    .eq("recycler_id", user.id)
    .order("created_at", { ascending: false })
    .limit(5);

  // Fetch pending pickups
  const { data: pendingPickups } = await (supabase as any)
    .from("marketplace_transactions")
    .select(
      `
            id, scheduled_pickup_time, status, total_estimated_price,
            listing:marketplace_listings(title, category, address_text)
        `,
    )
    .eq("recycler_id", user.id)
    .in("status", ["confirmed", "picked_up"])
    .order("scheduled_pickup_time", { ascending: true })
    .limit(5);

  const kpis = [
    {
      label: "Active Bids",
      value: stats?.pending_offers || 0,
      icon: Tag,
    },
    {
      label: "Accepted Batches",
      value: stats?.accepted_offers || 0,
      icon: ShoppingBag,
    },
    {
      label: "Fulfilled Pickups",
      value: stats?.completed_transactions || 0,
      icon: Truck,
    },
    {
      label: "Settled Value",
      value: `₹${Math.round(stats?.monthly_earnings || 0).toLocaleString()}`,
      icon: IndianRupee,
    },
    {
      label: "Quality Rating",
      value: `${(stats?.total_rating || 0).toFixed(1)} ★`,
      icon: Star,
    },
    {
      label: "Verification Trust",
      value: `${stats?.trust_score || 0}/100`,
      icon: ShieldCheck,
    },
  ];

  const getStatusBadge = (status: string) => {
    const isAccepted = status === "accepted" || status === "confirmed" || status === "completed";
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 text-[11px] font-mono border ${
          isAccepted
            ? "border-[#5B7B54] text-[#5B7B54] bg-[#5B7B54]/10"
            : "border-[#A89874] text-[#A89874] bg-[#A89874]/10"
        }`}
      >
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#333D35] pb-5">
        <div>
          <h1 className="font-serif text-3xl text-[#EBE7DF]">
            Materials Intake Terminal
          </h1>
          <p className="text-xs text-[#9FA99D] mt-1">
            Certified partner operations for{" "}
            <span className="font-medium text-[#EBE7DF]">
              {recyclerProfile.business_name}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          {recyclerProfile.verification_status === "approved" && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono border border-[#5B7B54] text-[#5B7B54] bg-[#5B7B54]/10">
              <ShieldCheck className="w-3.5 h-3.5" />
              Verified Facility
            </span>
          )}
          <Link
            href="/recycler/marketplace"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#EBE7DF] text-[#161D18] hover:bg-[#DCD7CD] transition-colors"
          >
            <Store className="h-3.5 w-3.5" />
            Marketplace Feed
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="p-5 bg-[#232B25] border border-[#333D35]"
            >
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-[#9FA99D]">
                  {kpi.label}
                </p>
                <Icon className="h-4 w-4 text-[#9FA99D]" />
              </div>
              <p className="font-serif text-3xl text-[#EBE7DF] font-mono font-normal">
                {kpi.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Offers */}
        <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#333D35] pb-3">
            <div>
              <h3 className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#9FA99D]" />
                Recent Stream Bids
              </h3>
              <p className="text-xs text-[#9FA99D] mt-0.5">Active procurement submissions</p>
            </div>
            <Link
              href="/recycler/offers"
              className="text-xs text-[#9FA99D] hover:text-[#EBE7DF] transition-colors"
            >
              Inspect All
            </Link>
          </div>

          <div>
            {!recentOffers?.length ? (
              <div className="text-center py-10">
                <p className="text-xs text-[#9FA99D] mb-2">No active stream offers logged</p>
                <Link
                  href="/recycler/marketplace"
                  className="text-xs text-[#EBE7DF] underline underline-offset-4"
                >
                  Browse Available Stock
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {recentOffers.map((offer: any) => {
                  const cat = getCategoryToken(offer.listing?.category || "mixed");
                  return (
                    <div
                      key={offer.id}
                      className="flex items-center justify-between p-3 bg-[#161D18] border border-[#333D35]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-serif text-sm text-[#EBE7DF] truncate">
                          {offer.listing?.title || "Materials Lot"}
                        </p>
                        <p className="text-xs text-[#9FA99D] mt-0.5">
                          <span style={{ color: cat.color }}>{cat.name}</span> · {offer.listing?.weight_kg}kg batch
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0 ml-3 space-y-1">
                        <p className="font-mono text-sm text-[#EBE7DF]">
                          ₹{offer.price_offered}/kg
                        </p>
                        {getStatusBadge(offer.status)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Pending Pickups */}
        <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#333D35] pb-3">
            <div>
              <h3 className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#9FA99D]" />
                Scheduled Intake & Transit
              </h3>
              <p className="text-xs text-[#9FA99D] mt-0.5">
                Upcoming vendor pickups awaiting settlement
              </p>
            </div>
            <Link
              href="/recycler/pickups"
              className="text-xs text-[#9FA99D] hover:text-[#EBE7DF] transition-colors"
            >
              Inspect All
            </Link>
          </div>

          <div>
            {!pendingPickups?.length ? (
              <div className="text-center py-10">
                <p className="text-xs text-[#9FA99D]">No pending freight collections scheduled</p>
              </div>
            ) : (
              <div className="space-y-2">
                {pendingPickups.map((pickup: any) => (
                  <div
                    key={pickup.id}
                    className="p-3 bg-[#161D18] border border-[#333D35] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-serif text-sm text-[#EBE7DF] truncate">
                        {pickup.listing?.title || "Scheduled Lot"}
                      </p>
                      {getStatusBadge(pickup.status)}
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#9FA99D]">
                      <span className="flex items-center gap-1.5 font-mono">
                        <Clock className="w-3.5 h-3.5" />
                        {new Date(pickup.scheduled_pickup_time).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      <span className="font-mono text-[#EBE7DF] font-medium">
                        ₹{Math.round(pickup.total_estimated_price)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
