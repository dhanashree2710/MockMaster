-- ============================================================================
-- MockMaster — launch migration (December 2026)
-- Run the WHOLE file once in Supabase -> SQL Editor. Safe to re-run.
-- Works on the database you have today (public.users with password_hash,
-- mm_register / mm_login) and on databases that ran the older schema.sql.
--
-- WHAT IT FIXES
--  1. Bug 4 "new password not accepted after reset": the app had TWO password
--     stores (public.users.password_hash used by mm_login, and auth.users used
--     by Supabase Auth). Reset changed one, login checked the other.
--     -> Supabase Auth (auth.users) is now the single source of truth.
--     -> Every auth.users password change is copied into public.users.password_hash
--        by a trigger, so nothing can drift apart again.
--     -> Existing users get their Auth account created from their existing
--        bcrypt hash (no password change needed, no data lost).
--  2. Forgot password WITHOUT e-mail: e-mail + registered mobile number + new
--     password updates the password at once (reset_password_direct).
--     "Reset with only an email" (anyone could take over any account) is OFF.
--  3. Security: password hashes are no longer readable through the public API;
--     strict per-user RLS on every table.
--  4. Adds the tables the app/edge functions expect but your DB was missing
--     (ai_usage_log, content_reports, reward_purchases, razorpay_orders).
--  5. Adds interview_sessions.stream so reports know the professional field.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- 0) Columns the new app uses
-- ---------------------------------------------------------------------------
alter table public.users add column if not exists password_hash text;
alter table public.users alter column password_hash drop not null;
alter table public.users alter column id set default gen_random_uuid();
alter table public.interview_sessions add column if not exists stream text;
alter table public.resume_profiles  add column if not exists stream text;

-- ---------------------------------------------------------------------------
-- 1) Missing tables
-- ---------------------------------------------------------------------------
create table if not exists public.password_reset_log (
  id bigserial primary key,
  email text not null,
  at timestamptz not null default now(),
  kind text not null default 'reset'
);
create index if not exists idx_pwreset_email_at on public.password_reset_log (email, kind, at);

create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  content_type text not null,
  content_ref text,
  reason text not null,
  details text check (char_length(coalesce(details,'')) <= 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.ai_usage_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists idx_ai_usage_user_time on public.ai_usage_log (user_id, created_at desc);

create table if not exists public.razorpay_orders (
  order_id text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  reward_id text not null,
  amount_paise integer not null check (amount_paise > 0),
  created_at timestamptz not null default now()
);
create table if not exists public.reward_purchases (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  reward_id text not null,
  order_id text not null unique,
  payment_id text not null unique,
  amount_paise integer not null,
  created_at timestamptz not null default now(),
  unique (user_id, reward_id)
);

-- saveAnswer() upserts on (session_id, question_id)
delete from public.interview_answers a using public.interview_answers b
 where a.session_id = b.session_id and a.question_id = b.question_id and a.ctid < b.ctid;
create unique index if not exists uq_answers_session_question
  on public.interview_answers (session_id, question_id);

-- ---------------------------------------------------------------------------
-- 2) Helpers that create / update the Supabase Auth account
-- ---------------------------------------------------------------------------
create or replace function public._create_auth_user_hashed(
  p_id uuid, p_email text, p_hash text, p_name text, p_phone text)
returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change,
    email_change_token_current, phone_change, phone_change_token, reauthentication_token
  ) values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', lower(p_email),
    p_hash, now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', coalesce(p_name, ''), 'phone', coalesce(p_phone, ''), 'email_verified', true),
    now(), now(), '', '', '', '', '', '', '', ''
  );
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), p_id, p_id::text,
          jsonb_build_object('sub', p_id::text, 'email', lower(p_email), 'email_verified', true),
          'email', now(), now(), now());
