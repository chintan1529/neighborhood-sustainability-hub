"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw, Loader2, Database } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function RecalculateButton() {
  const { toast } = useToast();
  const [isRecalculating, setIsRecalculating] = useState(false);

  const handleRecalculate = async () => {
    setIsRecalculating(true);
    try {
      const res = await fetch("/api/intelligence/recalculate", {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        toast({
          title: "Risk Scores Recalculated",
          description: `${data.zonesUpdated} zones updated, ${data.zonesRemoved} stale zones removed in ${data.duration}ms.`,
        });
      } else {
        throw new Error(data.error);
      }
    } catch (err: any) {
      toast({
        title: "Recalculation Failed",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsRecalculating(false);
    }
  };

  return (
    <Button
      onClick={handleRecalculate}
      disabled={isRecalculating}
      variant="outline"
      size="sm"
      className="bg-[#232B25] border-[#333D35] text-[#EBE7DF] hover:bg-[#19211B] rounded-sm text-xs h-9 gap-1.5"
    >
      {isRecalculating ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#9FA99D]" />
      ) : (
        <RefreshCw className="h-3.5 w-3.5 text-[#5B7B54]" />
      )}
      {isRecalculating ? "Recalculating..." : "Recalculate Grid"}
    </Button>
  );
}

export function SeedBenchmarksButton() {
  const { toast } = useToast();
  const [isSeeding, setIsSeeding] = useState(false);

  const handleSeed = async () => {
    setIsSeeding(true);
    try {
      const res = await fetch("/api/intelligence/seed-benchmarks", {
        method: "POST",
      });
      const data = await res.json();
      if (data.success) {
        toast({
          title: "Benchmarks Seeded",
          description: `${data.inserted} cities loaded successfully.`,
        });
      } else {
        throw new Error(data.error);
      }
    } catch (err: any) {
      toast({
        title: "Seeding Failed",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <Button
      onClick={handleSeed}
      disabled={isSeeding}
      variant="outline"
      size="sm"
      className="bg-[#232B25] border-[#333D35] text-[#EBE7DF] hover:bg-[#19211B] rounded-sm text-xs h-9 gap-1.5"
    >
      {isSeeding ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#9FA99D]" />
      ) : (
        <Database className="h-3.5 w-3.5 text-[#4A7A8C]" />
      )}
      {isSeeding ? "Syncing..." : "Sync Gov Baselines"}
    </Button>
  );
}
