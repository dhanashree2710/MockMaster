// MockMaster — natural interviewer voice for every Indian language (optional).
// Uses Google Cloud Text-to-Speech. Deploy:
//   supabase secrets set GOOGLE_TTS_API_KEY=your_key
//   supabase functions deploy tts
// Then set ttsCloudUrl in assets/js/config.js to https://<project>.supabase.co/functions/v1/tts
// Free tier: 1M WaveNet / 4M standard characters per month (~10,000 interviews).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const ALLOWED = new Set(["en-IN","hi-IN","mr-IN","gu-IN","bn-IN","ta-IN","te-IN","kn-IN","ml-IN","pa-IN","ur-IN",
  "es-ES","fr-FR","de-DE","pt-BR","ar-XA","ja-JP","cmn-CN"]);
const MAP: Record<string,string> = { "ar-SA": "ar-XA", "zh-CN": "cmn-CN", "or-IN": "hi-IN", "as-IN": "bn-IN" };

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const key = Deno.env.get("GOOGLE_TTS_API_KEY");
  if (!key) return json({ error: "TTS not configured" }, 501);

  const auth = req.headers.get("Authorization") ?? "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: u } = await sb.auth.getUser();
  if (!u?.user) return json({ error: "Please sign in" }, 401);

  let body: { text?: string; lang?: string };
  try { body = await req.json(); } catch { return json({ error: "Bad JSON" }, 400); }
  const text = String(body.text ?? "").trim().slice(0, 1500);
  let lang = String(body.lang ?? "en-IN");
  lang = MAP[lang] ?? lang;
  if (!text) return json({ error: "No text" }, 400);
  if (!ALLOWED.has(lang)) lang = "en-IN";

  const r = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${key}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: lang, ssmlGender: "FEMALE" },
      audioConfig: { audioEncoding: "MP3", speakingRate: 0.95 },
    }),
  });
  if (!r.ok) return json({ error: "TTS failed", detail: (await r.text()).slice(0, 300) }, 502);
  const out = await r.json();
  return json({ audio: out.audioContent });
});
