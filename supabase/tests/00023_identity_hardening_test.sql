-- ============================================================================
-- pgTAP regression tests for 00023_harden_identity_and_profile_authorization
--
-- Run with a local Supabase database:
--   npx supabase start
--   npx supabase test db
--
-- They exercise the real auth.users signup trigger, the profiles RLS policy
-- and the admin neighborhood-assignment function. Everything runs in one
-- transaction and is rolled back.
-- ============================================================================

begin;

create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;

select plan(12);

-- ----------------------------------------------------------------------------
-- Signup role resolution (real handle_new_user trigger)
-- ----------------------------------------------------------------------------
insert into auth.users
  (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data)
values
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'role-admin@test.local', '{}'::jsonb,
   '{"role":"admin"}'::jsonb),
  ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'role-resident@test.local', '{}'::jsonb,
   '{"role":"resident"}'::jsonb),
  ('00000000-0000-0000-0000-000000000103', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'role-collector@test.local', '{}'::jsonb,
   '{"role":"collector"}'::jsonb),
  ('00000000-0000-0000-0000-000000000104', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'role-invalid@test.local', '{}'::jsonb,
   '{"role":"superuser"}'::jsonb),
  ('00000000-0000-0000-0000-000000000105', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'role-missing@test.local', '{}'::jsonb,
   '{}'::jsonb),
  ('00000000-0000-0000-0000-000000000106', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'role-recycler@test.local', '{}'::jsonb,
   '{"role":"recycler"}'::jsonb);

select is(
  (select role::text from public.profiles where id = '00000000-0000-0000-0000-000000000101'),
  'resident',
  'admin metadata cannot create an administrator'
);

select is(
  (select role::text from public.profiles where id = '00000000-0000-0000-0000-000000000102'),
  'resident',
  'resident metadata is preserved'
);

select is(
  (select role::text from public.profiles where id = '00000000-0000-0000-0000-000000000103'),
  'collector',
  'collector metadata is preserved'
);

select is(
  (select role::text from public.profiles where id = '00000000-0000-0000-0000-000000000106'),
  'recycler',
  'recycler metadata is preserved'
);

select is(
  (select role::text from public.profiles where id = '00000000-0000-0000-0000-000000000104'),
  'resident',
  'invalid role metadata falls back to resident'
);

select is(
  (select role::text from public.profiles where id = '00000000-0000-0000-0000-000000000105'),
  'resident',
  'missing role metadata falls back to resident'
);

-- ----------------------------------------------------------------------------
-- Neighborhood fixture
-- ----------------------------------------------------------------------------
insert into public.neighborhoods (id, name, slug, city, state)
values (
  '00000000-0000-0000-0000-000000000201',
  'Hardening Test Neighborhood',
  'hardening-test-neighborhood',
  'Bangalore',
  'Karnataka'
);

-- ----------------------------------------------------------------------------
-- Normal resident: cannot change neighborhood, but can edit display name
-- ----------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object(
    'sub', '00000000-0000-0000-0000-000000000102',
    'role', 'authenticated'
  )::text,
  true
);

set local role authenticated;

select throws_ok(
  $$
    update public.profiles
    set neighborhood_id = '00000000-0000-0000-0000-000000000201'
    where id = '00000000-0000-0000-0000-000000000102'
  $$,
  '42501',
  null,
  'normal user cannot change their own neighborhood'
);

select lives_ok(
  $$
    update public.profiles
    set full_name = 'Updated Resident'
    where id = '00000000-0000-0000-0000-000000000102'
  $$,
  'normal user can update editable profile fields'
);

select is(
  (select full_name from public.profiles where id = '00000000-0000-0000-0000-000000000102'),
  'Updated Resident',
  'display name update persisted'
);

select throws_ok(
  $$
    select public.admin_set_user_neighborhood(
      '00000000-0000-0000-0000-000000000102',
      '00000000-0000-0000-0000-000000000201'
    )
  $$,
  '42501',
  null,
  'non-admin cannot assign a neighborhood'
);

reset role;

-- ----------------------------------------------------------------------------
-- Trusted administrator: may assign a neighborhood
-- ----------------------------------------------------------------------------
update public.profiles
set role = 'admin',
    neighborhood_id = '00000000-0000-0000-0000-000000000201'
where id = '00000000-0000-0000-0000-000000000101';

select set_config(
  'request.jwt.claims',
  json_build_object(
    'sub', '00000000-0000-0000-0000-000000000101',
    'role', 'authenticated'
  )::text,
  true
);

set local role authenticated;

select lives_ok(
  $$
    select public.admin_set_user_neighborhood(
      '00000000-0000-0000-0000-000000000102',
      '00000000-0000-0000-0000-000000000201'
    )
  $$,
  'administrator can assign a neighborhood'
);

reset role;

select is(
  (select neighborhood_id from public.profiles where id = '00000000-0000-0000-0000-000000000102'),
  '00000000-0000-0000-0000-000000000201'::uuid,
  'administrator neighborhood assignment persisted'
);

select * from finish();

rollback;
