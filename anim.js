(function () {
  var root = document.documentElement;
  if (!('IntersectionObserver' in window) || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  root.classList.add('js-anim');
  var SEL = ['.hero h1', '.hero .lead', '.hero-cta', '.hero-note', '.poll', '.section-head', '.steps > *', '.library > *', '.plans > *', '#faq details',
    '.feature-text > *', '.slider', '.auth-box > *', '.auth-side > *', '.sv-grid > *', '.stats > *', '.card'].join(',');
  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function split(el) {
    var words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', words.join(' '));
    el.innerHTML = words.map(function (w, i) { return '<span class="w" aria-hidden="true" style="--i:' + i + '"><span>' + esc(w) + '</span></span>'; }).join(' ');
    el.classList.add('split');
  }
  function show(el) {
    if (root.classList.contains('pv-lock')) { setTimeout(function () { show(el); }, 150); return; } // wait for the logo intro
    el.classList.add('in');
    setTimeout(function () { el.classList.remove('rv', 'in', 'split'); el.style.removeProperty('--d'); }, 1800);
  }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); show(e.target); } });
  }, { threshold: 0.1, rootMargin: '0px 0px -4% 0px' });
  function scan() {
    Array.prototype.forEach.call(document.querySelectorAll(SEL), function (el) {
      if (el.__rv) return; el.__rv = 1;
      var p = el.parentNode; p.__n = p.__n || 0;
      el.style.setProperty('--d', Math.min(p.__n++, 6) * 80 + 'ms');
      if (el.matches('.hero h1')) split(el);
      el.classList.add('rv'); io.observe(el);
    });
  }
  scan();
  var t = 0;
  new MutationObserver(function () { if (!t) t = requestAnimationFrame(function () { t = 0; scan(); }); }).observe(document.body, { childList: true, subtree: true });
})();
