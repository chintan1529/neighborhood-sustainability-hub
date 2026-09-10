"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Lock, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { changePassword } from "@/app/actions/password";

const formSchema = z
  .object({
    currentPassword: z
      .string()
      .min(6, "Password must be at least 6 characters"),
    newPassword: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z
      .string()
      .min(6, "Password must be at least 6 characters"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from current password",
    path: ["newPassword"],
  });

type FormValues = z.infer<typeof formSchema>;

export function ChangePasswordForm() {
  const [isSaving, setIsSaving] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const { toast } = useToast();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const onSubmit = async (values: FormValues) => {
    setIsSaving(true);
    try {
      const result = await changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
        confirmPassword: values.confirmPassword,
      });

      if (result.error) {
        toast({
          variant: "destructive",
          title: "Password Change Failed",
          description: result.error,
        });
        return;
      }

      toast({
        title: "Password Updated",
        description: "Your password has been changed successfully.",
      });

      form.reset();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Something went wrong. Please try again.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Card className="bg-[#232B25] border-[#333D35] rounded-sm">
      <CardHeader className="border-b border-[#333D35]/50 pb-3">
        <CardTitle className="font-serif text-lg font-normal text-[#EBE7DF] flex items-center gap-2">
          <Lock className="h-4 w-4 text-[#9FA99D]" />
          Change Password
        </CardTitle>
        <CardDescription className="text-xs text-[#9FA99D]">
          Update your credentials to maintain account security
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-4">
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          {/* Current Password */}
          <div className="grid gap-2">
            <Label htmlFor="currentPassword" className="text-xs text-[#9FA99D]">Current Password</Label>
            <div className="relative">
              <Input
                id="currentPassword"
                type={showCurrentPassword ? "text" : "password"}
                placeholder="Enter current password"
                {...form.register("currentPassword")}
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm focus-visible:ring-1 focus-visible:ring-[#9FA99D]"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9FA99D] hover:text-[#EBE7DF] transition-colors"
                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                tabIndex={-1}
              >
                {showCurrentPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {form.formState.errors.currentPassword && (
              <p className="text-xs text-red-400">
                {form.formState.errors.currentPassword.message}
              </p>
            )}
          </div>

          {/* New Password */}
          <div className="grid gap-2">
            <Label htmlFor="newPassword" className="text-xs text-[#9FA99D]">New Password</Label>
            <div className="relative">
              <Input
                id="newPassword"
                type={showNewPassword ? "text" : "password"}
                placeholder="Enter new password"
                {...form.register("newPassword")}
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm focus-visible:ring-1 focus-visible:ring-[#9FA99D]"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9FA99D] hover:text-[#EBE7DF] transition-colors"
                onClick={() => setShowNewPassword(!showNewPassword)}
                tabIndex={-1}
              >
                {showNewPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {form.formState.errors.newPassword && (
              <p className="text-xs text-red-400">
                {form.formState.errors.newPassword.message}
              </p>
            )}
          </div>

          {/* Confirm Password */}
          <div className="grid gap-2">
            <Label htmlFor="confirmPassword" className="text-xs text-[#9FA99D]">Confirm New Password</Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Confirm new password"
                {...form.register("confirmPassword")}
                className="bg-[#161D18] border-[#333D35] text-[#EBE7DF] rounded-sm focus-visible:ring-1 focus-visible:ring-[#9FA99D]"
              />
              <button
                type="button"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9FA99D] hover:text-[#EBE7DF] transition-colors"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                tabIndex={-1}
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {form.formState.errors.confirmPassword && (
              <p className="text-xs text-red-400">
                {form.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>

          {/* Security Tip */}
          <div className="flex items-start gap-2.5 rounded-sm border border-[#333D35] bg-[#161D18] p-3">
            <ShieldCheck className="h-4 w-4 mt-0.5 text-[#4A7A8C] flex-shrink-0" />
            <p className="text-xs text-[#9FA99D]">
              Use a resilient passphrase of at least 6 characters, mixing distinct letter cases and numbers.
            </p>
          </div>

          <Button type="submit" className="w-full bg-[#EBE7DF] text-[#161D18] hover:bg-[#EBE7DF]/90 font-medium rounded-sm shadow-none" disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Update Password
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
