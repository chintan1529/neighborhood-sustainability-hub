import { createClient } from "@/lib/supabase/server";
import { ReportsTable } from "@/components/dashboard/reports-table";

export default async function MyReportsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: reports } = await supabase
    .from("waste_reports")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-2 border-b border-[#333D35]/50">
        <div>
          <h1 className="font-serif text-3xl font-normal tracking-tight text-[#EBE7DF]">My Reports</h1>
          <p className="text-sm text-[#9FA99D] mt-1">
            History of your waste reports and verification milestones.
          </p>
        </div>
      </div>
      <ReportsTable reports={reports || []} />
    </div>
  );
}
