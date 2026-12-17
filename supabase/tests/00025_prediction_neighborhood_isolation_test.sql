-- ============================================================================
-- pgTAP regression tests for 00025_prediction_neighborhood_isolation
--
-- Run against a local Supabase database:
--   npx supabase start
--   npx supabase test db
--
-- Everything runs in one transaction and is rolled back. These tests exercise
-- real PostgreSQL RLS, the verified backfill statement, and real privileges.
-- They are written and type-reviewed but were not executed in this environment
-- (no Docker/psql/local PostgreSQL available).
-- ============================================================================

begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(22);

-- ----------------------------------------------------------------------------
-- Fixtures
-- ----------------------------------------------------------------------------
insert into public.neighborhoods (id, name, slug)
values
  ('00000000-0000-0000-0000-000000000501', 'Ward A', 'p04-ward-a'),
  ('00000000-0000-0000-0000-000000000502', 'Ward B', 'p04-ward-b')
on conflict (id) do nothing;

insert into auth.users
  (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-000000000511',
   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'p04-resident@test.local', '{}'::jsonb, '{"role":"resident"}'::jsonb),
  ('00000000-0000-0000-0000-000000000512',
   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'p04-collector-a@test.local', '{}'::jsonb, '{"role":"collector"}'::jsonb),
  ('00000000-0000-0000-0000-000000000513',
   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'p04-collector-b@test.local', '{}'::jsonb, '{"role":"collector"}'::jsonb),
  ('00000000-0000-0000-0000-000000000514',
   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'p04-admin@test.local', '{}'::jsonb, '{"role":"collector"}'::jsonb),
  ('00000000-0000-0000-0000-000000000515',
   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'p04-inactive@test.local', '{}'::jsonb, '{"role":"collector"}'::jsonb),
  ('00000000-0000-0000-0000-000000000516',
   '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   'p04-no-ward@test.local', '{}'::jsonb, '{"role":"collector"}'::jsonb);

update public.profiles
   set neighborhood_id = '00000000-0000-0000-0000-000000000501'
 where id in (
   '00000000-0000-0000-0000-000000000511',
   '00000000-0000-0000-0000-000000000512',
   '00000000-0000-0000-0000-000000000515'
 );

update public.profiles
   set neighborhood_id = '00000000-0000-0000-0000-000000000502'
 where id = '00000000-0000-0000-0000-000000000513';

update public.profiles
   set role = 'admin'
 where id = '00000000-0000-0000-0000-000000000514';

update public.profiles
   set is_active = false
 where id = '00000000-0000-0000-0000-000000000515';

-- Verified relationship source: a real ward-A report.
insert into public.waste_reports
  (id, user_id, neighborhood_id, status, photo_url, latitude, longitude)
values
  ('00000000-0000-0000-0000-000000000521',
   '00000000-0000-0000-0000-000000000511',
   '00000000-0000-0000-0000-000000000501',
   'pending', 'https://example.test/p04-a.jpg', 12.9000, 77.6000);

-- Predictions: three in ward A (one matched), one in ward B, one unmapped.
insert into public.predicted_reports
  (id, predicted_category, base_confidence, final_weight,
   latitude, longitude, target_date, status, neighborhood_id,
   matched_report_id)
values
  ('00000000-0000-0000-0000-000000000531', 'plastic', 0.80, 0.80,
   12.9000, 77.6000, now(), 'active',
   '00000000-0000-0000-0000-000000000501', null),
  ('00000000-0000-0000-0000-000000000532', 'metal', 0.70, 0.70,
   12.9010, 77.6010, now(), 'active',
   '00000000-0000-0000-0000-000000000501', null),
  ('00000000-0000-0000-0000-000000000533', 'glass', 0.60, 0.60,
   12.9020, 77.6020, now(), 'active',
   '00000000-0000-0000-0000-000000000502', null),
  ('00000000-0000-0000-0000-000000000534', 'paper', 0.65, 0.65,
   12.9030, 77.6030, now(), 'active',
   null, null),
  ('00000000-0000-0000-0000-000000000535', 'organic', 0.75, 0.75,
   12.9040, 77.6040, now(), 'active',
   null, '00000000-0000-0000-0000-000000000521');

-- Simulate the migration's verified backfill statement.
update public.predicted_reports as prediction
   set neighborhood_id = report.neighborhood_id
  from public.waste_reports as report
 where prediction.neighborhood_id is null
   and prediction.matched_report_id is not null
   and report.id = prediction.matched_report_id
   and report.neighborhood_id is not null;

-- ----------------------------------------------------------------------------
-- Schema and policy surface
-- ----------------------------------------------------------------------------
select has_column(
  'public', 'predicted_reports', 'neighborhood_id',
  'predicted_reports has a neighborhood ownership column'
);

select has_index(
  'public', 'predicted_reports',
  'idx_predicted_reports_neighborhood_status',
  array['neighborhood_id', 'status'],
  'predictions are indexed by neighborhood and status'
);

select is(
  (select count(*)::int
     from pg_policies
    where schemaname = 'public'
      and tablename = 'predicted_reports'
      and cmd = 'SELECT'),
  1,
  'exactly one SELECT policy remains on predicted_reports'
);

select is(
  (select count(*)::int
     from pg_policies
    where schemaname = 'public'
      and tablename = 'predicted_reports'
      and qual = 'true'),
  0,
  'no predicted_reports policy uses USING (true)'
);

select ok(
  has_table_privilege('authenticated', 'public.predicted_reports', 'SELECT'),
  'authenticated keeps SELECT on predicted_reports'
);

select ok(
  not has_table_privilege('anon', 'public.predicted_reports', 'SELECT'),
  'anon has no SELECT on predicted_reports'
);

-- ----------------------------------------------------------------------------
-- Verified backfill vs unmapped rows
-- ----------------------------------------------------------------------------
select is(
  (select neighborhood_id
     from public.predicted_reports
    where id = '00000000-0000-0000-0000-000000000535'),
  '00000000-0000-0000-0000-000000000501'::uuid,
  'matched_report_id backfills the report neighborhood'
);

select is(
  (select neighborhood_id
     from public.predicted_reports
    where id = '00000000-0000-0000-0000-000000000534'),
  null::uuid,
  'an unmatched prediction stays unmapped (no coordinate inference)'
);

-- ----------------------------------------------------------------------------
-- RLS behaviour
-- ----------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000511', 'role', 'authenticated')::text,
  true
);
set local role authenticated;
select is(
  (select count(*)::int from public.predicted_reports),
  0,
  'a resident cannot read predictions'
);
reset role;

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000512', 'role', 'authenticated')::text,
  true
);
set local role authenticated;
select is(
  (select count(*)::int from public.predicted_reports),
  3,
  'ward-A collector reads only ward-A predictions'
);
select is(
  (select count(*)::int
     from public.predicted_reports
    where id in (
      '00000000-0000-0000-0000-000000000533',
      '00000000-0000-0000-0000-000000000534'
    )),
  0,
  'ward-A collector cannot read ward-B or unmapped predictions'
);
reset role;

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000513', 'role', 'authenticated')::text,
  true
);
set local role authenticated;
select is(
  (select count(*)::int from public.predicted_reports),
  1,
  'ward-B collector reads only ward-B predictions'
);
reset role;

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000514', 'role', 'authenticated')::text,
  true
);
set local role authenticated;
select is(
  (select count(*)::int from public.predicted_reports),
  5,
  'an active admin retains global visibility (including unmapped rows)'
);
reset role;

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000515', 'role', 'authenticated')::text,
  true
);
set local role authenticated;
select is(
  (select count(*)::int from public.predicted_reports),
  0,
  'an inactive collector cannot read predictions'
);
reset role;

