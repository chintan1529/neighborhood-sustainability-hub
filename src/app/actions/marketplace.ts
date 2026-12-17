"use server";

import { createClient, createAdminClient } from "@/lib/supabase/server";
import { requireAnyRole, requireAdmin, requireRole } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { WasteCategory } from "@/types/database";
import { z } from "zod";

export interface CreateListingInput {
  category: WasteCategory;
  weight_kg: number;
  title: string;
  description?: string;
  latitude: number;
  longitude: number;
  address_text: string;
  expected_price?: number;
  photos?: string[];
}

export interface VerificationFormData {
  business_name: string;
  tax_id?: string;
  service_radius_km: number;
  accepted_categories: WasteCategory[];
  latitude: number;
  longitude: number;
}

/** Domain-level failure that is safe to show to the caller. */
class MarketplaceError extends Error {}

const wasteCategorySchema = z.enum([
  "cardboard",
  "metal",
  "paper",
  "plastic",
  "glass",
  "organic",
  "mixed",
]);

const latitudeSchema = z.number().finite().min(-90).max(90);
const longitudeSchema = z.number().finite().min(-180).max(180);
const uuidSchema = z.string().uuid();
const paymentModeSchema = z.enum(["cash", "upi", "bank_transfer"]);
const verificationStatusSchema = z.enum(["approved", "rejected", "suspended"]);

const createListingSchema = z
  .object({
    category: wasteCategorySchema,
    weight_kg: z.number().finite().positive().max(1_000_000),
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(2_000).optional(),
    latitude: latitudeSchema,
    longitude: longitudeSchema,
    address_text: z.string().trim().min(1).max(500),
    expected_price: z.number().finite().nonnegative().max(1_000_000).optional(),
    photos: z.array(z.string().max(2_048)).max(10).optional(),
  })
  .strict();

const feedOptionsSchema = z
  .object({
    radius_km: z.number().finite().positive().max(500).optional(),
    category: wasteCategorySchema.optional(),
  })
  .strict();

const makeOfferSchema = z
  .object({
    listingId: uuidSchema,
    priceOffered: z.number().finite().positive().max(1_000_000),
    proposedPickupTime: z
      .string()
      .refine(
        (value) => !Number.isNaN(Date.parse(value)),
        "Invalid pickup time",
      ),
  })
  .strict();

const requestVerificationSchema = z
  .object({
    business_name: z.string().trim().min(1).max(200),
    tax_id: z.string().trim().max(100).optional(),
    service_radius_km: z.number().finite().positive().max(500),
    accepted_categories: z.array(wasteCategorySchema).min(1).max(7),
    latitude: latitudeSchema,
    longitude: longitudeSchema,
  })
  .strict();

function validationMessage(parsed: { error: z.ZodError }): string {
  return parsed.error.errors[0]?.message ?? "Invalid request";
}

export async function createListing(input: CreateListingInput) {
  const auth = await requireAnyRole(["resident", "admin"]);
  if (!auth.success) {
    return { success: false, error: auth.error };
  }

  const parsed = createListingSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: validationMessage(parsed) };
  }

  const supabase = await createClient();
  const listing = parsed.data;

  try {
    // Fetch AI Suggestion to attach to the listing
    const { data: suggestedPrice, error: rpcError } = await (
      supabase as any
    ).rpc("get_suggested_price", {
      p_category: listing.category,
      p_location: `POINT(${listing.longitude} ${listing.latitude})`,
      p_radius_km: 20,
    });

    // Insert listing with PostGIS location. Ownership always comes from the
    // server session, never from the request payload.
    const { data, error } = await (supabase as any)
      .from("marketplace_listings")
      .insert({
        resident_id: auth.data.user.id,
        category: listing.category,
        weight_kg: listing.weight_kg,
        title: listing.title,
        description: listing.description || null,
        address_text: listing.address_text,
        expected_price: listing.expected_price ?? null,
        ai_suggested_price: rpcError ? null : suggestedPrice || null,
        photos: listing.photos || [],
        location: `SRID=4326;POINT(${listing.longitude} ${listing.latitude})`,
        status: "active",
        fraud_flag: false,
        selected_offer_id: null,
      })
      .select()
      .single();

    if (error) throw error;

    revalidatePath("/resident/marketplace");
    return { success: true, listing: data };
  } catch (error) {
    console.error("Failed to create listing:", error);
    return {
      success: false,
      error: "Failed to create listing. Please try again.",
    };
  }
}

