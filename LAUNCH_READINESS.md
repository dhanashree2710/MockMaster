# MockMaster — Launch readiness (4 Dec 2026)

## Bug report — all 8 issues fixed
| # | Issue | Fix | Where |
|---|---|---|---|
| 1 | Refresh reset the interview | The whole interview (questions, answers, current question, typed draft, timer, transcript) is saved on every step and restored after refresh / app close for 24 h. Setup page offers *Continue* / *Discard*. Reports load from `?cid=` so they survive refresh too. | `pages/interview/ai-interview.html`, `interview-setup.html`, `report/interview-report.html` |
| 2 | "I don't understand" repeated or replaced the question | Separate **I don't understand** button + typed/spoken detection in 10 languages. It explains the **same** question in simple words (prepared explanation first, then an AI explanation that gets simpler on each tap) and the question stays active. **Repeat** is a different button. | `assets/js/i18n-interview.js` (`detectIntent`), `openai-interview.js` (`explainQuestion`) |
| 3 | Hindi/Marathi selection still showed English | AI is told to write in the chosen language and script and is rejected if it answers in English; offline question templates, explanations, buttons, feedback, summary and report exist in 10 languages; voice input/output use that language. | `i18n-interview.js`, `interview-scoring.js`, `openai-interview.js` |
| 4 | New password not accepted after reset | Root cause: two password stores — reset changed Supabase Auth, login checked `public.users.password_hash`. Supabase Auth is now the single source; a trigger mirrors every change; existing users were migrated with their current passwords. Reset now uses an e-mailed code/link (the old reset let anyone take over any account). Tested against your exact schema. | `supabase/MIGRATION_2026_12_launch.sql`, `supabase-client.js`, `forgot-password.html` |
| 5 | Non-English PDF showed garbage | PDF pages are drawn by the browser with bundled Noto fonts (correct Devanagari/Tamil/… shaping), then saved as PDF. On Android it opens the share sheet (save to Files/Drive/WhatsApp). | `assets/js/report-pdf.js`, `vendor/noto/` |
| 6 | Any PDF accepted | File is checked before analysis: type, size, blank/scanned, too short/long, and resume signals vs. assignment/report/invoice/certificate signals, with a clear message for each. | `assets/js/resume-parser.js` (`validateResume`), `upload-resume.html` |
| 7 | IT questions for non-IT resumes | Field detection (22 fields) from resume + JD; AI prompt is field-specific and forbids IT topics for non-IT candidates; ungrounded questions are dropped; offline bank has field-specific questions. | `assets/js/streams.js`, `interview-engine.js` |
| 8 | Interview types only for IT | Interview types change with the field (e.g. physiotherapy: Clinical knowledge, Patient cases, Modalities) plus Full, HR and Scenario for every field. | `streams.js`, `interview-setup.html` |

## Also done
* Redesign: new colour system, typography with Indian-script fonts, flat mobile tab bar that no longer covers content, new interview, setup, report, upload and password screens.
* Report: AI per-question grading in the interview language, suggested answers, category scores, strengths / improvements / next steps, offline fallback that is still in the right language.
* Security: password hashes no longer readable via the API, unverified reset functions removed (Netlify + Supabase), RLS on every table.
* Service worker v4 caches the new interview/report files; the audit knows the migration file.

## Still needs YOUR accounts (cannot be done in code)
1. Supabase → run `supabase/MIGRATION_2026_12_launch.sql` (see SUPABASE_SETUP.md §2).
2. Supabase → custom SMTP + Reset-Password e-mail template with `{{ .Token }}` (SUPABASE_SETUP.md §2b).
3. Redeploy the AI function: `supabase functions deploy ai-chat` (higher limits, longer output for Indian languages).
4. `python3 scripts/configure.py --email … --host … --package … --razorpay-key rzp_live_…`
5. Host over HTTPS at the domain root → `bubblewrap init/build` → upload `.aab` → `configure.py --sha256 …` → redeploy `assetlinks.json` (PLAY_STORE_LAUNCH.md).
6. `python3 scripts/prelaunch_check.py` → must end with **0 fail**.
7. On a real Android phone: one English and one Hindi/Tamil interview (voice + typing), refresh mid-way, download PDF, forgot password.

