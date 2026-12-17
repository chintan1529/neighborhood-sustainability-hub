# NHS — Review 1 Implementation Inventory

**Document type:** Inspection-only implementation audit
**Repository:** `D:\NHS` (Neighborhood Sustainability Hub)
**Baseline inspected:** working tree as of 2026-12-14, including uncommitted P0.1–P0.7 security-remediation changes
**Purpose:** Establish what is implemented, what is partial, what is planned, and what evidence can be shown at Review 1.

> This inventory is deliberately conservative. A page or component existing is **not** treated as proof that a feature works end-to-end. Research validation is **not** treated as application integration. No application source, migration, or frozen research output was modified during this task.

---

## 1. Executive summary

NHS is a substantial full-stack Next.js 14 + Supabase prototype with four role-specific portals (resident, collector, recycler, admin), 65 page routes, 12 API route handlers, 26 migration files, and a separate Python research pipeline.

### What is clearly implemented

- The **resident reporting loop**: five-step report wizard, image compression, AI classification call, geolocation/map pin, Supabase Storage upload, `waste_reports` persistence, points and badge update.
- The **collector loop**: role-gated portal, claim RPC, job lifecycle, atomic completion RPC, route optimization (nearest-neighbour + 2-opt, transfer-station injection), history and ratings.
- The **prediction loop**: geohash clustering over live reports, five-feature adaptive weighting (R/F/D/L/T), per-zone thresholds, calibration, feedback verification, cron-driven cycle, neighbourhood-scoped reads. It is unit/contract tested but was **not** run against a live Supabase instance in this audit.
- The **marketplace loop**: listing creation with AI price suggestion, recycler verification workflow, offers, offer acceptance, transaction records, and pickup start/complete. Payment mode is recorded; **no payment gateway or settlement is implemented**.
- **Supporting systems**: authentication/roles, messaging with realtime subscriptions, notifications, complaints, workshops, admin analytics, admin exports, impact dashboard (estimated environmental metrics).
- **Automated regression coverage**: 19 Vitest files / 215 tests pass; TypeScript typecheck passes.

### What is partial or unverified

- **Gamification challenges** are not functionally complete: residents can join and see a progress bar, but no code increments `current_count`, completes a challenge, or pays `reward_points`.
- **Marketplace payments are simulated**: a payment mode is recorded, but there is no payment gateway or settlement integration.
- **Phase 2 and Phase 3 research outputs are not consumed at runtime.** The application has its own TypeScript prediction and priority implementations. Research is parallel validation, not an integrated model service.
- **Impact metrics are estimates** derived from report counts multiplied by fixed per-material assumptions, not measured weights.
- **No live database, live AI-provider, or end-to-end feature verification** was performed in this environment. Supabase SQL policy tests exist but were not executed.
- **No application screenshots exist in the repository.** Review 1 screenshots must be captured from a running app with seeded data.

### Overall status

**Advanced functional MVP / strong capstone prototype — suitable for Review 1 demonstration after fresh visual capture; not production-ready and not live-database verified.**

---

## 2. Repository and technology overview

### 2.1 Stack

| Layer | Technology | Evidence |
|---|---|---|
| Frontend framework | Next.js 14 App Router, React 18, TypeScript 5 | `package.json`, `src/app/`, `tsconfig.json` |
| UI system | Tailwind CSS 3, shadcn/Radix primitives, lucide-react, Recharts, Leaflet | `tailwind.config.js`, `src/components/ui/`, `src/components/` |
| Backend | Next.js server components, server actions, route handlers | `src/app/**/page.tsx`, `src/app/actions/`, `src/app/api/` |
| Database | Supabase PostgreSQL, RLS, RPC functions, PostGIS | `supabase/migrations/`, `src/types/database.ts` |
| Auth | Supabase Auth + `@supabase/ssr`, middleware, role helpers | `src/middleware.ts`, `src/lib/auth.ts`, `src/lib/page-auth.ts` |
| Storage | Supabase Storage (`report-photos`) | `src/app/resident/report/actions.ts`, `supabase/migrations/00003_storage_policies.sql` |
| Realtime | Supabase Realtime channels | `src/hooks/use-realtime-risk.ts`, `src/hooks/use-realtime-reports.ts`, `src/components/messages/chat-interface.tsx` |
| AI (classification) | Google Gemini vision with model fallback | `src/app/api/classify/route.ts` |
| AI (assistant) | Hugging Face Inference (primary) + rule fallback | `src/app/api/eco-guide/route.ts`, `src/app/api/waste-insights/route.ts` |
| Geospatial | `ngeohash`, haversine, Leaflet + OpenStreetMap, PostGIS point columns | `src/lib/predictive-engine.ts`, `src/lib/utils.ts`, `src/components/ui/leaflet-map.tsx` |
| Automation | Vercel Cron → prediction endpoint | `vercel.json`, `src/app/api/cron/predictions/route.ts` |
| Edge functions | Deno Supabase functions (parallel/legacy paths) | `supabase/functions/` |
| Testing | Vitest, Playwright, pytest | `vitest.config.ts`, `playwright.config.ts`, `pytest.ini`, `tests/` |
| Deployment | Next.js build + Vercel cron; no CI workflow present | `next.config.js`, `vercel.json` |

### 2.2 Frontend architecture

- Root landing page: `src/app/page.tsx`
- Shared layout, header, sidebar, notifications: `src/app/layout.tsx`, `src/components/layout/`
- Resident portal: `src/app/resident/` (dashboard, report wizard, reports, map-driven impact, leaderboard, challenges, marketplace, messages, notifications, complaints, workshops, profile, Eco Guide)
- Collector portal: `src/app/collector/` (queue, map, smart routes, jobs, history, marketplace/offers, messages, profile, settings)
- Recycler portal: `src/app/recycler/` (marketplace feed, offers, pickups, transactions, analytics, verification, messages, profile)
- Admin portal: `src/app/admin/` (dashboard, reports, users, recyclers, marketplace, intelligence, complaints, reviews, challenges, badges, workshops, transfer stations, export, settings)
- Auth pages: `src/app/auth/` (login, resident/collector/recycler signup, verify email, inactive account)
- Public waste information pages: `src/app/info/page.tsx`, `src/app/info/[category]/page.tsx`

### 2.3 Backend/API architecture

Twelve route handlers exist under `src/app/api/`:

| Route | Purpose | Authorization |
|---|---|---|
| `src/app/api/classify/route.ts` | Waste image classification via Gemini | Public, rate-limited, bounded body/image |
| `src/app/api/eco-guide/route.ts` | Sustainability assistant via Hugging Face | Public, rate-limited, bounded body |
| `src/app/api/cron/predictions/route.ts` | Expire feedback + generate predictions | `CRON_SECRET` bearer token, constant-time comparison |
| `src/app/api/feedback/route.ts` | Prediction feedback stats/cycle | Admin |
| `src/app/api/intelligence/recalculate/route.ts` | Recompute area risk zones | Admin |
| `src/app/api/intelligence/seed-benchmarks/route.ts` | Seed government benchmarks | Admin |
| `src/app/api/optimize-route/route.ts` | Route optimization | Collector/admin |
| `src/app/api/predict-waste/route.ts` | Trigger prediction generation | Admin/collector (collector scoped to neighbourhood) |
| `src/app/api/predicted-hotspots/route.ts` | Collector hotspot dispatch feed | Collector/admin |
| `src/app/api/predictions/route.ts` | Prediction telemetry + GeoJSON | Admin |
| `src/app/api/waste-insights/route.ts` | Personal waste insight summary | Authenticated |
| `src/app/api/waste-priority/route.ts` | Priority queue scoring | Collector/admin |

Server actions live in `src/app/actions/` (`admin.ts`, `challenges.ts`, `complaints.ts`, `marketplace.ts`, `password.ts`, `profile.ts`, `verify-email.ts`) plus inline `"use server"` handlers in resident/collector pages.

### 2.4 Database

- 26 migration files in `supabase/migrations/` (versions `00001`–`00026`, with a duplicate `00004` and no `00018`).
- 38 `CREATE TABLE` statements covering identity, reports, collectors, gamification, messaging, notifications, prediction, marketplace, risk intelligence, complaints, workshops, and transfer stations.
- Generated TypeScript schema types: `src/types/database.ts`.
- SQL regression tests: `supabase/tests/00023_identity_hardening_test.sql`, `00024_prediction_rls_test.sql`, `00025_prediction_neighborhood_isolation_test.sql` (not executed in this environment).

Principal tables by domain:

| Domain | Tables |
|---|---|
| Identity | `neighborhoods`, `profiles` |
| Reporting | `waste_reports`, `report_events`, `collector_claims` |
| Gamification | `points_ledger`, `challenges`, `challenge_participants`, `badges`, `user_badges` |
| Notifications/messaging | `notifications`, `notification_preferences`, `conversations`, `conversation_participants`, `messages`, `message_reads` |
| Prediction | `location_weights`, `predicted_reports`, `prediction_thresholds`, `prediction_feedback_records`, `prediction_cycle_metrics`, `adaptive_prediction_weights`, `adaptive_prediction_weight_history`, `model_calibration` |
| Risk intelligence | `area_risk_zones`, `government_benchmarks`, `risk_scoring_config` |
| Marketplace | `recycler_profiles`, `marketplace_listings`, `marketplace_offers`, `marketplace_transactions`, `transaction_reviews`, `marketplace_notifications` |
| Community | `complaints`, `workshops`, `workshop_registrations` |
| Routing | `transfer_stations`, `route_run_metrics` |
| Reviews | collector rating fields on `waste_reports` plus `transaction_reviews` |

