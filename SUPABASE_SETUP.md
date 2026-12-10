# Supabase setup (Supabase Auth + strict RLS)

## 1. Project
Use your existing project (URL/anon key are already in `assets/js/supabase-client.js`)
or create a new one and paste its **Project URL** + **anon public** key there.
The anon key is public by design; security comes from RLS.

## 2. Run the database script
* **Your current database (already has users):** SQL Editor → paste the whole
  `supabase/MIGRATION_2026_12_launch.sql` → Run. It keeps every user and their password,
  creates their Supabase Auth accounts, fixes the password-reset bug and locks down RLS.
  The two checks at the bottom must return **0 rows** (a few legacy emails in the first
  check is fine — they are repaired automatically on that user's next sign-in).
* **Brand-new project:** run `supabase/schema.sql`, then `supabase/MIGRATION_2026_12_launch.sql`.
* Safe to run again.

## 2b. Password reset e-mail (required)
Password reset now proves the user owns the e-mail (the old "email + new password"
reset let anyone take over any account and is switched off).
1. **Authentication → Emails → SMTP Settings:** add a real SMTP sender (Resend, Brevo,
   Amazon SES, Zoho…). Supabase's built-in sender only mails your own team, so real users
   would never get the code.
2. **Authentication → Email Templates → Reset Password:** make the body include the code:
   ```html
   <h2>Reset your MockMaster password</h2>
   <p>Your code is: <strong style="font-size:22px;letter-spacing:4px">{{ .Token }}</strong></p>
   <p>Or tap: <a href="{{ .ConfirmationURL }}">reset my password</a></p>
   <p>If you did not ask for this, ignore this e-mail.</p>
   ```
3. **Authentication → URL Configuration:** Site URL = `https://YOUR-HOST`, and add
   `https://YOUR-HOST/pages/reset-password.html` to Redirect URLs.
4. Test: Forgot password → code arrives → set new password → sign in with it ✔, old one ✘.

## 3. Deploy the edge functions (AI + payments)

```
supabase functions deploy ai-chat
supabase functions deploy razorpay-order
supabase functions deploy razorpay-verify
supabase secrets set GROQ_API_KEY=gsk_xxx
supabase secrets set RAZORPAY_KEY_ID=rzp_live_xxx RAZORPAY_KEY_SECRET=xxx
supabase secrets set ALLOWED_ORIGIN=https://YOUR-HOST      # your real domain
```
* The Razorpay **secret** lives only here, never in the app. The app only has the public key id.
* Prices are decided in `razorpay-order/index.ts` (`PRICES_INR`) — keep them equal to `Utils.REWARDS` in `assets/js/utils.js`.
* Use `rzp_test_…` keys while testing, then switch to live keys and run
  `python3 scripts/configure.py --razorpay-key rzp_live_xxx`.

**AI model:** `AI_MODEL` (default `llama-3.3-70b-versatile`). Test a Tamil and a Hindi interview before launch; if the questions read unnaturally, switch to a stronger multilingual model your provider offers. Limits: `AI_MAX_PER_HOUR` (40) / `AI_MAX_PER_DAY` (150) per user; one interview uses about 5 calls.

## 4. Test checklist (do this before submitting)
1. Sign up → new row in Table Editor → `users` → dashboard (no email link).
2. Upload a resume → refresh → it is still there (proves insert/select RLS works).
3. Second account: confirm it can **not** see the first account's data.
4. Settings → Delete account → you are signed out; the user is gone from
   Authentication → Users and `public.users`.
5. Pay for one report with a Razorpay TEST card → it unlocks, and a row appears in `reward_purchases`. Edit `mm_redeemed` in DevTools → on the next visit to Rewards it is reset from the server.
6. With the anon key only (no login) try
   `curl "$SUPABASE_URL/rest/v1/users?select=*" -H "apikey: $ANON"` → must return `[]` or 401/permission error.

## Page → table map
| Page | Tables |
|---|---|
| login / signup / reset | Supabase Auth, `users` (auto-created by trigger), `user_progress` |
| dashboard / progress | `user_progress`, `interview_sessions`, `interview_reports` |
| upload-resume / analysis | `resumes`, `resume_profiles` |
| job-description / match | `job_descriptions`, `match_results` |
| preparation-plan | `preparation_plans` |
| interview setup / run / report | `interview_sessions`, `interview_questions`, `interview_answers`, `interview_reports`, `content_reports` |
| AI proxy | `ai_usage_log` (service role only) |
| rewards / payments | `reward_purchases` (read-only for the user), `razorpay_orders` (service role only) |

## Frontend API
`window.DB` in `assets/js/supabase-client.js`:
`register`, `login`, `signOut`, `resetPassword`, `updatePassword`, `deleteAccount`,
`reportContent`, `createResume`, `createJob`, `saveMatch`, `createSession`, `saveReport`, …

## Password reset (email + new password)

Run `supabase/schema.sql` in the SQL Editor. Details and security notes: `PASSWORD_RESET_GUIDE.md`.
