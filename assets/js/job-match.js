/**
 * MockMaster — one job-match engine used everywhere (JD page, ATS builder, upload, analysis),
 * so the same resume + the same job description always give the same score.
 *
 * - Cleans JD keywords: removes labels ("Skills: Tally" → Tally), filler ("Good communication
 *   skills" → Communication), sentences, years of experience; splits "B.Com or M.Com" into
 *   alternatives; marks "preferred / plus / added advantage" items as bonus (not counted).
 * - Matches against the WHOLE resume text (summary, skills, bullets, education, certifications),
 *   with light stemming and common synonyms (MS Excel = Excel, Tally Prime = Tally, …).
 * - Score = (matched + ½ partial) ÷ required keywords.
 */
(function (global) {
  'use strict';

  var STOP = /^(and|or|the|a|an|of|in|on|to|with|for|from|at|by|as|is|are|be|this|that|will|have|has|our|you|your|we|us|work|team|role|job|candidate|required|requirement|requirements|preferred|plus|etc|ability|knowledge|experience|skills?|good|strong|excellent|basic|working|sound|proven|solid|hands|must|should|able|using|use|various|related|relevant|similar|including|any)$/i;
  var LABEL = /^(required|key|technical|soft|core|must[\s-]*have|mandatory|desired|preferred|good[\s-]*to[\s-]*have|nice[\s-]*to[\s-]*have)?\s*(skills?|requirements?|qualifications?|education|eligibility|competenc(?:y|ies)|tools?|technologies|tech\s*stack|knowledge)\s*[:\-–]\s*/i;
  var FILLER_PRE = /^(?:(?:good|strong|excellent|basic|working|sound|proven|solid|deep|thorough|in[\s-]*depth|hands[\s-]*on|practical)\s+)*(?:(?:knowledge|understanding|proficiency|experience|expertise|familiarity|command)\s+(?:of|in|with|on)\s+|ability\s+to\s+|should\s+know\s+|must\s+know\s+)?(?:(?:good|strong|excellent|basic|working|sound)\s+)?/i;
  var FILLER_POST = /\s+(?:skills?|knowledge|abilities|ability|proficiency|expertise|experience|concepts?|principles?)$/i;
  var BONUS = /prefer|\bplus\b|nice[\s-]*to[\s-]*have|good[\s-]*to[\s-]*have|desirable|added\s+advantage|advantageous|optional|bonus/i;
  var SYN = [
    [/\b(ms|microsoft)\s+(excel|word|powerpoint|office)\b/g, '$2'],
    [/\badvanced\s+excel\b/g, 'excel'],
    [/\btally\s*(erp\s*9?|prime)\b/g, 'tally erp'],
    [/\bgstr[\s-]*\d*[a-z]?\b/g, 'gst'],
    [/\bgoods\s+and\s+services\s+tax\b/g, 'gst'],
    [/\btax\s+deducted\s+at\s+source\b/g, 'tds'],
    [/\bbank\s+recon\b/g, 'bank reconciliation'],
    [/\bp\s*&\s*l\b|\bprofit\s+and\s+loss\b/g, 'profit loss'],
    [/\bnode\s*js\b/g, 'nodejs'], [/\breact\s*js\b/g, 'react'], [/\bvue\s*js\b/g, 'vue'], [/\bnext\s*js\b/g, 'nextjs'],
    [/\bcommunicat\w*/g, 'communication'],
    [/\bteam\s*work\b|\bteam\s+player\b/g, 'teamwork'],
    [/\bproblem[\s-]+solving\b/g, 'problemsolving'],
    [/\btime[\s-]+management\b/g, 'timemanagement'],
    [/\battention\s+to\s+details?\b|\bdetail[\s-]+oriented\b/g, 'attentiondetail']
  ];

  function norm(s) {
    var t = ' ' + String(s || '').toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/(\w)\.(?=\w)/g, '$1')          // b.com → bcom, node.js → nodejs
      .replace(/[^a-z0-9+#\u0900-\u097F]+/g, ' ') + ' ';
    SYN.forEach(function (p) { t = t.replace(p[0], p[1]); });
    return t.replace(/\s+/g, ' ');
  }
  function stem(w) {
    if (w.length <= 4) return w;
    return w.replace(/(ations?|ing|ments?|ed|es|s)$/, '') || w;
  }
  function tokens(s) {
    return norm(s).trim().split(' ').filter(function (w) { return w && !STOP.test(w); }).map(stem);
  }

  /** Turn one raw JD item into a clean keyword, or '' when it is not a keyword */
  function cleanKeyword(raw) {
    var k = String(raw || '').replace(/^[\s•●▪◦\-*\d.)]+/, '').replace(LABEL, '').trim();
    if (!k) return '';
    k = k.replace(/\((?:[^)]*)\)/g, ' ').replace(/\s+/g, ' ').trim();
    k = k.replace(FILLER_PRE, '').replace(FILLER_POST, '').replace(/[.;:,]+$/, '').trim();
    if (!k || k.length < 2 || k.length > 40) return '';
    if (/\b\d+\s*\+?\s*(?:years?|yrs?|months?)\b/i.test(k)) return '';
    if (k.split(/\s+/).length > 5) return '';
    if (/^(we|you|the|this|our|candidate|applicants?|salary|location|ctc|job|company)\b/i.test(k)) return '';
    if (!tokens(k).length) return '';
    return k.charAt(0).toUpperCase() + k.slice(1);
  }

  function isBonus(k, text) {
    if (!text) return false;
    var re = new RegExp('[^.\\n]*' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^.\\n]*', 'i');
    var m = String(text).match(re);
    return !!(m && BONUS.test(m[0]));
  }

  /** Clean the keyword list of a job; returns { required: [...], bonus: [...] } */
  function keywords(job) {
    job = job || {};
    var text = String(job.raw_text || job.description || '');
    var raw = [].concat(job.requiredSkills || [], job.skills || [], job.preferredSkills || [], job.skills_required || []).map(String);
    if (global.Streams && text) {
      var low = norm(text);
      Streams.allSkills().concat(Streams.softSkills || []).forEach(function (s) {
        var n = norm(s);
        if (n.trim().length > 1 && low.indexOf(n) >= 0) raw.push(s);
      });
    }
    var seen = {}, list = [];
    raw.forEach(function (r) {
      // "B.Com or M.Com" / "Tally / Busy" → one keyword with alternatives
      var alts = String(r).split(/\s+or\s+|\s+\/\s+/i).map(cleanKeyword).filter(Boolean);
      if (!alts.length) return;
      var key = alts.map(function (a) { return norm(a).trim(); }).sort().join('|');
      if (seen[key]) return; seen[key] = 1;
      list.push({ label: alts.join(' / '), alts: alts });
    });
    // drop a keyword that is fully inside a longer one ("Compliance" vs "Statutory Compliance")
    list = list.filter(function (k, i) {
      if (k.alts.length > 1) return true;
      var n = norm(k.label);
      return !list.some(function (o, j) { return j !== i && o.alts.length === 1 && norm(o.label).length > n.length && norm(o.label).indexOf(n) >= 0; });
    });
    var required = [], bonus = [];
    list.forEach(function (k) { (isBonus(k.alts[0], text) ? bonus : required).push(k); });
    return { required: required.slice(0, 30), bonus: bonus.slice(0, 10) };
  }

  /** All text of a resume (parsed upload, builder draft or plain string) */
  function resumeText(r) {
    if (!r) return '';
    if (typeof r === 'string') return r;
    var parts = [r.rawText || '', r.text || '', r.currentRole || '', r.title || '', r.summary || ''];
    var sk = r.skills || {};
    parts = parts.concat(Array.isArray(sk) ? sk : [].concat(sk.technical || [], sk.soft || [], sk.tools || [], sk.languages || [], sk.frameworks || []));
    parts = parts.concat(r.competencies || [], r.certifications || [], r.achievements || []);
    (r.experience || []).forEach(function (e) { parts.push(e.role || '', e.company || '', [].concat(e.responsibilities || e.bullets || e.highlights || []).join(' ')); });
    (r.projects || []).forEach(function (p) { parts.push(p.name || '', [].concat(p.tech || []).join(' '), p.description || '', [].concat(p.bullets || p.highlights || []).join(' ')); });
    (r.education || []).forEach(function (e) { parts.push(e.degree || '', e.field || '', e.institution || e.school || ''); });
    return parts.map(function (x) { return typeof x === 'string' ? x : (x && x.name) || ''; }).join(' \n ');
  }

  function test(alt, txtNorm, txtStems) {
    var n = norm(alt);
    if (txtNorm.indexOf(n) >= 0) return 1;
    var tk = tokens(alt);
    if (!tk.length) return 0;
    var have = tk.filter(function (w) { return txtStems[w]; }).length;
    if (have === tk.length) return 1;
    return have / tk.length >= 0.5 ? 0.5 : 0;
  }

  /** Compare a job and a resume. Same answer on every page. */
  function match(job, resume) {
    var kw = keywords(job);
    var txt = resumeText(resume), txtNorm = norm(txt), stems = {};
    txtNorm.trim().split(' ').forEach(function (w) { if (w) stems[stem(w)] = 1; });
    var matched = [], partial = [], missing = [], bonusFound = [];
    kw.required.forEach(function (k) {
      var best = 0;
      k.alts.forEach(function (a) { best = Math.max(best, test(a, txtNorm, stems)); });
      (best === 1 ? matched : best ? partial : missing).push(k.label);
    });
    kw.bonus.forEach(function (k) { if (k.alts.some(function (a) { return test(a, txtNorm, stems) === 1; })) bonusFound.push(k.label); });
    var total = kw.required.length;
    var score = total ? Math.round((matched.length + partial.length * 0.5) / total * 100) : null;
    return {
      score: score == null ? 0 : score, pct: score, hasJob: total > 0,
      matched: matched, partial: partial, missing: missing,
      bonus: kw.bonus.map(function (k) { return k.label; }), bonusFound: bonusFound,
      keywords: kw.required.map(function (k) { return k.label; })
    };
  }

  global.JobMatch = { match: match, keywords: keywords, cleanKeyword: cleanKeyword, resumeText: resumeText, norm: norm };
})(typeof window !== 'undefined' ? window : globalThis);
