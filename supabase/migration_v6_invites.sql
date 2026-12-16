-- Stazhka migration v6: company invitations
-- Run once in Supabase SQL Editor, after migration_v5_avatars.sql.
--
-- An admin creates an invitation (code + link). A company that registers on the
-- employer site with a valid code gets verification_status = 'verified' right away,
-- with no BIN check. Everything is decided on the server, inside the signup trigger:
-- the browser only sends the code, so nobody can make themselves verified without one.
--
-- Rules:
--   * only admins (or the SQL Editor) can create, list and revoke invitations;
--   * each invitation has a use limit (default 1) and an expiry date (default 30 days);
--   * if the invitation names a company, that name is used for the account;
--   * an invalid, used up, expired or revoked code is ignored: the account is created
--     as a normal unverified employer.

-- =====================================================================
-- 1. TABLES
-- =====================================================================
create table if not exists public.company_invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  company_name text,
  note text,
  max_uses int not null default 1 check (max_uses between 1 and 100),
  used_count int not null default 0,
  expires_at timestamptz not null default now() + interval '30 days',
  revoked boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.company_invite_uses (
  invite_id uuid not null references public.company_invites(id) on delete cascade,
  employer_id uuid not null references public.profiles(id) on delete cascade,
  used_at timestamptz not null default now(),
  primary key (invite_id, employer_id)
);

alter table public.profiles add column if not exists invited_via uuid
  references public.company_invites(id) on delete set null;

alter table public.company_invites enable row level security;
alter table public.company_invite_uses enable row level security;

-- New tables in this project get no automatic grants, so grant them here.
-- RLS below still limits every row to admins; nobody inserts directly.
grant select, update (revoked) on public.company_invites to authenticated;
grant select on public.company_invite_uses to authenticated;

-- Admins can read and revoke. Nobody inserts directly: use create_company_invite().
drop policy if exists "admin reads invites" on public.company_invites;
create policy "admin reads invites" on public.company_invites
  for select using (public.is_admin());

drop policy if exists "admin updates invites" on public.company_invites;
create policy "admin updates invites" on public.company_invites
  for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin reads invite uses" on public.company_invite_uses;
create policy "admin reads invite uses" on public.company_invite_uses
  for select using (public.is_admin());

-- invited_via is set by the signup trigger only
create or replace function public.profiles_lock_invited_via()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.invited_via := old.invited_via;
  end if;
  return new;
end; $$;

drop trigger if exists profiles_lock_invite on public.profiles;
create trigger profiles_lock_invite before update on public.profiles
  for each row execute function public.profiles_lock_invited_via();

-- =====================================================================
-- 2. CREATE AN INVITATION (admin app or SQL Editor)
-- =====================================================================
create or replace function public.create_company_invite(
  p_company_name text default null,
  p_max_uses int default 1,
  p_days_valid int default 30,
  p_note text default null
)
returns public.company_invites
language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  v_row public.company_invites;
begin
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Only admins can create invitations.';
  end if;
  if p_days_valid is null or p_days_valid < 1 or p_days_valid > 365 then
    raise exception 'Days valid must be between 1 and 365.';
  end if;

  -- STZ-XXXX-XXXX-XXXX-XXXX, 64 random bits from gen_random_uuid()
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16));
  v_code := 'STZ-' || substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4) || '-'
                   || substr(v_code, 9, 4) || '-' || substr(v_code, 13, 4);

  insert into public.company_invites (code, company_name, note, max_uses, expires_at, created_by)
  values (
    v_code,
    nullif(btrim(p_company_name), ''),
    nullif(btrim(p_note), ''),
    coalesce(p_max_uses, 1),
    now() + make_interval(days => p_days_valid),
    auth.uid()
  )
  returning * into v_row;
  return v_row;
end; $$;

revoke all on function public.create_company_invite(text, int, int, text) from public, anon;
grant execute on function public.create_company_invite(text, int, int, text) to authenticated;

-- =====================================================================
-- 3. CHECK A CODE (signup page, before registering). Tells only valid / company name.
-- =====================================================================
create or replace function public.check_company_invite(p_code text)
returns table (valid boolean, company_name text)
language sql stable security definer set search_path = public as $$
  select true, i.company_name
    from public.company_invites i
   where i.code = upper(btrim(p_code))
     and not i.revoked
     and i.expires_at > now()
     and i.used_count < i.max_uses
  union all
  select false, null
   where not exists (
     select 1 from public.company_invites i
      where i.code = upper(btrim(p_code))
        and not i.revoked and i.expires_at > now() and i.used_count < i.max_uses)
$$;

grant execute on function public.check_company_invite(text) to anon, authenticated;

-- =====================================================================
-- 4. SIGNUP TRIGGER: same as v2, plus the invitation
-- =====================================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_role text := case when new.raw_user_meta_data->>'role' = 'employer' then 'employer' else 'student' end;
  v_code text := upper(btrim(coalesce(new.raw_user_meta_data->>'invite_code', '')));
  v_invite public.company_invites;
  v_ok boolean := false;
begin
  if v_role = 'employer' and v_code <> '' then
    update public.company_invites
       set used_count = used_count + 1
     where code = v_code
       and not revoked
       and expires_at > now()
       and used_count < max_uses
    returning * into v_invite;
    v_ok := found;
  end if;

  insert into public.profiles (
    id, email, full_name, role, company_name,
    verification_status, verified_at, verification_note, invited_via
  )
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    v_role,
    case when v_ok and v_invite.company_name is not null then v_invite.company_name
         else nullif(new.raw_user_meta_data->>'company_name', '') end,
    case when v_ok then 'verified' else 'unverified' end,
    case when v_ok then now() end,
    case when v_ok then 'Verified by a Stazhka invitation.' end,
    case when v_ok then v_invite.id end
  );

  if v_ok then
    insert into public.company_invite_uses (invite_id, employer_id) values (v_invite.id, new.id);
  end if;
  return new;
end; $$;

-- Example (SQL Editor):
--   select code, expires_at from public.create_company_invite('Kaspi.kz', 1, 30, 'HR: Aigerim');
--   link: https://stazhka-employer.vercel.app/login?invite=<code>
-- Revoke:
--   update public.company_invites set revoked = true where code = 'STZ-....';
