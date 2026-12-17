import { createClient } from "@/lib/supabase/server";
import dynamic from "next/dynamic";
import { getPredictionGeoJson } from "@/lib/predictive-engine";

const LeafletMap = dynamic(() => import("@/components/ui/leaflet-map"), {
  ssr: false,
  loading: () => (
    <div className="h-[80vh] w-full bg-[#232B25] border border-[#333D35] animate-pulse flex items-center justify-center">
      <span className="text-xs font-mono text-[#9FA99D]">Loading Geospatial Engine...</span>
    </div>
  ),
});

export default async function CollectorMapPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, neighborhood_id")
    .eq("id", user.id)
    .maybeSingle();

  const isAdmin = profile?.role === "admin";
  const neighborhoodId = profile?.neighborhood_id ?? null;
  const canReadPredictions = isAdmin || Boolean(neighborhoodId);

  // Fetch pending or assigned reports
  const { data: reports } = await supabase
    .from("waste_reports")
    .select(
      "id, latitude, longitude, status, predicted_class, confirmed_class, address_text",
    )
    // Filter for active status
    .in("status", ["pending", "assigned", "in_progress"])
    .not("latitude", "is", null)
    .not("longitude", "is", null);

  let predictionQuery = supabase
    .from("predicted_reports")
    .select("id, latitude, longitude, predicted_category, status")
    .eq("status", "active");
  if (!isAdmin && neighborhoodId) {
    predictionQuery = predictionQuery.eq("neighborhood_id", neighborhoodId);
  }

  const { data: predictedHotspotsRaw } = canReadPredictions
    ? await predictionQuery
    : { data: null };
  const predictedHotspots = predictedHotspotsRaw as Array<{
    id: string;
    latitude: number;
    longitude: number;
    predicted_category: string | null;
    status: string;
  }> | null;
  const heatmapGeoJson = await getPredictionGeoJson(
    isAdmin
      ? { kind: "global" }
      : { kind: "neighborhood", neighborhoodId },
  );

  const reportMarkers =
    (
      (reports ?? []) as Array<{
        id: string;
        latitude: number;
        longitude: number;
        status: string;
        predicted_class: string | null;
        confirmed_class: string | null;
        address_text: string | null;
      }>
    ).map((r) => ({
      id: r.id,
      latitude: r.latitude,
      longitude: r.longitude,
      status: r.status,
      label: r.confirmed_class || r.predicted_class || "Waste",
      address: r.address_text || "Unknown location",
    })) || [];

  const hotspotMarkers = (
    (predictedHotspots ?? []) as Array<{
      id: string;
      latitude: number;
      longitude: number;
      predicted_category: string | null;
      status: string;
    }>
  ).map((prediction) => ({
    id: `pred-${prediction.id}`,
    latitude: prediction.latitude,
    longitude: prediction.longitude,
    status: "predicted",
    label: `Predicted ${prediction.predicted_category || "waste"} hotspot`,
    address: "AI hotspot",
  }));

  const markers = [...reportMarkers, ...hotspotMarkers];

  // Default center (Bangalore)
  const center: [number, number] =
    markers.length > 0
      ? [markers[0].latitude, markers[0].longitude]
      : [12.9716, 77.5946];

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#333D35] pb-5">
        <div>
          <h2 className="font-serif text-3xl text-[#EBE7DF]">
            Geospatial Field Telemetry
          </h2>
          <p className="text-xs text-[#9FA99D] mt-1">
            Real-time visual feed of verified collection requests and predictive density surfaces
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono text-[#9FA99D]">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#232B25] border border-[#333D35]">
            <span className="h-2 w-2 bg-[#5B7B54]" />
            {reportMarkers.length} Active Points
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#232B25] border border-[#333D35]">
            <span className="h-2 w-2 bg-[#A89874]" />
            {hotspotMarkers.length} Hotspots
          </span>
        </div>
      </div>

      <div className="flex-1 min-h-[600px] border border-[#333D35] bg-[#232B25] overflow-hidden relative">
        <LeafletMap
          center={center}
          zoom={13}
          markers={markers}
          heatmapGeoJson={heatmapGeoJson as any}
        />
      </div>
    </div>
  );
}
