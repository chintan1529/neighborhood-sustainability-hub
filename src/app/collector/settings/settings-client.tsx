"use client";

import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { createClient } from "@/lib/supabase/client";
import { Loader2 } from "lucide-react";

interface SettingsPageClientProps {
  profile: {
    is_available: boolean;
    notification_preferences: {
      email: boolean;
      push: boolean;
      sms: boolean;
    };
  };
  userId: string;
}

export function SettingsPageClient({
  profile,
  userId,
}: SettingsPageClientProps) {
  const [isAvailable, setIsAvailable] = useState(profile.is_available);
  const [emailNotifs, setEmailNotifs] = useState(
    profile.notification_preferences?.email ?? true,
  );
  const [pushNotifs, setPushNotifs] = useState(
    profile.notification_preferences?.push ?? true,
  );
  const [smsNotifs, setSmsNotifs] = useState(
    profile.notification_preferences?.sms ?? false,
  );
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();
  const supabase = createClient();

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({
          is_available: isAvailable,
          notification_preferences: {
            email: emailNotifs,
            push: pushNotifs,
            sms: smsNotifs,
          },
        })
        .eq("id", userId);

      if (error) throw error;

      toast({
        title: "Preferences Synchronized",
        description: "Your collector configuration and alerts have been updated.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Sync Failed",
        description: error.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-[#333D35] pb-5">
        <h2 className="font-serif text-3xl text-[#EBE7DF]">Collector Preferences</h2>
        <p className="text-xs text-[#9FA99D] mt-1">
          Configure real-time dispatch availability and outbound telemetry notifications
        </p>
      </div>

      <div className="grid gap-6">
        <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-4">
          <div>
            <h3 className="font-serif text-lg text-[#EBE7DF]">Dispatch Availability</h3>
            <p className="text-xs text-[#9FA99D] mt-0.5">
              Control your visibility in the algorithmic matching pool
            </p>
          </div>
          <div className="flex items-center justify-between pt-3 border-t border-[#333D35]">
            <div className="space-y-0.5">
              <Label htmlFor="available" className="text-sm text-[#EBE7DF]">
                Active on Pickup Network
              </Label>
              <p className="text-xs text-[#9FA99D]">
                When enabled, nearby unassigned requests can route to your terminal
              </p>
            </div>
            <Switch
              id="available"
              checked={isAvailable}
              onCheckedChange={setIsAvailable}
            />
          </div>
        </div>

        <div className="bg-[#232B25] border border-[#333D35] p-6 space-y-4">
          <div>
            <h3 className="font-serif text-lg text-[#EBE7DF]">Outbound Alerts</h3>
            <p className="text-xs text-[#9FA99D] mt-0.5">
              Select channels for urgent SLA warnings and high-priority listings
            </p>
          </div>
          <div className="space-y-4 pt-3 border-t border-[#333D35]">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="email-notifs" className="text-sm text-[#EBE7DF]">
                  Email Dispatch Summaries
                </Label>
                <p className="text-xs text-[#9FA99D]">
                  Daily log and end-of-shift manifest reconciliations
                </p>
              </div>
              <Switch
                id="email-notifs"
                checked={emailNotifs}
                onCheckedChange={setEmailNotifs}
              />
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[#333D35]">
              <div className="space-y-0.5">
                <Label htmlFor="push-notifs" className="text-sm text-[#EBE7DF]">
                  Push Notifications
                </Label>
                <p className="text-xs text-[#9FA99D]">
                  Immediate mobile device pings when high-tier reports emerge
                </p>
              </div>
              <Switch
                id="push-notifs"
                checked={pushNotifs}
                onCheckedChange={setPushNotifs}
              />
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[#333D35]">
              <div className="space-y-0.5">
                <Label htmlFor="sms-notifs" className="text-sm text-[#EBE7DF]">
                  SMS Urgent Dispatch
                </Label>
                <p className="text-xs text-[#9FA99D]">
                  Critical SMS alerts when hazardous or SLA-breaching waste is detected
                </p>
              </div>
              <Switch
                id="sms-notifs"
                checked={smsNotifs}
                onCheckedChange={setSmsNotifs}
              />
            </div>
          </div>
        </div>

        <div>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-medium bg-[#EBE7DF] text-[#161D18] hover:bg-[#DCD7CD] transition-colors disabled:opacity-50"
          >
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
            Save Configuration
          </button>
        </div>
      </div>
    </div>
  );
}
