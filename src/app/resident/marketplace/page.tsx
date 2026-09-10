import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Tag, MapPin, Clock, CheckCircle } from "lucide-react";
import { ListingStatus } from "@/types/database";

// Format currency
const formatMoney = (amount: number) => `₹${amount.toFixed(2)}`;

// Status badges using Deep Ink Loam stream tokens
const getStatusBadge = (status: ListingStatus) => {
  switch (status) {
    case "active":
      return (
        <span className="text-[11px] px-2 py-0.5 rounded-sm border border-[#4A7A8C]/40 bg-[#161D18] text-[#4A7A8C] font-mono">
          Active
        </span>
      );
    case "negotiating":
      return (
        <span className="text-[11px] px-2 py-0.5 rounded-sm border border-[#A89874]/40 bg-[#161D18] text-[#A89874] font-mono">
          Negotiating
        </span>
      );
    case "accepted":
      return (
        <span className="text-[11px] px-2 py-0.5 rounded-sm border border-[#5B7B54]/40 bg-[#161D18] text-[#5B7B54] font-mono">
          Accepted
        </span>
      );
    case "picked_up":
      return (
        <span className="text-[11px] px-2 py-0.5 rounded-sm border border-[#8A6D7C]/40 bg-[#161D18] text-[#8A6D7C] font-mono">
          Logistics
        </span>
      );
    case "completed":
      return (
        <span className="text-[11px] px-2 py-0.5 rounded-sm border border-[#5B7B54]/40 bg-[#161D18] text-[#5B7B54] font-mono">
          Completed
        </span>
      );
    case "cancelled":
      return (
        <span className="text-[11px] px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] text-[#9FA99D] font-mono">
          Cancelled
        </span>
      );
    default:
      return (
        <span className="text-[11px] px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] text-[#9FA99D] font-mono">
          {status}
        </span>
      );
  }
};

