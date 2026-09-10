import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/profile/profile-form";
import { ChangePasswordForm } from "@/components/profile/change-password-form";
import { Truck, CheckCircle, Clock } from "lucide-react";

export default async function CollectorProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile) redirect("/auth/login");

  // Fetch collector stats
  const { data: completedJobs } = await supabase
    .from("waste_reports")
    .select("id")
    .eq("assigned_to", user.id)
    .eq("status", "completed");

  const { data: activeJobs } = await supabase
    .from("waste_reports")
    .select("id")
    .eq("assigned_to", user.id)
    .in("status", ["assigned", "in_progress"]);

  return (
    <div className="space-y-8">
      <div className="border-b border-[#333D35] pb-5">
        <h2 className="font-serif text-3xl text-[#EBE7DF]">Collector Credentials & Operations</h2>
        <p className="text-xs text-[#9FA99D] mt-1">
          Manage operational availability, vehicle credentials, and transit telemetry
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="bg-[#232B25] border border-[#333D35] p-5">
          <p className="text-xs text-[#9FA99D]">Operational Status</p>
          <div className="flex items-center justify-between mt-2">
            <span className="font-serif text-xl text-[#EBE7DF] flex items-center gap-2">
              <Truck className="h-4 w-4 text-[#9FA99D]" />
              Field Transit
            </span>
            <span
              className={`text-[11px] font-mono px-2 py-0.5 border ${
                profile.is_available
                  ? "border-[#5B7B54] text-[#5B7B54] bg-[#5B7B54]/10"
                  : "border-[#8A6D7C] text-[#8A6D7C] bg-[#8A6D7C]/10"
              }`}
            >
              {profile.is_available ? "On-Duty" : "Off-Duty"}
            </span>
          </div>
        </div>

        <div className="bg-[#232B25] border border-[#333D35] p-5">
          <p className="text-xs text-[#9FA99D]">Completed Pickups</p>
          <div className="flex items-center justify-between mt-2">
            <span className="font-serif text-2xl font-mono text-[#EBE7DF] flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-[#5B7B54]" />
              {completedJobs?.length || 0}
            </span>
            <span className="text-xs text-[#9FA99D]">Verified Log</span>
          </div>
        </div>

        <div className="bg-[#232B25] border border-[#333D35] p-5">
          <p className="text-xs text-[#9FA99D]">Active Workloads</p>
          <div className="flex items-center justify-between mt-2">
            <span className="font-serif text-2xl font-mono text-[#EBE7DF] flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#4A7A8C]" />
              {activeJobs?.length || 0}
            </span>
            <span className="text-xs text-[#9FA99D]">In Transit</span>
          </div>
        </div>
      </div>

      <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-6">
        <h3 className="font-serif text-xl text-[#EBE7DF]">Identity & Contact</h3>
        <ProfileForm user={user} profile={profile} />
      </div>

      <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-6">
        <h3 className="font-serif text-xl text-[#EBE7DF]">Security & Access</h3>
        <ChangePasswordForm />
      </div>
    </div>
  );
}
