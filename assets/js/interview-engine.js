/**
 * MockMaster — offline interview builder (used when the AI service is unreachable).
 * Field-aware (Streams) and language-aware (InterviewI18n): a physiotherapist gets
 * physiotherapy questions, and a Marathi interview stays in Marathi.
 */
(function (global) {
  'use strict';

  function toList(v) { return Array.isArray(v) ? v : (v ? String(v).split(/[,;|]/) : []); }
  function uniq(arr) {
    var seen = {}; return arr.filter(function (x) {
      var k = String(x || '').toLowerCase().trim(); if (!k || seen[k]) return false; seen[k] = 1; return true;
    });
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function skillKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9+#]/g, ''); }

  function resumeSkills(resume) {
    var sk = (resume && resume.skills) || {};
    var all = Array.isArray(sk) ? sk.slice() : [];
    Object.keys(sk).forEach(function (k) { if (k !== 'soft' && Array.isArray(sk[k])) all = all.concat(sk[k]); });
    return uniq(all.map(function (x) { return String(typeof x === 'string' ? x : (x && x.name) || '').trim(); }).filter(Boolean));
  }
  function jobSkills(job) {
    return uniq(toList((job && (job.skills || job.requiredSkills || job.skills_required)) || [])
      .map(function (x) { return String(x).trim(); }).filter(function (x) { return x && x.length < 40; }));
  }

  /** Resolve the stream for this interview (explicit choice wins) */
  function resolveStream(ctx) {
    var setup = ctx.setup || {};
    if (setup.stream && global.Streams) return setup.stream;
    if (ctx.resume && ctx.resume.stream) return ctx.resume.stream;
    if (global.Streams) return Streams.detectFromProfile(ctx.resume || {}, ctx.job || {}).id;
    return 'general';
  }

  function buildLocalQuestions(ctx) {
    ctx = ctx || {};
    var setup = ctx.setup || {}, resume = ctx.resume || {}, job = ctx.job || {};
    var I = global.InterviewI18n;
    var num = Math.min(20, Math.max(5, Number(setup.numQuestions) || 10));
    var code = setup.language || 'en';
    var streamId = resolveStream(ctx);
    var stream = global.Streams ? Streams.get(streamId) : { id: 'general', name: 'your field' };
    var typeId = setup.typeId || 'mixed';

    // English IT/data interviews: the detailed legacy IT builder is still the best offline option
    if (code === 'en' && (streamId === 'it_software' || streamId === 'data') && typeId !== 'hr' && typeId !== 'scenario' &&
        global.InterviewQuestions && InterviewQuestions.buildInterviewQuestions) {
      try {
        var legacy = InterviewQuestions.buildInterviewQuestions({ resume: resume, job: job, setup: setup }) || [];
        if (legacy.length >= Math.min(5, num)) {
          return legacy.slice(0, num).map(function (q, i) {
            return Object.assign({}, q, { id: i + 1, lang: 'en', explain: (I.templates('en') || {}).generic_explain, source: 'offline' });
          });
        }
      } catch (_) {}
    }

    var T = (I && I.templates(code)) || I.templates('en');
    var outLang = I.templates(code) ? code : 'en';
    var role = String(setup.position || job.position || job.title || resume.currentRole || stream.name).trim();
    if (outLang !== 'en' && I.localizeRole) role = I.localizeRole(role, outLang);
    var vars = { role: role, field: outLang === 'en' ? stream.name : role };

    function make(key, extra, meta) {
      var t = T[key]; if (!t) return null;
      var v = Object.assign({}, vars, extra || {});
      return Object.assign({ question: I.fmt(t[0], v), explain: I.fmt(t[1], v), lang: outLang, source: 'offline' }, meta || {});
    }

    var rSkills = resumeSkills(resume);
    var jSkills = jobSkills(job);
    var overlap = jSkills.filter(function (j) { return rSkills.some(function (r) { return skillKey(r) === skillKey(j) || skillKey(r).indexOf(skillKey(j)) >= 0 || skillKey(j).indexOf(skillKey(r)) >= 0; }); });
    var gaps = jSkills.filter(function (j) { return overlap.indexOf(j) < 0; });
    var restResume = rSkills.filter(function (r) { return !overlap.some(function (o) { return skillKey(o) === skillKey(r); }); });
    // Prefer skills that belong to this field's lexicon
    var fieldSet = {};
    (stream.skills || []).forEach(function (s) { fieldSet[skillKey(s)] = 1; });
    restResume.sort(function (a, b) { return (fieldSet[skillKey(b)] ? 1 : 0) - (fieldSet[skillKey(a)] ? 1 : 0); });

    var exp0 = (resume.experience || []).find(function (e) { return e && (e.role || e.company); });
    var proj = (resume.projects || []).filter(function (p) { return p && p.name; });

    var head = [], middle = [], tail = [];
    head.push(make('intro', null, { type: 'intro', level: 'basic', basedOn: '' }));
    if (exp0 && typeId !== 'scenario') {
      var where = [exp0.role, exp0.company].filter(Boolean).join(' – ');
      head.push(make('exp', { exp: where }, { type: 'resume', level: 'basic', basedOn: exp0.company || exp0.role }));
    }

    // Questions about the target job itself (duties, rules, situations) — always part of a real interview
    var roleKeys = typeId === 'hr' ? ['role_ethics', 'role_people']
      : typeId === 'scenario' ? ['role_people', 'role_ethics', 'role_challenge', 'role_first_week']
      : ['role_duties', 'role_knowledge', 'role_challenge', 'role_first_week', 'role_people', 'role_ethics'];
    var roleBudget = typeId === 'hr' ? 2 : Math.max(2, Math.round(num * 0.3));
    var roleQs = roleKeys.slice(0, roleBudget).map(function (k) {
      return make(k, null, { type: k === 'role_people' || k === 'role_ethics' || k === 'role_first_week' ? 'scenario' : 'role', level: 'intermediate', basedOn: role });
    });
    head = head.concat(roleQs.slice(0, 2));

    var bank = [];
    if (global.Streams) {
      // Field questions in the interview language (English bank, plus Hindi/Marathi where translated)
      bank = shuffle(Streams.bankFor(streamId, typeId, outLang)).map(function (b) {
        return { question: b.question, type: b.type, level: 'intermediate', basedOn: role, explain: T.generic_explain, lang: outLang, source: 'offline' };
      });
    }

    if (typeId === 'hr') {
      roleQs.slice(2).forEach(function (q) { middle.push(q); });
      middle.push(make('strength', null, { type: 'hr', level: 'basic' }));
      middle.push(make('behavioral', null, { type: 'behavioral', level: 'intermediate' }));
      middle.push(make('team', null, { type: 'behavioral', level: 'intermediate' }));
      middle.push(make('weakness', null, { type: 'hr', level: 'basic' }));
      middle.push(make('scenario', null, { type: 'scenario', level: 'intermediate' }));
      if (proj[0]) middle.push(make('project', { project: proj[0].name }, { type: 'project', level: 'intermediate', basedOn: proj[0].name }));
    } else if (typeId === 'scenario') {
      roleQs.slice(2).forEach(function (q) { middle.push(q); });
      bank.filter(function (b) { return b.type === 'scenario'; }).forEach(function (b) { middle.push(b); });
      middle.push(make('scenario', null, { type: 'scenario', level: 'intermediate' }));
      middle.push(make('behavioral', null, { type: 'behavioral', level: 'intermediate' }));
      middle.push(make('team', null, { type: 'behavioral', level: 'intermediate' }));
      bank.filter(function (b) { return b.type !== 'scenario'; }).slice(0, 3).forEach(function (b) { middle.push(b); });
    } else {
      var tech = roleQs.slice(2), soft = [];
      proj.slice(0, num >= 10 ? 2 : 1).forEach(function (p) {
        tech.push(make('project', { project: p.name }, { type: 'project', level: 'intermediate', basedOn: p.name }));
      });
      // Field knowledge from the bank (English) — about a third of the interview
      var bankBudget = bank.length ? Math.max(2, Math.round(num * 0.4)) : 0;
      var bankTech = bank.filter(function (b) { return b.type !== 'scenario'; });
      bankTech.slice(0, bankBudget).forEach(function (b) { tech.push(b); });
      // Skill questions, rotating three angles
      var angles = ['skill_a', 'skill_b', 'skill_c'];
      var skillBudget = Math.max(2, Math.round(num * (bank.length ? 0.2 : 0.4)));
      overlap.concat(restResume).slice(0, skillBudget).forEach(function (sk, i) {
        tech.push(make(angles[i % 3], { skill: sk }, { type: 'technical', level: i < 2 ? 'basic' : 'intermediate', basedOn: sk }));
      });
      gaps.slice(0, num >= 10 ? 2 : 1).forEach(function (sk) {
        tech.push(make('gap', { skill: sk }, { type: 'gap', level: 'intermediate', basedOn: sk }));
      });
      bankTech.slice(bankBudget).forEach(function (b) { tech.push(b); });
      var sc = bank.find(function (b) { return b.type === 'scenario'; });
      soft.push(sc || make('scenario', null, { type: 'scenario', level: 'intermediate' }));
      soft.push(make('behavioral', null, { type: 'behavioral', level: 'intermediate' }));
      soft.push(make('strength', null, { type: 'hr', level: 'basic' }));
      soft.push(make('team', null, { type: 'behavioral', level: 'intermediate' }));
      soft.push(make('weakness', null, { type: 'hr', level: 'basic' }));
      var reserveSoft = num >= 12 ? 3 : (num >= 8 ? 2 : 1);
      var techRoom = Math.max(0, num - head.length - 2 - reserveSoft);
      middle = tech.filter(Boolean).slice(0, techRoom).concat(soft).concat(tech.filter(Boolean).slice(techRoom));
    }
    tail.push(make('motivation', null, { type: 'hr', level: 'basic' }));
    tail.push(make('closing', null, { type: 'closing', level: 'basic' }));

    // Assemble: head + middle (trimmed) + tail, unique questions, exactly `num` when possible
    var seen = {};
    function ok(q) { if (!q || !q.question) return false; var k = q.question.toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; }
    head = head.filter(ok); tail = tail.filter(ok); middle = middle.filter(ok);
    var room = Math.max(0, num - head.length - tail.length);
    var list = head.concat(middle.slice(0, room));
    if (num - list.length < tail.length) tail = tail.slice(tail.length - Math.max(1, num - list.length));
    // Short resume / few bank items: top up with any unused template questions
    if (list.length + tail.length < num) {
      var pool = [];
      ['strength', 'weakness', 'behavioral', 'team', 'scenario'].forEach(function (k) { pool.push(make(k, null, { type: k === 'scenario' ? 'scenario' : (k === 'strength' || k === 'weakness' ? 'hr' : 'behavioral'), level: 'basic' })); });
      rSkills.forEach(function (sk, i) { pool.push(make(['skill_a', 'skill_b', 'skill_c'][i % 3], { skill: sk }, { type: 'technical', level: 'intermediate', basedOn: sk })); });
      (stream.skills || []).slice(0, 6).forEach(function (sk) { pool.push(make('skill_c', { skill: sk }, { type: 'technical', level: 'basic', basedOn: sk })); });
      pool.filter(ok).forEach(function (q) { if (list.length + tail.length < num) list.push(q); });
    }
    list = list.concat(tail).slice(0, num);
    return list.map(function (q, i) { return Object.assign({ id: i + 1, stream: streamId }, q); });
  }

  /** Plain-language explanation without AI (same language as the interview) */
  function explainLocal(q, code) {
    var I = global.InterviewI18n;
    if (q && q.explain && (!q.lang || q.lang === code || !I.templates(code))) return q.explain;
    var T = I.templates(code) || I.templates('en');
    var base = T.generic_explain;
    if (q && q.basedOn) base = base + ' (' + q.basedOn + ')';
    return base;
  }

  global.InterviewEngine = { buildLocalQuestions: buildLocalQuestions, explainLocal: explainLocal, resolveStream: resolveStream };
})(typeof window !== 'undefined' ? window : globalThis);
