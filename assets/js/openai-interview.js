/**
 * MockMaster — AI Interview Question Agent
 * Production path: calls YOUR Supabase Edge Function (APP_CONFIG.aiProxyUrl) with the
 * user's login token — no API key ever ships in the app.
 * Optional "advanced" path: user's own Groq/Gemini/OpenAI key from Settings.
 * Generates questions tailored to resume + job description with mixed types
 * and progression basic → intermediate → advanced.
 * Falls back to local InterviewQuestions banks when key missing or API fails.
 */
(function (global) {
  function readStored(key) {
    try {
      return (localStorage.getItem(key) || '').trim();
    } catch (_) {
      return '';
    }
  }

  /**
   * Keys from localStorage (Settings page) win over empty config.js.
   * config.js stays empty so the repo is safe to push to GitHub.
   * Works on any phone/PC after the user pastes their free key once.
   */
  function getConfig() {
    const c = global.APP_CONFIG || {};
    const keys = global.STORAGE_KEYS || {};

    const storedProvider = readStored(keys.aiProvider || 'ipa_ai_provider');
    const groqKey = readStored(keys.groqApiKey || 'ipa_groq_key') || (c.groqApiKey || '').trim();
    const geminiKey = readStored(keys.geminiApiKey || 'ipa_gemini_key') || (c.geminiApiKey || '').trim();
    const openaiKey = readStored(keys.openaiApiKey || 'ipa_openai_key') || (c.openaiApiKey || '').trim();

    var provider = (storedProvider || c.aiProvider || '').toLowerCase();
    if (!provider) {
      if (groqKey) provider = 'groq';
      else if (geminiKey) provider = 'gemini';
      else if (openaiKey) provider = 'openai';
      else provider = 'groq';
    }

    return {
      provider: provider,
      groqKey: groqKey,
      groqModel: c.groqModel || 'llama-3.3-70b-versatile',
      groqBase: (c.groqBaseUrl || 'https://api.groq.com/openai/v1').replace(/\/$/, ''),
      geminiKey: geminiKey,
      geminiModel: c.geminiModel || 'gemini-2.0-flash',
      openaiKey: openaiKey,
      openaiModel: c.openaiModel || 'gpt-4o-mini',
      openaiBase: (c.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '')
    };
  }

  function proxyUrl() {
    var c = global.APP_CONFIG || {};
    return (c.aiProxyUrl || '').trim();
  }

  function hasOwnKey() {
    var c = getConfig();
    return !!(c.groqKey || c.geminiKey || c.openaiKey);
  }

  function isConfigured() {
    if (proxyUrl()) return true;           // server-side key (recommended)
    var c = getConfig();
    if (c.provider === 'groq') return !!c.groqKey;
    if (c.provider === 'gemini') return !!c.geminiKey;
    if (c.provider === 'openai') return !!c.openaiKey;
    return hasOwnKey();
  }

  /** Call the Edge Function proxy with the signed-in user's token */
  async function chatProxy(messages, temperature) {
    var token = null;
    try { token = global.DB && DB.getAccessToken ? await DB.getAccessToken() : null; } catch (_) {}
    if (!token) throw new Error('Please sign in to use AI questions');
    var headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token };
    try { if (typeof SUPABASE_ANON_KEY !== 'undefined') headers.apikey = SUPABASE_ANON_KEY; } catch (_) {}
    var res = await fetch(proxyUrl(), {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({ messages: messages, temperature: temperature == null ? 0.6 : temperature })
    });
    if (!res.ok) {
      var err = await res.json().catch(function () { return {}; });
      var e = new Error(err.error || ('AI service error ' + res.status));
      e.status = res.status;
      throw e;
    }
    var data = await res.json();
    return extractJson(data.content);
  }

  function extractJson(text) {
    if (!text) throw new Error('Empty AI response');
    const cleaned = String(text).replace(/```json\s*/gi, '').replace(/```/g, '').trim();
    try {
      return JSON.parse(cleaned);
    } catch (_) {
      const m = cleaned.match(/\{[\s\S]*\}/);
      if (m) return JSON.parse(m[0]);
      throw new Error('Could not parse JSON from AI');
    }
  }

  async function chatOpenAICompatible(baseUrl, apiKey, model, messages, temperature) {
    if (!apiKey) throw new Error('API key not configured');
    const res = await fetch(baseUrl + '/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + apiKey
      },
      body: JSON.stringify({
        model: model,
        temperature: temperature == null ? 0.6 : temperature,
        response_format: { type: 'json_object' },
        messages: messages
      })
    });
    if (!res.ok) {
      const errText = await res.text().catch(function () { return ''; });
      throw new Error('HTTP ' + res.status + ' ' + errText.slice(0, 240));
    }
    const data = await res.json();
    const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    return extractJson(content);
  }

  async function chatGemini(messages, temperature) {
    const c = getConfig();
    if (!c.geminiKey) throw new Error('Gemini API key not configured');

    var systemText = '';
    var contents = [];
    messages.forEach(function (m) {
      if (m.role === 'system') {
        systemText += (systemText ? '\n' : '') + m.content;
      } else if (m.role === 'user') {
        contents.push({ role: 'user', parts: [{ text: m.content }] });
      } else if (m.role === 'assistant') {
        contents.push({ role: 'model', parts: [{ text: m.content }] });
      }
    });
    if (systemText && contents.length) {
      contents[0].parts[0].text = systemText + '\n\n' + contents[0].parts[0].text;
    }

    var model = c.geminiModel || 'gemini-2.0-flash';
    var url =
      'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(model) +
      ':generateContent?key=' +
      encodeURIComponent(c.geminiKey);

    var res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: contents,
        generationConfig: {
          temperature: temperature == null ? 0.6 : temperature,
          responseMimeType: 'application/json'
        }
      })
    });
    if (!res.ok) {
      var errText = await res.text().catch(function () { return ''; });
      throw new Error('Gemini HTTP ' + res.status + ' ' + errText.slice(0, 240));
    }
    var data = await res.json();
    var text =
      data.candidates &&
      data.candidates[0] &&
      data.candidates[0].content &&
      data.candidates[0].content.parts &&
      data.candidates[0].content.parts.map(function (p) { return p.text || ''; }).join('');
    return extractJson(text);
  }

  async function chatDirect(messages, temperature) {
    var c = getConfig();
    if (c.provider === 'gemini') return chatGemini(messages, temperature);
    if (c.provider === 'groq') {
      return chatOpenAICompatible(c.groqBase, c.groqKey, c.groqModel, messages, temperature);
    }
    return chatOpenAICompatible(c.openaiBase, c.openaiKey, c.openaiModel, messages, temperature);
  }

  async function chat(messages, temperature) {
    if (proxyUrl()) {
      try {
        return await chatProxy(messages, temperature);
      } catch (e) {
        // Rate-limited or not signed in: don't silently burn a personal key.
        if (e && (e.status === 429 || e.status === 401)) throw e;
        // Proxy down / not deployed: fall back to user's own key if they set one
        if (!hasOwnKey()) throw e;
        console.warn('AI proxy unavailable, using personal key', e && e.message);
      }
    }
    return chatDirect(messages, temperature);
  }

  function toList(v) { return Array.isArray(v) ? v : (v ? String(v).split(/[,;|]/) : []); }

  function langInfo(code) {
    var I = global.InterviewI18n;
    var l = I ? I.lang(code || 'en') : { code: 'en', name: 'English', native: 'English' };
    return l;
  }
  function langInstruction(code) {
    var l = langInfo(code);
    if (l.code === 'en') return 'Write in clear, simple English.';
    return 'OUTPUT LANGUAGE: ' + l.name + ' (' + l.native + ') ONLY, in its native script — NOT English, NOT Latin-letter transliteration, and NO mixing of English words ' +
      '(say "first", "role", "experience", "team" etc. with the proper ' + l.name + ' words). Only names of software, tools, laws/acts, exams and proper nouns may stay in English (e.g. "AutoCAD", "RTI Act", "GST"). ' +
      'Use natural, polite, spoken ' + l.name + ' exactly as a real interviewer in India would speak it.';
  }
  // ---- Language enforcement -------------------------------------------------
  var SCRIPT = {
    hi: /[\u0900-\u097F]/g, mr: /[\u0900-\u097F]/g, bn: /[\u0980-\u09FF]/g, as: /[\u0980-\u09FF]/g, gu: /[\u0A80-\u0AFF]/g,
    pa: /[\u0A00-\u0A7F]/g, ta: /[\u0B80-\u0BFF]/g, te: /[\u0C00-\u0C7F]/g, kn: /[\u0C80-\u0CFF]/g, ml: /[\u0D00-\u0D7F]/g,
    or: /[\u0B00-\u0B7F]/g, ur: /[\u0600-\u06FF]/g, ar: /[\u0600-\u06FF]/g, ja: /[\u3040-\u30FF\u4E00-\u9FFF]/g, zh: /[\u4E00-\u9FFF]/g
  };
  /** true when most letters of `text` are in the script of `code` (Latin-script languages always pass) */
  function inLanguage(text, code) {
    var re = SCRIPT[code];
    if (!re || !text) return true;
    var t = String(text).replace(/\[[^\]]*\]/g, '');
    var target = (t.match(re) || []).length;
    var latin = (t.match(/[A-Za-z]/g) || []).length;
    return target > 0 && target >= latin * 1.5;
  }
  /**
   * Make sure every listed field is in the interview language. Strings that came back in
   * English (or mixed) are translated in ONE extra AI call. Returns false if anything is still wrong.
   */
  async function ensureLanguage(list, fields, code) {
    if (!SCRIPT[code] || !list || !list.length) return true;
    var refs = [];
    list.forEach(function (o, i) {
      fields.forEach(function (f) {
        var v = o && o[f];
        if (Array.isArray(v)) v.forEach(function (x, j) { if (x && !inLanguage(x, code)) refs.push({ i: i, f: f, j: j, text: String(x) }); });
        else if (v && !inLanguage(v, code)) refs.push({ i: i, f: f, text: String(v) });
      });
    });
    if (!refs.length) return true;
    var l = langInfo(code);
    try {
      var data = await chat([
        { role: 'system', content: 'You are a professional translator for job interviews in India. Translate every string into natural, polite, spoken ' + l.name + ' (' + l.native +
          ') in its native script. Do not leave English words when a common ' + l.name + ' word exists (e.g. "first" → the ' + l.name + ' word). Keep only names of software, tools, laws/acts and proper nouns in English. Keep [placeholders] as they are. ' +
          'Return strict JSON: { "t": [string, ...] } with exactly the same number of items, in the same order.' },
        { role: 'user', content: JSON.stringify(refs.map(function (r) { return r.text; })) }
      ], 0.2);
      var out = Array.isArray(data.t) ? data.t : (Array.isArray(data.translations) ? data.translations : []);
      refs.forEach(function (r, k) {
        var tr = out[k]; if (!tr || !inLanguage(tr, code)) return;
        if (r.j != null) list[r.i][r.f][r.j] = String(tr); else list[r.i][r.f] = String(tr);
      });
    } catch (e) { console.warn('[MockMaster AI] translate failed', e && e.message); }
    return refs.every(function (r) {
      var v = r.j != null ? list[r.i][r.f][r.j] : list[r.i][r.f];
      return inLanguage(v, code);
    });
  }

  function streamOf(ctx) {
    var id = (ctx.setup && ctx.setup.stream) || (ctx.resume && ctx.resume.stream) ||
      (global.Streams ? Streams.detectFromProfile(ctx.resume || {}, ctx.job || {}).id : 'general');
    return global.Streams ? Streams.get(id) : { id: id, name: id, skills: [] };
  }

  function resumeSkillList(resume) {
    if (!resume) return [];
    var sk = resume.skills || {};
    var all = [].concat(toList(Array.isArray(sk) ? sk : null));
    Object.keys(sk).forEach(function (k) { if (!Array.isArray(sk)) all = all.concat(toList(sk[k])); });
    all = all.map(function (x) { return String(typeof x === 'string' ? x : (x && x.name) || '').trim(); }).filter(Boolean);
    var seen = {}; return all.filter(function (x) { var k = x.toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; });
  }

  function resumeSummary(resume) {
    if (!resume) return 'No resume on file.';
    var skills = resumeSkillList(resume).slice(0, 40);
    var exp = (resume.experience || []).slice(0, 5).map(function (e) {
      var bits = [e.role, e.company].filter(Boolean).join(' at ') + (e.duration ? ' (' + e.duration + ')' : '');
      var resp = (e.responsibilities || e.highlights || []).slice(0, 5).map(function (r) { return String(r).slice(0, 200); });
      if (resp.length) bits += ' — ' + resp.join('; ');
      return bits;
    });
    var projects = (resume.projects || []).slice(0, 6).map(function (p) {
      var tech = Array.isArray(p.tech) ? p.tech.join(', ') : (p.tech || '');
      var desc = String(p.description || (p.highlights || []).join('; ') || '').slice(0, 300);
      return (p.name || '') + (tech ? ' [tools: ' + tech + ']' : '') + (desc ? ' — ' + desc : '');
    });
    var edu = (resume.education || []).slice(0, 3).map(function (e) {
      return [e.degree, e.field, e.institution || e.university, e.year].filter(Boolean).join(', ');
    });
    var certs = toList(resume.certifications).slice(0, 5).map(function (c) { return typeof c === 'string' ? c : (c.name || ''); });
    var structured = [
      'Name: ' + (resume.name || ''),
      'Headline / current role: ' + (resume.currentRole || resume.headline || ''),
      'Experience years: ' + (resume.experienceYears || 0),
      resume.summary ? 'Summary: ' + String(resume.summary).slice(0, 500) : '',
      'Skills: ' + skills.join(', '),
      'Experience:\n- ' + (exp.join('\n- ') || 'none listed'),
      'Projects:\n- ' + (projects.join('\n- ') || 'none listed'),
      edu.length ? 'Education: ' + edu.join(' | ') : '',
      certs.filter(Boolean).length ? 'Certifications: ' + certs.filter(Boolean).join(', ') : ''
    ].filter(Boolean).join('\n');
    // Parsers miss sections in unusual layouts; the raw text keeps the AI grounded in the real resume.
    var raw = String(resume.rawText || resume.rawTextPreview || '').replace(/\s+/g, ' ').trim().slice(0, 3500);
    return raw ? structured + '\n\nRESUME TEXT (verbatim excerpt):\n' + raw : structured;
  }

  function jobSummary(job) {
    if (!job || !(job.position || job.title || job.description || job.raw_text)) return 'No job description provided — use the target position and the resume.';
    var skills = toList(job.skills || job.requiredSkills || job.skills_required).slice(0, 15);
    var preferred = toList(job.preferredSkills).slice(0, 8);
    var resp = toList(job.responsibilities).slice(0, 6);
    return [
      'Position: ' + (job.position || job.title || ''),
      'Company: ' + (job.company || ''),
      'Experience required: ' + (job.experience || ''),
      'Required skills: ' + skills.join(', '),
      preferred.length ? 'Preferred skills: ' + preferred.join(', ') : '',
      resp.length ? 'Responsibilities: ' + resp.join('; ') : '',
      'Description: ' + String(job.description || job.raw_text || '').slice(0, 2000)
    ].filter(Boolean).join('\n');
  }

  function previouslyAsked(position) {
    try {
      if (global.InterviewQuestions && InterviewQuestions.getUsedQuestionsForJob) return InterviewQuestions.getUsedQuestionsForJob(position).slice(0, 30);
    } catch (_) {}
    return [];
  }

  /**
   * Question agent: builds the interview from resume + JD, in the chosen language,
   * for the candidate's professional field and the chosen interview type.
   */
  async function generateQuestions(ctx) {
    var resume = ctx.resume, job = ctx.job, setup = ctx.setup || {};
    var num = Math.min(15, Math.max(5, Number(setup.numQuestions) || 10));
    var stream = streamOf(ctx);
    var position = setup.position || (job && (job.position || job.title)) || (resume && resume.currentRole) || stream.name;
    var typeObj = global.Streams ? Streams.typeById(stream.id, setup.typeId || 'mixed') : { id: 'mixed', label: setup.type || 'Full interview' };
    var difficulty = setup.difficulty || 'Medium';
    var style = setup.style || 'Professional';
    var code = setup.language || 'en';
    var nProj = Math.min(2, ((resume && resume.projects) || []).length);
    var isIT = stream.id === 'it_software' || stream.id === 'data';

    var typeGuide = {
      mixed: 'a complete interview: introduction, resume/experience, field knowledge, practical/case questions, one scenario, one behavioural (STAR), motivation, closing',
      hr: 'an HR / behavioural interview: introduction, strengths and weaknesses, teamwork, conflict, pressure, ethics, motivation, career goals, closing — few or no technical questions',
      scenario: 'a situational interview: realistic on-the-job scenarios from this field and the JD ("what would you do if…"), plus one behavioural question'
    }[typeObj.id] || ('a focused "' + typeObj.label + '" interview for this field: mostly questions on ' + typeObj.label + ', plus an introduction and a closing question');

    var system = [
      'You are an experienced interviewer in the field of ' + stream.name + ', interviewing a candidate for the position "' + position + '".',
      'Write the exact questions you would ask THIS candidate, based on the CANDIDATE RESUME and the JOB DESCRIPTION.',
      '',
      'RULES',
      '1. TARGET POSITION FIRST: this is an interview for the post of "' + position + '"' + (stream.id !== 'general' ? ' (field: ' + stream.name + ')' : '') + '. ' +
        'At least 60% of the questions must test what a real selection panel for THIS post asks in India: its duties and powers, the laws, rules, procedures, schemes, tools and technical knowledge it needs, and realistic situations an officer/employee in this post faces. ' +
        'Do this even if the resume is from a different field or there is no resume; use the resume only for the introduction, experience and motivation questions.' +
        (isIT ? '' : ' Do NOT ask about programming, software, coding or other IT topics unless the post itself needs them.'),
      '2. INTERVIEW TYPE: ' + typeGuide + '.',
      '2b. ROLE FOCUS: At least HALF of the questions must test the target job "' + position + '" itself — its real duties, the laws/rules/procedures/tools it uses, typical day-to-day situations, people it deals with and its ethics. ' +
        'Use your expert knowledge of what a ' + position + ' does in India, especially when the job description is missing or short. A real interview panel for this post would ask these.',
      '3. GROUNDING: Use the candidate\'s real experience, projects, education and skills. Name the actual company, project, treatment, machine, tool or subject from the resume/JD when you ask about it. ' +
        (nProj ? 'Ask about ' + nProj + ' of their real projects/case work. ' : '') +
        'Never invent facts about the candidate. Do not ask about skills that are in neither the resume nor the JD, except "how would you learn X" for a JD requirement they lack.',
      '4. QUALITY: One clear question per item (max 2 sentences), practical and specific — real situations, decisions, trade-offs, safety, quality, patients/clients/customers as relevant to this field. Not "What is X?" definitions only.',
      '5. DIFFICULTY "' + difficulty + '": ' + (/hard/i.test(difficulty) ? 'deep, edge-case and judgement questions' : /easy/i.test(difficulty) ? 'fundamentals and simple practical questions suitable for a fresher' : 'practical, intermediate depth') + '. Interviewer style: ' + style + '.',
      '6. LANGUAGE: ' + langInstruction(code) + ' This applies to "question", "explain" and "idealAnswer".',
      '7. "basedOn": the exact skill / project / company / JD duty the question targets, COPIED in its original wording from the resume or JD. Use "" for intro, behavioural, motivation and closing questions.',
      '8. "explain": 1-3 simple sentences that tell a nervous candidate what the question is really asking and what a good answer should cover — without giving the answer itself.',
      '9. "idealAnswer": 2-4 sentences outlining what a strong answer contains (use only real resume facts; never invent numbers).',
      '10. Do not repeat or paraphrase any question in the PREVIOUSLY ASKED list.',
      'Return strict JSON only:',
      '{ "questions": [ { "question": string, "type": "intro|resume|project|technical|practical|scenario|behavioral|hr|gap|closing", "level": "basic|intermediate|advanced", "basedOn": string, "explain": string, "idealAnswer": string } ] }'
    ].join('\n');

    var prev = previouslyAsked(position);
    var user = [
      'Target position (the post being interviewed for): ' + position + (code !== 'en' && global.InterviewI18n ? ' — in ' + langInfo(code).name + ': ' + InterviewI18n.localRole(position, code) : ''),
      'Field: ' + stream.name,
      'Interview type: ' + typeObj.label,
      'Number of questions: ' + num + ' (first = introduction, last = closing)',
      'Interview language: ' + langInfo(code).name,
      'Seed: ' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      '',
      '=== CANDIDATE RESUME ===', resumeSummary(resume), '',
      '=== JOB DESCRIPTION ===', jobSummary(job), '',
      prev.length ? '=== PREVIOUSLY ASKED (do not repeat) ===\n' + prev.map(function (q, i) { return (i + 1) + '. ' + q; }).join('\n') + '\n' : '',
      'Generate exactly ' + num + ' questions now.',
      code !== 'en' ? 'REMEMBER: every "question", "explain" and "idealAnswer" must be written fully in ' + langInfo(code).name + ' (' + langInfo(code).native + ').' : ''
    ].join('\n');

    var data = await chat([{ role: 'system', content: system }, { role: 'user', content: user }], 0.7);

    var corpus = (resumeSummary(resume) + ' ' + jobSummary(job) + ' ' + position + ' ' + stream.name + ' ' + (stream.skills || []).join(' ')).toLowerCase();
    var GROUNDED = { resume: 1, project: 1, gap: 1 };
    function grounded(q) {
      if (!GROUNDED[q.type]) return true;
      var b = String(q.basedOn || '').toLowerCase().replace(/[^\p{L}\p{N}+#.\s]/gu, ' ').trim();
      if (!b) return false;
      if (corpus.indexOf(b) !== -1) return true;
      var toks = b.split(/\s+/).filter(function (t) { return t.length > 2; });
      return toks.length > 0 && toks.some(function (t) { return corpus.indexOf(t) !== -1; });
    }
    var list = (data.questions || data.items || []).map(function (q, i) {
      return {
        id: i + 1,
        question: String(q.question || q.text || '').trim(),
        type: String(q.type || 'technical').toLowerCase(),
        level: q.level || 'intermediate',
        basedOn: String(q.basedOn || '').trim(),
        explain: String(q.explain || q.explanation || '').trim(),
        idealAnswer: String(q.idealAnswer || q.modelAnswer || '').trim(),
        lang: code, stream: stream.id, source: 'ai'
      };
    }).filter(function (q) { return q.question && q.question.length > 8 && grounded(q); });

    // Language guard: anything that came back in English/mixed is translated; what still fails is dropped
    if (SCRIPT[code]) {
      await ensureLanguage(list, ['question', 'explain', 'idealAnswer'], code);
      list = list.filter(function (q) { return inLanguage(q.question, code); });
    }
    if (list.length < Math.min(5, num)) throw new Error('Too few questions in AI response');

    // Top up from the offline builder if the model returned fewer than requested
    if (list.length < num && global.InterviewEngine) {
      var local = InterviewEngine.buildLocalQuestions(ctx);
      for (var i = 0; i < local.length && list.length < num; i++) {
        if (local[i].type !== 'intro' && local[i].type !== 'closing' && local[i].lang === code) list.splice(list.length - 1, 0, local[i]);
      }
    }
    if (list.length > num) {                       // keep the closing question last
      var lastQ = list[list.length - 1];
      list = lastQ.type === 'closing' ? list.slice(0, num - 1).concat([lastQ]) : list.slice(0, num);
    }
    return list.map(function (q, i) { q.id = i + 1; return q; });
  }

  /** Explain the CURRENT question in simple words (same language). Does not answer it. */
  async function explainQuestion(ctx) {
    var code = (ctx.setup && ctx.setup.language) || 'en';
    var stream = streamOf(ctx);
    var system = [
      'You help a nervous job candidate understand an interview question. Field: ' + stream.name + '.',
      'Explain what the question means and what the interviewer wants to hear, in 2-4 short, simple sentences.',
      'Do NOT replace the question with a different one, do NOT just repeat it, and do NOT give a full model answer.',
      'If the question contains a technical term, explain that term in one simple phrase.',
      ctx.previous ? 'The candidate already saw this explanation and still did not understand, so make it simpler and use an everyday example:\n"' + ctx.previous + '"' : '',
      langInstruction(code),
      'Return strict JSON only: { "explanation": string }'
    ].filter(Boolean).join('\n');
    var user = 'Interview question: "' + ctx.question + '"' + (ctx.basedOn ? '\nIt is about: ' + ctx.basedOn : '') +
      '\nTarget position: ' + ((ctx.setup && ctx.setup.position) || stream.name);
    var data = await chat([{ role: 'system', content: system }, { role: 'user', content: user }], 0.4);
    var text = String(data.explanation || data.text || '').trim();
    if (!text) throw new Error('Empty explanation');
    if (SCRIPT[code] && !inLanguage(text, code)) {
      var box = [{ t: text }];
      if (!(await ensureLanguage(box, ['t'], code))) throw new Error('Explanation not in language');
      text = box[0].t;
    }
    return text;
  }

  /**
   * Grade ANSWERS against their own questions, with resume + JD as context.
   * Feedback and suggested answers come back in the interview language.
   */
  async function gradeAnswers(ctx) {
    var answers = ctx.answers || [];
    var setup = ctx.setup || {};
    var stream = streamOf(ctx);
    var position = setup.position || (ctx.job && (ctx.job.position || ctx.job.title)) || stream.name;
    var code = setup.language || 'en';
    var system = [
      'You are a strict but fair interviewer-evaluator in ' + stream.name + ' for the position "' + position + '" (difficulty: ' + (setup.difficulty || 'Medium') + ').',
      'Judge each answer against ITS OWN question only. The candidate may answer in ' + langInfo(code).name + ' or English; judge the content, not the language.',
      'SCORING 0-100: correctness and relevance (50%), depth and specifics (25%), structure and clarity (15%), a concrete example from their own experience (10%).',
      'Skipped, empty, "I don\'t know" or off-topic answers score below 25. Correct but shallow: 40-60. Above 80 only for complete, accurate, example-backed answers.',
      'Also give three sub-scores 0-100: "relevance", "depth", "clarity".',
      'For each item return "evaluation" (2-3 specific sentences about THEIR answer: what was right, what was missing), "betterAnswer" (a first-person model answer to THAT question, 70-150 words, built from the candidate\'s real resume facts with placeholders like [your result] instead of invented numbers; STAR for behavioural), "strengths" (0-2 short phrases actually shown), "improvement" (one actionable sentence).',
      'LANGUAGE for evaluation, betterAnswer, strengths and improvement: ' + langInstruction(code),
      'Return strict JSON only: { "results": [ { "index": number, "score": number, "relevance": number, "depth": number, "clarity": number, "evaluation": string, "betterAnswer": string, "strengths": [string], "improvement": string } ] } — one result per item, same index.'
    ].join('\n');

    var out = new Array(answers.length);
    var batches = [];
    for (var i = 0; i < answers.length; i += 5) batches.push(answers.slice(i, i + 5).map(function (a, j) { return { idx: i + j, a: a }; }));

    await Promise.all(batches.map(async function (batch) {
      var user = [
        '=== CANDIDATE RESUME ===', resumeSummary(ctx.resume).slice(0, 5000), '',
        '=== JOB DESCRIPTION ===', jobSummary(ctx.job).slice(0, 2500), '',
        '=== QUESTIONS AND ANSWERS ===',
        batch.map(function (it) {
          return 'ITEM ' + it.idx + '\nType: ' + (it.a.type || 'general') + (it.a.basedOn ? '\nTargets: ' + it.a.basedOn : '') +
            '\nQuestion: ' + it.a.question + '\nCandidate answer: ' + (it.a.skipped ? '(skipped)' : (String(it.a.answer || '').trim().slice(0, 1800) || '(empty)'));
        }).join('\n\n')
      ].join('\n');
      try {
        var data = await chat([{ role: 'system', content: system }, { role: 'user', content: user }], 0.3);
        (data.results || []).forEach(function (r) {
          var idx = Number(r.index);
          if (isNaN(idx) || idx < 0 || idx >= answers.length) return;
          var clamp = function (n, d) { n = Math.round(Number(n)); return isNaN(n) ? d : Math.max(0, Math.min(100, n)); };
          var score = clamp(r.score, 0);
          out[idx] = {
            score: score,
            relevance: clamp(r.relevance, score), depth: clamp(r.depth, score), clarity: clamp(r.clarity, score),
            evaluation: String(r.evaluation || '').trim(),
            betterAnswer: String(r.betterAnswer || '').trim().length > 30 ? String(r.betterAnswer).trim() : '',
            strengths: Array.isArray(r.strengths) ? r.strengths.map(String).slice(0, 2) : [],
            improvement: String(r.improvement || '').trim()
          };
        });
      } catch (err) {
        console.warn('[MockMaster AI] grading batch failed', err && err.message);
      }
    }));
    if (SCRIPT[code]) {
      var graded = out.filter(Boolean);
      var ok = await ensureLanguage(graded, ['evaluation', 'betterAnswer', 'improvement', 'strengths'], code);
      // anything still in English is dropped so the report falls back to in-language text
      graded.forEach(function (g) {
        ['evaluation', 'betterAnswer', 'improvement'].forEach(function (f) { if (g[f] && !inLanguage(g[f], code)) g[f] = ''; });
        g.strengths = (g.strengths || []).filter(function (x) { return inLanguage(x, code); });
      });
    }
    return out;
  }

  /** One-paragraph summary + top strengths/improvements, in the interview language */
  async function summarizeInterview(ctx) {
    var setup = ctx.setup || {};
    var code = setup.language || 'en';
    var stream = streamOf(ctx);
    var system = [
      'You are an interview coach in ' + stream.name + '. Summarise this mock interview for the candidate.',
      'Return strict JSON only: { "summary": string (3-4 sentences, encouraging but honest), "strengths": [3 short phrases], "improvements": [3 short, specific actions], "nextSteps": [3 concrete practice tasks for the next week] }',
      langInstruction(code)
    ].join('\n');
    var user = 'Position: ' + (setup.position || stream.name) + '\nOverall score: ' + ctx.overallScore + '/100\n\n' +
      (ctx.answers || []).map(function (a, i) {
        return (i + 1) + '. [' + (a.score != null ? a.score : '?') + '] Q: ' + a.question + '\n   A: ' + (a.skipped ? '(skipped)' : String(a.answer || '').slice(0, 400)) +
          (a.improvement ? '\n   Fix: ' + a.improvement : '');
      }).join('\n');
    var data = await chat([{ role: 'system', content: system }, { role: 'user', content: user.slice(0, 14000) }], 0.4);
    var res = {
      summary: String(data.summary || '').trim(),
      strengths: (data.strengths || []).map(String).slice(0, 4),
      improvements: (data.improvements || []).map(String).slice(0, 4),
      nextSteps: (data.nextSteps || []).map(String).slice(0, 4)
    };
    if (SCRIPT[code]) {
      await ensureLanguage([res], ['summary', 'strengths', 'improvements', 'nextSteps'], code);
      if (!inLanguage(res.summary, code)) res.summary = '';
      ['strengths', 'improvements', 'nextSteps'].forEach(function (k) { res[k] = res[k].filter(function (x) { return inLanguage(x, code); }); });
    }
    return res;
  }

  /**
   * Real-interview behaviour: decide whether the interviewer would ask ONE follow-up
   * on this answer (vague, very short, a claim worth probing). Returns '' when not needed.
   */
  async function followUp(ctx) {
    var setup = ctx.setup || {}, code = setup.language || 'en', stream = streamOf(ctx);
    var position = setup.position || stream.name;
    var system = [
      'You are a real interviewer for the post of "' + position + '" (' + stream.name + '), style: ' + (setup.style || 'Professional') + '.',
      'Read the candidate\'s answer to your question. Decide if a real interviewer would ask ONE short follow-up question:',
      '- YES if the answer is vague, too short, has no example, makes a claim worth checking, or misses the key point.',
      '- NO if the answer is complete, or it was an introduction/closing question, or the candidate said they do not know.',
      'A follow-up must dig deeper into THEIR answer (ask for a specific example, how exactly, what result, what rule/step) — never a brand-new topic. Max 25 words.',
      langInstruction(code),
      'Return strict JSON: { "ask": true|false, "followUp": string }'
    ].join('\n');
    var user = 'Question: ' + ctx.question + '\nCandidate answer: ' + String(ctx.answer || '').slice(0, 1500);
    var data = await chat([{ role: 'system', content: system }, { role: 'user', content: user }], 0.4);
    var q = data && data.ask ? String(data.followUp || '').trim() : '';
    if (q && SCRIPT[code] && !inLanguage(q, code)) {
      var box = [{ t: q }]; await ensureLanguage(box, ['t'], code); q = inLanguage(box[0].t, code) ? box[0].t : '';
    }
    return q.length > 8 ? q : '';
  }

  /**
   * 7-day preparation plan written for this candidate, role and language.
   */
  async function preparationPlan(ctx) {
    var setup = ctx.setup || {}, code = setup.language || 'en', stream = streamOf(ctx);
    var position = setup.position || (ctx.job && (ctx.job.position || ctx.job.title)) || stream.name;
    var system = [
      'You are an expert interview coach in India for the post of "' + position + '" (' + stream.name + ').',
      'Write a practical 7-day interview preparation plan for THIS candidate, based on their resume, the job description, their skill gaps and their last interview scores.',
      'Each day: a clear focus; 3-4 concrete study tasks (what to read/revise/do, specific to this post — real laws, procedures, tools, topics); 3 practice interview questions for that day; one hands-on activity; and the time needed.',
      'Day 7 is a full mock interview and revision. Never invent facts about the candidate.',
      langInstruction(code),
      'Return strict JSON: { "days": [ { "day": number, "focus": string, "goal": string, "tasks": [string], "questions": [string], "activity": string, "minutes": number } ] }'
    ].join('\n');
    var user = [
      '=== RESUME ===', resumeSummary(ctx.resume).slice(0, 4000),
      '=== JOB ===', jobSummary(ctx.job).slice(0, 2000),
      ctx.gaps && ctx.gaps.length ? 'Skill gaps: ' + ctx.gaps.join(', ') : '',
      ctx.weak && ctx.weak.length ? 'Weak areas from last interview: ' + ctx.weak.join('; ') : '',
      code !== 'en' ? 'Write everything in ' + langInfo(code).name + ' (' + langInfo(code).native + ').' : ''
    ].filter(Boolean).join('\n');
    var data = await chat([{ role: 'system', content: system }, { role: 'user', content: user }], 0.5);
    var days = (data.days || []).slice(0, 7).map(function (d, i) {
      return {
        day: i + 1, focus: String(d.focus || ''), goal: String(d.goal || ''),
        tasks: (d.tasks || []).map(String).slice(0, 5), questions: (d.questions || []).map(String).slice(0, 4),
        activity: String(d.activity || ''), minutes: Number(d.minutes) || 60
      };
    }).filter(function (d) { return d.focus && d.tasks.length; });
    if (days.length < 5) throw new Error('Plan too short');
    if (SCRIPT[code]) await ensureLanguage(days, ['focus', 'goal', 'tasks', 'questions', 'activity'], code);
    return days;
  }

  /**
   * ATS resume helper: rewrites summary + bullets so they are clear, action-led and
   * aligned with the job — WITHOUT inventing employers, skills or numbers.
   */
  async function improveResume(ctx) {
    var r = ctx.resume || {}, job = ctx.job || {};
    var system = [
      'You are an expert resume writer who optimises resumes for Applicant Tracking Systems (ATS).',
      'Rewrite the SUMMARY and the BULLETS you are given. Rules:',
      '1. Never invent employers, job titles, degrees, tools, certifications or numbers. Use only facts present in the input.',
      '2. Where a measurable result would help but none is given, add a placeholder in square brackets, e.g. "[X%]" or "[number] patients".',
      '3. Start every bullet with a strong past-tense action verb; 12–28 words; no first person; no ending full stop.',
      '4. Use the job description\'s wording for skills the candidate ACTUALLY shows; list missing JD skills separately in "missingKeywords" — never add them to bullets.',
      '5. Summary: 3 lines (40–70 words), the target role in the first sentence, top 4–6 real skills.',
      '6. Plain text only (no markdown, no emojis), English.',
      'Return strict JSON: { "summary": string, "experience": [ { "index": number, "bullets": [string] } ], "projects": [ { "index": number, "bullets": [string] } ], "missingKeywords": [string] }'
    ].join('\n');
    var payload = {
      targetTitle: r.title || '', summary: r.summary || '', skills: r.skills || [],
      experience: (r.experience || []).map(function (e, i) { return { index: i, role: e.role, company: e.company, bullets: e.bullets || [] }; }),
      projects: (r.projects || []).map(function (p, i) { return { index: i, name: p.name, tech: p.tech, bullets: p.bullets || [] }; }),
      education: r.education || []
    };
    var user = 'JOB DESCRIPTION:\n' + jobSummary(job).slice(0, 3000) + '\n\nRESUME (JSON):\n' + JSON.stringify(payload).slice(0, 9000);
    var data = await chat([{ role: 'system', content: system }, { role: 'user', content: user }], 0.4);
    return {
      summary: String(data.summary || '').trim(),
      experience: Array.isArray(data.experience) ? data.experience : [],
      projects: Array.isArray(data.projects) ? data.projects : [],
      missingKeywords: Array.isArray(data.missingKeywords) ? data.missingKeywords.map(String) : []
    };
  }

  /**
   * Live interviewer reaction after an answer, like a real panel:
   * a short neutral acknowledgement and, only when useful, ONE follow-up question.
   */
  async function followUp(ctx) {
    var setup = ctx.setup || {}, code = setup.language || 'en', stream = streamOf(ctx);
    var position = setup.position || stream.name;
    var system = [
      'You are a ' + (setup.style || 'Professional').toLowerCase() + ' interviewer on a selection panel for the post of "' + position + '" (' + stream.name + ').',
      'You just asked a question and heard the candidate\'s answer. Reply like a real interviewer:',
      '- "ack": a short, neutral acknowledgement (2–8 words). Do not praise or judge the answer.',
      '- "followUp": ONE short follow-up question ONLY if the answer was vague, too short, missed the main point, or mentioned something important worth probing (e.g. "What exactly did you do when…?", "Which rule applies there?"). Otherwise "".',
      'Never repeat the original question. Never answer it yourself.',
      langInstruction(code),
      'Return strict JSON: { "ack": string, "followUp": string }'
    ].join('\n');
    var user = 'Question: ' + ctx.question + '\nCandidate answer: ' + String(ctx.answer || '').slice(0, 1500);
    var data = await chat([{ role: 'system', content: system }, { role: 'user', content: user }], 0.5);
    var out = [String(data.ack || '').trim(), String(data.followUp || data.follow_up || '').trim()];
    if (NON_LATIN.test(code) && out.some(function (t) { return wrongScript(t, code); })) out = await ensureLang(out, code);
    return { ack: wrongScript(out[0], code) ? '' : out[0], followUp: out[1] && !wrongScript(out[1], code) && out[1].length > 8 ? out[1] : '' };
  }

  /** Detailed 7-day preparation plan for the target post, in the chosen language */
  async function generatePlan(ctx) {
    var setup = ctx.setup || {}, code = setup.language || 'en', stream = streamOf(ctx);
    var position = setup.position || stream.name;
    var system = [
      'You are an expert interview coach in India. Create a detailed, practical 7-day preparation plan for the post of "' + position + '" (' + stream.name + ').',
      'Base it on the post\'s real selection-interview topics, the job description, the candidate\'s resume, their skill gaps and their weak areas.',
      'Each day: "title" (short), "goal" (1 sentence), "minutes" (realistic daily time), "tasks" (4–6 concrete, checkable actions — what to read/revise/write/practise, with specific topics, laws, tools or skills by name), ' +
      '"questions" (3 likely interview questions for that day\'s topic), "tips" (2 short tips).',
      'Day 7 must be a full mock interview plus review and interview-day preparation.',
      langInstruction(code),
      'Return strict JSON: { "days": [ { "day": number, "title": string, "goal": string, "minutes": number, "tasks": [string], "questions": [string], "tips": [string] } ] }'
    ].join('\n');
    var user = [
      'Post: ' + position, 'Field: ' + stream.name,
      'Skill gaps: ' + (ctx.gaps || []).join(', '),
      'Weak areas from last mock interview: ' + (ctx.weak || []).join(' | '),
      '', '=== RESUME ===', resumeSummary(ctx.resume).slice(0, 3500), '', '=== JOB DESCRIPTION ===', jobSummary(ctx.job).slice(0, 2000)
    ].join('\n');
    var data = await chat([{ role: 'system', content: system }, { role: 'user', content: user }], 0.5);
    var days = (data.days || []).slice(0, 7).map(function (d, i) {
      return { day: i + 1, title: String(d.title || ''), goal: String(d.goal || ''), minutes: Number(d.minutes) || 60,
        tasks: (d.tasks || []).map(String).slice(0, 6), questions: (d.questions || []).map(String).slice(0, 4), tips: (d.tips || []).map(String).slice(0, 3) };
    });
    if (days.length < 7) throw new Error('Incomplete plan');
    if (NON_LATIN.test(code)) {
      var flat = [], where = [];
      days.forEach(function (d, i) {
        ['title', 'goal'].forEach(function (k) { flat.push(d[k]); where.push([i, k]); });
        ['tasks', 'questions', 'tips'].forEach(function (k) { d[k].forEach(function (x, j) { flat.push(x); where.push([i, k, j]); }); });
      });
      if (flat.some(function (t) { return wrongScript(t, code); })) {
        var fixed = await ensureLang(flat, code);
        where.forEach(function (w, n) { if (w.length === 3) days[w[0]][w[1]][w[2]] = fixed[n]; else days[w[0]][w[1]] = fixed[n]; });
      }
    }
    return days;
  }

  /** Single-answer helper (kept for compatibility) */
  async function evaluateAnswer(ctx) {
    var res = await gradeAnswers({
      resume: ctx.resume, job: ctx.job, setup: { position: ctx.position, language: ctx.language },
      answers: [{ question: ctx.question, type: ctx.type, basedOn: ctx.basedOn, answer: ctx.answer }]
    });
    var r = res[0] || {};
    return { score: r.score || 0, evaluation: r.evaluation || '', betterAnswer: r.betterAnswer || '' };
  }

  async function buildQuestionsSmart(ctx) {
    if (isConfigured()) {
      try {
        var qs = await generateQuestions(ctx);
        if (qs && qs.length) return { questions: qs, source: 'ai' };
      } catch (err) {
        console.warn('[MockMaster AI] falling back to offline questions:', err && err.message);
        if (err && err.status === 429) return { questions: InterviewEngine.buildLocalQuestions(ctx), source: 'offline', reason: 'rate_limit' };
      }
    }
    return { questions: global.InterviewEngine ? InterviewEngine.buildLocalQuestions(ctx) : [], source: 'offline' };
  }

  global.OpenAIInterview = {
    isConfigured: isConfigured,
    generateQuestions: generateQuestions,
    explainQuestion: explainQuestion,
    evaluateAnswer: evaluateAnswer,
    gradeAnswers: gradeAnswers,
    summarizeInterview: summarizeInterview,
    improveResume: improveResume,
    followUp: followUp,
    preparationPlan: preparationPlan,
    inLanguage: inLanguage,
    buildQuestionsSmart: buildQuestionsSmart,
    _resumeSummary: resumeSummary,
    wrongScript: wrongScript,
    ensureLang: ensureLang
  };
})(window);
