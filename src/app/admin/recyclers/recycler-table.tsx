"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { verifyRecycler } from "@/app/actions/marketplace";
import { Check, X, ShieldAlert, Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { getCategoryToken } from "@/lib/design-tokens";

type VerificationStatus = "pending" | "approved" | "rejected" | "suspended";

export default function RecyclerTable({ recyclers }: { recyclers: any[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const handleVerify = async (
    id: string,
    newStatus: Exclude<VerificationStatus, "pending">,
  ) => {
    setProcessingId(id);
    const res = await verifyRecycler(id, newStatus);
    setProcessingId(null);

    if (res.success) {
      toast({
        title: "Status Updated",
        description: `Facility accreditation updated to ${newStatus}.`,
      });
      router.refresh(); // Sync server state
    } else {
      toast({
        title: "Action Failed",
        description: res.error,
        variant: "destructive",
      });
    }
  };

  const getStatusBadge = (status: VerificationStatus) => {
    switch (status) {
      case "pending":
        return (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#A89874]/50 bg-[#161D18] text-[#A89874]">
            Pending Audit
          </span>
        );
      case "approved":
        return (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#5B7B54]/50 bg-[#161D18] text-[#5B7B54]">
            Accredited
          </span>
        );
      case "rejected":
        return (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#8A6D7C]/50 bg-[#161D18] text-[#8A6D7C]">
            Declined
          </span>
        );
      case "suspended":
        return (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#987352]/50 bg-[#161D18] text-[#987352]">
            Suspended
          </span>
        );
    }
  };

  const filtered = recyclers.filter(
    (r) =>
      r.business_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.tax_id?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  return (
    <div>
      <div className="p-4 border-b border-[#333D35] flex justify-between items-center bg-[#19211B]">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#9FA99D]" />
          <Input
            placeholder="Search facility name or Tax ID..."
            className="pl-9 bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm placeholder:text-[#9FA99D]/60 focus-visible:ring-1 focus-visible:ring-[#9FA99D] h-9 text-xs"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="text-xs font-mono text-[#9FA99D]">
          Network Size: {recyclers.length} Facilities
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="text-[11px] font-mono text-[#9FA99D] uppercase bg-[#19211B] border-b border-[#333D35]">
            <tr>
              <th className="px-5 py-3 font-normal">Facility Profile</th>
              <th className="px-5 py-3 font-normal">Authorized Rep</th>
              <th className="px-5 py-3 font-normal">Capacity & Yard</th>
              <th className="px-5 py-3 font-normal text-center">Status</th>
              <th className="px-5 py-3 font-normal text-right">Audit Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#333D35] text-[#EBE7DF]">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-6 py-12 text-center text-xs text-[#9FA99D]"
                >
                  No recycling facilities match your search query.
                </td>
              </tr>
            ) : (
              filtered.map((recycler) => (
                <tr
                  key={recycler.id}
                  className="hover:bg-[#19211B]/60 transition-colors"
                >
                  <td className="px-5 py-3.5">
                    <div className="font-medium text-xs text-[#EBE7DF]">
                      {recycler.business_name}
                    </div>
                    <div className="text-[11px] font-mono text-[#9FA99D] flex items-center gap-1 mt-0.5">
                      Tax/GST: {recycler.tax_id || "Unregistered"}
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {recycler.accepted_categories
                        ?.slice(0, 3)
                        .map((cat: string) => {
                          const token = getCategoryToken(cat);
                          return (
                            <span
                              key={cat}
                              className="text-[10px] font-mono px-1.5 py-0.2 rounded-sm border border-[#333D35] bg-[#161D18] flex items-center gap-1"
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full"
                                style={{ backgroundColor: token.color }}
                              />
                              <span className="text-[#9FA99D]">{token.name}</span>
                            </span>
                          );
                        })}
                      {recycler.accepted_categories?.length > 3 && (
                        <span className="text-[10px] font-mono text-[#9FA99D] self-center">
                          +{recycler.accepted_categories.length - 3} more
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-5 py-3.5">
                    <div className="text-xs text-[#EBE7DF]">
                      {recycler.profiles?.full_name || "Unassigned"}
                    </div>
                    <div className="text-[11px] font-mono text-[#9FA99D] mt-0.5">
                      {recycler.profiles?.phone || "No contact line"}
                    </div>
                  </td>

                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-1">
                      <span className="text-[#A89874] font-mono text-xs">
                        ★ {recycler.total_rating.toFixed(1)}
                      </span>
                      <span className="text-[10px] font-mono text-[#9FA99D]">
                        ({recycler.review_count} reviews)
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-[#9FA99D] mt-0.5">
                      {recycler.service_radius_km} km intake perimeter
                    </p>
                  </td>

                  <td className="px-5 py-3.5 text-center">
                    {getStatusBadge(
                      recycler.verification_status as VerificationStatus,
                    )}
                  </td>

                  <td className="px-5 py-3.5 text-right">
                    {processingId === recycler.id ? (
                      <div className="flex justify-end gap-2 pr-2">
                        <Loader2 className="w-4 h-4 animate-spin text-[#9FA99D]" />
                      </div>
                    ) : (
                      <div className="flex justify-end gap-2">
                        {recycler.verification_status !== "approved" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-[#161D18] border-[#5B7B54]/60 text-[#5B7B54] hover:bg-[#5B7B54]/20 rounded-sm text-[11px] h-7 px-2.5"
                            onClick={() =>
                              handleVerify(recycler.id, "approved")
                            }
                          >
                            <Check className="w-3.5 h-3.5 mr-1" /> Accredit
                          </Button>
                        )}

                        {recycler.verification_status === "pending" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-[#161D18] border-[#8A6D7C]/60 text-[#8A6D7C] hover:bg-[#8A6D7C]/20 rounded-sm text-[11px] h-7 px-2.5"
                            onClick={() =>
                              handleVerify(recycler.id, "rejected")
                            }
                          >
                            <X className="w-3.5 h-3.5 mr-1" /> Decline
                          </Button>
                        )}

                        {recycler.verification_status === "approved" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="bg-[#161D18] border-[#987352]/60 text-[#987352] hover:bg-[#987352]/20 rounded-sm text-[11px] h-7 px-2.5"
                            onClick={() =>
                              handleVerify(recycler.id, "suspended")
                            }
                          >
                            <ShieldAlert className="w-3.5 h-3.5 mr-1" /> Suspend
                          </Button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
