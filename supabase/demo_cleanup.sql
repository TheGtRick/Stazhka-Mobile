-- =====================================================================
-- Stazhka: УДАЛЕНИЕ демо-данных из demo_seed.sql
-- Удаляет только аккаунты @stazhka-demo.test и всё, что к ним привязано
-- (вакансии демо-работодателя, отклики, сообщения, AI-чаты). Реальные данные не трогает.
-- =====================================================================
delete from public.vacancies where employer_id in
  (select id from auth.users where email like '%@stazhka-demo.test');
delete from auth.users where email like '%@stazhka-demo.test';

select count(*) as demo_users_left from auth.users where email like '%@stazhka-demo.test';