end $$;
revoke all on function public._create_auth_user_hashed(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public._create_auth_user(p_id uuid, p_email text, p_password text, p_name text, p_phone text)
returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
begin
  perform public._create_auth_user_hashed(p_id, p_email, crypt(p_password, gen_salt('bf', 10)), p_name, p_phone);
end $$;
revoke all on function public._create_auth_user(uuid, text, text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3) Keep public.users.password_hash a mirror of auth.users (single source)
-- ---------------------------------------------------------------------------
create or replace function public.sync_password_hash_from_auth()
returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password then
    update public.users set password_hash = new.encrypted_password, updated_at = now()
     where id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists on_auth_password_change on auth.users;
create trigger on_auth_password_change
  after update of encrypted_password on auth.users
  for each row execute function public.sync_password_hash_from_auth();

-- ---------------------------------------------------------------------------
-- 4) Backfill: every existing public.users row gets an Auth account
--    (bcrypt hashes are copied as-is: same password keeps working)
-- ---------------------------------------------------------------------------
do $$
declare u record;
begin
  for u in
    select * from public.users pu
     where not exists (select 1 from auth.users a where a.id = pu.id)
       and not exists (select 1 from auth.users a where lower(a.email) = lower(pu.email))
  loop
    if u.password_hash like '$2%' then
      perform public._create_auth_user_hashed(u.id, u.email, u.password_hash, u.full_name, u.phone);
    end if;
    -- SHA-256 legacy hashes cannot be copied; mm_login() creates the account on next correct login.
  end loop;
end $$;

-- Where both exist but differ (the bug-4 state), Auth wins only if it is newer
update public.users pu
   set password_hash = a.encrypted_password
  from auth.users a
 where a.id = pu.id
   and a.encrypted_password is not null
   and a.encrypted_password like '$2%'
   and pu.password_hash is distinct from a.encrypted_password
   and a.updated_at >= coalesce(pu.updated_at, 'epoch'::timestamptz);
update auth.users a
   set encrypted_password = pu.password_hash, updated_at = now()
  from public.users pu
 where a.id = pu.id
   and pu.password_hash like '$2%'
   and a.encrypted_password is distinct from pu.password_hash;

-- ---------------------------------------------------------------------------
-- 5) Register: creates the Auth account and the profile together
-- ---------------------------------------------------------------------------
drop function if exists public.mm_register(jsonb);
create or replace function public.mm_register(payload jsonb)
returns jsonb
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  em text := lower(trim(coalesce(payload->>'email', '')));
  nm text := trim(coalesce(payload->>'full_name', ''));
  pw text := coalesce(payload->>'password', '');
  ph text := trim(coalesce(payload->>'phone', ''));
  digits text; new_id uuid := gen_random_uuid(); h text;
begin
  if em !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    return jsonb_build_object('ok', false, 'error', 'Enter a valid email address.');
  end if;
  if length(nm) < 2 then
    return jsonb_build_object('ok', false, 'error', 'Please enter your full name.');
  end if;
  if length(pw) < 8 or octet_length(pw) > 72 then
    return jsonb_build_object('ok', false, 'error', 'Password must be 8–72 characters.');
  end if;
  if ph <> '' then
    digits := regexp_replace(ph, '\D', '', 'g');
    if length(digits) = 12 and left(digits, 2) = '91' then digits := substring(digits from 3); end if;
    if length(digits) = 11 and left(digits, 1) = '0' then digits := substring(digits from 2); end if;
    if length(digits) <> 10 then
      return jsonb_build_object('ok', false, 'error', 'Phone number must be exactly 10 digits.');
    end if;
    ph := digits;
  end if;
  if exists (select 1 from public.users where lower(email) = em)
     or exists (select 1 from auth.users where lower(email) = em) then
    return jsonb_build_object('ok', false, 'error', 'An account with this email already exists. Please sign in.');
  end if;

  h := crypt(pw, gen_salt('bf', 10));
  perform public._create_auth_user_hashed(new_id, em, h, nm, ph);
  insert into public.users (id, full_name, email, password_hash, phone, preferred_lang, role, is_active, created_at, updated_at)
  values (new_id, nm, em, h, nullif(ph, ''), 'en', 'candidate', true, now(), now())
  on conflict (id) do update set full_name = excluded.full_name, phone = excluded.phone,
                                 password_hash = excluded.password_hash, updated_at = now();
  insert into public.user_progress (user_id) values (new_id) on conflict (user_id) do nothing;
  return jsonb_build_object('ok', true, 'id', new_id, 'email', em, 'full_name', nm, 'phone', ph, 'role', 'candidate');
end $$;

