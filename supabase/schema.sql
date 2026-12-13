-- Stazhka MVP schema. Paste into Supabase -> SQL Editor -> Run.

-- ========== TABLES ==========
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  university text,
  study_year text,            -- e.g. '4th year', 'graduate'
  skills text,                -- comma separated for MVP
  cv_url text,                -- link to CV (Google Drive etc.) for MVP
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.vacancies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  company_name text not null,
  type text not null check (type in ('internship','part-time','full-time')),
  is_remote boolean not null default false,
  city text default 'Almaty',
  required_experience text not null default 'No experience required',
  tasks text not null,
  pay text,                   -- e.g. '150 000 - 200 000 KZT' or 'Unpaid'
  duration text,              -- for internships
  expected_response_days int default 7,
  contact_link text,
  employer_confirmed boolean not null default false,  -- the "beginner-friendly" label
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  vacancy_id uuid not null references public.vacancies(id) on delete cascade,
  status text not null default 'sent' check (status in ('sent','viewed','replied')),
  note text,                  -- admin note / employer reply summary
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, vacancy_id)
);

-- ========== HELPERS ==========
create or replace function public.is_admin()
returns boolean
language sql security definer set search_path = public stable
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- Create profile row on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep updated_at fresh
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;

drop trigger if exists applications_touch on public.applications;
create trigger applications_touch before update on public.applications
  for each row execute function public.touch_updated_at();

-- Stop normal users from making themselves admin
create or replace function public.block_admin_self_promote()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_admin is distinct from old.is_admin and not public.is_admin() then
    new.is_admin = old.is_admin;
  end if;
  return new;
end; $$;

drop trigger if exists profiles_block_admin on public.profiles;
create trigger profiles_block_admin before update on public.profiles
  for each row execute function public.block_admin_self_promote();

-- ========== ROW LEVEL SECURITY ==========
alter table public.profiles enable row level security;
alter table public.vacancies enable row level security;
alter table public.applications enable row level security;

-- profiles
drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- vacancies: everyone logged in or not can read active ones; only admin writes
drop policy if exists "vacancies public read" on public.vacancies;
create policy "vacancies public read" on public.vacancies
  for select using (is_active or public.is_admin());

drop policy if exists "vacancies admin write" on public.vacancies;
create policy "vacancies admin write" on public.vacancies
  for all using (public.is_admin()) with check (public.is_admin());

-- applications
drop policy if exists "own applications read" on public.applications;
create policy "own applications read" on public.applications
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "own applications insert" on public.applications;
create policy "own applications insert" on public.applications
  for insert with check (auth.uid() = user_id and status = 'sent');

drop policy if exists "admin applications update" on public.applications;
create policy "admin applications update" on public.applications
  for update using (public.is_admin()) with check (public.is_admin());

-- ========== SAMPLE DATA (replace with real vacancies) ==========
insert into public.vacancies
  (title, company_name, type, is_remote, required_experience, tasks, pay, duration, employer_confirmed)
values
  ('Junior Marketing Intern', 'Sample Company A', 'internship', false,
   'No experience required', 'Help with social media posts, simple analytics reports, content calendar.',
   '100 000 KZT / month', '3 months', true),
  ('Customer Support Assistant', 'Sample Company B', 'part-time', true,
   'No experience required', 'Answer customer chats, update CRM records, escalate issues.',
   '120 000 KZT / month', null, true),
  ('Junior Frontend Developer', 'Sample Company C', 'full-time', false,
   'Up to 6 months (pet projects count)', 'Build UI components in React, fix bugs, code reviews with a mentor.',
   '250 000 - 300 000 KZT', null, true);

-- ========== MAKE YOURSELF ADMIN ==========
-- 1) Sign up in the app once. 2) Run (with your email):
-- update public.profiles set is_admin = true where email = 'you@example.com';
