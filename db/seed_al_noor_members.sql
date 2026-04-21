-- =====================================================================
-- Seed: insert demo members into "AL Noor community" Wasal
-- Run in the Supabase SQL Editor.
-- Safe to re-run: uses ON CONFLICT DO NOTHING everywhere.
--
-- What this does:
--   1. Looks up the AL Noor wasal id by name.
--   2. Creates 5 demo auth.users (so profiles FK is satisfied).
--   3. Creates a public.profiles row for each (with skills, bio,
--      approximate location, visibility).
--   4. Inserts approved wasal_memberships linking each user to AL Noor.
--
-- Centered roughly around AL Noor (Nuaija, Doha) so they appear nearby.
-- =====================================================================

do $$
declare
  v_wasal_id uuid;
  v_users    jsonb := '[
    {
      "id":"a1111111-1111-1111-1111-111111111111",
      "email":"omar.demo@wasal.test",
      "name":"Omar Al-Mansouri",
      "type":"individual",
      "street":"Al Mughira St",
      "zone":"Nuaija",
      "skills":["Plumbing","Electrical"],
      "bio":"Available evenings for quick home repairs. Happy to help neighbors.",
      "lat":25.254, "lng":51.511, "visible":true
    },
    {
      "id":"a2222222-2222-2222-2222-222222222222",
      "email":"fatima.demo@wasal.test",
      "name":"Fatima Hassan",
      "type":"family",
      "street":"Block 12",
      "zone":"Nuaija",
      "skills":["Quran Teacher","Arabic Teacher","Tutoring"],
      "bio":"Teaching Quran and Arabic to kids on weekends.",
      "lat":25.255, "lng":51.512, "visible":true
    },
    {
      "id":"a3333333-3333-3333-3333-333333333333",
      "email":"yusuf.demo@wasal.test",
      "name":"Yusuf Ibrahim",
      "type":"individual",
      "street":"Street 230",
      "zone":"Nuaija",
      "skills":["IT Support","Web Development"],
      "bio":"Can help with laptops, wifi, and small business websites.",
      "lat":25.252, "lng":51.510, "visible":false
    },
    {
      "id":"a4444444-4444-4444-4444-444444444444",
      "email":"aisha.demo@wasal.test",
      "name":"Aisha Al-Kuwari",
      "type":"family",
      "street":"Al Mughira St",
      "zone":"Nuaija",
      "skills":["Cooking","Childcare"],
      "bio":"Home-cooked meals for new mothers and elderly neighbors.",
      "lat":25.253, "lng":51.513, "visible":true
    },
    {
      "id":"a5555555-5555-5555-5555-555555555555",
      "email":"khalid.demo@wasal.test",
      "name":"Khalid Rahman",
      "type":"individual",
      "street":"Block 7",
      "zone":"Nuaija",
      "skills":["Medical","Mental Health"],
      "bio":"GP — happy to give friendly health advice over coffee.",
      "lat":25.256, "lng":51.509, "visible":true
    }
  ]'::jsonb;
  v_user jsonb;
begin
  -- 1) Find AL Noor wasal
  select id into v_wasal_id
  from public.wasals
  where name ilike 'AL Noor community%'
  order by created_at asc
  limit 1;

  if v_wasal_id is null then
    raise exception 'AL Noor community wasal not found';
  end if;

  -- 2-4) For each demo user: create auth.users → profile → membership
  for v_user in select * from jsonb_array_elements(v_users) loop
    -- auth.users (minimal valid row; password is a random hash, login disabled)
    insert into auth.users (
      id, instance_id, aud, role, email,
      encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    ) values (
      (v_user->>'id')::uuid,
      '00000000-0000-0000-0000-000000000000',
      'authenticated','authenticated',
      v_user->>'email',
      crypt(gen_random_uuid()::text, gen_salt('bf')),
      now(),
      jsonb_build_object('provider','email','providers',jsonb_build_array('email')),
      jsonb_build_object('email', v_user->>'email','seed',true),
      now(), now()
    )
    on conflict (id) do nothing;

    -- profiles
    insert into public.profiles (
      id, display_name, account_type, street_label, zone_label,
      skills, bio, approx_lat, approx_lng, is_location_visible, email
    ) values (
      (v_user->>'id')::uuid,
      v_user->>'name',
      (v_user->>'type')::account_type,
      v_user->>'street',
      v_user->>'zone',
      array(select jsonb_array_elements_text(v_user->'skills')),
      v_user->>'bio',
      (v_user->>'lat')::double precision,
      (v_user->>'lng')::double precision,
      (v_user->>'visible')::boolean,
      v_user->>'email'
    )
    on conflict (id) do update set
      display_name = excluded.display_name,
      skills = excluded.skills,
      bio = excluded.bio,
      approx_lat = excluded.approx_lat,
      approx_lng = excluded.approx_lng,
      is_location_visible = excluded.is_location_visible;

    -- approved membership in AL Noor
    insert into public.wasal_memberships (wasal_id, user_id, role, status, joined_at)
    values (v_wasal_id, (v_user->>'id')::uuid, 'member', 'approved', now())
    on conflict (wasal_id, user_id) do update set status = 'approved';
  end loop;

  raise notice 'Seeded 5 members into AL Noor (%).', v_wasal_id;
end $$;