-- ---------------------------------------------------------------------------
-- 6) Login repair: only called by the app when Supabase Auth says
--    "invalid credentials". Verifies the stored hash (bcrypt or legacy
--    SHA-256), then (re)creates/updates the Auth account so the normal
--    Supabase sign-in succeeds. Rate-limited per email.
-- ---------------------------------------------------------------------------
drop function if exists public.mm_login(jsonb);
create or replace function public.mm_login(payload jsonb)
returns jsonb
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  em text := lower(trim(coalesce(payload->>'email', '')));
  pw text := coalesce(payload->>'password', '');
  u public.users%rowtype;
  a_hash text; a_id uuid; ok boolean := false;
begin
  if em = '' or pw = '' or octet_length(pw) > 72 then
    return jsonb_build_object('ok', false, 'error', 'Invalid email or password.');
  end if;
  if (select count(*) from public.password_reset_log
       where email = em and kind = 'login' and at > now() - interval '15 minutes') >= 10 then
    return jsonb_build_object('ok', false, 'error', 'Too many attempts. Wait 15 minutes and try again.');
  end if;
  insert into public.password_reset_log (email, kind) values (em, 'login');

  select * into u from public.users where lower(email) = em limit 1;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Invalid email or password.');
  end if;
  if coalesce(u.is_active, true) is false then
    return jsonb_build_object('ok', false, 'error', 'This account has been disabled.');
  end if;
  select id, encrypted_password into a_id, a_hash from auth.users where id = u.id;

  if u.password_hash like '$2%' and crypt(pw, u.password_hash) = u.password_hash then ok := true;
  elsif u.password_hash ~ '^[0-9a-f]{64}$' and encode(digest(pw, 'sha256'), 'hex') = u.password_hash then ok := true;
  elsif a_hash like '$2%' and crypt(pw, a_hash) = a_hash then ok := true;
  end if;
  if not ok then
    return jsonb_build_object('ok', false, 'error', 'Invalid email or password.');
  end if;

  if a_id is null then
    perform public._create_auth_user(u.id, em, pw, u.full_name, u.phone);
  else
    update auth.users set encrypted_password = crypt(pw, gen_salt('bf', 10)),
                          email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
     where id = u.id;   -- trigger copies it to public.users
  end if;
  update public.users set last_login_at = now() where id = u.id;
  return jsonb_build_object('ok', true, 'id', u.id, 'email', u.email, 'full_name', u.full_name,
                            'phone', coalesce(u.phone, ''), 'role', coalesce(u.role, 'candidate'));
end $$;

-- ---------------------------------------------------------------------------
-- 7) Forgot password: make sure an Auth account exists so the e-mailed
--    code/link can be sent (legacy SHA-256 users). Reveals nothing.
-- ---------------------------------------------------------------------------
create or replace function public.prepare_password_reset(p_email text)
returns void
language plpgsql security definer set search_path = public, extensions, auth as $$
declare em text := lower(trim(coalesce(p_email, ''))); u public.users%rowtype;
begin
  if em = '' then return; end if;
  if exists (select 1 from auth.users where lower(email) = em) then return; end if;
  select * into u from public.users where lower(email) = em limit 1;
  if not found or coalesce(u.is_active, true) is false then return; end if;
  -- random, unknown password; the user sets a real one with the e-mailed code
  perform public._create_auth_user(u.id, em, encode(gen_random_bytes(24), 'hex'), u.full_name, u.phone);
end $$;

-- ---------------------------------------------------------------------------
-- 7b) Forgot password WITHOUT e-mail: e-mail + the mobile number saved on the
--     account + new password. Updates the password immediately (Auth and the
--     public.users mirror). 5 wrong tries per e-mail per 24 h, then locked.
-- ---------------------------------------------------------------------------
create or replace function public.reset_password_direct(p_email text, p_phone text, p_password text)
returns jsonb
language plpgsql security definer set search_path = public, extensions, auth as $$
declare
  em text := lower(trim(coalesce(p_email, '')));
  given text := right(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), 10);
  saved text;
  u public.users%rowtype;
  h text;
