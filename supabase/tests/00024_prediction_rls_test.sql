-- ============================================================================
-- pgTAP regression tests for 00024_harden_prediction_rls
--
-- Run against a local Supabase database:
--   npx supabase start
--   npx supabase test db
--
-- Everything runs in one transaction and is rolled back. These tests exercise
-- real PostgreSQL RLS and real table privileges; they are not mocked.
-- ============================================================================

begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(24);

-- ----------------------------------------------------------------------------
-- Fixtures: users -> profiles via the real handle_new_user trigger
-- ----------------------------------------------------------------------------
insert into auth.users
  (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-000000000201',
   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'rls-resident@test.local', '{}'::jsonb, '{"role":"resident"}'::jsonb),
  ('00000000-0000-0000-0000-000000000202',
   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'rls-collector@test.local', '{}'::jsonb, '{"role":"collector"}'::jsonb),
  ('00000000-0000-0000-0000-000000000203',
   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'rls-admin@test.local', '{}'::jsonb, '{"role":"collector"}'::jsonb),
  ('00000000-0000-0000-0000-000000000204',
   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'rls-inactive-collector@test.local', '{}'::jsonb, '{"role":"collector"}'::jsonb);

-- Promote one profile to admin and deactivate another (database-owned fields).
update public.profiles
   set role = 'admin'
 where id = '00000000-0000-0000-0000-000000000203';

update public.profiles
   set is_active = false
 where id = '00000000-0000-0000-0000-000000000204';

-- P0.4 scopes collector reads to their own neighborhood, so the positive
-- collector assertion needs a real neighborhood on both the profile and the
-- seeded prediction. This keeps the P0.3 "active staff can read" guarantee
-- meaningful under the tightened policy.
insert into public.neighborhoods (id, name, slug)
values ('00000000-0000-0000-0000-000000000401', 'RLS Test Ward', 'rls-test-ward')
on conflict (id) do nothing;

update public.profiles
   set neighborhood_id = '00000000-0000-0000-0000-000000000401'
 where id = '00000000-0000-0000-0000-000000000202';

-- Seed one prediction and one location weight as the migration runner.
insert into public.predicted_reports
  (id, predicted_category, base_confidence, final_weight,
   latitude, longitude, target_date, status, neighborhood_id)
values
  ('00000000-0000-0000-0000-000000000301', 'plastic', 0.80, 0.80,
   12.9716, 77.5946, now(), 'active',
   '00000000-0000-0000-0000-000000000401');

insert into public.location_weights (lat_grid, lng_grid, geohash)
values (12.9716, 77.5946, 'rls-test-1');

-- ----------------------------------------------------------------------------
-- Policy surface: every permissive policy is gone, one scoped read remains
-- ----------------------------------------------------------------------------
select is(
  (select count(*)::int
     from pg_policies
    where schemaname = 'public'
      and tablename = 'predicted_reports'
      and policyname in (
        'Allow read access to all users',
        'Allow updates from authorized users',
        'Allow all access to service role',
        'predicted_reports_select_authenticated'
      )),
  0,
  'permissive predicted_reports policies are removed'
);

select is(
  (select count(*)::int
     from pg_policies
    where schemaname = 'public'
      and tablename = 'predicted_reports'
      and policyname = 'predicted_reports_select_active_staff'
      and cmd = 'SELECT'),
  1,
  'the scoped predicted_reports SELECT policy exists'
);

select is(
  (select count(*)::int
     from pg_policies
    where schemaname = 'public'
      and tablename = 'predicted_reports'
      and cmd in ('INSERT', 'UPDATE', 'DELETE', 'ALL')),
  0,
  'predicted_reports has no authenticated write policy'
);

select is(
  (select count(*)::int
     from pg_policies
    where schemaname = 'public'
      and tablename = 'location_weights'
      and policyname in (
        'Allow read access to all users',
        'Allow all access to service role',
        'location_weights_select_authenticated'
      )),
  0,
  'permissive location_weights policies are removed'
);

select is(
  (select count(*)::int
     from pg_policies
    where schemaname = 'public'
      and tablename = 'location_weights'),
  0,
  'location_weights has no policy (service-role only)'
);

