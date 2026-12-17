# New Laptop Migration Guide

**Repository:** <https://github.com/chintan1529/neighborhood-sustainability-hub>

**Primary branch:** `main`

**Pre-sync baseline commit:** `a686cc9d02f17eb028e4e5977363088abedb0e07`

**Application preservation commit:** `92a81b121560cd8e40b48a805db7caa34ed88ae5`

**Research preservation commit:** `ddd4081335e286341c9037a8c6cb34ecd641e6dc`

**Latest verified commit before adding this guide:** `ddd4081335e286341c9037a8c6cb34ecd641e6dc`

This guide is for setting up the project on a **new laptop**. It does not instruct anyone to install dependencies or build on the old low-disk laptop. The final synchronized HEAD is the commit that adds this document; verify it with `git log -1 --format=%H` after cloning.

---

## 1. What is in GitHub

The existing GitHub repository now preserves:

- The NHS Next.js application (resident, collector, recycler, and admin portals, API routes, server actions, and shared libraries).
- Supabase migrations `00001` through `00026`, RLS/security hardening migrations, SQL tests, and configuration.
- Phase 1 data-foundation code, NYC/Chicago/synthetic data pipelines, and existing benchmark results.
- Phase 2 spatial methodology, code, configuration, reports, and spatial result artifacts.
- Phase 3 feasibility/temporal research, code, reports, audit reports, and saved temporal outputs.
- The Chennai frozen spatial methodology protocol (`research/reports/chennai_spatial_methodology_protocol.md`) in its PROPOSED/unvalidated status.
- Independent audit reports and the Review 1 implementation inventory.
- Application unit tests, research tests, scripts, and documentation.

No research results or frozen methodology were modified during the migration. The Chennai protocol remains a methodology proposal; no Chennai data, boundaries, experiments, or validation results exist in this repository.

---

## 2. Requirements on the new laptop

### Application

- Node.js >= 18 (verified on the old laptop with Node v22.18.0)
- npm >= 9 (verified on the old laptop with npm 10.9.3)
- A Supabase project or local Supabase CLI stack
- Optional: Playwright browsers only if E2E tests are needed
- The repository `.npmrc` sets `legacy-peer-deps=true`; keep it in place.

### Research

- Python 3.11 recommended (verified on the old laptop with Python 3.11.5)
- Python packages from `research/requirements.txt`:
  - `numpy>=1.24.0`
  - `pandas>=2.0.0`
  - `matplotlib>=3.7.0`
  - `seaborn>=0.12.0`
  - `scikit-learn>=1.3.0`
  - `pyyaml>=6.0`
  - `requests>=2.31.0`
- `pytest` is also needed for the research test suite (it is not listed in `research/requirements.txt`).
- No GPU is required by the current research scripts.

---

## 3. Clone and install on the new laptop

```bash
git clone https://github.com/chintan1529/neighborhood-sustainability-hub.git
cd neighborhood-sustainability-hub
git checkout main
git pull --ff-only origin main
```

### Application dependencies

```bash
npm ci
```

If npm reports a peer-dependency issue, confirm `.npmrc` contains `legacy-peer-deps=true` before retrying. Do not install dependencies on the old laptop.

### Research environment

Create a fresh virtual environment on the new laptop:

```bash
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r research/requirements.txt
pip install pytest
```

The old laptop did not run installs or builds during migration.

---

## 4. Environment variables

Copy `.env.example` to `.env.local` on the new laptop and fill in real values from the password manager or secure transfer. Never commit `.env.local` or any real key.

