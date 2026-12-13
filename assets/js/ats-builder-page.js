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
    $('kwMissing').innerHTML = m.missing.map(function (k) { return '<button type="button" class="ats-chip miss" data-addskill="' + esc(k) + '">+ ' + esc(k) + '</button>'; }).join('');
    $('checks').innerHTML = ch.items.map(function (c) {
      return '<li class="' + (c.ok ? 'ok' : 'no') + '"><i class="bi ' + (c.ok ? 'bi-check-circle-fill' : 'bi-exclamation-circle-fill') + '"></i><div>' + esc(c.label) + (c.ok ? '' : '<small>' + esc(c.tip) + '</small>') + '</div></li>';
    }).join('');
    clearTimeout(saveTimer); saveTimer = setTimeout(function () { A.save(d); }, 300);
  }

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
  function ready() {
    if (!d.contact.name || !(d.contact.email || d.contact.phone)) { Utils.showToast('Add your name and email/phone first', 'warning'); return false; }
    return true;
  }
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

  $('aiBtn').addEventListener('click', async function () {
    var btn = this;
    if (!(window.OpenAIInterview && OpenAIInterview.isConfigured && OpenAIInterview.isConfigured())) {
      d.experience.forEach(function (e) { e.bullets = e.bullets.map(A.polishBullet); });
      d.projects.forEach(function (p) { p.bullets = p.bullets.map(A.polishBullet); });
      renderEditor(); refresh(); Utils.showToast('AI is offline — wording tidied instead.', 'info'); return;
    }
    btn.disabled = true; var old = btn.innerHTML; btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Improving…';
    try {
      var r = await OpenAIInterview.improveResume({ resume: { title: d.contact.title, summary: d.summary, skills: d.skills, experience: d.experience, projects: d.projects, education: d.education }, job: job });
      if (r.summary) d.summary = r.summary;
      (r.experience || []).forEach(function (x) { var i = Number(x.index); if (d.experience[i] && Array.isArray(x.bullets) && x.bullets.length) d.experience[i].bullets = x.bullets.map(String); });
      (r.projects || []).forEach(function (x) { var i = Number(x.index); if (d.projects[i] && Array.isArray(x.bullets) && x.bullets.length) d.projects[i].bullets = x.bullets.map(String); });
      renderEditor(); refresh();
      Utils.showToast('Improved. Replace any [placeholders] with your real numbers.', 'success', 4000);
    } catch (e) {
      console.warn(e);
      Utils.showToast(/sign in/i.test((e && e.message) || '') ? 'Sign in again to use AI.' : 'AI is busy — try again in a minute.', 'warning');
    }
    btn.disabled = false; btn.innerHTML = old;
  });

  if (!A.TEMPLATES[d.template]) d.template = 'classic';
  if (!d.achievements) d.achievements = [];
  renderGallery();
  renderEditor();
  refresh();
})();
