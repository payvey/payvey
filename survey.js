(function () {
  var u = Q.requireActive(); if (!u) return;
  if (u.role === 'admin') { Q.$('#exitSv').href = 'admin.html#surveys'; }
  var app = Q.$('#app');
  var id = new URLSearchParams(location.search).get('id');
  var s = Q.surveyById(id);
  var isAdmin = u.role === 'admin';

  function message(title, body, linkHref, linkText) {
    app.innerHTML = '<div class="intro-card center"><h1 style="font-size:2rem">' + Q.esc(title) + '</h1><p class="muted">' + Q.esc(body) + '</p>' +
      '<a class="btn btn-ink" href="' + linkHref + '">' + Q.esc(linkText) + '</a></div>';
  }

  if (!s || (s.status !== 'published' && !isAdmin)) { message('Survey not found', 'This survey is not available.', 'dashboard.html', 'Back to dashboard'); return; }

  var existing = isAdmin ? null : Q.responseOf(u.id, s.id);
  if (existing) { report(existing.answers); return; }

  var qt = isAdmin ? null : Q.quota(u);
  if (qt && qt.left === 0) { message('You have used all your surveys', 'Your ' + qt.plan.name + ' plan has no surveys left this period. Upgrade to keep going.', 'plans.html', 'See plans'); return; }

  var answers = {}, idx = 0;

  function intro() {
    app.innerHTML =
      '<div class="intro-card"><span class="pill">' + Q.esc(s.category) + '</span>' +
      '<h1 style="font-size:2.4rem;margin-top:12px">' + Q.esc(s.title) + '</h1><p class="muted">' + Q.esc(s.desc) + '</p>' + Q.attachHtml(s.attachments) +
      '<div class="facts"><div><b>' + s.minutes + ' min</b>to complete</div><div><b>' + s.questions.length + '</b>questions</div>' + (!isAdmin && Q.load().settings.surveyReward > 0 ? '<div><b>+' + Q.fmt(Q.load().settings.surveyReward, true) + '</b>reward</div>' : '') + '</div>' +
      (isAdmin ? '<div class="alert alert-info">Admin preview. Your answers will not be saved.</div>' : '<p class="muted" style="font-size:.9rem">This survey uses one of your surveys for this period.</p>') +
      '<button class="btn btn-ink btn-lg" id="begin" type="button">Begin survey</button> <a class="btn btn-ghost btn-lg" href="' + (isAdmin ? 'admin.html#surveys' : 'dashboard.html') + '">Not now</a></div>';
    Q.hydrate(app);
    Q.$('#begin').addEventListener('click', function () { idx = 0; question(); });
  }

  function answered(q) {
    var a = answers[q.id];
    if (q.type === 'text') return true;
    if (q.type === 'multi') return Array.isArray(a) && a.length > 0;
    return typeof a === 'number';
  }

  function question() {
    var q = s.questions[idx], n = s.questions.length, last = idx === n - 1;
    var body = '';
    if (q.type === 'single' || q.type === 'multi') {
      body = q.options.map(function (o, i) {
        var on = q.type === 'multi' ? (answers[q.id] || []).indexOf(i) > -1 : answers[q.id] === i;
        return '<button type="button" class="opt' + (q.type === 'multi' ? ' multi' : '') + '" data-i="' + i + '" aria-pressed="' + on + '"><span class="mark"></span><span>' + Q.esc(o) + '</span></button>';
      }).join('');
    } else if (q.type === 'rating') {
      body = '<div class="rate" role="group" aria-label="Rating from 1 to 5">' + [1, 2, 3, 4, 5].map(function (v) {
        return '<button type="button" data-v="' + v + '" aria-pressed="' + (answers[q.id] === v) + '">' + v + '</button>';
      }).join('') + '</div><div class="rate-legend"><span>Not at all</span><span>Completely</span></div>';
    } else {
      body = '<textarea id="txt" maxlength="400" placeholder="Type your answer">' + Q.esc(answers[q.id] || '') + '</textarea>';
    }
    var help = q.type === 'multi' ? 'Select all that apply.' : q.type === 'text' ? 'Optional. A sentence or two is plenty.' : q.type === 'rating' ? 'Choose a number from 1 to 5.' : 'Choose one.';
    app.innerHTML =
      '<div class="sv-top"><span>' + Q.esc(s.title) + '</span><span>Question ' + (idx + 1) + ' of ' + n + '</span></div>' +
      '<div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="' + n + '" aria-valuenow="' + idx + '"><i style="width:' + (idx / n * 100) + '%"></i></div>' +
      '<h2 class="sv-q">' + Q.esc(q.text) + '</h2><p class="sv-help">' + help + '</p>' + Q.attachHtml(q.attachments) + '<div id="qbody">' + body + '</div>' +
      '<div class="sv-nav"><button class="btn btn-line" id="back" type="button"' + (idx === 0 ? ' style="visibility:hidden"' : '') + '>Back</button>' +
      '<button class="btn btn-ink" id="next" type="button"' + (answered(q) ? '' : ' disabled') + '>' + (last ? 'Finish survey' : 'Next question') + '</button></div>';

    Q.hydrate(app);
    var next = Q.$('#next');
    Q.$('#qbody').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (q.type === 'single') { answers[q.id] = +b.dataset.i; Q.$$('.opt').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }
      else if (q.type === 'multi') {
        var cur = answers[q.id] || [], i = +b.dataset.i, at = cur.indexOf(i);
        if (at > -1) cur.splice(at, 1); else cur.push(i);
        answers[q.id] = cur; b.setAttribute('aria-pressed', String(at === -1));
      } else if (q.type === 'rating') { answers[q.id] = +b.dataset.v; Q.$$('.rate button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }
      next.disabled = !answered(q);
    });
    var txt = Q.$('#txt');
    if (txt) txt.addEventListener('input', function () { answers[q.id] = txt.value.trim(); });
    Q.$('#back').addEventListener('click', function () { if (idx > 0) { idx--; question(); } });
    next.addEventListener('click', function () {
      if (!last) { idx++; question(); return; }
      if (Q.BACKEND && !isAdmin) {
        next.disabled = true;
        Q.submitAsync(s.id, answers).then(function (r2) {
          next.disabled = false;
          if (r2.error) { Q.toast(r2.error, 'err'); return; }
          report(answers);
          if (r2.reward) Q.toast('+' + Q.fmt(r2.reward, true) + ' added to your earnings');
        });
        return;
      }
      var res = isAdmin ? null : Q.submit(s.id, u.id, answers);
      report(answers);
      if (res && res.reward) Q.toast('+' + Q.fmt(res.reward, true) + ' added to your earnings');
    });
  }

  function report(mine) {
    var st = Q.stats(s.id), previewNote = isAdmin;
    var html = '<div class="intro-card" style="margin-bottom:34px"><span class="pill pill-green">' + (previewNote ? 'Preview' : 'Completed') + '</span>' +
      '<h1 style="font-size:2.2rem;margin-top:12px">' + (previewNote ? 'Preview finished' : 'Thank you. Your report is ready.') + '</h1>' +
      '<p class="muted" style="margin:0">' + st.n + ' member' + (st.n === 1 ? '' : 's') + ' have answered <strong>' + Q.esc(s.title) + '</strong>. ' +
      (previewNote ? 'Your preview answers are not included below.' : 'Your answers are highlighted in blue.') + '</p></div>';
    st.questions.forEach(function (r) {
      var q = r.q, a = mine[q.id];
      html += '<section class="rq"><h3>' + Q.esc(q.text) + '</h3>';
      if (q.type === 'single' || q.type === 'multi') {
        html += q.options.map(function (o, i) {
          var pct = r.answered ? Math.round(r.counts[i] / r.answered * 100) : 0;
          var isMine = q.type === 'multi' ? (a || []).indexOf(i) > -1 : a === i;
          return '<div class="rbar' + (isMine ? ' mine' : '') + '" style="--w:' + pct + '%"><i></i><span><b style="font-weight:' + (isMine ? 700 : 500) + '">' + Q.esc(o) + (isMine ? ' (you)' : '') + '</b><em style="font-style:normal">' + pct + '%</em></span></div>';
        }).join('');
      } else if (q.type === 'rating') {
        html += '<p class="muted" style="margin:0 0 10px">Community average ' + (r.avg ? r.avg.toFixed(1) : '0') + ' out of 5. You answered ' + (typeof a === 'number' ? a : 'nothing') + '.</p>';
        html += [1, 2, 3, 4, 5].map(function (v) {
          var pct = r.answered ? Math.round(r.counts[v - 1] / r.answered * 100) : 0;
          return '<div class="rbar' + (a === v ? ' mine' : '') + '" style="--w:' + pct + '%"><i></i><span><b style="font-weight:500">' + v + '</b><em style="font-style:normal">' + pct + '%</em></span></div>';
        }).join('');
      } else {
        html += '<div class="rbar mine" style="--w:100%"><i></i><span><b>' + (a ? 'You: ' + Q.esc(a) : 'You skipped this question') + '</b></span></div>';
        var others = r.texts.filter(function (t) { return t !== a; }).slice(-3);
        if (others.length) html += '<p class="muted" style="margin:12px 0 6px">What others said</p>' + others.map(function (t) { return '<div class="rbar"><span>' + Q.esc(t) + '</span></div>'; }).join('');
      }
      html += '</section>';
    });
    html += '<a class="btn btn-ink btn-lg" href="' + (isAdmin ? 'admin.html#surveys' : 'dashboard.html') + '">' + (isAdmin ? 'Back to admin' : 'Back to dashboard') + '</a>';
    app.innerHTML = html;
    window.scrollTo(0, 0);
  }

  intro();
})();