Variable names (values intentionally omitted):

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY
NEXT_PUBLIC_APP_URL
NEXT_PUBLIC_APP_NAME
GEMINI_API_KEY
GOOGLE_GEMINI_API_KEY
HUGGING_FACE_API_TOKEN
HUGGINGFACE_API_KEY
CRON_SECRET
TRUST_PROXY_HEADERS
PREDICTION_CONFIDENCE_THRESHOLD
PREDICTION_TARGET_HOURS
PREDICTION_FEEDBACK_HOURS
PREDICTION_PAI_DECAY
PREDICTION_PAI_WINDOW
PREDICTION_PAI_TARGET
```

Notes:

- `GEMINI_API_KEY` is read by the classification route.
- `GOOGLE_GEMINI_API_KEY` is an optional name recognized by `src/lib/env.ts`; check the route configuration before relying on it.
- `HUGGING_FACE_API_TOKEN` is the name read by the Eco Guide and waste-insights routes. `HUGGINGFACE_API_KEY` remains in `.env.example` for compatibility but is not read by the code.
- `CRON_SECRET` is required by the prediction cron route. When unset, cron requests fail closed.
- `SUPABASE_SERVICE_ROLE_KEY` is server-only and must never be exposed with a `NEXT_PUBLIC_` prefix.
- `TRUST_PROXY_HEADERS` is optional and should only be enabled behind a trusted reverse proxy.

---

## 5. Supabase setup and migrations

The repository includes `supabase/config.toml`, `supabase/migrations/`, `supabase/functions/`, `supabase/seed.sql`, and SQL tests under `supabase/tests/`.

### Remote Supabase project

1. Create or open the Supabase project on the new laptop.
2. Authenticate the Supabase CLI if needed (`supabase login`).
3. Link the project (`supabase link --project-ref <project-ref>`).
4. Review the pending migrations and apply them:

```bash
supabase db push
```

Migrations are ordered from `00001` through `00026`; do not skip or reorder them. The hardening migrations `00023`-`00026` are included.

### Local Supabase stack (optional)

```bash
npm run supabase:start
npm run supabase:reset
```

Use `supabase/seed.sql` only for local/demo data and replace placeholder user IDs as documented in that file. Do not load demo seed data into production.

### SQL tests

The SQL test files under `supabase/tests/` can be run against the local Supabase database with the Supabase CLI or `psql` after the migrations are applied. Review them before running in any shared environment.

---

## 6. Application startup and validation

On the new laptop only:

```bash
npm run dev          # Next.js development server
npm run build        # production build
npm run start        # production server after build
npm run lint
npm run typecheck
npm test             # Vitest unit tests
npm run test:e2e     # Playwright E2E; install browsers first if needed
```

For E2E tests, install browsers on the new laptop only:

```bash
npx playwright install
```

The migration did not run a build, install, or full test suite on the old laptop because of storage limits.

---

## 7. Research pipeline setup and reproduction

All commands below are for the new laptop after activating the Python environment. Run them from the repository root.

### Phase 1 data foundation

```bash
python -m research.data_foundation.run_pipeline
```

This reads `research/data/nyc311/nyc311_raw.json` and writes cleaned CSV/JSON, metadata, and generated documentation under `research/data/nyc311/`. The generated docs are frozen research artifacts; avoid overwriting them unless intentionally regenerating and reviewing the diff.

### Phase 2 spatial analysis

Phase 2 is not invoked by `research/run_all.py`; run it explicitly:

```bash
python -m research.experiments.exp1_spatial_comparison
python -m research.experiments.exp2_parameter_sensitivity
```

Outputs go to `research/results/spatial/` and figures/geospatial files as configured in `research/configs/spatial_config.yaml`.

### Phase 3 temporal analysis

```bash
python -m research.temporal.feasibility_audit
python -m research.experiments.exp3_frequency_vs_recency
python -m research.experiments.exp4_temporal_sensitivity
python -m research.experiments.exp5_duplicate_sensitivity
python -m research.experiments.build_phase3_report
```

Outputs go to `research/results/temporal/feasibility/`, `exp3/`, `exp4/`, and `exp5/`. The report builder writes `research/reports/phase3_experimental_report.md`; use `--output <path>` if you want a temporary reproduction without touching the frozen report.

### Phase 1 benchmark suite (legacy)

```bash
python research/run_all.py --quick --skip-nyc --skip-chicago
```

Omit `--skip-nyc` / `--skip-chicago` only when network fetching is intended and permitted. Full mode can take roughly 10-15 minutes according to `research/README.md`.

### Research tests

```bash
python -m pytest research/tests -q
```

The independent Phase 3 audit records a passing run of 87 tests (with two pre-existing pandas warnings). Tests should be run on the new laptop, not on the old low-disk machine.

### Chennai protocol

`research/reports/chennai_spatial_methodology_protocol.md` is a **PROPOSED** methodology protocol. Do not run Chennai experiments or treat its proposed procedures as executed work. No Chennai data or validation artifacts are present.

---

## 8. Important research artifact locations

| Path | Contents |
|---|---|
| `research/reports/chennai_spatial_methodology_protocol.md` | Chennai frozen methodology protocol (PROPOSED/unvalidated) |
| `research/reports/phase2_independent_methodology_audit.md` | Phase 2 independent methodology audit |
| `research/reports/phase3_feasibility_report.md` | Phase 3 feasibility report |
| `research/reports/phase3_experimental_report.md` | Phase 3 experimental report |
| `research/reports/phase3_independent_audit.md` | Phase 3 independent audit |
| `research/data/nyc311/PROVENANCE.md` | NYC 311 provenance, public-domain licence, and non-transfer disclaimer |
| `research/data/nyc311/DATA_DICTIONARY.md` | Cleaned NYC dataset dictionary |
| `research/data/nyc311/DATA_QUALITY_REPORT.md` | Phase 1 data-quality report |
| `research/data/nyc311/cleaned/` | Cleaned NYC 311 benchmark (`nyc311_cleaned.csv`, `.json`, `metadata.json`) |
| `research/configs/spatial_config.yaml` | Phase 2 spatial configuration |
| `research/results/spatial/` | Phase 2 metrics, CSVs, GeoJSON, and figures |
| `research/results/temporal/feasibility/` | Phase 3 feasibility outputs |
| `research/results/temporal/exp3/` | Phase 3 frequency-vs-recency outputs and per-window scores |
| `research/results/temporal/exp4/` | Phase 3 temporal sensitivity outputs |
| `research/results/temporal/exp5/` | Phase 3 duplicate-sensitivity outputs |
| `docs/review1/implementation_inventory.md` | Review 1 implementation inventory |
| `docs/NEW_LAPTOP_MIGRATION.md` | This migration guide |

Research code lives under `research/data_foundation/`, `research/spatial/`, `research/temporal/`, `research/experiments/`, and `research/tests/`.

---

## 9. Large datasets and separate transfer

All current research data and result artifacts needed by the reports are tracked in Git:

- `research/data/nyc311/cleaned/nyc311_cleaned.csv` (~1.66 MB)
- `research/data/nyc311/cleaned/nyc311_cleaned.json` (~5.23 MB)
- `research/results/` (~110.75 MB total; largest single file ~9.76 MB)

These are below GitHub's per-file limit and are preserved in the repository. No Git LFS configuration was introduced.

The following are **not** research datasets and do not need to be transferred:

- `node_modules/` (~520 MB): regenerate with `npm ci` on the new laptop.
- `.next/` (~717 MB): regenerate with `npm run build` or `npm run dev` on the new laptop.
- Python `__pycache__/` and `.pytest_cache/`: regenerate automatically.
- Old-laptop debug/temp files (`tsconfig.tsbuildinfo`, `tsc_output.txt`, `tsc-out.txt`, `tmp-errors.txt`, `typescript-errors*.txt`, `errors.json`, `tmp.ts`, `extracted-db1.txt`): not needed; regenerate only if debugging.

No large research dataset was excluded from GitHub. If future Chennai data are acquired, do not commit raw or restricted data without checking licence, privacy, and size constraints; document provenance and keep large datasets outside Git unless explicitly approved.

---

## 10. Items intentionally excluded from GitHub

The following are excluded by `.gitignore` or left out of the migration:

- Environment files: `.env`, `.env.local`, `.env.*.local`, and other local environment variants. Recreate from the password manager; never commit real values.
- Dependencies: `node_modules/`, `.pnp`, `.yarn/install-state.gz`.
- Build output and caches: `.next/`, `out/`, `dist/`, `build/`, `.cache/`, `.temp/`, `.tmp/`, `.vercel`.
- TypeScript/build temp files: `*.tsbuildinfo`, `tsc*.txt`, `tsc*.log`, `typescript-errors*.txt`, `tmp*.ts`, `tmp*.txt`, `errors.json`.
- Python caches and environments: `__pycache__/`, `*.pyc`, `.pytest_cache/`, `.venv/`, `venv/`, `env/`.
- Test/coverage output: `coverage/`, `.nyc_output/`, `*.lcov`.
- Logs and OS/editor files: `logs/`, `*.log`, `.DS_Store`, `Thumbs.db`, `.vscode/settings.json`, `.idea/`.
- Supabase local temp/branch state: `supabase/.branches/`, `supabase/.temp/`, `supabase/config.toml.bak`.
- The deleted debug route `src/app/api/debug-db/route.ts` was intentionally removed as part of the application hardening work.

---

## 11. Manual migration steps checklist

1. Clone the repository and check out `main`.
2. Confirm `git log -1 --format=%H` matches the latest commit on `origin/main`.
3. Recreate `.env.local` from the password manager using the variable names in Section 4; do not copy secrets through Git or chat.
4. Install Node dependencies with `npm ci` on the new laptop.
5. Create a Python virtual environment and install `research/requirements.txt` plus `pytest`.
6. Apply Supabase migrations to the new project or start the local stack and reset it.
7. Run lightweight validation: `npm test`, `npm run typecheck`, and `python -m pytest research/tests -q`.
8. Run `npm run dev` and verify the resident, collector, recycler, and admin portals.
9. If research reproduction is needed, run the Phase 1/2/3 commands in Section 7 and review `git diff` so frozen reports/results are not accidentally overwritten.
10. Never commit `.env.local`, API keys, service-role keys, private datasets, or generated build caches.
11. Keep the Chennai protocol in PROPOSED/unvalidated status until Chennai data acquisition and validation are separately approved and executed.

---

## 12. Migration status notes

- The old laptop was critically low on storage; this migration used only Git metadata, existing object storage, and small documentation edits.
- No dependencies were installed, no build was run, and no project files or datasets were deleted on the old laptop.
- The application and research work were preserved in two commits, followed by this documentation commit.
- No `git push --force` was used.
