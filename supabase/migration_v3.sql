-- Stazhka v3 migration. Run AFTER migration_v2.sql, in Supabase -> SQL Editor. Safe to run more than once.
--
-- Adds:
--   * AI CV coach chat history (ai_messages)
--   * CV builder data and template choice (profiles.cv_data, profiles.cv_template)
--   * Beginner-friendly proof on vacancies (reasons, hours per week, verified-employer flag)
--   * Dates for every application status + a "send a reminder" function for students
--   * Employer verification (BIN check, website, phone, document, admin review)

-- =====================================================================
-- 1. COLUMNS
-- =====================================================================
alter table public.profiles
  add column if not exists cv_data jsonb not null default '{}'::jsonb,
  add column if not exists cv_template text not null default 'classic',
  add column if not exists company_bin text,
  add column if not exists company_website text,
  add column if not exists company_phone text,
  add column if not exists verification_status text not null default 'unverified',
  add column if not exists verification_note text,
  add column if not exists verification_doc_path text,
  add column if not exists verification_submitted_at timestamptz,
  add column if not exists verified_at timestamptz;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_verification_status_check') then
    alter table public.profiles add constraint profiles_verification_status_check
      check (verification_status in ('unverified','pending','verified','rejected'));
  end if;
end $$;

alter table public.vacancies
  add column if not exists beginner_reasons text[] not null default '{}',
  add column if not exists hours_per_week text,
  add column if not exists employer_verified boolean not null default false;

alter table public.applications
  add column if not exists viewed_at timestamptz,
  add column if not exists replied_at timestamptz,
  add column if not exists nudged_at timestamptz,
  add column if not exists nudge_count int not null default 0;

-- =====================================================================
-- 2. KAZAKHSTAN BIN / IIN CHECK (12 digits + control digit). Format check only:
--    a valid number does not prove it belongs to the company. An admin still checks it.
-- =====================================================================
create or replace function public.valid_kz_bin(b text)
returns boolean language plpgsql immutable as $$
declare
  d int[];
  s int;
  i int;
  w1 int[] := array[1,2,3,4,5,6,7,8,9,10,11];
  w2 int[] := array[3,4,5,6,7,8,9,10,11,1,2];
begin
  if b is null or b !~ '^[0-9]{12}$' then return false; end if;
  for i in 1..12 loop d[i] := substr(b, i, 1)::int; end loop;
  s := 0;
  for i in 1..11 loop s := s + d[i] * w1[i]; end loop;
  s := s % 11;
  if s = 10 then
    s := 0;
    for i in 1..11 loop s := s + d[i] * w2[i]; end loop;
    s := s % 11;
    if s = 10 then return false; end if;
  end if;
  return s = d[12];
end $$;

create or replace function public.profiles_check_bin()
returns trigger language plpgsql as $$
begin
  if new.company_bin is not null and btrim(new.company_bin) = '' then
    new.company_bin := null;
  end if;
  if new.company_bin is not null and not public.valid_kz_bin(new.company_bin) then
    raise exception 'The BIN is not valid. It must be 12 digits with a correct control digit.';
  end if;
  return new;
end $$;

drop trigger if exists profiles_bin_check on public.profiles;
create trigger profiles_bin_check before insert or update on public.profiles
  for each row execute function public.profiles_check_bin();

-- =====================================================================
-- 3. PROFILE GUARD: users cannot make themselves admin or verified
-- =====================================================================
create or replace function public.block_admin_self_promote()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.is_admin := old.is_admin;
    new.role := old.role;
    new.verified_at := old.verified_at;
    new.verification_note := old.verification_note;
    new.verification_submitted_at := old.verification_submitted_at;

    -- The only status change a user may make: send their details for review.
    if new.verification_status is distinct from old.verification_status then
      if new.verification_status = 'pending' and old.verification_status in ('unverified', 'rejected') then
        new.verification_submitted_at := now();
      else
        new.verification_status := old.verification_status;
      end if;
    end if;

    -- A verified employer who changes the company name or BIN goes back to review.
    if old.verification_status = 'verified'
       and (new.company_bin is distinct from old.company_bin
            or new.company_name is distinct from old.company_name) then
      new.verification_status := 'pending';
      new.verified_at := null;
      new.verification_submitted_at := now();
    end if;
  end if;

  if new.verification_status = 'verified' and old.verification_status is distinct from 'verified' then
    new.verified_at := now();
  end if;
  return new;
end; $$;

drop trigger if exists profiles_block_admin on public.profiles;
create trigger profiles_block_admin before update on public.profiles
  for each row execute function public.block_admin_self_promote();

-- Admins may update any profile (to approve or reject employers)
drop policy if exists "admin updates profiles" on public.profiles;
create policy "admin updates profiles" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());

-- When an employer's status changes, update the flag on all their vacancies
create or replace function public.profiles_sync_vacancy_verified()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.verification_status is distinct from old.verification_status then
    update public.vacancies
       set employer_verified = (new.verification_status = 'verified')
     where employer_id = new.id;
  end if;
  return new;
end; $$;

drop trigger if exists profiles_sync_verified on public.profiles;
create trigger profiles_sync_verified after update on public.profiles
  for each row execute function public.profiles_sync_vacancy_verified();

-- Vacancies: the verified flag is always computed, never typed in.
-- Vacancies posted by an admin (no employer account) count as curated by Stazhka.
create or replace function public.vacancies_set_verified()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.employer_id is null then
    new.employer_verified := true;
  else
    new.employer_verified := coalesce(
      (select verification_status = 'verified' from public.profiles where id = new.employer_id), false);
  end if;
  return new;
end; $$;

drop trigger if exists vacancies_verified on public.vacancies;
create trigger vacancies_verified before insert or update on public.vacancies
  for each row execute function public.vacancies_set_verified();