-- ----------------------------------------------------------------------------
-- Table privileges (RLS does not grant them)
-- ----------------------------------------------------------------------------
select ok(
  has_table_privilege('authenticated', 'public.predicted_reports', 'SELECT'),
  'authenticated keeps SELECT on predicted_reports for the collector map'
);

select ok(
  not has_table_privilege('authenticated', 'public.predicted_reports', 'INSERT'),
  'authenticated cannot INSERT predicted_reports'
);

select ok(
  not has_table_privilege('authenticated', 'public.predicted_reports', 'UPDATE'),
  'authenticated cannot UPDATE predicted_reports'
);

select ok(
  not has_table_privilege('authenticated', 'public.predicted_reports', 'DELETE'),
  'authenticated cannot DELETE predicted_reports'
);

select ok(
  not has_table_privilege('anon', 'public.predicted_reports', 'SELECT'),
  'anon has no SELECT on predicted_reports'
);

select ok(
  has_table_privilege('service_role', 'public.predicted_reports', 'SELECT'),
  'service_role can SELECT predicted_reports'
);

select ok(
  has_table_privilege('service_role', 'public.predicted_reports', 'INSERT'),
  'service_role can INSERT predicted_reports'
);

select ok(
  not has_table_privilege('authenticated', 'public.location_weights', 'SELECT'),
  'authenticated cannot SELECT location_weights'
);

select ok(
  has_table_privilege('service_role', 'public.location_weights', 'UPDATE'),
  'service_role can UPDATE location_weights'
);

-- ----------------------------------------------------------------------------
-- Behaviour: SELECT is scoped to active collector/admin
-- ----------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000201', 'role', 'authenticated')::text,
  true
);
set local role authenticated;
select is(
  (select count(*)::int from public.predicted_reports),
  0,
  'a resident cannot read predicted_reports'
);
reset role;

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000202', 'role', 'authenticated')::text,
  true
);
set local role authenticated;
select is(
  (select count(*)::int from public.predicted_reports),
  1,
  'an active collector can read predicted_reports'
);
reset role;

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000203', 'role', 'authenticated')::text,
  true
);
set local role authenticated;
select is(
  (select count(*)::int from public.predicted_reports),
  1,
  'an active admin can read predicted_reports'
);
reset role;

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000204', 'role', 'authenticated')::text,
  true
);
set local role authenticated;
select is(
  (select count(*)::int from public.predicted_reports),
  0,
  'an inactive collector cannot read predicted_reports'
);
reset role;

-- ----------------------------------------------------------------------------
-- Behaviour: authenticated writes are denied, service_role writes succeed
-- ----------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000202', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

select throws_ok(
  $$ insert into public.predicted_reports
       (predicted_category, base_confidence, final_weight,
        latitude, longitude, target_date)
     values ('metal', 0.50, 0.50, 1.0, 1.0, now()) $$,
  '42501',
  null,
  'authenticated cannot INSERT predicted_reports'
);

select throws_ok(
  $$ update public.predicted_reports
        set status = 'missed'
      where id = '00000000-0000-0000-0000-000000000301' $$,
  '42501',
  null,
  'authenticated cannot UPDATE predicted_reports'
);

select throws_ok(
  $$ delete from public.predicted_reports
      where id = '00000000-0000-0000-0000-000000000301' $$,
  '42501',
  null,
  'authenticated cannot DELETE predicted_reports'
);

reset role;

set local role service_role;
select lives_ok(
  $$ insert into public.predicted_reports
       (id, predicted_category, base_confidence, final_weight,
        latitude, longitude, target_date)
     values ('00000000-0000-0000-0000-000000000302',
             'glass', 0.70, 0.70, 2.0, 2.0, now()) $$,
  'the trusted service-role workflow can INSERT predicted_reports'
);
reset role;

-- ----------------------------------------------------------------------------
-- location_weights: authenticated denied, service_role allowed
-- ----------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000202', 'role', 'authenticated')::text,
  true
);
set local role authenticated;
select throws_ok(
  $$ select * from public.location_weights $$,
  '42501',
  null,
  'authenticated cannot read location_weights'
);
reset role;

set local role service_role;
select lives_ok(
  $$ insert into public.location_weights (lat_grid, lng_grid, geohash)
     values (1.0, 2.0, 'rls-test-2') $$,
  'the trusted service-role workflow can write location_weights'
);
reset role;

select * from finish();

rollback;
