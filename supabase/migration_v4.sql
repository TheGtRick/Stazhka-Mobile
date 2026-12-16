-- =====================================================================
-- Stazhka migration v4: "Not selected" (rejected) status with a reason
-- Run once in Supabase -> SQL Editor -> New query -> paste -> Run.
-- Safe to run again.
-- =====================================================================

-- 1. New status and columns
alter table public.applications drop constraint if exists applications_status_check;
alter table public.applications add constraint applications_status_check
  check (status in ('sent', 'viewed', 'replied', 'rejected'));

alter table public.applications add column if not exists rejection_reason text;
alter table public.applications add column if not exists rejected_at timestamptz;

alter table public.applications drop constraint if exists applications_rejection_reason_len;
alter table public.applications add constraint applications_rejection_reason_len
  check (rejection_reason is null or char_length(rejection_reason) <= 500);

-- 2. Dates are still set only by the database. A rejection also counts as "viewed".
create or replace function public.applications_track_dates()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- dates are set only here; nudges only by nudge_application()
  if auth.uid() is not null and not public.is_admin() then
    new.viewed_at := old.viewed_at;
    new.replied_at := old.replied_at;
    new.rejected_at := old.rejected_at;
    if coalesce(current_setting('stazhka.nudge', true), '') <> '1' then
      new.nudged_at := old.nudged_at;
      new.nudge_count := old.nudge_count;
    end if;
  end if;

  if new.status is distinct from old.status then
    if new.status in ('viewed', 'replied', 'rejected') and new.viewed_at is null then
      new.viewed_at := now();
    end if;
    if new.status = 'replied' and new.replied_at is null then
      new.replied_at := now();
    end if;
    if new.status = 'rejected' then
      new.rejected_at := now();
    end if;
  end if;

  -- A reason only makes sense for a rejected application.
  if new.status <> 'rejected' then
    new.rejection_reason := null;
    new.rejected_at := null;
  end if;
  return new;
end; $$;

drop trigger if exists applications_dates on public.applications;
create trigger applications_dates before update on public.applications
  for each row execute function public.applications_track_dates();

-- 3. No reminders for an application that already got an answer.
create or replace function public.nudge_application(aid uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a public.applications%rowtype;
  promised int;
begin
  select * into a from public.applications where id = aid and user_id = auth.uid();
  if not found then raise exception 'Application not found.'; end if;
  if a.status = 'replied' then raise exception 'The employer has already replied.'; end if;
  if a.status = 'rejected' then raise exception 'The employer has already answered this application.'; end if;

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

grant execute on function public.nudge_application(uuid) to authenticated;
