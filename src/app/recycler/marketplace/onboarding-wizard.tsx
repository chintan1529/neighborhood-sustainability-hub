"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Loader2,
  Store,
  MapPin,
  ShieldCheck,
  Info,
} from "lucide-react";
import { WasteCategory } from "@/types/database";
import {
  requestRecyclerVerification,
  VerificationFormData,
} from "@/app/actions/marketplace";
import MapLoader from "@/components/marketplace/map-loader";
import { useToast } from "@/hooks/use-toast";
import { CATEGORY_COLORS } from "@/lib/design-tokens";

const CATEGORIES: { id: WasteCategory; label: string }[] = [
  { id: "plastic", label: "Plastic (PET, HDPE, Films)" },
  { id: "paper", label: "Paper & Clean Fiber" },
  { id: "metal", label: "Scrap & Non-Ferrous Metal" },
  { id: "glass", label: "Glass Bottles & Cullet" },
  { id: "organic", label: "Organic & Biodegradable" },
  { id: "mixed", label: "Mixed Dry Recyclables" },
];

export default function OnboardingWizard() {
  const router = useRouter();
  const { toast } = useToast();

  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [formData, setFormData] = useState<Partial<VerificationFormData>>({
    accepted_categories: [],
    service_radius_km: 10,
  });

  const toggleCategory = (cat: WasteCategory) => {
    setFormData((prev) => {
      const current = prev.accepted_categories || [];
      if (current.includes(cat)) {
        return {
          ...prev,
          accepted_categories: current.filter((c) => c !== cat),
        };
      } else {
        return { ...prev, accepted_categories: [...current, cat] };
      }
    });
  };

  const handleNext = () => {
    if (step === 1) {
      if (
        !formData.business_name ||
        (formData.accepted_categories?.length || 0) === 0
      ) {
        toast({
          title: "Incomplete Profile",
          description: "Business name and at least one accepted waste category are required.",
          variant: "destructive",
        });
        return;
      }
    }
    setStep((s) => s + 1);
  };

  const handleSubmit = async () => {
    if (!formData.latitude || !formData.longitude) {
      toast({
        title: "Location Missing",
        description: "Please specify facility coordinates on the map.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await requestRecyclerVerification(
        formData as VerificationFormData,
      );

      if (result.success) {
        toast({
          title: "Application Submitted",
          description:
            "Your business credentials are now queued for administrative verification.",
        });
        router.refresh();
      } else {
        toast({
          title: "Submission Error",
          description: result.error,
          variant: "destructive",
        });
      }
    } catch {
      toast({
        title: "Error",
        description: "Failed to submit application.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto py-8">
      <div className="mb-8 text-center">
        <div className="mx-auto w-12 h-12 bg-[#232B25] border border-[#333D35] text-[#EBE7DF] rounded-sm flex items-center justify-center mb-4">
          <ShieldCheck className="w-6 h-6 text-[#5B7B54]" />
        </div>
        <h1 className="font-serif text-3xl md:text-4xl text-[#EBE7DF]">
          Operator Accreditation
        </h1>
        <p className="text-xs text-[#9FA99D] mt-2 max-w-xl mx-auto">
          Accredit your recovery facility to bid on commercial waste streams and source clean, verified materials directly from neighborhood nodes.
        </p>

        {/* Progress Bar */}
        <div className="flex gap-2 mt-6 max-w-xs mx-auto">
          {[1, 2].map((s) => (
            <div
              key={s}
              className={`h-1 flex-1 transition-colors duration-300 rounded-none ${
                s <= step ? "bg-[#5B7B54]" : "bg-[#232B25] border border-[#333D35]"
              }`}
            />
          ))}
        </div>
      </div>

      <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
        {step === 1 && (
          <>
            <CardHeader className="border-b border-[#333D35] pb-4">
              <CardTitle className="font-serif text-xl text-[#EBE7DF] flex items-center gap-2">
                <Store className="w-4 h-4 text-[#9FA99D]" /> Facility & Stream Profile
              </CardTitle>
              <CardDescription className="text-xs text-[#9FA99D]">
                Enter legal facility identity and authorized processing streams.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs text-[#EBE7DF]">Registered Legal Entity Name *</Label>
                  <Input
                    placeholder="e.g. Apex Resource Recovery Ltd."
                    className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm placeholder:text-[#9FA99D]/60 focus-visible:ring-1 focus-visible:ring-[#9FA99D] h-9 text-xs"
                    value={formData.business_name || ""}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        business_name: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-[#EBE7DF]">Tax ID / GST Identification (Optional)</Label>
                  <Input
                    placeholder="Fast-tracks municipal compliance verification"
                    className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm placeholder:text-[#9FA99D]/60 focus-visible:ring-1 focus-visible:ring-[#9FA99D] h-9 text-xs"
                    value={formData.tax_id || ""}
                    onChange={(e) =>
                      setFormData((p) => ({ ...p, tax_id: e.target.value }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#333D35]">
                <Label className="text-xs text-[#EBE7DF]">Authorized Recovery Streams *</Label>
                <p className="text-[11px] text-[#9FA99D]">
                  Select the material streams your plant is permitted and equipped to intake.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {CATEGORIES.map((cat) => {
                    const isSelected = formData.accepted_categories?.includes(cat.id);
                    const streamColor = CATEGORY_COLORS[cat.id] || "#9FA99D";
                    return (
                      <div
                        key={cat.id}
                        className={`flex items-center space-x-3 p-3 rounded-sm border cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-[#161D18] border-[#EBE7DF]/40"
                            : "bg-[#19211B] border-[#333D35] hover:border-[#9FA99D]/30"
                        }`}
                        onClick={() => toggleCategory(cat.id)}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: streamColor }}
                        />
                        <span className="text-xs text-[#EBE7DF] flex-grow select-none">
                          {cat.label}
                        </span>
                        {isSelected && (
                          <span className="text-[10px] font-mono text-[#5B7B54]">Active</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </>
        )}

        {step === 2 && (
          <>
            <CardHeader className="border-b border-[#333D35] pb-4">
              <CardTitle className="font-serif text-xl text-[#EBE7DF] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#9FA99D]" /> Operating Depot Coordinates
              </CardTitle>
              <CardDescription className="text-xs text-[#9FA99D]">
                Define your facility centroid and logistical pickup radius.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 pt-6">
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <Label className="text-[#EBE7DF]">Logistics Service Radius</Label>
                  <span className="font-mono text-[#5B7B54]">
                    {formData.service_radius_km} km
                  </span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="50"
                  step="1"
                  className="w-full h-1.5 bg-[#161D18] border border-[#333D35] rounded-none appearance-none cursor-pointer accent-[#5B7B54]"
                  value={formData.service_radius_km}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      service_radius_km: parseInt(e.target.value),
                    }))
                  }
                />
                <p className="text-[11px] font-mono text-[#9FA99D] text-right">
                  Maximum outbound haulage dispatch perimeter
                </p>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#333D35]">
                <Label className="text-xs text-[#EBE7DF]">Facility Centroid *</Label>
                <div className="p-3 bg-[#161D18] border border-[#333D35] rounded-sm flex items-start gap-2.5">
                  <Info className="h-4 w-4 mt-0.5 text-[#9FA99D] flex-shrink-0" />
                  <p className="text-xs text-[#9FA99D]">
                    Position the pin on the depot yard or intake gate to compute precise route manifests.
                  </p>
                </div>
                <div className="border border-[#333D35] rounded-sm overflow-hidden relative">
                  <MapLoader
                    interactive={true}
                    onLocationSelect={(lat: number, lng: number) =>
                      setFormData((p) => ({
                        ...p,
                        latitude: lat,
                        longitude: lng,
                      }))
                    }
                    height="320px"
                  />
                  {formData.latitude && (
                    <div className="absolute bottom-3 left-3 z-[400] bg-[#161D18]/90 border border-[#333D35] px-2.5 py-1 text-[11px] font-mono text-[#EBE7DF] flex items-center gap-1.5">
                      <MapPin className="h-3 w-3 text-[#5B7B54]" /> Coordinates Fixed: {formData.latitude.toFixed(4)}, {formData.longitude?.toFixed(4)}
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </>
        )}

        <CardFooter className="bg-[#19211B] border-t border-[#333D35] p-4 flex justify-between">
          <Button
            variant="outline"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1 || isSubmitting}
            className="bg-[#232B25] border-[#333D35] text-[#9FA99D] hover:text-[#EBE7DF] hover:bg-[#161D18] rounded-sm text-xs h-9"
          >
            Previous
          </Button>

          {step === 1 ? (
            <Button
              onClick={handleNext}
              className="bg-[#EBE7DF] hover:bg-[#EBE7DF]/90 text-[#161D18] font-medium rounded-sm text-xs h-9 px-4"
            >
              Continue to Logistics
            </Button>
          ) : (
            <Button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="bg-[#EBE7DF] hover:bg-[#EBE7DF]/90 text-[#161D18] font-medium rounded-sm text-xs h-9 px-5"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> Submitting
                </>
              ) : (
                "Submit Accreditation Request"
              )}
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
