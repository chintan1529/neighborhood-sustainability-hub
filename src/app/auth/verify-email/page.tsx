"use client";

import { useState, useRef, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  Loader2,
  Mail,
  ShieldCheck,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";
import { verifyEmailOtp, resendOtp } from "@/app/actions/verify-email";

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-[#19211B] border border-[#333D35] p-8 sm:p-10 shadow-2xl flex flex-col items-center justify-center space-y-4">
          <div className="w-12 h-12 rounded bg-[#232B25] border border-[#333D35] flex items-center justify-center animate-pulse">
            <Mail className="w-6 h-6 text-[#EBE7DF]" />
          </div>
          <p className="text-xs text-[#9FA99D]">Preparing verification console...</p>
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const { toast } = useToast();

  // Cooldown timer for resend
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(
        () => setResendCooldown(resendCooldown - 1),
        1000,
      );
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  // Focus first input on mount
  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  const handleChange = (index: number, value: string) => {
    if (value && !/^\d$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (pasted.length > 0) {
      const newOtp = [...otp];
      for (let i = 0; i < 6; i++) {
        newOtp[i] = pasted[i] || "";
      }
      setOtp(newOtp);
      const nextEmpty = newOtp.findIndex((v) => !v);
      inputRefs.current[nextEmpty === -1 ? 5 : nextEmpty]?.focus();
    }
  };

  const handleVerify = useCallback(async () => {
    const token = otp.join("");
    if (token.length !== 6) {
      toast({
        variant: "destructive",
        title: "Invalid Code",
        description: "Please enter the complete 6-digit code.",
      });
      return;
    }

    setIsVerifying(true);
    try {
      const result = await verifyEmailOtp({ email, token });

      if (result.error) {
        toast({
          variant: "destructive",
          title: "Verification Failed",
          description: result.error,
        });
        setOtp(["", "", "", "", "", ""]);
        inputRefs.current[0]?.focus();
      } else if (result.success && result.redirectUrl) {
        toast({
          title: "Account Activated",
          description: "Your ward credentials are confirmed.",
        });
        window.location.href = result.redirectUrl;
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Something went wrong. Please try again.",
      });
    } finally {
      setIsVerifying(false);
    }
  }, [otp, email, toast]);

  // Auto-submit when all 6 digits are filled
  useEffect(() => {
    if (otp.every((digit) => digit !== "") && !isVerifying) {
      handleVerify();
    }
  }, [otp, isVerifying, handleVerify]);

  const handleResend = async () => {
    if (resendCooldown > 0) return;

    setIsResending(true);
    try {
      const result = await resendOtp(email);

      if (result.error) {
        toast({
          variant: "destructive",
          title: "Resend Failed",
          description: result.error,
        });
      } else {
        toast({
          title: "Code Dispatched",
          description: "A fresh verification token was sent to your email.",
        });
        setResendCooldown(60);
        setOtp(["", "", "", "", "", ""]);
        inputRefs.current[0]?.focus();
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to resend code. Please try again.",
      });
    } finally {
      setIsResending(false);
    }
  };

  const maskedEmail = email
    ? email.replace(/(.{2})(.*)(@.*)/, (_, a, b, c) => a + "*".repeat(b.length) + c)
    : "";

  return (
    <div className="bg-[#19211B] border border-[#333D35] p-8 sm:p-10 shadow-2xl">
      <div className="flex flex-col space-y-2 text-left mb-8 pb-6 border-b border-[#333D35]">
        <div className="flex items-center gap-2 mb-1">
          <ShieldCheck className="w-4 h-4 text-[#5B7B54]" />
          <span className="text-[11px] uppercase tracking-wider text-[#9FA99D]">
            Civic Security Check
          </span>
        </div>
        <h1 className="font-serif text-3xl sm:text-4xl text-[#EBE7DF] tracking-tight">
          Verify Email Address
        </h1>
        <p className="text-sm text-[#9FA99D]">
          Enter the 6-digit confirmation token sent to{" "}
          <span className="text-[#EBE7DF] font-medium">{maskedEmail}</span>
        </p>
      </div>

      <div className="space-y-6">
        {/* OTP Input Grid */}
        <div className="flex justify-center gap-2 sm:gap-3">
          {otp.map((digit, index) => (
            <Input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={digit}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={index === 0 ? handlePaste : undefined}
              className="w-11 h-14 text-center font-serif text-2xl text-[#EBE7DF] bg-[#161D18] border-[#333D35] focus-visible:border-[#EBE7DF] focus-visible:ring-0"
              disabled={isVerifying}
              aria-label={`Digit ${index + 1}`}
            />
          ))}
        </div>

        {/* Verify Button */}
        <Button
          onClick={handleVerify}
          className="w-full h-11 bg-[#EBE7DF] text-[#161D18] hover:bg-[#DCD7CD] font-medium text-sm transition-colors"
          disabled={isVerifying || otp.some((d) => !d)}
        >
          {isVerifying ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#161D18]" />
              Verifying Token...
            </>
          ) : (
            "Confirm and Activate"
          )}
        </Button>

        {/* Resend */}
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={handleResend}
            disabled={isResending || resendCooldown > 0}
            className="text-xs text-[#9FA99D] hover:text-[#EBE7DF] transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            {isResending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Dispatching...
              </>
            ) : resendCooldown > 0 ? (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                Resend available in {resendCooldown}s
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                Resend verification token
              </>
            )}
          </button>
        </div>
      </div>

      <div className="mt-8 pt-6 border-t border-[#333D35] flex items-center justify-between text-xs text-[#9FA99D]">
        <Link
          href="/auth/signup"
          className="hover:text-[#EBE7DF] inline-flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft className="w-3 h-3" />
          Back to registration
        </Link>
        <Link href="/auth/login" className="hover:text-[#EBE7DF] transition-colors">
          Sign in
        </Link>
      </div>
    </div>
  );
}
