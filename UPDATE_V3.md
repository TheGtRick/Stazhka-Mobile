# Stazhka v3 update (AI CV coach, CV builder, beginner-friendly proof, employer verification)

Do the steps in this order.

## 1. Database
Supabase -> SQL Editor -> run `supabase/migration_v3.sql` (after migration_v2.sql). It is safe to run once.

## 2. Free AI key (Gemini)
1. Open https://aistudio.google.com/apikey and create a key (free, no card).
2. Supabase -> Edge Functions -> Deploy a new function -> name it exactly `cv-ai` -> paste `supabase/functions/cv-ai/index.ts` -> Deploy.
3. Supabase -> Edge Functions -> Secrets -> add `GEMINI_API_KEY` = your key.
   Optional: `GEMINI_MODELS` (comma list, if a model name stops working), `DAILY_LIMIT` (default 30).
   To use Claude instead: `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` (paid key needed).
4. Keep "Verify JWT" ON for the function.

## 3. Mobile app
1. Copy `app/`, `src/` and `.npmrc` over your project (replace files).
2. Install new packages:
   `npx expo install expo-print expo-sharing react-native-webview`
3. `npx expo start -c`

## 4. Employer website
Copy `src/`, `tailwind.config.ts` over `stazhka-employer`, then `npm run dev`.

## 5. Make yourself admin (to review employers)
In SQL Editor: `update profiles set is_admin = true where email = 'YOUR_EMAIL';`
The app then shows an Employers tab in Admin: open a request, check the signals, Approve or Reject with a note.

## Test checklist
- Student: upload PDF resume -> AI CV tab -> ask "Check my CV" -> reply mentions your CV content.
- Profile -> CV builder -> fill, pick template, make PDF -> it becomes your resume.
- Vacancy page shows beginner reasons, hours, skill match, verified label.
- Employer site: Verification page -> send BIN, site, document -> status Pending.
- Admin in app: approve -> employer's vacancies show "Verified employer".
- Apply, then open on the website: status Viewed with date; overdue application shows a reminder button.

## Troubleshooting
- AI says error / 404 model: change `GEMINI_MODELS` secret to a current model name from AI Studio.
- AI 401: you are not logged in, or JWT verification misconfigured.
- npm ERESOLVE: the `.npmrc` file fixes it.
- Verification upload fails: migration_v3 not run (bucket `employer-docs` missing).

## Note on employer checking
BIN check = format and control digit only. It does not prove the company exists; the human reviewer compares with the state register, website, email domain, phone and the document.