export default async function ResidentMarketplacePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Fetch resident's listings and their nested offers!
  const { data: listings, error } = await (supabase as any)
    .from("marketplace_listings")
    .select(
      `
            *,
            offers:marketplace_offers!marketplace_offers_listing_id_fkey(
                id,
                price_offered,
                proposed_pickup_time,
                status,
                recycler:recycler_profiles(business_name, total_rating)
            )
        `,
    )
    .eq("resident_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
  }

  const hasListings = listings && listings.length > 0;

  return (
    <div className="container max-w-5xl py-8 space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-2 border-b border-[#333D35]/50">
        <div>
          <h1 className="font-serif text-3xl font-normal tracking-tight text-[#EBE7DF]">
            Waste-to-Value Marketplace
          </h1>
          <p className="text-sm text-[#9FA99D] mt-1">
            Manage your recyclable waste listings and offers.
          </p>
        </div>
        <Button
          asChild
          size="default"
          className="bg-[#EBE7DF] text-[#161D18] hover:bg-[#EBE7DF]/90 font-medium rounded-sm shadow-none"
        >
          <Link href="/resident/marketplace/create">
            <Plus className="mr-2 h-4 w-4" /> Sell Waste
          </Link>
        </Button>
      </div>

      {!hasListings ? (
        <Card className="flex flex-col items-center justify-center p-12 text-center border border-dashed border-[#333D35] bg-[#161D18]/50 rounded-sm">
          <div className="h-16 w-16 rounded-full bg-[#232B25] border border-[#333D35] flex items-center justify-center mb-4">
            <Tag className="h-7 w-7 text-[#9FA99D]" />
          </div>
          <h3 className="font-serif text-xl font-normal text-[#EBE7DF] mb-2">
            You haven&apos;t listed anything yet
          </h3>
          <p className="text-sm text-[#9FA99D] max-w-sm mb-6">
            Turn your segregated recyclable waste into real value. List plastic,
            paper, or metal for nearby verified recyclers.
          </p>
          <Button asChild className="bg-[#EBE7DF] text-[#161D18] hover:bg-[#EBE7DF]/90 font-medium rounded-sm shadow-none">
            <Link href="/resident/marketplace/create">
              Create your first listing
            </Link>
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {listings.map((listing: any) => {
            const pendingOffers =
              listing.offers?.filter((o: any) => o.status === "pending") || [];
            const topOffer = pendingOffers.sort(
              (a: any, b: any) => b.price_offered - a.price_offered,
            )[0];

            return (
              <Card
                key={listing.id}
                className="overflow-hidden flex flex-col bg-[#232B25] border-[#333D35] rounded-sm hover:border-[#9FA99D]/40 transition-colors"
              >
                <CardHeader className="pb-3 border-b border-[#333D35]/50">
                  <div className="flex justify-between items-start mb-2">
                    <span className="capitalize text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#333D35] bg-[#161D18] text-[#9FA99D]">
                      {listing.category}
                    </span>
                    {getStatusBadge(listing.status)}
                  </div>
                  <CardTitle className="font-serif text-lg font-normal text-[#EBE7DF] line-clamp-1">
                    {listing.title}
                  </CardTitle>
                  <CardDescription className="flex items-center gap-1 mt-1 text-xs text-[#9FA99D]">
                    <MapPin className="h-3 w-3 text-[#9FA99D]" /> {listing.weight_kg}kg load
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-4 flex-grow space-y-4">
                  {/* Expected Pricing Context */}
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="bg-[#161D18] border border-[#333D35] p-2.5 rounded-sm">
                      <p className="text-[#9FA99D] text-[11px]">
                        You expect
                      </p>
                      <p className="font-mono text-sm text-[#EBE7DF] font-medium mt-0.5">
                        {listing.expected_price
                          ? formatMoney(listing.expected_price)
                          : "Open bid"}
                        /kg
                      </p>
                    </div>
                    <div className="bg-[#161D18] border border-[#333D35] p-2.5 rounded-sm">
                      <p className="text-[#4A7A8C] text-[11px]">
                        AI Guideline
                      </p>
                      <p className="font-mono text-sm text-[#EBE7DF] font-medium mt-0.5">
                        {listing.ai_suggested_price
                          ? formatMoney(listing.ai_suggested_price)
                          : "N/A"}
                        /kg
                      </p>
                    </div>
                  </div>

                  {/* Live Bids Overview */}
                  {listing.status === "active" && (
                    <div className="border border-[#333D35] rounded-sm p-3 bg-[#161D18] relative overflow-hidden">
                      {pendingOffers.length > 0 ? (
                        <>
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-xs font-medium text-[#EBE7DF] flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-[#A89874]" />{" "}
                              {pendingOffers.length} Active Bids
                            </span>
                            <span className="font-mono text-sm font-semibold text-[#5B7B54]">
                              {formatMoney(topOffer.price_offered)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#9FA99D] line-clamp-1">
                            Top bidder: {topOffer.recycler?.business_name} (⭐
                            {topOffer.recycler?.total_rating})
                          </p>
                        </>
                      ) : (
                        <div className="text-center py-2 relative z-10">
                          <p className="text-xs text-[#9FA99D] italic">
                            Waiting for recyclers...
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Accepted View */}
                  {listing.status === "accepted" && (
                    <div className="flex items-center gap-2 p-3 bg-[#161D18] text-[#EBE7DF] rounded-sm border border-[#5B7B54]/40">
                      <CheckCircle className="h-4 w-4 text-[#5B7B54] flex-shrink-0" />
                      <div className="text-xs">
                        <p className="font-medium text-[#EBE7DF]">Offer Accepted</p>
                        <p className="text-[#9FA99D] mt-0.5">
                          Awaiting scheduling & pickup.
                        </p>
                      </div>
                    </div>
                  )}
                </CardContent>
                <CardFooter className="pt-0 pb-4 px-6 border-t border-[#333D35]/50 mt-auto">
                  <Button
                    asChild
                    className={`w-full mt-4 rounded-sm font-medium ${
                      pendingOffers.length > 0 && listing.status === "active"
                        ? "bg-[#EBE7DF] text-[#161D18] hover:bg-[#EBE7DF]/90 shadow-none"
                        : "bg-[#161D18] text-[#EBE7DF] border border-[#333D35] hover:bg-[#232B25]"
                    }`}
                  >
                    <Link href={`/resident/marketplace/${listing.id}`}>
                      {listing.status === "active"
                        ? "Review Offers"
                        : "View Details"}
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}

          {/* Post Another Listing Card */}
          <Card className="flex flex-col items-center justify-center p-6 text-center border border-dashed border-[#333D35] bg-[#161D18]/40 hover:border-[#9FA99D]/40 transition-colors min-h-[300px] rounded-sm">
            <div className="h-12 w-12 rounded-full bg-[#232B25] border border-[#333D35] flex items-center justify-center mb-4">
              <Plus className="h-6 w-6 text-[#9FA99D]" />
            </div>
            <h3 className="font-serif text-lg font-normal text-[#EBE7DF] mb-1">Have more to sell?</h3>
            <p className="text-xs text-[#9FA99D] mb-6 max-w-xs">
              List additional recyclable waste for incoming verified recycler bids.
            </p>
            <Button asChild className="w-full bg-[#161D18] text-[#EBE7DF] border border-[#333D35] hover:bg-[#232B25] rounded-sm">
              <Link href="/resident/marketplace/create">
                Post Another Listing
              </Link>
            </Button>
          </Card>
        </div>
      )}
    </div>
  );
}
