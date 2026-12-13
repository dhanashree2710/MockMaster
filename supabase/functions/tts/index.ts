// MockMaster — natural interviewer voice in Indian languages (optional).
// Google Cloud Text-to-Speech has proper Marathi, Hindi, Tamil, Telugu, Kannada,
// Malayalam, Gujarati, Bengali, Punjabi and Indian-English voices.
//
// Deploy:   supabase functions deploy tts
// Secret:   supabase secrets set GOOGLE_TTS_API_KEY=your_google_cloud_api_key
//           (Google Cloud console → enable "Cloud Text-to-Speech API" → Credentials → API key,
//            restrict the key to that API.)  Free tier: ~1 million characters / month on
//            standard voices, 4 million WaveNet characters for the first year — check current pricing.
// Without the secret this function answers 503 and the app uses the phone's own voice.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGIN = Deno.env.get("ALLOWED_ORIGIN") ?? "*";
const cors = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const LANGS = new Set(["en-IN", "hi-IN", "mr-IN", "gu-IN", "bn-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN", "pa-IN",
  "ur-IN", "en-US", "es-ES", "fr-FR", "de-DE", "pt-BR", "ar-XA", "ja-JP", "cmn-CN"]);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const key = Deno.env.get("GOOGLE_TTS_API_KEY");
  if (!key) return json({ error: "Cloud voice not configured" }, 503);

  // Signed-in users only
  const auth = req.headers.get("Authorization") ?? "";
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: u } = await userClient.auth.getUser();
  if (!u?.user) return json({ error: "Please sign in" }, 401);

  let body: { text?: string; lang?: string };
  try { body = await req.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const text = String(body.text ?? "").trim().slice(0, 900);
  let lang = String(body.lang ?? "en-IN");
  if (lang === "ar-SA") lang = "ar-XA";
  if (lang === "zh-CN") lang = "cmn-CN";
  if (!text) return json({ error: "No text" }, 400);
  if (!LANGS.has(lang)) return json({ error: "Language not supported" }, 400);

  const r = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: lang, ssmlGender: "FEMALE" },
      audioConfig: { audioEncoding: "MP3", speakingRate: 0.95 },
    }),
  });
  if (!r.ok) return json({ error: "Voice service error", detail: (await r.text()).slice(0, 200) }, 502);
  const j = await r.json();
  return json({ audio: j.audioContent });
});
