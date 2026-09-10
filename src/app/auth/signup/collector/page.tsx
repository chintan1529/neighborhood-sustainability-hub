"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { signup } from "@/app/auth/actions";

const formSchema = z
  .object({
    fullName: z
      .string()
      .min(2, { message: "Name must be at least 2 characters" }),
    email: z.string().email({ message: "Please enter a valid email address" }),
    password: z
      .string()
      .min(6, { message: "Password must be at least 6 characters" }),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

export default function CollectorSignupPage() {
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true);

    try {
      const formData = new FormData();
      formData.append("fullName", values.fullName);
      formData.append("email", values.email);
      formData.append("password", values.password);
      formData.append("role", "collector");

      const result = await signup(formData);

      if (result?.error) {
        toast({
          variant: "destructive",
          title: "Signup failed",
          description: result.error,
        });
        setIsLoading(false);
      } else if (result?.success && result?.needsVerification) {
        toast({
          title: "Check your email",
          description: "We've sent a verification code to your email.",
        });
        window.location.href = `/auth/verify-email?email=${encodeURIComponent(result.email || values.email)}`;
      } else if (result?.success && result?.redirectUrl) {
        toast({
          title: "Success",
          description: "Collector account created successfully",
        });
        window.location.href = result.redirectUrl;
      }
    } catch (error: any) {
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
          Collector Registration
        </h1>
        <p className="text-sm text-[#9FA99D]">
          Claim pickup jobs, log dry-waste weights, and receive verified payouts
        </p>
      </div>

      <div className="grid gap-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="fullName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs uppercase tracking-wider text-[#9FA99D]">
                    Full Name / Agency Name
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder="e.g. Ramesh Waste Logistics"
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
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs uppercase tracking-wider text-[#9FA99D]">
                    Email Address
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="collector@logistics.org"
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
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs uppercase tracking-wider text-[#9FA99D]">
                    Password
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      placeholder="••••••••"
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
              name="confirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-xs uppercase tracking-wider text-[#9FA99D]">
                    Confirm Password
                  </FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      placeholder="••••••••"
                      className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] placeholder-[#9FA99D]/50 h-11 focus-visible:border-[#EBE7DF] focus-visible:ring-0"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-xs text-red-400" />
                </FormItem>
              )}
            />
            <Button
              type="submit"
              className="w-full h-11 bg-[#EBE7DF] text-[#161D18] hover:bg-[#DCD7CD] font-medium text-sm transition-colors mt-2"
              disabled={isLoading}
            >
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#161D18]" />}
              Register Collector Fleet
            </Button>
          </form>
        </Form>
      </div>

      <div className="mt-8 pt-6 border-t border-[#333D35] flex flex-col gap-3 text-xs text-[#9FA99D]">
        <div className="flex items-center justify-between">
          <span>Already registered?</span>
          <Link
            href="/auth/login"
            className="text-[#EBE7DF] hover:underline underline-offset-4 font-medium"
          >
            Sign in
          </Link>
        </div>
        <div className="flex items-center justify-between pt-1">
          <span>Register as resident or recycler?</span>
          <Link
            href="/auth/signup"
            className="text-[#9FA99D] hover:text-[#EBE7DF] transition-colors"
          >
            Change role
          </Link>
        </div>
      </div>
    </div>
  );
}
