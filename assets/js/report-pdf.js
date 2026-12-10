/**
 * MockMaster — interview report PDF that renders every language correctly (bug 5).
 *
 * jsPDF's built-in fonts only cover Latin, and jsPDF cannot shape Indian scripts
 * (conjuncts, vowel signs), so Hindi/Marathi/Tamil… came out as garbage. Here each
 * A4 page is drawn on a <canvas> — the browser shapes the text with the bundled
 * Noto fonts — and the pages are placed into the PDF as images.
 */
(function (global) {
  'use strict';

  var W = 1240, H = 1754;                 // A4 at 150 dpi
  var M = 96;                             // margin
  var FONT = "'Inter', 'Noto Sans', 'Noto Sans Devanagari', 'Noto Sans Bengali', 'Noto Sans Gujarati', 'Noto Sans Gurmukhi', " +
    "'Noto Sans Tamil', 'Noto Sans Telugu', 'Noto Sans Kannada', 'Noto Sans Malayalam', 'Noto Sans Oriya', 'Noto Sans Arabic', " +
    "'Nirmala UI', 'Noto Sans CJK SC', 'Noto Sans JP', 'Microsoft YaHei', system-ui, sans-serif";
  var C = { brand: '#0D9488', brandDark: '#6D5DFC', ink: '#15211D', muted: '#5A6862', line: '#DCE3DE', soft: '#F2F5F2', accent: '#FF7A59',
    good: '#10B981', mid: '#F59E0B', bad: '#F43F5E' };
  var SAMPLE = { hi: 'अआक्ष', mr: 'अआक्ष', bn: 'অআক্ষ', as: 'অআক্ষ', gu: 'અઆક્ષ', pa: 'ਅਆਕ', ta: 'அஆக்ஷ', te: 'అఆక్ష', kn: 'ಅಆಕ್ಷ', ml: 'അആക്ഷ', or: 'ଅଆକ୍ଷ', ar: 'ابت', ur: 'ابت' };
  var FAMILY = { hi: 'Noto Sans Devanagari', mr: 'Noto Sans Devanagari', bn: 'Noto Sans Bengali', as: 'Noto Sans Bengali', gu: 'Noto Sans Gujarati',
    pa: 'Noto Sans Gurmukhi', ta: 'Noto Sans Tamil', te: 'Noto Sans Telugu', kn: 'Noto Sans Kannada', ml: 'Noto Sans Malayalam', or: 'Noto Sans Oriya',
    ar: 'Noto Sans Arabic', ur: 'Noto Sans Arabic' };

  function scoreColor(s) { return s >= 75 ? C.good : s >= 50 ? C.mid : C.bad; }

  async function ensureFonts(code) {
    if (!document.fonts || !document.fonts.load) return;
    var loads = [document.fonts.load("400 20px 'Inter'"), document.fonts.load("700 20px 'Inter'")];
    if (FAMILY[code]) {
      loads.push(document.fonts.load("400 20px '" + FAMILY[code] + "'", SAMPLE[code]));
      loads.push(document.fonts.load("700 20px '" + FAMILY[code] + "'", SAMPLE[code]));
    }
    try { await Promise.race([Promise.all(loads), new Promise(function (r) { setTimeout(r, 4000); })]); } catch (_) {}
  }

  function Pager(rtl) {
    var pages = [], cv, ctx, y;
    function newPage() {
      cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      ctx.textBaseline = 'alphabetic';
      if (rtl) { try { ctx.direction = 'rtl'; } catch (_) {} }
      pages.push(cv);
      y = M;
    }
    newPage();

    function font(size, weight) { ctx.font = (weight || 400) + ' ' + size + 'px ' + FONT; }
    function segments(text) {
      // Split into words; very long tokens (or languages without spaces) are broken by grapheme
      var words = String(text).split(/(\s+)/);
      var out = [];
      var seg = (global.Intl && Intl.Segmenter) ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
      words.forEach(function (w) {
        if (!w) return;
        if (/^\s+$/.test(w)) { out.push(' '); return; }
        if (ctx.measureText(w).width <= (W - 2 * M)) { out.push(w); return; }
        var gs = seg ? Array.from(seg.segment(w), function (s) { return s.segment; }) : Array.from(w);
        gs.forEach(function (g) { out.push({ g: g }); });
      });
      return out;
    }
    function wrap(text, maxW) {
      var lines = [];
      String(text || '').split('\n').forEach(function (para) {
        var line = '';
        segments(para).forEach(function (tok) {
          var isG = typeof tok === 'object', piece = isG ? tok.g : tok;
          var test = line + piece;
          if (ctx.measureText(test).width > maxW && line.trim()) {
            lines.push(line.trimEnd ? line.trimEnd() : line);
            line = piece === ' ' ? '' : piece;
          } else line = test;
        });
        lines.push(line);
      });
      return lines;
    }
    function ensure(h) { if (y + h > H - M - 30) newPage(); }
    function text(str, o) {
      o = o || {};
      var size = o.size || 22, lh = Math.round(size * (o.lh || 1.5));
      font(size, o.weight);
      ctx.fillStyle = o.color || C.ink;
      var x = o.x != null ? o.x : M, maxW = o.maxW || (W - M - x);
      wrap(str, maxW).forEach(function (ln) {
        ensure(lh);
        ctx.textAlign = rtl ? 'right' : 'left';
        ctx.fillText(ln, rtl ? W - x : x, y + size);
        y += lh;
      });
      y += o.after != null ? o.after : 6;
    }
    function bullet(str, o) {
      o = o || {};
      ensure(34);
      ctx.fillStyle = o.dot || C.brand;
      ctx.beginPath(); ctx.arc(rtl ? W - M - 8 : M + 8, y + 15, 5, 0, Math.PI * 2); ctx.fill();
      text(str, { x: M + 28, size: o.size || 21, color: o.color, after: 4 });
    }
    function heading(str) {
      ensure(80); y += 14;
      font(26, 700); ctx.fillStyle = C.brand; ctx.textAlign = rtl ? 'right' : 'left';
      ctx.fillText(str, rtl ? W - M : M, y + 26); y += 40;
      ctx.fillStyle = C.line; ctx.fillRect(M, y, W - 2 * M, 2); y += 16;
    }
    function bar(label, value) {
      ensure(48);
      font(20, 600); ctx.fillStyle = C.ink; ctx.textAlign = rtl ? 'right' : 'left';
      ctx.fillText(label, rtl ? W - M : M, y + 22);
      ctx.textAlign = rtl ? 'left' : 'right'; ctx.fillText(value + '%', rtl ? M : W - M, y + 22);
      var bx = M + 300, bw = W - 2 * M - 300 - 90, by = y + 8;
      ctx.fillStyle = C.soft; roundRect(bx, by, bw, 16, 8); ctx.fill();
      ctx.fillStyle = scoreColor(value); roundRect(bx, by, Math.max(16, bw * value / 100), 16, 8); ctx.fill();
      y += 44;
    }
    function roundRect(x, yy, w, h, r) {
      ctx.beginPath(); ctx.moveTo(x + r, yy); ctx.arcTo(x + w, yy, x + w, yy + h, r); ctx.arcTo(x + w, yy + h, x, yy + h, r);
      ctx.arcTo(x, yy + h, x, yy, r); ctx.arcTo(x, yy, x + w, yy, r); ctx.closePath();
    }
    return {
      pages: pages, text: text, bullet: bullet, heading: heading, bar: bar, font: font, roundRect: roundRect, ensure: ensure,
      get ctx() { return ctx; }, get y() { return y; }, set y(v) { y = v; }, newPage: newPage
    };
  }

  function loadJsPdf(base) {
    return new Promise(function (resolve, reject) {
      if (global.jspdf && global.jspdf.jsPDF) return resolve(global.jspdf.jsPDF);
      var s = document.createElement('script');
      s.src = base + 'vendor/jspdf/jspdf.umd.min.js';
      s.onload = function () { global.jspdf && global.jspdf.jsPDF ? resolve(global.jspdf.jsPDF) : reject(new Error('jsPDF missing')); };
      s.onerror = function () { reject(new Error('Could not load jsPDF')); };
      document.head.appendChild(s);
    });
  }

  /**
   * @param {object} r report {answers, setup, overallScore, categories, summary, strengths, improvements, nextSteps, completedAt, duration, streamName}
   * @param {{base?:string, onProgress?:function}} opts
   * @returns {Promise<Blob>}
   */
  async function build(r, opts) {
    opts = opts || {};
    var I = global.InterviewI18n;
    var code = r.lang || (r.setup && r.setup.language) || 'en';
    var t = function (k, v) { return I.ui(code, k, v); };
    var L = I.lang(code);
    var progress = opts.onProgress || function () {};
    await ensureFonts(code);
    progress(10);

    var P = Pager(!!L.rtl);
    var ctx = P.ctx;
    // Header band
    var hg = ctx.createLinearGradient(0, 0, W, 170); hg.addColorStop(0, '#0D9488'); hg.addColorStop(0.55, '#3B6FD8'); hg.addColorStop(1, '#6D5DFC');
    ctx.fillStyle = hg; ctx.fillRect(0, 0, W, 170);
    ctx.fillStyle = C.accent; ctx.fillRect(0, 170, W, 6);
    P.font(40, 800); ctx.fillStyle = '#fff'; ctx.textAlign = L.rtl ? 'right' : 'left';
    ctx.fillText('MockMaster', L.rtl ? W - M : M, 86);
    P.font(24, 500); ctx.fillStyle = 'rgba(255,255,255,.88)';
    ctx.fillText(t('report_title'), L.rtl ? W - M : M, 128);
    var when = new Date(r.completedAt || Date.now());
    var dateStr = when.toLocaleDateString(L.bcp47 || 'en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    ctx.textAlign = L.rtl ? 'left' : 'right'; P.font(20, 500);
    ctx.fillText(dateStr, L.rtl ? M : W - M, 86);
    P.y = 220;

    // Score block
    var score = Math.round(Number(r.overallScore) || 0);
    ctx = P.ctx;
    ctx.fillStyle = C.soft; P.roundRect(M, P.y, W - 2 * M, 200, 22); ctx.fill();
    ctx.lineWidth = 18; ctx.strokeStyle = '#E2E8E4';
    var cx = L.rtl ? W - M - 110 : M + 110, cy = P.y + 100;
    ctx.beginPath(); ctx.arc(cx, cy, 70, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = scoreColor(score); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, 70, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * score / 100); ctx.stroke();
    P.font(48, 800); ctx.fillStyle = C.ink; ctx.textAlign = 'center'; ctx.fillText(String(score), cx, cy + 16);
    var ready = score >= 80 ? t('ready_strong') : score >= 65 ? t('ready_good') : score >= 45 ? t('ready_mid') : t('ready_low');
    var tx = L.rtl ? W - M - 230 : M + 230;
    ctx.textAlign = L.rtl ? 'right' : 'left';
    P.font(22, 600); ctx.fillStyle = C.muted; ctx.fillText(t('overall'), tx, P.y + 62);
    P.font(36, 800); ctx.fillStyle = scoreColor(score); ctx.fillText(ready, tx, P.y + 110);
    P.font(20, 500); ctx.fillStyle = C.muted;
    var dur = Math.max(0, Number(r.duration) || 0);
    var meta = [(r.setup && r.setup.position) || '', r.streamName || '', L.native, Math.floor(dur / 60) + 'm ' + (dur % 60) + 's'].filter(Boolean).join('  ·  ');
    ctx.fillText(meta.slice(0, 90), tx, P.y + 152);
    P.y += 232;

    // Categories
    var cats = r.categories || {};
    P.heading(t('score'));
    [['cat_relevance', cats.relevance], ['cat_depth', cats.depth], ['cat_clarity', cats.clarity], ['cat_delivery', cats.delivery], ['cat_completion', cats.completion]]
      .forEach(function (c) { if (c[1] != null) P.bar(t(c[0]), Math.round(c[1])); });

    if (r.summary) { P.heading(t('summary')); P.text(r.summary, { size: 22 }); }
    if ((r.strengths || []).length) { P.heading(t('strengths')); r.strengths.forEach(function (s) { P.bullet(s, { dot: C.good }); }); }
    if ((r.improvements || []).length) { P.heading(t('improve')); r.improvements.forEach(function (s) { P.bullet(s, { dot: C.mid }); }); }
    if ((r.nextSteps || []).length) { P.heading(t('next_steps')); r.nextSteps.forEach(function (s) { P.bullet(s); }); }
    progress(35);

    // Questions
    P.heading(t('questions_answers'));
    var answers = r.answers || [];
    answers.forEach(function (a, i) {
      P.ensure(160);
      var c = P.ctx, s = Math.round(Number(a.score) || 0);
      c.fillStyle = scoreColor(s); P.roundRect(L.rtl ? M : W - M - 150, P.y, 150, 40, 20); c.fill();
      P.font(20, 700); c.fillStyle = '#fff'; c.textAlign = 'center';
      c.fillText(s + '/100', L.rtl ? M + 75 : W - M - 75, P.y + 27);
      var pillTop = P.y;
      P.text(t('question') + ' ' + (i + 1), { size: 19, weight: 700, color: C.brand, after: 2, maxW: W - 2 * M - 170 });
      P.y = Math.max(P.y, pillTop + 52);
      P.text(a.question, { size: 22, weight: 700, after: 10 });
      P.text(t('your_answer'), { size: 18, weight: 700, color: C.muted, after: 0 });
      P.text(a.skipped ? t('skipped') : (a.answer || t('no_answer')), { size: 21, after: 10 });
      if (a.evaluation) {
        P.text(t('feedback'), { size: 18, weight: 700, color: C.muted, after: 0 });
        P.text(a.evaluation, { size: 21, after: 10 });
      }
      if (a.betterAnswer) {
        P.text(t('suggested'), { size: 18, weight: 700, color: C.good, after: 0 });
        P.text(a.betterAnswer, { size: 21, color: '#2C3A35', after: 10 });
      }
      P.ensure(30);
      P.ctx.fillStyle = C.line; P.ctx.fillRect(M, P.y + 6, W - 2 * M, 2); P.y += 26;
      progress(35 + Math.round((i + 1) / Math.max(1, answers.length) * 45));
    });

    // Footers
    var total = P.pages.length;
    P.pages.forEach(function (cv, i) {
      var c = cv.getContext('2d');
      c.font = '500 17px ' + FONT; c.fillStyle = C.muted; c.textAlign = 'left';
      c.fillText(t('generated'), M, H - 50);
      c.textAlign = 'right'; c.fillText(t('page') + ' ' + (i + 1) + ' / ' + total, W - M, H - 50);
    });

    var JsPDF = await loadJsPdf(opts.base || '../../');
    var doc = new JsPDF({ orientation: 'p', unit: 'pt', format: 'a4', compress: true });
    var pw = doc.internal.pageSize.getWidth(), ph = doc.internal.pageSize.getHeight();
    P.pages.forEach(function (cv, i) {
      if (i) doc.addPage();
      doc.addImage(cv.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, pw, ph, undefined, 'FAST');
    });
    doc.setProperties({ title: 'MockMaster ' + t('report_title'), subject: (r.setup && r.setup.position) || '', creator: 'MockMaster' });
    progress(100);
    return doc.output('blob');
  }

  global.ReportPDF = { build: build };
})(window);
