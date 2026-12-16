-- =====================================================================
-- Stazhka KPI queries (read-only). Run in Supabase -> SQL Editor.
-- Website visits come from Vercel -> Project -> Analytics.
-- =====================================================================

-- 1. Overview: users, vacancies, applications, answer rate
select
  (select count(*) from public.profiles where role = 'student')                       as students,
  (select count(*) from public.profiles where role = 'employer')                      as employers,
  (select count(*) from public.profiles where role = 'employer'
                                          and verification_status = 'verified')       as verified_employers,
  (select count(*) from public.vacancies where is_active)                             as active_vacancies,
  (select count(*) from public.applications)                                          as applications,
  (select count(*) from public.applications where status in ('replied', 'rejected'))  as answered,
  round(100.0 * (select count(*) from public.applications where status in ('replied', 'rejected'))
        / nullif((select count(*) from public.applications), 0), 1)                   as answer_rate_pct,
  round(100.0 * (select count(*) from public.applications where viewed_at is not null)
        / nullif((select count(*) from public.applications), 0), 1)                   as viewed_rate_pct;

-- 2. Activation: share of students who applied at least once
select
  count(*)                                                           as students,
  count(*) filter (where exists (select 1 from public.applications a where a.user_id = p.id)) as applied_once,
  round(100.0 * count(*) filter (where exists (select 1 from public.applications a where a.user_id = p.id))
        / nullif(count(*), 0), 1)                                    as activation_pct
from public.profiles p
where p.role = 'student';

-- 3. Time to first answer (hours), median and average
select
  round(extract(epoch from percentile_cont(0.5) within group (
        order by coalesce(replied_at, rejected_at) - created_at)) / 3600, 1) as median_hours,
  round(extract(epoch from avg(coalesce(replied_at, rejected_at) - created_at)) / 3600, 1) as avg_hours
from public.applications
where coalesce(replied_at, rejected_at) is not null;

-- 4. Answer kept within the promised reply time
select
  count(*) filter (where coalesce(a.replied_at, a.rejected_at)
                   <= a.created_at + make_interval(days => coalesce(v.expected_response_days, 7))) as on_time,
  count(*) as total
from public.applications a
join public.vacancies v on v.id = a.vacancy_id;

-- 5. Weekly signups and applications
select date_trunc('week', created_at)::date as week,
       count(*) filter (where role = 'student')  as new_students,
       count(*) filter (where role = 'employer') as new_employers
from public.profiles group by 1 order by 1;

select date_trunc('week', created_at)::date as week, count(*) as applications
from public.applications group by 1 order by 1;

-- 6. Most common rejection reasons
select coalesce(rejection_reason, '(no reason)') as reason, count(*)
from public.applications where status = 'rejected'
group by 1 order by 2 desc;

-- 7. AI CV coach usage
select count(distinct user_id) as users, count(*) filter (where role = 'user') as questions
from public.ai_messages;
