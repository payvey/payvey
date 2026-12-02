/* Shared motion for the admin pages: stagger-in cards, count-up numbers, growing bars. */
(function () {
  var view = document.getElementById('view'); if (!view) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, t = 0;
  function parse(txt) { var m = String(txt).trim().match(/^(\$)?([\d,]+(?:\.\d+)?)(%)?$/); return m ? { pre: m[1] || '', num: parseFloat(m[2].replace(/,/g, '')), suf: m[3] || '', dec: (m[2].split('.')[1] || '').length } : null; }
  function count(el, delay) {
    var p = parse(el.textContent); if (!p || !p.num || reduce) return;
    var t0 = 0, dur = 1200;
    el.textContent = p.pre + '0' + p.suf; var tn = el.firstChild;
    setTimeout(function () {
      (function tick(ts) {
        if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / dur), e = k === 1 ? 1 : 1 - Math.pow(2, -10 * k), v = p.num * e;
        tn.nodeValue = p.pre + v.toLocaleString('en-US', { minimumFractionDigits: p.dec, maximumFractionDigits: p.dec }) + p.suf;
        if (k < 1) requestAnimationFrame(tick);
      })(performance.now());
    }, delay);
  }
  function decorate() {
    var i = 0;
    Array.prototype.forEach.call(view.querySelectorAll('.kpi, .panel, .pcard, .tbl-wrap, .mcard, .scard, .newtile, .toolbar'), function (el) {
      if (el.closest('.home') || el.getAttribute('data-fx')) return;
      el.setAttribute('data-fx', '1'); el.style.setProperty('--i', Math.min(i++, 14));
    });
    Array.prototype.forEach.call(view.querySelectorAll('.kpi b:not([data-cu])'), function (b, k) { b.setAttribute('data-cu', '1'); count(b, 300 + k * 80); });
    Array.prototype.forEach.call(view.querySelectorAll('.hbar .track i:not([data-g])'), function (bar, k) {
      bar.setAttribute('data-g', '1'); if (reduce) return;
      var w = bar.style.width; bar.style.width = '0'; bar.style.transition = 'width 1.1s cubic-bezier(.2,.8,.2,1) ' + (0.35 + k * 0.05) + 's';
      requestAnimationFrame(function () { requestAnimationFrame(function () { bar.style.width = w; }); });
    });
  }
  new MutationObserver(function () { if (!view.classList.contains('fx')) return; clearTimeout(t); t = setTimeout(decorate, 30); }).observe(view, { childList: true, subtree: true });
  window.AdminFX = { decorate: decorate };
})();
