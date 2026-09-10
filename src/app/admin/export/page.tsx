"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Download,
  FileSpreadsheet,
  Users,
  FileText,
  Trophy,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/hooks/use-toast";

type ExportType = "reports" | "users" | "challenges" | "badges";

export default function AdminExportPage() {
  const [isExporting, setIsExporting] = useState<ExportType | null>(null);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const { toast } = useToast();
  const supabase = createClient();

  const downloadCSV = (data: any[], filename: string) => {
    if (!data || data.length === 0) {
      toast({
        variant: "destructive",
        title: "No Data",
        description: "No data available to export.",
      });
      return;
    }

    // Get headers from first object
    const headers = Object.keys(data[0]);

    // Create CSV content
    const csvContent = [
      headers.join(","),
      ...data.map((row) =>
        headers
          .map((header) => {
            const value = row[header];
            // Handle values with commas, quotes, or newlines
            if (value === null || value === undefined) return "";
            const stringValue = String(value);
            if (
              stringValue.includes(",") ||
              stringValue.includes('"') ||
              stringValue.includes("\n")
            ) {
              return `"${stringValue.replace(/"/g, '""')}"`;
            }
            return stringValue;
          })
          .join(","),
      ),
    ].join("\n");

    // Create and download file
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${filename}_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();

    toast({
      title: "Export Complete",
      description: `Successfully exported ${data.length} records to ${filename}.csv`,
    });
  };

  const exportReports = async () => {
    setIsExporting("reports");
    try {
      let query = supabase
        .from("waste_reports")
        .select(
          "id, status, predicted_class, confirmed_class, address_text, latitude, longitude, quantity_estimate, notes, created_at, updated_at",
        );

      if (dateFrom) {
        query = query.gte("created_at", dateFrom);
      }
      if (dateTo) {
        query = query.lte("created_at", dateTo);
      }

      const { data, error } = await query.order("created_at", {
        ascending: false,
      });

      if (error) throw error;
      downloadCSV(data || [], "waste_reports");
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Export Failed",
        description: error.message,
      });
    } finally {
      setIsExporting(null);
    }
  };

  const exportUsers = async () => {
    setIsExporting("users");
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, role, total_points, reports_count, created_at")
        .order("created_at", { ascending: false });

      if (error) throw error;
      downloadCSV(data || [], "users");
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Export Failed",
        description: error.message,
      });
    } finally {
      setIsExporting(null);
    }
  };

  const exportChallenges = async () => {
    setIsExporting("challenges");
    try {
      const { data, error } = await supabase
        .from("challenges")
        .select(
          "id, title, description, type, status, target_count, reward_points, starts_at, ends_at, created_at",
        )
        .order("created_at", { ascending: false });

      if (error) throw error;
      downloadCSV(data || [], "challenges");
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Export Failed",
        description: error.message,
      });
    } finally {
      setIsExporting(null);
    }
  };

  const exportBadges = async () => {
    setIsExporting("badges");
    try {
      const { data, error } = await supabase
        .from("user_badges")
        .select("id, user_id, badge_id, awarded_at")
        .order("awarded_at", { ascending: false });

      if (error) throw error;
      downloadCSV(data || [], "badge_awards");
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Export Failed",
        description: error.message,
      });
    } finally {
      setIsExporting(null);
    }
  };

  const exportOptions = [
    {
      id: "reports" as ExportType,
      title: "Waste Reports & Dispatches",
      description: "Complete geo-referenced log including predicted stream, status, coordinates, and resolution times",
      icon: FileText,
      action: exportReports,
      accentColor: "#4A7A8C",
    },
    {
      id: "users" as ExportType,
      title: "Participant Identity Registry",
      description: "User profile roster, assigned RBAC roles, cumulative reputation score, and dispatch totals",
      icon: Users,
      action: exportUsers,
      accentColor: "#5B7B54",
    },
    {
      id: "challenges" as ExportType,
      title: "Community Challenges",
      description: "Configured neighborhood challenge schemas, incentive structures, and lifecycle timeframes",
      icon: Trophy,
      action: exportChallenges,
      accentColor: "#A89874",
    },
    {
      id: "badges" as ExportType,
      title: "Accreditation & Badge Awards",
      description: "Issued credentials, verification stamps, and chronological achievement grants",
      icon: FileSpreadsheet,
      action: exportBadges,
      accentColor: "#8A6D7C",
    },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="pb-4 border-b border-[#333D35]">
        <h1 className="font-serif text-3xl text-[#EBE7DF]">
          Data Export & Compliance Manifests
        </h1>
        <p className="text-xs text-[#9FA99D] mt-1">
          Generate delimited CSV datasets for external regulatory compliance, GIS mapping, and academic audits
        </p>
      </div>

      {/* Date Filters */}
      <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
        <CardHeader className="pb-3 border-b border-[#333D35]">
          <CardTitle className="font-serif text-lg text-[#EBE7DF]">Chronological Window</CardTitle>
          <CardDescription className="text-xs text-[#9FA99D]">
            Optional filter applied to incident report timestamps
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="flex flex-col sm:flex-row items-end gap-3">
            <div className="space-y-1.5 flex-1 w-full">
              <Label htmlFor="dateFrom" className="text-xs text-[#EBE7DF]">Start Date</Label>
              <Input
                id="dateFrom"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
              />
            </div>
            <div className="space-y-1.5 flex-1 w-full">
              <Label htmlFor="dateTo" className="text-xs text-[#EBE7DF]">End Date</Label>
              <Input
                id="dateTo"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm text-xs h-9"
              />
            </div>
            {(dateFrom || dateTo) && (
              <Button
                variant="outline"
                onClick={() => {
                  setDateFrom("");
                  setDateTo("");
                }}
                className="bg-[#161D18] border-[#333D35] text-[#9FA99D] hover:text-[#EBE7DF] rounded-sm text-xs h-9"
              >
                Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Export Options Grid */}
      <div className="grid gap-3 sm:grid-cols-2">
        {exportOptions.map((option) => (
          <Card key={option.id} className="bg-[#232B25] border-[#333D35] rounded-sm hover:border-[#9FA99D]/40 transition-colors flex flex-col justify-between">
            <CardHeader className="pb-3 border-b border-[#333D35]">
              <div className="flex items-start gap-3">
                <div
                  className="w-9 h-9 rounded-sm bg-[#161D18] border border-[#333D35] flex items-center justify-center shrink-0"
                >
                  <option.icon className="h-4 w-4" style={{ color: option.accentColor }} />
                </div>
                <div>
                  <CardTitle className="font-serif text-lg text-[#EBE7DF]">{option.title}</CardTitle>
                  <CardDescription className="text-xs text-[#9FA99D] mt-1">{option.description}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-3">
              <Button
                onClick={option.action}
                disabled={isExporting !== null}
                className="w-full bg-[#EBE7DF] hover:bg-[#EBE7DF]/90 text-[#161D18] font-medium rounded-sm text-xs h-9"
              >
                {isExporting === option.id ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" />
                    Generating CSV Dataset...
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5 mr-2" />
                    Download CSV Dataset
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