begin
  if em !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    return jsonb_build_object('ok', false, 'error', 'Enter a valid email address.');
  end if;
  if length(coalesce(p_password, '')) < 8 or octet_length(p_password) > 72 then
    return jsonb_build_object('ok', false, 'error', 'New password must be 8–72 characters.');
  end if;
  if length(given) <> 10 then
    return jsonb_build_object('ok', false, 'error', 'Enter the 10-digit mobile number saved on your account.');
  end if;
  if (select count(*) from public.password_reset_log
       where email = em and kind = 'reset_fail' and at > now() - interval '24 hours') >= 5 then
    return jsonb_build_object('ok', false, 'error', 'Too many wrong attempts. Try again after 24 hours or contact info@kdrtit.in.');
  end if;

  select * into u from public.users where lower(email) = em limit 1;
  saved := right(regexp_replace(coalesce(u.phone, ''), '\D', '', 'g'), 10);
  if not found or coalesce(u.is_active, true) is false or saved = '' or saved <> given then
    insert into public.password_reset_log (email, kind) values (em, 'reset_fail');
    if found and saved = '' then
      return jsonb_build_object('ok', false, 'error', 'No mobile number is saved on this account. Contact info@kdrtit.in to reset your password.');
    end if;
    return jsonb_build_object('ok', false, 'error', 'Email and mobile number do not match our records.');
  end if;

  h := crypt(p_password, gen_salt('bf', 10));
  if exists (select 1 from auth.users where id = u.id) then
    update auth.users set encrypted_password = h, email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now()
     where id = u.id;                                   -- trigger mirrors it into public.users
  else
    perform public._create_auth_user_hashed(u.id, em, h, u.full_name, u.phone);
  end if;
  update public.users set password_hash = h, updated_at = now() where id = u.id;
  delete from auth.sessions where user_id = u.id;       -- sign out other devices
  insert into public.password_reset_log (email, kind) values (em, 'reset_ok');
  return jsonb_build_object('ok', true);
end $$;

-- Support / admin only (run in the SQL Editor; not callable from the app):
--   select public.admin_set_password('user@example.com', 'NewPassword123');
create or replace function public.admin_set_password(p_email text, p_password text)
returns text
language plpgsql security definer set search_path = public, extensions, auth as $$
declare u public.users%rowtype; h text := crypt(p_password, gen_salt('bf', 10));
begin
  select * into u from public.users where lower(email) = lower(trim(p_email)) limit 1;
  if not found then return 'No user with that email'; end if;
  if exists (select 1 from auth.users where id = u.id) then
    update auth.users set encrypted_password = h, email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = u.id;
  else
    perform public._create_auth_user_hashed(u.id, lower(u.email), h, u.full_name, u.phone);
  end if;
  update public.users set password_hash = h, updated_at = now() where id = u.id;
  return 'Password updated for ' || u.email;
end $$;
revoke all on function public.admin_set_password(text, text) from public, anon, authenticated;

-- The old "email + new password, no proof" reset is a full account-takeover hole.
-- It is kept only so old app builds get a clear message; it no longer changes anything.
create or replace function public.reset_password_by_email(p_email text, p_password text)
returns jsonb language sql security definer set search_path = public as $$
  select jsonb_build_object('ok', false, 'error',
    'Please update the app: reset now asks for your registered mobile number.');
$$;

drop function if exists public.migrate_legacy_login(text, text);

revoke all on function public.mm_register(jsonb), public.mm_login(jsonb),
                       public.prepare_password_reset(text),
                       public.reset_password_direct(text, text, text),
                       public.reset_password_by_email(text, text) from public;
grant execute on function public.mm_register(jsonb), public.mm_login(jsonb),
                          public.prepare_password_reset(text),
                          public.reset_password_direct(text, text, text),
                          public.reset_password_by_email(text, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 8) Account deletion (Google Play requirement)
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not authenticated'; end if;
  delete from public.interview_answers   where user_id = uid;
  delete from public.interview_questions where session_id in (select id from public.interview_sessions where user_id = uid);
  delete from public.interview_reports   where user_id = uid;
  delete from public.interview_sessions  where user_id = uid;
  delete from public.preparation_plans   where user_id = uid;
  delete from public.match_results       where user_id = uid;
  delete from public.job_descriptions    where user_id = uid;
  delete from public.resume_profiles     where user_id = uid;
  delete from public.resumes             where user_id = uid;
  delete from public.user_progress       where user_id = uid;
  delete from public.app_sessions        where user_id = uid;
  delete from public.content_reports     where user_id = uid;
  delete from public.ai_usage_log        where user_id = uid;
  delete from public.reward_purchases    where user_id = uid;
  delete from public.razorpay_orders     where user_id = uid;
  delete from public.users               where id = uid;
  delete from auth.users                 where id = uid;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------------------
