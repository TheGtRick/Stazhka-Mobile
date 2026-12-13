# Stazhka Mobile (Expo Go)

React Native app (Expo Router + TypeScript) on top of Supabase. Runs in Expo Go on your phone, no Xcode or Android Studio needed.

## Screens
- **Jobs**: feed with search, filters (internship / part-time / full-time / remote), pull to refresh
- **Vacancy**: required experience, tasks, pay, expected reply time, "beginner-friendly" label, Apply
- **Applications**: tracker with Sent / Viewed / Employer replied + employer note
- **Profile**: university, study stage, skills, CV link, log out
- **Admin** (tab appears only for admins): add/hide vacancies, see applicants + CV, change status, write a note
- **Login / Sign up** (email + password)

## Setup
1. **Database**: Supabase -> SQL Editor -> run `supabase/schema.sql` (same one as the web version).
   Also turn off "Confirm email" in Authentication -> Providers -> Email while testing.
2. **Env**: copy `.env.example` to `.env`, paste your Supabase URL and anon key
   (Project Settings -> API). Keep the `EXPO_PUBLIC_` prefix.
3. **Install**:
   ```
   npm install
   npx expo install --fix
   ```
   `--fix` aligns every package with the Expo SDK version that your Expo Go app supports.
4. **Run**: `npx expo start`, then scan the QR code with Expo Go (Android) or the Camera app (iOS).
   Phone and laptop must be on the same Wi-Fi. If the university Wi-Fi blocks it, use `npx expo start --tunnel`.
5. **Become admin**: sign up in the app, then in the SQL Editor:
   `update public.profiles set is_admin = true where email = 'your@email';`
   Restart the app: the Admin tab appears.

## If something breaks
- "Network request failed": the `.env` values are wrong, or restart with `npx expo start -c` after editing `.env`.
- Version mismatch warning in Expo Go: run `npx expo install expo@latest` then `npx expo install --fix`.
- Empty feed: the SQL was not run, or vacancies are hidden.

## Who does what
- Daniyal: UI polish in `app/` and `src/components/`
- Raiymbek: Supabase, RLS, admin flow, bug fixes
- Nurnazar: real vacancies via the Admin tab, user tests, launch

## Next
1. Replace the sample vacancies with real ones.
2. Push notification when a status changes (expo-notifications).
3. CV file upload (Supabase Storage + expo-document-picker).
4. Employer accounts, then AI CV check after legal review.
5. Build an installable app later with EAS Build (`eas build`) for the final demo.
