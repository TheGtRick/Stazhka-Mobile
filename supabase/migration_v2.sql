-- Stazhka v2 migration. Run AFTER schema.sql, in Supabase -> SQL Editor. Safe to run more than once.
--
-- Adds: employer accounts, resume storage (private PDF bucket), chats per application,
-- vacancy filters (category, experience level, paid), "visible to employers" consent,
-- interest tracking for the AI CV page, access rights, and 19 demo vacancies.
--
-- Also FIXES a bug in schema.sql: the "make me admin" SQL did nothing when run in the SQL Editor.

-- =====================================================================
-- 1. COLUMNS
-- =====================================================================
alter table public.profiles
  add column if not exists role text not null default 'student',
  add column if not exists headline text,
  add column if not exists about text,
  add column if not exists city text,
  add column if not exists resume_path text,
  add column if not exists resume_name text,
  add column if not exists company_name text,
  add column if not exists visible_to_employers boolean not null default false;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_role_check') then
    alter table public.profiles add constraint profiles_role_check check (role in ('student','employer'));
  end if;
end $$;

alter table public.vacancies
  add column if not exists employer_id uuid references public.profiles(id) on delete set null,
  add column if not exists category text,
  add column if not exists experience_level text not null default 'none',
  add column if not exists is_paid boolean not null default true,
  add column if not exists skills_wanted text;

do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'vacancies_experience_level_check') then
    alter table public.vacancies add constraint vacancies_experience_level_check
      check (experience_level in ('none','up_to_6_months','up_to_1_year'));
  end if;
end $$;

alter table public.applications
  add column if not exists resume_path text,
  add column if not exists resume_name text;

-- =====================================================================
-- 2. HELPER FUNCTIONS (security definer = they skip row security, which avoids policy loops)
-- =====================================================================
create or replace function public.is_employer()
returns boolean language sql security definer set search_path = public stable as $$
  select coalesce((select role = 'employer' from public.profiles where id = auth.uid()), false);
$$;

create or replace function public.employer_owns_vacancy(vid uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.vacancies v where v.id = vid and v.employer_id = auth.uid());
$$;

create or replace function public.employer_can_see_student(sid uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.applications a
    join public.vacancies v on v.id = a.vacancy_id
    where a.user_id = sid and v.employer_id = auth.uid());
$$;

create or replace function public.can_access_application(aid uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select public.is_admin() or exists (
    select 1 from public.applications a
    join public.vacancies v on v.id = a.vacancy_id
    where a.id = aid and (a.user_id = auth.uid() or v.employer_id = auth.uid()));
$$;

create or replace function public.employer_can_read_resume(p text)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.applications a
    join public.vacancies v on v.id = a.vacancy_id
    where a.resume_path = p and v.employer_id = auth.uid())
  or exists (
    select 1 from public.profiles pr
    where pr.resume_path = p and pr.visible_to_employers and pr.role = 'student');
$$;

-- =====================================================================
-- 3. TRIGGERS
-- =====================================================================
-- New users: role comes from signup data ('employer' only if asked; admin is never set this way)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role, company_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    case when new.raw_user_meta_data->>'role' = 'employer' then 'employer' else 'student' end,
    nullif(new.raw_user_meta_data->>'company_name', '')
  );
  return new;
end; $$;

-- Users cannot change their own admin flag or role.
-- FIX: when auth.uid() is null (SQL Editor / service role) the change is allowed, so the
-- "update public.profiles set is_admin = true ..." command now works.
create or replace function public.block_admin_self_promote()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.is_admin := old.is_admin;
    new.role := old.role;
  end if;
  return new;
end; $$;

drop trigger if exists profiles_block_admin on public.profiles;
create trigger profiles_block_admin before update on public.profiles
  for each row execute function public.block_admin_self_promote();

-- Employers may change only the status and note of an application, nothing else.
create or replace function public.applications_lock_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.user_id := old.user_id;
    new.vacancy_id := old.vacancy_id;
    new.resume_path := old.resume_path;
    new.resume_name := old.resume_name;
    new.created_at := old.created_at;
  end if;
  return new;
