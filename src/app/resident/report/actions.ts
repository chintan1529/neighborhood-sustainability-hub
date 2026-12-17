"use server";

import { createAdminClient } from "@/lib/supabase/server";
import { requireAuth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { checkAndAwardBadges } from "@/lib/badges/badge-checker";
import { verifyPredictionForReport } from "@/lib/predictive-engine";
import { z } from "zod";

interface SubmitReportData {
  category: string;
  latitude: number;
  longitude: number;
  address?: string;
  notes?: string;
  photoBase64: string;
  photoName: string;
}

const MAX_PHOTO_BYTES = 6 * 1024 * 1024;

const submitReportSchema = z
  .object({
    category: z.enum([
      "cardboard",
      "metal",
      "paper",
      "plastic",
      "glass",
      "organic",
      "mixed",
    ]),
    latitude: z.number().finite().min(-90).max(90),
    longitude: z.number().finite().min(-180).max(180),
    address: z.string().trim().max(500).optional(),
    notes: z.string().trim().max(2_000).optional(),
    photoBase64: z.string().min(1),
    photoName: z.string().trim().min(1).max(200),
  })
  .strict();

export async function submitReport(data: SubmitReportData) {
  try {
    // Active-account enforcement before any service-role access.
    const auth = await requireAuth();
    if (!auth.success) {
      return { success: false, error: auth.error };
    }

    const parsed = submitReportSchema.safeParse(data);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.errors[0]?.message ?? "Invalid report",
      };
    }

    const input = parsed.data;
    const user = auth.data.user;

    const photoBase64 = input.photoBase64.includes(",")
      ? input.photoBase64.split(",").pop()!
      : input.photoBase64;
    const photoBuffer = Buffer.from(photoBase64, "base64");

    if (photoBuffer.length < 100 || photoBuffer.length > MAX_PHOTO_BYTES) {
      return { success: false, error: "Photo is missing or too large" };
    }

    const supabaseAdmin = createAdminClient();

    // 1. Get or create neighborhood assignment for user
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("neighborhood_id, total_points, reports_count")
      .eq("id", user.id)
      .single();

    let neighborhoodId = profile?.neighborhood_id;

    if (!neighborhoodId) {
      // Get first active neighborhood
      const { data: neighborhoods } = await supabaseAdmin
        .from("neighborhoods")
        .select("id")
        .eq("is_active", true)
        .limit(1)
        .single();

      if (neighborhoods) {
        neighborhoodId = neighborhoods.id;

        // Update user profile
        await supabaseAdmin
          .from("profiles")
          .update({ neighborhood_id: neighborhoodId })
          .eq("id", user.id);
      } else {
        return {
          success: false,
          error: "No neighborhoods available. Please contact admin.",
        };
      }
    }

    // 2. Upload photo (decode base64)
    const safeName = input.photoName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const filePath = `${user.id}/${input.category}-${Date.now()}-${safeName}`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from("report-photos")
      .upload(filePath, photoBuffer, {
        contentType: "image/jpeg",
        upsert: false,
      });

    if (uploadError) {
      console.error("Storage upload error:", uploadError);
      return { success: false, error: "Failed to upload photo" };
    }

    // 3. Insert report record. user_id is always the session user.
    const { data: insertedReport, error: dbError } = await supabaseAdmin
      .from("waste_reports")
      .insert({
        user_id: user.id,
        neighborhood_id: neighborhoodId,
        status: "pending",
        predicted_class: input.category,
        confirmed_class: input.category,
        prediction_confidence: 1.0,
        latitude: input.latitude,
        longitude: input.longitude,
        address_text: input.address || "Pinned Location",
        photo_url: filePath,
        notes: input.notes || null,
      })
      .select(
        "id, latitude, longitude, created_at, confirmed_class, predicted_class",
      )
      .single();

    if (dbError) {
      console.error("Database insert error:", dbError);
      return { success: false, error: "Failed to save report" };
    }

    // 4. Award points to user
    await supabaseAdmin
      .from("profiles")
      .update({
        total_points: (profile?.total_points || 0) + 10,
        reports_count: (profile?.reports_count || 0) + 1,
      })
      .eq("id", user.id);

    // 5. Closed-loop AI feedback: verify any matching predicted hotspot
    try {
      if (insertedReport) {
        await verifyPredictionForReport(insertedReport);
      }
    } catch (loopErr) {
      console.error("Feedback loop failed:", loopErr);
    }

    // 6. Evaluate and award badges
    const unlockedBadges = await checkAndAwardBadges(user.id);

    revalidatePath("/resident");
    return { success: true, unlockedBadges };
  } catch (error) {
    console.error("Submit report error:", error);
    return { success: false, error: "Failed to submit report." };
  }
}