-- 9) Row-level security: every user sees only their own rows; anon sees nothing
-- ---------------------------------------------------------------------------
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
            where schemaname = 'public'
              and tablename in ('users','resumes','resume_profiles','job_descriptions','match_results',
                                'preparation_plans','interview_sessions','interview_questions',
                                'interview_answers','interview_reports','user_progress','app_sessions',
                                'content_reports','ai_usage_log','password_reset_log',
                                'razorpay_orders','reward_purchases')
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

alter table public.users               enable row level security;
alter table public.resumes             enable row level security;
alter table public.resume_profiles     enable row level security;
alter table public.job_descriptions    enable row level security;
alter table public.match_results       enable row level security;
alter table public.preparation_plans   enable row level security;
alter table public.interview_sessions  enable row level security;
alter table public.interview_questions enable row level security;
alter table public.interview_answers   enable row level security;
alter table public.interview_reports   enable row level security;
alter table public.user_progress       enable row level security;
alter table public.app_sessions        enable row level security;
alter table public.content_reports     enable row level security;
alter table public.ai_usage_log        enable row level security;
alter table public.password_reset_log  enable row level security;
alter table public.razorpay_orders     enable row level security;
alter table public.reward_purchases    enable row level security;

revoke all on public.users, public.resumes, public.resume_profiles, public.job_descriptions,
              public.match_results, public.preparation_plans, public.interview_sessions,
              public.interview_questions, public.interview_answers, public.interview_reports,
              public.user_progress, public.app_sessions, public.content_reports,
              public.ai_usage_log, public.password_reset_log, public.razorpay_orders,
              public.reward_purchases
  from anon, authenticated;

-- users: never expose password_hash; only harmless columns are writable
grant select (id, full_name, email, avatar_url, phone, preferred_lang, role, is_active,
              last_login_at, created_at, updated_at) on public.users to authenticated;
grant update (full_name, avatar_url, phone, preferred_lang, last_login_at) on public.users to authenticated;
grant select, insert, update, delete on
  public.resumes, public.resume_profiles, public.job_descriptions, public.match_results,
  public.preparation_plans, public.interview_sessions, public.interview_questions,
  public.interview_answers, public.interview_reports, public.user_progress
  to authenticated;
grant select, insert on public.content_reports to authenticated;
grant select on public.reward_purchases to authenticated;

create policy users_select_own on public.users for select to authenticated using (id = (select auth.uid()));
create policy users_update_own on public.users for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy resumes_own on public.resumes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy resume_profiles_own on public.resume_profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy jobs_own on public.job_descriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy match_own on public.match_results for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy plans_own on public.preparation_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy sessions_own on public.interview_sessions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy answers_own on public.interview_answers for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy reports_own on public.interview_reports for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy progress_own on public.user_progress for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy questions_via_session on public.interview_questions for all to authenticated
  using (exists (select 1 from public.interview_sessions s
                 where s.id = interview_questions.session_id and s.user_id = (select auth.uid())))
  with check (exists (select 1 from public.interview_sessions s
                 where s.id = interview_questions.session_id and s.user_id = (select auth.uid())));
create policy content_reports_insert_own on public.content_reports for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy content_reports_select_own on public.content_reports for select to authenticated
  using (user_id = (select auth.uid()));
create policy purchases_select_own on public.reward_purchases for select to authenticated
  using (user_id = (select auth.uid()));
-- app_sessions, ai_usage_log, password_reset_log, razorpay_orders: service role only.

notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------------
-- Checks (should return 0 rows each)
-- ---------------------------------------------------------------------------
-- Users who still have no Auth account (legacy SHA-256; fixed on next login):
select email from public.users u where not exists (select 1 from auth.users a where a.id = u.id);
-- Policies open to anon (must be none):
select tablename, policyname from pg_policies where schemaname = 'public' and 'anon' = any(roles);