### 2.5 Authentication and authorization

- Session refresh and protected-route redirects: `src/middleware.ts`, `src/lib/supabase/middleware.ts`
- Active-account and role checks: `src/lib/auth.ts` (`requireAuth`, `requireRole`, `requireAnyRole`, `requireAdmin`)
- Page-level guards: `src/lib/page-auth.ts` (`requirePageAuth`, `requireAdminPageClient`)
- Role-aware layouts: `src/app/resident/layout.tsx`, `src/app/collector/layout.tsx`, `src/app/recycler/layout.tsx`, `src/app/admin/layout.tsx`
- Role provisioning: `src/app/auth/actions.ts`, `supabase/migrations/00023_harden_identity_and_profile_authorization.sql`

Four roles are defined in `src/types/database.ts`: `resident`, `collector`, `recycler`, `admin`.

**Verification limit:** these controls are implemented in application code and SQL migrations, and some are covered by static/unit contract tests (`tests/unit/*`, including identity, marketplace-authorization and security-definer hardening tests). No RLS policy, RPC, or PostgREST request was executed against a live database during this inventory, and the `00026` hardening migration has not been applied here. “Implemented” therefore does not mean “live-verified”.

### 2.6 AI/ML components

| Component | Path | Role |
|---|---|---|
| Waste image classifier | `src/app/api/classify/route.ts` | Gemini vision, seven-model fallback, 7-category taxonomy |
| Eco Guide assistant | `src/app/api/eco-guide/route.ts` | Hugging Face chat with image support, rule fallback |
| Waste insight summary | `src/app/api/waste-insights/route.ts` | Personal 30-day breakdown + AI advice |
| Adaptive weight optimizer | `src/lib/adaptive-weight-optimizer.ts` | R/F/D/L/T weights, confidence, metrics, online update |
| Predictive hotspot engine | `src/lib/predictive-engine.ts` | Geohash clustering, deterministic candidates, thresholds, calibration, feedback |
| Risk scoring engine | `src/lib/risk-scoring-engine.ts` | Density/severity/recency/unresolved risk zones |
| Priority engine | `src/lib/priority-engine.ts` | Waste type, age/SLA, quantity, density, AI-confidence score |
| Badge checker | `src/lib/badges/badge-checker.ts` | Requirement evaluation and badge award |

### 2.7 Geospatial components

- Leaflet map wrapper with clustered markers and GeoJSON overlay: `src/components/ui/leaflet-map.tsx`
- Report location picker: `src/components/report/report-wizard.tsx`
- Collector map with own-neighbourhood filter: `src/app/collector/map/page.tsx`
- Route map and Google Maps hand-off: `src/components/dashboard/route-optimizer-map.tsx`
- Marketplace proximity map: `src/components/marketplace/marketplace-map.tsx`
- Risk-zone map: `src/components/admin/risk-map-client.tsx`
- Geohash encoding and haversine distance: `src/lib/predictive-engine.ts`, `src/lib/utils.ts`
- PostGIS point columns and proximity queries: `supabase/migrations/00019_marketplace_schema.sql`, `00015_transfer_stations.sql`
- Research-only spatial methods: `research/spatial/grid_aggregator.py`, `kde_estimator.py`, `dbscan_clusterer.py`

### 2.8 External integrations

| Integration | Evidence | Notes |
|---|---|---|
| Supabase Auth/DB/Storage/Realtime | `src/lib/supabase/*`, migrations, hooks | Core platform dependency |
| Google Gemini | `src/app/api/classify/route.ts` | `GEMINI_API_KEY` |
| Hugging Face Inference | `src/app/api/eco-guide/route.ts`, `src/app/api/waste-insights/route.ts` | `HUGGING_FACE_API_TOKEN` |
| OpenStreetMap tiles | `src/components/ui/leaflet-map.tsx` | Public tile server |
| Google Maps directions | `src/components/dashboard/route-optimizer-map.tsx` | Outbound link only, no API key |
| Vercel Cron | `vercel.json` | Daily prediction run |
| Deno edge functions | `supabase/functions/` | `classify-waste`, `claim-report`, `update-status`, `award-points`, `create-report`, `export-pdf` |

### 2.9 Testing infrastructure

- Unit/integration-style Vitest suite: `tests/unit/` (19 files, 215 tests)
- Shared setup: `tests/setup.ts`
- Browser E2E: `tests/e2e/landing.spec.ts` (5 landing-page tests only)
- Playwright config: `playwright.config.ts` (Chromium, Firefox, WebKit, mobile viewports)
- Python research tests: `research/tests/` (17 `test_*.py` modules plus `conftest.py`)
- SQL policy tests: `supabase/tests/` (3 files)
- Data seeding: `scripts/seed-synthetic-data.ts`, `scripts/init-storage.js`

### 2.10 Deployment configuration

- Next.js config: `next.config.js` (security headers, CSP, image domains, server-action 10 MB limit)
- Vercel cron: `vercel.json`
- Environment template: `.env.example`
- Supabase local config: `supabase/config.toml`
- No `.github/workflows`, Dockerfile, or CI pipeline is present.
- `next.config.js` sets `typescript.ignoreBuildErrors: true` and `eslint.ignoreDuringBuilds: true`. Typecheck and lint therefore must be run explicitly.

### 2.11 Directory map

```
src/app/                 Next.js routes (resident, collector, recycler, admin, auth, api, info)
src/components/          UI and feature components (admin, collector, dashboard, marketplace, messages, report, ui)
src/lib/                 Auth, prediction, priority, risk, adaptive weights, rate limit, route optimizer
src/types/database.ts    Generated Supabase schema types
supabase/migrations/     SQL schema, RLS, RPC, hardening
supabase/functions/      Deno edge functions
supabase/tests/          SQL policy tests
tests/unit/              Vitest regression suite
tests/e2e/               Playwright landing-page tests
research/                Phase 1–3 research pipeline, data, results, reports
scripts/                 Seeding and storage utilities
```

---

## 3. Feature implementation matrix

### 3.1 Status legend

| Status | Meaning |
|---|---|
| **IMPLEMENTED AND VERIFIED** | Code exists and is covered by a passing automated logic test or a reproducible non-UI check. |
| **IMPLEMENTED, NOT FULLY VERIFIED** | Code exists and is wired, but the end-to-end path was not executed here (live DB, live AI provider, browser). |
| **PARTIALLY IMPLEMENTED** | A meaningful subset works; a named part of the feature is missing or mocked. |
| **UI ONLY / MOCK DATA** | Visual shell or hard-coded content, without the real backend behaviour. |
| **PLANNED / NOT IMPLEMENTED** | No implementing code found. |

### 3.2 Summary matrix

| Feature area | Overall status | One-line justification |
|---|---|---|
| A. AI Waste Reporter | **IMPLEMENTED, NOT FULLY VERIFIED** | Full wizard + classification + storage + DB path exists; live AI/DB not exercised. |
| B. Interactive Map | **IMPLEMENTED, NOT FULLY VERIFIED** | Leaflet, clustered markers, GeoJSON hotspot overlay, neighbourhood filtering exist. |
| C. Waste Hotspot Prediction | **IMPLEMENTED, NOT FULLY VERIFIED** | Engine, cron, APIs, UI, isolation exist; unit/contract tests pass; live DB not verified. |
| D. Temporal Waste Prioritization | **PARTIALLY IMPLEMENTED** | Operational application priority engine exists; the Phase 3 temporal research model is not integrated. |
| E. Gamification | **PARTIALLY IMPLEMENTED** | Points/badges/streaks/leaderboard work; challenge progress and rewards are not wired. |
| F. Community Marketplace | **IMPLEMENTED, NOT FULLY VERIFIED** | Full listing/offer/transaction/pickup flow; payments are simulated. |
| G. Collector Portal | **IMPLEMENTED, NOT FULLY VERIFIED** | Claim, route, complete, history, ratings exist; live RPC/DB not exercised. |
| H. Impact Dashboard | **PARTIALLY IMPLEMENTED** | Dashboard and math exist; environmental values are estimates from fixed assumptions. |

---

### A. AI Waste Reporter

**Overall: IMPLEMENTED, NOT FULLY VERIFIED**

