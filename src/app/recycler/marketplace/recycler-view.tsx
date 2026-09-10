"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Flame, Clock, Navigation, Store, Send, Search } from "lucide-react";
import MapLoader from "@/components/marketplace/map-loader";
import { useToast } from "@/hooks/use-toast";
import { makeOffer } from "@/app/actions/marketplace";
import { getCategoryToken } from "@/lib/design-tokens";

export default function RecyclerView({
  initialListings,
}: {
  initialListings: any[];
  currentUserId?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();

  const [listings, setListings] = useState(initialListings);
  const [selectedListing, setSelectedListing] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Modal State
  const [isOfferOpen, setIsOfferOpen] = useState(false);
  const [offerPrice, setOfferPrice] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const getUrgencyScore = (createdAt: string) => {
    const daysOld =
      (new Date().getTime() - new Date(createdAt).getTime()) /
      (1000 * 3600 * 24);
    return daysOld > 3;
  };

  const handleMakeOffer = async () => {
    if (!offerPrice || !pickupTime || !selectedListing) {
      toast({
        title: "Missing parameters",
        description: "Specify bid price and scheduled pickup date.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    const result = await makeOffer(
      selectedListing.id,
      parseFloat(offerPrice),
      new Date(pickupTime).toISOString(),
    );
    setIsSubmitting(false);

    if (result.success) {
      toast({
        title: "Offer Dispatched",
        description: `Your ₹${offerPrice}/kg bid was submitted to the material holder.`,
      });
      setIsOfferOpen(false);
      setListings((prev) => prev.filter((l) => l.id !== selectedListing.id));
      setSelectedListing(null);
      router.refresh();
    } else {
      toast({
        title: "Submission Failed",
        description: result.error,
        variant: "destructive",
      });
    }
  };

  const filteredFeed = listings.filter(
    (l) =>
      l.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      l.category.includes(searchTerm),
  );

  return (
    <>
      {/* Left Sidebar Feed */}
      <div className="w-full md:w-1/3 max-w-sm lg:max-w-md bg-[#121714] border-r border-[#333D35] flex flex-col z-20 overflow-hidden">
        <div className="p-4 border-b border-[#333D35] bg-[#161D18]">
          <h2 className="font-serif text-xl text-[#EBE7DF]">Available Feed</h2>
          <p className="text-xs text-[#9FA99D] mb-3">
            Verified secondary raw materials awaiting procurement
          </p>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#9FA99D]" />
            <Input
              placeholder="Filter by polymer, fiber, alloy..."
              className="pl-9 bg-[#121714] border-[#333D35] text-xs text-[#EBE7DF] placeholder:text-[#9FA99D]/60 focus-visible:ring-1 focus-visible:ring-[#9FA99D]"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredFeed.length === 0 ? (
            <div className="text-center py-12 px-4">
              <Store className="w-8 h-8 text-[#9FA99D] opacity-40 mx-auto mb-3" />
              <p className="text-xs text-[#9FA99D]">
                No matching materials found in this sector.
              </p>
            </div>
          ) : (
            filteredFeed.map((listing: any) => {
              const isUrgent = getUrgencyScore(listing.created_at);
              const isSelected = selectedListing?.id === listing.id;
              const cat = getCategoryToken(listing.category || "mixed");

              return (
                <div
                  key={listing.id}
                  className={`p-4 cursor-pointer transition-colors border ${
                    isSelected
                      ? "bg-[#232B25] border-[#EBE7DF]"
                      : "bg-[#19211B] border-[#333D35] hover:border-[#EBE7DF]/40"
                  }`}
                  onClick={() => setSelectedListing(listing)}
                >
                  <div className="flex flex-col gap-2 relative">
                    <div className="flex justify-between items-start">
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
                      <span className="text-[10px] font-mono text-[#9FA99D] flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(listing.created_at).toLocaleDateString(
                          "en-IN",
                        )}
                      </span>
                    </div>
                    <div>
                      <h3 className="font-serif text-base text-[#EBE7DF] line-clamp-1">
                        {listing.title}
                      </h3>
                      <p className="text-xs text-[#9FA99D] flex items-center gap-1 mt-1 font-mono">
                        <Navigation className="w-3 h-3 text-[#9FA99D]" />
                        {listing.weight_kg} kg estimated
                      </p>
                    </div>
                    <div className="mt-1 flex items-center justify-between">
                      {listing.expected_price ? (
                        <span className="font-mono text-base text-[#EBE7DF]">
                          ₹{listing.expected_price}
                          <span className="text-xs text-[#9FA99D] ml-1">
                            /kg reserve
                          </span>
                        </span>
                      ) : (
                        <span className="text-xs font-mono text-[#9FA99D]">
                          Open Market Bid
                        </span>
                      )}
                    </div>
                    {isUrgent && (
                      <div className="absolute top-0 right-0 p-1 bg-[#8A6D7C] text-[#EBE7DF] text-[10px] font-mono flex items-center gap-0.5">
                        <Flame className="w-3 h-3" />
                        Urgent
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right Map Pane */}
      <div className="flex-1 relative bg-[#161D18]">
        <MapLoader
          listings={listings}
          onSelectListing={(l: any) => setSelectedListing(l)}
          height="100%"
          className="border-none rounded-none w-full !h-full"
          initialCenter={
            selectedListing?.location?.match(/([\d.-]+)\s+([\d.-]+)/)
              ? [
                  parseFloat(
                    selectedListing.location.match(/([\d.-]+)\s+([\d.-]+)/)![2],
                  ),
                  parseFloat(
                    selectedListing.location.match(/([\d.-]+)\s+([\d.-]+)/)![1],
                  ),
                ]
              : [20.5937, 78.9629]
          }
          zoom={selectedListing ? 15 : 12}
        />

        {/* Floating Bottom Panel */}
        {selectedListing && !isOfferOpen && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-[#161D18] border border-[#333D35] p-4 md:p-5 w-[90%] max-w-xl z-[500] flex flex-col sm:flex-row gap-4 justify-between items-center whitespace-nowrap overflow-hidden">
            <div className="flex items-center gap-3 w-full">
              <div className="h-10 w-10 bg-[#232B25] border border-[#333D35] flex items-center justify-center flex-shrink-0">
                <Store className="h-4 w-4 text-[#EBE7DF]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-mono text-[#9FA99D] uppercase tracking-wider mb-0.5">
                  {selectedListing.category}
                </p>
                <h3 className="font-serif text-lg text-[#EBE7DF] truncate">
                  {selectedListing.title}
                </h3>
              </div>
            </div>
            <button
              className="px-5 py-2.5 text-xs font-medium bg-[#EBE7DF] text-[#161D18] hover:bg-[#DCD7CD] transition-colors w-full sm:w-auto"
              onClick={() => setIsOfferOpen(true)}
            >
              Submit Tender Offer
            </button>
          </div>
        )}
      </div>

      {/* Negotiation Modal */}
      <Dialog open={isOfferOpen} onOpenChange={setIsOfferOpen}>
        <DialogContent className="sm:max-w-[425px] bg-[#232B25] border border-[#333D35] text-[#EBE7DF]">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl text-[#EBE7DF] flex items-center gap-2">
              <Send className="w-4 h-4 text-[#9FA99D]" />
              Material Procurement Tender
            </DialogTitle>
            <DialogDescription className="text-xs text-[#9FA99D]">
              Submit a firm price per kilogram. Bids remain confidential to the generator until accepted.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-3">
            <div className="p-3 bg-[#161D18] border border-[#333D35] flex justify-between items-center">
              <div>
                <p className="text-xs text-[#9FA99D] line-clamp-1">
                  {selectedListing?.title}
                </p>
                <p className="font-mono text-sm text-[#EBE7DF]">{selectedListing?.weight_kg}kg batch</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-[#9FA99D]">Reserve Rate</p>
                <p className="font-mono text-sm text-[#EBE7DF]">
                  {selectedListing?.expected_price
                    ? `₹${selectedListing.expected_price}/kg`
                    : "Open"}
                </p>
              </div>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="price" className="text-xs text-[#9FA99D] flex justify-between">
                <span>Proposed Rate (₹/kg)</span>
                {selectedListing?.ai_suggested_price && (
                  <span className="font-mono text-[11px] text-[#A89874]">
                    Sector median: ₹{selectedListing.ai_suggested_price}/kg
                  </span>
                )}
              </Label>
              <Input
                id="price"
                type="number"
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] font-mono text-sm focus-visible:ring-1 focus-visible:ring-[#9FA99D]"
                placeholder="Enter bid amount"
                value={offerPrice}
                onChange={(e) => setOfferPrice(e.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="date" className="text-xs text-[#9FA99D]">
                Proposed Logistics Window
              </Label>
              <Input
                id="date"
                type="datetime-local"
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] font-mono text-xs focus-visible:ring-1 focus-visible:ring-[#9FA99D]"
                value={pickupTime}
                onChange={(e) => setPickupTime(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <button
              className="w-full py-2.5 text-xs font-medium bg-[#EBE7DF] text-[#161D18] hover:bg-[#DCD7CD] transition-colors disabled:opacity-50"
              onClick={handleMakeOffer}
              disabled={isSubmitting}
            >
              {isSubmitting ? "Dispatching Tender..." : "Submit Formal Tender"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