export async function getMarketplaceFeed(options: {
  radius_km?: number;
  category?: WasteCategory;
}) {
  const auth = await requireRole("recycler");
  if (!auth.success) {
    return { success: false, error: auth.error };
  }

  const parsed = feedOptionsSchema.safeParse(options ?? {});
  if (!parsed.success) {
    return { success: false, error: validationMessage(parsed) };
  }

  const supabase = await createClient();

  try {
    // Find recycler's base location
    const { data: profile } = await (supabase as any)
      .from("recycler_profiles")
      .select("base_location, verification_status")
      .eq("id", auth.data.user.id)
      .single();

    if (!profile || (profile as any).verification_status !== "approved") {
      return {
        success: false,
        error: "Only verified recyclers can access the feed",
      };
    }

    let query = (supabase as any)
      .from("marketplace_listings")
      .select("*, profiles(full_name, avatar_url)")
      .eq("status", "active");

    if (parsed.data.category) {
      query = query.eq("category", parsed.data.category);
    }

    const { data, error } = await query;
    if (error) throw error;

    return { success: true, listings: data };
  } catch (error) {
    console.error("Failed to load marketplace feed:", error);
    return { success: false, error: "Failed to load marketplace feed" };
  }
}

export async function makeOffer(
  listingId: string,
  priceOffered: number,
  proposedPickupTime: string,
) {
  const auth = await requireRole("recycler");
  if (!auth.success) return { success: false, error: auth.error };

  const parsed = makeOfferSchema.safeParse({
    listingId,
    priceOffered,
    proposedPickupTime,
  });
  if (!parsed.success) {
    return { success: false, error: validationMessage(parsed) };
  }

  const supabase = await createClient();

  try {
    const { data: profile } = await (supabase as any)
      .from("recycler_profiles")
      .select("verification_status")
      .eq("id", auth.data.user.id)
      .single();

    if (!profile || (profile as any).verification_status !== "approved") {
      throw new MarketplaceError(
        "You must be a verified recycler to make an offer.",
      );
    }

    // Object-level check: only listings the recycler is allowed to bid on.
    const { data: listing } = await (supabase as any)
      .from("marketplace_listings")
      .select("id, status")
      .eq("id", parsed.data.listingId)
      .single();

    if (!listing || (listing as any).status !== "active") {
      throw new MarketplaceError("This listing is no longer available.");
    }

    const adminSupabase = createAdminClient() as any;

    const { error } = await adminSupabase.from("marketplace_offers").insert({
      listing_id: parsed.data.listingId,
      recycler_id: auth.data.user.id,
      price_offered: parsed.data.priceOffered,
      proposed_pickup_time: parsed.data.proposedPickupTime,
      status: "pending",
      message: null,
    });

    if (error) throw error;

    revalidatePath("/recycler/marketplace");
    revalidatePath("/recycler/offers");
    return { success: true };
  } catch (error) {
    if (error instanceof MarketplaceError) {
      return { success: false, error: error.message };
    }
    console.error("Failed to make offer:", error);
    return { success: false, error: "Failed to submit offer. Please try again." };
  }
}

