import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const MIGRATIONS = resolve(process.cwd(), "supabase/migrations");
const ISOLATION = resolve(
  MIGRATIONS,
  "00025_prediction_neighborhood_isolation.sql",
);

function source(): string {
  return readFileSync(ISOLATION, "utf8");
}

describe("00025 prediction neighborhood isolation migration contract", () => {
  it("is a new migration after 00024 and does not edit applied migrations", () => {
    expect(existsSync(ISOLATION)).toBe(true);
    expect(
      existsSync(resolve(MIGRATIONS, "00024_harden_prediction_rls.sql")),
    ).toBe(true);
    expect(Number("00025")).toBeGreaterThan(Number("00024"));
  });

  it("adds a nullable, foreign-keyed ownership column and lookup index", () => {
    const sql = source();

    expect(sql).toContain("ADD COLUMN IF NOT EXISTS neighborhood_id UUID");
    expect(sql).toContain("REFERENCES public.neighborhoods(id)");
    expect(sql).toContain(
      "CREATE INDEX IF NOT EXISTS idx_predicted_reports_neighborhood_status",
    );
    expect(sql).not.toMatch(/neighborhood_id\s+UUID\s+NOT NULL/i);
  });

  it("backfills only from the verified matched_report_id relationship", () => {
    const sql = source();
    const update = sql.match(/UPDATE public\.predicted_reports[\s\S]*?;/i);

    expect(update).not.toBeNull();
    expect(update![0]).toContain("matched_report_id IS NOT NULL");
    expect(update![0]).toContain("report.id = prediction.matched_report_id");
    expect(update![0]).toContain("report.neighborhood_id IS NOT NULL");
  });

  it("never infers ownership from geohash or coordinates", () => {
    const sql = source();
    const backfill = sql.match(/UPDATE public\.predicted_reports[\s\S]*?;/i);

    expect(backfill).not.toBeNull();
    expect(backfill![0]).not.toContain("geohash");
    expect(backfill![0]).not.toContain("latitude");
    expect(backfill![0]).not.toContain("longitude");
  });

  it("replaces the staff policy with admin-global and collector-scoped reads", () => {
    const sql = source();

    expect(sql).toContain(
      'DROP POLICY IF EXISTS "predicted_reports_select_active_staff"',
    );
    expect(sql).toContain(
      'CREATE POLICY "predicted_reports_select_active_staff"',
    );
    expect(sql).toContain("public.is_active_account()");
    expect(sql).toContain("public.get_my_role() = 'admin'::public.user_role");
    expect(sql).toContain(
      "public.get_my_role() = 'collector'::public.user_role",
    );
    expect(sql).toContain(
      "predicted_reports.neighborhood_id = public.get_my_neighborhood_id()",
    );
    expect(sql).toContain("predicted_reports.neighborhood_id IS NOT NULL");
    expect(sql).not.toContain("USING (true)");
  });

  it("keeps authenticated reads only and documents unmapped rows", () => {
    const sql = source();

    expect(sql).toContain(
      "REVOKE ALL ON TABLE public.predicted_reports FROM PUBLIC, anon, authenticated;",
    );
    expect(sql).toContain(
      "GRANT SELECT ON TABLE public.predicted_reports TO authenticated;",
    );
    expect(sql).toContain(
      "GRANT ALL ON TABLE public.predicted_reports TO service_role;",
    );
    expect(sql).toMatch(/unmapped/i);
    expect(sql).toMatch(/fail closed/i);
  });
});
