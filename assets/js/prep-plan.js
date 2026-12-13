/**
 * MockMaster — detailed 7-day interview preparation plan.
 * Offline builder (works without AI) + helpers. The AI version comes from
 * OpenAIInterview.preparationPlan() and uses the same shape:
 *   { day, focus, goal, minutes, tasks:[], questions:[], activity }
 */
(function (global) {
  'use strict';

  function uniq(a) { var s = {}; return a.filter(function (x) { var k = String(x).toLowerCase(); if (!x || s[k]) return false; s[k] = 1; return true; }); }
  function skillsOf(resume) {
    var sk = (resume && resume.skills) || {};
    return uniq(Array.isArray(sk) ? sk : [].concat(sk.technical || [], sk.tools || []));
  }

  /**
   * @param {{resume, job, match, setup, weak:[string]}} ctx
   */
  function build(ctx) {
    ctx = ctx || {};
    var resume = ctx.resume || {}, job = ctx.job || {}, match = ctx.match || {}, setup = ctx.setup || {};
    var I = global.InterviewI18n, S = global.Streams;
    var code = setup.language || 'en';
    var T = (I && I.templates(code)) || (I && I.templates('en')) || {};
    var position = setup.position || job.position || job.title || resume.currentRole || 'your target role';
    var sid = setup.stream || resume.stream || (S ? S.detectFromProfile(resume, job).id : 'general');
    var st = S ? S.get(sid) : { name: 'your field', types: [], bank: {}, skills: [] };
    var role = I && I.localizeRole ? I.localizeRole(position, code) : position;
    var fmt = function (tpl, v) { return I ? I.fmt(tpl, Object.assign({ role: role, field: role }, v || {})) : tpl; };
    var tq = function (key, v) { return T[key] ? fmt(T[key][0], v) : ''; };
    var bankQ = function (cat, n) { return code === 'en' ? (st.bank[cat] || []).slice(0, n || 2) : []; };

    var mySkills = skillsOf(resume);
    var fieldSkills = (st.skills || []).filter(function (k) { return mySkills.some(function (m) { return m.toLowerCase() === k.toLowerCase(); }); });
    var topSkills = uniq(fieldSkills.concat(mySkills)).slice(0, 6);
    var gaps = uniq((match.missing || []).concat((job.skills || []).filter(function (k) {
      return !mySkills.some(function (m) { return m.toLowerCase() === String(k).toLowerCase(); });
    }))).slice(0, 5);
    var weak = (ctx.weak || []).slice(0, 3);
    var types = (st.types || []).slice(0, 2);
    var exp0 = (resume.experience || [])[0];
    var proj0 = (resume.projects || [])[0];

    var days = [];
    days.push({
      focus: 'Understand the ' + position + ' role inside out',
      goal: 'Be able to explain what the job involves, what the employer expects and why you fit.',
      minutes: 75,
      tasks: [
        'Read the job description line by line and highlight every duty, skill and requirement.',
        'Write the 8–10 most important day-to-day duties of a ' + position + ' in your own words.',
        'List the rules, procedures, tools or standards this job uses most, and mark the ones you are unsure about.',
        'Match each requirement to one real example from your resume (' + (exp0 ? [exp0.role, exp0.company].filter(Boolean).join(', ') : 'education, internship or projects') + ').'
      ],
      questions: [tq('role_duties'), tq('role_knowledge'), tq('intro')].filter(Boolean),
      activity: 'Record a 60-second answer to "Tell me about yourself" for this role and listen to it once.'
    });
    types.forEach(function (t, i) {
      if (days.length >= 3) return;
      days.push({
        focus: t.label,
        goal: 'Revise the core ' + t.label.toLowerCase() + ' topics a panel will test, and practise explaining them simply.',
        minutes: 90,
        tasks: [
          'Make a one-page summary of the key concepts, rules or procedures in "' + t.label + '".',
          (topSkills[i * 2] ? 'Revise ' + topSkills.slice(i * 2, i * 2 + 2).join(' and ') + ': definitions, steps and one real example each.' : 'Revise the basics you studied for this area and one real example.'),
          'Write 5 short questions an interviewer could ask on this topic and answer each in 3–4 sentences.',
          'Note one recent change, case or news item related to this area that you can mention.'
        ],
        questions: bankQ(t.cats[0], 2).concat([tq(i === 0 ? 'role_challenge' : 'role_first_week')],
          topSkills[i] ? [tq('skill_c', { skill: topSkills[i] })] : []).filter(Boolean).slice(0, 3),
        activity: 'Explain one concept from today to a friend or family member in under 2 minutes, without notes.'
      });
    });
    while (days.length < 3) days.push({
      focus: 'Core knowledge for ' + position, goal: 'Strengthen the subject knowledge this role needs.', minutes: 90,
      tasks: ['Revise the main topics from your degree or training that this job uses.', 'Prepare one example for each of your top skills: ' + (topSkills.join(', ') || 'your key skills') + '.',
        'Answer 5 practice questions in writing, then say them aloud.'],
      questions: [tq('skill_a', { skill: topSkills[0] || position }), tq('role_knowledge')].filter(Boolean),
      activity: 'Teach one topic to someone for 2 minutes.'
    });
    days.push({
      focus: gaps.length ? 'Close your skill gaps' : 'Deepen your strongest skills',
      goal: gaps.length ? 'Be able to talk honestly and confidently about: ' + gaps.join(', ') + '.' : 'Turn your top skills into strong, specific stories.',
      minutes: 90,
      tasks: (gaps.length ? gaps.slice(0, 3).map(function (g) { return 'Learn the basics of ' + g + ': what it is, where it is used in this job, and one simple example.'; })
        : topSkills.slice(0, 3).map(function (k) { return 'Write one result-focused example of using ' + k + ' (what you did, how, result).'; }))
        .concat(['Prepare your honest answer for "You do not have X — how will you learn it?" with a 30-day learning plan.']),
      questions: (gaps.length ? gaps.slice(0, 2).map(function (g) { return tq('gap', { skill: g }); }) : [tq('skill_b', { skill: topSkills[0] || position })]).filter(Boolean),
      activity: 'Watch one short tutorial or read one guide on your biggest gap and write 5 key points.'
    });
    days.push({
      focus: 'Situations, people and ethics',
      goal: 'Handle situational and behavioural questions with calm, structured STAR answers.',
      minutes: 75,
      tasks: [
        'Learn the STAR method: Situation, Task, Action, Result — write one example for each of: pressure, conflict, mistake, leadership.',
        'Think through 3 difficult situations a ' + position + ' faces (an angry person, a rule being bent, an emergency) and your step-by-step response.',
        'Prepare a clear, honest stand on integrity questions (favours, pressure, confidentiality).'
      ].concat(weak.length ? ['Re-practise your weakest areas from your last mock interview: ' + weak.join('; ') + '.'] : []),
      questions: bankQ('scenario', 1).concat([tq('role_people'), tq('role_ethics'), tq('behavioral')]).filter(Boolean).slice(0, 3),
      activity: 'Answer two of today\'s questions aloud with a timer: 90 seconds each.'
    });
    days.push({
      focus: 'Your story: introduction, experience and goals',
      goal: 'Have polished, natural answers for the questions every interview starts and ends with.',
      minutes: 60,
      tasks: [
        'Finalise a 60–90 second self-introduction: education → experience → key skills → why this role.',
        (proj0 ? 'Prepare a 2-minute STAR story about "' + proj0.name + '".' : 'Prepare a 2-minute STAR story about your best project, internship or achievement.'),
        'Prepare 3 strengths (with proof) and 1 honest weakness (with what you are doing about it).',
        'Prepare 2 thoughtful questions to ask the panel at the end.'
      ],
      questions: [tq('intro'), tq('strength'), tq('motivation')].filter(Boolean),
      activity: 'Stand in front of a mirror and give your introduction twice — once slowly, once confidently.'
    });
    days.push({
      focus: 'Full mock interview and final revision',
      goal: 'Experience the real interview once more and fix your last weak points.',
      minutes: 60,
      tasks: [
        'Take a full AI mock interview for ' + position + ' in the language you will be interviewed in.',
        'Read your report: re-answer your 3 lowest-scoring questions using the suggested answers.',
        'Revise your one-page notes from Days 1–4.',
        'Plan the interview day: documents, dress, route, reaching 30 minutes early.'
      ],
      questions: [tq('closing'), tq('role_first_week')].filter(Boolean),
      activity: 'Sleep well — a fresh mind answers better than one more hour of reading.'
    });
    return days.slice(0, 7).map(function (d, i) { d.day = i + 1; d.tasks = d.tasks.filter(Boolean); return d; });
  }

  global.PrepPlan = { build: build };
})(typeof window !== 'undefined' ? window : globalThis);
