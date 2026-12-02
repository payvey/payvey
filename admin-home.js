/* Payvey admin home: animated dashboard widgets built from the live data. */
(function () {
  'use strict';
  var DAY = 86400000, esc = Q.esc, money = Q.money;
  var SK = 'payvey_admin_range', range = 30, hidden = {}, host = null, chart = null, resizeT = 0, autoDone = false, autoNote = '';
  try { range = parseInt(localStorage.getItem(SK), 10) || 30; } catch (e) { /* ignore */ }
  if ([7, 30, 90].indexOf(range) < 0) range = 30;

  var I = {
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    spark: '<svg viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z"/></svg>',
    tray: '<svg viewBox="0 0 24 24"><path d="M4 13l2-8h12l2 8M4 13v6h16v-6M4 13h5l1 2h4l1-2h5"/></svg>',
    wallet: '<svg viewBox="0 0 24 24"><path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 7l12-3v3M17 14h2"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>'
  };

  /* ---------- helpers ---------- */
  function r1(n) { return Math.round(n * 10) / 10; }
  function sum(a) { return a.reduce(function (t, x) { return t + x; }, 0); }
  function initials(n) { return String(n || '?').split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase(); }
  function hue(n) { var h = 0, s = String(n); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
  function avatar(n) { return '<span class="hav" style="--h:' + hue(n) + '">' + esc(initials(n)) + '</span>'; }
  function ago(t) {
    var s = Math.max(1, Math.round((Date.now() - t) / 1000));
    if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + 'm ago';
    if (s < 86400) return Math.round(s / 3600) + 'h ago'; if (s < 2592000) return Math.round(s / 86400) + 'd ago';
    return Q.shortDate(t);
  }
  function delta(c, p) {
    if (!p) return c ? { t: 'New', up: true } : { t: 'No change', flat: true };
    var v = Math.round((c - p) / p * 100); return { t: (v >= 0 ? '+' : '') + v + '%', up: v >= 0 };
  }
  function smooth(pts, lo, hi) {
    if (pts.length < 2) return '';
    var cl = function (y) { return lo === undefined ? y : Math.max(lo, Math.min(hi, y)); };
    var d = 'M' + r1(pts[0][0]) + ' ' + r1(pts[0][1]);
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2, t = 0.18;
      d += ' C' + r1(p1[0] + (p2[0] - p0[0]) * t) + ' ' + r1(cl(p1[1] + (p2[1] - p0[1]) * t)) + ',' + r1(p2[0] - (p3[0] - p1[0]) * t) + ' ' + r1(cl(p2[1] - (p3[1] - p1[1]) * t)) + ',' + r1(p2[0]) + ' ' + r1(p2[1]);
    }
    return d;
  }
  function spark(vals) {
    var W = 120, H = 34, max = Math.max.apply(null, vals.concat([1])), n = vals.length, pts = vals.map(function (v, i) { return [i / Math.max(1, n - 1) * W, H - 3 - v / max * (H - 8)]; });
    var line = smooth(pts);
    return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><path class="sa" d="' + line + ' L' + W + ' ' + H + ' L0 ' + H + 'Z"/><path class="sl" pathLength="1" d="' + line + '"/></svg>';
  }

  /* ---------- data ---------- */
  function compute() {
    var db = Q.load(), d0 = new Date(); d0.setHours(0, 0, 0, 0);
    var t0 = d0.getTime(), start = t0 - (range - 1) * DAY, pstart = start - range * DAY;
    var paid = db.payments.filter(function (p) { return p.status === 'paid'; });
    var members = db.users.filter(function (u) { return u.role === 'member'; });
    var active = members.filter(function (u) { return Q.activeSub(u); });
    function series(list, tf, vf, from) {
      var a = []; for (var i = 0; i < range; i++) a.push(0);
      list.forEach(function (x) { var k = Math.floor((tf(x) - from) / DAY); if (k >= 0 && k < range) a[k] += vf(x); });
      return a;
    }
    var T = function (x) { return x.at; }, one = function () { return 1; };
    var o = { db: db, start: start, members: members, active: active, paid: paid };
    o.rev = series(paid, T, function (p) { return p.amount; }, start); o.prevRev = series(paid, T, function (p) { return p.amount; }, pstart);
    o.res = series(db.responses, T, one, start); o.prevRes = series(db.responses, T, one, pstart);
    o.sig = series(members, function (u) { return u.created; }, one, start); o.prevSig = series(members, function (u) { return u.created; }, one, pstart);
    return o;
  }

  /* ---------- widgets ---------- */
  function kpi(i, label, val, kind, chip, vals, sub) {
    return '<div class="w hk hk' + i + '" style="--i:' + i + '"><div class="hk-top"><small>' + label + '</small>' + chip + '</div>' +
      '<b data-count="' + val + '" data-kind="' + kind + '">0</b>' + spark(vals) + '<em>' + sub + '</em></div>';
  }
  function chipHtml(d) { return '<span class="chip ' + (d.flat ? 'flat' : d.up ? 'up' : 'down') + '">' + (d.flat ? '' : d.up ? '&#9650; ' : '&#9660; ') + d.t + '</span>'; }

  function surveysCard(o) {
    var db = o.db, cnt = {}, who = {};
    db.responses.slice().sort(function (a, b) { return b.at - a.at; }).forEach(function (r) {
      cnt[r.surveyId] = (cnt[r.surveyId] || 0) + 1; (who[r.surveyId] = who[r.surveyId] || []);
      if (who[r.surveyId].length < 3 && who[r.surveyId].indexOf(r.userId) < 0) who[r.surveyId].push(r.userId);
    });
    function nm(id) { var u = db.users.filter(function (x) { return x.id === id; })[0]; return u ? u.name : '?'; }
    var list = db.surveys.slice().sort(function (a, b) { return (b.status === 'published') - (a.status === 'published') || (cnt[b.id] || 0) - (cnt[a.id] || 0); });
    var cards = list.map(function (s, i) {
      return '<a class="svc c' + (i % 3) + '" href="#surveys" data-t="' + esc(s.title.toLowerCase()) + '"><div class="svc-top"><h4>' + esc(s.title) + '</h4><span class="chip ' + (s.status === 'published' ? 'up' : 'flat') + '">' + (s.status === 'published' ? 'Live' : 'Draft') + '</span></div>' +
        '<p>' + esc(s.category) + ' &middot; ' + s.questions.length + ' questions &middot; ' + s.minutes + ' min</p>' +
        '<div class="svc-foot"><strong>' + (cnt[s.id] || 0) + '</strong><span>responses</span><div class="faces">' + (who[s.id] || []).map(function (id) { return avatar(nm(id)); }).join('') + '</div></div></a>';
    }).join('') || '<div class="empty">No surveys yet.</div>';
    return '<div class="w panel hs" style="--i:4"><div class="ph"><div><h3>Surveys</h3><small>' + list.length + ' in the library</small></div><a class="rd" href="#surveys">Manage</a></div>' +
      '<div class="hsearch"><input id="svq" type="search" placeholder="Search surveys" aria-label="Search surveys"><span>' + '</span></div><div class="svlist" id="svlist">' + cards + '</div></div>';
  }

  function perfCard(o) {
    var rs = sum(o.rev), prs = sum(o.prevRev);
    chart = { start: o.start, series: [
      { name: 'Revenue', vals: o.rev, fmt: money, k: 0 }, { name: 'Responses', vals: o.res, fmt: function (v) { return String(v); }, k: 1 }, { name: 'Sign-ups', vals: o.sig, fmt: function (v) { return String(v); }, k: 2 }
    ] };
    var lg = chart.series.map(function (s) { return '<button type="button" class="lg' + (hidden[s.k] ? '' : ' on') + '" data-s="' + s.k + '"><i style="--c:var(--s' + (s.k + 1) + ')"></i>' + s.name + '</button>'; }).join('');
    return '<div class="w panel hp" style="--i:5"><div class="ph"><div><h3>Performance</h3><small>Last ' + range + ' days' + (range > 7 ? ' (smoothed)' : '') + ' &middot; ' + money(rs) + ' revenue ' + (prs ? '(' + delta(rs, prs).t + ' vs previous)' : '') + '</small>' + (autoNote ? '<small class="anote">' + autoNote + '</small>' : '') + '</div><div class="legend2">' + lg + '</div></div><div class="chart" id="perfChart"></div></div>';
  }

  function reachCard(o) {
    var act = Math.max(1, o.active.length), cnt = {};
    o.db.responses.forEach(function (r) { cnt[r.surveyId] = (cnt[r.surveyId] || 0) + 1; });
    var rows = o.db.surveys.filter(function (s) { return s.status === 'published'; }).map(function (s) { return { s: s, p: Math.min(100, Math.round((cnt[s.id] || 0) / act * 100)), n: cnt[s.id] || 0 }; }).sort(function (a, b) { return b.p - a.p; }).slice(0, 5);
    return '<div class="w panel" style="--i:6"><div class="ph"><div><h3>Survey reach</h3><small>Answers compared with active members</small></div></div>' +
      (rows.map(function (x, i) {
        return '<div class="rrow"><span class="rb">' + esc(x.s.title.charAt(0)) + '</span><div class="rm"><span>' + esc(x.s.title) + '</span><div class="rt"><i data-w="' + x.p + '" style="transition-delay:' + (0.5 + i * 0.1) + 's"></i></div></div><b data-count="' + x.p + '" data-kind="pct">0%</b></div>';
      }).join('') || '<div class="empty">No published surveys yet.</div>') + '</div>';
  }

  function topCard(o) {
    var done = {}; o.db.responses.forEach(function (r) { done[r.userId] = (done[r.userId] || 0) + 1; });
    var rows = o.members.map(function (u) { var e = Q.earnings(u.id, o.db); return { u: u, n: done[u.id] || 0, e: e.lifetime }; })
      .sort(function (a, b) { return b.n - a.n || b.e - a.e; }).slice(0, 5);
    var plans = {}; o.db.plans.forEach(function (p) { plans[p.id] = p.name; });
    return '<div class="w panel" style="--i:7"><div class="ph"><div><h3>Top members</h3><small>Most surveys finished</small></div><a class="rd" href="#members">All</a></div>' +
      (rows.map(function (x, i) {
        return '<div class="lrow"><span class="rank r' + i + '">' + (i + 1) + '</span>' + avatar(x.u.name) + '<div class="lm"><strong>' + esc(x.u.name) + '</strong><small>' + (Q.activeSub(x.u) ? esc(plans[x.u.sub.planId] || 'Plan') : 'No plan') + (x.e ? ' &middot; earned ' + money(x.e) : '') + '</small></div><b>' + x.n + '<span class="u"> surveys</span></b></div>';
      }).join('') || '<div class="empty">No members yet.</div>') + '</div>';
  }

  function payoutCard(o) {
    var ask = o.db.payouts.filter(function (p) { return p.status === 'requested'; }).sort(function (a, b) { return a.at - b.at; });
    function who(id) { var u = o.db.users.filter(function (x) { return x.id === id; })[0]; return u ? u.name : 'Deleted member'; }
    return '<div class="w panel hw" style="--i:8"><div class="ph"><div><h3>Withdrawals</h3><small>' + (ask.length ? ask.length + ' waiting, ' + money(sum(ask.map(function (p) { return p.amount; }))) + ' in total' : 'Requests from members') + '</small></div><a class="rd" href="#referrals">History</a></div>' +
      (ask.slice(0, 4).map(function (p) {
        var last = String(p.accountNumber || '').slice(-4);
        return '<div class="lrow">' + avatar(who(p.userId)) + '<div class="lm"><strong>' + esc(who(p.userId)) + '</strong><small>' + esc(p.bankName || 'Bank') + (last ? ' &middot; ' + esc(last) : '') + ' &middot; ' + ago(p.at) + '</small></div><b>' + money(p.amount) + '</b>' +
          '<div class="pact"><button type="button" class="pb ok" data-po="paid" data-id="' + p.id + '" aria-label="Mark as paid">' + I.check + '</button><button type="button" class="pb no" data-po="declined" data-id="' + p.id + '" aria-label="Decline">&times;</button></div></div>';
      }).join('') || '<div class="allgood"><span>' + I.check + '</span><strong>All caught up</strong><small>No withdrawals are waiting.</small></div>') + '</div>';
  }

  function planCard(o) {
    var counts = o.db.plans.map(function (p) { return o.active.filter(function (u) { return u.sub.planId === p.id; }).length; }), total = sum(counts);
    var COL = ['var(--s1)', 'var(--s2)', 'var(--s3)', '#8FA3C4'], C = 2 * Math.PI * 54, off = 0;
    var segs = total ? o.db.plans.map(function (p, i) {
      var len = counts[i] / total * C, s = '<circle class="seg" cx="70" cy="70" r="54" stroke="' + COL[i % 4] + '" data-len="' + len.toFixed(1) + '" data-c="' + C.toFixed(1) + '" stroke-dasharray="0 ' + C.toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '" style="transition-delay:' + (0.5 + i * 0.12) + 's"/>';
      off += len; return s;
    }).join('') : '';
    return '<div class="w panel" style="--i:9"><div class="ph"><div><h3>Plan mix</h3><small>Active subscriptions by plan</small></div></div><div class="donut2"><svg viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="54" class="trk"/><g transform="rotate(-90 70 70)">' + segs + '</g></svg><div class="dc"><b data-count="' + total + '" data-kind="int">0</b><small>active</small></div></div>' +
      '<ul class="legend">' + o.db.plans.map(function (p, i) { return '<li><i style="background:' + COL[i % 4] + '"></i>' + esc(p.name) + '<span>' + counts[i] + ' active</span></li>'; }).join('') + '</ul></div>';
  }

  function gaugeCard(o) {
    var pct = o.members.length ? Math.round(o.active.length / o.members.length * 100) : 0;
    return '<div class="w panel" style="--i:10"><div class="ph"><div><h3>Conversion</h3><small>Members with an active plan</small></div></div><div class="gauge"><svg viewBox="0 0 200 110" aria-hidden="true"><path class="gt" pathLength="100" d="M12 100 A88 88 0 0 1 188 100"/><path class="gv" pathLength="100" data-v="' + pct + '" d="M12 100 A88 88 0 0 1 188 100"/></svg><div class="gc"><b data-count="' + pct + '" data-kind="pct">0%</b><small>are paying</small></div></div>' +
      '<div class="gstats"><div><b>' + o.members.length + '</b><small>Members</small></div><div><b>' + o.active.length + '</b><small>Active</small></div><div><b>' + (o.members.length - o.active.length) + '</b><small>Not subscribed</small></div></div></div>';
  }

  function activityCard(o) {
    var db = o.db, ev = [];
    function nm(id) { var u = db.users.filter(function (x) { return x.id === id; })[0]; return u ? u.name : 'Someone'; }
    db.payments.filter(function (p) { return p.status === 'paid'; }).forEach(function (p) { ev.push({ t: p.at, k: 'pay', h: '<strong>' + esc(nm(p.userId)) + '</strong> paid ' + money(p.amount) + ' for ' + esc(p.planName) + ' (' + p.cycle + ')' }); });
    o.members.forEach(function (u) { ev.push({ t: u.created, k: 'join', h: '<strong>' + esc(u.name) + '</strong> joined Payvey' }); });
    db.responses.forEach(function (r) { var s = db.surveys.filter(function (x) { return x.id === r.surveyId; })[0]; ev.push({ t: r.at, k: 'ans', h: '<strong>' + esc(nm(r.userId)) + '</strong> finished ' + esc(s ? s.title : 'a survey') }); });
    db.payouts.filter(function (p) { return p.status === 'requested'; }).forEach(function (p) { ev.push({ t: p.at, k: 'out', h: '<strong>' + esc(nm(p.userId)) + '</strong> asked to withdraw ' + money(p.amount) }); });
    ev.sort(function (a, b) { return b.t - a.t; });
    return '<div class="w panel" style="--i:11"><div class="ph"><div><h3>Activity</h3><small>What just happened</small></div><span class="live"><i></i>Live</span></div><div class="feed">' +
      ev.slice(0, 7).map(function (e) { return '<div class="fe"><i class="fd ' + e.k + '"></i><p>' + e.h + '</p><time>' + ago(e.t) + '</time></div>'; }).join('') + '</div></div>';
  }

  /* ---------- chart ---------- */
  function drawChart(animate) {
    var el = host && host.querySelector('#perfChart'); if (!el || !chart) return;
    var W = Math.max(260, el.clientWidth), H = W < 420 ? 220 : 280, pl = 8, pr = 8, pt = 14, pb = 28, n = range, step = (W - pl - pr) / (n - 1), ih = H - pt - pb, out = '';
    out += '<defs><linearGradient id="gA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--s1)" stop-opacity=".32"/><stop offset="1" stop-color="var(--s1)" stop-opacity="0"/></linearGradient></defs>';
    for (var g = 0; g <= 4; g++) { var gy = pt + ih * g / 4; out += '<line class="gl" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + gy.toFixed(1) + '" y2="' + gy.toFixed(1) + '"/>'; }
    chart.series.forEach(function (s) {
      var w = n > 60 ? 2 : n > 7 ? 1 : 0, sm = s.vals.map(function (v, i) { var a = 0, c = 0; for (var j = i - w; j <= i + w; j++) if (j >= 0 && j < n) { a += s.vals[j]; c++; } return a / c; });
      s.max = Math.max.apply(null, sm.concat([0])); s.pts = sm.map(function (v, i) { return [pl + i * step, pt + (1 - (s.max ? v / s.max : 0)) * ih]; });
      if (hidden[s.k]) return;
      var line = smooth(s.pts, pt, pt + ih);
      if (s.k === 0) out += '<path class="area" d="' + line + ' L' + (W - pr) + ' ' + (pt + ih) + ' L' + pl + ' ' + (pt + ih) + 'Z" fill="url(#gA)"/>';
      out += '<path class="ln" style="--k:' + s.k + ';stroke:var(--s' + (s.k + 1) + ')" pathLength="1" d="' + line + '"/>';
    });
    var every = n <= 7 ? 1 : n <= 30 ? 5 : 15;
    for (var i = 0; i < n; i += every) out += '<text class="xl" x="' + (pl + i * step).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + (i === 0 ? 'start' : 'middle') + '">' + Q.shortDate(chart.start + i * DAY) + '</text>';
    var none = chart.series.every(function (s) { return hidden[s.k] || !s.max; });
    if (none) out += '<text class="nodata" x="' + (W / 2) + '" y="' + (pt + ih / 2 - 4) + '" text-anchor="middle">No activity in this period yet</text><text class="nodata sub" x="' + (W / 2) + '" y="' + (pt + ih / 2 + 16) + '" text-anchor="middle">Try a longer range, or it will fill in as members join and answer surveys</text>';
    out += '<line class="cross" y1="' + pt + '" y2="' + (pt + ih) + '"/>' + chart.series.map(function (s) { return '<circle class="dot" r="5" style="fill:var(--s' + (s.k + 1) + ')"/>'; }).join('');
    el.innerHTML = '<svg class="' + (animate ? 'go' : 'static') + '" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="Revenue, responses and sign-ups over the last ' + n + ' days">' + out + '<rect class="hit" x="0" y="0" width="' + W + '" height="' + H + '"/></svg><div class="tip" hidden></div>';
    var svg = el.querySelector('svg'), tip = el.querySelector('.tip'), cross = svg.querySelector('.cross'), dots = svg.querySelectorAll('.dot');
    function move(e) {
      var rc = svg.getBoundingClientRect(), x = (e.clientX - rc.left) * (W / rc.width), k = Math.max(0, Math.min(n - 1, Math.round((x - pl) / step))), cx = pl + k * step;
      cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); cross.style.opacity = 1;
      var rows = '';
      chart.series.forEach(function (s, i) {
        if (hidden[s.k]) { dots[i].style.opacity = 0; return; }
        dots[i].setAttribute('cx', cx); dots[i].setAttribute('cy', s.pts[k][1]); dots[i].style.opacity = 1;
        rows += '<div><i style="background:var(--s' + (s.k + 1) + ')"></i>' + s.name + '<b>' + s.fmt(s.vals[k]) + '</b></div>';
      });
      tip.hidden = false; tip.innerHTML = '<strong>' + Q.shortDate(chart.start + k * DAY) + '</strong>' + rows;
      var tw = tip.offsetWidth, left = cx * (rc.width / W) + 14; if (left + tw > rc.width) left = cx * (rc.width / W) - tw - 14; tip.style.left = Math.max(0, left) + 'px';
    }
    function leave() { tip.hidden = true; cross.style.opacity = 0; Array.prototype.forEach.call(dots, function (d) { d.style.opacity = 0; }); }
    var raf = 0, last = null;
    function onMove(e) { last = e; if (!raf) raf = requestAnimationFrame(function () { raf = 0; move(last); }); }
    svg.addEventListener('pointermove', onMove); svg.addEventListener('pointerdown', onMove); svg.addEventListener('pointerleave', leave);
  }

  /* ---------- motion ---------- */
  function countUp(el, delay) {
    var to = parseFloat(el.getAttribute('data-count')) || 0, kind = el.getAttribute('data-kind'), reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    function fmt(v) { return kind === 'money' ? money(Math.round(v * 100) / 100) : kind === 'pct' ? Math.round(v) + '%' : String(Math.round(v)); }
    if (reduce || !to) { el.textContent = fmt(to); return; }
    var t0 = 0, dur = 1300, tn = el.firstChild || el.appendChild(document.createTextNode(''));
    setTimeout(function () {
      (function tick(ts) { if (!t0) t0 = ts; var p = Math.min(1, (ts - t0) / dur), e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p); tn.nodeValue = fmt(to * e); if (p < 1) requestAnimationFrame(tick); })(performance.now());
    }, delay);
  }
  function play() {
    Array.prototype.forEach.call(host.querySelectorAll('[data-count]'), function (el, i) { countUp(el, 350 + i * 70); });
    requestAnimationFrame(function () { requestAnimationFrame(function () { host.classList.add('go');
      Array.prototype.forEach.call(host.querySelectorAll('[data-w]'), function (b) { b.style.width = b.getAttribute('data-w') + '%'; });
      Array.prototype.forEach.call(host.querySelectorAll('.seg'), function (c) { c.setAttribute('stroke-dasharray', c.getAttribute('data-len') + ' ' + c.getAttribute('data-c')); });
      Array.prototype.forEach.call(host.querySelectorAll('.gv'), function (g) { g.style.strokeDasharray = g.getAttribute('data-v') + ' 100'; });
    }); });
  }

  /* ---------- page ---------- */
  function render() {
    host = document.getElementById('view');
    var o = compute();
    function quiet(x) { return !(sum(x.rev) || sum(x.res) || sum(x.sig)); }
    if (!autoDone) {                    // first time the dashboard opens: if the saved range is empty, show the nearest range that has activity
      autoDone = true; var asked = range;
      if (quiet(o)) {
        var opts = [7, 30, 90].filter(function (r) { return r > asked; });
        for (var q = 0; q < opts.length; q++) { range = opts[q]; var t2 = compute(); if (!quiet(t2)) { o = t2; autoNote = 'Nothing in the last ' + asked + ' days, so this shows the last ' + range + ' days.'; break; } }
        if (!autoNote) { range = asked; o = compute(); }
      }
    } else autoNote = '';
    var db = o.db, first = (document.getElementById('meName').textContent || 'there').split(' ')[0], h = new Date().getHours();
    var hello = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    document.getElementById('vSub').textContent = hello + ', ' + first + '. ' + new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + '. All amounts are in USD.';
    document.getElementById('vActions').innerHTML = '<div class="seg-ctl" role="group" aria-label="Date range">' + [7, 30, 90].map(function (d) { return '<button type="button" data-r="' + d + '" aria-pressed="' + (d === range) + '">' + d + ' days</button>'; }).join('') + '</div><a class="btn btn-ink" href="#surveys?new">New survey</a>';
    var rs = sum(o.rev), pr = sum(o.prevRev), ms = sum(o.sig), pm = sum(o.prevSig), rr = sum(o.res), pp = sum(o.prevRes);
    var conv = o.members.length ? Math.round(o.active.length / o.members.length * 100) : 0, pending = db.payouts.filter(function (p) { return p.status === 'requested'; }).length;
    var rail = '<nav class="rail" aria-label="Quick actions"><a href="#surveys?new" data-tip="New survey">' + I.plus + '</a><a href="#surveys?ai" data-tip="Create with AI">' + I.spark + '</a><a href="#surveys?import" data-tip="Import a survey">' + I.tray + '</a><a href="#referrals" data-tip="Withdrawals">' + I.wallet + (pending ? '<em>' + pending + '</em>' : '') + '</a><a href="#members" data-tip="Members">' + I.users + '</a><button type="button" class="rail-theme" id="railTheme" data-tip="Switch theme" aria-label="Switch theme">' + I.moon + '</button></nav>';
    host.innerHTML = '<div class="home">' + rail + '<div class="home-main">' +
      '<div class="hm-kpis">' +
      kpi(0, 'Revenue', rs, 'money', chipHtml(delta(rs, pr)), o.rev, 'vs ' + money(pr) + ' before') +
      kpi(1, 'Active plans', o.active.length, 'int', '<span class="chip flat">' + conv + '% paying</span>', o.sig, o.members.length + ' members in total') +
      kpi(2, 'New members', ms, 'int', chipHtml(delta(ms, pm)), o.sig, 'vs ' + pm + ' before') +
      kpi(3, 'Responses', rr, 'int', chipHtml(delta(rr, pp)), o.res, 'vs ' + pp + ' before') +
      '</div>' +
      '<div class="hm-r1">' + surveysCard(o) + perfCard(o) + '</div>' +
      '<div class="hm-r2">' + reachCard(o) + topCard(o) + payoutCard(o) + '</div>' +
      '<div class="hm-r3">' + planCard(o) + gaugeCard(o) + activityCard(o) + '</div>' +
      '</div></div>';
    drawChart(true); play();
  }

  document.addEventListener('click', function (e) {
    if (!host || !host.querySelector('.home')) return;
    var b;
    if ((b = e.target.closest('[data-r]'))) { range = parseInt(b.getAttribute('data-r'), 10); try { localStorage.setItem(SK, range); } catch (x) { /* ignore */ } render(); return; }
    if ((b = e.target.closest('.lg'))) { var k = b.getAttribute('data-s'); if (hidden[k]) delete hidden[k]; else if (Object.keys(hidden).length < 2) hidden[k] = 1; b.classList.toggle('on', !hidden[k]); drawChart(false); return; }
    if ((b = e.target.closest('#railTheme'))) { var t = document.getElementById('admTheme'); if (t) t.click(); return; }
    if ((b = e.target.closest('button[data-po]'))) {
      var d = Q.load(), po = d.payouts.filter(function (x) { return x.id === b.getAttribute('data-id'); })[0]; if (!po) return;
      po.status = b.getAttribute('data-po'); if (po.status === 'paid') po.paidAt = Date.now();
      Q.save(d); Q.toast(po.status === 'paid' ? 'Marked as paid' : 'Request declined'); render();
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'svq') { var q = e.target.value.trim().toLowerCase(); Array.prototype.forEach.call(document.querySelectorAll('#svlist .svc'), function (c) { c.style.display = !q || c.getAttribute('data-t').indexOf(q) > -1 ? '' : 'none'; }); }
  });
  window.addEventListener('resize', function () { clearTimeout(resizeT); resizeT = setTimeout(function () { if (host && host.querySelector('#perfChart')) drawChart(false); }, 120); });

  window.AdminHome = { render: render };
})();