| Sub-feature | Status | Evidence | Assessment |
|---|---|---|---|
| Report submission | IMPLEMENTED, NOT FULLY VERIFIED | `src/components/report/report-wizard.tsx`, `src/app/resident/report/new/page.tsx`, `src/app/resident/report/actions.ts` | Five-step wizard: Photo → Classification → Location → Details → Review. Server action validates with Zod and requires an active session. |
| Image upload and validation | PARTIALLY IMPLEMENTED | `src/lib/utils.ts` (`compressImage`), `src/app/resident/report/actions.ts` (`MAX_PHOTO_BYTES`, base64 decode), `src/lib/ai-request.ts` | Client compresses to 800 px. Server enforces 100 B–6 MB and sanitises filename. The submit action does **not** verify image magic bytes and hard-codes `contentType: "image/jpeg"`; magic-byte validation exists only on `/api/classify`. |
| AI classification | IMPLEMENTED, NOT FULLY VERIFIED | `src/app/api/classify/route.ts` | Gemini vision with seven-model fallback, 8 s per-model timeout, retries, normalized 7-category output. Live provider calls were not exercised. |
| Waste categorization | IMPLEMENTED | `src/types/database.ts`, `src/lib/constants.ts`, `src/app/api/classify/route.ts` | Seven categories: cardboard, metal, paper, plastic, glass, organic, mixed. Alias remapping for hazardous/e-waste/other. |
| Location capture | IMPLEMENTED | `src/components/report/report-wizard.tsx` | Browser geolocation plus tap-to-pin Leaflet map. Defaults to Bangalore (`12.9716, 77.5946`) when no location is chosen. |
| Database persistence | IMPLEMENTED, NOT FULLY VERIFIED | `src/app/resident/report/actions.ts` | Service-role upload to `report-photos`, insert into `waste_reports`, points increment, prediction verification, badge evaluation. |
| Error handling | IMPLEMENTED | `src/app/resident/report/actions.ts`, `src/components/report/report-wizard.tsx` | Generic user-facing errors, console logging, toast fallback to manual category. |

**Notes / gaps**

- The wizard comment says “Edge Function returns”, but the active path calls the Next.js `/api/classify` route. The separate `supabase/functions/classify-waste` Hugging Face function is not used by this wizard.
- No authenticated E2E test submits a report against a real database.

---

### B. Interactive Map

**Overall: IMPLEMENTED, NOT FULLY VERIFIED**

| Sub-feature | Status | Evidence | Assessment |
|---|---|---|---|
| Map rendering | IMPLEMENTED | `src/components/ui/leaflet-map.tsx`, `src/components/ui/map.tsx` | Client-only Leaflet with OpenStreetMap tiles and SSR-safe dynamic import. |
| Waste report markers | IMPLEMENTED | `src/components/ui/leaflet-map.tsx` (`ClusteredMarkers`), `src/app/collector/map/page.tsx` | Marker clustering, popups with category/address/status. |
| Hotspot visualization | IMPLEMENTED | `src/components/ui/leaflet-map.tsx` (`heatmapStyle`) | GeoJSON points rendered as weighted circle markers coloured by confidence. This is **not** a KDE raster heatmap. |
| Neighbourhood filtering | IMPLEMENTED | `src/app/collector/map/page.tsx` | Collector predictions filtered by `neighborhood_id`; admin reads global. |
| Prediction integration | IMPLEMENTED | `src/app/collector/map/page.tsx`, `src/lib/predictive-engine.ts` (`getPredictionGeoJson`) | Combines live report markers with active predicted hotspots and GeoJSON overlay. |
| Collector-specific map behaviour | IMPLEMENTED | `src/app/collector/map/page.tsx`, `src/components/dashboard/route-optimizer-map.tsx`, `src/components/dashboard/collector-map-client.tsx` | Active reports, hotspot dispatch markers, route polyline and Google Maps hand-off. Note: `collector-map-client.tsx` contains a stale comment that multi-marker support is missing; the actual collector map page uses the newer `LeafletMap` with `markers`. |
| Marketplace map | IMPLEMENTED | `src/components/marketplace/marketplace-map.tsx`, `src/app/recycler/marketplace/` | Listing proximity visualisation. |
| Risk-zone map | IMPLEMENTED | `src/components/admin/risk-map-client.tsx`, `src/hooks/use-realtime-risk.ts` | Risk zones converted to GeoJSON overlay; realtime refresh hook. |

**Notes / gaps**

- No browser test or screenshot of the map with seeded data exists.
- The overlay is confidence-weighted points, not an interpolated KDE surface.

---

### C. Waste Hotspot Prediction

**Overall: IMPLEMENTED, NOT FULLY VERIFIED**

| Sub-feature | Status | Evidence | Assessment |
|---|---|---|---|
| Data input | IMPLEMENTED | `src/lib/predictive-engine.ts` (`getPredictionContext`), `supabase/migrations/00001_initial_schema.sql` | Reads live `waste_reports`, `location_weights`, `model_calibration`. |
| Geospatial preprocessing | IMPLEMENTED | `src/lib/predictive-engine.ts` | Geohash encoding (`ngeohash`), haversine distance, report→cluster aggregation. |
| Clustering and hotspot identification | IMPLEMENTED | `src/lib/predictive-engine.ts` (`buildClusters`, candidate builders) | Radius-based geohash clustering with minimum report count and candidate caps. Not DBSCAN. |
| KDE / grid-based processing | PARTIALLY IMPLEMENTED | `research/spatial/kde_estimator.py`, `grid_aggregator.py`, `dbscan_clusterer.py` | KDE/DBSCAN/500 m grid exist only in research. The app uses a geohash grid with radius clustering. |
| Prediction generation | IMPLEMENTED, NOT FULLY VERIFIED | `src/lib/predictive-engine.ts` (`generatePredictions`) | Five-feature scores (R/F/D/L/T), adaptive weights, calibration multiplier, per-zone thresholds, deterministic candidate generation. |
| Neighbourhood isolation | IMPLEMENTED AND VERIFIED (contract/logic level) | `00024_harden_prediction_rls.sql`, `00025_prediction_neighborhood_isolation.sql`, `src/lib/predictive-engine.ts`, `tests/unit/prediction-neighborhood-isolation.test.ts`, `tests/unit/prediction-neighborhood-migration.test.ts` | NULL ownership fails closed; collector scope filters by `neighborhood_id`; admin/global retained. Live RLS not executed here. |
| API integration | IMPLEMENTED | `src/app/api/predictions/route.ts`, `predicted-hotspots/route.ts`, `predict-waste/route.ts`, `cron/predictions/route.ts` | Admin telemetry, collector feed, manual trigger, scheduled cycle. |
| Frontend visualization | IMPLEMENTED | `src/components/collector/predicted-hotspots.tsx`, `src/app/collector/map/page.tsx`, `src/app/admin/intelligence/page.tsx`, `src/components/admin/intelligence-charts.tsx` | Hotspot cards, map overlay, admin prediction/risk charts. |
| Feedback / calibration loop | IMPLEMENTED | `src/lib/predictive-engine.ts` (`verifyPredictionForReport`, `expireMissedPredictions`), `00014_paper_feedback_architecture.sql` | Report submission verifies matching predictions; cron expires misses and updates weights. |
| Adaptive weight optimizer | IMPLEMENTED AND VERIFIED (logic level) | `src/lib/adaptive-weight-optimizer.ts`, `tests/unit/adaptive-weights.test.ts` | Weight normalization, confidence, metrics, online updates. |

**Notes / gaps**

- The research harness (`research/experiments/engine_harness.py`) is described as a Python mathematical equivalent of the TypeScript engine, but there is no shared code or cross-language parity test.
- The app has not been run against a real Supabase instance with prediction data during this audit.
- Prediction precision/recall is not measured in the application; research metrics exist separately.

---

### D. Temporal Waste Prioritization

**Overall: PARTIALLY IMPLEMENTED**

This area needs careful separation of **operational application priority scoring** from **Phase 3 research**.

| Sub-feature | Status | Evidence | Assessment |
|---|---|---|---|
| Frequency baseline | PLANNED / NOT IMPLEMENTED (in app) | `research/temporal/frequency_scorer.py`, `research/results/temporal/exp3/` | Frequency-vs-recency benchmark exists only in research. The app does not compute the Phase 3 frequency score for prioritisation. |
| Recency-based scoring | IMPLEMENTED | `src/lib/priority-engine.ts` (`scoreAge`), `src/lib/risk-scoring-engine.ts` | App uses report age against SLA thresholds and risk recency decay. This is operational recency, not the Phase 3 recency scorer. |
| Combined scoring | IMPLEMENTED (app-specific) | `src/lib/priority-engine.ts` (`calculatePriority`) | Weighted score: waste type 0.30, age 0.30, quantity 0.15, density 0.15, AI confidence 0.10; tiered critical/high/medium/low. |
| Ranking and prioritization | IMPLEMENTED AND VERIFIED (logic level) | `src/lib/priority-engine.ts`, `tests/unit/priority-engine.test.ts`, `src/app/api/waste-priority/route.ts`, `src/components/dashboard/priority-queue-client.tsx` | Server computes batch priorities; queue UI sorts and displays tiers, reasons and SLA. |
| Chronological evaluation | PLANNED / NOT IMPLEMENTED (in app) | `research/experiments/exp3_frequency_vs_recency.py`, `research/temporal/temporal_splitter.py`, `research/reports/phase3_experimental_report.md` | Chronological train/validation/test evaluation exists only in the research pipeline. |
| Integration into application | PARTIALLY IMPLEMENTED | `src/app/api/waste-priority/route.ts`, `src/components/dashboard/priority-queue-client.tsx` | Operational priority engine is integrated. Phase 3 results are **not** consumed by the app. |

