import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import dynamic from "next/dynamic";

const RouteOptimizerMap = dynamic(
  () => import("@/components/dashboard/route-optimizer-map"),
  {
    ssr: false,
    loading: () => (
      <div className="space-y-6">
        <div className="h-10 w-72 bg-[#232B25] border border-[#333D35] animate-pulse" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-[#232B25] border border-[#333D35] animate-pulse" />
          ))}
        </div>
        <div className="h-[550px] bg-[#232B25] border border-[#333D35] animate-pulse" />
      </div>
    ),
  },
);

export default async function SmartRoutesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  // Verify collector role
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, neighborhood_id")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "collector") redirect("/");

  // Fetch active reports in the collector's neighborhood
  const query = supabase
    .from("waste_reports")
    .select(
      "id, latitude, longitude, status, predicted_class, confirmed_class, address_text, quantity_estimate, created_at, notes",
    )
    .in("status", ["pending", "assigned", "in_progress"])
    .not("latitude", "is", null)
    .not("longitude", "is", null)
    .order("created_at", { ascending: true });

  if (profile?.neighborhood_id) {
    query.eq("neighborhood_id", profile.neighborhood_id);
  }

  const { data: reports } = await query;

  // Default center: first report or Bangalore
  const defaultCenter: [number, number] =
    reports && reports.length > 0
      ? [reports[0].latitude, reports[0].longitude]
      : [12.9716, 77.5946];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="border-b border-[#333D35] pb-5">
        <h1 className="font-serif text-3xl text-[#EBE7DF]">
          Algorithmic Routing & Transit Plan
        </h1>
        <p className="text-xs text-[#9FA99D] mt-1.5 max-w-xl leading-relaxed">
          Optimized multi-stop collection itineraries arranged by spatial proximity, stream urgency, and dwell-time constraints.
        </p>
      </div>

      {/* Route Optimizer */}
      <div className="border border-[#333D35] bg-[#232B25]">
        <RouteOptimizerMap
          reports={reports || []}
          defaultCenter={defaultCenter}
        />
      </div>
    </div>
  );
}