export async function acceptOffer(offerId: string) {
  const auth = await requireRole("resident");
  if (!auth.success) return { success: false, error: auth.error };

  const parsed = uuidSchema.safeParse(offerId);
  if (!parsed.success) {
    return { success: false, error: "Invalid offer id" };
  }

  const supabase = await createClient();

  try {
    // The RPC is concurrency-safe and re-checks that the offer's listing
    // belongs to the resident id derived from the server session.
    const { data: transactionId, error } = await (supabase as any).rpc(
      "accept_marketplace_offer",
      {
        p_offer_id: parsed.data,
        p_resident_id: auth.data.user.id,
      },
    );

    if (error) throw error;

    revalidatePath("/resident/marketplace");
    return { success: true, transactionId };
  } catch (error) {
    console.error("Failed to accept offer:", error);
    return { success: false, error: "Failed to accept offer" };
  }
}

export async function completeTransaction(
  transactionId: string,
  paymentMode: "cash" | "upi" | "bank_transfer",
) {
  const auth = await requireAnyRole(["resident", "recycler"]);
  if (!auth.success) return { success: false, error: auth.error };

  const parsed = z
    .object({
      transactionId: uuidSchema,
      paymentMode: paymentModeSchema,
    })
    .safeParse({ transactionId, paymentMode });
  if (!parsed.success) {
    return { success: false, error: validationMessage(parsed) };
  }

  const supabase = await createClient();

  try {
    // RLS restricts SELECT to transaction participants; re-check explicitly.
    const { data: tx } = await (supabase as any)
      .from("marketplace_transactions")
      .select("id, listing_id, resident_id, recycler_id")
      .eq("id", parsed.data.transactionId)
      .single();

    const transaction = tx as {
      id: string;
      listing_id: string | null;
      resident_id: string;
      recycler_id: string;
    } | null;

    if (
      !transaction ||
      (transaction.resident_id !== auth.data.user.id &&
        transaction.recycler_id !== auth.data.user.id)
    ) {
      throw new MarketplaceError("Transaction not found or unauthorized");
    }

    const adminSupabase = createAdminClient() as any;
    const { error } = await adminSupabase
      .from("marketplace_transactions")
      .update({
        status: "completed",
        payment_status: "completed",
        payment_mode: parsed.data.paymentMode,
        completed_at: new Date().toISOString(),
      })
      .eq("id", transaction.id);

    if (error) throw error;

    revalidatePath("/recycler/transactions");
    revalidatePath("/recycler/pickups");
    revalidatePath("/resident/marketplace");
    return { success: true };
  } catch (error) {
    if (error instanceof MarketplaceError) {
      return { success: false, error: error.message };
    }
    console.error("Failed to complete transaction:", error);
    return { success: false, error: "Failed to complete transaction" };
  }
}

