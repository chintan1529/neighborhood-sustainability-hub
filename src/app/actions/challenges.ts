"use server";

import { createClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

export async function joinChallenge(formData: FormData) {
  const challengeId = formData.get("challengeId");

  if (typeof challengeId !== "string" || !z.string().uuid().safeParse(challengeId).success) {
    return { error: "A valid challenge ID is required" };
  }

  const auth = await requireAuth();
  if (!auth.success) {
    return { error: auth.error };
  }

  const user = auth.data.user;
  const supabase = await createClient();

  // Check if already enrolled
  const { data: existing } = await supabase
    .from("challenge_participants")
    .select("id")
    .eq("challenge_id", challengeId)
    .eq("user_id", user.id)
    .single();

  if (existing) {
    // Already enrolled - just refresh and show enrolled status
    revalidatePath("/resident/challenges");
    redirect("/resident/challenges");
  }

  const { error } = await supabase.from("challenge_participants").insert({
    challenge_id: challengeId,
    user_id: user.id,
    current_count: 0,
    is_completed: false,
    points_awarded: 0,
    badge_awarded: false,
  });

  if (error) {
    console.error("Join challenge error:", error);
    // Still redirect on duplicate key error (race condition)
    if (error.code === "23505") {
      revalidatePath("/resident/challenges");
      redirect("/resident/challenges");
    }
    return { error: "Failed to join challenge" };
  }

  revalidatePath("/resident/challenges");
  revalidatePath("/resident");
  redirect("/resident/challenges");
}
