/**
 * MockMaster — interviewer voice.
 * 1. Cloud voice (Google Cloud Text-to-Speech through the Supabase `tts` function) when it is
 *    deployed: natural Marathi/Hindi/Tamil/… pronunciation on every phone.
 * 2. Otherwise the phone's own voice for that language.
 *    Marathi falls back to a Hindi voice (same Devanagari script, close pronunciation).
 *    An English voice NEVER reads an Indian language (that caused "firsht"-style speech).
 * 3. If neither exists, the question is shown as text only and the setup page says how
 *    to install the voice.
 */
(function (global) {
  'use strict';
  var cache = {};                 // text|lang → object URL
  var current = null;             // HTMLAudioElement in use
  var cloudFailed = false;

  function cfg() { return global.APP_CONFIG || {}; }
  function ttsUrl() {
    var c = cfg();
    if (c.ttsProxyUrl) return c.ttsProxyUrl;
    if (c.tts && c.tts.cloud === false) return '';
    return c.aiProxyUrl ? String(c.aiProxyUrl).replace(/\/ai-chat\/?$/, '/tts') : '';
  }
  function langInfo(code) { return global.InterviewI18n ? InterviewI18n.lang(code) : { code: code, bcp47: code }; }

  function voices() { try { return (global.speechSynthesis && speechSynthesis.getVoices()) || []; } catch (_) { return []; } }
  function waitVoices() {
    return new Promise(function (res) {
      if (voices().length || !global.speechSynthesis) return res(voices());
      var done = false;
      var finish = function () { if (!done) { done = true; res(voices()); } };
      try { speechSynthesis.addEventListener('voiceschanged', finish, { once: true }); } catch (_) {}
      setTimeout(finish, 1500);
    });
  }
  function findVoice(bcp, code) {
    var vs = voices(), low = String(bcp).toLowerCase();
    var exact = vs.filter(function (v) { return String(v.lang).toLowerCase().replace('_', '-') === low; });
    if (exact.length) return exact.find(function (v) { return /google|natural|neural|online/i.test(v.name); }) || exact[0];
    var pref = vs.filter(function (v) { return String(v.lang).toLowerCase().indexOf(code + '-') === 0 || String(v.lang).toLowerCase() === code; });
    return pref[0] || null;
  }
  /** Which device voice would read this language (and whether it is a stand-in) */
  function deviceVoice(code) {
    var l = langInfo(code);
    var v = findVoice(l.bcp47 || code, code);
    if (v) return { voice: v, lang: l.bcp47, substitute: false };
    if (code === 'mr') { var h = findVoice('hi-IN', 'hi'); if (h) return { voice: h, lang: 'hi-IN', substitute: true }; }
    if (code === 'en') { var e = findVoice('en-US', 'en'); if (e) return { voice: e, lang: e.lang, substitute: false }; }
    return null;
  }

  function splitSentences(text) {
    var parts = String(text).match(/[^.!?।॥\n]+[.!?।॥]?/g) || [text];
    var out = [], buf = '';
    parts.forEach(function (p) { if ((buf + p).length > 180 && buf) { out.push(buf.trim()); buf = p; } else buf += p; });
    if (buf.trim()) out.push(buf.trim());
    return out;
  }

  function stop() {
    try { if (global.speechSynthesis) speechSynthesis.cancel(); } catch (_) {}
    if (current) { try { current.pause(); } catch (_) {} current = null; }
  }

  async function cloudSpeak(text, code, h) {
    var url = ttsUrl();
    if (!url || cloudFailed || navigator.onLine === false) return false;
    var key = code + '|' + text;
    try {
      if (!cache[key]) {
        var token = null;
        try {
          var sb = global.DB && DB.ready ? await DB.ready(3000) : null;
          var s = sb ? await sb.auth.getSession() : null;
          token = s && s.data && s.data.session && s.data.session.access_token;
        } catch (_) {}
        if (!token) return false;
        var ctrl = new AbortController(); var tm = setTimeout(function () { ctrl.abort(); }, 8000);
        var r = await fetch(url, { method: 'POST', signal: ctrl.signal,
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, apikey: cfg().supabaseAnonKey || '' },
          body: JSON.stringify({ text: String(text).slice(0, 900), lang: langInfo(code).bcp47 || code }) });
        clearTimeout(tm);
        if (r.status === 404 || r.status === 503) { cloudFailed = true; return false; }   // not deployed / no key
        if (!r.ok) return false;
        var j = await r.json();
        if (!j.audio) return false;
        var bin = atob(j.audio), u8 = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        cache[key] = URL.createObjectURL(new Blob([u8], { type: 'audio/mpeg' }));
      }
      stop();
      var a = new Audio(cache[key]); current = a;
      a.onplay = function () { h.onstart && h.onstart(); };
      a.onended = a.onerror = function () { if (current === a) current = null; h.onend && h.onend(); };
      await a.play();
      return true;
    } catch (e) { return false; }
  }

  async function deviceSpeak(text, code, h) {
    if (!global.speechSynthesis) return false;
    await waitVoices();
    var dv = deviceVoice(code);
    if (!dv) return false;
    stop();
    var chunks = splitSentences(text), i = 0;
    var rate = (cfg().tts && cfg().tts.defaultRate) || 0.92;
    return new Promise(function (resolve) {
      function next() {
        if (i >= chunks.length) { h.onend && h.onend(); return; }
        var u = new SpeechSynthesisUtterance(chunks[i++]);
        u.voice = dv.voice; u.lang = dv.lang; u.rate = rate; u.pitch = 1;
        if (i === 1) u.onstart = function () { h.onstart && h.onstart(); };
        u.onend = next;
        u.onerror = function () { h.onend && h.onend(); };
        speechSynthesis.speak(u);
      }
      next(); resolve(true);
    });
  }

  /**
   * Speak text in the interview language. Resolves true if something is being spoken.
   * @param {string} text  @param {string} code e.g. 'mr'
   * @param {{onstart?:Function,onend?:Function}} h
   */
  async function speak(text, code, h) {
    h = h || {};
    text = String(text || '').trim();
    if (!text) return false;
    if (await cloudSpeak(text, code, h)) return true;
    if (await deviceSpeak(text, code, h)) return true;
    h.onend && h.onend();
    return false;
  }

  var probe = {};
  /** Is the cloud voice actually deployed? (one tiny request per language, cached) */
  async function cloudWorks(code) {
    if (!ttsUrl() || cloudFailed) return false;
    if (probe[code] != null) return probe[code];
    var silent = { onstart: null, onend: null };
    var ok = false;
    try {
      var key = code + '|' + '.';
      ok = await (async function () {
        var url = ttsUrl(), token = null;
        try { var sb = global.DB && DB.ready ? await DB.ready(3000) : null; var s = sb ? await sb.auth.getSession() : null; token = s && s.data && s.data.session && s.data.session.access_token; } catch (_) {}
        if (!token) return false;
        var r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, apikey: cfg().supabaseAnonKey || '' },
          body: JSON.stringify({ text: '.', lang: langInfo(code).bcp47 || code }) });
        if (r.status === 404 || r.status === 503) cloudFailed = true;
        return r.ok;
      })();
    } catch (_) { ok = false; }
    probe[code] = ok;
    return ok;
  }

  /** For the setup page: can this phone speak the language? */
  async function check(code) {
    await waitVoices();
    var dv = deviceVoice(code);
    var cloud = await cloudWorks(code);
    return { cloud: cloud, device: dv ? dv.voice.name : null, substitute: dv ? dv.substitute : false };
  }

  global.Voice = { speak: speak, stop: stop, check: check, deviceVoice: deviceVoice };
})(window);
