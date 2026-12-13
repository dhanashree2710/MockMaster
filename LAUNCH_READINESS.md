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


## Update — 13 Dec 2026 (feedback: Marathi, Tahsildar, resume, plan, report)
| Feedback | Fix |
|---|---|
| Marathi chosen but voice spoke English / bad pronunciation ("firsht") | New voice engine: never reads an Indian language with an English voice; Marathi uses a Hindi voice if no Marathi voice is installed; optional natural Google Cloud voice (`supabase/functions/tts`). Questions are written in pure Marathi — no English words like "role"/"first"; posts and terms in Devanagari (तहसीलदार). Setup shows whether the phone has the voice, with a **Test voice** button. |
| Role "Tahsildar": no questions about it | New field **Government & Civil Services** (Tahsildar, Naib Tahsildar, Collector, Talathi, BDO, MPSC/UPSC posts…) with types Administration, Laws & powers, Governance; questions in Marathi, Hindi and English (7/12, mutation, RTI, Executive Magistrate powers, floods, farmer compensation…). The field now follows the post typed. AI must make 60% of questions about the post itself. |
| Report suggested answers in English (Marathi/Hindi) | Every AI output is checked; anything in English is translated; anything still English is replaced by feedback in the chosen language. Same for questions, explanations, summary. |
| Interview should feel real | Interviewer greets by name and post, acknowledges each answer, asks follow-up questions when an answer is vague, hands-free mode (mic opens after each question), explanations are spoken too. |
| Resume not in proper format | Four designed ATS templates (Classic, Modern, Executive, Compact), same look in preview, PDF and Word. |
| 7-day plan too thin | Each day: goal, time, 4–6 checkable tasks with progress saved, practice questions, tips; **Build with AI** creates a plan for the post in the chosen language. |
