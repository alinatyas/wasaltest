-- =====================================================================
-- Migration 0018 — Community Chat: group conversations, moderation,
-- message reports, quiet alerts. Direct messages (1:1) are UNCHANGED.
-- Idempotent: safe to re-run.
-- =====================================================================

-- ---------- Enums ----------------------------------------------------
do $$ begin
  create type group_message_status as enum ('visible', 'deleted_by_admin', 'deleted_by_author');
exception when duplicate_object then null; end $$;

do $$ begin
  create type message_report_status as enum ('pending', 'reviewed', 'dismissed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type moderation_alert_type as enum ('volume_spike', 'message_report');
exception when duplicate_object then null; end $$;

do $$ begin
  create type moderation_alert_status as enum ('open', 'acknowledged', 'dismissed');
exception when duplicate_object then null; end $$;

-- ---------- Tables ---------------------------------------------------
create table if not exists public.group_conversations (
  id          uuid primary key default gen_random_uuid(),
  wasal_id    uuid not null references public.wasals(id) on delete cascade,
  title       text not null,
  topic       text,
  created_by  uuid not null references auth.users(id) on delete cascade,
  is_locked   boolean not null default false,
  locked_at   timestamptz,
  locked_by   uuid references auth.users(id),
  created_at  timestamptz not null default now()
);
create index if not exists group_conv_wasal_idx
  on public.group_conversations (wasal_id, created_at desc);

create table if not exists public.group_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.group_conversations(id) on delete cascade,
  sender_id       uuid not null references auth.users(id) on delete cascade,
  body            text not null,
  status          group_message_status not null default 'visible',
  deleted_by      uuid references auth.users(id),
  deleted_at      timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists group_msg_conv_idx
  on public.group_messages (conversation_id, created_at);

create table if not exists public.message_reports (
  id                 uuid primary key default gen_random_uuid(),
  message_id         uuid not null references public.group_messages(id) on delete cascade,
  conversation_id    uuid not null references public.group_conversations(id) on delete cascade,
  wasal_id           uuid not null references public.wasals(id) on delete cascade,
  reported_by        uuid not null references auth.users(id) on delete cascade,
  reason             text,
  status             message_report_status not null default 'pending',
  reviewed_by        uuid references auth.users(id),
  reviewed_at        timestamptz,
  created_at         timestamptz not null default now(),
  unique (message_id, reported_by)
);
create index if not exists msg_reports_wasal_idx
  on public.message_reports (wasal_id, status, created_at desc);

create table if not exists public.moderation_alerts (
  id                 uuid primary key default gen_random_uuid(),
  wasal_id           uuid not null references public.wasals(id) on delete cascade,
  conversation_id    uuid references public.group_conversations(id) on delete cascade,
  related_message_id uuid references public.group_messages(id) on delete set null,
  related_report_id  uuid references public.message_reports(id) on delete set null,
  alert_type         moderation_alert_type not null,
  status             moderation_alert_status not null default 'open',
  details            jsonb,
  created_at         timestamptz not null default now(),
  acknowledged_by    uuid references auth.users(id),
  acknowledged_at    timestamptz
);
create index if not exists mod_alerts_wasal_idx
  on public.moderation_alerts (wasal_id, status, created_at desc);

-- ---------- RLS ------------------------------------------------------
alter table public.group_conversations enable row level security;
alter table public.group_messages      enable row level security;
alter table public.message_reports     enable row level security;
alter table public.moderation_alerts   enable row level security;

-- group_conversations: any approved Wasal member can read; only admins write.
drop policy if exists gc_select_member on public.group_conversations;
create policy gc_select_member on public.group_conversations
  for select to authenticated
  using (public.is_wasal_member(wasal_id, auth.uid()));

drop policy if exists gc_insert_admin on public.group_conversations;
create policy gc_insert_admin on public.group_conversations
  for insert to authenticated
  with check (
    public.is_wasal_admin(wasal_id, auth.uid())
    and created_by = auth.uid()
  );

drop policy if exists gc_update_admin on public.group_conversations;
create policy gc_update_admin on public.group_conversations
  for update to authenticated
  using (public.is_wasal_admin(wasal_id, auth.uid()));

drop policy if exists gc_delete_admin on public.group_conversations;
create policy gc_delete_admin on public.group_conversations
  for delete to authenticated
  using (public.is_wasal_admin(wasal_id, auth.uid()));

-- group_messages
-- read: any approved member of the parent wasal
drop policy if exists gm_select_member on public.group_messages;
create policy gm_select_member on public.group_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.group_conversations gc
      where gc.id = group_messages.conversation_id
        and public.is_wasal_member(gc.wasal_id, auth.uid())
    )
  );

-- insert: own message + member + chat not locked (admins can post even when locked)
drop policy if exists gm_insert_member on public.group_messages;
create policy gm_insert_member on public.group_messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.group_conversations gc
      where gc.id = group_messages.conversation_id
        and public.is_wasal_member(gc.wasal_id, auth.uid())
        and (gc.is_locked = false or public.is_wasal_admin(gc.wasal_id, auth.uid()))
    )
  );

-- update: only admins (used by the soft-delete RPC). Authors do not edit in MVP.
drop policy if exists gm_update_admin on public.group_messages;
create policy gm_update_admin on public.group_messages
  for update to authenticated
  using (
    exists (
      select 1 from public.group_conversations gc
      where gc.id = group_messages.conversation_id
        and public.is_wasal_admin(gc.wasal_id, auth.uid())
    )
  );

