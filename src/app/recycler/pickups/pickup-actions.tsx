"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { startPickup, completePickup } from "@/app/actions/marketplace";
import { Truck, CheckCircle2, Loader2 } from "lucide-react";

export default function PickupActions({
  transactionId,
  status,
}: {
  transactionId: string;
  status: string;
}) {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { toast } = useToast();

  const handleStartPickup = async () => {
    setIsLoading(true);
    const result = await startPickup(transactionId);
    setIsLoading(false);
    if (result.success) {
      toast({
        title: "Intake Transit Initiated",
        description:
          "The generator was alerted. Logistics vehicle is assigned to the sector.",
      });
      router.refresh();
    } else {
      toast({
        title: "Logistics Error",
        description: result.error,
        variant: "destructive",
      });
    }
  };

  const handleCompletePickup = async () => {
    setIsLoading(true);
    const result = await completePickup(transactionId, "cash");
    setIsLoading(false);
    if (result.success) {
      toast({
        title: "Intake Manifest Cleared",
        description: "Transaction finalized and weight credited.",
      });
      router.refresh();
    } else {
      toast({
        title: "Settlement Error",
        description: result.error,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-2">
      {status === "confirmed" && (
        <button
          onClick={handleStartPickup}
          disabled={isLoading}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#EBE7DF] text-[#161D18] hover:bg-[#DCD7CD] transition-colors disabled:opacity-50"
        >
          {isLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Truck className="h-3.5 w-3.5" />
          )}
          Initiate Transit
        </button>
      )}
      {status === "picked_up" && (
        <button
          onClick={handleCompletePickup}
          disabled={isLoading}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium bg-[#5B7B54] text-[#EBE7DF] hover:bg-[#4E6B48] transition-colors disabled:opacity-50"
        >
          {isLoading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5" />
          )}
          Reconcile & Clear Intake
        </button>
      )}
    </div>
  );
}