end; $$;

drop trigger if exists applications_lock on public.applications;
create trigger applications_lock before update on public.applications
  for each row execute function public.applications_lock_fields();

-- =====================================================================
-- 4. NEW TABLES
-- =====================================================================
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists messages_application_idx on public.messages (application_id, created_at);

create table if not exists public.feature_interest (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  feature text not null,
  created_at timestamptz not null default now(),
  unique (user_id, feature)
);

-- =====================================================================
-- 5. ROW LEVEL SECURITY POLICIES
-- =====================================================================
alter table public.messages enable row level security;
alter table public.feature_interest enable row level security;

-- profiles: employers can read applicants, and students who chose to be visible
drop policy if exists "employer reads applicants" on public.profiles;
create policy "employer reads applicants" on public.profiles
  for select using (public.is_employer() and public.employer_can_see_student(id));

drop policy if exists "employer reads visible candidates" on public.profiles;
create policy "employer reads visible candidates" on public.profiles
  for select using (public.is_employer() and visible_to_employers and role = 'student');

-- vacancies: employers manage their own
drop policy if exists "employer reads own vacancies" on public.vacancies;
create policy "employer reads own vacancies" on public.vacancies
  for select using (employer_id = auth.uid());

drop policy if exists "employer inserts vacancies" on public.vacancies;
create policy "employer inserts vacancies" on public.vacancies
  for insert with check (employer_id = auth.uid() and public.is_employer());

drop policy if exists "employer updates own vacancies" on public.vacancies;
create policy "employer updates own vacancies" on public.vacancies
  for update using (employer_id = auth.uid()) with check (employer_id = auth.uid());

-- applications
drop policy if exists "own applications insert" on public.applications;
create policy "own applications insert" on public.applications
  for insert with check (
    auth.uid() = user_id
    and status = 'sent'
    and (resume_path is null or resume_path like (auth.uid()::text || '/%'))
  );

drop policy if exists "employer reads applications" on public.applications;
create policy "employer reads applications" on public.applications
  for select using (public.employer_owns_vacancy(vacancy_id));

drop policy if exists "employer updates applications" on public.applications;
create policy "employer updates applications" on public.applications
  for update using (public.employer_owns_vacancy(vacancy_id))
  with check (public.employer_owns_vacancy(vacancy_id));

-- messages: student, the vacancy's employer, or admin
drop policy if exists "messages read" on public.messages;
create policy "messages read" on public.messages
  for select using (public.can_access_application(application_id));

drop policy if exists "messages send" on public.messages;
create policy "messages send" on public.messages
  for insert with check (sender_id = auth.uid() and public.can_access_application(application_id));

-- feature interest
drop policy if exists "interest insert own" on public.feature_interest;
create policy "interest insert own" on public.feature_interest
  for insert with check (auth.uid() = user_id);

drop policy if exists "interest read own" on public.feature_interest;
create policy "interest read own" on public.feature_interest
  for select using (auth.uid() = user_id or public.is_admin());

