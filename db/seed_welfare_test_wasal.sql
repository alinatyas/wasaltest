-- =====================================================================
-- Seed: a second mock Wasal where YOU are a regular member (not admin).
-- Use this to test the Welfare feature from a member's perspective AND
-- to see what an admin sees by switching to the seeded admin account.
--
-- HOW TO RUN
-- ----------
-- 1. In the Supabase SQL Editor, set your email below (the email you
--    log in to the Wasal app with), then run the whole file.
-- 2. Safe to re-run — uses ON CONFLICT DO NOTHING / DO UPDATE.
--
-- WHAT THIS CREATES
-- -----------------
--   • 1 new Wasal: "Al-Hidaya Neighbours" (residential, approval policy)
--   • 1 demo admin user (main_admin) — owns the Wasal
--   • 3 demo members, all approved
--   • YOU are added as an approved 'member' (NOT admin)
--   • Welfare profiles flag 2 of the demo members as monitored, with
--     back-dated last check-ins so an alert will fire as soon as the
--     admin opens the Welfare page and clicks "Refresh alerts".
--
-- AFTER RUNNING
-- -------------
--   • Log in as YOU → open Welfare → you'll see the member-side
--     "I'm OK" card (since you are not an admin here).
--   • To see the admin side, log in as
--         hidaya.admin@wasal.test
--     (use Supabase Auth → Users → "Send magic link" or set a
--      password manually; this seed disables direct password login).
-- =====================================================================

do $$
declare
  -- 👇 CHANGE THIS to the email you use to log in to the Wasal app.
  v_my_email      text := 'YOUR_EMAIL_HERE@example.com';

  v_wasal_id      uuid;
  v_my_user_id    uuid;
  v_admin_id      uuid := 'b0000000-0000-0000-0000-0000000000ad';

  v_members jsonb := '[
    {
      "id":"b1111111-1111-1111-1111-111111111111",
      "email":"hidaya.admin@wasal.test",
      "name":"Hidaya Admin",
      "type":"individual",
      "street":"Street 12",
      "zone":"Al Hidaya",
      "skills":["Community Lead"],
      "bio":"Main admin of Al-Hidaya Neighbours.",
      "lat":25.270, "lng":51.520, "visible":true,
      "role":"main_admin"
    },
    {
      "id":"b2222222-2222-2222-2222-222222222222",
      "email":"salem.elder@wasal.test",
      "name":"Salem Al-Mahmoud",
      "type":"individual",
      "street":"Street 14",
      "zone":"Al Hidaya",
      "skills":[],
      "bio":"Retired teacher, lives alone.",
      "lat":25.271, "lng":51.521, "visible":true,
      "role":"member",
      "monitor": true,
      "monitor_reason": "Elderly, lives alone",
      "threshold_days": 2,
      "last_checkin_days_ago": 5
    },
    {
      "id":"b3333333-3333-3333-3333-333333333333",
      "email":"noura.elder@wasal.test",
      "name":"Noura Al-Sayed",
      "type":"family",
      "street":"Street 16",
      "zone":"Al Hidaya",
      "skills":["Cooking"],
      "bio":"Grandmother, recovering from surgery.",
      "lat":25.272, "lng":51.519, "visible":true,
      "role":"member",
      "monitor": true,
      "monitor_reason": "Recovering from surgery",
      "threshold_days": 1,
      "last_checkin_days_ago": 3
    },
    {
      "id":"b4444444-4444-4444-4444-444444444444",
      "email":"khalifa.neighbour@wasal.test",
      "name":"Khalifa Al-Kuwari",
      "type":"individual",
      "street":"Street 14",
      "zone":"Al Hidaya",
      "skills":["First Aid"],
      "bio":"Friendly neighbour, happy to help check in on others.",
      "lat":25.271, "lng":51.5215, "visible":true,
      "role":"member"
    }
  ]'::jsonb;

  v_user jsonb;
  v_uid  uuid;
