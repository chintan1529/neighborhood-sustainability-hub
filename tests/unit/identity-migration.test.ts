import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const MIGRATIONS = resolve(process.cwd(), "supabase/migrations");
const HARDENING = resolve(
  MIGRATIONS,
  "00023_harden_identity_and_profile_authorization.sql",
);

function migrationSource(): string {
  return readFileSync(HARDENING, "utf8");
}

describe("00023 identity hardening migration contract", () => {
  it("is a new migration that does not rewrite 00022", () => {
    expect(existsSync(resolve(MIGRATIONS, "00022_fix_profile_role_trigger.sql"))).toBe(
      true,
    );
    expect(existsSync(HARDENING)).toBe(true);
    expect(Number("00023")).toBeGreaterThan(Number("00022"));
  });

  it("allowlists only non-privileged signup roles", () => {
    const source = migrationSource();
    const caseBlock = source.match(/CASE requested_role([\s\S]*?)END;/);

    expect(caseBlock).not.toBeNull();
    const block = caseBlock![1];

    expect(block).toContain("WHEN 'resident'");
    expect(block).toContain("WHEN 'collector'");
    expect(block).toContain("WHEN 'recycler'");
    expect(block).toContain("ELSE 'resident'");
    expect(block).not.toContain("'admin'");
  });

  it("normalises malformed metadata before resolving the role", () => {
    const source = migrationSource();
    expect(source).toContain(
      "trim(lower(coalesce(NEW.raw_user_meta_data->>'role', '')))",
    );
  });

  it("pins role, neighborhood and activity on self-service updates", () => {
    const source = migrationSource();
    const policy = source.match(
      /CREATE POLICY "profiles_update_own"([\s\S]*?);/,
    );

    expect(policy).not.toBeNull();
    const block = policy![1];

    expect(block).toContain(
      "role IS NOT DISTINCT FROM",
    );
    expect(block).toContain(
      "neighborhood_id IS NOT DISTINCT FROM",
    );
    expect(block).toContain(
      "is_active IS NOT DISTINCT FROM",
    );
  });

  it("provides an admin-only trusted neighborhood assignment function", () => {
    const source = migrationSource();
    const fn = source.match(
      /CREATE OR REPLACE FUNCTION public\.admin_set_user_neighborhood([\s\S]*?)\$\$;/,
    );

    expect(fn).not.toBeNull();
    const block = fn![0];

    expect(block).toContain("SECURITY DEFINER");
    expect(block).toContain("IF NOT public.is_admin()");
    expect(block).toContain("SET search_path = public, pg_temp");

    // Grants live after the function body; assert them against the file.
    expect(source).toContain("REVOKE ALL ON FUNCTION public.admin_set_user_neighborhood");
    expect(source).toContain("GRANT EXECUTE");
    expect(source).toContain("TO authenticated");
    expect(source).toContain("TO service_role");
  });
});