-- =====================================================================
-- 6. RESUME STORAGE (private bucket, PDF only, 5 MB)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880, array['application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880, allowed_mime_types = array['application/pdf'];

drop policy if exists "resumes owner insert" on storage.objects;
create policy "resumes owner insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "resumes owner read" on storage.objects;
create policy "resumes owner read" on storage.objects
  for select to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "resumes owner delete" on storage.objects;
create policy "resumes owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "resumes admin read" on storage.objects;
create policy "resumes admin read" on storage.objects
  for select to authenticated
  using (bucket_id = 'resumes' and public.is_admin());

drop policy if exists "resumes employer read" on storage.objects;
create policy "resumes employer read" on storage.objects
  for select to authenticated
  using (bucket_id = 'resumes' and public.is_employer() and public.employer_can_read_resume(name));

-- =====================================================================
-- 7. ACCESS RIGHTS FOR THE API ROLES (row security above still decides who sees what)
-- =====================================================================
grant usage on schema public to anon, authenticated;
grant select on public.vacancies to anon, authenticated;
grant insert, update, delete on public.vacancies to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update on public.applications to authenticated;
grant select, insert on public.messages to authenticated;
grant select, insert on public.feature_interest to authenticated;
grant execute on all functions in schema public to anon, authenticated;

-- =====================================================================
-- 8. DEMO VACANCIES (fictional companies, all marked "(demo)").
-- Replace with real vacancies via the Admin tab or employer website before real tests.
-- =====================================================================
delete from public.vacancies
 where company_name in ('Sample Company A', 'Sample Company B', 'Sample Company C');

do $$
begin
  if not exists (select 1 from public.vacancies where company_name = 'Aral Studio (demo)') then
    insert into public.vacancies
      (title, company_name, type, is_remote, city, category, required_experience, experience_level,
       tasks, pay, is_paid, duration, expected_response_days, employer_confirmed, skills_wanted)
    values
    ('Social Media Intern', 'Aral Studio (demo)', 'internship', false, 'Almaty', 'Marketing',
     'No experience required', 'none',
     'Prepare posts and stories for client accounts, track weekly reach, and help plan the content calendar. A mentor reviews your work every week.',
     '100 000 KZT / month', true, '3 months', 5, true, 'Instagram, Canva, Copywriting'),
    ('Content Writer Assistant', 'Kok Media (demo)', 'part-time', true, null, 'Media & Content',
     'No experience required', 'none',
     'Write short articles and product descriptions, proofread texts, and collect ideas for the editorial plan.',
     '120 000 KZT / month', true, null, 7, true, 'Writing, English B1, Research'),
    ('Junior Frontend Developer', 'Silk Road Software (demo)', 'full-time', false, 'Almaty', 'IT & Software',
     'Up to 6 months (pet projects count)', 'up_to_6_months',
     'Build screens in React, fix bugs from the backlog, and take part in code reviews with a senior developer.',
     '250 000 - 300 000 KZT', true, null, 7, true, 'JavaScript, React, Git, HTML/CSS'),
    ('QA Tester Intern', 'Altay Apps (demo)', 'internship', true, null, 'IT & Software',
     'No experience required', 'none',
     'Test new app versions on your own phone, write clear bug reports, and check fixes. Training is provided.',
     'Unpaid, certificate and mentor', false, '2 months', 7, true, 'Attention to detail, English B1'),
    ('Graphic Designer Assistant', 'Zhibek Design (demo)', 'part-time', false, 'Almaty', 'Design',
     'No experience required', 'none',
     'Resize and adapt banners, prepare social media templates, and support the lead designer on client projects.',
     '120 000 KZT / month', true, null, 5, true, 'Figma, Photoshop, Canva'),
    ('UI/UX Design Intern', 'Nomad Labs (demo)', 'internship', true, null, 'Design',
     'Up to 6 months (portfolio projects count)', 'up_to_6_months',
     'Draw app screens in Figma, join user interviews, and prepare clickable prototypes for tests.',
     '150 000 KZT / month', true, '4 months', 7, true, 'Figma, Prototyping, User research'),
    ('Sales Assistant', 'Dala Retail (demo)', 'part-time', false, 'Astana', 'Sales',
     'No experience required', 'none',
     'Help customers in the store, update stock lists, and support promotions on weekends.',
     '130 000 KZT + bonus', true, null, 3, true, 'Communication, Russian, Kazakh'),
    ('Junior Sales Manager', 'Bastau Trade (demo)', 'full-time', false, 'Almaty', 'Sales',
     'Up to 6 months', 'up_to_6_months',
     'Call and email leads, prepare commercial offers, and keep the CRM up to date. Full onboarding in the first 2 weeks.',
     '200 000 - 250 000 KZT', true, null, 7, true, 'Communication, Excel, CRM'),
    ('Customer Support Specialist', 'Kerey Support (demo)', 'part-time', true, null, 'Customer Support',
     'No experience required', 'none',
     'Answer customer chats and emails, record issues in the ticket system, and pass hard cases to senior colleagues.',
     '120 000 KZT / month', true, null, 5, true, 'Russian, English B1, Typing speed'),
    ('Chat Support Intern', 'Saule Commerce (demo)', 'internship', true, null, 'Customer Support',
     'No experience required', 'none',
     'Reply to customer questions in messengers using ready scripts, and learn how an online shop handles returns.',
     '90 000 KZT / month', true, '3 months', 5, true, 'Russian, Kazakh, Politeness'),
    ('Junior Accountant Assistant', 'Tamyr Finance (demo)', 'full-time', false, 'Almaty', 'Finance & Accounting',
     'Up to 6 months', 'up_to_6_months',
     'Enter invoices, prepare documents for the senior accountant, and reconcile simple reports.',
     '180 000 KZT', true, null, 7, true, 'Excel, Accounting basics, 1C'),
    ('Financial Analyst Intern', 'Samal Capital (demo)', 'internship', false, 'Almaty', 'Finance & Accounting',
     'Up to 6 months', 'up_to_6_months',
     'Collect market data, update Excel models, and prepare short summaries for the investment team.',
     '150 000 KZT / month', true, '3 months', 10, true, 'Excel, Finance basics, English B2'),
    ('HR Assistant Intern', 'Alem People (demo)', 'internship', false, 'Almaty', 'HR',
     'No experience required', 'none',
     'Post vacancies, schedule interviews, and help prepare onboarding documents for new employees.',
     '100 000 KZT / month', true, '3 months', 5, true, 'Communication, Organisation, Excel'),
    ('Recruitment Coordinator', 'Zhol Talent (demo)', 'part-time', false, 'Almaty', 'HR',
     'No experience required', 'none',
     'Screen CVs against a checklist, call candidates, and keep the hiring tracker up to date.',
     '140 000 KZT / month', true, null, 5, true, 'Communication, Excel, Attention to detail'),
    ('Video Editor Intern', 'Shanyrak Media (demo)', 'internship', true, null, 'Media & Content',
     'No experience required', 'none',
     'Cut short videos for social media, add subtitles and music, and export in the right formats.',
     '110 000 KZT / month', true, '3 months', 7, true, 'CapCut, Premiere Pro, Creativity'),
    ('Operations Assistant', 'Arqa Logistics (demo)', 'full-time', false, 'Almaty', 'Operations',
     'No experience required', 'none',
     'Track deliveries in the system, call drivers and customers, and prepare daily status reports.',
     '170 000 - 200 000 KZT', true, null, 7, true, 'Excel, Russian, Organisation'),
    ('English Tutor Assistant', 'Bilim Hub (demo)', 'part-time', false, 'Almaty', 'Education',
     'Up to 6 months (tutoring counts)', 'up_to_6_months',
     'Support lessons for school students, check homework, and prepare simple practice materials.',
     '100 000 - 150 000 KZT', true, null, 7, true, 'English B2, Patience, Communication'),
    ('Reporting and Data Entry Assistant', 'Keremet Group (demo)', 'part-time', true, null, 'Operations',
     'No experience required', 'none',
     'Enter data into spreadsheets, check numbers for mistakes, and prepare weekly summaries for managers.',
     '110 000 KZT / month', true, null, 7, true, 'Excel, Google Sheets, Attention to detail'),
    ('Marketing Assistant (Email and Analytics)', 'Saryarqa Brands (demo)', 'full-time', false, 'Astana', 'Marketing',
     'Up to 1 year', 'up_to_1_year',
     'Prepare email campaigns, read weekly analytics, and suggest small improvements to ads.',
     '200 000 KZT', true, null, 10, true, 'Email marketing, Excel, Analytics');
  end if;
end $$;

-- =====================================================================
-- AFTER RUNNING: make yourself admin (works now). Replace the email, then run:
--   update public.profiles set is_admin = true where email = 'you@example.com';
-- =====================================================================
