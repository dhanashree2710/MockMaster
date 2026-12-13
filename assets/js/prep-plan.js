/**
 * MockMaster — detailed 7-day preparation plan (offline builder + storage).
 * The AI version (OpenAIInterview.generatePlan) replaces this when available.
 */
(function (global) {
  'use strict';
  var KEY = 'mm_prep_plan', PROG = 'mm_prep_progress';

  function pick(arr, n) { return (arr || []).slice(0, n); }
  function uniq(a) { var s = {}; return a.filter(function (x) { var k = String(x).toLowerCase(); if (!x || s[k]) return false; s[k] = 1; return true; }); }

  /**
   * @param {{resume, job, match, report, position, streamId}} c
   */
  function buildOffline(c) {
    var S = global.Streams, st = S.get(c.streamId || 'general');
    var role = c.position || st.name;
    var resume = c.resume || {}, match = c.match || {};
    var sk = resume.skills || {};
    var mySkills = uniq([].concat(Array.isArray(sk) ? sk : [].concat(sk.technical || [], sk.tools || [])));
    var fieldSkills = st.skills || [];
    var gaps = uniq([].concat(match.missing || [])).slice(0, 5);
    var types = st.types || [];
    var bank = function (cat) { return (st.bank[cat] || []).map(function (q) { return typeof q === 'string' ? q : q.en; }); };
    var allBank = Object.keys(st.bank).reduce(function (a, k) { return a.concat(bank(k)); }, []);
    var exp = (resume.experience || []).filter(function (e) { return e.role || e.company; });
    var proj = (resume.projects || []).filter(function (p) { return p.name; });
    var weak = [];
    if (c.report && c.report.answers) {
      weak = c.report.answers.slice().sort(function (a, b) { return (a.score || 0) - (b.score || 0); }).slice(0, 3).map(function (a) { return a.question; });
    }
    var t1 = types[0] || { label: 'Core knowledge', cats: ['core'] }, t2 = types[1] || types[0] || t1;

    var days = [
      { title: 'Understand the post', goal: 'Know exactly what the ' + role + ' does and what the panel will look for.', minutes: 60,
        tasks: ['Read the job description / notification twice and underline every duty and requirement',
          'Write the top 10 duties of a ' + role + ' in your own words',
          'Next to each duty, write one experience, project, internship or study example of yours',
          'Prepare a 60–90 second self-introduction (education → experience → why this post) and say it aloud 5 times',
          'Prepare 2 reasons why you want this post that are specific, not generic'],
        questions: ['Tell us about yourself.', 'Why do you want to become a ' + role + '?'].concat(pick(allBank, 1)),
        tips: ['Keep the introduction under 2 minutes.', 'Record yourself once and listen back.'] },
      { title: t1.label, goal: 'Revise the core knowledge the panel will test for this post.', minutes: 90,
        tasks: pick(fieldSkills, 4).map(function (k) { return 'Revise ' + k + ': key points, rules/steps, and one real example'; })
          .concat(['Make a one-page summary sheet of today\'s topics', 'Answer today\'s questions aloud without notes']),
        questions: pick(bank(t1.cats[0]), 3).length ? pick(bank(t1.cats[0]), 3) : pick(allBank, 3),
        tips: ['Explain each topic as if teaching a junior — that shows real understanding.', 'Note any topic you cannot explain in 1 minute and revisit it on Day 6.'] },
      { title: t2.label, goal: 'Strengthen the second key area for this post.', minutes: 90,
        tasks: pick(fieldSkills.slice(4), 4).map(function (k) { return 'Study ' + k + ': what it is, when it is used, common mistakes'; })
          .concat(['Read one recent news item / case related to this field and write 3 lines on it', 'Answer today\'s questions aloud and time yourself (2 min each)']),
        questions: pick(bank(t2.cats[0]), 3).length ? pick(bank(t2.cats[0]), 3) : pick(allBank.slice(3), 3),
        tips: ['Use correct terms, but explain them simply.', 'Quality over quantity — 3 strong examples beat 10 weak ones.'] },
      { title: 'Close your skill gaps', goal: gaps.length ? 'Build working knowledge of the skills the job asks for that are missing on your resume.' : 'Go deeper on the skills the job values most.', minutes: 75,
        tasks: (gaps.length ? gaps : pick(fieldSkills, 3)).map(function (k) { return 'Learn the basics of ' + k + ' (30 min notes or video) and write 3 key points'; })
          .concat(['For each gap, prepare an honest answer: "I have not used it yet, but I have learned … and I plan to …"']),
        questions: (gaps.length ? gaps : pick(fieldSkills, 3)).slice(0, 3).map(function (k) { return 'This post needs ' + k + '. How would you learn it quickly and use it?'; }),
        tips: ['Never claim a skill you do not have — panels check.', 'Show a learning plan with dates.'] },
      { title: 'Situations & behaviour (STAR)', goal: 'Prepare calm, structured answers for situation and behaviour questions.', minutes: 75,
        tasks: ['Write 4 STAR stories: a challenge, teamwork/conflict, a mistake you fixed, leading or helping others',
          'For each story note the Situation, Task, Action and Result with one number if possible',
          'Practise 3 "what would you do if…" situations from this post',
          'Prepare your answer to "What is your biggest weakness?"'],
        questions: pick(bank('scenario'), 3).concat(['Tell us about a time you handled pressure at work or college.']).slice(0, 3),
        tips: ['Put 60% of your answer on the Action you took.', 'End with what you learned.'] },
      { title: 'Your resume stories', goal: 'Be ready for every question about your own resume.', minutes: 60,
        tasks: exp.slice(0, 2).map(function (e) { return 'Prepare a 2-minute story on your work as ' + [e.role, e.company].filter(Boolean).join(' at ') + ': what you did, how, result'; })
          .concat(proj.slice(0, 2).map(function (p) { return 'Prepare the project "' + p.name + '": problem, your role, method, result'; }))
          .concat(['Check every line of your resume — be ready to explain each one', 'Revise the topics you marked as weak on Day 2 and Day 3']).slice(0, 6),
        questions: exp.slice(0, 1).map(function (e) { return 'What were your main responsibilities as ' + (e.role || 'your last role') + '?'; })
          .concat(proj.slice(0, 1).map(function (p) { return 'Tell us about your project "' + p.name + '".'; }))
          .concat(weak.slice(0, 2)).concat(['What is your biggest achievement so far?']).slice(0, 3),
        tips: ['Use numbers wherever you can (patients/day, % improved, people trained).', 'Keep each story under 2 minutes.'] },
      { title: 'Full mock interview & interview day', goal: 'Rehearse the real interview end-to-end and get ready for the day.', minutes: 60,
        tasks: ['Take a full MockMaster interview in the language you will use on the day',
          'Read your report: re-answer your 2 lowest-scoring questions aloud using the suggested answers',
          'Prepare 2 good questions to ask the panel at the end',
          'Keep documents ready: resume copies, certificates, ID, photos, call letter',
          'Plan your travel to arrive 30 minutes early; prepare formal clothes'],
        questions: weak.length ? weak.slice(0, 3) : ['Do you have any questions for us?', 'Where do you see yourself in five years?', 'Why should we select you?'],
        tips: ['Sleep well the night before.', 'Listen to the full question, pause, then answer.'] }
    ];
    return days.map(function (d, i) { return Object.assign({ day: i + 1 }, d); });
  }

  function save(plan) { try { localStorage.setItem(KEY, JSON.stringify(plan)); } catch (_) {} }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { return null; } }
  function progress(planId) { try { return (JSON.parse(localStorage.getItem(PROG) || '{}') || {})[planId] || {}; } catch (_) { return {}; } }
  function setDone(planId, key, on) {
    var all = {}; try { all = JSON.parse(localStorage.getItem(PROG) || '{}') || {}; } catch (_) {}
    all[planId] = all[planId] || {}; if (on) all[planId][key] = 1; else delete all[planId][key];
    try { localStorage.setItem(PROG, JSON.stringify(all)); } catch (_) {}
  }

  global.PrepPlan = { buildOffline: buildOffline, save: save, load: load, progress: progress, setDone: setDone };
})(window);