**Important research nuance**

Phase 3’s headline result is a **null/mixed** finding at NDCG@100: the combined frequency+recency model was not clearly better than frequency alone in the primary comparison, and the independent audit accepted the corrected experimental report. Therefore “not integrated” is not automatically a defect; it is a product decision that must be documented. If Review 1 claims Phase 3 is “used by the app”, that claim would be inaccurate.

---

### E. Gamification

**Overall: PARTIALLY IMPLEMENTED**

| Sub-feature | Status | Evidence | Assessment |
|---|---|---|---|
| Points | IMPLEMENTED | `src/app/resident/report/actions.ts`, `supabase/migrations/00026_harden_security_definer_rpcs.sql` (`complete_report` → `award_points`), `src/lib/badges/badge-checker.ts` | Report submission adds 10 points; completion awards configurable neighbourhood points via ledger; badge rewards add points. |
| Challenges | PARTIALLY IMPLEMENTED | `src/app/resident/challenges/page.tsx`, `src/app/actions/challenges.ts`, `src/app/actions/admin.ts`, `src/components/admin/challenge-form-dialog.tsx` | Admin can create/activate/cancel challenges. Residents can join. Progress is displayed from `challenge_participants.current_count`. **No code updates `current_count`, sets `is_completed`, or pays `reward_points`.** |
| Streaks | IMPLEMENTED | `supabase/migrations/00001_initial_schema.sql` (`update_user_streak`), `00026` (`complete_report` calls it) | Streak and longest-streak update when a report is completed. `00026` restricts direct execution to service role. |
| Leaderboards | IMPLEMENTED | `src/app/resident/leaderboard/page.tsx`, `src/components/dashboard/neighborhood-leaderboard.tsx` | Aggregates neighbourhood points, residents, verified reports; highlights user’s ward. |
| Rewards and achievement logic | PARTIALLY IMPLEMENTED | `src/lib/badges/badge-checker.ts`, `supabase/migrations/00009_seed_badges.sql` | Badge requirements evaluated after report submission. Challenge rewards are not automated. |
| Points ledger | IMPLEMENTED | `points_ledger` table, `award_points` RPC | Ledger with balance-after; `00026` makes direct RPC service-role only. |

**Notes / gaps**

- Challenge participation is effectively a “join + display” feature today.
- No test covers challenge progress or reward payout because that behaviour does not exist.
- Push notification preference toggle exists but is marked “Coming soon!” and has no delivery pipeline.

---

### F. Community Marketplace

**Overall: IMPLEMENTED, NOT FULLY VERIFIED**

| Sub-feature | Status | Evidence | Assessment |
|---|---|---|---|
| Listing creation | IMPLEMENTED, NOT FULLY VERIFIED | `src/app/resident/marketplace/create/page.tsx`, `src/app/actions/marketplace.ts` (`createListing`) | Resident/admin role check, Zod validation, session-derived owner, PostGIS point, AI suggested price via `get_suggested_price`. |
| Recycler verification | IMPLEMENTED | `src/app/recycler/verification/page.tsx`, `src/components/marketplace/*`, `src/app/actions/marketplace.ts` (`requestRecyclerVerification`, `verifyRecycler`), `src/app/admin/recyclers/page.tsx` | Recycler submits business/tax/licence data; admin approves/rejects/suspends. Manual municipal-style review, not an external registry check. |
| Offers | IMPLEMENTED | `src/app/recycler/marketplace/recycler-view.tsx`, `src/app/actions/marketplace.ts` (`makeOffer`), `src/app/recycler/offers/page.tsx` | Verified recycler submits price/pickup time; listing owner sees offers. |
| Transactions | PARTIALLY IMPLEMENTED | `src/app/actions/marketplace.ts` (`acceptOffer`, `completeTransaction`), `src/app/recycler/transactions/page.tsx` | Concurrency-safe RPC creates transaction; payment mode (`cash`/`upi`/`bank_transfer`) is recorded. **No payment gateway or settlement verification.** |
| Pickup workflow | IMPLEMENTED | `src/app/actions/marketplace.ts` (`startPickup`, `completePickup`), `src/app/recycler/pickups/page.tsx`, `src/app/recycler/pickups/pickup-actions.tsx` | Recycler starts and completes pickup; transaction and listing states update. |
| Marketplace map | IMPLEMENTED | `src/components/marketplace/marketplace-map.tsx`, `src/app/recycler/marketplace/` | Proximity-oriented listing view. |
| Reviews | IMPLEMENTED | `transaction_reviews` table, `src/app/recycler/analytics/page.tsx`, `src/app/admin/reviews/page.tsx` | Transaction reviews and collector reviews are stored/displayed. |
| Authorization | IMPLEMENTED AND VERIFIED (logic level) | `tests/unit/marketplace-authorization.test.ts` | Inactive accounts, wrong roles, and cross-user resource mutation are denied; session identity is used. |
| Legacy direct-RPC gap | REMEDIATED IN MIGRATION (not applied) | `supabase/migrations/00026_harden_security_definer_rpcs.sql` | `accept_marketplace_offer` now binds `p_resident_id` to `auth.uid()`. Not executed here. |

**Notes / gaps**

- “Transaction” means a recorded agreement, not a settled payment.
- Live PostGIS/RLS behaviour was not exercised.

---

### G. Collector Portal

**Overall: IMPLEMENTED, NOT FULLY VERIFIED**

| Sub-feature | Status | Evidence | Assessment |
|---|---|---|---|
| Collector authentication | IMPLEMENTED | `src/app/auth/signup/collector/page.tsx`, `src/app/collector/layout.tsx`, `src/lib/page-auth.ts` | Dedicated signup role and collector-only layout guard. |
| Report assignment | IMPLEMENTED, NOT FULLY VERIFIED | `src/app/collector/page.tsx`, `src/app/collector/queue/page.tsx`, `src/app/actions/*` / `claim_report` RPC, `supabase/migrations/00026` | Claim uses idempotency key and session collector id; `00026` binds `p_collector_id` to `auth.uid()`. Live RPC not executed. |
| Route optimization | IMPLEMENTED AND VERIFIED (logic level) | `src/app/api/optimize-route/route.ts`, `src/lib/route-optimizer.ts`, `tests/unit/optimize-route-hardening.test.ts`, `src/components/dashboard/route-optimizer-map.tsx` | Auth + role gate, per-user rate limit, 50-stop cap, nearest-neighbour + bounded 2-opt, prediction injection, transfer-station injection, Google Maps link. |
| Report completion | IMPLEMENTED, NOT FULLY VERIFIED | `src/app/collector/jobs/[id]/page.tsx`, `complete_report` RPC in `00026` | Status transition, report/claim update, resident points + streak, audit event. UI calls with `p_completion_photo_url: null`. |
| Performance tracking | IMPLEMENTED | `src/app/collector/history/page.tsx`, `src/app/admin/reviews/page.tsx`, `src/app/resident/actions.ts` (`submitCollectorReview`) | Completed/cancelled history, points awarded, citizen ratings and reviews. |
| Collector queue priority | IMPLEMENTED | `src/app/collector/page.tsx`, `src/app/api/waste-priority/route.ts` | Pending jobs and priority-ranked queue. |
| Collector map | IMPLEMENTED | `src/app/collector/map/page.tsx` | Own-neighbourhood reports + hotspots. |

**Notes / gaps**

- Completion photo capture is not wired in the collector job UI (passes `null`); the RPC supports it.
- No live claim/complete cycle was executed.

---

### H. Impact Dashboard

**Overall: PARTIALLY IMPLEMENTED**

| Sub-feature | Status | Evidence | Assessment |
|---|---|---|---|
| Environmental metrics | PARTIALLY IMPLEMENTED | `src/components/dashboard/impact-dashboard.tsx`, `tests/unit/impact-math.test.ts` | Weight, CO₂ and water values are calculated from report counts × fixed per-category factors (`WEIGHT_PER_REPORT`, `CO2_SAVINGS_FACTOR_PER_KG`, `WATER_SAVINGS_FACTOR_PER_KG`). These are **estimates**, not measured collection weights. |
| Community statistics | IMPLEMENTED | `src/app/resident/leaderboard/page.tsx`, `src/app/admin/page.tsx`, `src/components/admin/analytics-charts.tsx` | Neighbourhood rankings, user/collector/report KPIs. |
| Waste collection statistics | IMPLEMENTED | `src/app/resident/impact/page.tsx`, `src/app/admin/page.tsx` | Counts completed reports by category; SLA and resolution rate. |
| Prediction metrics | IMPLEMENTED | `src/app/admin/intelligence/page.tsx`, `src/app/api/predictions/route.ts`, `src/components/admin/intelligence-charts.tsx` | Active/verified/missed predictions, accuracy derived from prediction feedback records, calibration multiplier, weights, cycle history. This is application telemetry, not a substitute for the separate research evaluation. |
| Visualization and reporting | IMPLEMENTED | Recharts components, CSV export (`src/app/admin/export/page.tsx`), edge PDF function (`supabase/functions/export-pdf`) | Dashboard charts, CSV exports, PDF report generator. |
| Carbon/water accounting rigour | PARTIALLY IMPLEMENTED | `tests/unit/impact-math.test.ts` | Math is tested and documented as EPA WARM/DEFRA-style factors, but inputs are category counts, not actual mass. |

