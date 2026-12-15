/**
 * MockMaster — interviewer voice.
 *
 * Why: a Marathi/Tamil question read by an English voice (or English words read by a
 * Marathi voice, e.g. "first" → "firsht") sounds wrong. So:
 *  1. If a cloud voice is configured (APP_CONFIG.ttsCloudUrl → supabase/functions/tts),
 *     the whole sentence is spoken by a native Google voice for that language.
 *  2. Otherwise the device voice is used, splitting the sentence into script runs:
 *     the language's own script is read by that language's voice (Marathi falls back to
 *     the Hindi voice, which reads Devanagari correctly), and English words/tool names
 *     are read by an Indian-English voice.
 *  3. If the device has no voice for the language at all, nothing is read aloud and the
 *     caller is told, so the app can show the text and a tip to install the voice.
 */
(function (global) {
  'use strict';

  var FALLBACK = { mr: ['hi'], ne: ['hi'], as: ['bn'], kok: ['mr', 'hi'] };
  var SCRIPT = {
    hi: /[ऀ-ॿ]/, mr: /[ऀ-ॿ]/, bn: /[ঀ-৿]/, as: /[ঀ-৿]/, gu: /[઀-૿]/,
    pa: /[਀-੿]/, ta: /[஀-௿]/, te: /[ఀ-౿]/, kn: /[ಀ-೿]/, ml: /[ഀ-ൿ]/,
    or: /[଀-୿]/, ur: /[؀-ۿ]/, ar: /[؀-ۿ]/, ja: /[぀-ヿ一-鿿]/, zh: /[一-鿿]/
  };
  var BCP = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN', gu: 'gu-IN', bn: 'bn-IN', ta: 'ta-IN', te: 'te-IN', kn: 'kn-IN', ml: 'ml-IN', pa: 'pa-IN',
    or: 'or-IN', ur: 'ur-IN', as: 'as-IN', es: 'es-ES', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR', ar: 'ar-SA', ja: 'ja-JP', zh: 'zh-CN' };

  var voices = [];
  var ready = new Promise(function (resolve) {
    if (!('speechSynthesis' in global)) return resolve([]);
    function load() { voices = speechSynthesis.getVoices() || []; if (voices.length) resolve(voices); }
    load();
    try { speechSynthesis.addEventListener('voiceschanged', load); } catch (_) { speechSynthesis.onvoiceschanged = load; }
    setTimeout(function () { load(); resolve(voices); }, 1800);
  });

  // Voice gender is not exposed by the Web Speech API, so we read it from well-known voice names.
  var FEMALE = /female|woman|swara|kalpana|heera|neerja|lekha|veena|aditi|raveena|kajal|aarti|ananya|zira|samantha|karen|-x-hia|-x-hic|-x-ena|-x-enc|^google हिन्दी$/i;
  var MALE = /(^|[^e])male|hemant|madhur|ravi\b|prabhat|rishi|kunal|arjun|david|daniel|aaron|fred|rocko|-x-hid|-x-hie|-x-end|-x-ene/i;
  function genderOf(v) {
    if (!v) return 'unknown';
    var n = String(v.name || '') + ' ' + String(v.voiceURI || '');
    if (FEMALE.test(n.trim()) || FEMALE.test(String(v.name || ''))) return 'female';
    if (MALE.test(n)) return 'male';
    return 'unknown';
  }
  // Prefer a woman's voice (the interviewer is "Ananya"), then quality
  function score(v) {
    var g = genderOf(v);
    return (g === 'female' ? 6 : g === 'male' ? -6 : 0) + (/google|natural|neural|online|premium|enhanced/i.test(v.name) ? 2 : 0) + (v.localService ? 0 : 1);
  }
  function voiceFor(code) {
    var want = (BCP[code] || code).toLowerCase();
    var exact = voices.filter(function (v) { return String(v.lang).toLowerCase().replace('_', '-') === want; });
    if (!exact.length) exact = voices.filter(function (v) { return String(v.lang).toLowerCase().indexOf(code + '-') === 0 || String(v.lang).toLowerCase() === code; });
    exact.sort(function (a, b) { return score(b) - score(a); });
    return exact[0] || null;
  }
  function englishVoice() {
    return voiceFor('en') || voices.filter(function (v) { return /^en/i.test(v.lang); }).sort(function (a, b) { return score(b) - score(a); })[0] || null;
  }
  /** voice + BCP tag for a language, following script-compatible fallbacks */
  function nativeVoice(code) {
    var v = voiceFor(code);
    if (v) return { voice: v, lang: v.lang, via: code };
    var fb = FALLBACK[code] || [];
    for (var i = 0; i < fb.length; i++) { v = voiceFor(fb[i]); if (v) return { voice: v, lang: v.lang, via: fb[i] }; }
    return null;
  }

  /** split "तुमचा AutoCAD अनुभव सांगा" into [{native}, {latin:'AutoCAD'}, {native}] */
  function runs(text, code) {
    var re = SCRIPT[code];
    if (!re) return [{ t: text, latin: false }];
    var out = [], cur = '', curLatin = null;
    String(text).split(/(\s+)/).forEach(function (tok) {
      if (/^\s+$/.test(tok) || !tok) { cur += tok; return; }
      var isLatin = /[A-Za-z]/.test(tok) && !re.test(tok);
      if (curLatin === null) curLatin = isLatin;
      if (isLatin !== curLatin) { if (cur.trim()) out.push({ t: cur.trim(), latin: curLatin }); cur = ''; curLatin = isLatin; }
      cur += tok;
    });
    if (cur.trim()) out.push({ t: cur.trim(), latin: !!curLatin });
    // single short English words inside a sentence are usually names/tools — merge numbers/punctuation into neighbours
    return out;
  }

  var audioEl = null, queueToken = 0;

  function cancel() {
    queueToken++;
    try { if ('speechSynthesis' in global) speechSynthesis.cancel(); } catch (_) {}
    try { if (audioEl) { audioEl.pause(); audioEl.src = ''; } } catch (_) {}
  }

  async function cloudSpeak(text, code, cb) {
    var url = global.APP_CONFIG && APP_CONFIG.ttsCloudUrl;
    if (!url) return false;
    var token = null;
    try { token = global.DB && DB.getAccessToken ? await DB.getAccessToken() : null; } catch (_) {}
    if (!token) return false;
    var my = ++queueToken;
    try {
      var headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token };
      try { if (typeof SUPABASE_ANON_KEY !== 'undefined') headers.apikey = SUPABASE_ANON_KEY; } catch (_) {}
      var res = await fetch(url, { method: 'POST', headers: headers, body: JSON.stringify({ text: String(text).slice(0, 1500), lang: BCP[code] || 'en-IN' }) });
      if (!res.ok) return false;
      var data = await res.json();
      if (!data.audio || my !== queueToken) return my !== queueToken;
      audioEl = audioEl || new Audio();
      audioEl.src = 'data:audio/mp3;base64,' + data.audio;
      audioEl.onplay = function () { cb.onstart && cb.onstart(); };
      audioEl.onended = audioEl.onerror = function () { cb.onend && cb.onend(); };
      await audioEl.play();
      return true;
    } catch (e) { console.warn('cloud tts', e && e.message); return false; }
  }

  /**
   * @returns {Promise<{spoken:boolean, reason?:string, via?:string}>}
   */
  async function speak(text, code, cb) {
    cb = cb || {};
    text = String(text || '').trim();
    if (!text) return { spoken: false, reason: 'empty' };
    cancel();
    if (await cloudSpeak(text, code, cb)) return { spoken: true, via: 'cloud' };
    if (!('speechSynthesis' in global)) return { spoken: false, reason: 'unsupported' };
    await ready;
    var nat = code === 'en' ? { voice: englishVoice(), lang: 'en-IN', via: 'en' } : nativeVoice(code);
    var hasNativeScript = SCRIPT[code] ? SCRIPT[code].test(text) : true;
    if (!nat || !nat.voice) {
      if (code !== 'en' && hasNativeScript) return { spoken: false, reason: 'no_voice' };
      nat = { voice: englishVoice(), lang: 'en-IN', via: 'en' };
    }
    var en = englishVoice();
    var parts = runs(text, code);
    var cfg = (global.APP_CONFIG && APP_CONFIG.tts) || {};
    var my = ++queueToken, started = false;
    parts.forEach(function (p, i) {
      var useEn = p.latin && en && code !== 'en';
      var u = new SpeechSynthesisUtterance(p.t);
      u.voice = useEn ? en : nat.voice;
      u.lang = useEn ? (en.lang || 'en-IN') : (nat.voice && nat.voice.lang) || nat.lang;
      u.rate = cfg.defaultRate || 0.95; u.pitch = cfg.defaultPitch || 1;
      u.onstart = function () { if (!started && my === queueToken) { started = true; cb.onstart && cb.onstart(); } };
      if (i === parts.length - 1) u.onend = u.onerror = function () { if (my === queueToken) cb.onend && cb.onend(); };
      speechSynthesis.speak(u);
    });
    return { spoken: true, via: nat.via };
  }

  /** Does this device have a voice for the language (directly or via a script fallback)? */
  async function hasVoice(code) {
    if (global.APP_CONFIG && APP_CONFIG.ttsCloudUrl) return true;
    await ready;
    return code === 'en' ? !!englishVoice() : !!nativeVoice(code);
  }

  /** 'female' | 'male' for the voice that will read this language ('female' when unknown or cloud) */
  async function gender(code) {
    if (global.APP_CONFIG && APP_CONFIG.ttsCloudUrl) return 'female';
    if (!('speechSynthesis' in global)) return 'female';
    await ready;
    var nat = code === 'en' ? { voice: englishVoice() } : nativeVoice(code);
    return genderOf(nat && nat.voice) === 'male' ? 'male' : 'female';
  }

  global.MMVoice = { speak: speak, cancel: cancel, hasVoice: hasVoice, runs: runs, ready: ready, gender: gender, genderOf: genderOf };
})(window);
