/* MockMaster — ATS resume builder page controller */
(function () {
  'use strict';
  var A = window.ATSResume;
  var $ = function (id) { return document.getElementById(id); };
  var parsed = (window.Utils && Utils.getStored(STORAGE_KEYS.resume, null)) || null;
  var job = (window.Utils && Utils.getStored(STORAGE_KEYS.job, null)) || {};
  var d = A.load();
  // Start from the uploaded resume when there is no draft, or the draft is for another resume
  var srcStamp = parsed ? String(parsed.uploadedAt || parsed.fileName || '') : '';
  // Re-uploading the PDF made here must not wipe the draft: keep it when the texts are the same resume
  function sameResume(draft, up) {
    try {
      var a = {}, b = A.plainText(draft).toLowerCase().match(/[a-z0-9]{3,}/g) || [], c = String(up.rawText || '').toLowerCase().match(/[a-z0-9]{3,}/g) || [];
      if (b.length < 30 || c.length < 30) return false;
      c.forEach(function (w) { a[w] = 1; });
      return b.filter(function (w) { return a[w]; }).length / b.length >= 0.85;
    } catch (_) { return false; }
  }
  if (d && parsed && srcStamp && d._src !== srcStamp && (parsed.source === 'builder' || sameResume(d, parsed))) { d._src = srcStamp; A.save(d); }
  if (!d || (srcStamp && d._src !== srcStamp)) { d = parsed ? A.fromParsed(parsed, job) : A.blank(); d._src = srcStamp; }
  if (!d.contact.title && (job.position || job.title)) d.contact.title = job.position || job.title;
  try {
    var sess = window.DB && DB.getSession && DB.getSession();
    if (sess) { if (!d.contact.email) d.contact.email = sess.email || ''; if (!d.contact.name) d.contact.name = sess.fullName || ''; }
  } catch (_) {}

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ------------------------------------------------------------------ editor
  function field(label, path, val, opts) {
    opts = opts || {};
    var id = 'f_' + path.replace(/[^\w]/g, '_');
    var tag = opts.area
      ? '<textarea id="' + id + '" data-path="' + path + '"' + (opts.rows ? ' rows="' + opts.rows + '"' : '') + ' placeholder="' + esc(opts.ph || '') + '">' + esc(val) + '</textarea>'
      : '<input id="' + id + '" data-path="' + path + '" value="' + esc(val) + '" placeholder="' + esc(opts.ph || '') + '"' + (opts.type ? ' type="' + opts.type + '"' : '') + (opts.im ? ' inputmode="' + opts.im + '"' : '') + '>';
    return '<div><label for="' + id + '">' + label + '</label>' + tag + (opts.hint ? '<div class="ats-hint">' + opts.hint + '</div>' : '') + '</div>';
  }
  function section(id, icon, title, count, inner, open) {
    return '<details class="ats-sec" id="sec_' + id + '"' + (open ? ' open' : '') + '><summary><i class="ic bi ' + icon + '"></i>' + title +
      '<span class="cnt">' + (count != null ? count : '') + '</span></summary><div class="body">' + inner + '</div></details>';
  }

  function renderEditor() {
    var openIds = Array.from(document.querySelectorAll('#editor details[open]')).map(function (x) { return x.id; });
    var first = !document.querySelector('#editor details');
    var c = d.contact, h = [];
    h.push(section('contact', 'bi-person-vcard', 'Contact details', null,
      '<div class="ats-2">' + field('Full name', 'contact.name', c.name, { ph: 'Priya Sharma' }) + field('Target job title', 'contact.title', c.title, { ph: 'Physiotherapist' }) +
      field('Email', 'contact.email', c.email, { type: 'email', ph: 'you@example.com' }) + field('Phone', 'contact.phone', c.phone, { type: 'tel', im: 'tel', ph: '+91 98765 43210' }) +
      field('City, State', 'contact.location', c.location, { ph: 'Pune, Maharashtra' }) + field('LinkedIn / portfolio', 'contact.linkedin', c.linkedin, { ph: 'linkedin.com/in/yourname' }) + '</div>', first || openIds.indexOf('sec_contact') >= 0));
    h.push(section('summary', 'bi-card-text', 'Professional summary', null,
      field('3–4 lines: who you are, years of experience, top skills, what you want', 'summary', d.summary, { area: 1, rows: 4, ph: 'Physiotherapist with 1+ year of clinical experience in orthopaedic and neuro rehabilitation…' }),
      first || openIds.indexOf('sec_summary') >= 0));
    h.push(section('skills', 'bi-lightning-charge', 'Skills', d.skills.length,
      field('Comma separated', 'skills', d.skills.join(', '), { area: 1, rows: 3, ph: 'Manual Therapy, Electrotherapy, Exercise Prescription, Patient Education', hint: 'Use the same words the job post uses.' }),
      first || openIds.indexOf('sec_skills') >= 0));

    var ex = d.experience.map(function (e, i) {
      return '<div class="ats-entry"><button type="button" class="rm" data-rm="experience.' + i + '" aria-label="Remove"><i class="bi bi-trash"></i></button>' +
        '<div class="ats-2">' + field('Job title', 'experience.' + i + '.role', e.role) + field('Company / hospital / organisation', 'experience.' + i + '.company', e.company) +
        field('Start (e.g. Jan 2023)', 'experience.' + i + '.start', e.start) + field('End (or Present)', 'experience.' + i + '.end', e.end) + '</div>' +
        field('Location', 'experience.' + i + '.location', e.location) +
        field('Achievements — one per line', 'experience.' + i + '.bullets', e.bullets.join('\n'), { area: 1, rows: 4, ph: 'Treated 15+ patients daily with orthopaedic conditions using manual therapy' }) +
        '<div class="tools"><button type="button" class="ats-mini" data-polish="experience.' + i + '"><i class="bi bi-magic"></i> Tidy wording</button></div></div>';
    }).join('');
    h.push(section('experience', 'bi-briefcase', 'Work experience / internships', d.experience.length,
      ex + '<button type="button" class="ats-add" data-add="experience"><i class="bi bi-plus-lg"></i> Add experience</button>', openIds.indexOf('sec_experience') >= 0 || first));

    var pr = d.projects.map(function (p, i) {
      return '<div class="ats-entry"><button type="button" class="rm" data-rm="projects.' + i + '" aria-label="Remove"><i class="bi bi-trash"></i></button>' +
        '<div class="ats-2">' + field('Project name', 'projects.' + i + '.name', p.name) + field('Tools / methods used', 'projects.' + i + '.tech', p.tech) + '</div>' +
        field('What you did and the result — one per line', 'projects.' + i + '.bullets', p.bullets.join('\n'), { area: 1, rows: 3 }) +
        '<div class="tools"><button type="button" class="ats-mini" data-polish="projects.' + i + '"><i class="bi bi-magic"></i> Tidy wording</button></div></div>';
    }).join('');
    h.push(section('projects', 'bi-kanban', 'Projects', d.projects.length,
      pr + '<button type="button" class="ats-add" data-add="projects"><i class="bi bi-plus-lg"></i> Add project</button>', openIds.indexOf('sec_projects') >= 0));

    var ed = d.education.map(function (e, i) {
      return '<div class="ats-entry"><button type="button" class="rm" data-rm="education.' + i + '" aria-label="Remove"><i class="bi bi-trash"></i></button>' +
        '<div class="ats-2">' + field('Degree / course', 'education.' + i + '.degree', e.degree) + field('College / school', 'education.' + i + '.school', e.school) +
        field('Year', 'education.' + i + '.year', e.year) + field('CGPA / %', 'education.' + i + '.score', e.score) + '</div></div>';
    }).join('');
    h.push(section('education', 'bi-mortarboard', 'Education', d.education.length,
      ed + '<button type="button" class="ats-add" data-add="education"><i class="bi bi-plus-lg"></i> Add education</button>', openIds.indexOf('sec_education') >= 0));
    h.push(section('extra', 'bi-award', 'Certifications, achievements & languages', null,
      field('Certifications — one per line', 'certifications', d.certifications.join('\n'), { area: 1, rows: 3 }) +
      field('Achievements / awards — one per line', 'achievements', (d.achievements || []).join('\n'), { area: 1, rows: 3, ph: 'Cleared MPSC prelims 2025; NSS volunteer of the year' }) +
      field('Languages (comma separated)', 'languages', d.languages.join(', '), { ph: 'English, Hindi, Marathi' }) +
      '<label class="d-flex align-items-center gap-2 mt-3" style="font-size:.9rem;color:var(--text)"><input type="checkbox" id="declChk" style="width:auto"' + (d.declaration ? ' checked' : '') + '> Add a declaration at the end (often asked for government jobs)</label>',
      openIds.indexOf('sec_extra') >= 0));
    $('editor').innerHTML = h.join('');
  }

  function setPath(path, value) {
    var parts = path.split('.'), o = d;
    for (var i = 0; i < parts.length - 1; i++) o = o[isNaN(parts[i]) ? parts[i] : +parts[i]];
    var k = parts[parts.length - 1];
    if (k === 'bullets' || path === 'certifications' || path === 'achievements') value = A.lines(value);
    else if (path === 'skills' || path === 'languages') value = String(value).split(/[,\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
    o[k] = value;
  }

  // ------------------------------------------------------------------ outputs
  var saveTimer = null;
  function refresh() {
    $('atsPreview').innerHTML = A.renderHTML(d);
    var m = A.keywordMatch(d, job), ch = A.checks(d, m);
    $('atsScore').textContent = ch.score;
    $('atsScorePill').className = 'ats-pill ' + (ch.score >= 75 ? '' : ch.score >= 50 ? 'mid' : 'low');
    $('kwScore').textContent = m.pct == null ? '–' : m.pct + '%';
    $('kwPill').className = 'ats-pill ' + (m.pct == null || m.pct >= 70 ? '' : m.pct >= 45 ? 'mid' : 'low');
    var hasJob = m.keywords.length > 0;
    $('kwNoJob').style.display = hasJob ? 'none' : '';
    $('kwFoundWrap').style.display = hasJob ? '' : 'none';
    $('kwMissWrap').style.display = hasJob && m.missing.length ? '' : 'none';
    $('kwCount').textContent = hasJob ? m.found.length + ' / ' + m.keywords.length : '';
    $('kwFound').innerHTML = m.found.map(function (k) { return '<span class="ats-chip"><i class="bi bi-check2"></i> ' + esc(k) + '</span>'; }).join('');
    var part = m.partial || [];
    $('kwMissing').innerHTML = m.missing.map(function (k) { var p = part.indexOf(k) >= 0; return '<button type="button" class="ats-chip miss' + (p ? ' part' : '') + '" data-addskill="' + esc(k) + '"' + (p ? ' title="Partly in your resume — use the exact words"' : '') + '>+ ' + esc(k) + '</button>'; }).join('');
    $('checks').innerHTML = ch.items.map(function (c) {
      var extra = (!c.ok && /measured with numbers/.test(c.label)) ? numberHelper() : '';
      return '<li class="' + (c.ok ? 'ok' : 'no') + '"><i class="bi ' + (c.ok ? 'bi-check-circle-fill' : 'bi-exclamation-circle-fill') + '"></i><div>' + esc(c.label) + (c.ok ? '' : '<small>' + esc(c.tip) + '</small>') + extra + '</div></li>';
    }).join('');
    clearTimeout(saveTimer); saveTimer = setTimeout(function () { A.save(d); }, 300);
  }

  // ---------------------------------------------- "add a number" helper
  // Lists the bullets without a number and asks one simple question for each,
  // so the user can type the real figure and it is added to that bullet.
  function bulletRefs() {
    var out = [];
    d.experience.forEach(function (e, i) { e.bullets.forEach(function (b, j) { out.push({ k: 'experience', i: i, j: j, text: b, where: e.role || e.company || 'Experience' }); }); });
    d.projects.forEach(function (p, i) { p.bullets.forEach(function (b, j) { out.push({ k: 'projects', i: i, j: j, text: b, where: p.name || 'Project' }); }); });
    return out;
  }
  function numberQuestion(b) {
    var t = b.toLowerCase();
    if (/file|record|entr|document|report|return|ticket|order|transaction|application|letter/.test(t)) return { q: 'How many, how often?', ex: 'e.g. 40+ files per day / 24 monthly reports' };
    if (/patient|client|customer|student|visitor|caller|citizen|applicant|case/.test(t)) return { q: 'How many people per day / week / month?', ex: 'e.g. 25+ patients per day' };
    if (/team|staff|trained|train|mentor|led|supervis|volunteer|member/.test(t)) return { q: 'How many people?', ex: 'e.g. team of 6 / 12 staff trained' };
    if (/reduc|improv|increas|faster|sav|cut|grow|boost|decreas/.test(t)) return { q: 'By how much?', ex: 'e.g. by 20% / saved 5 hours a week' };
    if (/sale|revenue|budget|cost|fund|collect|amount|payment|invoice|₹|rs/.test(t)) return { q: 'How much money or how many?', ex: 'e.g. ₹12 lakh per month / 300+ invoices' };
    if (/project|app|website|module|feature|campaign|event|session|class|workshop/.test(t)) return { q: 'How many or how big?', ex: 'e.g. 5 projects / 200+ users / 10 workshops' };
    return { q: 'How many, how much or how often?', ex: 'e.g. 30+ per week / 3 years / 15%' };
  }
  function numberHelper() {
    var refs = bulletRefs(), without = refs.filter(function (r) { return !/\d|\[/.test(r.text); });
    var need = Math.max(0, Math.ceil(refs.length * 0.3) - (refs.length - without.length));
    if (!without.length) return '';
    return '<div class="num-help"><div class="num-help-head">Add a real number to ' + (need > 1 ? 'at least ' + need + ' of these bullets' : 'one of these bullets') + ' — only what is true for you:</div>' +
      without.slice(0, 6).map(function (r) {
        var q = numberQuestion(r.text);
        return '<div class="num-row"><div class="num-bullet"><span>' + esc(r.where) + ':</span> ' + esc(r.text) + '</div>' +
          '<div class="num-q">' + esc(q.q) + '</div>' +
          '<div class="num-in"><input type="text" maxlength="40" placeholder="' + esc(q.ex) + '" data-numfor="' + r.k + ':' + r.i + ':' + r.j + '">' +
          '<button type="button" class="btn-primary-app btn-sm" data-numadd="' + r.k + ':' + r.i + ':' + r.j + '">Add</button></div></div>';
      }).join('') + '</div>';
  }
  function addNumber(key) {
    var inp = document.querySelector('[data-numfor="' + key + '"]'), v = inp ? inp.value.trim() : '';
    if (!/\d/.test(v)) { Utils.showToast('Type a number, e.g. 25 patients per day', 'warning'); if (inp) inp.focus(); return; }
    var p = key.split(':'), list = d[p[0]][+p[1]].bullets, j = +p[2];
    list[j] = String(list[j]).replace(/[\s.;,]+$/, '') + ' — ' + v.replace(/^[\s—–,-]+/, '');
    renderEditor(); refresh();
    Utils.showToast('Number added', 'success', 1200);
  }
  $('checks').addEventListener('click', function (e) {
    var b = e.target.closest('[data-numadd]'); if (b) addNumber(b.getAttribute('data-numadd'));
  });
  $('checks').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && e.target.matches('[data-numfor]')) { e.preventDefault(); addNumber(e.target.getAttribute('data-numfor')); }
  });

  // ------------------------------------------------------------------ events
  $('editor').addEventListener('change', function (e) {
    if (e.target.id === 'declChk') { d.declaration = e.target.checked; refresh(); }
  });
  function renderGallery() {
    var sample = A.fromParsed({ name: 'Priya Sharma', email: 'priya@mail.com', phone: '98765 43210', currentRole: 'Physiotherapist',
      skills: { technical: ['Manual Therapy', 'Exercise Prescription', 'Electrotherapy', 'Patient Education'] },
      experience: [{ role: 'Physiotherapist', company: 'Apollo Hospital', duration: '2023 – Present', responsibilities: ['Treated 15+ patients daily', 'Designed home exercise plans for post-surgery patients'] }],
      education: [{ degree: 'Bachelor of Physiotherapy', institution: 'DY Patil College', year: '2023' }],
      summary: 'Physiotherapist with hands-on clinical experience in orthopaedic and neuro rehabilitation.' }, {});
    $('gallery').innerHTML = Object.keys(A.TEMPLATES).map(function (k) {
      var T = A.TEMPLATES[k]; sample.template = k;
      return '<button type="button" class="ats-tpl' + (d.template === k ? ' on' : '') + '" data-tpl="' + k + '"><div class="ats-thumb"><div class="ats-paper-mini">' +
        A.renderHTML(sample) + '</div></div><b>' + esc(T.name) + '</b><small>' + esc(T.tag) + '</small></button>';
    }).join('');
    $('tplName').textContent = (A.TEMPLATES[d.template] || A.TEMPLATES.classic).name;
  }
  $('gallery').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tpl]'); if (!b) return;
    d.template = b.getAttribute('data-tpl'); renderGallery(); refresh();
    if (window.innerWidth < 992) Utils.showToast((A.TEMPLATES[d.template] || {}).name + ' template selected — see Preview', 'success', 1500);
  });
  $('editor').addEventListener('input', function (e) {
    var p = e.target.getAttribute('data-path'); if (!p) return;
    setPath(p, e.target.value); refresh();
  });
  $('editor').addEventListener('click', function (e) {
    var add = e.target.closest('[data-add]'), rm = e.target.closest('[data-rm]'), pol = e.target.closest('[data-polish]');
    if (add) {
      var k = add.getAttribute('data-add');
      d[k].push(k === 'experience' ? { role: '', company: '', location: '', start: '', end: '', bullets: [] }
        : k === 'projects' ? { name: '', tech: '', bullets: [] } : { degree: '', school: '', location: '', year: '', score: '' });
      renderEditor(); document.getElementById('sec_' + k).open = true; refresh();
    } else if (rm) {
      var pr = rm.getAttribute('data-rm').split('.');
      if (confirm('Remove this entry?')) { d[pr[0]].splice(+pr[1], 1); renderEditor(); refresh(); }
    } else if (pol) {
      var pp = pol.getAttribute('data-polish').split('.'), item = d[pp[0]][+pp[1]];
      item.bullets = item.bullets.map(A.polishBullet); renderEditor(); refresh();
      Utils.showToast('Wording tidied — check it still says what you did.', 'success');
    }
  });
  document.addEventListener('click', function (e) {
    var chip = e.target.closest('[data-addskill]');
    if (chip) {
      var k = chip.getAttribute('data-addskill');
      if (d.skills.map(function (s) { return s.toLowerCase(); }).indexOf(k.toLowerCase()) < 0) d.skills.push(k);
      renderEditor(); refresh();
      Utils.showToast('Added "' + k + '" to Skills', 'success', 1600);
    }
  });
  document.querySelectorAll('.ats-tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('.ats-tabs button').forEach(function (x) { x.classList.toggle('on', x === b); });
      $('atsGrid').setAttribute('data-tab', b.getAttribute('data-tab'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  function fileBase() { return ((d.contact.name || 'Resume').replace(/[^\p{L}\p{N}]+/gu, '_').replace(/^_|_$/g, '') || 'Resume') + '_Resume'; }
  async function deliver(blob, name) {
    var file = null; try { file = new File([blob], name, { type: blob.type }); } catch (_) {}
    if (file && /Android|iPhone|iPad/i.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function placeholders() { var m = A.plainText(d).match(/\[[^\]\n]{1,30}\]/g); return m ? m.length : 0; }
  function ready() {
    if (!d.contact.name || !(d.contact.email || d.contact.phone)) { Utils.showToast('Add your name and email/phone first', 'warning'); return false; }
    var ph = placeholders();
    if (ph && !confirm('Your resume still has ' + ph + ' [placeholder]' + (ph > 1 ? 's' : '') + ' like "[number]". Replace them with your real numbers before sending it to employers.\n\nDownload anyway?')) {
      document.querySelector('.ats-tabs [data-tab="edit"]').click(); return false;
    }
    return true;
  }

  // ---------------------------------------------------- use this resume now
  function useThisResume(dest) {
    if (!d.contact.name || !(d.skills.length || d.experience.length || d.education.length)) {
      Utils.showToast('Fill in your name, skills and experience or education first', 'warning'); return;
    }
    var parsed = A.toParsed(d);
    d._src = String(parsed.uploadedAt); A.save(d);                 // keep this draft as the source
    Utils.setStored(STORAGE_KEYS.resume, parsed);
    if (job && (job.raw_text || job.description || (job.skills || []).length)) Utils.setStored(STORAGE_KEYS.match, JobMatch.match(job, parsed));
    try { localStorage.removeItem('mm_active_interview'); } catch (_) {}
    try { sessionStorage.removeItem('ipa_interview_setup'); } catch (_) {}
    try {
      if (window.DB && DB.isConfigured && DB.isConfigured() && DB.getSession && DB.getSession() && DB.createResume) {
        DB.createResume({ fileName: 'MockMaster ATS resume', fileUrl: null, fileType: 'pdf', fileSizeBytes: parsed.rawText.length, rawText: parsed.rawText.slice(0, 12000) })
          .then(function (row) {
            if (row && row.id && DB.saveResumeProfile) return DB.saveResumeProfile(row.id, { full_name: parsed.name, email: parsed.email, phone: parsed.phone, summary: parsed.summary,
              experience_json: parsed.experience, education_json: parsed.education, skills_json: parsed.skills, projects_json: parsed.projects, years_experience: parsed.experienceYears, stream: parsed.stream || null });
          }).catch(function (e) { console.warn('resume save', e); });
      }
    } catch (_) {}
    Utils.showToast('Resume saved for your preparation', 'success', 1200);
    setTimeout(function () { location.href = dest; }, 350);
  }
  $('startIvBtn').addEventListener('click', function () { useThisResume('../interview/interview-setup.html'); });
  $('startPlanBtn').addEventListener('click', function () { useThisResume('../preparation/preparation-plan.html'); });
  $('pdfBtn').addEventListener('click', async function () {
    if (!ready()) return;
    if (/[^\u0000-ɏ–-…₹]/.test(A.plainText(d))) Utils.showToast('Tip: write your resume in English — most ATS read English only.', 'info', 3500);
    this.disabled = true;
    try { await deliver(await A.toPDF(d, '../../'), fileBase() + '.pdf'); } catch (e) { Utils.showToast((e && e.message) || 'Could not create PDF', 'error'); }
    this.disabled = false;
  });
  $('docxBtn').addEventListener('click', async function () {
    if (!ready()) return;
    try { await deliver(A.toDOCX(d), fileBase() + '.docx'); } catch (e) { Utils.showToast('Could not create the Word file', 'error'); }
  });
  $('copyBtn').addEventListener('click', async function () {
    try { await navigator.clipboard.writeText(A.plainText(d)); Utils.showToast('Resume text copied', 'success'); }
    catch (_) { Utils.showToast('Copy not allowed here — use PDF or Word', 'info'); }
  });

  function whyNoAI(e) {
    var st = e && e.status, msg = (e && e.message) || '';
    if (st === 401 || /sign in|login|session/i.test(msg)) return 'your login session has expired — sign out and sign in again to use AI';
    if (st === 429 || /limit/i.test(msg)) return 'today\'s AI limit is reached — try again later';
    if (st === 404) return 'the AI service is not deployed yet (ai-chat function)';
    if (st === 503 || /not configured/i.test(msg)) return 'the AI key is not set on the server (GROQ_API_KEY)';
    if (st === 408) return 'the AI took too long to answer';
    if (st === 0 || /reach|network|fetch/i.test(msg)) return 'there is no internet connection';
    return 'the AI service is busy';
  }
  function improveOffline(reason) {
    var ch = A.offlineImprove(d, job);
    renderEditor(); refresh();
    var after = A.keywordMatch(d, job);
    Utils.showToast((reason ? 'AI not available: ' + reason + '. ' : '') +
      (ch.length ? 'Improved without AI: ' + ch.join(', ') + '.' : 'Your resume already uses the job keywords it can — add the missing skills you really have.') +
      (after.pct != null ? ' Job match: ' + after.pct + '%.' : ''), ch.length ? 'info' : 'warning', 7000);
  }

  $('aiBtn').addEventListener('click', async function () {
    var btn = this;
    if (!d.summary && !d.experience.length && !d.projects.length && !d.skills.length) {
      Utils.showToast('Fill in your summary, skills or experience first — AI improves what you write.', 'warning', 4500); return;
    }
    if (!(window.OpenAIInterview && OpenAIInterview.isConfigured && OpenAIInterview.isConfigured())) { improveOffline('AI is not set up in this app'); return; }
    btn.disabled = true; var old = btn.innerHTML; btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Improving…';
    var beforePct = A.keywordMatch(d, job).pct;
    try {
      var mm = A.keywordMatch(d, job);
      var r = await OpenAIInterview.improveResume({ resume: { title: d.contact.title, summary: d.summary, skills: d.skills, experience: d.experience, projects: d.projects, education: d.education, certifications: d.certifications },
        job: job, keywords: mm.keywords || [], missing: mm.missing || [] });
      var n = 0;
      if (r.summary) { d.summary = r.summary; n++; }
      if (r.title && !d.contact.title) d.contact.title = r.title;
      (r.skills || []).forEach(function (k) { k = String(k).trim(); if (k && k.length < 40 && d.skills.map(function (x) { return x.toLowerCase(); }).indexOf(k.toLowerCase()) < 0) { d.skills.push(k); n++; } });
      (r.experience || []).forEach(function (x) { var i = Number(x.index); if (d.experience[i] && x.bullets.length) { d.experience[i].bullets = x.bullets.map(String); n++; } });
      (r.projects || []).forEach(function (x) { var i = Number(x.index); if (d.projects[i] && x.bullets.length) { d.projects[i].bullets = x.bullets.map(String); n++; } });
      renderEditor(); refresh();
      var after = A.keywordMatch(d, job);
      Utils.showToast('Improved with AI' + (after.pct != null ? ' — job match ' + (beforePct != null && beforePct !== after.pct ? beforePct + '% → ' : '') + after.pct + '%' : '') +
        (/\[[^\]]+\]/.test(A.plainText(d)) ? '. Replace the [placeholders] with your real numbers.' : '.'), 'success', 6000);
    } catch (e) {
      console.warn('[Improve with AI]', e);
      improveOffline(whyNoAI(e));
    }
    btn.disabled = false; btn.innerHTML = old;
  });

  if (!A.TEMPLATES[d.template]) d.template = 'classic';
  if (!d.achievements) d.achievements = [];
  renderGallery();
  renderEditor();
  refresh();
})();
