"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Loader2,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  UploadCloud,
  Locate,
} from "lucide-react";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import Map from "@/components/ui/map";
import { WASTE_CATEGORIES } from "@/lib/constants";
import { compressImage } from "@/lib/utils";

const steps = ["Photo", "Classification", "Location", "Details", "Review"];

const formSchema = z.object({
  photo: z.any().refine((files) => files?.length > 0, "Photo is required"),
  category: z.string().min(1, "Category is required"),
  latitude: z.number(),
  longitude: z.number(),
  notes: z.string().optional(),
  address: z.string().optional(),
});

export function ReportWizard() {
  const [step, setStep] = useState(0);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isClassifying, setIsClassifying] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);

  const { toast } = useToast();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      category: "",
      latitude: 12.9716, // Default Bangalore
      longitude: 77.5946,
      notes: "",
      address: "",
    },
  });

  // Step 1: Photo Handling
  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);

      form.setValue("photo", e.target.files);
      setStep(1);
      // Auto-trigger AI classification
      classifyImage(file);
    }
  };

  // Step 2: Classification Logic (with Fallback)
  const classifyImage = async (file: File) => {
    setIsClassifying(true);
    try {
      const compressedBlob = await compressImage(file, 800);

      const base64data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(",")[1];
          resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(compressedBlob);
      });

      // Call our Next.js API route for classification
      const response = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64data }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Classification request failed");
      }

      if (!data.ai_available || !data.predicted_class) {
        toast({
          title: "AI Service Unavailable",
          description:
            data.message || "Please select the waste category manually.",
        });
      } else if (data.predicted_class) {
        // Edge Function returns { predicted_class, confidence, ai_available }
        const category = data.predicted_class;

        if (
          WASTE_CATEGORIES[
          category as import("@/types/database").WasteCategory
          ]
        ) {
          form.setValue("category", category);
          setConfidence(data.confidence);
          toast({
            title: "AI Classified!",
            description: `Identified as ${WASTE_CATEGORIES[category as import("@/types/database").WasteCategory].label} (${Math.round(data.confidence * 100)}% confidence)`,
          });
        } else {
          // Fallback if category not in our list
          form.setValue("category", "mixed");
          toast({
            title: "AI Classified",
            description: `Detected: ${category}. Please verify or select correctly.`,
          });
        }
      }
    } catch (e) {
      console.error(e);
      toast({
        title: "Classification Error",
        description:
          e instanceof Error
            ? e.message
            : "Please select the waste category manually.",
      });
    } finally {
      setIsClassifying(false);
    }
  };
  // Step 3: Geolocation
  const getCurrentLocation = () => {
    setLocationLoading(true);
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          form.setValue("latitude", position.coords.latitude);
          form.setValue("longitude", position.coords.longitude);
          setLocationLoading(false);
          toast({ title: "Location detected" });
        },
        (error) => {
          console.error("Geolocation error:", error);
          toast({
            variant: "destructive",
            title: "Location detection failed",
            description: "Please pin your location manually on the map.",
          });
          setLocationLoading(false);
        },
      );
    } else {
      toast({
        variant: "destructive",
        title: "Not supported",
        description: "Geolocation is not supported by your browser.",
      });
      setLocationLoading(false);
    }
  };

  // Submission Logic - Uses Server Action to bypass RLS
  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setIsSubmitting(true);
    try {
      // Import the server action dynamically
      const { submitReport } = await import("@/app/resident/report/actions");

      // Convert photo to base64
      const file = values.photo[0];
      const reader = new FileReader();

      const photoBase64 = await new Promise<string>((resolve, reject) => {
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(",")[1];
          resolve(base64);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });

      const result = await submitReport({
        category: values.category,
        latitude: values.latitude,
        longitude: values.longitude,
        address: values.address,
        notes: values.notes,
        photoBase64,
        photoName: file.name,
      });

      if (!result.success) {
        throw new Error(result.error);
      }

      toast({
        title: "Report Submitted!",
        description: "You earned 10 points!",
      });

      if (result.unlockedBadges && result.unlockedBadges.length > 0) {
        // Wait before redirecting
        setTimeout(() => {
          router.push("/resident");
        }, 4000);
      } else {
        router.push("/resident");
      }
    } catch (error: any) {
      console.error(error);
      toast({
        variant: "destructive",
        title: "Submission Failed",
        description: error.message || "Please try again",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const nextStep = () => setStep((s) => Math.min(s + 1, steps.length - 1));
  const prevStep = () => setStep((s) => Math.max(s - 1, 0));

  return (
    <div className="max-w-2xl mx-auto">
      {/* Progress Steps */}
      <div className="flex justify-between mb-8">
        {steps.map((label, idx) => (
          <div key={label} className="flex flex-col items-center">
            <div
              className={`w-8 h-8 rounded border flex items-center justify-center text-xs font-medium transition-colors ${
                step > idx
                  ? "bg-[#232B25] border-[#5B7B54] text-[#5B7B54]"
                  : step === idx
                  ? "bg-[#EBE7DF] border-[#EBE7DF] text-[#161D18]"
                  : "bg-[#161D18] border-[#333D35] text-[#9FA99D]"
              }`}
            >
              {step > idx ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
            </div>
            <span className="text-[11px] mt-1.5 text-[#9FA99D] hidden sm:block">
              {label}
            </span>
          </div>
        ))}
      </div>

      <Card className="bg-[#232B25] border-[#333D35] text-[#EBE7DF]">
        <CardHeader className="border-b border-[#333D35] pb-4">
          <CardTitle className="font-serif text-2xl text-[#EBE7DF]">{steps[step]}</CardTitle>
          <CardDescription className="text-xs text-[#9FA99D]">
            Step {step + 1} of {steps.length}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Step 0: Photo */}
              {step === 0 && (
                <div className="flex flex-col items-center justify-center gap-6 py-6">
                  <div
                    className="w-full h-64 border border-dashed border-[#333D35] rounded flex flex-col items-center justify-center cursor-pointer hover:border-[#EBE7DF]/40 hover:bg-[#19211B] transition bg-[#161D18] relative overflow-hidden"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {photoPreview ? (
                      <Image
                        src={photoPreview}
                        alt="Preview"
                        fill
                        className="object-contain"
                      />
                    ) : (
                      <>
                        <UploadCloud className="h-10 w-10 text-[#9FA99D] mb-3" />
                        <p className="text-sm font-medium text-[#EBE7DF]">
                          Upload or capture waste photo
                        </p>
                        <p className="text-xs text-[#9FA99D] mt-1">
                          Camera snapshot or JPG, PNG up to 10MB
                        </p>
                      </>
                    )}
                    <input
                      type="file"
                      ref={fileInputRef}
                      className="hidden"
                      accept="image/*"
                      onChange={handlePhotoSelect}
                    />
                  </div>
                </div>
              )}

              {/* Step 1: Classification */}
              {step === 1 && (
                <div className="space-y-6">
                  {isClassifying ? (
                    <div className="flex flex-col items-center justify-center py-8 space-y-6">
                      <style>{`
                        @keyframes scan {
                          0%, 100% { top: 0%; opacity: 0; }
                          10%, 90% { opacity: 1; }
                          50% { top: 100%; }
                        }
                      `}</style>
                      <div className="relative w-56 h-56 rounded border border-[#333D35] overflow-hidden shadow-2xl bg-[#161D18]">
                        {photoPreview ? (
                          <Image
                            src={photoPreview}
                            alt="Scanning"
                            fill
                            className="object-cover opacity-80"
                          />
                        ) : (
                          <div className="w-full h-full bg-[#161D18] flex items-center justify-center">
                            <UploadCloud className="h-10 w-10 text-[#9FA99D] opacity-50" />
                          </div>
                        )}
                        {/* Scanning Laser Animation */}
                        <div
                          className="absolute left-0 right-0 h-1 bg-[#4A7A8C] shadow-[0_0_15px_3px_rgba(74,122,140,0.6)] z-10"
                          style={{ animation: "scan 2.5s cubic-bezier(0.4, 0, 0.2, 1) infinite" }}
                        />
                        {/* Radar Pulse Overlay */}
                        <div className="absolute inset-0 bg-[#4A7A8C]/10 animate-pulse mix-blend-overlay" />
                      </div>

                      <div className="text-center space-y-2">
                        <div className="flex items-center justify-center gap-2.5">
                          <Loader2 className="h-5 w-5 animate-spin text-[#EBE7DF]" />
                          <h3 className="font-serif text-2xl text-[#EBE7DF]">
                            Analyzing Material Stream
                          </h3>
                        </div>
                        <p className="text-xs text-[#9FA99D]">
                          Running computer vision classification across 7 categories...
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {photoPreview && (
                        <div className="relative h-48 w-full rounded-lg overflow-hidden bg-black/5 mx-auto">
                          <Image
                            src={photoPreview}
                            alt="Preview"
                            fill
                            className="object-contain"
                          />
                        </div>
                      )}

                      <FormField
                        control={form.control}
                        name="category"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Waste Category</FormLabel>
                            <Select
                              onValueChange={field.onChange}
                              defaultValue={field.value}
                              value={field.value}
                            >
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select category" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {Object.entries(WASTE_CATEGORIES).map(
                                  ([key, value]) => (
                                    <SelectItem key={key} value={key}>
                                      <span className="flex items-center gap-2">
                                        <span>{value.icon}</span>
                                        {value.label}
                                      </span>
                                    </SelectItem>
                                  ),
                                )}
                              </SelectContent>
                            </Select>
                            {confidence && field.value && (
                              <p className="text-xs text-muted-foreground mt-1">
                                AI Confidence: {Math.round(confidence * 100)}%
                              </p>
                            )}
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Step 2: Location */}
              {step === 2 && (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={getCurrentLocation}
                      disabled={locationLoading}
                      className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] hover:bg-[#19211B] text-xs"
                    >
                      {locationLoading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" />
                      ) : (
                        <Locate className="h-3.5 w-3.5 mr-2" />
                      )}
                      Use My Location
                    </Button>
                  </div>
                  {/* Map Container */}
                  <div className="relative h-[360px] w-full border border-[#333D35] rounded overflow-hidden bg-[#161D18]">
                    <Map
                      center={[
                        form.watch("latitude") || 12.9716,
                        form.watch("longitude") || 77.5946,
                      ]}
                      onLocationSelect={(lat: number, lng: number) => {
                        form.setValue("latitude", lat, {
                          shouldValidate: true,
                        });
                        form.setValue("longitude", lng, {
                          shouldValidate: true,
                        });
                      }}
                      markerPosition={[
                        form.watch("latitude"),
                        form.watch("longitude"),
                      ]}
                    />
                  </div>
                  <p className="text-xs text-[#9FA99D] text-center">
                    Tap map to refine street corner pin location
                  </p>
                </div>
              )}

              {/* Step 3: Details */}
              {step === 3 && (
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs uppercase tracking-wider text-[#9FA99D]">
                          Address / Landmark
                        </FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g. Near 14th Main junction, Sector 4"
                            className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] placeholder-[#9FA99D]/50 h-11 focus-visible:border-[#EBE7DF] focus-visible:ring-0"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="text-xs text-red-400" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs uppercase tracking-wider text-[#9FA99D]">
                          Collector Instructions (Optional)
                        </FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Notes on accessibility, approximate weight, or separation..."
                            className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] placeholder-[#9FA99D]/50 resize-none min-h-[100px] focus-visible:border-[#EBE7DF] focus-visible:ring-0"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="text-xs text-red-400" />
                      </FormItem>
                    )}
                  />
                </div>
              )}

              {/* Step 4: Review */}
              {step === 4 && (
                <div className="space-y-5">
                  <div className="rounded border border-[#333D35] bg-[#161D18] p-4 space-y-4">
                    <div className="flex items-start gap-4">
                      {photoPreview && (
                        <div className="relative h-20 w-20 rounded border border-[#333D35] overflow-hidden bg-[#121714]">
                          <Image
                            src={photoPreview}
                            alt="Waste"
                            fill
                            className="object-cover"
                          />
                        </div>
                      )}
                      <div>
                        <p className="font-serif text-xl capitalize text-[#EBE7DF]">
                          {form.getValues("category")} Stream
                        </p>
                        <p className="text-xs text-[#9FA99D] mt-0.5">
                          {form.getValues("address") || "Pinned Ward Location"}
                        </p>
                      </div>
                    </div>
                    {form.getValues("notes") && (
                      <div className="text-xs bg-[#232B25] p-3 rounded border border-[#333D35] text-[#9FA99D]">
                        &quot;{form.getValues("notes")}&quot;
                      </div>
                    )}
                  </div>

                  <div className="bg-[#161D18] border border-[#333D35] p-4 rounded flex items-center gap-3">
                    <CheckCircle2 className="h-4 w-4 text-[#5B7B54] flex-shrink-0" />
                    <div className="text-xs">
                      <p className="font-medium text-[#EBE7DF]">Ready for municipal routing</p>
                      <p className="text-[#9FA99D] mt-0.5">
                        +10 Civic Karma points will credit upon collection verification.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </form>
          </Form>
        </CardContent>
        <CardFooter className="flex justify-between border-t border-[#333D35] pt-4">
          <Button
            variant="outline"
            onClick={prevStep}
            disabled={step === 0 || isSubmitting}
            className="bg-[#161D18] border-[#333D35] text-[#9FA99D] hover:text-[#EBE7DF] hover:bg-[#19211B] text-xs"
          >
            <ChevronLeft className="mr-1.5 h-3.5 w-3.5" /> Back
          </Button>

          {step < steps.length - 1 ? (
            <Button
              onClick={nextStep}
              disabled={step === 0 && !photoPreview}
              className="bg-[#EBE7DF] text-[#161D18] hover:bg-[#DCD7CD] text-xs font-medium px-5"
            >
              Continue <ChevronRight className="ml-1.5 h-3.5 w-3.5" />
            </Button>
          ) : (
            <Button
              onClick={form.handleSubmit(onSubmit)}
              disabled={isSubmitting}
              className="bg-[#EBE7DF] text-[#161D18] hover:bg-[#DCD7CD] text-xs font-medium px-6"
            >
              {isSubmitting && (
                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin text-[#161D18]" />
              )}
              Submit Ward Report
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
