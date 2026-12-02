(function () {
  var root = document.documentElement, body = document.body, KEY = body.getAttribute('data-theme-key') || 'payvey_admin_theme', LKEY = KEY + '_light';
  var pills = document.querySelectorAll('.theme-pill button'), tbtn = document.getElementById('admTheme');
  var MOON = '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  var SUN = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var light = 'glass'; try { light = localStorage.getItem(LKEY) || 'glass'; } catch (e) { /* ignore */ }
  function apply(t) {
    body.setAttribute('data-theme', t);
    Array.prototype.forEach.call(pills, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-th') === t ? 'true' : 'false'); });
    if (tbtn) tbtn.innerHTML = t === 'night' ? SUN : MOON;
    var rt = document.getElementById('railTheme'); if (rt) rt.innerHTML = t === 'night' ? SUN : MOON;
    if (t !== 'night') light = t;
    try { localStorage.setItem(KEY, t); localStorage.setItem(LKEY, light); } catch (e) { /* ignore */ }
  }
  function setTheme(t, ev) {
    if (t === body.getAttribute('data-theme')) return;
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (document.startViewTransition && !reduce) {
      root.style.setProperty('--vx', ((ev && ev.clientX) || innerWidth / 2) + 'px'); root.style.setProperty('--vy', ((ev && ev.clientY) || 40) + 'px');
      document.startViewTransition(function () { apply(t); });
    } else apply(t);
  }
  var cur = body.getAttribute('data-theme'); apply(cur === 'ember' || cur === 'night' ? cur : 'glass');
  Array.prototype.forEach.call(pills, function (b) { b.addEventListener('click', function (e) { setTheme(b.getAttribute('data-th'), e); }); });
  if (tbtn) tbtn.addEventListener('click', function (e) { setTheme(body.getAttribute('data-theme') === 'night' ? (light === 'ember' ? 'ember' : 'glass') : 'night', e); });

  /* account menu (only on pages that have one) */
  var me = document.getElementById('admMe'), btn = document.getElementById('meBtn'), nameEl = document.getElementById('meName');
  if (me && btn) {
    var initial = function () { var n = ((nameEl && nameEl.textContent) || 'A').trim(); btn.textContent = (n.charAt(0) || 'A').toUpperCase(); };
    var toggle = function (open) { me.classList.toggle('open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false'); };
    initial(); setTimeout(initial, 300);
    btn.addEventListener('click', function (e) { e.stopPropagation(); initial(); toggle(!me.classList.contains('open')); });
    document.addEventListener('click', function (e) { if (!me.contains(e.target)) toggle(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') toggle(false); });
  }

  /* sliding highlight under the active menu pill (only on pages that have the pill menu) */
  var nav = document.getElementById('admNav');
  if (nav) {
    var ind = document.createElement('i'); ind.className = 'nav-ind'; nav.insertBefore(ind, nav.firstChild);
    var place = function (anim) {
      var a = nav.querySelector('a[aria-current="page"]'); if (!a) { ind.style.opacity = 0; return; }
      if (!anim) ind.style.transition = 'none';
      ind.style.opacity = 1; ind.style.left = a.offsetLeft + 'px'; ind.style.width = a.offsetWidth + 'px';
      if (!anim) { void ind.offsetWidth; ind.style.transition = ''; }
    };
    var showActive = function () { var a = nav.querySelector('a[aria-current="page"]'); if (a && a.scrollIntoView) a.scrollIntoView({ inline: 'center', block: 'nearest' }); };
    place(false); setTimeout(function () { place(false); showActive(); }, 450);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { place(false); });
    window.addEventListener('resize', function () { place(false); });
    window.addEventListener('hashchange', function () { setTimeout(function () { place(true); showActive(); }, 0); });
  }
})();
