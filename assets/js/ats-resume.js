/**
 * MockMaster — ATS resume builder.
 * Single-column, standard-heading resume that Applicant Tracking Systems can read:
 * no tables, columns, images or icons; real selectable text in PDF and DOCX.
 */
(function (global) {
  'use strict';

  var KEY = 'mm_ats_resume';

  // ------------------------------------------------------------------ model
  function blank() {
    return {
      template: 'classic',
      contact: { name: '', title: '', email: '', phone: '', location: '', linkedin: '', website: '' },
      summary: '', skills: [], experience: [], education: [], projects: [], certifications: [], languages: [], achievements: [], declaration: false
    };
  }

  function lines(v) { return (Array.isArray(v) ? v : String(v || '').split(/\n+/)).map(function (x) { return String(x).replace(/^[\s•●▪◦\-*]+/, '').trim(); }).filter(Boolean); }
  function uniq(a) { var s = {}; return a.filter(function (x) { var k = String(x).toLowerCase().trim(); if (!k || s[k]) return false; s[k] = 1; return true; }); }

  /** Build a draft from the parsed resume (+ job) saved by the upload page */
  function fromParsed(r, job) {
    r = r || {}; job = job || {};
    var d = blank();
    d.contact.name = r.name && r.name !== 'Candidate' ? r.name : '';
    d.contact.email = r.email || '';
    d.contact.phone = r.phone || '';
    d.contact.location = r.location || '';
    d.contact.linkedin = r.linkedin || '';
    d.contact.title = job.position || job.title || (r.currentRole && r.currentRole !== 'Professional' ? r.currentRole : '');
    d.summary = r.summary || '';
    var sk = r.skills || {};
    var skills = Array.isArray(sk) ? sk : [].concat(sk.technical || [], sk.tools || [], sk.languages || [], sk.frameworks || [], sk.soft || []);
    d.skills = uniq(skills.map(String)).slice(0, 30);
    d.experience = (r.experience || []).map(function (e) {
      var dur = String(e.duration || '');
      var parts = dur.split(/\s*[–—-]\s*|\s+to\s+/i);
      return { role: e.role || '', company: e.company || '', location: e.location || '', start: parts[0] || '', end: parts[1] || '', bullets: lines(e.responsibilities || e.highlights || []) };
    });
    d.education = (r.education || []).map(function (e) {
      return { degree: [e.degree, e.field].filter(Boolean).join(', '), school: e.institution || e.university || '', location: '', year: e.year || '', score: e.grade || e.cgpa || '' };
    });
    d.projects = (r.projects || []).map(function (p) {
      return { name: p.name || '', tech: Array.isArray(p.tech) ? p.tech.join(', ') : (p.tech || ''), bullets: lines(p.highlights && p.highlights.length ? p.highlights : (p.description || '')) };
    });
    d.certifications = (r.certifications || []).map(function (c) { return typeof c === 'string' ? c : (c && c.name) || ''; }).filter(Boolean);
    return d;
  }

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { return null; } }
  function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (_) {} }

  // ------------------------------------------------------------ keywords
  var STOP = /^(and|or|the|with|for|from|this|that|will|have|has|our|you|your|are|work|team|good|strong|ability|knowledge|experience|years?|skills?|candidate|role|job|required|preferred|plus|etc)$/i;
  function jobKeywords(job) {
    job = job || {};
    var list = [].concat(job.skills || [], job.requiredSkills || [], job.preferredSkills || [], job.skills_required || []).map(String);
    var text = String(job.description || job.raw_text || '') + ' ' + (job.responsibilities || []).join(' ');
    var low = text.toLowerCase();
    var lex = (global.Streams ? Streams.allSkills().concat(Streams.softSkills) : []);
    lex.forEach(function (k) {
      var kk = k.toLowerCase();
      var re = new RegExp('(^|[^a-z0-9])' + kk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)', 'i');
      if (re.test(low)) list.push(k);
    });
    return uniq(list.filter(function (k) { return k.length > 1 && k.length < 40 && !STOP.test(k); })).slice(0, 40);
  }

  function resumeText(d) {
    return [d.contact.title, d.summary, d.skills.join(' '),
      d.experience.map(function (e) { return [e.role, e.company, e.bullets.join(' ')].join(' '); }).join(' '),
      d.projects.map(function (p) { return [p.name, p.tech, p.bullets.join(' ')].join(' '); }).join(' '),
      d.education.map(function (e) { return e.degree + ' ' + e.school; }).join(' '), d.certifications.join(' '), (d.achievements || []).join(' '), (d.languages || []).join(' ')].join(' ').toLowerCase();
  }

  function keywordMatch(d, job) {
    // Same engine as the Job Match page, so the builder and the upload give the same %
    if (global.JobMatch) {
      var m = JobMatch.match(job, plainText(d));
      return { keywords: m.keywords, found: m.matched, missing: m.partial.concat(m.missing), partial: m.partial, pct: m.pct };
    }
    var kws = jobKeywords(job), txt = resumeText(d);
    var found = [], missing = [];
    kws.forEach(function (k) {
      var kk = k.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      (new RegExp('(^|[^a-z0-9])' + kk + '([^a-z0-9]|$)', 'i').test(txt) ? found : missing).push(k);
    });
    return { keywords: kws, found: found, missing: missing, pct: kws.length ? Math.round(found.length / kws.length * 100) : null };
  }

  // ------------------------------------------------------------ ATS checks
  var VERBS = /^(achieved|analy[sz]ed|assessed|assisted|built|coordinated|created|delivered|designed|developed|diagnosed|drove|evaluated|executed|facilitated|generated|guided|handled|implemented|improved|increased|introduced|launched|led|maintained|managed|mentored|monitored|negotiated|optimi[sz]ed|organi[sz]ed|performed|planned|prepared|presented|processed|produced|reduced|resolved|reviewed|served|streamlined|supervised|supported|taught|tested|trained|treated|upgraded|wrote|conducted|administered|audited|calculated|collaborated|completed|configured|counselled|counseled|documented|enhanced|established|installed|inspected|operated|prescribed|rehabilitated|sold|surveyed)\b/i;

  function checks(d, match) {
    var out = [];
    var c = d.contact;
    var allBullets = [].concat.apply([], d.experience.map(function (e) { return e.bullets; }).concat(d.projects.map(function (p) { return p.bullets; })));
    var words = (d.summary || '').split(/\s+/).filter(Boolean).length;
    function add(ok, label, tip, weight) { out.push({ ok: !!ok, label: label, tip: tip, w: weight || 10 }); }
    add(c.name && c.email && c.phone, 'Name, email and phone at the top', 'ATS and recruiters need these to contact you.', 15);
    add(c.title, 'Target job title under your name', 'Use the exact title from the job post.', 8);
    add(words >= 25 && words <= 90, 'Professional summary of 3–4 lines', words ? 'Yours is ' + words + ' words.' : 'Add a short summary.', 10);
    add(d.skills.length >= 6, 'At least 6 relevant skills', 'List the skills from the job that you really have.', 12);
    add(d.experience.length || d.projects.length, 'Experience, internship or projects listed', 'Freshers: add internships, college projects or training.', 15);
    add(allBullets.length && allBullets.every(function (b) { return b.split(/\s+/).length >= 6; }), 'Bullets are specific (6+ words each)', 'Say what you did, how, and the result.', 8);
    var verbPct = allBullets.length ? allBullets.filter(function (b) { return VERBS.test(b); }).length / allBullets.length : 0;
    add(verbPct >= 0.6, 'Bullets start with action verbs', 'E.g. Managed, Designed, Treated, Reduced, Prepared.', 8);
    var numPct = allBullets.length ? allBullets.filter(function (b) { return /\d|\[/.test(b); }).length / allBullets.length : 0;
    add(numPct >= 0.3, 'Results are measured with numbers', 'Add at least one number to 1 in 3 bullets — how many, how much or how often (e.g. 300+ entries/month, 20 files/day, 15% faster, 5 people trained).', 8);
    add(d.education.length, 'Education section', 'Include degree, institute and year.', 8);
    if (match && match.pct != null) add(match.pct >= 60, 'Matches the job keywords (60%+)', 'Now ' + match.pct + '%. Add missing skills only if you have them.', 8);
    var score = Math.round(out.reduce(function (s, x) { return s + (x.ok ? x.w : 0); }, 0) / out.reduce(function (s, x) { return s + x.w; }, 0) * 100);
    return { items: out, score: score };
  }

  /** Offline polish: tidy wording without adding facts */
  function polishBullet(b) {
    var t = String(b || '').replace(/\s+/g, ' ').trim().replace(/[.;]+$/, '');
    t = t.replace(/^(i\s+)?(was\s+)?responsible\s+for\s+(managing\s+)?/i, 'Managed ')
      .replace(/^(i\s+)?worked\s+on\s+/i, 'Delivered ')
      .replace(/^(i\s+)?worked\s+(as|in|with)\s+/i, 'Worked $2 ')
      .replace(/^(i\s+)?helped\s+(to\s+)?/i, 'Supported ')
      .replace(/^(i\s+)?did\s+/i, 'Completed ')
      .replace(/^(i\s+)?handling\s+/i, 'Handled ')
      .replace(/^(i\s+)?(have\s+)?(done|made)\s+/i, 'Created ')
      .replace(/^i\s+/i, '');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }

  // ------------------------------------------------------------ templates
  // Every template is single-column with standard headings and real text, so all of
  // them pass ATS parsing; they differ in typography, header style, colour and order.
  var TEMPLATES = {
    classic:      { name: 'Classic',      tag: 'Any job',            font: 'helvetica', head: 'center', h: 'rule', accent: [25, 25, 25],   hex: '1A1A1A', order: ['summary', 'skills', 'experience', 'projects', 'education', 'certifications', 'achievements', 'languages'] },
    modern:       { name: 'Modern',       tag: 'Private sector',     font: 'helvetica', head: 'left',   h: 'rule', accent: [13, 148, 136], hex: '0D9488', order: ['summary', 'skills', 'experience', 'projects', 'education', 'certifications', 'achievements', 'languages'] },
    professional: { name: 'Professional', tag: 'Experienced',        font: 'helvetica', head: 'band',   h: 'bar',  accent: [30, 58, 95],   hex: '1E3A5F', order: ['summary', 'experience', 'skills', 'projects', 'education', 'certifications', 'achievements', 'languages'] },
    executive:    { name: 'Executive',    tag: 'Senior / Govt.',     font: 'times',     head: 'center', h: 'caps', accent: [90, 30, 40],   hex: '5A1E28', order: ['summary', 'experience', 'achievements', 'skills', 'education', 'certifications', 'projects', 'languages'] },
    compact:      { name: 'Compact',      tag: 'One page',           font: 'helvetica', head: 'left',   h: 'caps', accent: [55, 65, 81],   hex: '374151', order: ['summary', 'skills', 'experience', 'education', 'projects', 'certifications', 'achievements', 'languages'], tight: true },
    fresher:      { name: 'Fresher',      tag: 'Students & freshers', font: 'helvetica', head: 'band',  h: 'rule', accent: [109, 93, 252], hex: '6D5DFC', order: ['summary', 'education', 'projects', 'skills', 'experience', 'certifications', 'achievements', 'languages'] }
  };
  var TITLES = { summary: 'Professional Summary', skills: 'Skills', experience: 'Work Experience', projects: 'Projects', education: 'Education',
    certifications: 'Certifications', achievements: 'Achievements', languages: 'Languages' };
  function tpl(d) { return TEMPLATES[d.template] || TEMPLATES.classic; }
  function title(d, sec) { return sec === 'summary' && d.template === 'fresher' ? 'Career Objective' : TITLES[sec]; }

  // ------------------------------------------------------------ preview (HTML)
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function contactLine(c) { return [c.phone, c.email, c.location, c.linkedin, c.website].filter(Boolean); }
  function dates(e) { return [e.start, e.end].filter(Boolean).join(' – '); }

  function sectionHTML(d, sec) {
    var h = [];
    if (sec === 'summary' && d.summary) h.push('<p>' + esc(d.summary) + '</p>');
    if (sec === 'skills' && d.skills.length) h.push('<p class="ats-skills">' + d.skills.map(esc).join(' • ') + '</p>');
    if (sec === 'experience') d.experience.forEach(function (e) {
      h.push('<div class="ats-item"><div class="ats-row"><strong>' + esc(e.role) + '</strong><span>' + esc(dates(e)) + '</span></div>');
      var co = [e.company, e.location].filter(Boolean).join(', '); if (co) h.push('<div class="ats-sub">' + esc(co) + '</div>');
      if (e.bullets.length) h.push('<ul>' + e.bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>');
      h.push('</div>');
    });
    if (sec === 'projects') d.projects.forEach(function (p) {
      h.push('<div class="ats-item"><div class="ats-row"><strong>' + esc(p.name) + '</strong></div>');
      if (p.tech) h.push('<div class="ats-sub">' + esc(p.tech) + '</div>');
      if (p.bullets.length) h.push('<ul>' + p.bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>');
      h.push('</div>');
    });
    if (sec === 'education') d.education.forEach(function (e) {
      h.push('<div class="ats-item"><div class="ats-row"><strong>' + esc(e.degree) + '</strong><span>' + esc(e.year) + '</span></div>');
      var sub = [e.school, e.location, e.score].filter(Boolean).join(', '); if (sub) h.push('<div class="ats-sub">' + esc(sub) + '</div>');
      h.push('</div>');
    });
    if (sec === 'certifications' && d.certifications.length) h.push('<ul>' + d.certifications.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>');
    if (sec === 'achievements' && (d.achievements || []).length) h.push('<ul>' + d.achievements.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>');
    if (sec === 'languages' && d.languages.length) h.push('<p>' + d.languages.map(esc).join(', ') + '</p>');
    return h.length ? '<h2>' + esc(title(d, sec)) + '</h2>' + h.join('') : '';
  }

  function renderHTML(d) {
    var c = d.contact, T = tpl(d), h = [];
    h.push('<div class="ats-doc ats-' + esc(d.template) + ' head-' + T.head + ' h-' + T.h + (T.tight ? ' tight' : '') + '" style="--acc:#' + T.hex + '">');
    h.push('<header class="ats-head"><h1>' + esc(c.name || 'Your Name') + '</h1>');
    if (c.title) h.push('<div class="ats-title">' + esc(c.title) + '</div>');
    var cl = contactLine(c); if (cl.length) h.push('<div class="ats-contact">' + cl.map(esc).join(' | ') + '</div>');
    h.push('</header>');
    T.order.forEach(function (sec) { h.push(sectionHTML(d, sec)); });
    if (d.declaration) {
      h.push('<h2>Declaration</h2><p>I hereby declare that the information given above is true to the best of my knowledge and belief.</p>' +
        '<div class="ats-row ats-sign"><span>Place: ' + esc(c.location ? c.location.split(',')[0] : '') + '</span><span>' + esc(c.name || '') + '</span></div>');
    }
    h.push('</div>');
    return h.join('');
  }

  // ------------------------------------------------------------ plain blocks (shared by PDF/DOCX)
  function blocks(d) {
    var c = d.contact, T = tpl(d), b = [];
    b.push({ t: 'name', text: c.name || 'Your Name' });
    if (c.title) b.push({ t: 'title', text: c.title });
    var cl = contactLine(c); if (cl.length) b.push({ t: 'contact', text: cl.join(' | ') });
    b.push({ t: 'endhead' });
    function sec(name) { b.push({ t: 'h', text: T.h === 'caps' || T.h === 'bar' || T.h === 'rule' ? name.toUpperCase() : name }); }
    T.order.forEach(function (k) {
      if (k === 'summary' && d.summary) { sec(title(d, k)); b.push({ t: 'p', text: d.summary }); }
      if (k === 'skills' && d.skills.length) { sec(title(d, k)); b.push({ t: 'p', text: d.skills.join(' • ') }); }
      if (k === 'experience' && d.experience.length) {
        sec(title(d, k));
        d.experience.forEach(function (e) {
          b.push({ t: 'row', left: e.role, right: dates(e) });
          var co = [e.company, e.location].filter(Boolean).join(', '); if (co) b.push({ t: 'sub', text: co });
          e.bullets.forEach(function (x) { b.push({ t: 'li', text: x }); });
          b.push({ t: 'gap' });
        });
      }
      if (k === 'projects' && d.projects.length) {
        sec(title(d, k));
        d.projects.forEach(function (p) {
          b.push({ t: 'row', left: p.name, right: '' });
          if (p.tech) b.push({ t: 'sub', text: p.tech });
          p.bullets.forEach(function (x) { b.push({ t: 'li', text: x }); });
          b.push({ t: 'gap' });
        });
      }
      if (k === 'education' && d.education.length) {
        sec(title(d, k));
        d.education.forEach(function (e) {
          b.push({ t: 'row', left: e.degree, right: e.year });
          var sub = [e.school, e.location, e.score].filter(Boolean).join(', '); if (sub) b.push({ t: 'sub', text: sub });
        });
      }
      if (k === 'certifications' && d.certifications.length) { sec(title(d, k)); d.certifications.forEach(function (x) { b.push({ t: 'li', text: x }); }); }
      if (k === 'achievements' && (d.achievements || []).length) { sec(title(d, k)); d.achievements.forEach(function (x) { b.push({ t: 'li', text: x }); }); }
      if (k === 'languages' && d.languages.length) { sec(title(d, k)); b.push({ t: 'p', text: d.languages.join(', ') }); }
    });
    if (d.declaration) {
      sec('Declaration');
      b.push({ t: 'p', text: 'I hereby declare that the information given above is true to the best of my knowledge and belief.' });
      b.push({ t: 'row', left: 'Place: ' + (c.location ? c.location.split(',')[0] : ''), right: c.name || '', plain: true });
    }
    return b;
  }

  // ------------------------------------------------------------ PDF (real, selectable text)
  function asciiSafe(s) {
    return String(s || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/ /g, ' ').replace(/•/g, '•');
  }
  async function toPDF(d, base) {
    if (!(global.jspdf && global.jspdf.jsPDF)) {
      await new Promise(function (res, rej) {
        var s = document.createElement('script'); s.src = (base || '../../') + 'vendor/jspdf/jspdf.umd.min.js';
        s.onload = res; s.onerror = function () { rej(new Error('Could not load the PDF library')); }; document.head.appendChild(s);
      });
    }
    var T = tpl(d);
    var doc = new global.jspdf.jsPDF({ unit: 'pt', format: 'a4' });
    var W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = T.tight ? 40 : 48, y = M;
    var F = T.font, acc = T.accent, band = T.head === 'band', center = T.head === 'center';
    var lh = T.tight ? 1.28 : 1.38, body = T.tight ? 9.6 : 10;
    function need(h) { if (y + h > H - M) { doc.addPage(); y = M; } }
    function text(str, size, style, color, indent, align) {
      doc.setFont(F, style || 'normal'); doc.setFontSize(size); doc.setTextColor.apply(doc, color || [25, 25, 25]);
      var x = M + (indent || 0);
      doc.splitTextToSize(asciiSafe(str), W - M - x).forEach(function (ln) {
        need(size * lh);
        if (align === 'center') doc.text(ln, W / 2, y + size, { align: 'center' }); else doc.text(ln, x, y + size);
        y += size * lh;
      });
    }
    var headTop = 0;
    if (band) { doc.setFillColor.apply(doc, acc); doc.rect(0, 0, W, 96, 'F'); y = 26; }
    var white = [255, 255, 255];
    blocks(d).forEach(function (b) {
      switch (b.t) {
        case 'name': text(b.text, T.tight ? 18 : 21, 'bold', band ? white : acc, 0, center ? 'center' : null); y += 1; break;
        case 'title': text(b.text, 11.5, 'bold', band ? [235, 235, 245] : [70, 70, 70], 0, center ? 'center' : null); break;
        case 'contact': text(b.text, 9.3, 'normal', band ? [230, 230, 240] : [80, 80, 80], 0, center ? 'center' : null); break;
        case 'endhead':
          if (band) y = Math.max(y, 96) + 10;
          else if (center) { y += 2; doc.setDrawColor.apply(doc, acc); doc.setLineWidth(1.2); doc.line(M, y, W - M, y); y += 6; }
          else y += 4;
          break;
        case 'h':
          need(32); y += T.tight ? 5 : 9;
          if (T.h === 'bar') {
            doc.setFillColor(238, 241, 246); doc.rect(M, y, W - 2 * M, 17, 'F'); doc.setFillColor.apply(doc, acc); doc.rect(M, y, 3, 17, 'F');
            doc.setFont(F, 'bold'); doc.setFontSize(10.5); doc.setTextColor.apply(doc, acc); doc.text(b.text, M + 9, y + 12.2); y += 23;
          } else if (T.h === 'caps') {
            doc.setFont(F, 'bold'); doc.setFontSize(10.5); doc.setTextColor.apply(doc, acc);
            doc.text(b.text, center ? W / 2 : M, y + 11, center ? { align: 'center', charSpace: 1.2 } : { charSpace: 1.2 }); y += 15;
            doc.setDrawColor(200, 200, 200); doc.setLineWidth(0.5); doc.line(M, y, W - M, y); y += 5;
          } else {
            doc.setFont(F, 'bold'); doc.setFontSize(11); doc.setTextColor.apply(doc, acc);
            doc.text(b.text, M, y + 11); y += 15; doc.setDrawColor.apply(doc, acc); doc.setLineWidth(0.9); doc.line(M, y, W - M, y); y += 6;
          }
          break;
        case 'p': text(b.text, body, 'normal'); break;
        case 'row':
          need(16); doc.setFont(F, b.plain ? 'normal' : 'bold'); doc.setFontSize(10.5); doc.setTextColor(20, 20, 20);
          var right = asciiSafe(b.right || ''), rw = right ? doc.getTextWidth(right) + 12 : 0;
          var left = doc.splitTextToSize(asciiSafe(b.left || ''), W - 2 * M - rw);
          doc.text(left[0] || '', M, y + 10.5);
          if (right) { doc.setFont(F, b.plain ? 'bold' : 'normal'); doc.setFontSize(9.5); doc.setTextColor(70, 70, 70); doc.text(right, W - M, y + 10.5, { align: 'right' }); }
          y += 14; if (left.length > 1) text(left.slice(1).join(' '), 10.5, 'bold'); break;
        case 'sub': text(b.text, 9.5, 'italic', [85, 85, 85]); break;
        case 'li':
          doc.setFont(F, 'normal'); doc.setFontSize(body); doc.setTextColor(25, 25, 25);
          var ls = doc.splitTextToSize(asciiSafe(b.text), W - 2 * M - 14);
          ls.forEach(function (ln, i) { need(body * lh + 0.5); if (i === 0) { doc.setTextColor.apply(doc, acc); doc.text('•', M + 2, y + body); doc.setTextColor(25, 25, 25); } doc.text(ln, M + 14, y + body); y += body * lh + 0.5; });
          break;
        case 'gap': y += T.tight ? 2 : 4; break;
      }
    });
    doc.setProperties({ title: (d.contact.name || 'Resume') + ' - Resume', author: d.contact.name || '', creator: 'MockMaster' });
    return doc.output('blob');
  }
  // ------------------------------------------------------------ DOCX (minimal, real Word file)
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { var c = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {               // store-only ZIP
    var enc = new TextEncoder(), parts = [], central = [], offset = 0;
    files.forEach(function (f) {
      var name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
      lh.setUint32(14, crc, true); lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
      ch.setUint32(16, crc, true); ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + data.length;
    });
    var csize = central.reduce(function (s, a) { return s + a.length; }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, csize, true); end.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [new Uint8Array(end.buffer)]), { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  function x(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function run(text, o) {
    o = o || {};
    var f = o.font || 'Calibri';
    var rp = '<w:rPr><w:rFonts w:ascii="' + f + '" w:hAnsi="' + f + '" w:cs="' + f + '"/>' + (o.b ? '<w:b/>' : '') + (o.i ? '<w:i/>' : '') +
      (o.color ? '<w:color w:val="' + o.color + '"/>' : '') + '<w:sz w:val="' + (o.sz || 21) + '"/></w:rPr>';
    return '<w:r>' + rp + '<w:t xml:space="preserve">' + x(text) + '</w:t></w:r>';
  }
  function para(inner, o) {
    o = o || {};
    var pp = '<w:pPr><w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 40 : o.after) + '"/>' +
      (o.ind ? '<w:ind w:left="360" w:hanging="220"/>' : '') + (o.tab ? '<w:tabs><w:tab w:val="right" w:pos="10080"/></w:tabs>' : '') +
      (o.border ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="' + o.border + '"/></w:pBdr>' : '') +
      (o.shade ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.shade + '"/>' : '') + (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : '') + '</w:pPr>';
    return '<w:p>' + pp + inner + '</w:p>';
  }
  function toDOCX(d) {
    var T = tpl(d), accent = T.hex, body = [], center = T.head !== 'left';
    var font = T.font === 'times' ? 'Times New Roman' : 'Calibri';
    var band = T.head === 'band', jc = T.head === 'left' ? null : 'center';
    function R(text, o) { o = o || {}; o.font = font; return run(text, o); }
    blocks(d).forEach(function (b) {
      switch (b.t) {
        case 'name': body.push(para(R(b.text, { b: 1, sz: 40, color: band ? 'FFFFFF' : accent }), { after: 20, jc: band ? 'center' : jc, shade: band ? accent : null })); break;
        case 'title': body.push(para(R(b.text, { b: 1, sz: 23, color: band ? 'FFFFFF' : '444444' }), { after: 20, jc: band ? 'center' : jc, shade: band ? accent : null })); break;
        case 'contact': body.push(para(R(b.text, { sz: 19, color: band ? 'FFFFFF' : '444444' }), { after: 60, jc: band ? 'center' : jc, shade: band ? accent : null })); break;
        case 'endhead': body.push(para('', { after: 60, border: band ? null : accent })); break;
        case 'h': body.push(para(R(b.text, { b: 1, sz: 22, color: accent }), { before: 180, after: 60, border: T.h === 'bar' ? null : accent, shade: T.h === 'bar' ? 'EEF1F6' : null })); break;
        case 'p': body.push(para(R(b.text), { after: 60 })); break;
        case 'row': body.push(para(R(b.left, { b: b.plain ? 0 : 1 }) + (b.right ? '<w:r><w:tab/></w:r>' + R(b.right, { sz: 19, b: b.plain ? 1 : 0 }) : ''), { tab: 1, after: 0, before: 40 })); break;
        case 'sub': body.push(para(R(b.text, { i: 1, sz: 19, color: '555555' }), { after: 20 })); break;
        case 'li': body.push(para(R('\u2022\t' + b.text), { ind: 1, after: 20 })); break;
        case 'gap': body.push(para('', { after: 40 })); break;
      }
    });
    var docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body.join('') +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="900" w:bottom="900" w:left="900" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>';
    return zip([
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>' },
      { name: 'docProps/core.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>' + x((d.contact.name || 'Resume') + ' - Resume') + '</dc:title><dc:creator>' + x(d.contact.name || 'MockMaster') + '</dc:creator></cp:coreProperties>' },
      { name: 'word/document.xml', data: docXml }
    ]);
  }

  function plainText(d) {
    return blocks(d).map(function (b) {
      if (b.t === 'h') return '\n' + b.text;
      if (b.t === 'row') return b.left + (b.right ? '  (' + b.right + ')' : '');
      if (b.t === 'li') return '• ' + b.text;
      if (b.t === 'gap' || b.t === 'endhead') return '';
      return b.text;
    }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  /**
   * Improve without AI (no login / no internet / AI limit): uses only facts already in the resume.
   * - rewrites the summary with the target job title, years and the job keywords the resume shows
   * - adds those keywords (in the job's exact wording) to Skills
   * - starts every bullet with an action verb
   * Returns a short list of what changed.
   */
  function offlineImprove(d, job) {
    var changes = [], m = keywordMatch(d, job || {});
    var have = (m.found || []).slice();
    var low = d.skills.map(function (x) { return x.toLowerCase(); });
    var added = [];
    have.forEach(function (k) {
      var alt = String(k).split(' / ')[0];
      if (low.indexOf(alt.toLowerCase()) < 0) { d.skills.push(alt); low.push(alt.toLowerCase()); added.push(alt); }
    });
    if (added.length) changes.push(added.length + ' job keyword' + (added.length > 1 ? 's' : '') + ' added to Skills');

    var before = JSON.stringify([d.experience, d.projects]);
    d.experience.forEach(function (e) { e.bullets = e.bullets.map(polishBullet); });
    d.projects.forEach(function (p) { p.bullets = p.bullets.map(polishBullet); });
    if (JSON.stringify([d.experience, d.projects]) !== before) changes.push('bullets start with action verbs');

    var title = (d.contact.title || (job && (job.position || job.title)) || (d.experience[0] && d.experience[0].role) || '').trim();
    var years = 0;
    d.experience.forEach(function (e) {
      var s1 = parseInt(String(e.start).match(/(19|20)\d\d/) || [0], 10);
      var e1 = /present|current|now/i.test(e.end || '') ? new Date().getFullYear() : parseInt(String(e.end).match(/(19|20)\d\d/) || [0], 10);
      if (s1 && e1 && e1 >= s1) years += e1 - s1;
    });
    var kws = have.map(function (k) { return String(k).split(' / ')[0]; })
      .concat(d.skills).filter(function (k, i, a) { return k && a.map(function (x) { return String(x).toLowerCase(); }).indexOf(String(k).toLowerCase()) === i; });
    function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
    if (title && kws.length) {
      var s = title.charAt(0).toUpperCase() + title.slice(1) + (years ? ' with ' + years + '+ year' + (years > 1 ? 's' : '') + ' of experience in ' : ' trained in ') + list(kws.slice(0, 3)) + '.';
      if (kws.length > 3) s += ' Skilled in ' + list(kws.slice(3, 7)) + '.';
      var old = String(d.summary || '').split(/(?<=[.!?])\s+/).filter(function (x) {
        return x.trim() && x.toLowerCase().indexOf(title.toLowerCase()) !== 0 && !/^(skilled in|with \d)/i.test(x.trim());
      });
      var out = s;
      for (var i = 0; i < old.length && (out + ' ' + old[i]).split(/\s+/).length <= 80; i++) out += ' ' + old[i].trim();
      if (out !== d.summary) { d.summary = out; changes.push('summary rewritten for ' + title); }
    }
    if (!d.contact.title && title) d.contact.title = title;
    return changes;
  }

  /** Builder draft → the resume object used by interview, plan and job match */
  function toParsed(d) {
    var c = d.contact || {};
    var years = 0;
    (d.experience || []).forEach(function (e) {
      var s = parseInt(String(e.start).match(/(19|20)\d\d/) || [0], 10);
      var en = /present|current|now/i.test(e.end || '') ? new Date().getFullYear() : parseInt(String(e.end).match(/(19|20)\d\d/) || [0], 10);
      if (s && en && en >= s) years += en - s;
    });
    var text = plainText(d);
    var out = {
      name: c.name || 'Candidate', email: c.email || '', phone: c.phone || '', location: c.location || '', linkedin: c.linkedin || '',
      currentRole: c.title || (d.experience[0] && d.experience[0].role) || '', summary: d.summary || '',
      skills: { technical: d.skills.slice(), soft: [] },
      experience: d.experience.map(function (e) { return { role: e.role, company: e.company, location: e.location, duration: [e.start, e.end].filter(Boolean).join(' - '), responsibilities: e.bullets.slice() }; }),
      projects: d.projects.map(function (p) { return { name: p.name, tech: String(p.tech || '').split(/,\s*/).filter(Boolean), description: p.bullets.join('. '), highlights: p.bullets.slice() }; }),
      education: d.education.map(function (e) { return { degree: e.degree, institution: e.school, year: e.year, grade: e.score }; }),
      certifications: d.certifications.slice(), achievements: (d.achievements || []).slice(), languages: (d.languages || []).slice(),
      experienceYears: years, rawText: text, rawTextPreview: text.slice(0, 2000), rawTextLength: text.length,
      fileName: 'MockMaster ATS resume', source: 'builder', uploadedAt: new Date().toISOString()
    };
    if (global.Streams) { try { out.stream = Streams.detect({ title: c.title, text: text }).id; } catch (_) {} }
    return out;
  }

  global.ATSResume = {
    toParsed: toParsed,
    offlineImprove: offlineImprove,
    blank: blank, fromParsed: fromParsed, load: load, save: save, lines: lines,
    keywordMatch: keywordMatch, checks: checks, polishBullet: polishBullet,
    renderHTML: renderHTML, toPDF: toPDF, toDOCX: toDOCX, plainText: plainText, TEMPLATES: TEMPLATES
  };
})(typeof window !== 'undefined' ? window : globalThis);