-- message_reports: reporter can insert + see own; admins see all in their wasal
drop policy if exists mr_insert_self on public.message_reports;
create policy mr_insert_self on public.message_reports
  for insert to authenticated
  with check (
    reported_by = auth.uid()
    and public.is_wasal_member(wasal_id, auth.uid())
  );

drop policy if exists mr_select_self_or_admin on public.message_reports;
create policy mr_select_self_or_admin on public.message_reports
  for select to authenticated
  using (
    reported_by = auth.uid()
    or public.is_wasal_admin(wasal_id, auth.uid())
  );

drop policy if exists mr_update_admin on public.message_reports;
create policy mr_update_admin on public.message_reports
  for update to authenticated
  using (public.is_wasal_admin(wasal_id, auth.uid()));

-- moderation_alerts: admins only
drop policy if exists ma_select_admin on public.moderation_alerts;
create policy ma_select_admin on public.moderation_alerts
  for select to authenticated
  using (public.is_wasal_admin(wasal_id, auth.uid()));

drop policy if exists ma_update_admin on public.moderation_alerts;
create policy ma_update_admin on public.moderation_alerts
  for update to authenticated
  using (public.is_wasal_admin(wasal_id, auth.uid()));

-- (No insert policy — alerts are created by SECURITY DEFINER triggers/RPCs only.)

-- ---------- Volume-spike detection ----------------------------------
-- After every insert we count messages in the conversation in the last
-- 5 minutes; if > 30 and there is no open volume_spike alert for that
-- conversation in the last hour, we open one. Threshold-based, simple.
create or replace function public.handle_group_message_volume()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  recent_count int;
  existing     uuid;
  _wasal_id    uuid;
begin
  select wasal_id into _wasal_id
  from public.group_conversations
  where id = new.conversation_id;

  select count(*) into recent_count
  from public.group_messages
  where conversation_id = new.conversation_id
    and created_at > now() - interval '5 minutes';

  if recent_count > 30 then
    select id into existing
    from public.moderation_alerts
    where conversation_id = new.conversation_id
      and alert_type = 'volume_spike'
      and status = 'open'
      and created_at > now() - interval '1 hour'
    limit 1;

    if existing is null then
      insert into public.moderation_alerts
        (wasal_id, conversation_id, alert_type, details)
      values (
        _wasal_id,
        new.conversation_id,
        'volume_spike',
        jsonb_build_object('messages_5m', recent_count)
      );
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_group_msg_volume on public.group_messages;
create trigger trg_group_msg_volume
  after insert on public.group_messages
  for each row execute function public.handle_group_message_volume();

-- ---------- Report → alert wire-up -----------------------------------
create or replace function public.handle_message_report_inserted()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.moderation_alerts
    (wasal_id, conversation_id, related_message_id, related_report_id, alert_type, details)
  values (
    new.wasal_id,
    new.conversation_id,
    new.message_id,
    new.id,
    'message_report',
    jsonb_build_object('reason', coalesce(new.reason, ''))
  );
  return new;
end $$;

drop trigger if exists trg_message_report_inserted on public.message_reports;
create trigger trg_message_report_inserted
  after insert on public.message_reports
  for each row execute function public.handle_message_report_inserted();

-- ---------- RPCs -----------------------------------------------------

-- Soft-delete a group message (admins only). Replaces the body in place
-- and flips status so UI can render a "removed by admin" placeholder.
create or replace function public.delete_group_message(_message_id uuid, _reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  _wasal_id uuid;
begin
  select gc.wasal_id into _wasal_id
  from public.group_messages gm
  join public.group_conversations gc on gc.id = gm.conversation_id
  where gm.id = _message_id;

  if _wasal_id is null then
    raise exception 'Message not found';
  end if;
  if not public.is_wasal_admin(_wasal_id, auth.uid()) then
    raise exception 'Only admins can delete group messages';
  end if;

  update public.group_messages
  set status     = 'deleted_by_admin',
      deleted_by = auth.uid(),
      deleted_at = now(),
      body       = '[Message removed by admin]'
  where id = _message_id;
end $$;

-- Lock / unlock a group conversation (admins only).
create or replace function public.set_group_lock(_conv_id uuid, _locked boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  _wasal_id uuid;
begin
  select wasal_id into _wasal_id
  from public.group_conversations
  where id = _conv_id;

  if _wasal_id is null then raise exception 'Conversation not found'; end if;
  if not public.is_wasal_admin(_wasal_id, auth.uid()) then
    raise exception 'Only admins can lock conversations';
  end if;

  update public.group_conversations
  set is_locked = _locked,
      locked_at = case when _locked then now() else null end,
      locked_by = case when _locked then auth.uid() else null end
  where id = _conv_id;
end $$;

-- Acknowledge / dismiss alerts.
create or replace function public.set_alert_status(_alert_id uuid, _status moderation_alert_status)
returns void language plpgsql security definer set search_path = public as $$
declare
  _wasal_id uuid;
begin
  select wasal_id into _wasal_id from public.moderation_alerts where id = _alert_id;
  if _wasal_id is null then raise exception 'Alert not found'; end if;
  if not public.is_wasal_admin(_wasal_id, auth.uid()) then
    raise exception 'Only admins can update alerts';
  end if;

  update public.moderation_alerts
  set status          = _status,
      acknowledged_by = case when _status <> 'open' then auth.uid() else null end,
      acknowledged_at = case when _status <> 'open' then now() else null end
  where id = _alert_id;
end $$;

-- ---------- Realtime -------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.group_messages;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.group_conversations;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.moderation_alerts;
exception when duplicate_object then null; end $$;

notify pgrst, 'reload schema';