select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000516', 'role', 'authenticated')::text,
  true
);
set local role authenticated;
select is(
  (select count(*)::int from public.predicted_reports),
  0,
  'a collector with no neighborhood fails closed'
);
reset role;

set local role service_role;
select is(
  (select count(*)::int from public.predicted_reports),
  5,
  'service_role reads every prediction'
);
reset role;

-- ----------------------------------------------------------------------------
-- Writes: authenticated denied, service_role allowed
-- ----------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000512', 'role', 'authenticated')::text,
  true
);
set local role authenticated;

select throws_ok(
  $$ insert into public.predicted_reports
       (predicted_category, base_confidence, final_weight,
        latitude, longitude, target_date, neighborhood_id)
     values ('metal', 0.50, 0.50, 1.0, 1.0, now(),
             '00000000-0000-0000-0000-000000000501') $$,
  '42501', null,
  'authenticated cannot INSERT predictions'
);

select throws_ok(
  $$ update public.predicted_reports
        set neighborhood_id = '00000000-0000-0000-0000-000000000502'
      where id = '00000000-0000-0000-0000-000000000533' $$,
  '42501', null,
  'authenticated cannot UPDATE predictions'
);

select throws_ok(
  $$ delete from public.predicted_reports
      where id = '00000000-0000-0000-0000-000000000533' $$,
  '42501', null,
  'authenticated cannot DELETE predictions'
);

reset role;

set local role service_role;
select lives_ok(
  $$ insert into public.predicted_reports
       (id, predicted_category, base_confidence, final_weight,
        latitude, longitude, target_date, neighborhood_id)
     values ('00000000-0000-0000-0000-000000000536',
             'glass', 0.70, 0.70, 2.0, 2.0, now(),
             '00000000-0000-0000-0000-000000000501') $$,
  'the trusted service-role workflow can write predictions'
);
reset role;

-- ----------------------------------------------------------------------------
-- P0.3 protections still hold
-- ----------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object('sub', '00000000-0000-0000-0000-000000000512', 'role', 'authenticated')::text,
  true
);
set local role authenticated;
select throws_ok(
  $$ select * from public.location_weights $$,
  '42501', null,
  'authenticated still cannot read location_weights'
);
reset role;

set local role service_role;
select lives_ok(
  $$ update public.location_weights set weight_multiplier = 1.0 $$,
  'service_role still manages location_weights'
);
reset role;

select * from finish();

rollback;
