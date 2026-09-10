import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Store, Tag } from "lucide-react";
import Link from "next/link";

export function MarketplaceWidget({ listings }: { listings: any[] }) {
  if (!listings || listings.length === 0) {
    return (
      <Card className="h-full border border-dashed border-[#333D35] bg-[#161D18]/50">
        <CardHeader className="pb-2 border-b border-[#333D35]/50">
          <CardTitle className="text-lg font-serif font-normal text-[#EBE7DF] flex items-center gap-2">
            <Store className="w-4 h-4 text-[#9FA99D]" /> Marketplace
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center py-6 text-center text-[#9FA99D]">
          <Tag className="w-7 h-7 mb-2 text-[#9FA99D]/60" />
          <p className="text-sm font-medium text-[#EBE7DF]">No Active Listings</p>
          <p className="text-xs mt-1 px-4 text-[#9FA99D]">
            Got recyclables? Connect with local verified recyclers.
          </p>
          <Link
            href="/resident/marketplace/create"
            className="text-xs text-[#EBE7DF] font-medium mt-4 px-3 py-1.5 rounded-sm border border-[#333D35] hover:bg-[#232B25] transition-colors"
          >
            Start Selling
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full bg-[#232B25] border-[#333D35]">
      <CardHeader className="pb-3 border-b border-[#333D35]">
        <div className="flex justify-between items-center">
          <CardTitle className="text-lg font-serif font-normal text-[#EBE7DF] flex items-center gap-2">
            <Store className="w-4 h-4 text-[#9FA99D]" /> Active Listings
          </CardTitle>
          <Link
            href="/resident/marketplace"
            className="text-xs text-[#9FA99D] hover:text-[#EBE7DF] transition-colors"
          >
            View All
          </Link>
        </div>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="space-y-2.5">
          {listings.map((listing) => {
            const offerCount =
              listing.offers?.filter((o: any) => o.status === "pending")
                .length || 0;
            const hasAccepted = listing.status === "accepted";

            return (
              <Link
                key={listing.id}
                href={`/resident/marketplace/${listing.id}`}
                className="block group"
              >
                <div className="flex justify-between items-center p-3 rounded-sm border border-[#333D35] bg-[#161D18] hover:border-[#9FA99D]/40 transition-colors relative overflow-hidden">
                  {hasAccepted && (
                    <div className="absolute left-0 top-0 w-1 h-full bg-[#5B7B54]" />
                  )}
                  <div className="ml-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-sm text-[#EBE7DF] line-clamp-1 group-hover:text-white transition-colors">
                        {listing.title}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <Badge
                        variant="outline"
                        className="capitalize text-[10px] px-1.5 py-0 h-4 border-[#333D35] bg-[#232B25] text-[#9FA99D]"
                      >
                        {listing.category}
                      </Badge>
                      <span className="text-[#9FA99D] text-[11px]">
                        {listing.weight_kg}kg load
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    {hasAccepted ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-sm border border-[#5B7B54]/40 bg-[#5B7B54]/10 text-[#5B7B54] font-medium">
                        Accepted
                      </span>
                    ) : offerCount > 0 ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-sm border border-[#A89874]/40 bg-[#A89874]/10 text-[#A89874] font-medium">
                        {offerCount} {offerCount === 1 ? "Bid" : "Bids"}
                      </span>
                    ) : (
                      <span className="text-xs text-[#9FA99D] mr-1">
                        No bids yet
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
        {listings.length >= 3 && (
          <div className="mt-4 pt-3 border-t border-[#333D35] text-center">
            <Link
              href="/resident/marketplace"
              className="text-xs text-[#9FA99D] hover:text-[#EBE7DF] transition-colors"
            >
              See older listings in Marketplace
            </Link>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
