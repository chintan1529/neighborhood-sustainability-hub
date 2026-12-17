import { describe, it, expect, beforeEach, vi } from "vitest";

// ── Shared, hoisted mock state ────────────────────────────────────────────────
const state = vi.hoisted(() => ({
  user: null as { id: string; email: string } | null,
  authError: null as { message: string } | null,
  profile: null as Record<string, unknown> | null,
  profileError: null as { message: string } | null,
  recyclerProfile: null as Record<string, unknown> | null,
  rows: {} as Record<string, Array<Record<string, unknown>>>,
  writeError: null as { message: string } | null,
  rpcCalls: [] as Array<{ fn: string; args: Record<string, unknown> }>,
  rpcError: null as { message: string } | null,
  calls: [] as Array<{
    client: "user" | "admin";
    table: string;
    op: string;
    payload?: Record<string, unknown>;
    filters: Array<[string, unknown]>;
  }>,
}));

function makeChain(client: "user" | "admin", table: string) {
  const q = {
    op: "select",
    filters: [] as Array<[string, unknown]>,
    payload: undefined as Record<string, unknown> | undefined,
    one: false,
  };

  const resolve = () => {
    state.calls.push({
      client,
      table,
      op: q.op,
      payload: q.payload,
      filters: q.filters,
    });

    if (q.op !== "select" && state.writeError) {
      return { data: null, error: state.writeError };
    }

    if (q.op === "insert") {
      return {
        data: { id: "generated-id", ...(q.payload ?? {}) },
        error: null,
      };
    }

    if (q.op === "upsert" || q.op === "update" || q.op === "delete") {
      return { data: q.payload ?? null, error: null };
    }

    if (table === "profiles") {
      return { data: state.profile, error: state.profileError };
    }

    if (table === "recycler_profiles") {
      return { data: state.recyclerProfile, error: null };
    }

    let rows = [...(state.rows[table] ?? [])];

    // Simulate the participant-only SELECT policy on transactions.
    if (
      table === "marketplace_transactions" &&
      client === "user" &&
      state.user
    ) {
      rows = rows.filter(
        (row) =>
          row.resident_id === state.user!.id ||
          row.recycler_id === state.user!.id,
      );
    }

    for (const [column, value] of q.filters) {
      rows = rows.filter((row) => row[column] === value);
    }

    return { data: q.one ? (rows[0] ?? null) : rows, error: null };
  };

  const chain: any = {
    select: (columns?: string) => {
      if (q.op === "select") {
        // columns are not needed by these assertions
        void columns;
      }
      return chain;
    },
    insert: (payload: Record<string, unknown>) => {
      q.op = "insert";
      q.payload = payload;
      return chain;
    },
    update: (payload: Record<string, unknown>) => {
      q.op = "update";
      q.payload = payload;
      return chain;
    },
    upsert: (payload: Record<string, unknown>) => {
      q.op = "upsert";
      q.payload = payload;
      return chain;
    },
    delete: () => {
      q.op = "delete";
      return chain;
    },
    eq: (column: string, value: unknown) => {
      q.filters.push([column, value]);
      return chain;
    },
    in: () => chain,
    or: () => chain,
    order: () => chain,
    limit: () => chain,
    single: () => {
      q.one = true;
      return Promise.resolve(resolve());
    },
    maybeSingle: () => {
      q.one = true;
      return Promise.resolve(resolve());
    },
    then: (onFulfilled: any, onRejected: any) =>
      Promise.resolve(resolve()).then(onFulfilled, onRejected),
  };

  return chain;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({ data: { user: state.user }, error: state.authError }),
    },
    from: (table: string) => makeChain("user", table),
    rpc: async (fn: string, args: Record<string, unknown>) => {
      state.rpcCalls.push({ fn, args });
      return { data: "transaction-1", error: state.rpcError };
    },
  }),
  createAdminClient: () => ({
    from: (table: string) => makeChain("admin", table),
    storage: {
      from: () => ({
        upload: async () => ({ error: null }),
      }),
    },
  }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/badges/badge-checker", () => ({
  checkAndAwardBadges: async () => [],
}));

vi.mock("@/lib/predictive-engine", () => ({
  verifyPredictionForReport: async () => undefined,
}));

