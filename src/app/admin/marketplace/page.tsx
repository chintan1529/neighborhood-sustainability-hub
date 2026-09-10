import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin } from "lucide-react";
import MapLoader from "@/components/marketplace/map-loader";
import { getCategoryToken } from "@/lib/design-tokens";

export default async function AdminMarketplacePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if ((profile as any)?.role !== "admin") redirect("/");

  // Fetch all marketplace listings globally
  const { data: listings } = await (supabase as any)
    .from("marketplace_listings")
    .select(
      `
            id,
            title,
            category,
            status,
            weight_kg,
            expected_price,
            created_at,
            resident:profiles!resident_id(full_name),
            offers:marketplace_offers(count)
        `,
    )
    .order("created_at", { ascending: false });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#5B7B54]/60 bg-[#161D18] text-[#5B7B54]">Active Lot</span>;
      case "completed":
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#4A7A8C]/60 bg-[#161D18] text-[#4A7A8C]">Settled</span>;
      default:
        return <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] text-[#9FA99D] capitalize">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#333D35]">
        <h1 className="font-serif text-3xl text-[#EBE7DF]">
          Marketplace Exchange Oversight
        </h1>
        <p className="text-xs text-[#9FA99D] mt-1">
          Monitor secondary material tenders, peer-to-peer feedstock transactions, and pricing integrity
        </p>
      </div>

      <div className="border border-[#333D35] rounded-sm overflow-hidden">
        <MapLoader listings={listings || []} height="320px" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {(listings || []).map((listing: any) => {
          const stream = getCategoryToken(listing.category);
          return (
            <Card key={listing.id} className="bg-[#232B25] border-[#333D35] rounded-sm hover:border-[#9FA99D]/40 transition-colors flex flex-col justify-between">
              <CardHeader className="pb-3 border-b border-[#333D35]">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] flex items-center gap-1.5">
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: stream.color }}
                    />
                    <span className="text-[#EBE7DF] capitalize">{stream.name}</span>
                  </span>
                  {getStatusBadge(listing.status)}
                </div>
                <CardTitle className="font-serif text-base text-[#EBE7DF] line-clamp-1">
                  {listing.title}
                </CardTitle>
                <p className="text-[11px] font-mono text-[#9FA99D] mt-0.5">
                  Origin: {listing.resident?.full_name || "Community Member"}
                </p>
              </CardHeader>
              <CardContent className="py-3 flex justify-between items-center text-xs">
                <div className="flex items-center gap-1.5 text-[#9FA99D] font-mono">
                  <MapPin className="w-3.5 h-3.5 text-[#5B7B54]" /> {listing.weight_kg} kg gross
                </div>
                <div className="font-mono text-xs text-[#EBE7DF]">
                  {listing.expected_price
                    ? `₹${listing.expected_price}/kg`
                    : "Floating Tender"}
                </div>
              </CardContent>
              <div className="p-3 border-t border-[#333D35] bg-[#19211B] flex justify-between items-center text-[11px] font-mono">
                <span className="text-[#9FA99D]">
                  {listing.offers?.[0]?.count || 0} Bid Proposals
                </span>
                <span className="text-[#EBE7DF] hover:underline cursor-pointer">
                  Inspect Tender
                </span>
              </div>
            </Card>
          );
        })}
      </div>

      {(!listings || listings.length === 0) && (
        <div className="text-center py-16 text-xs text-[#9FA99D] bg-[#232B25] border border-[#333D35] rounded-sm">
          No secondary material exchange listings recorded in the active ledger.
        </div>
      )}
    </div>
  );
}
