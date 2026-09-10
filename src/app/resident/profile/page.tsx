import { createClient } from "@/lib/supabase/server";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProfileForm } from "@/components/profile/profile-form";
import { ChangePasswordForm } from "@/components/profile/change-password-form";

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const { data: userBadges } = await supabase
    .from("user_badges")
    .select("*, badges(*)")
    .eq("user_id", user.id);

  return (
    <div className="space-y-6">
      <div className="pb-2 border-b border-[#333D35]/50">
        <h1 className="font-serif text-3xl font-normal tracking-tight text-[#EBE7DF]">Profile & Settings</h1>
        <p className="text-sm text-[#9FA99D] mt-1">
          Manage your personal credentials, view earned honors, and review ecological impact metrics.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Left Column: Interactive Form */}
        <div className="space-y-6">
          <ProfileForm user={user} profile={profile} />
          <ChangePasswordForm />
        </div>

        {/* Right Column: Read-only Stats & Badges */}
        <div className="space-y-6">
          {/* Badges Section */}
          <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
            <CardHeader className="border-b border-[#333D35]/50 pb-3">
              <CardTitle className="font-serif text-lg font-normal text-[#EBE7DF]">My Badges</CardTitle>
              <CardDescription className="text-xs text-[#9FA99D]">Achievements you&apos;ve earned</CardDescription>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="grid grid-cols-3 gap-3">
                {userBadges?.length === 0 ? (
                  <p className="text-xs text-[#9FA99D] col-span-3 text-center py-6">
                    No badges earned yet. Complete verified reports to unlock badges.
                  </p>
                ) : (
                  (userBadges as any[])?.map((ub) => (
                    <div
                      key={ub.id}
                      className="flex flex-col items-center text-center p-3 border border-[#333D35] rounded-sm bg-[#161D18]"
                    >
                      <div className="relative h-10 w-10 mb-2">
                        <div className="w-full h-full rounded-sm bg-[#232B25] border border-[#333D35] flex items-center justify-center text-lg">
                          🏆
                        </div>
                      </div>
                      <span className="text-xs font-medium text-[#EBE7DF]">
                        {ub.badges?.name}
                      </span>
                      <span className="text-[10px] text-[#9FA99D] font-mono mt-0.5">
                        {ub.badges?.tier} Tier
                      </span>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Stats Summary */}
          <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
            <CardHeader className="border-b border-[#333D35]/50 pb-3">
              <CardTitle className="font-serif text-lg font-normal text-[#EBE7DF]">Account Statistics</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 pt-4">
              <div className="flex flex-col items-center p-4 bg-[#161D18] border border-[#333D35] rounded-sm">
                <span className="font-serif text-3xl font-normal text-[#EBE7DF]">
                  {profile?.total_points || 0}
                </span>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#9FA99D] mt-1">
                  Total Points
                </span>
              </div>
              <div className="flex flex-col items-center p-4 bg-[#161D18] border border-[#333D35] rounded-sm">
                <span className="font-serif text-3xl font-normal text-[#EBE7DF]">
                  {profile?.reports_count || 0}
                </span>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#9FA99D] mt-1">
                  Reports Logged
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