import {
  acceptOffer,
  completePickup,
  completeTransaction,
  createListing,
  getMarketplaceFeed,
  makeOffer,
  requestRecyclerVerification,
  startPickup,
  verifyRecycler,
} from "@/app/actions/marketplace";
import { submitCollectorReview } from "@/app/resident/actions";
import { submitReport } from "@/app/resident/report/actions";

// Valid RFC-4122 UUIDs (version 4, variant 8)
const LISTING_ID = "11111111-1111-4111-8111-111111111111";
const OFFER_ID = "22222222-2222-4222-8222-222222222222";
const TX_ID = "33333333-3333-4333-8333-333333333333";
const REPORT_ID = "44444444-4444-4444-8444-444444444444";
const RECYCLER_ID = "55555555-5555-4555-8555-555555555555";
const CHALLENGE_ID = "66666666-6666-4666-8666-666666666666";

const validListing = {
  category: "plastic" as const,
  weight_kg: 5,
  title: "Clean PET bales",
  description: "Baled and dry",
  latitude: 12.9716,
  longitude: 77.5946,
  address_text: "12 Test Road",
  expected_price: 18,
};

const validVerification = {
  business_name: "Green Loop Recycling",
  tax_id: "GST-123",
  service_radius_km: 25,
  accepted_categories: ["plastic", "paper"] as const,
  latitude: 12.9716,
  longitude: 77.5946,
};

function writes(table: string, op: string) {
  return state.calls.filter(
    (call) => call.table === table && call.op === op,
  );
}

function reset() {
  state.user = { id: "user-1", email: "user1@example.com" };
  state.authError = null;
  state.profile = {
    role: "resident",
    is_active: true,
    neighborhood_id: "nh-1",
    full_name: "User One",
    total_points: 10,
    reports_count: 1,
  };
  state.profileError = null;
  state.recyclerProfile = { verification_status: "approved" };
  state.rows = {};
  state.writeError = null;
  state.rpcCalls = [];
  state.rpcError = null;
  state.calls = [];
  void CHALLENGE_ID;
}

beforeEach(reset);

describe("inactive accounts are denied every marketplace mutation", () => {
  beforeEach(() => {
    state.profile = {
      role: "resident",
      is_active: false,
      neighborhood_id: "nh-1",
      full_name: "Inactive User",
    };
  });

  it("denies createListing", async () => {
    const result = await createListing(validListing);

    expect(result.success).toBe(false);
    expect(result.error).toContain("inactive");
    expect(writes("marketplace_listings", "insert")).toHaveLength(0);
  });

  it("denies makeOffer", async () => {
    const result = await makeOffer(
      LISTING_ID,
      20,
      "2026-12-20T10:00:00.000Z",
    );

    expect(result.success).toBe(false);
    expect(writes("marketplace_offers", "insert")).toHaveLength(0);
  });

  it("denies acceptOffer", async () => {
    const result = await acceptOffer(OFFER_ID);

    expect(result.success).toBe(false);
    expect(state.rpcCalls).toHaveLength(0);
  });

  it("denies transaction and pickup mutations", async () => {
    expect((await completeTransaction(TX_ID, "cash")).success).toBe(false);
    expect((await startPickup(TX_ID)).success).toBe(false);
    expect((await completePickup(TX_ID, "upi")).success).toBe(false);
    expect(writes("marketplace_transactions", "update")).toHaveLength(0);
  });

  it("denies recycler verification requests", async () => {
    const result = await requestRecyclerVerification({
      ...validVerification,
      accepted_categories: [...validVerification.accepted_categories],
    });

    expect(result.success).toBe(false);
    expect(writes("recycler_profiles", "upsert")).toHaveLength(0);
  });

  it("denies an inactive administrator from verifying recyclers", async () => {
    state.profile = {
      role: "admin",
      is_active: false,
      neighborhood_id: null,
      full_name: "Inactive Admin",
    };

    const result = await verifyRecycler(RECYCLER_ID, "approved");

    expect(result.success).toBe(false);
    expect(writes("recycler_profiles", "update")).toHaveLength(0);
  });

  it("denies inactive service-role report actions", async () => {
    const report = await submitReport({
      category: "plastic",
      latitude: 12.9,
      longitude: 77.6,
      address: "Test",
      notes: "",
      photoBase64: Buffer.alloc(200, 1).toString("base64"),
      photoName: "photo.jpg",
    });
    expect(report.success).toBe(false);

    const review = await submitCollectorReview(REPORT_ID, 5, "Great work");
    expect(review.success).toBe(false);
  });
});