**Notes / gaps**

- The dashboard is honest enough to label material diversion as based on completed reports, but Review 1 should not present CO₂/water values as measured outcomes.
- No measured weight field is captured in the report wizard beyond optional notes.

---

## 4. Research-to-application mapping

### 4.1 Mapping table

| Research output | Research status | Application integration | Evidence | Remaining work |
|---|---|---|---|---|
| **Phase 1 — Data foundation** (NYC 311 cleaning, validation, dictionary, quality report, provenance) | Complete / frozen. 10,000 raw records; the full cleaned output also contains 10,000 records (0 rejected, 0 exact duplicates). 232 records are flagged as spatio-temporal burst candidates; the primary flagged-excluded analytical dataset therefore contains 9,768 records. The 232 flags are **not** confirmed duplicates. | **Indirect.** The application uses the same broad waste taxonomy and a Supabase schema, but does not ingest the frozen cleaned dataset at runtime. | Research: `research/data_foundation/`, `research/data/nyc311/`, `research/data/nyc311/DATA_QUALITY_REPORT.md`, `research/data/nyc311/cleaned/metadata.json`, `research/reports/phase3_experimental_report.md`. App: `src/types/database.ts`, `src/lib/constants.ts`, `supabase/migrations/00001_initial_schema.sql`. | Decide whether Phase 1 data is a benchmark only or should seed a demo tenant. Current app seeding uses `scripts/seed-synthetic-data.ts`, not the Phase 1 CSV. |
| **Phase 2 — Geospatial hotspot discovery** (500 m grid, KDE, DBSCAN comparison) | Complete. 9,024 evaluation cells; grid/KDE/DBSCAN metrics and Gini analysis saved. | **Not integrated.** App prediction uses geohash + radius clustering, not the Phase 2 grid/KDE/DBSCAN pipeline. | Research: `research/spatial/`, `research/results/spatial/spatial_comparison_metrics.json`, `research/experiments/exp1_spatial_comparison.py`. App: `src/lib/predictive-engine.ts` (`buildClusters`, `ngeohash`). | Either port the chosen spatial method into the app, or explicitly scope Phase 2 as a benchmark study and document the divergence. |
| **Phase 3 — Temporal prioritization** (frequency vs recency vs combined, chronological evaluation) | Complete after corrective pass; independent audit conditionally acceptable. Headline K=100 result is null/mixed. | **Not integrated as a model.** App has a separate operational priority engine (waste type, age/SLA, quantity, density, confidence). | Research: `research/temporal/`, `research/experiments/exp3_frequency_vs_recency.py`, `research/results/temporal/exp3/`, `research/reports/phase3_*.md`. App: `src/lib/priority-engine.ts`, `src/app/api/waste-priority/route.ts`. | Decide whether to adopt Phase 3 scoring. Given the null/mixed result, keeping the operational SLA model and documenting the research finding is defensible. |
| **Predictive engine research harness** (Python equivalent of TS engine) | Complete. Experiment suite 1–13, figures and tables. | **Algorithmically mirrored, not shared.** The Python harness reproduces `predictive-engine.ts` and `adaptive-weight-optimizer.ts`, but the app runs its own TypeScript implementation. | Research: `research/experiments/engine_harness.py`, `research/config.yaml`, `research/results/metrics.json`, `research/paper_claims.md`. App: `src/lib/predictive-engine.ts`, `src/lib/adaptive-weight-optimizer.ts`. | Add cross-language parity fixtures if the paper claims exact equivalence, or phrase claims as “mathematical equivalent”. |
| **Model evaluation outputs** (convergence, sensitivity, scalability, ablation, baselines, NYC/Chicago, bias) | Complete. Tables and figures saved. | **Not consumed at runtime.** Admin prediction metrics are computed from live Supabase tables, not from `research/results/metrics.json`. | `research/results/tables/`, `research/results/figures/`, `research/results/metrics.json`, `research/results/extended_cycles/`. | Use as Review 1 evidence for model validity; do not describe them as live application telemetry. |
| **Research reports** (`paper_claims.md`, Phase 3 reports, ethics, threats to validity) | Complete. | **Documentation only.** | `research/paper_claims.md`, `research/reports/`, `research/results/ethics_privacy.md`, `research/results/threats_to_validity.md`. | Cite in the dissertation/presentation with correct scope. |
| **Research scripts** (`run_all.py`, experiment modules) | Complete. | **Not part of the Next.js runtime.** | `research/run_all.py`, `research/experiments/`, `research/data_foundation/run_pipeline.py`. | Keep frozen; do not rerun for Review 1. |

### 4.2 What this means for Review 1

- **Phase 1 record accounting:** the raw source and the full cleaned output both contain **10,000 records**. Cleaning rejected **0** records and found **0 exact duplicates**. **232** records carry `is_burst_duplicate = true`; the primary Phase 3 analytical dataset excludes those flagged records, leaving **9,768**. The flag is a spatio-temporal burst indicator, **not** a confirmation that a record is a physical duplicate. Experiment 5 retains all 10,000 records as a sensitivity variant. Relevant artifacts: `research/data/nyc311/cleaned/metadata.json` (raw/valid/burst counts) and `research/results/temporal/feasibility/feasibility_summary.json` plus `research/results/temporal/exp5/exp5_summary.json` (9,768 flagged-excluded count).
- The research is **strong evidence that the prediction approach was evaluated**, but it is **not evidence that the web application currently runs that evaluated model**.
- The app’s predictive engine is conceptually aligned with the research (same R/F/D/L/T features, adaptive weights), which is a legitimate architecture story. It remains a separate TypeScript implementation, not an execution of the research pipeline.
- **Phase 2 spatial methods** (grid, KDE, DBSCAN) and **Phase 3 temporal prioritisation** (frequency, recency, combined) are **research-validated methods**, not deployed features. The running application uses a geohash/radius prediction engine and a separate operational priority engine. No Phase 2/3 result file is consumed at runtime. Present the research as evaluation evidence, not as live application behaviour.
- Research claims and application claims have different verification status. The research results are frozen and documented; application behaviour has passing unit/contract/typecheck evidence but no live database, RLS, AI-provider, or browser E2E verification in this audit.

---

## 5. System architecture

### 5.1 Actual architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│ Browser                                                              │
│  Next.js App Router pages (RSC + client components)                  │
│  Resident / Collector / Recycler / Admin portals                     │
│  Leaflet maps, Recharts dashboards, forms, realtime subscriptions    │
└───────────────┬──────────────────────────────────────────────────────┘
                │ HTTPS
┌───────────────▼──────────────────────────────────────────────────────┐
│ Next.js server (Vercel or Node)                                      │
│  - Server Components: data reads via Supabase SSR client            │
│  - Server Actions: mutations, requireAuth/requireRole               │
│  - Route Handlers: classify, eco-guide, predictions, routes, cron   │
│  - Middleware: session refresh + protected-route redirects          │
│  - Libs: predictive engine, priority engine, risk engine,           │
│          adaptive weights, route optimizer, badge checker           │
└───────┬───────────────────────┬───────────────────────┬──────────────┘
        │                       │                       │
┌───────▼────────┐   ┌──────────▼─────────┐   ┌─────────▼─────────────┐
│ Supabase       │   │ Google Gemini      │   │ Hugging Face          │
│ - Auth         │   │ - image classify   │   │ - Eco Guide chat      │
│ - PostgreSQL   │   └────────────────────┘   │ - waste insights      │
│ - RLS + RPC    │                            └───────────────────────┘
│ - Storage      │
│ - Realtime     │
└───────┬────────┘
        │
┌───────▼──────────────────────────────────────────────────────────────┐
│ External scheduled/edge paths                                        │
│  Vercel Cron → /api/cron/predictions → prediction cycle              │
│  Supabase Deno edge functions (claim-report, update-status,          │
│  award-points, create-report, classify-waste, export-pdf)            │
└──────────────────────────────────────────────────────────────────────┘

Separate, non-runtime research pipeline:
research/ (Python) → Phase 1 data, Phase 2 spatial, Phase 3 temporal,
results/, reports/, figures/
```

### 5.2 Architectural observations

- The application is **server-first**: most reads happen in server components through the Supabase SSR client, so RLS still applies.
- Service-role access is used deliberately for cross-cutting writes (report storage/insert, prediction engine, badges, marketplace admin operations), behind `requireAuth`/role checks.
- The prediction engine is **not a separate microservice**; it runs inside Next.js route handlers/cron using the service-role Supabase client.
- Realtime is used for messages, notifications, report counters and risk zones.
- Research is a **separate Python subsystem**; there is no message queue, model server, or shared feature store between research and app.

---

## 6. Major data flows

### 6.1 Waste report submission

```
Resident browser
  → /resident/report/new (ReportWizard)
  → compressImage(file, 800)
  → POST /api/classify { image: base64 }
      → readLimitedJsonBody (8 MiB cap)
      → decodeBase64Image (5 MiB cap, magic-byte MIME check)
      → Gemini vision (7-model fallback, 8 s timeout)
      → { predicted_class, confidence, reasoning }
  → wizard auto-selects category; resident can override
  → geolocation or map click sets latitude/longitude
  → submitReport server action
      → requireAuth() (active account)
      → Zod validation
      → decode base64, size check
      → createAdminClient()
      → resolve/create profile neighborhood
      → upload to Storage bucket report-photos
      → INSERT waste_reports (pending, predicted/confirmed class, coords, photo)
      → update profiles total_points +10, reports_count +1
      → verifyPredictionForReport(report) [closed-loop feedback]
      → checkAndAwardBadges(user)
      → revalidate /resident
  → wizard success toast + redirect
