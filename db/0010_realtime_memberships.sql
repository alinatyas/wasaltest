-- =====================================================================
-- Ensure realtime works for the join flow.
-- Idempotent: each ALTER is wrapped to skip if already in the publication.
-- =====================================================================

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'wasal_memberships'
  ) then
    alter publication supabase_realtime add table public.wasal_memberships;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'wasal_join_requests'
  ) then
    alter publication supabase_realtime add table public.wasal_join_requests;
  end if;
end $$;

-- Verify after running:
--   select tablename from pg_publication_tables
--   where pubname = 'supabase_realtime' order by tablename;