describe("wrong-role users are denied", () => {
  it("denies a resident making a recycler offer", async () => {
    state.profile = {
      role: "resident",
      is_active: true,
      neighborhood_id: "nh-1",
      full_name: "Resident",
    };

    const result = await makeOffer(
      LISTING_ID,
      20,
      "2026-12-20T10:00:00.000Z",
    );

    expect(result.success).toBe(false);
    expect(result.error).toContain("Recycler");
    expect(writes("marketplace_offers", "insert")).toHaveLength(0);
  });

  it("denies a collector verifying recyclers", async () => {
    state.profile = {
      role: "collector",
      is_active: true,
      neighborhood_id: "nh-1",
      full_name: "Collector",
    };

    const result = await verifyRecycler(RECYCLER_ID, "approved");

    expect(result.success).toBe(false);
    expect(result.error).toContain("Admin");
    expect(writes("recycler_profiles", "update")).toHaveLength(0);
  });

  it("denies a resident requesting recycler verification", async () => {
    state.profile = {
      role: "resident",
      is_active: true,
      neighborhood_id: "nh-1",
      full_name: "Resident",
    };

    const result = await requestRecyclerVerification({
      ...validVerification,
      accepted_categories: [...validVerification.accepted_categories],
    });

    expect(result.success).toBe(false);
    expect(writes("recycler_profiles", "upsert")).toHaveLength(0);
  });
});

describe("authorized actions still work and use session identity", () => {
  it("creates a listing owned by the session user", async () => {
    const result = await createListing(validListing);

    expect(result.success).toBe(true);
    const inserts = writes("marketplace_listings", "insert");
    expect(inserts).toHaveLength(1);
    expect(inserts[0].payload?.resident_id).toBe("user-1");
  });

  it("lets an approved recycler make an offer on an active listing", async () => {
    state.profile = {
      role: "recycler",
      is_active: true,
      neighborhood_id: "nh-1",
      full_name: "Recycler",
    };
    state.recyclerProfile = { verification_status: "approved" };
    state.rows.marketplace_listings = [{ id: LISTING_ID, status: "active" }];

    const result = await makeOffer(
      LISTING_ID,
      20,
      "2026-12-20T10:00:00.000Z",
    );

    expect(result.success).toBe(true);
    const inserts = writes("marketplace_offers", "insert");
    expect(inserts).toHaveLength(1);
    expect(inserts[0].payload?.recycler_id).toBe("user-1");
  });

  it("accepts an offer with the session resident id", async () => {
    const result = await acceptOffer(OFFER_ID);

    expect(result.success).toBe(true);
    expect(state.rpcCalls).toHaveLength(1);
    expect(state.rpcCalls[0].fn).toBe("accept_marketplace_offer");
    expect(state.rpcCalls[0].args.p_resident_id).toBe("user-1");
    expect(state.rpcCalls[0].args.p_offer_id).toBe(OFFER_ID);
  });

  it("lets an active administrator verify a recycler", async () => {
    state.profile = {
      role: "admin",
      is_active: true,
      neighborhood_id: null,
      full_name: "Admin",
    };

    const result = await verifyRecycler(RECYCLER_ID, "approved");

    expect(result.success).toBe(true);
    const updates = writes("recycler_profiles", "update");
    expect(updates).toHaveLength(1);
    expect(updates[0].payload?.verification_status).toBe("approved");
  });

  it("upserts recycler verification for the session user only", async () => {
    state.profile = {
      role: "recycler",
      is_active: true,
      neighborhood_id: "nh-1",
      full_name: "Recycler",
    };

    const result = await requestRecyclerVerification({
      ...validVerification,
      accepted_categories: [...validVerification.accepted_categories],
    });

    expect(result.success).toBe(true);
    const upserts = writes("recycler_profiles", "upsert");
    expect(upserts).toHaveLength(1);
    expect(upserts[0].payload?.id).toBe("user-1");
  });

  it("rejects a forged id on the verification payload", async () => {
    state.profile = {
      role: "recycler",
      is_active: true,
      neighborhood_id: "nh-1",
      full_name: "Recycler",
    };

    const result = await requestRecyclerVerification({
      ...validVerification,
      accepted_categories: [...validVerification.accepted_categories],
      id: RECYCLER_ID,
    } as any);

    expect(result.success).toBe(false);
    expect(writes("recycler_profiles", "upsert")).toHaveLength(0);
  });

  it("submits a report owned by the session user", async () => {
    const result = await submitReport({
      category: "plastic",
      latitude: 12.9716,
      longitude: 77.5946,
      address: "12 Test Road",
      notes: "At the gate",
      photoBase64: Buffer.alloc(200, 1).toString("base64"),
      photoName: "photo.jpg",
    });

    expect(result.success).toBe(true);
    const inserts = writes("waste_reports", "insert");
    expect(inserts).toHaveLength(1);
    expect(inserts[0].payload?.user_id).toBe("user-1");
  });

  it("submits a review only for a completed report owned by the user", async () => {
    state.rows.waste_reports = [
      {
        id: REPORT_ID,
        user_id: "user-1",
        status: "completed",
        collector_rating: null,
      },
    ];

    const result = await submitCollectorReview(REPORT_ID, 5, "Great work");

    expect(result.success).toBe(true);
    const updates = writes("waste_reports", "update");
    expect(updates).toHaveLength(1);
    expect(updates[0].payload?.collector_rating).toBe(5);
  });
});

