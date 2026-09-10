import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { User, Truck, Factory, ChevronRight } from "lucide-react";

export default async function SignupSelectorPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // If already logged in, redirect to respective dashboard
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profile) {
      if (profile.role === "admin") redirect("/admin");
      if (profile.role === "collector") redirect("/collector");
      if (profile.role === "recycler") redirect("/recycler");
      redirect("/resident");
    }
  }

  return (
    <div className="bg-[#19211B] border border-[#333D35] p-8 sm:p-10 shadow-2xl">
      <div className="flex flex-col space-y-2 text-left mb-8 pb-6 border-b border-[#333D35]">
        <h1 className="font-serif text-3xl sm:text-4xl text-[#EBE7DF] tracking-tight">
          Select your account type
        </h1>
        <p className="text-sm text-[#9FA99D]">
          Choose how you participate in your ward waste ecosystem
        </p>
      </div>

      {/* Role Options */}
      <div className="space-y-3.5">
        {/* Resident */}
        <Link
          href="/auth/signup/resident"
          className="group block p-4 sm:p-5 bg-[#161D18] border border-[#333D35] hover:border-[#EBE7DF]/40 hover:bg-[#232B25] transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#EBE7DF]"
        >
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded bg-[#232B25] border border-[#333D35] flex items-center justify-center flex-shrink-0 mt-0.5 group-hover:border-[#EBE7DF]/30">
              <User className="w-5 h-5 text-[#EBE7DF]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg text-[#EBE7DF]">Resident</h2>
                <ChevronRight className="w-4 h-4 text-[#9FA99D] group-hover:text-[#EBE7DF] transition-colors" />
              </div>
              <p className="text-xs text-[#9FA99D] leading-relaxed mt-1">
                Report unsegregated waste, earn civic karma & track ward collection SLAs
              </p>
            </div>
          </div>
        </Link>

        {/* Collector */}
        <Link
          href="/auth/signup/collector"
          className="group block p-4 sm:p-5 bg-[#161D18] border border-[#333D35] hover:border-[#EBE7DF]/40 hover:bg-[#232B25] transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#EBE7DF]"
        >
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded bg-[#232B25] border border-[#333D35] flex items-center justify-center flex-shrink-0 mt-0.5 group-hover:border-[#EBE7DF]/30">
              <Truck className="w-5 h-5 text-[#EBE7DF]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg text-[#EBE7DF]">Collector</h2>
                <ChevronRight className="w-4 h-4 text-[#9FA99D] group-hover:text-[#EBE7DF] transition-colors" />
              </div>
              <p className="text-xs text-[#9FA99D] leading-relaxed mt-1">
                Claim nearby pickup routes, record dry-waste weights & receive direct payouts
              </p>
            </div>
          </div>
        </Link>

        {/* Recycler */}
        <Link
          href="/auth/signup/recycler"
          className="group block p-4 sm:p-5 bg-[#161D18] border border-[#333D35] hover:border-[#EBE7DF]/40 hover:bg-[#232B25] transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-[#EBE7DF]"
        >
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded bg-[#232B25] border border-[#333D35] flex items-center justify-center flex-shrink-0 mt-0.5 group-hover:border-[#EBE7DF]/30">
              <Factory className="w-5 h-5 text-[#EBE7DF]" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-lg text-[#EBE7DF]">Recycling Facility</h2>
                <ChevronRight className="w-4 h-4 text-[#9FA99D] group-hover:text-[#EBE7DF] transition-colors" />
              </div>
              <p className="text-xs text-[#9FA99D] leading-relaxed mt-1">
                Issue digital weight receipts, buy segregated materials & log municipal diversion
              </p>
            </div>
          </div>
        </Link>
      </div>

      <div className="mt-8 pt-6 border-t border-[#333D35] flex items-center justify-between text-xs text-[#9FA99D]">
        <span>Already have an account?</span>
        <Link
          href="/auth/login"
          className="text-[#EBE7DF] hover:underline underline-offset-4 font-medium"
        >
          Sign in
        </Link>
      </div>
    </div>
  );
}
