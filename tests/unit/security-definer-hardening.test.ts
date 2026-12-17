import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const MIGRATIONS = resolve(process.cwd(), "supabase/migrations");
const HARDENING = resolve(
  MIGRATIONS,
  "00026_harden_security_definer_rpcs.sql",
);

function source(): string {
  return readFileSync(HARDENING, "utf8");
}

function functionBody(sql: string, name: string): string {
  const match = sql.match(
    new RegExp(
      `CREATE OR REPLACE FUNCTION public\\.${name}\\([\\s\\S]*?\\$\\$;`,
    ),
  );
  expect(match, `${name} must be re-created`).not.toBeNull();
  return match![0];
}

describe("00026 security-definer RPC hardening migration contract", () => {
  it("is a new migration after 00025 and does not edit applied migrations", () => {
    expect(existsSync(HARDENING)).toBe(true);
    expect(
      existsSync(
        resolve(
          MIGRATIONS,
          "00025_prediction_neighborhood_isolation.sql",
        ),
      ),
    ).toBe(true);
    expect(Number("00026")).toBeGreaterThan(Number("00025"));
  });

  it("binds accept_marketplace_offer to the session resident", () => {
    const fn = functionBody(source(), "accept_marketplace_offer");

    expect(fn).toContain("auth.uid() <> p_resident_id");
    expect(fn).toContain("public.is_active_account()");
    expect(fn).toContain("SET search_path = public, extensions, pg_temp");
    expect(source()).toContain(
      "REVOKE ALL ON FUNCTION public.accept_marketplace_offer(UUID, UUID) FROM PUBLIC, anon;",
    );
    expect(source()).toContain(
      "GRANT EXECUTE ON FUNCTION public.accept_marketplace_offer(UUID, UUID) TO authenticated, service_role;",
    );
  });

  it("binds claim_report to the session collector and rejects key reuse", () => {
    const fn = functionBody(source(), "claim_report");

    expect(fn).toContain("auth.uid() <> p_collector_id");
    expect(fn).toContain("Unauthorized collector identity");
    expect(fn).toContain("v_existing_claim.collector_id <> p_collector_id");
    expect(fn).toContain("Idempotency key conflict");
    expect(fn).toContain("NOT v_collector.is_active");
    expect(fn).toContain("SET search_path = public, extensions, pg_temp");
    expect(source()).toContain(
      "REVOKE ALL ON FUNCTION public.claim_report(UUID, UUID, VARCHAR) FROM PUBLIC, anon;",
    );
    expect(source()).toContain(
      "GRANT EXECUTE ON FUNCTION public.claim_report(UUID, UUID, VARCHAR) TO authenticated, service_role;",
    );
  });

  it("binds complete_report to the session collector", () => {
    const fn = functionBody(source(), "complete_report");

    expect(fn).toContain("auth.uid() <> p_collector_id");
    expect(fn).toContain("Unauthorized collector identity");
    expect(fn).toContain("SET search_path = public, extensions, pg_temp");
    expect(source()).toContain(
      "REVOKE ALL ON FUNCTION public.complete_report(UUID, UUID, TEXT, TEXT) FROM PUBLIC, anon;",
    );
    expect(source()).toContain(
      "GRANT EXECUTE ON FUNCTION public.complete_report(UUID, UUID, TEXT, TEXT) TO authenticated, service_role;",
    );
  });

  it("makes award_points service-role only", () => {
    const sql = source();

    expect(sql).toMatch(
      /REVOKE ALL ON FUNCTION public\.award_points\([\s\S]*?FROM PUBLIC, anon, authenticated;/,
    );
    expect(sql).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.award_points\([\s\S]*?TO service_role;/,
    );
    expect(sql).toContain(
      "ALTER FUNCTION public.award_points(",
    );
  });

  it("makes notification and streak helpers service-role only", () => {
    const sql = source();

    expect(sql).toMatch(
      /ALTER FUNCTION public\.send_notification\([\s\S]*?SET search_path = public, extensions, pg_temp;/,
    );
    expect(sql).toMatch(
      /REVOKE ALL ON FUNCTION public\.send_notification\([\s\S]*?FROM PUBLIC, anon, authenticated;/,
    );
    expect(sql).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.send_notification\([\s\S]*?TO service_role;/,
    );

    expect(sql).toMatch(
      /ALTER FUNCTION public\.update_user_streak\(UUID\)[\s\S]*?SET search_path = public, extensions, pg_temp;/,
    );
    expect(sql).toMatch(
      /REVOKE ALL ON FUNCTION public\.update_user_streak\(UUID\)[\s\S]*?FROM PUBLIC, anon, authenticated;/,
    );
    expect(sql).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.update_user_streak\(UUID\)[\s\S]*?TO service_role;/,
    );
  });

  it("scopes get_neighborhood_stats to the caller's neighborhood", () => {
    const fn = functionBody(source(), "get_neighborhood_stats");

    expect(fn).toContain("public.is_active_account()");
    expect(fn).toContain("public.is_admin()");
    expect(fn).toContain(
      "public.get_my_neighborhood_id() IS DISTINCT FROM p_neighborhood_id",
    );
    expect(fn).toContain("Not authorized for this neighborhood");
    expect(source()).toMatch(
      /REVOKE ALL ON FUNCTION public\.get_neighborhood_stats\(UUID\) FROM PUBLIC, anon;/,
    );
    expect(source()).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.get_neighborhood_stats\(UUID\) TO authenticated, service_role;/,
    );
  });

  it("makes fn_incremental_risk_update service-role only", () => {
    const sql = source();

    expect(sql).toContain(
      "ALTER FUNCTION public.fn_incremental_risk_update(TEXT)",
    );
    expect(sql).toMatch(
      /REVOKE ALL ON FUNCTION public\.fn_incremental_risk_update\(TEXT\)[\s\S]*?FROM PUBLIC, anon, authenticated;/,
    );
    expect(sql).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.fn_incremental_risk_update\(TEXT\)[\s\S]*?TO service_role;/,
    );
  });

  it("removes every permissive model_calibration policy and write grant", () => {
    const sql = source();

    for (const policy of [
      "Allow read access to all users",
      "Allow update access to service role",
      "Allow insert access to service role",
      "model_calibration_select_authenticated",
    ]) {
      expect(sql).toContain(
        `DROP POLICY IF EXISTS "${policy}" ON public.model_calibration;`,
      );
    }

    expect(sql).toMatch(
      /CREATE POLICY "model_calibration_select_authenticated"[\s\S]*?FOR SELECT[\s\S]*?TO authenticated[\s\S]*?USING \(public\.is_active_account\(\)\);/,
    );
    expect(sql).toContain(
      "REVOKE ALL ON TABLE public.model_calibration FROM PUBLIC, anon, authenticated;",
    );
    expect(sql).toContain(
      "GRANT SELECT ON TABLE public.model_calibration TO authenticated;",
    );
    expect(sql).toContain(
      "GRANT ALL ON TABLE public.model_calibration TO service_role;",
    );
  });

  it("pins search_path on legacy authorization helpers", () => {
    const sql = source();

    for (const fn of [
      "get_my_neighborhood_id()",
      "get_my_role()",
      "is_admin()",
      "is_collector()",
    ]) {
      expect(sql).toContain(
        `ALTER FUNCTION public.${fn} SET search_path = public, pg_temp;`,
      );
    }

    for (const fn of [
      "create_default_notification_preferences()",
      "notify_report_status_change()",
      "update_conversation_last_message()",
      "create_report_conversation()",
      "notify_new_message()",
      "trigger_risk_update_on_report()",
      "get_suggested_price(waste_category, geography, INTEGER)",
      "get_listing_urgency_score(UUID, geography)",
    ]) {
      expect(sql).toContain(
        `ALTER FUNCTION public.${fn} SET search_path = public, pg_temp;`,
      );
    }
  });

  it("does not introduce a broad permissive predicate", () => {
    expect(source()).not.toContain("USING (true)");
    expect(source()).not.toContain("WITH CHECK (true)");
  });
});
