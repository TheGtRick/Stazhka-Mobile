-- =====================================================================
-- Stazhka: ОТКАТ миграции v4 (возврат к схеме v3)
-- Запускать ТОЛЬКО если нужно вернуть всё как было, и после отката кода
-- (старый код не знает статус rejected).
-- Supabase -> SQL Editor -> New query -> вставить -> Run.
-- Внимание: отклики со статусом rejected станут viewed, причины отказа удалятся.
-- =====================================================================

-- 1. Отказы превращаем в "просмотрено"
alter table public.applications disable trigger applications_dates;
update public.applications set status = 'viewed' where status = 'rejected';
alter table public.applications enable trigger applications_dates;

-- 2. Функции версии v3
create or replace function public.applications_track_dates()
returns trigger language plpgsql security definer set search_path = public as $$
begin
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

-- 3. Колонки и ограничения v4
alter table public.applications drop constraint if exists applications_rejection_reason_len;
alter table public.applications drop column if exists rejection_reason;
alter table public.applications drop column if exists rejected_at;

alter table public.applications drop constraint if exists applications_status_check;
alter table public.applications add constraint applications_status_check
  check (status in ('sent', 'viewed', 'replied'));
