import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Truck, MapPin, Clock } from "lucide-react";
import Link from "next/link";
import PickupActions from "./pickup-actions";
import { getCategoryToken } from "@/lib/design-tokens";

export default async function RecyclerPickupsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login/recycler");

  const { data: pickups, error } = await (supabase as any)
    .from("marketplace_transactions")
    .select(
      `
            *,
            listing:marketplace_listings(
                id, title, category, weight_kg, address_text, photos
            ),
            resident:profiles!marketplace_transactions_resident_id_fkey(full_name, phone)
        `,
    )
    .eq("recycler_id", user.id)
    .in("status", ["confirmed", "picked_up"])
    .order("scheduled_pickup_time", { ascending: true });

  if (error) console.error("Error fetching pickups:", error);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "confirmed":
        return (
          <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono border border-[#4A7A8C] text-[#4A7A8C] bg-[#4A7A8C]/10">
            Intake Scheduled
          </span>
        );
      case "picked_up":
        return (
          <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono border border-[#A89874] text-[#A89874] bg-[#A89874]/10">
            Transit In Progress
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-mono border border-[#333D35] text-[#9FA99D]">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#333D35] pb-5">
        <h2 className="font-serif text-3xl text-[#EBE7DF] flex items-center gap-2.5">
          <Truck className="w-6 h-6 text-[#9FA99D]" />
          Logistics & Intake Management
        </h2>
        <p className="text-xs text-[#9FA99D] mt-1">
          Coordinate freight arrival, manifest reconciliation, and proof of transfer
        </p>
      </div>

      {!pickups || pickups.length === 0 ? (
        <div className="bg-[#232B25] border border-[#333D35] p-16 text-center">
          <Truck className="mx-auto h-10 w-10 text-[#9FA99D] opacity-40 mb-3" />
          <p className="font-serif text-base text-[#EBE7DF]">No Pending Freight Collections</p>
          <p className="text-xs text-[#9FA99D] mt-1 mb-4">
            All assigned lots have cleared intake or await generator acceptance.
          </p>
          <Link
            href="/recycler/marketplace"
            className="text-xs text-[#EBE7DF] underline underline-offset-4"
          >
            Explore Active Feed
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {pickups.map((pickup: any) => {
            const cat = getCategoryToken(pickup.listing?.category || "mixed");
            return (
              <div
                key={pickup.id}
                className="bg-[#232B25] border border-[#333D35] p-6"
              >
                <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-6">
                  {/* Info */}
                  <div className="flex-1 space-y-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <h3 className="font-serif text-lg text-[#EBE7DF]">
                        {pickup.listing?.title || "Intake Lot"}
                      </h3>
                      {getStatusBadge(pickup.status)}
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3 text-xs text-[#9FA99D]">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#9FA99D] flex-shrink-0" />
                        <span className="truncate">
                          {pickup.listing?.address_text || "Unspecified facility location"}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 font-mono">
                        <Clock className="w-3.5 h-3.5 text-[#9FA99D] flex-shrink-0" />
                        Scheduled:{" "}
                        {new Date(
                          pickup.scheduled_pickup_time,
                        ).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-mono">
                      <span
                        className="px-2 py-0.5 border"
                        style={{
                          borderColor: cat.color,
                          color: cat.color,
                          backgroundColor: `${cat.color}15`,
                        }}
                      >
                        {cat.name}
                      </span>
                      <span className="text-[#9FA99D]">
                        Weight: {pickup.listing?.weight_kg}kg
                      </span>
                      <span className="text-[#EBE7DF] font-medium">
                        Settlement: ₹{Math.round(pickup.total_estimated_price)}
                      </span>
                    </div>

                    {pickup.resident && (
                      <p className="text-xs text-[#9FA99D] pt-1">
                        Generator:{" "}
                        <span className="text-[#EBE7DF]">
                          {pickup.resident.full_name || "Enterprise Partner"}
                        </span>
                        {pickup.resident.phone && (
                          <span className="font-mono text-[#9FA99D] ml-2">
                            ({pickup.resident.phone})
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="lg:w-48 flex-shrink-0">
                    <PickupActions
                      transactionId={pickup.id}
                      status={pickup.status}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
