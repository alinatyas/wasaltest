-- =====================================================================
-- Remove the 5 AL Noor demo members seeded by db/seed_al_noor_members.sql
-- Run this BEFORE going to production. Safe to re-run.
--
-- The seed inserts real auth.users rows (with random hashed passwords so
-- they can't log in). They are NOT bugs — they are intentional directory
-- fixtures for demos. This script removes them cleanly.
-- =====================================================================

do $$
declare
  v_ids uuid[] := array[
    'a1111111-1111-1111-1111-111111111111',
    'a2222222-2222-2222-2222-222222222222',
    'a3333333-3333-3333-3333-333333333333',
    'a4444444-4444-4444-4444-444444444444',
    'a5555555-5555-5555-5555-555555555555'
  ]::uuid[];
begin
  -- ON DELETE CASCADE on auth.users will remove profiles + memberships + DMs.
  delete from auth.users where id = any(v_ids);
  raise notice 'Removed % demo users (and cascaded their profiles/memberships).', array_length(v_ids, 1);
end $$;
