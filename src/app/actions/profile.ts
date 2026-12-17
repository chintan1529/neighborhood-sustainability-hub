"use server";

import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(1).max(120),
    phone: z.string().trim().max(30).optional(),
  })
  .strict();

export async function updateProfile(data: {
  fullName: string;
  phone?: string;
}) {
  // This user-client write still needs an active-account check: RLS pins
  // privileged columns but does not deactivate an inactive session.
  const auth = await requireAuth();
  if (!auth.success) {
    return { error: auth.error };
  }

  const parsed = updateProfileSchema.safeParse(data);
  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Invalid profile" };
  }

  const supabase = await createClient();

  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.fullName,
      phone: parsed.data.phone || null,
    })
    .eq("id", auth.data.user.id);

  if (error) {
    console.error("Update profile error:", error);
    return { error: "Failed to update profile" };
  }

  revalidatePath("/resident/profile");
  revalidatePath("/collector/profile");

  return { success: true };
}
