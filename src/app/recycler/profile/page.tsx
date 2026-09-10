import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { User, Store, MapPin, Star } from "lucide-react";
import { ChangePasswordForm } from "@/components/profile/change-password-form";
import { getCategoryToken } from "@/lib/design-tokens";
import Link from "next/link";

export default async function RecyclerProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login/recycler");

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, avatar_url, phone")
    .eq("id", user.id)
    .single();

  const { data: recyclerProfile } = await (supabase as any)
    .from("recycler_profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return (
    <div className="space-y-8">
      <div className="border-b border-[#333D35] pb-5">
        <h2 className="font-serif text-3xl text-[#EBE7DF] flex items-center gap-2.5">
          <User className="w-6 h-6 text-[#9FA99D]" />
          Operator & Facility Credentials
        </h2>
        <p className="text-xs text-[#9FA99D] mt-1">
          Authorized personnel contact info and municipal processing registry credentials
        </p>
      </div>

      {/* User Info Card */}
      <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-4">
        <div className="border-b border-[#333D35] pb-3">
          <h3 className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
            <User className="w-4 h-4 text-[#9FA99D]" />
            Authorized Representative
          </h3>
          <p className="text-xs text-[#9FA99D] mt-0.5">Primary individual account credentials</p>
        </div>
        <div className="grid sm:grid-cols-2 gap-6 pt-2">
          <div>
            <p className="text-xs text-[#9FA99D]">Legal Representative Name</p>
            <p className="font-serif text-base text-[#EBE7DF] mt-1">
              {(profile as any)?.full_name || "Unspecified"}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9FA99D]">Registered Communication Email</p>
            <p className="font-mono text-sm text-[#EBE7DF] mt-1">{user.email}</p>
          </div>
          <div>
            <p className="text-xs text-[#9FA99D]">Dispatch Mobile Number</p>
            <p className="font-mono text-sm text-[#EBE7DF] mt-1">
              {(profile as any)?.phone || "Unspecified"}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#9FA99D]">Terminal Identification</p>
            <p className="font-mono text-xs text-[#9FA99D] mt-1 truncate">
              {user.id}
            </p>
          </div>
        </div>
      </div>

      {/* Business Profile */}
      {recyclerProfile ? (
        <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-4">
          <div className="border-b border-[#333D35] pb-3">
            <h3 className="font-serif text-lg text-[#EBE7DF] flex items-center gap-2">
              <Store className="w-4 h-4 text-[#9FA99D]" />
              Enterprise Facility Registry
            </h3>
            <p className="text-xs text-[#9FA99D] mt-0.5">Commercial particulars and intake coverage</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-6 pt-2">
            <div>
              <p className="text-xs text-[#9FA99D]">Registered Commercial Name</p>
              <p className="font-serif text-base text-[#EBE7DF] mt-1">
                {recyclerProfile.business_name}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#9FA99D]">Statutory GST Identification</p>
              <p className="font-mono text-sm text-[#EBE7DF] mt-1">
                {recyclerProfile.tax_id || "Unregistered"}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#9FA99D]">Logistics Range</p>
              <p className="font-mono text-sm text-[#EBE7DF] flex items-center gap-1 mt-1">
                <MapPin className="w-3.5 h-3.5 text-[#9FA99D]" />
                {recyclerProfile.service_radius_km} km radius
              </p>
            </div>
            <div>
              <p className="text-xs text-[#9FA99D]">Accreditation Rating</p>
              <p className="font-mono text-sm text-[#EBE7DF] flex items-center gap-1 mt-1">
                <Star className="w-3.5 h-3.5 text-[#A89874]" />
                {recyclerProfile.total_rating?.toFixed(1) || "0.0"} ({recyclerProfile.review_count || 0} audits)
              </p>
            </div>
            <div>
              <p className="text-xs text-[#9FA99D]">Municipal Accreditation</p>
              <span
                className={`inline-flex items-center px-2 py-0.5 text-[10px] font-mono border mt-1 uppercase ${
                  recyclerProfile.verification_status === "approved"
                    ? "border-[#5B7B54] text-[#5B7B54] bg-[#5B7B54]/10"
                    : recyclerProfile.verification_status === "pending"
                      ? "border-[#A89874] text-[#A89874] bg-[#A89874]/10"
                      : "border-[#8A6D7C] text-[#8A6D7C] bg-[#8A6D7C]/10"
                }`}
              >
                {recyclerProfile.verification_status}
              </span>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs text-[#9FA99D] mb-2">
                Authorized Intake Streams
              </p>
              <div className="flex flex-wrap gap-2">
                {recyclerProfile.accepted_categories?.map((catKey: string) => {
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
          </div>
        </div>
      ) : (
        <div className="bg-[#232B25] border border-dashed border-[#333D35] p-12 text-center">
          <Store className="mx-auto h-8 w-8 text-[#9FA99D] opacity-40 mb-2" />
          <p className="font-serif text-base text-[#EBE7DF] mb-1">
            No Enterprise Profile Found
          </p>
          <p className="text-xs text-[#9FA99D] mb-4">
            Complete the facility intake registration to unlock materials trading.
          </p>
          <Link
            href="/recycler/marketplace"
            className="text-xs text-[#EBE7DF] underline underline-offset-4"
          >
            Complete Onboarding Registration
          </Link>
        </div>
      )}

      {/* Security & Access */}
      <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-4">
        <h3 className="font-serif text-lg text-[#EBE7DF]">Terminal Security</h3>
        <ChangePasswordForm />
      </div>
    </div>
  );
}
