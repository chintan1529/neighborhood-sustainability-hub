import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import RecyclerTable from "./recycler-table";

export default async function AdminRecyclersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if ((profile as any)?.role !== "admin") redirect("/");

  // Fetch all recyclers
  const { data: recyclers, error } = await (supabase as any)
    .from("recycler_profiles")
    .select(
      `
            *,
            profiles!recycler_profiles_id_fkey(full_name, phone)
        `,
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching recyclers:", error);
  }

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-[#333D35]">
        <h1 className="font-serif text-3xl text-[#EBE7DF]">
          Recycler Accreditation Roster
        </h1>
        <p className="text-xs text-[#9FA99D] mt-1">
          Accreditation verification, commercial scrap intake permits, and operating compliance audits
        </p>
      </div>

      <div className="bg-[#232B25] border border-[#333D35] rounded-sm overflow-hidden">
        {error ? (
          <div className="p-4 text-[#8A6D7C] font-mono text-xs max-w-full overflow-auto">
            <h4 className="font-bold">Database Error:</h4>
            <pre>{JSON.stringify(error, null, 2)}</pre>
          </div>
        ) : (
          <RecyclerTable recyclers={recyclers || []} />
        )}
      </div>
    </div>
  );
}