```

Relevant files: `src/components/report/report-wizard.tsx`, `src/app/api/classify/route.ts`, `src/lib/ai-request.ts`, `src/app/resident/report/actions.ts`, `src/lib/predictive-engine.ts`, `src/lib/badges/badge-checker.ts`.

### 6.2 Hotspot generation and visualization

```
Trigger:
  Vercel Cron (daily) → GET /api/cron/predictions (Bearer CRON_SECRET)
  or admin/collector → POST /api/predict-waste

Prediction cycle:
  → expireMissedPredictions()  [active past target_date → missed]
  → getPredictionContext()     [reports + location weights + calibration]
  → getAdaptiveWeights()
  → buildClusters(reports, weights)  [geohash + radius]
  → buildDeterministicPredictions()  [R/F/D/L/T scores, calibration, thresholds]
  → filter by per-zone/effective confidence threshold
  → INSERT/UPDATE predicted_reports (active)
  → update prediction_cycle_metrics / adaptive weights

Read/visualize:
  Collector/admin → /collector/map
    → getPredictionGeoJson(scope)
    → active predictions → GeoJSON points
    → Leaflet GeoJSON circle overlay + hotspot markers
  Collector → /api/predicted-hotspots → top 3 cards
  Admin → /api/predictions → telemetry + GeoJSON
  Admin → /admin/intelligence → risk zones + prediction charts
```

Relevant files: `src/app/api/cron/predictions/route.ts`, `src/app/api/predict-waste/route.ts`, `src/lib/predictive-engine.ts`, `src/lib/adaptive-weight-optimizer.ts`, `src/app/collector/map/page.tsx`, `src/components/ui/leaflet-map.tsx`, `src/components/collector/predicted-hotspots.tsx`, `src/app/admin/intelligence/page.tsx`.

### 6.3 Collector assignment and route optimization

```
Collector signs in → /collector or /collector/queue
  → RLS-scoped pending reports
  → claim button → supabase.rpc("claim_report", {
        p_report_id, p_collector_id: session user, p_idempotency_key
      })
  → RPC validates collector identity, report state, claim atomicity
  → waste_reports.status = assigned, collector_claims row, profiles.active_claim_id

Route optimization:
  /collector/routes (server component)
    → load active reports in collector's neighbourhood
    → RouteOptimizerMap
    → POST /api/optimize-route { reports, startLat, startLng }
        → requireAuth + collector/admin role
        → per-user rate limit
        → Zod coordinate/stop validation (≤50)
        → re-read allowed reports (admin: any; collector: own neighbourhood/assignment)
        → inject active predictions from own neighbourhood
        → optionally inject nearest transfer station for long spans
        → nearest-neighbour TSP + bounded 2-opt
        → return stops, totalDistance, totalTime, timeSaved, method
    → Leaflet polyline + Google Maps directions link

Completion:
  /collector/jobs/[id]
    → status assigned → in_progress
    → supabase.rpc("complete_report", {
          p_report_id, p_collector_id: session user,
          p_completion_photo_url: null, p_completion_notes
        })
    → RPC updates report/claim, awards resident points, updates streak,
      writes report_events
    → clear profiles.active_claim_id
```

Relevant files: `src/app/collector/page.tsx`, `src/app/collector/queue/page.tsx`, `src/app/collector/routes/page.tsx`, `src/app/collector/jobs/[id]/page.tsx`, `src/app/api/optimize-route/route.ts`, `src/lib/route-optimizer.ts`, `src/components/dashboard/route-optimizer-map.tsx`, `supabase/migrations/00026_harden_security_definer_rpcs.sql`.

### 6.4 Marketplace transaction

```
Resident:
  /resident/marketplace/create
    → createListing server action
        → requireAnyRole(["resident","admin"])
        → Zod validation
        → get_suggested_price(category, point, radius) RPC
        → INSERT marketplace_listings (resident_id from session, PostGIS point)
  /resident/marketplace/[id]
    → see offers
    → acceptOffer(offerId)
        → requireRole("resident")
        → accept_marketplace_offer(p_offer_id, p_resident_id: session user)
        → transaction row created, listing selected_offer_id set

Recycler:
  /recycler/verification → requestRecyclerVerification
    → recycler_profiles upsert (pending)
  /admin/recyclers → verifyRecycler (admin approve/reject/suspend)
  /recycler/marketplace → getMarketplaceFeed (verified recycler, radius/category)
  /recycler/marketplace → makeOffer(listingId, price, pickupTime)
    → requireRole("recycler")
    → marketplace_offers insert
  /recycler/pickups → startPickup(transactionId)
    → requireRole("recycler")
    → ownership check via participant ids
    → transaction status in_transit, listing status reserved
  /recycler/pickups → completePickup(transactionId, paymentMode)
    → transaction completed, listing completed
  /recycler/transactions → history