update public.vacancies set employer_verified = true where employer_id is null;
update public.vacancies v
   set employer_verified = coalesce((select p.verification_status = 'verified' from public.profiles p where p.id = v.employer_id), false)
 where employer_id is not null;

-- =====================================================================
-- 4. APPLICATION DATES + REMINDER FUNCTION
-- =====================================================================
create or replace function public.applications_track_dates()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- dates are set only here; nudges only by nudge_application()
  if auth.uid() is not null and not public.is_admin() then
    new.viewed_at := old.viewed_at;
    new.replied_at := old.replied_at;
    if coalesce(current_setting('stazhka.nudge', true), '') <> '1' then
      new.nudged_at := old.nudged_at;
      new.nudge_count := old.nudge_count;
    end if;
  end if;

  if new.status is distinct from old.status then
    if new.status in ('viewed', 'replied') and new.viewed_at is null then
      new.viewed_at := now();
    end if;
    if new.status = 'replied' and new.replied_at is null then
      new.replied_at := now();
    end if;
  end if;
  return new;
end; $$;

drop trigger if exists applications_dates on public.applications;
create trigger applications_dates before update on public.applications
  for each row execute function public.applications_track_dates();

update public.applications set viewed_at = updated_at where status in ('viewed', 'replied') and viewed_at is null;
update public.applications set replied_at = updated_at where status = 'replied' and replied_at is null;

-- A student can send one reminder after the promised reply time has passed (then wait 3 days).
create or replace function public.nudge_application(aid uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a public.applications%rowtype;
  promised int;
begin
  select * into a from public.applications where id = aid and user_id = auth.uid();
  if not found then raise exception 'Application not found.'; end if;
  if a.status = 'replied' then raise exception 'The employer has already replied.'; end if;

  select coalesce(expected_response_days, 7) into promised from public.vacancies where id = a.vacancy_id;
  if now() < a.created_at + make_interval(days => promised) then
    raise exception 'The employer still has time to reply (promised within % days).', promised;
  end if;
  if a.nudged_at is not null and now() < a.nudged_at + interval '3 days' then
    raise exception 'You already sent a reminder recently. Please wait a few days.';
  end if;

  perform set_config('stazhka.nudge', '1', true);
  update public.applications set nudged_at = now(), nudge_count = nudge_count + 1 where id = aid;

  insert into public.messages (application_id, sender_id, body)
  values (aid, auth.uid(),
          'Reminder: I applied on ' || to_char(a.created_at, 'DD Mon YYYY') ||
          ' and I am still waiting for a reply. Thank you!');
  return jsonb_build_object('ok', true);
end; $$;

-- =====================================================================
-- 5. AI CV COACH CHAT HISTORY (written only by the Edge Function, read by the owner)
-- =====================================================================
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  vacancy_id uuid references public.vacancies(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ai_messages_user_idx on public.ai_messages (user_id, created_at);

alter table public.ai_messages enable row level security;

drop policy if exists "ai messages read own" on public.ai_messages;
create policy "ai messages read own" on public.ai_messages
  for select using (auth.uid() = user_id);

drop policy if exists "ai messages delete own" on public.ai_messages;
create policy "ai messages delete own" on public.ai_messages
  for delete using (auth.uid() = user_id);

-- =====================================================================
-- 6. EMPLOYER DOCUMENTS (private bucket: certificate, ID of the company, etc.)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('employer-docs', 'employer-docs', false, 5242880,
        array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880,
      allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png'];

drop policy if exists "employer docs owner insert" on storage.objects;
create policy "employer docs owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'employer-docs' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "employer docs owner read" on storage.objects;
create policy "employer docs owner read" on storage.objects
  for select to authenticated
  using (bucket_id = 'employer-docs' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "employer docs owner delete" on storage.objects;
create policy "employer docs owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'employer-docs' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "employer docs admin read" on storage.objects;
create policy "employer docs admin read" on storage.objects
  for select to authenticated
  using (bucket_id = 'employer-docs' and public.is_admin());

-- =====================================================================
-- 7. ACCESS RIGHTS
-- =====================================================================
grant select, delete on public.ai_messages to authenticated;
grant execute on all functions in schema public to anon, authenticated;

-- =====================================================================
-- 8. BEGINNER-FRIENDLY PROOF FOR THE DEMO VACANCIES
-- Keys: no_experience_needed, projects_count, training_provided, mentor_assigned, flexible_schedule
-- =====================================================================
update public.vacancies
   set beginner_reasons = case when experience_level = 'none'
                               then array['no_experience_needed']
                               else array['projects_count'] end
 where employer_id is null and cardinality(beginner_reasons) = 0;

update public.vacancies set beginner_reasons = array['no_experience_needed', 'mentor_assigned']
 where employer_id is null and title = 'Social Media Intern';
update public.vacancies set beginner_reasons = array['no_experience_needed', 'training_provided']
 where employer_id is null and title = 'QA Tester Intern';
update public.vacancies set beginner_reasons = array['projects_count', 'mentor_assigned']
 where employer_id is null and title = 'Junior Frontend Developer';
update public.vacancies set beginner_reasons = array['projects_count', 'training_provided']
 where employer_id is null and title = 'Junior Sales Manager';
update public.vacancies set beginner_reasons = array['no_experience_needed', 'flexible_schedule']
 where employer_id is null and type = 'part-time' and experience_level = 'none';

update public.vacancies set hours_per_week = case type
    when 'part-time' then '15-20 hours'
    when 'internship' then '20 hours'
    else '40 hours' end
 where employer_id is null and hours_per_week is null;

-- =====================================================================
-- AFTER RUNNING: deploy the "cv-ai" Edge Function (see UPDATE_V3.md).
-- =====================================================================
