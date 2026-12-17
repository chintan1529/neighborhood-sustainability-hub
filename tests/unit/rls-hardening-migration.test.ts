import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const MIGRATIONS = resolve(process.cwd(), "supabase/migrations");
const HARDENING = resolve(MIGRATIONS, "00024_harden_prediction_rls.sql");

function migrationSource(): string {
  return readFileSync(HARDENING, "utf8");
}

describe("00024 prediction RLS hardening migration contract", () => {
  it("is a new migration after 00023 and leaves the old migrations in place", () => {
    expect(
      existsSync(resolve(MIGRATIONS, "00011_predictive_waste.sql")),
    ).toBe(true);
    expect(
      existsSync(resolve(MIGRATIONS, "00013_predictive_feedback_loop.sql")),
    ).toBe(true);
    expect(
      existsSync(
        resolve(MIGRATIONS, "00023_harden_identity_and_profile_authorization.sql"),
      ),
    ).toBe(true);
    expect(existsSync(HARDENING)).toBe(true);
    expect(Number("00024")).toBeGreaterThan(Number("00023"));
  });

  it("drops every permissive predicted_reports policy", () => {
    const source = migrationSource();

    expect(source).toContain(
      'DROP POLICY IF EXISTS "Allow read access to all users" ON public.predicted_reports;',
    );
    expect(source).toContain(
      'DROP POLICY IF EXISTS "Allow updates from authorized users" ON public.predicted_reports;',
    );
    expect(source).toContain(
      'DROP POLICY IF EXISTS "Allow all access to service role" ON public.predicted_reports;',
    );
    expect(source).toContain(
      'DROP POLICY IF EXISTS "predicted_reports_select_authenticated" ON public.predicted_reports;',
    );
  });

  it("replaces them with one active collector/admin SELECT policy", () => {
    const source = migrationSource();

    expect(source).toContain(
      'CREATE POLICY "predicted_reports_select_active_staff"',
    );
    expect(source).toContain(
      "public.is_active_account()",
    );
    expect(source).toContain("public.get_my_role() IN");
    expect(source).toContain("'collector'::public.user_role");
    expect(source).toContain("'admin'::public.user_role");
    expect(source).toContain("FOR SELECT");
    expect(source).toContain("TO authenticated");
  });

  it("creates no authenticated write policy on predicted_reports", () => {
    const source = migrationSource();

    expect(source).not.toMatch(
      /CREATE POLICY[\s\S]*?FOR (INSERT|UPDATE|DELETE|ALL)[\s\S]*?;/i,
    );
    expect(source).not.toContain("USING (true)");
  });

  it("fixes predicted_reports table privileges independently of RLS", () => {
    const source = migrationSource();

    expect(source).toContain(
      "REVOKE ALL ON TABLE public.predicted_reports FROM PUBLIC, anon, authenticated;",
    );
    expect(source).toContain(
      "GRANT SELECT ON TABLE public.predicted_reports TO authenticated;",
    );
    expect(source).toContain(
      "GRANT ALL ON TABLE public.predicted_reports TO service_role;",
    );
  });

  it("makes location_weights service-role only", () => {
    const source = migrationSource();

    expect(source).toContain(
      'DROP POLICY IF EXISTS "Allow read access to all users" ON public.location_weights;',
    );
    expect(source).toContain(
      'DROP POLICY IF EXISTS "Allow all access to service role" ON public.location_weights;',
    );
    expect(source).toContain(
      'DROP POLICY IF EXISTS "location_weights_select_authenticated" ON public.location_weights;',
    );
    expect(source).toContain(
      "REVOKE ALL ON TABLE public.location_weights FROM PUBLIC, anon, authenticated;",
    );
    expect(source).toContain(
      "GRANT ALL ON TABLE public.location_weights TO service_role;",
    );
    expect(source).not.toContain(
      "CREATE POLICY \"location_weights",
    );
  });

  it("defines the activity helper as SECURITY DEFINER with a pinned search path", () => {
    const source = migrationSource();
    const fn = source.match(
      /CREATE OR REPLACE FUNCTION public\.is_active_account\(\)[\s\S]*?\$\$;/,
    );

    expect(fn).not.toBeNull();
    expect(fn![0]).toContain("SECURITY DEFINER");
    expect(fn![0]).toContain("SET search_path = public, pg_temp");
    expect(fn![0]).toContain("COALESCE");
    expect(source).toContain(
      "REVOKE ALL ON FUNCTION public.is_active_account() FROM PUBLIC;",
    );
  });
});
