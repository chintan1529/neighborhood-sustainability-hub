import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { formatDate } from "@/lib/utils";
import { Store, Tag, Clock, Calendar, Navigation } from "lucide-react";
import { getCategoryToken } from "@/lib/design-tokens";

export const dynamic = "force-dynamic";

export default async function RecyclerOffersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login/recycler");

  // Verify Recycler
  const { data: profile } = await (supabase as any)
    .from("recycler_profiles")
    .select("verification_status")
    .eq("id", user.id)
    .single();

  if (!profile || profile.verification_status !== "approved") {
    redirect("/recycler/verification");
  }

  const { data: offers, error } = await (supabase as any)
    .from("marketplace_offers")
    .select(
      `
            *,
            listing:marketplace_listings!marketplace_offers_listing_id_fkey (
                id,
                title,
                category,
                weight_kg,
                address_text,
                status,
                resident:profiles(full_name, avatar_url)
            )
        `,
    )
    .eq("recycler_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching offers:", error);
  }

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "accepted":
        return "border-[#5B7B54] text-[#5B7B54] bg-[#5B7B54]/10";
      case "rejected":
        return "border-[#8A6D7C] text-[#8A6D7C] bg-[#8A6D7C]/10";
      case "withdrawn":
        return "border-[#6E776C] text-[#6E776C] bg-[#6E776C]/10";
      case "pending":
      default:
        return "border-[#A89874] text-[#A89874] bg-[#A89874]/10";
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#333D35] pb-5">
        <h2 className="font-serif text-3xl text-[#EBE7DF] flex items-center gap-2.5">
          <Tag className="w-6 h-6 text-[#9FA99D]" />
          Procurement Tender Bids
        </h2>
        <p className="text-xs text-[#9FA99D] mt-1">
          Historical and active blind tender offers submitted to verified materials generators
        </p>
      </div>

      <div className="bg-[#232B25] border border-[#333D35]">
        <div className="p-5 border-b border-[#333D35]">
          <h3 className="font-serif text-lg text-[#EBE7DF]">Bid Manifest</h3>
          <p className="text-xs text-[#9FA99D] mt-0.5">
            Competitive pricing remains sealed until accepted by the lot generator
          </p>
        </div>

        <div className="p-5">
          {!offers || offers.length === 0 ? (
            <div className="text-center py-16">
              <Store className="mx-auto h-10 w-10 text-[#9FA99D] opacity-40 mb-3" />
              <p className="font-serif text-base text-[#EBE7DF]">No Active Tender Bids</p>
              <p className="text-xs text-[#9FA99D] mt-1">
                You have not placed any bids in this procurement period.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {offers.map((offer: any) => {
                const listing = offer.listing;
                const cat = getCategoryToken(listing?.category || "mixed");
                return (
                  <div
                    key={offer.id}
                    className="flex flex-col md:flex-row justify-between md:items-center bg-[#161D18] border border-[#333D35] p-5 gap-4"
                  >
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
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
                        <span
                          className={`inline-flex items-center px-2 py-0.5 text-[10px] font-mono border uppercase ${getStatusStyle(
                            offer.status,
                          )}`}
                        >
                          Offer: {offer.status}
                        </span>

                        {listing?.status === "accepted" &&
                          offer.status !== "accepted" && (
                            <span className="inline-flex items-center px-2 py-0.5 text-[10px] font-mono border border-[#8A6D7C] text-[#8A6D7C] bg-[#8A6D7C]/10">
                              Lot Settled Elsewhere
                            </span>
                          )}
                      </div>

                      <div>
                        <h4 className="font-serif text-base text-[#EBE7DF] truncate">
                          {listing?.title || "Listing Closed"}
                        </h4>
                        <div className="text-xs text-[#9FA99D] flex flex-wrap gap-x-4 gap-y-1 mt-1 font-mono">
                          <span className="flex items-center gap-1">
                            <Navigation className="w-3 h-3 text-[#9FA99D]" />
                            {listing?.weight_kg} kg batch
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3 text-[#9FA99D]" />
                            {formatDate(offer.created_at)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#232B25] p-4 border border-[#333D35] min-w-[220px] flex-shrink-0 space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[#9FA99D]">Tender Bid</span>
                        <span className="font-mono text-base text-[#EBE7DF]">
                          ₹{offer.price_offered}
                          <span className="text-[11px] text-[#9FA99D] ml-1">/kg</span>
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-xs pt-1 border-t border-[#333D35]">
                        <span className="text-[#9FA99D]">Target Window</span>
                        <span className="font-mono text-[11px] text-[#EBE7DF] flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-[#9FA99D]" />
                          {new Date(offer.proposed_pickup_time).toLocaleDateString("en-IN", {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </div>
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