```

Relevant files: `src/app/actions/marketplace.ts`, `src/app/resident/marketplace/create/page.tsx`, `src/app/resident/marketplace/[id]/page.tsx`, `src/app/recycler/marketplace/recycler-view.tsx`, `src/app/recycler/pickups/page.tsx`, `src/app/recycler/transactions/page.tsx`, `supabase/migrations/00019_marketplace_schema.sql`, `00026_harden_security_definer_rpcs.sql`.

---

## 7. Review 1 evidence inventory

### 7.1 Software and test evidence

| Evidence | Exact path or command | What it demonstrates | Fresh capture needed? |
|---|---|---|---|
| Unit regression suite | `npm test` | 19 files / 215 tests pass; covers API auth, active accounts, marketplace authz, prediction isolation, priority, risk, adaptive weights, impact math, SLA, route hardening, migration contracts | No. Record terminal output. |
| TypeScript typecheck | `npx tsc --noEmit` | Compiles cleanly (exit 0) | No. Record terminal output. |
| Production build | `npm run build` | Last recorded P0.7 run: compiled successfully, 68/68 static pages. Build skips type/lint validation by config. | **Yes.** Re-run and capture a fresh build log/screenshot before Review 1. |
| Lint | `npm run lint` | Exit 0 with warnings only (react-hooks deps, `<img>` usage). | No. Record output if needed. |
| Landing-page E2E | `npm run test:e2e` → `tests/e2e/landing.spec.ts` | Landing page loads, login/signup navigation, feature section, mobile viewport | **Yes.** Requires dev server + browsers. |
| Research E2E isolation test | `python -m pytest research/tests/test_pipeline_e2e.py -q` | Phase 1 pipeline runs in a temp docs dir; real docs hashes unchanged | No (already recorded in P0.7). |
| SQL policy tests | `supabase/tests/00023_identity_hardening_test.sql`, `00024_prediction_rls_test.sql`, `00025_prediction_neighborhood_isolation_test.sql` | Intended RLS/identity verification | **Not executed here.** Would need local Supabase/PostgreSQL. |
| Migration contracts | `tests/unit/*-migration.test.ts`, `tests/unit/security-definer-hardening.test.ts` | Static verification of migration controls | No. Included in `npm test`. |

### 7.2 Research evidence

| Evidence | Exact path | What it demonstrates | Fresh capture needed? |
|---|---|---|---|
| Consolidated metrics | `research/results/metrics.json` | All experiment metrics: extended cycles, baselines, sensitivity, scalability, ablation, feature importance, zone quality, hyperparameters, NYC, Chicago, bias | No. |
| Convergence figure | `research/results/figures/fig1_convergence.png` / `.pdf` | Precision/F1 convergence over cycles | No. |
| Weight evolution figure | `research/results/figures/fig2_weight_evolution.png` / `.pdf` | Adaptive R/F/D/L/T weight movement | No. |
| Scalability figure | `research/results/figures/fig3_scalability.png` | Runtime scaling with zone count | No. |
| Sensitivity heatmap | `research/results/figures/fig4_sensitivity_heatmap.png` / `.pdf` | α × τ response surface | No. |
| Publication tables | `research/results/tables/table1_features.md` … `table_nyc_cycles.md` | Feature schema, baselines, sensitivity, scalability, ablation, zone quality, hyperparameters, NYC cycles | No. |
| Phase 1 quality report | `research/data/nyc311/DATA_QUALITY_REPORT.md` | 10,000 raw records; 10,000 in the full cleaned output; 0 rejected; 0 exact duplicates; 232 flagged burst records; 9,768 primary flagged-excluded dataset. Flags are not confirmed duplicates. | No. |
| Phase 1 provenance | `research/data/nyc311/PROVENANCE.md` | Source, licence, retrieval and transformation provenance | No. |
| Phase 3 experimental report | `research/reports/phase3_experimental_report.md` | Frequency vs recency vs combined evaluation, null/mixed K=100 result | No. |
| Phase 3 audit | `research/reports/phase3_independent_audit.md` | Independent verification and corrective-pass status | No. |
| Paper claims | `research/paper_claims.md` | Defensible claims and honest positioning | No. |
| Spatial comparison | `research/results/spatial/spatial_comparison_metrics.json` | Grid/KDE/DBSCAN correlations, Jaccard, Gini, DBSCAN audit | No. |
| Temporal metrics | `research/results/temporal/exp3/exp3_summary.json`, `test_aggregate_metrics.csv`, `validation_aggregate_metrics.csv` | NDCG/precision comparisons | No. |

### 7.3 Application evidence requiring fresh screenshots

No **application** screenshots exist in `public/` or elsewhere in the tracked repository. The only images present are research figures (`research/results/figures/`, `research/results/spatial/figures/`) and research-script output charts (`scripts/output/`); none show the running web app. The following should be captured from a running app with seeded data:

| Screen | Route | Source path | What it demonstrates |
|---|---|---|---|
| Landing page | `/` | `src/app/page.tsx` | Product framing, feature cards, CTA |
| Resident dashboard | `/resident` | `src/app/resident/page.tsx` | Reports, points, impact summary, challenges |
| Report wizard — photo/classification | `/resident/report/new` | `src/components/report/report-wizard.tsx` | AI classification, confidence, category selection |
| Report wizard — map pin | `/resident/report/new` (step 3) | `src/components/report/report-wizard.tsx` | Geolocation and map selection |
| Resident impact | `/resident/impact` | `src/components/dashboard/impact-dashboard.tsx` | CO₂/water/weight estimates, category donut, monthly activity |
| Leaderboard | `/resident/leaderboard` | `src/components/dashboard/neighborhood-leaderboard.tsx` | Neighbourhood ranking |
| Challenges | `/resident/challenges` | `src/app/resident/challenges/page.tsx` | Challenge list, join button, progress display (note: progress is static) |
| Marketplace listing | `/resident/marketplace/create` | `src/app/resident/marketplace/create/page.tsx` | Listing form, AI price guidance |
| Marketplace detail/offers | `/resident/marketplace/[id]` | `src/app/resident/marketplace/[id]/page.tsx` | Offers and accept action |
| Collector queue | `/collector` or `/collector/queue` | `src/app/collector/page.tsx` | Pending/assigned jobs, claim action |
| Collector map | `/collector/map` | `src/app/collector/map/page.tsx` | Report markers + predicted hotspots |
| Smart routes | `/collector/routes` | `src/components/dashboard/route-optimizer-map.tsx` | Optimized polyline, distance/time/savings |
| Collector job detail | `/collector/jobs/[id]` | `src/app/collector/jobs/[id]/page.tsx` | Status lifecycle, completion |
| Recycler marketplace | `/recycler/marketplace` | `src/app/recycler/marketplace/recycler-view.tsx` | Nearby listings, bid/offer form |
| Recycler verification | `/recycler/verification` | `src/app/recycler/verification/page.tsx` | Verification status and submission |
| Recycler analytics | `/recycler/analytics` | `src/app/recycler/analytics/page.tsx` | Earnings, trust score, completion rate |
| Admin dashboard | `/admin` | `src/app/admin/page.tsx` | KPIs, SLA, charts |
| Admin intelligence | `/admin/intelligence` | `src/app/admin/intelligence/page.tsx` | Risk map, benchmarks, prediction charts |
| Admin reports | `/admin/reports` | `src/app/admin/reports/page.tsx` | Report management |
| Admin recyclers | `/admin/recyclers` | `src/app/admin/recyclers/page.tsx` | Verification queue |
| Eco Guide | `/resident/eco-guide` | `src/components/eco-guide/eco-guide-chat.tsx` | AI assistant interaction |
| Messages | `/resident/messages/[id]` | `src/components/messages/chat-interface.tsx` | Realtime conversation |
| Public info pages | `/info`, `/info/[category]` | `src/app/info/` | Waste segregation guidance |

### 7.4 API and database evidence

| Evidence | Path | What it demonstrates |
|---|---|---|
| 12 API route handlers | `src/app/api/**/route.ts` | Backend surface: classification, assistant, prediction, routing, priority, cron, admin intelligence |
| 26 migrations | `supabase/migrations/` | Schema, RLS, RPC, storage, prediction, marketplace, risk, hardening |
| Generated schema types | `src/types/database.ts` | End-to-end typed database contract |
| Deno edge functions | `supabase/functions/` | Parallel serverless functions for claim/status/points/report/classify/PDF |
| Realtime hooks | `src/hooks/use-realtime-risk.ts`, `use-realtime-reports.ts` | Live dashboard updates |
| Seed script | `scripts/seed-synthetic-data.ts` | Demo data generation for screenshots |

### 7.5 Evidence that does **not** exist

- No stored application screenshots or demo video (research figures exist, but they are not UI evidence).
- No CI build artifacts.
- No live deployment URL in the repository.
- No executed pgTAP/RLS results.
- No application-level prediction precision/recall report tied to live data.
- No payment settlement records.
- No challenge completion records.

---

## 8. Product backlog readiness

### 8.1 What backlog exists

There is **no formal backlog directory, epic file, or user-story set** in the repository. The only product-planning artefacts are:

- `README.md` → “Roadmap” checklist (lines ~186–200)
- `research/paper_claims.md` → research claims
- `research/reports/` → Phase 3 reports
- Page-level labels and comments, e.g. `src/app/recycler/profile/profile-form.tsx` (“Placeholder for future profile editing functionality”)

### 8.2 Existing epics (implicit, from README and code)

| Implicit epic | Evidence | State |
|---|---|---|
| Resident reporting and AI classification | README feature list, `src/app/resident/report/` | Implemented |
| Interactive map and geolocation | README feature list, Leaflet components | Implemented |
| Gamification (points, badges, streaks) | README roadmap `[x]`, migrations, profile fields | Partial (challenges incomplete) |
| Impact dashboard | README feature list, `src/app/resident/impact/` | Partial (estimated metrics) |
| Messaging | README feature list, `00006_messaging.sql`, chat UI | Implemented |
| Marketplace | README roadmap `[x]`, `00019_marketplace_schema.sql` | Implemented, payment simulated |
| Collector route optimizer | README roadmap `[x]`, `optimize-route` | Implemented |
| Live job queue | README feature list, collector pages | Implemented |
| Ratings system | README feature list, `00008_collector_reviews.sql` | Implemented |
| Admin analytics | README feature list, `src/app/admin/` | Implemented |
| Risk intelligence map | README feature list, `src/lib/risk-scoring-engine.ts` | Implemented |
| Predictive engine | README feature list, `src/lib/predictive-engine.ts` | Implemented |
| Badge/challenge management | README feature list, admin pages | Badge yes; challenge partial |
| Marketplace oversight | README feature list, `src/app/admin/marketplace/` | Implemented |

### 8.3 Vague or generic epics

- “AI-powered smart city platform” — no measurable outcome or acceptance boundary.
- “Real-time analytics” — no latency, freshness, or accuracy target.
- “Gamification” — conflates implemented points/badges with unimplemented challenge progression.
- “Impact” — no distinction between estimated and measured environmental outcomes.
- “Marketplace” — no distinction between recorded transactions and settled payments.
- “Predictive engine” — no application-level precision/recall target; research metrics are separate.

### 8.4 Missing acceptance criteria and measurable outcomes

The following features lack testable acceptance criteria in the repository:

- Challenge progress increments on the correct event, completes at target, awards points exactly once, and is idempotent.
- Payment settlement (or explicit “record-only” labelling) for marketplace transactions.
- Recycler verification SLA and rejection/re-submission rules.
- Prediction precision/recall or hit-rate target in production, beyond research benchmarks.
- Route optimization acceptance: maximum detour, stop cap, time-saved calculation validity.
- Impact metric provenance: measured weight vs estimated weight, factor sources, rounding.
- Active-account enforcement across direct PostgREST access.
- Profile privacy: which fields are visible to same-neighbourhood users.
- Eco Guide/classify availability and fallback behaviour under provider outage.

Missing measurable outcomes across the backlog:

| Area | No defined target for |
|---|---|
| Reporting | Time from photo capture to submitted report; classification acceptance/override rate |
| Prediction | Live precision/recall/hit-rate; false-positive rate; prediction-to-report conversion |
| Prioritization | Queue ordering agreement with officer judgment; SLA breach reduction |
| Route optimization | Distance/time saved versus manual order; maximum detour per stop |
| Marketplace | Offer acceptance rate; completed pickup rate; time-to-pickup |
| Gamification | Challenge participation/completion rate; points-to-retention effect |
| Impact | Diverted mass and CO₂e versus baseline; measurement error |
| Operations | Verification turnaround; complaint resolution time; collector rating trend |

### 8.5 Features requiring additional implementation

| Feature | Current state | Required work |
|---|---|---|
| Challenge progression and rewards | Join + display only | Increment `current_count` on qualifying reports/completions; mark `is_completed`; award `reward_points` via ledger; idempotency; tests. |
| Payment settlement | Payment mode recorded | Integrate a gateway or explicitly label transactions as record-only; reconciliation and failure handling. |
| Phase 2 spatial integration | Research only | Decide whether to adopt 500 m grid/KDE/DBSCAN; if yes, port and validate; if no, document scope. |
| Phase 3 temporal integration | Research only | Decide whether to adopt frequency/recency/combined scoring; given null/mixed result, document decision. |
| Push notifications (PWA) | Preference toggle only | Service worker, push subscription, delivery worker, preference enforcement. |
| Mobile app | Not started | React Native or PWA strategy. |
| Carbon credit tracking | Not started | Credit methodology, registry integration, audit trail. |
| Government API integrations | Not started | Municipal data/API contracts. |
| Profile privacy / RLS `is_active` | Residual risk | Column-level grants or public-profile view; active-account checks in RLS. |
| Live verification harness | Partial | pgTAP/RLS execution, PostgREST negative tests, seeded E2E journeys. |
| CI pipeline | Absent | Typecheck, lint, unit tests, build, migration checks. |

### 8.6 Dependencies between features

```
Auth/roles
  └─ Resident reporting
       ├─ AI classification (external provider)
       ├─ Storage upload
       ├─ Points/badges
       │    └─ Leaderboard
       ├─ Prediction feedback (verifyPredictionForReport)
       └─ Collector queue/claim
            ├─ Route optimization (reports + predictions + transfer stations)
            └─ Completion RPC
                 ├─ Resident points/streak
                 └─ Collector history/ratings

