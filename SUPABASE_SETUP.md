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

## 2b. Forgot password (no e-mail needed)
Users reset their password on **Forgot password** with their **email + the mobile
number saved on their account + a new password**. The password changes at once.
* Sign-up now requires a mobile number; existing users can add theirs in **Profile**.
* 5 wrong attempts per email in 24 h locks resets for that email.
* A user with no mobile number saved: reset it for them in SQL Editor:
  `select public.admin_set_password('user@example.com', 'TheirNewPassword1');`
* Nothing to configure in Supabase e-mail settings.

## 2c. Natural interviewer voice (optional, recommended for Indian languages)
Phones read questions with their own voices; some phones/computers have no Marathi, Tamil… voice.
For a natural voice everywhere:
1. Google Cloud console → enable **Cloud Text-to-Speech API** → create an API key (restrict it to that API).
2. `supabase secrets set GOOGLE_TTS_API_KEY=your_key`
3. `supabase functions deploy tts`
4. In `assets/js/config.js` set `ttsCloudUrl: 'https://<project-ref>.supabase.co/functions/v1/tts'`.
Free tier covers about 1–4 million characters a month.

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


## 4. Interviewer voice in Marathi / Hindi / Tamil … (recommended)
Phones often have no Marathi or Tamil voice, or read native text badly. For a natural voice on every phone:
1. Google Cloud console → create/select a project → enable **Cloud Text-to-Speech API** → Credentials → **Create API key** → restrict it to that API.
2. `supabase secrets set GOOGLE_TTS_API_KEY=your_key`
3. `supabase functions deploy tts`
Without it, the app uses the phone's voice (Marathi falls back to a Hindi voice; never an English voice).
Users can also install voices on Android: Settings → Text-to-speech → Google → Install voice data.

## 5. AI quality for Indian languages
* Redeploy after updating: `supabase functions deploy ai-chat`
* `AI_MODEL` decides question quality in Marathi/Tamil/Telugu. If questions read unnaturally, set it to the strongest multilingual model your provider offers (`supabase secrets set AI_MODEL=...`) and test one Marathi and one Tamil interview.
* Limits per user: `AI_MAX_PER_HOUR` (default 80), `AI_MAX_PER_DAY` (300). One interview with follow-up questions uses about 10–15 calls.
