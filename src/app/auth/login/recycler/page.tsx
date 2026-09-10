"use client";

import { useState } from "react";
import Link from "next/link";
import { login } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function RecyclerLoginPage() {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsLoading(true);

    const formData = new FormData(e.currentTarget);
    try {
      const result = await login(formData);
      if (result?.error) {
        toast({
          title: "Login Failed",
          description: result.error,
          variant: "destructive",
        });
        setIsLoading(false);
      } else if (result?.success && result?.redirectUrl) {
        window.location.href = result.redirectUrl;
      }
    } catch (err: any) {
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
          Recycler Facility Portal
        </h1>
        <p className="text-sm text-[#9FA99D]">
          Intake verification, digital scale certificates, and municipal trade
        </p>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <div className="space-y-2">
          <Label
            htmlFor="email"
            className="text-xs uppercase tracking-wider text-[#9FA99D]"
          >
            Facility Email
          </Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="operations@recycler.in"
            required
            className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] placeholder-[#9FA99D]/50 h-11 focus-visible:border-[#EBE7DF] focus-visible:ring-0"
          />
        </div>

        <div className="space-y-2">
          <Label
            htmlFor="password"
            className="text-xs uppercase tracking-wider text-[#9FA99D]"
          >
            Password
          </Label>
          <Input
            id="password"
            name="password"
            type="password"
            placeholder="••••••••"
            required
            className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] placeholder-[#9FA99D]/50 h-11 focus-visible:border-[#EBE7DF] focus-visible:ring-0"
          />
        </div>

        <Button
          type="submit"
          disabled={isLoading}
          className="w-full h-11 bg-[#EBE7DF] text-[#161D18] hover:bg-[#DCD7CD] font-medium text-sm transition-colors mt-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#161D18]" /> Accessing Facility
            </>
          ) : (
            "Access Facility Console"
          )}
        </Button>
      </form>

      <div className="mt-8 pt-6 border-t border-[#333D35] flex flex-col gap-3 text-xs text-[#9FA99D]">
        <div className="flex items-center justify-between">
          <span>Unregistered recycling facility?</span>
          <Link
            href="/auth/signup/recycler"
            className="text-[#EBE7DF] hover:underline underline-offset-4 font-medium"
          >
            Register facility
          </Link>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span>Resident or independent collector?</span>
          <Link
            href="/auth/login"
            className="text-[#9FA99D] hover:text-[#EBE7DF] transition-colors"
          >
            Main portal login
          </Link>
        </div>
      </div>
    </div>
  );
}
