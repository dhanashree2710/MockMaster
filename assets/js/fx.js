/**
 * MockMaster — small motion helpers (no libraries):
 *  • staggered scroll-reveal for cards
 *  • ripple on buttons
 *  • count-up for numbers marked [data-countup]
 * Everything is skipped when the user prefers reduced motion.
 */
(function () {
  'use strict';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function reveal(root) {
    if (reduce || !('IntersectionObserver' in window)) return;
    var items = (root || document).querySelectorAll('.card-app, .stat-card, .rp-card, .rp-q, .choice, .quick-action');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    var i = 0;
    items.forEach(function (el) {
      if (el.classList.contains('mm-reveal') || el.closest('.modal, .offcanvas, .iv-page')) return;
      el.classList.add('mm-reveal');
      el.style.setProperty('--d', Math.min(i++ * 60, 420) + 'ms');
      io.observe(el);
    });
  }

  function ripple(e) {
    var b = e.target.closest('.btn-primary-app, .btn-outline-app, .choice, .iv-help, .iv-send');
    if (!b || reduce) return;
    var r = b.getBoundingClientRect(), s = Math.max(r.width, r.height);
    var dot = document.createElement('span');
    dot.className = 'mm-ripple';
    dot.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + (e.clientX - r.left - s / 2) + 'px;top:' + (e.clientY - r.top - s / 2) + 'px';
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    b.style.overflow = 'hidden';
    b.appendChild(dot);
    setTimeout(function () { dot.remove(); }, 650);
  }

  function countUp(el) {
    var target = parseFloat(el.getAttribute('data-countup'));
    if (isNaN(target)) return;
    if (reduce) { el.textContent = Math.round(target); return; }
    var start = performance.now(), dur = 1100;
    (function tick(now) {
      var p = Math.min(1, (now - start) / dur), eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased);
      if (p < 1) requestAnimationFrame(tick);
    })(start);
  }

  document.addEventListener('pointerdown', ripple, { passive: true });
  function init() {
    reveal(document);
    document.querySelectorAll('[data-countup]').forEach(countUp);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.MMFx = { reveal: reveal, countUp: countUp };
})();
