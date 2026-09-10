"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function RunPredictionButton() {
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleRunPrediction = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/predictions", {
        method: "POST",
      });

      const data = await response.json();

      if (data.success) {
        const rescueNote = data.rescuedCount
          ? ` ${data.rescuedCount} top candidates were promoted to avoid an empty cycle.`
          : "";
        toast({
          title: "Prediction Complete",
          description: `Generated ${data.predictions?.length || 0} hotspots from ${data.candidateCount || 0} candidates. ${data.filteredOut || 0} candidates were filtered out.${rescueNote}`,
        });
      } else {
        throw new Error(data.message || "Failed to generate predictions");
      }
    } catch (error: any) {
      toast({
        title: "Prediction Failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      onClick={handleRunPrediction}
      disabled={loading}
      variant="outline"
      className="bg-[#232B25] border-[#333D35] text-[#EBE7DF] hover:bg-[#19211B] hover:text-[#EBE7DF] rounded-sm text-xs h-9"
    >
      {loading ? (
        <>
          <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin text-[#9FA99D]" />
          Computing Hotspots...
        </>
      ) : (
        <>
          <Sparkles className="mr-2 h-3.5 w-3.5 text-[#5B7B54]" />
          Run Predictive Cycle
        </>
      )}
    </Button>
  );
}
