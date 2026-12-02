(function () {
  Q.nav(); Q.footer();
  var db = Q.load(), user = Q.user();

  /* Example poll: the numbers below are sample data, and the page says so. */
  var options = [['Seeing how others answered', 412], ['A short, clear topic', 366], ['Knowing it feeds real research', 341], ['Honestly, nothing. I skip them', 165]];
  var box = Q.$('#pollOpts'), foot = Q.$('#pollFoot');
  box.innerHTML = options.map(function (o, i) {
    return '<button class="poll-opt" type="button" data-i="' + i + '"><i></i><span><b>' + Q.esc(o[0]) + '</b><em></em></span></button>';
  }).join('');
  var voted = false;
  box.addEventListener('click', function (e) {
    var b = e.target.closest('.poll-opt'); if (!b || voted) return;
    voted = true;
    var pick = +b.dataset.i, votes = options.map(function (o, i) { return o[1] + (i === pick ? 1 : 0); });
    var total = votes.reduce(function (a, c) { return a + c; }, 0);
    Q.$$('.poll-opt', box).forEach(function (el, i) {
      var pct = Math.round(votes[i] / total * 100);
      el.classList.toggle('picked', i === pick);
      Q.$('em', el).textContent = pct + '%';
      requestAnimationFrame(function () { Q.$('i', el).style.width = pct + '%'; });
    });
    foot.innerHTML = 'Example results, shown to illustrate your reports. <a href="' + (user ? 'plans.html' : 'signup.html') + '">Join to answer the full library</a>.';
  });

  /* Library */
  var pub = db.surveys.filter(function (s) { return s.status === 'published'; });
  Q.$('#libList').innerHTML = pub.map(function (s) {
    return '<div class="lib-row"><div><strong>' + Q.esc(s.title) + '</strong><small>' + Q.esc(s.desc) + '</small></div>' +
      '<span class="pill">' + Q.esc(s.category) + '</span>' +
      '<span class="lock">' + s.minutes + ' min, ' + s.questions.length + ' questions</span></div>';
  }).join('');

  /* Plans */
  Q.$('#planGrid').innerHTML = db.plans.map(function (p) {
    var href = user ? 'checkout.html?plan=' + p.id + '&cycle=monthly' : 'signup.html?plan=' + p.id;
    return Q.planCard(p, 'monthly', href, 'Choose ' + p.name, false);
  }).join('');

  /* Pictures sit in the section they belong to. Each entry: [file, alt, width, height, clickable areas].
     A clickable area is [x, y, w, h, link, label] in pixels of the original picture. To hide a picture, delete its entry. */
  var PICS = {"overview": [["brand-1", "Payvey: earn more than you can imagine, with surveys, reports and rewards", 417, 375, []], ["brand-2", "Payvey: surveys, reports and rewards", 418, 337, []]], "steps": [["steps-1", "From sign-up to your first report in three steps", 417, 475, []], ["steps-2", "Create an account, choose a plan, take surveys and read your report", 418, 494, []]], "value": [["opinions-1", "Your opinions have value", 420, 375, [[106, 288, 198, 49, "signup.html", "Join Payvey: create your account"]]], ["opinions-2", "Your opinion has value", 418, 337, [[144, 189, 149, 40, "signup.html", "Join Payvey: create your account"]]]], "report": [["report-1", "Your personal report: see how you compare", 420, 404, []], ["report-2", "Your personal report compared with the community", 418, 423, []]], "earn": [["people-1", "Real people, real opinions, real rewards", 417, 404, [[255, 284, 142, 40, "signup.html", "Join Payvey: create your account"]]], ["people-2", "Quick surveys, flexible plans, instant reports", 418, 423, [[250, 352, 134, 37, "signup.html", "Join Payvey: create your account"]]], ["celebrate", "Members celebrating", 1254, 1254, []]], "why": [["why-1", "Why choose Payvey", 420, 475, []], ["why-2", "Why choose Payvey: reports, curated surveys and clear prices", 418, 494, []]], "plans": [["plans-1", "Choose your plan", 417, 404, [[35, 223, 94, 26, "plans.html", "Choose a plan"], [161, 223, 94, 26, "plans.html", "Choose a plan"], [287, 223, 94, 26, "plans.html", "Choose a plan"]]], ["plans-2", "Choose your plan", 418, 423, [[35, 236, 94, 27, "plans.html", "Choose a plan"], [161, 236, 94, 27, "plans.html", "Choose a plan"], [287, 236, 94, 27, "plans.html", "Choose a plan"]]]], "secure": [["data-1", "Your data, our priority", 417, 375, []], ["data-2", "Your data, our priority: secure payments and privacy", 418, 337, []]], "join": [["answer-1", "Answer better surveys. See where you stand.", 417, 475, [[24, 405, 215, 45, "signup.html", "Join Payvey: create your account"]]], ["answer-2", "Answer better surveys and join Payvey", 418, 494, [[31, 424, 193, 46, "signup.html", "Join Payvey: create your account"]]]]};
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function pct(v, t) { return (v / t * 100).toFixed(2) + '%'; }
  function slider(box, items) {
    var slides = items.map(function (g) {
      var src = (window.GALLERY_IMG && GALLERY_IMG[g[0]]) || 'assets/img/' + g[0] + '.png';
      var hot = (g[4] || []).map(function (h) {
        return '<a class="hot" href="' + h[4] + '" aria-label="' + Q.esc(h[5]) + '" style="left:' + pct(h[0], g[2]) + ';top:' + pct(h[1], g[3]) + ';width:' + pct(h[2], g[2]) + ';height:' + pct(h[3], g[3]) + '"></a>';
      }).join('');
      return '<figure class="slide"><img src="' + src + '" alt="' + Q.esc(g[1]) + '" width="' + g[2] + '" height="' + g[3] + '" loading="lazy" decoding="async" draggable="false">' + hot + '</figure>';
    }).join('');
    box.innerHTML = '<div class="slider"><div class="track">' + slides + '</div>' +
      (items.length > 1 ? '<div class="dots">' + items.map(function (_, i) { return '<button type="button" aria-label="Show picture ' + (i + 1) + '"' + (i === 0 ? ' aria-current="true"' : '') + '></button>'; }).join('') + '</div>' : '') + '</div>';
    var track = box.querySelector('.track'), dots = box.querySelectorAll('.dots button'), cards = box.querySelectorAll('.slide'), cur = 0, touched = false, timer = null;
    box.addEventListener('error', function (e) { var f = e.target.closest && e.target.closest('.slide'); if (f) f.remove(); }, true);
    function mark(n) { cur = n; Array.prototype.forEach.call(dots, function (d, i) { if (i === n) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); }); }
    function go(n) { n = (n + cards.length) % cards.length; if (cards[n]) track.scrollTo({ left: cards[n].offsetLeft, behavior: 'smooth' }); mark(n); }
    track.addEventListener('scroll', function () { var w = cards[0] ? cards[0].offsetWidth + 14 : 1, n = Math.round(track.scrollLeft / w); if (n !== cur && n >= 0 && n < dots.length) mark(n); }, { passive: true });
    Array.prototype.forEach.call(dots, function (d, i) { d.addEventListener('click', function () { touched = true; go(i); }); });
    ['pointerdown', 'focusin', 'touchstart'].forEach(function (ev) { box.addEventListener(ev, function () { touched = true; }, { passive: true }); });
    if (!reduced && items.length > 1 && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        if (es[0].isIntersecting && !touched) { clearInterval(timer); timer = setInterval(function () { if (touched) clearInterval(timer); else go(cur + 1); }, 6000); } else clearInterval(timer);
      }, { threshold: 0.5 }).observe(box);
    }
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-pics]'), function (box) {
    var items = PICS[box.getAttribute('data-pics')]; if (items && items.length) slider(box, items);
  });
})();