Recycler verification
  └─ Marketplace feed
       └─ Offers
            └─ Accept offer → transaction
                 └─ Pickup start/complete
                      └─ Transaction reviews → recycler analytics

Prediction context (reports + weights + calibration)
  └─ Hotspot generation
       ├─ Collector dispatch feed
       ├─ Collector map overlay
       └─ Route prediction injection

Research Phase 1 data
  └─ (no runtime dependency)
Research Phase 2/3 methods
  └─ (no runtime dependency; parallel validation)
```

### 8.7 Documentation/code discrepancies to resolve

| Claim | Reality | Action |
|---|---|---|
| README: “AI waste classification (Hugging Face)” | Active `/api/classify` uses Gemini; Hugging Face is used by Eco Guide/waste insights and by the unused `classify-waste` edge function | Update README or route documentation |
| README tech stack: “Framer Motion” | `framer-motion` is not in `package.json` and not imported | Remove from tech stack or add the dependency |
| README: “Multi-city / multi-neighborhood support” unchecked | `neighborhoods` table and `neighborhood_id` scoping exist; UI defaults to Bangalore and admin creates neighbourhoods | Clarify: data model supports multiple neighbourhoods; operational multi-city onboarding is not complete |
| README: “Carbon credit tracking” unchecked | Impact dashboard estimates CO₂/water; no credits | Keep unchecked; do not conflate |
| `.env.example` includes `HUGGINGFACE_API_KEY` | Code reads `HUGGING_FACE_API_TOKEN` | The file now documents both; remove the unused name in a future cleanup |
| “Gamification (points, badges, streaks)” checked | Challenge progression/rewards missing | Split the roadmap item or add a caveat |

---

## 9. Outstanding implementation work

### Priority 0 — needed before claiming feature completeness

1. **Challenge lifecycle**: increment progress, complete, award points, idempotency, tests.
2. **Payment semantics**: either integrate settlement or relabel transactions as record-only in UI/docs.
3. **Live verification pass**: run migrations on a staging Supabase project; execute RLS/PostgREST negative tests; run seeded E2E journeys for report → claim → complete and listing → offer → pickup.
4. **Fresh Review 1 screenshots** for the screens listed in §7.3.

### Priority 1 — integrity and accuracy

5. **Phase 2/3 integration decision**: adopt or explicitly scope out; document in dissertation.
6. **Impact metric provenance**: label estimates, cite factors, consider capturing measured weight.
7. **Profile privacy and `is_active` RLS**: close same-neighbourhood PII exposure and direct-PostgREST deactivated-account access.
8. **Collector completion photo**: wire the UI to the existing RPC parameter or remove the unused parameter from the flow.

### Priority 2 — release engineering

9. **CI pipeline**: `npm run typecheck`, `npm run lint`, `npm test`, build, migration checks.
10. **Build hermeticity**: `next/font/google` requires network access; consider local fonts.
11. **Remove `ignoreBuildErrors` / `ignoreDuringBuilds`** once CI gates are in place.
12. **README/tech-stack corrections** and a real backlog with acceptance criteria.

### Priority 3 — roadmap features

13. Push notifications (PWA).
14. Mobile app.
15. Carbon credit tracking.
16. Government API integrations.
17. Multi-city onboarding.

---

## 10. Overall implementation status

### 10.1 Verdict

| Dimension | Status |
|---|---|
| Core resident reporting loop | **Strong / implemented** |
| AI classification integration | **Implemented, live-provider unverified** |
| Interactive map and hotspots | **Implemented, visual verification pending** |
| Prediction engine and isolation | **Implemented, logic/contract tests pass, live DB unverified** |
| Security controls and RLS | **Implemented in code/migrations; static/unit contract tests only, live RLS/RPC/PostgREST not executed** |
| Temporal prioritization | **Partial: operational priority engine yes; Phase 3 research not integrated** |
| Gamification | **Partial: points/badges/streaks/leaderboard yes; challenges incomplete** |
| Marketplace | **Implemented, payments simulated** |
| Collector portal | **Implemented, live RPC/DB unverified** |
| Impact dashboard | **Partial: estimates, not measured outcomes** |
| Research pipeline | **Complete and frozen; separate from runtime** |
| Test/typecheck evidence | **Strong at unit/logic level** |
| Live/E2E evidence | **Weak; needs staging verification and screenshots** |
| Production readiness | **Not yet** |

### 10.2 Recommended Review 1 framing

Present NHS as:

> “A demonstrable full-stack smart-city prototype with implemented resident, collector, recycler and admin workflows. Its prediction and priority behaviour runs in separate TypeScript application engines; a completed research pipeline evaluates adaptive hotspot prediction and temporal prioritisation but is not consumed at runtime.”

Avoid claiming:

- That Phase 2/3 research outputs are deployed in the app or are read by the application at runtime.
- That marketplace payments are settled.
- That challenges are fully functional.
- That impact metrics are measured environmental outcomes.
- That RLS/live database behaviour has been verified in this environment.
- That the prototype is production-ready or has passed an end-to-end acceptance test.

The framing above describes implementation scope and research evaluation only. It does not assert production readiness, live database/RLS verification, or verified end-to-end behaviour.

### 10.3 Bottom line

The repository contains a credible, demonstrable MVP with a strong security-hardening and testing story. The fastest path to a convincing Review 1 is:

1. Seed a staging/demo database.
2. Capture the screens in §7.3.
3. Record the passing test/typecheck/build commands.
4. State the research-versus-runtime boundary honestly.
5. Fix or clearly label the partial features (challenges, payments, impact estimates).

This is a demonstration-readiness path, **not** a production-readiness claim. Until the staging pass in item 1 and the live verification in §9 Priority 0 are completed, live database, RLS, RPC and end-to-end behaviour remain unverified.

---

## Appendix A — Inspection scope and limitations

### Inspected

- All 65 page routes under `src/app/`
- All 12 API route handlers
- All server-action modules and inline `"use server"` handlers
- Auth helpers, middleware, role-gated layouts
- `src/lib/` engines (prediction, priority, risk, adaptive weights, routing, badges, rate limit)
- `src/components/` feature components
- `supabase/migrations/` (26 files), `supabase/functions/`, `supabase/tests/`
- `tests/unit/`, `tests/e2e/`, `research/tests/`
- `research/config.yaml`, `research/README.md`, `research/paper_claims.md`, Phase 3 reports, results and figures
- `README.md`, `package.json`, `next.config.js`, `vercel.json`, `playwright.config.ts`, `pytest.ini`, `tsconfig.json`, `.env.example`

### Commands run during this inventory

| Command | Result |
|---|---|
| `npm test` | 19 files / 215 tests passed, exit 0 |
| `npx tsc --noEmit --pretty false` (with `NODE_OPTIONS=--max-old-space-size=3072`) | exit 0 |
| `git diff --stat -- research` | empty (no tracked research changes) |
| `git diff --check` | exit 0 |

### Not run / not verifiable here

- Live Supabase database, RLS policies, RPCs, and PostgREST access
- Migration application (`00026` included)
- AI provider calls (Gemini, Hugging Face)
- Browser E2E journeys beyond the landing page
- Playwright suite
- pgTAP/SQL policy tests
- Production deployment
- Phase 1–3 research experiments (intentionally not rerun)

### Files modified by this task

- `docs/review1/implementation_inventory.md` (this document only)
