# Stazhka mobile update (v2)

New in the app: PDF resume upload (sent with every application), a clean profile page with an edit screen,
filters (category, experience, location, paid), chat for every application, an "AI CV" tab marked
"Coming next", and 19 demo vacancies.

## Do these steps in order

### 1. Update the database (do this first)
1. Open Supabase, then SQL Editor, then New query.
2. Open `supabase/migration_v2.sql` from this zip, copy everything, paste it, and click Run.
   You should see Success. It is safe to run twice.
3. Make yourself admin (this command did NOT work with the first SQL file; it works now). Use your own email:
   `update public.profiles set is_admin = true where email = 'you@example.com';`

### 2. Copy the new files into your project
Copy the folders `app` and `src` from this zip into your project folder (the one with package.json).
Choose Replace when Windows asks. Do not touch `.env`, `node_modules` or `package.json`.

### 3. Install the one new package and start
In PowerShell, in your project folder:

```
npx expo install expo-document-picker
npx expo start -c
```

Then scan the QR code in Expo Go.

## Quick test checklist
- [ ] Jobs tab shows 19+ vacancies, the Filters button works
- [ ] Sign up a new student account, open Profile, tap Edit profile, fill it in
- [ ] Profile, Upload PDF resume (choose a small PDF), then View opens it
- [ ] Open a vacancy, write a message, tap Apply
- [ ] Applications tab shows the status steps, Open chat shows your message
- [ ] AI CV tab shows "Coming next", tapping "I want this feature" works

## If something goes wrong
- "Cannot find module expo-document-picker": run `npx expo install expo-document-picker` again.
- "permission denied" or "row-level security": the migration was not run, or ended with an error. Run it again and send me the red text.
- Upload fails: the file must be a PDF under 5 MB. Send me the exact message.

## Notes
- The 19 demo vacancies use fictional companies marked "(demo)". Before real tester sessions, add real
  vacancies (Admin tab or the employer website) and tell testers which ones are demos.
- Chat checks for new messages every 4 seconds. It is not instant.
- The AI CV tab is only a "coming next" page. The button records interest in the feature_interest table.
  You can count taps in Supabase: `select count(*) from public.feature_interest;`
