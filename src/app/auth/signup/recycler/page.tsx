"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signup } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function RecyclerSignupPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { toast } = useToast();
  const router = useRouter();

  async function handleClick() {
    const fullNameInput = document.getElementById("fullName") as HTMLInputElement;
    const emailInput = document.getElementById("email") as HTMLInputElement;
    const passwordInput = document.getElementById("password") as HTMLInputElement;

    if (!fullNameInput?.value || !emailInput?.value || !passwordInput?.value) {
      setErrorMsg("Please fill in all fields.");
      return;
    }
    if (passwordInput.value.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }

    setErrorMsg(null);
    setIsLoading(true);

    try {
      const formData = new FormData();
      formData.set("fullName", fullNameInput.value);
      formData.set("email", emailInput.value);
      formData.set("password", passwordInput.value);
      formData.set("role", "recycler");

      const result = await signup(formData);

      if (result?.error) {
        setErrorMsg(result.error);
        toast({
          title: "Registration Failed",
          description: result.error,
          variant: "destructive",
        });
        setIsLoading(false);
      } else if (result?.success && result?.needsVerification) {
        toast({
          title: "Check your email",
          description: "We've sent a verification code to your email.",
        });
        window.location.href = `/auth/verify-email?email=${encodeURIComponent(result.email || emailInput.value)}`;
      } else if (result?.success && result?.redirectUrl) {
        toast({
          title: "Account Created!",
          description: "Redirecting to your dashboard...",
        });
        router.push(result.redirectUrl);
      } else {
        setIsLoading(false);
      }
    } catch (err: any) {
      console.error("Signup error:", err);
      setErrorMsg("Something went wrong. Please try again.");
      toast({
        variant: "destructive",
        title: "Error",
        description: "Something went wrong. Please try again.",
      });
      setIsLoading(false);
    }
  }

  return (
    <div className="bg-[#19211B] border border-[#333D35] p-8 sm:p-10 shadow-2xl">
      <div className="flex flex-col space-y-2 text-left mb-8 pb-6 border-b border-[#333D35]">
        <h1 className="font-serif text-3xl sm:text-4xl text-[#EBE7DF] tracking-tight">
          Register Recycling Facility
        </h1>
        <p className="text-sm text-[#9FA99D]">
          Purchase municipal dry waste and issue certified weight manifests
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <Label
            htmlFor="fullName"
            className="text-xs uppercase tracking-wider text-[#9FA99D]"
          >
            Facility / Business Name
          </Label>
          <Input
            id="fullName"
            type="text"
            placeholder="e.g. Karnataka Polymers Recyclers Pvt Ltd"
            className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] placeholder-[#9FA99D]/50 h-11 focus-visible:border-[#EBE7DF] focus-visible:ring-0"
          />
        </div>

        <div className="space-y-2">
          <Label
            htmlFor="email"
            className="text-xs uppercase tracking-wider text-[#9FA99D]"
          >
            Official Facility Email
          </Label>
          <Input
            id="email"
            type="email"
            placeholder="procurement@facility.in"
            className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] placeholder-[#9FA99D]/50 h-11 focus-visible:border-[#EBE7DF] focus-visible:ring-0"
          />
        </div>

        <div className="space-y-2">
          <Label
            htmlFor="password"
            className="text-xs uppercase tracking-wider text-[#9FA99D]"
          >
            Master Password
          </Label>
          <Input
            id="password"
            type="password"
            placeholder="••••••••"
            className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] placeholder-[#9FA99D]/50 h-11 focus-visible:border-[#EBE7DF] focus-visible:ring-0"
          />
        </div>

        {errorMsg && (
          <div className="bg-red-950/40 border border-red-800/40 p-3 text-xs text-red-400">
            {errorMsg}
          </div>
        )}

        {/* Onboarding steps note */}
        <div className="bg-[#161D18] border border-[#333D35] p-4 space-y-2">
          <span className="text-xs font-medium text-[#EBE7DF] block">
            Verification Protocol:
          </span>
          <ul className="text-xs text-[#9FA99D] space-y-1.5">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#5B7B54] mt-0.5 flex-shrink-0" />
              <span>Complete GSTIN and KSPCB authorization profile</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#5B7B54] mt-0.5 flex-shrink-0" />
              <span>Direct access to ward collection center tenders</span>
            </li>
          </ul>
        </div>

        <Button
          type="button"
          disabled={isLoading}
          onClick={handleClick}
          className="w-full h-11 bg-[#EBE7DF] text-[#161D18] hover:bg-[#DCD7CD] font-medium text-sm transition-colors mt-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#161D18]" /> Registering Facility...
            </>
          ) : (
            "Create Facility Account"
          )}
        </Button>
      </div>

      <div className="mt-8 pt-6 border-t border-[#333D35] flex flex-col gap-3 text-xs text-[#9FA99D]">
        <div className="flex items-center justify-between">
          <span>Already registered?</span>
          <Link
            href="/auth/login/recycler"
            className="text-[#EBE7DF] hover:underline underline-offset-4 font-medium"
          >
            Facility sign in
          </Link>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span>Not a commercial recycler?</span>
          <Link
            href="/auth/signup"
            className="text-[#9FA99D] hover:text-[#EBE7DF] transition-colors"
          >
            Role selection
          </Link>
        </div>
      </div>
    </div>
  );
}