export async function startPickup(transactionId: string) {
  const auth = await requireRole("recycler");
  if (!auth.success) return { success: false, error: auth.error };

  const parsed = uuidSchema.safeParse(transactionId);
  if (!parsed.success) {
    return { success: false, error: "Invalid transaction id" };
  }

  const supabase = await createClient();

  try {
    const { data: tx } = await (supabase as any)
      .from("marketplace_transactions")
      .select("id, listing_id")
      .eq("id", parsed.data)
      .eq("recycler_id", auth.data.user.id)
      .eq("status", "confirmed")
      .single();

    if (!tx) {
      throw new MarketplaceError(
        "Transaction not found or not in confirmed status",
      );
    }

    const adminSupabase = createAdminClient() as any;
    const { error } = await adminSupabase
      .from("marketplace_transactions")
      .update({
        status: "picked_up",
        pickup_started_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data)
      .eq("recycler_id", auth.data.user.id);

    if (error) throw error;

    // Also update listing status
    if ((tx as any).listing_id) {
      await adminSupabase
        .from("marketplace_listings")
        .update({ status: "picked_up", updated_at: new Date().toISOString() })
        .eq("id", (tx as any).listing_id);
    }

    revalidatePath("/recycler/pickups");
    return { success: true };
  } catch (error) {
    if (error instanceof MarketplaceError) {
      return { success: false, error: error.message };
    }
    console.error("Failed to start pickup:", error);
    return { success: false, error: "Failed to start pickup" };
  }
}

export async function completePickup(
  transactionId: string,
  paymentMode: "cash" | "upi" | "bank_transfer",
) {
  const auth = await requireRole("recycler");
  if (!auth.success) return { success: false, error: auth.error };

  const parsed = z
    .object({
      transactionId: uuidSchema,
      paymentMode: paymentModeSchema,
    })
    .safeParse({ transactionId, paymentMode });
  if (!parsed.success) {
    return { success: false, error: validationMessage(parsed) };
  }

  const supabase = await createClient();

  try {
    const { data: tx } = await (supabase as any)
      .from("marketplace_transactions")
      .select("id, listing_id")
      .eq("id", parsed.data.transactionId)
      .eq("recycler_id", auth.data.user.id)
      .eq("status", "picked_up")
      .single();

    if (!tx) {
      throw new MarketplaceError(
        "Transaction not found or not in picked_up status",
      );
    }

    const adminSupabase = createAdminClient() as any;
    const { error } = await adminSupabase
      .from("marketplace_transactions")
      .update({
        status: "completed",
        payment_mode: parsed.data.paymentMode,
        payment_status: "completed",
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.transactionId)
      .eq("recycler_id", auth.data.user.id);

    if (error) throw error;

    // Update listing status
    if ((tx as any).listing_id) {
      await adminSupabase
        .from("marketplace_listings")
        .update({ status: "completed", updated_at: new Date().toISOString() })
        .eq("id", (tx as any).listing_id);
    }

    revalidatePath("/recycler/pickups");
    revalidatePath("/recycler/transactions");
    revalidatePath("/recycler");
    return { success: true };
  } catch (error) {
    if (error instanceof MarketplaceError) {
      return { success: false, error: error.message };
    }
    console.error("Failed to complete pickup:", error);
    return { success: false, error: "Failed to complete pickup" };
  }
}

export async function verifyRecycler(
  recyclerId: string,
  status: "approved" | "rejected" | "suspended",
) {
  const auth = await requireAdmin();
  if (!auth.success) return { success: false, error: auth.error };

  const parsed = z
    .object({
      recyclerId: uuidSchema,
      status: verificationStatusSchema,
    })
    .safeParse({ recyclerId, status });
  if (!parsed.success) {
    return { success: false, error: validationMessage(parsed) };
  }

  try {
    const { error } = await auth.data.adminClient
      .from("recycler_profiles")
      .update({
        verification_status: parsed.data.status,
        verified_at:
          parsed.data.status === "approved" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", parsed.data.recyclerId);

    if (error) throw error;

    revalidatePath("/admin/recyclers");
    return { success: true };
  } catch (error) {
    console.error("Failed to verify recycler:", error);
    return { success: false, error: "Failed to update recycler status" };
  }
}

export async function requestRecyclerVerification(data: VerificationFormData) {
  const auth = await requireRole("recycler");
  if (!auth.success) return { success: false, error: auth.error };

  const parsed = requestVerificationSchema.safeParse(data);
  if (!parsed.success) {
    return { success: false, error: validationMessage(parsed) };
  }

  const input = parsed.data;

  // Instantiate an admin client bypassing RLS for the upsert since the initial
  // schema missed an INSERT policy. The row id is always the session user.
  const adminSupabase = createAdminClient() as any;

  try {
    const { error } = await adminSupabase.from("recycler_profiles").upsert({
      id: auth.data.user.id, // Primary key — never client-supplied
      business_name: input.business_name,
      tax_id: input.tax_id || null,
      service_radius_km: input.service_radius_km,
      accepted_categories: input.accepted_categories,
      base_location: `SRID=4326;POINT(${input.longitude} ${input.latitude})`,
      verification_status: "pending", // Overwrite back to pending for review
      updated_at: new Date().toISOString(),
    });

    if (error) throw error;

    revalidatePath("/recycler/marketplace");
    revalidatePath("/recycler/verification");
    revalidatePath("/admin/recyclers");
    return { success: true };
  } catch (error) {
    console.error("Failed to request verification:", error);
    return { success: false, error: "Failed to submit verification request" };
  }
}