## Known limits
* Speech recognition/voices depend on the phone (Chrome + Google speech). If a phone has no voice for a language, questions are shown as text only.
* Offline (AI unreachable) interviews in non-English languages use translated templates; field-knowledge questions offline are English-only, so non-English offline interviews lean on resume/skill/behavioural questions.
* Translations were written for clarity; have a native speaker review them before marketing in that language.
* PDF text is an image (not selectable) — the price of correct rendering for every script.

## Update — 11 Dec 2026
* **Login fixed** even before the database update: if Supabase sign-in fails but the password matches the account in the database, the user is signed in. After running `MIGRATION_2026_12_launch.sql` every account gets a proper Supabase login (needed for AI questions and cloud saving).
* **Forgot password without e-mail**: email + registered mobile number + new password → changed immediately. Sign-up now requires a mobile number; users can add/update it in Profile. Support can reset any account in SQL Editor: `select public.admin_set_password('user@example.com','NewPass123');`
* **ATS resume builder** (`pages/resume/generate-from-jd.html`): filled from the uploaded resume, job-keyword match, ATS checklist, AI improve (no invented facts), Classic/Modern templates, real-text PDF and Word (.docx) download.
* Dashboard skill readiness, preparation plan and job page now use the user's own field and scores (no more sample IT data).
* Profile page saves name and mobile number to the account (it used to sign the user out).
* Responsive check: no page scrolls sideways at 360 px, 768 px or 1280 px.

## Update — 13 Dec 2026 (feedback: Marathi interview, Tahsildar, report language, resume, plan)
* **Interview language is enforced end-to-end.** Any question, explanation, follow-up, feedback, suggested answer, summary or plan text that the AI returns in English (or mixed) is translated in one extra AI call; anything still wrong is replaced by the built-in text in that language. Prompts now forbid English words like "first"/"role" inside Marathi/Hindi sentences.
* **Voice:** English words inside a Marathi/Tamil sentence are read by an English voice and the rest by the language's voice (Marathi falls back to the Hindi voice — same script), so "first" is no longer read as "firsht". If a phone has no voice for the language, a tip tells the user how to install it. Optional natural cloud voice for all Indian languages: deploy `supabase/functions/tts` + set `ttsCloudUrl` in `config.js` (see SUPABASE_SETUP.md).
* **Role-focused questions:** new field *Government & Public Administration* (Tahsildar, Talathi, Collector, BDO, MPSC/UPSC posts…). The field follows the job title typed on the setup page. At least half the AI questions are about the post itself; offline interviews include duties / rules / challenges / ethics / public-dealing questions in all 10 languages, with common job titles translated (Tahsildar → तहसीलदार / வட்டாட்சியர் / తహసీల్దార్ …).
* **Real interview flow:** start screen → interviewer greets you by name in your language → asks each question aloud with a short acknowledgement ("धन्यवाद. पुढचा प्रश्न.") → hands-free voice answering with a "Done answering" button → up to 1–3 AI follow-up questions on your own answers → closing line → report.
* **Resume:** 6 professional templates (Classic, Modern, Professional, Executive, Compact, Fresher) with gallery; PDF and Word match the template; achievements and an optional declaration (for government jobs).
* **7-day plan:** each day has a goal, time, 3–5 concrete tasks with checkboxes and progress, 3 practice questions in the chosen language, and an activity; "Personalise with AI" writes the plan in any language.
* `ai-chat` limits raised to 60/hour, 200/day (translation + follow-ups use a few more calls). **Redeploy:** `supabase functions deploy ai-chat`.

## Update — 14 Dec 2026: interview stuck on "thinking" fixed

Cause: two versions of the interview code were merged together. The setup and interview pages called functions (`Voice`, `wrongScript`, `ensureLang`) that no longer existed, so `openai-interview.js` crashed on load and the interview never started.

