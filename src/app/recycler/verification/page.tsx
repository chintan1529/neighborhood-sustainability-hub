import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import {
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Store,
  MapPin,
  Recycle,
} from "lucide-react";
import Link from "next/link";
import { getCategoryToken } from "@/lib/design-tokens";

export default async function RecyclerVerificationPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login/recycler");

  const { data: profile } = await (supabase as any)
    .from("recycler_profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  // No profile yet — prompt onboarding
  if (!profile) {
    return (
      <div className="space-y-8">
        <div className="border-b border-[#333D35] pb-5">
          <h2 className="font-serif text-3xl text-[#EBE7DF] flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-[#9FA99D]" />
            Enterprise Verification
          </h2>
          <p className="text-xs text-[#9FA99D] mt-1">
            Establish certified processing credentials to trade on the materials exchange
          </p>
        </div>
        <div className="bg-[#232B25] border border-[#333D35] p-16 text-center">
          <Recycle className="mx-auto h-12 w-12 text-[#9FA99D] opacity-40 mb-3" />
          <h3 className="font-serif text-xl text-[#EBE7DF] mb-1">Unregistered Facility Record</h3>
          <p className="text-xs text-[#9FA99D] mb-6 max-w-md mx-auto leading-relaxed">
            Your organization has not completed verified recycler onboarding. Provide facility registration and licensing to activate procurement.
          </p>
          <Link href="/recycler/marketplace">
            <button className="bg-[#EBE7DF] hover:bg-[#DCD7CD] text-[#161D18] px-6 py-2.5 text-xs font-medium transition-colors">
              Begin Facility Onboarding
            </button>
          </Link>
        </div>
      </div>
    );
  }

  const statusConfig: Record<
    string,
    {
      icon: any;
      color: string;
      bgColor: string;
      title: string;
      description: string;
    }
  > = {
    pending: {
      icon: Clock,
      color: "text-[#A89874]",
      bgColor: "bg-[#A89874]/10 border-[#A89874]/40",
      title: "Credentials Under Audit",
      description:
        "Your facility credentials and statutory compliance filings are undergoing verification by municipal auditors. Audit cycles typically conclude in 24-48 business hours.",
    },
    approved: {
      icon: CheckCircle2,
      color: "text-[#5B7B54]",
      bgColor: "bg-[#5B7B54]/10 border-[#5B7B54]/40",
      title: "Verified Materials Processing Partner",
      description:
        "Your recycling license and facility credentials have achieved verified status. Your procurement terminal is active across all regional waste streams.",
    },
    rejected: {
      icon: XCircle,
      color: "text-[#8A6D7C]",
      bgColor: "bg-[#8A6D7C]/10 border-[#8A6D7C]/40",
      title: "Verification Audit Flagged",
      description:
        "Your submission could not be verified against the municipal registry. Rectify your filings and re-submit for credential review.",
    },
    suspended: {
      icon: AlertTriangle,
      color: "text-[#8A6D7C]",
      bgColor: "bg-[#8A6D7C]/10 border-[#8A6D7C]/40",
      title: "Trading Privileges Suspended",
      description:
        "Your account is temporarily suspended due to compliance exceptions. Contact administrative governance for resolution.",
    },
  };

  const config =
    statusConfig[profile.verification_status] || statusConfig.pending;
  const StatusIcon = config.icon;

  return (
    <div className="space-y-8">
      <div className="border-b border-[#333D35] pb-5">
        <h2 className="font-serif text-3xl text-[#EBE7DF] flex items-center gap-2.5">
          <ShieldCheck className="w-6 h-6 text-[#9FA99D]" />
          Accreditation & Compliance Status
        </h2>
        <p className="text-xs text-[#9FA99D] mt-1">
          Statutory certification details and regional processing authorizations
        </p>
      </div>

      {/* Status Banner */}
      <div className="bg-[#232B25] border border-[#333D35] p-8 text-center">
        <div
          className={`mx-auto w-14 h-14 border ${config.bgColor} flex items-center justify-center mb-4`}
        >
          <StatusIcon className={`w-6 h-6 ${config.color}`} />
        </div>
        <h3 className="font-serif text-2xl text-[#EBE7DF] mb-2">{config.title}</h3>
        <p className="text-xs text-[#9FA99D] max-w-md mx-auto leading-relaxed">
          {config.description}
        </p>

        {profile.verification_status === "rejected" && (
          <Link href="/recycler/marketplace" className="inline-block mt-4">
            <button className="bg-[#EBE7DF] hover:bg-[#DCD7CD] text-[#161D18] px-5 py-2 text-xs font-medium transition-colors">
              Re-submit Documentation
            </button>
          </Link>
        )}
      </div>

      {/* Profile Details */}
      <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-4">
        <div className="border-b border-[#333D35] pb-3">
          <h3 className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
            <Store className="w-4 h-4 text-[#9FA99D]" />
            Registered Business Registry
          </h3>
          <p className="text-xs text-[#9FA99D] mt-0.5">Verified corporate ledger particulars</p>
        </div>

        <div className="grid sm:grid-cols-2 gap-6 pt-2">
          <div>
            <p className="text-xs text-[#9FA99D]">Corporate Entity Name</p>
            <p className="font-serif text-base text-[#EBE7DF] mt-1">{profile.business_name}</p>
          </div>
          <div>
            <p className="text-xs text-[#9FA99D]">Statutory GST / Tax Identification</p>
            <p className="font-mono text-sm text-[#EBE7DF] mt-1">
              {profile.tax_id || "Unregistered"}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9FA99D]">Authorized Logistical Perimeter</p>
            <p className="font-mono text-sm text-[#EBE7DF] flex items-center gap-1 mt-1">
              <MapPin className="w-3.5 h-3.5 text-[#9FA99D]" />
              {profile.service_radius_km} km radius
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9FA99D]">Verified Processing Reputation</p>
            <p className="font-mono text-sm text-[#EBE7DF] mt-1">
              ★ {profile.total_rating?.toFixed(1) || "0.0"} ({profile.review_count || 0} audits)
            </p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs text-[#9FA99D] mb-2">
              Licensed Stream Intake Authorizations
            </p>
            <div className="flex flex-wrap gap-2">
              {profile.accepted_categories?.map((catKey: string) => {
                const cat = getCategoryToken(catKey);
                return (
                  <span
                    key={catKey}
                    className="inline-flex items-center px-2.5 py-1 text-[11px] font-mono border"
                    style={{
                      borderColor: cat.color,
                      color: cat.color,
                      backgroundColor: `${cat.color}15`,
                    }}
                  >
                    {cat.name}
                  </span>
                );
              })}
            </div>
          </div>
          {profile.verified_at && (
            <div>
              <p className="text-xs text-[#9FA99D]">Accreditation Date</p>
              <p className="font-mono text-xs text-[#EBE7DF] mt-1">
                {new Date(profile.verified_at).toLocaleDateString("en-IN", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
