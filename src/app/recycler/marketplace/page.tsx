import { getMarketplaceFeed } from "@/app/actions/marketplace";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ShieldAlert, Clock } from "lucide-react";
import RecyclerView from "./recycler-view";
import OnboardingWizard from "./onboarding-wizard";

export const dynamic = "force-dynamic";

export default async function RecyclerMarketplacePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login/recycler");

  const { data: profile } = await (supabase as any)
    .from("recycler_profiles")
    .select("verification_status")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.verification_status) {
    return <OnboardingWizard />;
  }

  if (profile.verification_status === "pending") {
    return (
      <div className="max-w-xl mx-auto py-24 text-center">
        <div className="mx-auto w-14 h-14 bg-[#232B25] border border-[#333D35] flex items-center justify-center mb-6">
          <Clock className="w-6 h-6 text-[#9FA99D]" />
        </div>
        <h2 className="font-serif text-3xl text-[#EBE7DF] mb-2">
          Application Under Review
        </h2>
        <p className="text-xs text-[#9FA99D] leading-relaxed max-w-md mx-auto">
          Your facility license and verification credentials are being audited by hub operations. You will be notified once intake authorization is granted.
        </p>
      </div>
    );
  }

  if (profile.verification_status !== "approved") {
    return (
      <div className="max-w-2xl mx-auto py-16">
        <div className="bg-[#232B25] border border-[#8A6D7C]/50 p-6 flex items-start gap-4 text-[#EBE7DF]">
          <ShieldAlert className="h-5 w-5 text-[#8A6D7C] mt-0.5 flex-shrink-0" />
          <div className="space-y-1">
            <h3 className="font-serif text-lg text-[#EBE7DF]">Access Authorization Suspended</h3>
            <p className="text-xs text-[#9FA99D] leading-relaxed">
              Your recycler profile status is currently flagged as &ldquo;{profile.verification_status}&rdquo;. Contact municipal governance to rectify your compliance status.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const feedResponse = await getMarketplaceFeed({});

  const sortedListings = (feedResponse.listings || []).sort(
    (a: any, b: any) => {
      return (
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    },
  );

  return (
    <div className="w-full h-[calc(100vh-5rem)] flex flex-col md:flex-row bg-[#161D18] overflow-hidden -m-6 md:-m-8">
      <RecyclerView initialListings={sortedListings} currentUserId={user.id} />
    </div>
  );
}