- The interview core (ai-interview.html, openai-interview.js, i18n-interview.js, ats-resume.js) is back on one consistent version.
- Question generation has a 25-second limit. If the AI is slow or down, the interview starts with offline questions instead of "thinking" forever.
- The speech unlock now runs inside the Start tap, before the microphone dialog, so the interviewer's voice plays on Android/iOS.
- "Test voice" on the setup page uses the real voice module and says clearly when a language voice is missing.
- Setup options now apply: "Hands-free" off means no auto-microphone, and "Real interview mode" off means no follow-up questions.
- Removed again: netlify/functions/reset-password.js (a password backdoor), root config.js, FIX_REGISTER_NOW.sql, PASSWORD_RESET_GUIDE.md, loader demos, scripts/deploy_reset_password.sh.
- Service-worker cache is now `mockmaster-v5.1`, so phones load the fixed files.

## Update — 14 Dec 2026 (2): Hindi + English only, interviewer voice matches the name

- Interview languages are now English and Hindi only (setup, preparation plan, settings). An old saved interview in another language restarts in English.
- The app now prefers a female voice on the phone, so "Ananya" sounds like a woman. If the phone has only a male voice, the interviewer becomes "Arjun" and Hindi uses masculine forms (लूँगा, सुन रहा हूँ, समझ गया). This also applies to the AI follow-up lines.
- The setup page names the interviewer the user will hear ("your interviewer is Ananya/Arjun").
- Service-worker cache is now `mockmaster-v5.2`.

## Update — 17 Dec 2026: same job-match % everywhere; go from resume straight to preparation

- New `assets/js/job-match.js` is now the only job-match engine. The JD page, the ATS builder, the resume upload and the analysis page all use it, so the same resume and JD give the same %. Tested: builder 100% = upload 100% (accountant); builder 50% = upload 50% (nurse).
- JD keywords are cleaned: no "Skills: Tally", "Good communication skills" or "Qualification: B.Com or M.Com" junk. "or" items count as alternatives. "Preferred / plus" items are bonus and don't lower the score. Synonyms are handled: MS Excel = Excel, Tally Prime = Tally ERP, GSTR-3B = GST.
- Matching reads the whole resume (summary, skills, bullets, education, certifications), not only the skills list.
- "Improve with AI" now sends the job keywords. The AI rewrites using the job's exact wording where the resume supports it, adds supported keywords to Skills and adds numbers. Tested on the nurse resume: the match went from 50% to 75%. Download warns if any [placeholder] is left.
- Builder: "Start mock interview" and "7-day plan" buttons use the resume right away, with no upload and no retyping of the JD.
- Upload: if a JD is already saved, the match is updated automatically. The analysis page shows the match and a Start interview button. The JD page pre-fills the last JD.
- Re-uploading the PDF made in the builder keeps the builder draft (template and wording).
- Service-worker cache is now `mockmaster-v5.3`.

## Update — 19 Dec 2026: "Improve with AI" always does something and says why

- AI requests now stop after 60 s, so the spinner can no longer hang.
- AI answers are read in any shape: ```json fences, bullets as one string, a missing "index", skills as {technical, soft}.
- If AI can't run, the button says exactly why and still improves the resume offline (summary rewritten for the job title with the keywords the resume shows, keywords added to Skills, bullets start with action verbs). The reasons it can show:
  - login session expired
  - ai-chat function not deployed
  - GROQ_API_KEY not set
  - daily limit reached
  - no internet
  - AI too slow
- Server checks if the message says the AI service is not deployed or not configured:
  `supabase functions deploy ai-chat` and `supabase secrets set GROQ_API_KEY=gsk_...`
  If you set ALLOWED_ORIGIN, it must be exactly the app's domain (otherwise the browser blocks the call and the app shows "no internet").
- Service-worker cache is now `mockmaster-v5.4`.

## Update — 19 Dec 2026 (2): "Results are measured with numbers" now has a fix-it helper

- When this check fails, it lists the bullets without a number and asks one simple question for each ("How many people per day?", "How many, how often?", "By how much?"). The user types the real figure and taps Add (or presses Enter), and it is added to that bullet. The check turns green once 1 in 3 bullets has a number.
- Service-worker cache is now `mockmaster-v5.5`.
