import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { MapPin, Route } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { RiskZonesWidget } from "@/components/dashboard/risk-zones-widget";

export default async function CollectorDashboard() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  // Fetch pending reports (available for pickup)
  const { data: pendingReports } = await supabase
    .from("waste_reports")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(5);

  // Fetch priority risk zones
  const { data: riskZones } = await supabase
    .from("area_risk_zones")
    .select("*")
    .in("risk_level", ["critical", "high"])
    .order("risk_score", { ascending: false })
    .limit(3);

  // Fetch my assigned jobs
  const { data: myJobs } = await supabase
    .from("waste_reports")
    .select("*")
    .in("status", ["assigned", "in_progress"])
    .eq("assigned_to", user.id);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#333D35]/50">
        <div>
          <h1 className="font-serif text-3xl font-normal tracking-tight text-[#EBE7DF]">
            Collector Dispatch
          </h1>
          <p className="text-sm text-[#9FA99D] mt-1">
            Active routes, pending collection queue, and sector coverage.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" asChild className="bg-[#161D18] border-[#333D35] text-xs text-[#EBE7DF] hover:bg-[#232B25] rounded-sm">
            <Link href="/collector/routes">
              <Route className="mr-2 h-3.5 w-3.5 text-[#9FA99D]" />
              Smart Routes
            </Link>
          </Button>
          <Button asChild className="bg-[#EBE7DF] text-[#161D18] hover:bg-[#EBE7DF]/90 font-medium rounded-sm shadow-none text-xs">
            <Link href="/collector/map">
              <MapPin className="mr-2 h-3.5 w-3.5" />
              View Map
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="pt-4 pb-4">
            <p className="text-[11px] font-mono text-[#9FA99D] uppercase tracking-wider mb-1">
              My Active Jobs
            </p>
            <p className="font-serif text-3xl font-normal text-[#EBE7DF] tabular-nums">{myJobs?.length || 0}</p>
          </CardContent>
        </Card>
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardContent className="pt-4 pb-4">
            <p className="text-[11px] font-mono text-[#9FA99D] uppercase tracking-wider mb-1">
              Pending Requests
            </p>
            <p className="font-serif text-3xl font-normal text-[#EBE7DF] tabular-nums">{pendingReports?.length || 0}</p>
          </CardContent>
        </Card>
      </div>

      {/* Priority Risk Zones */}
      <RiskZonesWidget
        zones={riskZones || []}
        role="collector"
        viewAllHref="/collector/map"
      />

      <div className="grid gap-6 md:grid-cols-2">
        {/* My Jobs Section */}
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="border-b border-[#333D35]/50 pb-3">
            <CardTitle className="font-serif text-lg font-normal text-[#EBE7DF]">Assigned Jobs</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {myJobs?.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm font-medium text-[#EBE7DF] mb-1">No active jobs</p>
                <p className="text-xs text-[#9FA99D]">Claim pickups from the available queue to get started.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {myJobs?.map((job) => (
                  <div
                    key={job.id}
                    className="border border-[#333D35] bg-[#161D18] p-3 rounded-sm flex justify-between items-center hover:border-[#9FA99D]/40 transition-colors"
                  >
                    <div>
                      <div className="font-medium text-sm flex items-center gap-2 text-[#EBE7DF]">
                        <span className="capitalize">
                          {job.confirmed_class || "Waste"}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-sm border border-[#333D35] bg-[#232B25] text-[#9FA99D]">
                          {job.status === "in_progress"
                            ? "Picked Up"
                            : "Assigned"}
                        </span>
                      </div>
                      <p className="text-xs text-[#9FA99D] truncate max-w-[200px] mt-0.5">
                        {job.address_text}
                      </p>
                    </div>
                    <Button size="sm" variant="outline" asChild className="h-7 text-xs bg-[#232B25] border-[#333D35] text-[#EBE7DF] hover:bg-[#333D35] rounded-sm">
                      <Link href={`/collector/jobs/${job.id}`}>Update</Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Available Jobs Section */}
        <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
          <CardHeader className="border-b border-[#333D35]/50 pb-3">
            <CardTitle className="font-serif text-lg font-normal text-[#EBE7DF]">Available Pickup Requests</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="space-y-2">
              {pendingReports?.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm font-medium text-[#EBE7DF] mb-1">No pending requests</p>
                  <p className="text-xs text-[#9FA99D]">All regional requests have been assigned.</p>
                </div>
              ) : (
                pendingReports?.map((report) => (
                  <div
                    key={report.id}
                    className="flex justify-between items-center border border-[#333D35] bg-[#161D18] p-3 rounded-sm hover:border-[#9FA99D]/40 transition-colors"
                  >
                    <div className="space-y-0.5">
                      <div className="font-medium text-sm capitalize flex items-center gap-2 text-[#EBE7DF]">
                        {report.confirmed_class}
                        <span className="text-[11px] font-mono text-[#9FA99D]">
                          {formatDate(report.created_at)}
                        </span>
                      </div>
                      <p className="text-xs text-[#9FA99D] truncate max-w-[200px]">
                        {report.address_text}
                      </p>
                    </div>
                    <form
                      action={async () => {
                        "use server";
                        const { revalidatePath } = await import("next/cache");
                        const sb = await createClient();
                        const {
                          data: { user: currentUser },
                        } = await sb.auth.getUser();
                        if (!currentUser) return;

                        const idempotencyKey = `claim-${report.id}-${currentUser.id}-${Date.now()}`;

                        await sb.rpc("claim_report", {
                          p_report_id: report.id,
                          p_collector_id: currentUser.id,
                          p_idempotency_key: idempotencyKey,
                        });
                        revalidatePath("/collector");
                      }}
                    >
                      <Button size="sm" className="h-7 text-xs bg-[#EBE7DF] text-[#161D18] hover:bg-[#EBE7DF]/90 font-medium rounded-sm shadow-none">Claim</Button>
                    </form>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
