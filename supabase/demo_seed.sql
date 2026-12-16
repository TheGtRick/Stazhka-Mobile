-- =====================================================================
-- Stazhka: ДЕМО-ДАННЫЕ для проверки отказов и KPI-отчётов
-- Запускать ПОСЛЕ migration_v4.sql. Удаление: demo_cleanup.sql.
-- Все демо-аккаунты имеют почту @stazhka-demo.test, пароль Demo12345!
--   Работодатель: demo.employer@stazhka-demo.test (верифицирован, 4 вакансии)
--   Студенты:     demo.student1 ... demo.student12 @stazhka-demo.test
--   demo.student1 имеет отклики со статусами Replied, Not selected и Sent.
-- Повторный запуск сначала удаляет старые демо-данные.
-- =====================================================================
do $$
declare
  pw text := extensions.crypt('Demo12345!', extensions.gen_salt('bf'));
  emp uuid := gen_random_uuid();
  stu uuid[] := '{}';
  vac uuid[] := '{}';
  uid uuid;
  app uuid;
  s_created timestamptz;
  a_created timestamptz;
  answered timestamptz;
  k int;
  st text;
  reasons text[] := array[
    'We chose a candidate whose skills match this role more closely.',
    'The position has already been filled.',
    'We need someone available for more hours or a different schedule.',
    'We are looking for different skills for this role right now.',
    'Please add a portfolio link to your CV and apply again next month.'];
  first_names text[] := array['Aruzhan','Dias','Aigerim','Nurlan','Dana','Timur',
                              'Madina','Arman','Zhanel','Yerlan','Kamila','Sanzhar'];
  unis text[] := array['SDU','KBTU','AITU','Narxoz','KIMEP','Satbayev University'];
  i int; j int;
begin
  -- clean previous demo run
  delete from public.vacancies where employer_id in
    (select id from auth.users where email like '%@stazhka-demo.test');
  delete from auth.users where email like '%@stazhka-demo.test';

  -- helper: create one auth user (profile is created by the signup trigger)
  for i in 0..12 loop
    uid := case when i = 0 then emp else gen_random_uuid() end;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
      case when i = 0 then 'demo.employer@stazhka-demo.test'
           else 'demo.student' || i || '@stazhka-demo.test' end,
      pw, now(), '{"provider":"email","providers":["email"]}'::jsonb,
      case when i = 0 then jsonb_build_object('full_name','Demo HR','role','employer',
                                              'company_name','Demo Company (seed)')
           else jsonb_build_object('full_name', first_names[i] || ' Demo') end,
      now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), uid, uid::text,
      jsonb_build_object('sub', uid::text, 'email',
        case when i = 0 then 'demo.employer@stazhka-demo.test'
             else 'demo.student' || i || '@stazhka-demo.test' end,
        'email_verified', true),
      'email', now(), now(), now());
    if i > 0 then stu := stu || uid; end if;
  end loop;

  -- employer: verified, registered 40 days ago
  update public.profiles set role = 'employer', company_name = 'Demo Company (seed)',
    verification_status = 'verified', verified_at = now() - interval '38 days',
    created_at = now() - interval '40 days'
  where id = emp;

  -- students: registered over the last 5 weeks; 10-12 never apply (activation < 100%)
  for i in 1..12 loop
    update public.profiles set role = 'student', university = unis[1 + (i % 6)],
      study_year = (1 + i % 4) || ' year', skills = 'Excel, English B2, Canva',
      visible_to_employers = (i % 2 = 0),
      created_at = now() - make_interval(days => 36 - i * 3)
    where id = stu[i];
  end loop;

  -- 4 vacancies of the demo employer
  insert into public.vacancies (title, company_name, type, is_remote, city, category,
    required_experience, experience_level, tasks, pay, duration, expected_response_days,
    employer_confirmed, is_active, skills_wanted, employer_id, created_at)
  values
    ('SMM Intern (demo)', 'Demo Company (seed)', 'internship', true, null, 'Marketing',
     'No experience required', 'none', 'Plan posts, write captions, and collect weekly Instagram stats.',
     '100 000 KZT / month', '3 months', 5, true, true, 'Instagram, Canva', emp, now() - interval '36 days'),
    ('Junior Data Analyst (demo)', 'Demo Company (seed)', 'part-time', false, 'Almaty', 'IT & Software',
     'Up to 6 months (pet projects count)', 'up_to_6_months', 'Clean sales data and build simple dashboards.',
     '200 000 KZT / month', null, 7, true, true, 'Excel, SQL', emp, now() - interval '36 days'),
    ('Sales Assistant (demo)', 'Demo Company (seed)', 'part-time', false, 'Almaty', 'Sales',
     'No experience required', 'none', 'Call warm leads and keep the CRM up to date.',
     '150 000 KZT / month', null, 7, true, true, 'Communication, Russian, Kazakh', emp, now() - interval '36 days'),
    ('HR Intern (demo)', 'Demo Company (seed)', 'internship', true, null, 'HR',
     'No experience required', 'none', 'Screen CVs against a checklist and schedule interviews.',
     'Unpaid, certificate and mentor', '2 months', 10, true, true, 'Attention to detail', emp, now() - interval '36 days');
  select array_agg(id order by expected_response_days, title) into vac
    from public.vacancies where employer_id = emp;

  -- applications from students 1..9 (2-3 each) with mixed statuses and answer times
  for i in 1..9 loop
    s_created := now() - make_interval(days => 36 - i * 3);
    for j in 1..4 loop
      continue when (i + j) % 3 = 0;
      k := (i + j * 6) % 8;
      st := (array['replied','rejected','viewed','sent','replied','rejected','sent','replied'])[k + 1];
      a_created := s_created + make_interval(days => j - 1, hours => 2 + i);
      answered := least(a_created + make_interval(hours => 6 + ((i * 7 + j * 13) % 9) * 20),
                        now() - interval '1 hour');
      insert into public.applications (user_id, vacancy_id, status, created_at, updated_at,
        viewed_at, replied_at, rejected_at, rejection_reason)
      values (stu[i], vac[j], st, a_created, coalesce(
          case when st in ('replied','rejected') then answered end, a_created),
        case when st = 'sent' then null else a_created + interval '3 hours' end,
        case when st = 'replied' then answered end,
        case when st = 'rejected' then answered end,
        case when st = 'rejected' then reasons[1 + (i + j) % 5] end)
      returning id into app;

      insert into public.messages (application_id, sender_id, body, created_at)
      values (app, stu[i], 'Hello! I am very interested in this position. My CV is attached.',
              a_created + interval '1 minute');
      if st = 'replied' then
        insert into public.messages (application_id, sender_id, body, created_at)
        values (app, emp, 'Thank you for applying! Can you come for a short interview this week?', answered);
      end if;
    end loop;
  end loop;

  -- AI CV coach usage by a few students
  for i in 1..5 loop
    insert into public.ai_messages (user_id, role, content, created_at) values
      (stu[i], 'user', 'How can I improve my CV for an internship?', now() - make_interval(days => i)),
      (stu[i], 'assistant', 'Add 2-3 projects with results in numbers and list your tools.', now() - make_interval(days => i));
  end loop;
end $$;

-- quick check
select status, count(*) from public.applications a
join public.profiles p on p.id = a.user_id
where p.email like '%@stazhka-demo.test' group by 1 order by 1;