describe("cross-user resource modification is denied", () => {
  it("denies completing another user's transaction", async () => {
    state.rows.marketplace_transactions = [
      {
        id: TX_ID,
        listing_id: LISTING_ID,
        resident_id: "other-resident",
        recycler_id: "other-recycler",
      },
    ];

    const result = await completeTransaction(TX_ID, "cash");

    expect(result.success).toBe(false);
    expect(writes("marketplace_transactions", "update")).toHaveLength(0);
  });

  it("denies starting a pickup assigned to another recycler", async () => {
    state.profile = {
      role: "recycler",
      is_active: true,
      neighborhood_id: "nh-1",
      full_name: "Recycler",
    };
    state.rows.marketplace_transactions = [
      {
        id: TX_ID,
        listing_id: LISTING_ID,
        resident_id: "other-resident",
        recycler_id: "other-recycler",
        status: "confirmed",
      },
    ];

    const result = await startPickup(TX_ID);

    expect(result.success).toBe(false);
    expect(writes("marketplace_transactions", "update")).toHaveLength(0);
  });

  it("denies completing a pickup assigned to another recycler", async () => {
    state.profile = {
      role: "recycler",
      is_active: true,
      neighborhood_id: "nh-1",
      full_name: "Recycler",
    };
    state.rows.marketplace_transactions = [
      {
        id: TX_ID,
        listing_id: LISTING_ID,
        resident_id: "other-resident",
        recycler_id: "other-recycler",
        status: "picked_up",
      },
    ];

    const result = await completePickup(TX_ID, "upi");

    expect(result.success).toBe(false);
    expect(writes("marketplace_transactions", "update")).toHaveLength(0);
  });

  it("denies reviewing a report owned by another user", async () => {
    state.rows.waste_reports = [
      {
        id: REPORT_ID,
        user_id: "other-resident",
        status: "completed",
        collector_rating: null,
      },
    ];

    const result = await submitCollectorReview(REPORT_ID, 5, "Nice");

    expect(result.success).toBe(false);
    expect(writes("waste_reports", "update")).toHaveLength(0);
  });

  it("denies the marketplace feed to unapproved recyclers", async () => {
    state.profile = {
      role: "recycler",
      is_active: true,
      neighborhood_id: "nh-1",
      full_name: "Recycler",
    };
    state.recyclerProfile = { verification_status: "pending" };

    const result = await getMarketplaceFeed({});

    expect(result.success).toBe(false);
  });
});
