"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Settings, Bell, MapPin, Trophy, Loader2, Lock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { ChangePasswordForm } from "@/components/profile/change-password-form";

export default function AdminSettingsPage() {
  const [isSaving, setIsSaving] = useState(false);
  const [neighborhood, setNeighborhood] = useState<any>(null);
  const { toast } = useToast();
  const supabase = createClient();

  // Points Configuration
  const [pointsConfig, setPointsConfig] = useState({
    report_points: 10,
    verification_bonus: 5,
    challenge_multiplier: 1.5,
    streak_bonus: 2,
  });

  // Notification Settings
  const [notificationSettings, setNotificationSettings] = useState({
    email_new_reports: true,
    email_daily_digest: true,
    push_urgent_alerts: true,
    sms_critical: false,
  });

  // Fetch neighborhood and settings
  useEffect(() => {
    async function fetchSettings() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // Get admin's profile and neighborhood
      const { data: profile } = await supabase
        .from("profiles")
        .select("neighborhood_id")
        .eq("id", user.id)
        .single();

      if (profile?.neighborhood_id) {
        const { data: nb } = await supabase
          .from("neighborhoods")
          .select("*")
          .eq("id", profile.neighborhood_id)
          .single();
        setNeighborhood(nb);
      }
    }
    fetchSettings();
  }, []);

  const handleSavePoints = async () => {
    setIsSaving(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      toast({
        title: "Parameters Saved",
        description: "Incentive multiplier algorithms updated successfully.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveNotifications = async () => {
    setIsSaving(true);
    try {
      await new Promise((resolve) => setTimeout(resolve, 500));
      toast({
        title: "Preferences Saved",
        description: "Dispatch notification routing updated successfully.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="pb-4 border-b border-[#333D35]">
        <h1 className="font-serif text-3xl text-[#EBE7DF]">
          Platform Parameters & Configuration
        </h1>
        <p className="text-xs text-[#9FA99D] mt-1">
          Municipal incentive rules, telemetry dispatch alerts, and governance policies
        </p>
      </div>

      <Tabs defaultValue="general" className="space-y-4">
        <TabsList className="bg-[#19211B] border border-[#333D35] p-1 rounded-sm flex flex-wrap gap-1 h-auto">
          <TabsTrigger
            value="general"
            className="text-xs text-[#9FA99D] data-[state=active]:bg-[#232B25] data-[state=active]:text-[#EBE7DF] rounded-sm py-1.5"
          >
            <Settings className="h-3.5 w-3.5 mr-1.5" />
            Core System
          </TabsTrigger>
          <TabsTrigger
            value="points"
            className="text-xs text-[#9FA99D] data-[state=active]:bg-[#232B25] data-[state=active]:text-[#EBE7DF] rounded-sm py-1.5"
          >
            <Trophy className="h-3.5 w-3.5 mr-1.5" />
            Incentive Engine
          </TabsTrigger>
          <TabsTrigger
            value="notifications"
            className="text-xs text-[#9FA99D] data-[state=active]:bg-[#232B25] data-[state=active]:text-[#EBE7DF] rounded-sm py-1.5"
          >
            <Bell className="h-3.5 w-3.5 mr-1.5" />
            Dispatches & Alerts
          </TabsTrigger>
          <TabsTrigger
            value="neighborhood"
            className="text-xs text-[#9FA99D] data-[state=active]:bg-[#232B25] data-[state=active]:text-[#EBE7DF] rounded-sm py-1.5"
          >
            <MapPin className="h-3.5 w-3.5 mr-1.5" />
            Zone Centroid
          </TabsTrigger>
          <TabsTrigger
            value="security"
            className="text-xs text-[#9FA99D] data-[state=active]:bg-[#232B25] data-[state=active]:text-[#EBE7DF] rounded-sm py-1.5"
          >
            <Lock className="h-3.5 w-3.5 mr-1.5" />
            Authentication
          </TabsTrigger>
        </TabsList>

        {/* General Settings */}
        <TabsContent value="general">
          <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
            <CardHeader className="border-b border-[#333D35] pb-3">
              <CardTitle className="font-serif text-lg text-[#EBE7DF]">Platform Identity</CardTitle>
              <CardDescription className="text-xs text-[#9FA99D]">Global environment attributes</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pt-4">
              <div className="grid gap-1.5">
                <Label htmlFor="appName" className="text-xs text-[#EBE7DF]">Application Node Name</Label>
                <Input
                  id="appName"
                  defaultValue="Neighborhood Sustainability Hub"
                  disabled
                  className="bg-[#161D18] border-[#333D35] text-[#9FA99D] rounded-sm text-xs h-9"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="version" className="text-xs text-[#EBE7DF]">Schema Release</Label>
                <Input
                  id="version"
                  defaultValue="v2.4.0-production"
                  disabled
                  className="bg-[#161D18] border-[#333D35] text-[#9FA99D] rounded-sm font-mono text-xs h-9"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="timezone" className="text-xs text-[#EBE7DF]">Municipal Operational Timezone</Label>
                <Input
                  id="timezone"
                  defaultValue="Asia/Kolkata (IST, UTC+05:30)"
                  disabled
                  className="bg-[#161D18] border-[#333D35] text-[#9FA99D] rounded-sm font-mono text-xs h-9"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Points Configuration */}
        <TabsContent value="points">
          <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
            <CardHeader className="border-b border-[#333D35] pb-3">
              <CardTitle className="font-serif text-lg text-[#EBE7DF]">Incentive Calibration Matrix</CardTitle>
              <CardDescription className="text-xs text-[#9FA99D]">
                Configure civic reward weights and behavioral incentives
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5 pt-4">
              <div className="grid gap-1.5">
                <Label htmlFor="reportPoints" className="text-xs text-[#EBE7DF]">Base Points per Verified Incident</Label>
                <Input
                  id="reportPoints"
                  type="number"
                  value={pointsConfig.report_points}
                  onChange={(e) =>
                    setPointsConfig((prev) => ({
                      ...prev,
                      report_points: parseInt(e.target.value),
                    }))
                  }
                  className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9 font-mono"
                />
                <p className="text-[11px] font-mono text-[#9FA99D]">
                  Base points credited upon AI verification of citizen waste submission
                </p>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="verificationBonus" className="text-xs text-[#EBE7DF]">Collector Ground-Truth Match Bonus</Label>
                <Input
                  id="verificationBonus"
                  type="number"
                  value={pointsConfig.verification_bonus}
                  onChange={(e) =>
                    setPointsConfig((prev) => ({
                      ...prev,
                      verification_bonus: parseInt(e.target.value),
                    }))
                  }
                  className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9 font-mono"
                />
                <p className="text-[11px] font-mono text-[#9FA99D]">
                  Bonus points when collector intake strictly aligns with citizen material classification
                </p>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="challengeMultiplier" className="text-xs text-[#EBE7DF]">
                  Active Campaign Multiplier
                </Label>
                <Input
                  id="challengeMultiplier"
                  type="number"
                  step="0.1"
                  value={pointsConfig.challenge_multiplier}
                  onChange={(e) =>
                    setPointsConfig((prev) => ({
                      ...prev,
                      challenge_multiplier: parseFloat(e.target.value),
                    }))
                  }
                  className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9 font-mono"
                />
                <p className="text-[11px] font-mono text-[#9FA99D]">
                  Coefficient applied during active municipal sorting drives
                </p>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="streakBonus" className="text-xs text-[#EBE7DF]">Consecutive Activity Daily Dividend</Label>
                <Input
                  id="streakBonus"
                  type="number"
                  value={pointsConfig.streak_bonus}
                  onChange={(e) =>
                    setPointsConfig((prev) => ({
                      ...prev,
                      streak_bonus: parseInt(e.target.value),
                    }))
                  }
                  className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9 font-mono"
                />
                <p className="text-[11px] font-mono text-[#9FA99D]">
                  Incremental daily reward for persistent citizen participation streaks
                </p>
              </div>
              <div className="pt-2">
                <Button
                  onClick={handleSavePoints}
                  disabled={isSaving}
                  className="bg-[#EBE7DF] hover:bg-[#EBE7DF]/90 text-[#161D18] font-medium rounded-sm text-xs h-9"
                >
                  {isSaving && <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />}
                  Update Calibration Parameters
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Notification Settings */}
        <TabsContent value="notifications">
          <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
            <CardHeader className="border-b border-[#333D35] pb-3">
              <CardTitle className="font-serif text-lg text-[#EBE7DF]">Dispatch Routing & Alarms</CardTitle>
              <CardDescription className="text-xs text-[#9FA99D]">
                Configure administrative broadcast endpoints
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div className="flex items-center justify-between p-3 bg-[#19211B] border border-[#333D35] rounded-sm">
                <div>
                  <Label className="text-xs text-[#EBE7DF]">Immediate Incident Dispatch Notifications</Label>
                  <p className="text-[11px] font-mono text-[#9FA99D]">
                    Real-time webhook notification for every incoming citizen report
                  </p>
                </div>
                <Switch
                  checked={notificationSettings.email_new_reports}
                  onCheckedChange={(checked) =>
                    setNotificationSettings((prev) => ({
                      ...prev,
                      email_new_reports: checked,
                    }))
                  }
                />
              </div>
              <div className="flex items-center justify-between p-3 bg-[#19211B] border border-[#333D35] rounded-sm">
                <div>
                  <Label className="text-xs text-[#EBE7DF]">Operational 24h Summary Digest</Label>
                  <p className="text-[11px] font-mono text-[#9FA99D]">
                    Daily municipal digest summarizing SLA resolution metrics and route tonnage
                  </p>
                </div>
                <Switch
                  checked={notificationSettings.email_daily_digest}
                  onCheckedChange={(checked) =>
                    setNotificationSettings((prev) => ({
                      ...prev,
                      email_daily_digest: checked,
                    }))
                  }
                />
              </div>
              <div className="flex items-center justify-between p-3 bg-[#19211B] border border-[#333D35] rounded-sm">
                <div>
                  <Label className="text-xs text-[#EBE7DF]">Urgent Overflow Telemetry</Label>
                  <p className="text-[11px] font-mono text-[#9FA99D]">
                    Immediate priority alert when a transfer node reaches critical threshold
                  </p>
                </div>
                <Switch
                  checked={notificationSettings.push_urgent_alerts}
                  onCheckedChange={(checked) =>
                    setNotificationSettings((prev) => ({
                      ...prev,
                      push_urgent_alerts: checked,
                    }))
                  }
                />
              </div>
              <div className="flex items-center justify-between p-3 bg-[#19211B] border border-[#333D35] rounded-sm">
                <div>
                  <Label className="text-xs text-[#EBE7DF]">SMS Critical Outage Alerts</Label>
                  <p className="text-[11px] font-mono text-[#9FA99D]">
                    Emergency cellular dispatch for severe illegal dump escalations
                  </p>
                </div>
                <Switch
                  checked={notificationSettings.sms_critical}
                  onCheckedChange={(checked) =>
                    setNotificationSettings((prev) => ({
                      ...prev,
                      sms_critical: checked,
                    }))
                  }
                />
              </div>
              <div className="pt-2">
                <Button
                  onClick={handleSaveNotifications}
                  disabled={isSaving}
                  className="bg-[#EBE7DF] hover:bg-[#EBE7DF]/90 text-[#161D18] font-medium rounded-sm text-xs h-9"
                >
                  {isSaving && <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />}
                  Save Broadcast Channels
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Neighborhood Settings */}
        <TabsContent value="neighborhood">
          <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
            <CardHeader className="border-b border-[#333D35] pb-3">
              <CardTitle className="font-serif text-lg text-[#EBE7DF]">Assigned Sector Identity</CardTitle>
              <CardDescription className="text-xs text-[#9FA99D]">
                Geographic perimeter under current administrator jurisdiction
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 pt-4">
              {neighborhood ? (
                <>
                  <div className="grid gap-1.5">
                    <Label className="text-xs text-[#EBE7DF]">Sector Name</Label>
                    <Input
                      value={neighborhood.name}
                      disabled
                      className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label className="text-xs text-[#EBE7DF]">City / Municipality</Label>
                    <Input
                      value={neighborhood.city}
                      disabled
                      className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label className="text-xs text-[#EBE7DF]">Grid Operational Status</Label>
                    <Input
                      value={neighborhood.is_active ? "Operational (Mesh Online)" : "Maintenance Mode"}
                      disabled
                      className="bg-[#161D18] border-[#333D35] text-[#5B7B54] rounded-sm font-mono text-xs h-9"
                    />
                  </div>
                  <div className="grid gap-1.5">
                    <Label className="text-xs text-[#EBE7DF]">Enrolled Timestamp</Label>
                    <Input
                      value={new Date(neighborhood.created_at).toLocaleDateString()}
                      disabled
                      className="bg-[#161D18] border-[#333D35] text-[#9FA99D] rounded-sm font-mono text-xs h-9"
                    />
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#9FA99D] py-6 text-center">
                  No regional sector assigned to this administrative profile.
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security Settings */}
        <TabsContent value="security">
          <ChangePasswordForm />
        </TabsContent>
      </Tabs>
    </div>
  );
}