begin
  -- 0) Find YOU by email (must already exist in auth.users)
  select id into v_my_user_id from auth.users where lower(email) = lower(v_my_email) limit 1;
  if v_my_user_id is null then
    raise exception 'Could not find user with email %. Sign in to the app first, then re-run.', v_my_email;
  end if;

  -- 1) Create the Wasal (owned by the demo admin)
  -- First make sure the admin auth.user exists, since wasals.created_by FKs auth.users.
  insert into auth.users (
    id, instance_id, aud, role, email,
    encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at
  ) values (
    v_admin_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated','authenticated',
    'hidaya.admin@wasal.test',
    crypt(gen_random_uuid()::text, gen_salt('bf')),
    now(),
    jsonb_build_object('provider','email','providers',jsonb_build_array('email')),
    jsonb_build_object('email','hidaya.admin@wasal.test','seed',true),
    now(), now()
  )
  on conflict (id) do nothing;

  insert into public.profiles (id, display_name, account_type, zone_label, email)
  values (v_admin_id, 'Hidaya Admin', 'individual', 'Al Hidaya', 'hidaya.admin@wasal.test')
  on conflict (id) do nothing;

  -- Create or fetch the Wasal
  select id into v_wasal_id from public.wasals where name = 'Al-Hidaya Neighbours' limit 1;
  if v_wasal_id is null then
    insert into public.wasals (
      name, gathering_point_type, membership_policy,
      admin_contact_email, zone_label, address,
      center_lat, center_lng, created_by
    ) values (
      'Al-Hidaya Neighbours', 'residential', 'approval',
      'hidaya.admin@wasal.test', 'Al Hidaya', 'Al Hidaya district, Doha',
      25.271, 51.520, v_admin_id
    )
    returning id into v_wasal_id;
  end if;

  -- 2) Seed the demo users + profiles + memberships
  for v_user in select * from jsonb_array_elements(v_members) loop
    v_uid := (v_user->>'id')::uuid;

    insert into auth.users (
      id, instance_id, aud, role, email,
      encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    ) values (
      v_uid,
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

    insert into public.profiles (
      id, display_name, account_type, street_label, zone_label,
      skills, bio, approx_lat, approx_lng, is_location_visible, email
    ) values (
      v_uid,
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
      skills       = excluded.skills,
      bio          = excluded.bio,
      approx_lat   = excluded.approx_lat,
      approx_lng   = excluded.approx_lng,
      is_location_visible = excluded.is_location_visible;

    insert into public.wasal_memberships (wasal_id, user_id, role, status, joined_at)
    values (v_wasal_id, v_uid, (v_user->>'role')::wasal_role, 'approved', now())
    on conflict (wasal_id, user_id) do update
      set role = excluded.role, status = 'approved';

    -- Welfare profile + check-ins are seeded in a SECOND pass below,
    -- after every member's profile exists (Khalifa is the nearest
    -- neighbour and his profile must exist before the FK can resolve).
  end loop;

  -- 2b) Second pass: welfare profiles + back-dated check-ins
  for v_user in select * from jsonb_array_elements(v_members) loop
    if coalesce((v_user->>'monitor')::boolean, false) then
      v_uid := (v_user->>'id')::uuid;

      insert into public.welfare_profiles (
        wasal_id, user_id, is_monitored, monitoring_reason,
        inactivity_threshold_days, nearest_neighbor_user_id
      ) values (
        v_wasal_id, v_uid, true, v_user->>'monitor_reason',
        (v_user->>'threshold_days')::int,
        'b4444444-4444-4444-4444-444444444444'::uuid
      )
      on conflict (wasal_id, user_id) do update set
        is_monitored = true,
        monitoring_reason = excluded.monitoring_reason,
        inactivity_threshold_days = excluded.inactivity_threshold_days,
        nearest_neighbor_user_id  = excluded.nearest_neighbor_user_id,
        updated_at = now();

      insert into public.welfare_checkins (wasal_id, user_id, checked_in_at, checkin_type)
      values (
        v_wasal_id, v_uid,
        now() - ((v_user->>'last_checkin_days_ago')::int || ' days')::interval,
        'im_ok'
      );
    end if;
  end loop;

  -- 3) Add YOU as a regular member of this Wasal (NOT admin)
  insert into public.wasal_memberships (wasal_id, user_id, role, status, joined_at)
  values (v_wasal_id, v_my_user_id, 'member', 'approved', now())
  on conflict (wasal_id, user_id) do update
    set role = 'member', status = 'approved';

  raise notice 'Seeded Al-Hidaya Neighbours (%). You (%) are a member, admin is %.',
    v_wasal_id, v_my_user_id, v_admin_id;
end $$;
