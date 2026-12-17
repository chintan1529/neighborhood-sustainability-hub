"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const reviewSchema = z.object({
  reportId: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  review: z.string().max(2_000).optional().default(""),
});

export async function submitCollectorReview(
  reportId: string,
  rating: number,
  review: string,
) {
  // Active-account enforcement for a service-role mutation.
  const auth = await requireAuth();
  if (!auth.success) {
    return { success: false, error: auth.error };
  }

  const parsed = reviewSchema.safeParse({ reportId, rating, review });
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.errors[0]?.message ?? "Invalid review",
    };
  }

  const user = auth.data.user;

  try {
    const supabase = await createClient();

    // Verify the user owns this report and it is completed
    const { data: reportData, error: verifyError } = await supabase
      .from("waste_reports")
      .select("id, status, collector_rating")
      .eq("id", parsed.data.reportId)
      .eq("user_id", user.id)
      .single();

    const report = reportData as {
      id: string;
      status: string;
      collector_rating: number | null;
    } | null;

    if (verifyError || !report) {
      return { success: false, error: "Report not found or not owned by you." };
    }

    if (report.status !== "completed") {
      return {
        success: false,
        error: "You can only review completed reports.",
      };
    }

    if (report.collector_rating) {
      return {
        success: false,
        error: "You have already rated this collector.",
      };
    }

    // Update the report with the rating and review. The ownership filter is
    // repeated on the service-role write as defense in depth.
    const supabaseAdmin = createAdminClient();
    const { error: updateError } = await supabaseAdmin
      .from("waste_reports")
      .update({
        collector_rating: parsed.data.rating,
        collector_review: parsed.data.review || null,
      })
      .eq("id", parsed.data.reportId)
      .eq("user_id", user.id);

    if (updateError) {
      console.error("Update review error:", updateError);
      return {
        success: false,
        error: "Failed to submit review. Please try again.",
      };
    }

    revalidatePath("/resident");
    revalidatePath("/resident/reports");

    return { success: true };
  } catch (error) {
    console.error("Submit review error:", error);
    return { success: false, error: "Failed to submit review." };
  }
}
