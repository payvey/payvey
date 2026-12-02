(function () {
  var u = Q.requireActive(); if (!u) return;
  if (u.role === 'admin') { location.replace('admin.html'); return; }

  var TITLES = {
    home: ['', ''],
    surveys: ['Surveys', 'Pick one, answer it, and earn a reward plus a personal report.'],
    reports: ['My reports', 'Your answers compared with everyone else who answered.'],
    earnings: ['Earnings', 'Your balance, withdrawals and reward history.'],
    invite: ['Invite and earn', 'Share your link and earn when friends subscribe.'],
    billing: ['Billing', 'Your plan payments and receipts.'],
    settings: ['Settings', 'Manage your profile, payout details and security.']
  };
  var ALIAS = { account: 'settings' };
  var SUBS = ['profile', 'payout', 'security'];
  function route() {
    var h = (location.hash || '').slice(1).split('/'), t = ALIAS[h[0]] || h[0];
    if (!TITLES[t]) t = 'home';
    return { tab: t, sub: SUBS.indexOf(h[1]) > -1 ? h[1] : 'profile' };
  }
  var cur0 = route(), tab = cur0.tab, sub = cur0.sub, filter = 'all', first = true;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function go(t, s) { var want = t + (s ? '/' + s : ''); if ((location.hash || '').slice(1) === want) { var r = route(); tab = r.tab; sub = r.sub; draw(); } else location.hash = want; }

  function data() {
    var db = Q.load();
    var me = db.users.filter(function (x) { return x.id === u.id; })[0];
    var mine = db.responses.filter(function (r) { return r.userId === u.id; });
    return { db: db, me: me, mine: mine, done: mine.map(function (r) { return r.surveyId; }) };
  }

  function countUp(el, delay) {
    var to = parseFloat(el.getAttribute('data-count')) || 0, kind = el.getAttribute('data-kind');
    function fmt(v) { return kind === 'cur' ? Q.fmt(Math.round(v * 100) / 100, true) : String(Math.round(v)); }
    if (reduce || !to) { el.textContent = fmt(to); return; }
    var t0 = 0;
    setTimeout(function () {
      var tn = el.firstChild || el.appendChild(document.createTextNode(''));
      (function tick(ts) { if (!t0) t0 = ts; var k = Math.min(1, (ts - t0) / 1300), e = k === 1 ? 1 : 1 - Math.pow(2, -10 * k); tn.nodeValue = fmt(to * e); if (k < 1) requestAnimationFrame(tick); })(performance.now());
    }, delay);
  }
  function play() {
    Q.$$('[data-count]').forEach(function (el, i) { countUp(el, 300 + i * 70); });
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      Q.$$('[data-w]').forEach(function (b) { b.style.width = b.getAttribute('data-w') + '%'; });
      Q.$$('[data-ring]').forEach(function (c) { c.setAttribute('stroke-dasharray', (parseFloat(c.getAttribute('data-ring')) * 3.3929).toFixed(1) + ' 339.3'); });
    }); });
  }

  function tile(i, label, big, chip, sub, bar) {
    return '<div class="' + (first ? 'w ' : '') + 'hk hk' + i + '" style="--i:' + i + '"><div class="hk-top"><small>' + label + '</small>' + chip + '</div>' + big +
      (bar !== undefined ? '<div class="mbar"><i data-w="' + bar + '"></i></div>' : '') + '<em class="wide">' + sub + '</em></div>';
  }


  /* ---------- shell: side menu, bottom tabs ---------- */
  var mq = window.matchMedia ? matchMedia('(min-width: 1000px)') : { matches: true };
  function setMenu(open) {
    document.body.classList.toggle('mb-open', !!open);
    var d = Q.$('#mbDrawer'), b = Q.$('#mbBurger');
    if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (d) { if (mq.matches || open) d.removeAttribute('aria-hidden'); else d.setAttribute('aria-hidden', 'true'); }
  }
  function shell() {
    var d = data(), q = Q.quota(d.me);
    var ini = (d.me.name.trim()[0] || '?').toUpperCase();
    Q.$$('.mb-avatar-i').forEach(function (a) { a.textContent = ini; });
    Q.$('#meName').textContent = d.me.name;
    Q.$('#mbPlan').textContent = q.plan ? q.plan.name + ' plan' : 'No plan';
    Q.$('#footMail').textContent = Q.legal.email;
    var help = Q.$('#mbHelp'); if (help) help.href = 'mailto:' + Q.legal.email + '?subject=' + encodeURIComponent('Payvey support');
    Q.$$('#mbNav a[data-t], #mbTabs a[data-t]').forEach(function (a) {
      if (a.getAttribute('data-t') === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  /* ---------- header tiles (Home only) ---------- */
  function head() {
    var d = data(), q = Q.quota(d.me), e = Q.earnings(u.id), set = d.db.settings, unlimited = q.total < 0, ok = e.balance >= set.minPayout;
    var pctQ = unlimited ? 100 : Math.min(100, Math.round(q.used / Math.max(1, q.total) * 100));
    var pctE = Math.min(100, Math.round(e.balance / Math.max(0.01, set.minPayout) * 100));
    var pub = d.db.surveys.filter(function (s) { return s.status === 'published'; }).length;
    var hr = new Date().getHours(), hello = hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    if (tab === 'home') {
      Q.$('#greet').textContent = hello + ', ' + d.me.name.split(' ')[0];
      Q.$('#sub').textContent = 'Here is where you stand today. Every finished survey earns a reward and a personal report.';
    } else { Q.$('#greet').textContent = TITLES[tab][0]; Q.$('#sub').textContent = TITLES[tab][1]; }
    Q.$('#vActions').innerHTML = tab === 'home' ? '<a class="btn btn-line" href="plans.html">Change plan</a>' : '';
    Q.$('#status').hidden = tab !== 'home';
    Q.$('#status').innerHTML = tab !== 'home' ? '' :
      tile(0, 'Your plan', '<b class="tx">' + Q.esc(q.plan.name) + '</b>', '<span class="chip up">Active</span>', (unlimited ? q.used + ' taken, no limit' : q.used + ' of ' + q.total + ' surveys used') + '. Renews ' + Q.date(q.sub.end), pctQ) +
      tile(1, 'Balance', '<b data-count="' + e.balance + '" data-kind="cur">0</b>', '<span class="chip ' + (ok ? 'up' : 'flat') + '">' + (ok ? 'Ready to withdraw' : pctE + '% to withdraw') + '</span>', ok ? 'You can withdraw now.' : Q.fmt(Math.max(0, set.minPayout - e.balance), true) + ' more to reach the minimum', pctE) +
      tile(2, 'Finished', '<b data-count="' + d.mine.length + '" data-kind="int">0</b>', '<span class="chip flat">' + pub + ' available</span>', 'surveys with a personal report') +
      tile(3, 'Left this period', unlimited ? '<b class="tx">No limit</b>' : '<b data-count="' + (q.left === Infinity ? 0 : q.left) + '" data-kind="int">0</b>', '<span class="chip flat">' + (unlimited ? Q.esc(q.plan.name) : 'of ' + q.total) + '</span>', 'surveys you can still answer');
    first = false;
  }

  function surveysTab() {
    var d = data(), q = Q.quota(d.me), set = d.db.settings, unlimited = q.total < 0;
    var list = d.db.surveys.filter(function (s) { return s.status === 'published'; });
    var doneN = list.filter(function (s) { return d.done.indexOf(s.id) > -1; }).length;
    var pctQ = unlimited ? 100 : Math.min(100, Math.round(q.used / Math.max(1, q.total) * 100));
    var chips = [['all', 'All', list.length], ['todo', 'To do', list.length - doneN], ['done', 'Completed', doneN]].map(function (c) {
      return '<button type="button" class="fchip' + (filter === c[0] ? ' on' : '') + '" data-f="' + c[0] + '">' + c[1] + ' <em>' + c[2] + '</em></button>';
    }).join('');
    var cards = !list.length ? '<div class="empty">No surveys are published right now. Check back soon.</div>' : '<div class="cardgrid sv-list">' + list.map(function (s, i) {
      var done = d.done.indexOf(s.id) > -1, blocked = !done && q.left === 0;
      var cta = done ? '<a class="btn btn-line btn-sm" href="survey.html?id=' + s.id + '">View your report</a>'
        : blocked ? '<a class="btn btn-line btn-sm" href="plans.html">Upgrade to continue</a>'
        : '<a class="btn btn-ink btn-sm" href="survey.html?id=' + s.id + '">Start survey</a>';
      var tag = done ? '<span class="chip up">&#10003; Completed</span>' : (set.surveyReward > 0 ? '<span class="chip up">+' + Q.fmt(set.surveyReward, true) + '</span>' : '');
      return '<article class="scard c' + (i % 3) + (done ? ' done' : '') + '" data-s="' + (done ? 'done' : 'todo') + '" style="--i:' + (i + 4) + '"><div class="sc-top"><span class="chip flat">' + Q.esc(s.category) + '</span>' + tag + '</div>' +
        '<h3>' + Q.esc(s.title) + '</h3><p class="sc-meta">' + Q.esc(s.desc) + '</p>' +
        '<div class="sv-foot"><small>' + s.minutes + ' min &middot; ' + s.questions.length + ' questions</small>' + cta + '</div></article>';
    }).join('') + '</div>';
    var myRw = (d.db.rewards || []).filter(function (r) { return r.userId === u.id; }).sort(function (a, b) { return b.at - a.at; }).slice(0, 4);
    var rewards = myRw.length ? myRw.map(function (r) {
      var sv = d.db.surveys.filter(function (x) { return x.id === r.surveyId; })[0];
      return '<div class="lrow"><span class="rb">&#10003;</span><div class="lm"><strong>' + Q.esc(sv ? sv.title : 'Survey') + '</strong><small>' + Q.date(r.at) + '</small></div><b>+' + Q.fmt(r.amount, true) + '</b></div>';
    }).join('') : '<p class="muted" style="margin:0">Finish a survey to earn your first reward.</p>';
    var side = '<aside class="mem-side">' +
      '<div class="w panel" style="--i:5"><div class="ph"><div><h3>Your allowance</h3><small>Renews ' + Q.date(q.sub.end) + '</small></div></div>' +
      '<div class="ring"><svg viewBox="0 0 140 140" aria-hidden="true"><circle class="rt0" cx="70" cy="70" r="54"/><circle class="rv0" cx="70" cy="70" r="54" data-ring="' + pctQ + '" stroke-dasharray="0 339.3" transform="rotate(-90 70 70)"/></svg>' +
      '<div class="rc"><b>' + (unlimited ? '&infin;' : q.used + '/' + q.total) + '</b><small>surveys used</small></div></div></div>' +
      '<div class="w panel" style="--i:6"><div class="ph"><div><h3>Latest rewards</h3><small>Added to your balance</small></div><a class="rd" href="#earnings">All</a></div>' + rewards + '</div>' +
      '<div class="w panel invite" style="--i:7"><h3>Invite friends</h3><p class="muted">Earn a commission when someone you invite subscribes.</p><a class="btn btn-ink btn-sm" href="#earnings">Get your link</a></div></aside>';
    return '<div class="mem-grid"><div class="mem-main"><div class="ph"><div><h3>Surveys for you</h3><small>' + (list.length - doneN) + ' waiting, ' + doneN + ' finished</small></div><div class="fchips">' + chips + '</div></div>' + cards + '</div>' + side + '</div>';
  }

  function reportsTab() {
    var d = data();
    if (!d.mine.length) return '<div class="empty"><p>You have not finished a survey yet.</p><a class="btn btn-ink" href="#" data-go="surveys">Browse surveys</a></div>';
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Survey</th><th>Finished</th><th></th></tr></thead><tbody>' +
      d.mine.slice().sort(function (a, b) { return b.at - a.at; }).map(function (r) {
        var s = d.db.surveys.filter(function (x) { return x.id === r.surveyId; })[0]; if (!s) return '';
        return '<tr><td><strong>' + Q.esc(s.title) + '</strong></td><td>' + Q.date(r.at) + '</td><td style="text-align:right"><a class="btn btn-line btn-sm" href="survey.html?id=' + s.id + '">Open report</a></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function billingTab() {
    var d = data();
    var pays = d.db.payments.filter(function (p) { return p.userId === u.id; }).sort(function (a, b) { return b.at - a.at; });
    if (!pays.length) return '<div class="empty">No payments yet.</div>';
    return '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Receipt</th><th>Plan</th><th>Date</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead><tbody>' +
      pays.map(function (p) {
        return '<tr><td>' + Q.esc(p.receipt) + '</td><td>' + Q.esc(p.planName) + ' (' + p.cycle + ')</td><td>' + Q.date(p.at) + '</td><td>' + Q.esc(p.brand) + ' ' + Q.esc(p.last4) + '</td><td>' + (p.localAmount ? Q.fmtIn(p.localAmount, p.currency) : Q.money(p.amount)) + '</td>' +
          '<td><span class="pill ' + (p.status === 'paid' ? 'pill-green' : 'pill-amber') + '">' + (p.status === 'paid' ? 'Paid' : 'Refunded') + '</span></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  var IC = {
    survey: '<svg viewBox="0 0 24 24"><path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/></svg>',
    wallet: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16.5" cy="14.5" r="1.2"/></svg>',
    users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M18 8v6M15 11h6"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.500-1-8-4-8-9V6z"/><path d="M8.500 12l2.500 2.500 4.500-5"/></svg>'
  };

  /* ---------- Home ---------- */
  function homeTab() {
    var d = data(), q = Q.quota(d.me), e = Q.earnings(u.id), set = d.db.settings;
    var quick = '<div class="mb-quick">' +
      '<a href="#surveys" data-go="surveys">' + IC.survey + '<span>Take a survey</span></a>' +
      '<a href="#earnings" data-go="earnings">' + IC.wallet + '<span>Withdraw</span></a>' +
      '<a href="#invite" data-go="invite">' + IC.users + '<span>Invite friends</span></a>' +
      '<a href="#reports" data-go="reports">' + IC.chart + '<span>My reports</span></a></div>';
    var open = d.db.surveys.filter(function (s) { return s.status === 'published' && d.done.indexOf(s.id) < 0; }).slice(0, 3);
    var canTake = q.total < 0 || q.left > 0;
    var next = open.length ? open.map(function (s) {
      return '<a class="mb-row" href="survey.html?id=' + s.id + '"><span class="mb-dot">' + IC.survey + '</span><span class="mb-rt"><strong>' + Q.esc(s.title) + '</strong><small>' + Q.esc(s.category) + ' &middot; ' + s.minutes + ' min &middot; +' + Q.fmt(set.surveyReward, true) + '</small></span><span class="mb-go">' + (canTake ? 'Start' : 'View') + '</span></a>';
    }).join('') : '<div class="empty" style="padding:22px">You have answered every survey for now. New ones are added regularly.</div>';
    var ev = [];
    (d.db.rewards || []).filter(function (r) { return r.userId === u.id; }).forEach(function (r) {
      var sv = d.db.surveys.filter(function (x) { return x.id === r.surveyId; })[0];
      ev.push({ at: r.at, t: 'Finished ' + (sv ? sv.title : 'a survey'), s: '+' + Q.fmt(r.amount, true), k: 'in' });
    });
    d.db.payouts.filter(function (p) { return p.userId === u.id; }).forEach(function (p) {
      ev.push({ at: p.at, t: 'Withdrawal ' + (p.status === 'paid' ? 'paid' : p.status === 'rejected' ? 'declined' : 'requested'), s: Q.fmtIn(p.localAmount, p.currency), k: 'out' });
    });
    d.db.payments.filter(function (p) { return p.userId === u.id && p.status === 'paid'; }).forEach(function (p) {
      ev.push({ at: p.at, t: 'Paid for the ' + p.planName + ' plan', s: Q.fmtIn(p.localAmount, p.currency), k: 'out' });
    });
    ev.sort(function (a, b) { return b.at - a.at; });
    var act = ev.length ? ev.slice(0, 6).map(function (x) {
      return '<div class="mb-ev"><span class="mb-dot ' + x.k + '">' + (x.k === 'in' ? IC.check : IC.wallet) + '</span><span class="mb-rt"><strong>' + Q.esc(x.t) + '</strong><small>' + Q.date(x.at) + '</small></span><b class="mb-amt ' + x.k + '">' + x.s + '</b></div>';
    }).join('') : '<div class="empty" style="padding:22px">Nothing here yet. Finish your first survey and it will show up.</div>';
    return quick + '<div class="g2b mb-g2"><div class="card"><div class="mb-ch"><h3>Up next</h3><a href="#surveys" data-go="surveys">See all</a></div>' + next + '</div>' +
      '<div class="card"><div class="mb-ch"><h3>Recent activity</h3><a href="#earnings" data-go="earnings">Earnings</a></div>' + act + '</div></div>';
  }

  /* ---------- Earnings ---------- */
  function earningsTab() {
    var d = data(), set = d.db.settings, e = Q.earnings(u.id), me = d.me;
    var payouts = d.db.payouts.filter(function (p) { return p.userId === u.id; }).sort(function (a, b) { return b.at - a.at; });
    var stat = function (label, value) { return '<div class="stat"><b>' + value + '</b><span>' + label + '</span></div>'; };
    var pct = Math.min(100, Math.round(e.balance / Math.max(0.01, set.minPayout) * 100)), ok = e.balance >= set.minPayout;
    var hero = '<div class="card mb-bal"><small>Available to withdraw</small><b data-count="' + e.balance + '" data-kind="cur">0</b>' +
      '<div class="quota" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
      '<p class="muted" style="margin:0">' + (ok ? 'You can withdraw now.' : Q.fmt(Math.max(0, set.minPayout - e.balance), true) + ' more to reach the ' + Q.fmt(set.minPayout, true) + ' minimum.') + ' You earn <strong>' + Q.fmt(set.surveyReward, true) + '</strong> for every survey you finish.</p></div>';
    var hasBank = me.bank && me.accountNumber && me.accountName;
    var waiting = payouts.filter(function (p) { return p.status === 'requested'; })[0], withdraw;
    if (waiting) withdraw = '<div class="alert alert-info">Your withdrawal of ' + Q.fmtIn(waiting.localAmount, waiting.currency) + ' is waiting to be processed.</div>';
    else if (!ok) withdraw = '<p class="muted" style="margin:0">You can withdraw once your available balance reaches ' + Q.fmt(set.minPayout, true) + '.</p>';
    else if (!hasBank) withdraw = '<div class="alert alert-info">Add your bank details once, then withdraw with one tap.</div><a class="btn btn-ink" href="#settings/payout" data-go="settings" data-sub="payout">Add payout details</a>';
    else withdraw = '<div class="mb-bank">' + IC.wallet + '<span><strong>' + Q.esc(me.bank) + '</strong><small>' + Q.esc(me.accountName) + ' &middot; ****' + Q.esc(me.accountNumber.slice(-4)) + '</small></span></div>' +
      '<button class="btn btn-ink btn-block" id="wdBtn" type="button">Withdraw ' + Q.fmt(e.balance, true) + '</button>' +
      '<p class="hint" style="margin:10px 0 0"><a href="#settings/payout" data-go="settings" data-sub="payout">Change payout details</a></p>';
    var history = payouts.length ? '<div class="tbl-wrap" style="margin-top:20px"><table class="tbl"><thead><tr><th>Requested</th><th>Amount</th><th>Status</th></tr></thead><tbody>' +
      payouts.map(function (p) {
        var pill = p.status === 'paid' ? 'pill-green' : p.status === 'rejected' ? 'pill-red' : 'pill-amber';
        return '<tr><td>' + Q.date(p.at) + '</td><td>' + Q.fmtIn(p.localAmount, p.currency) + '</td><td><span class="pill ' + pill + '">' + (p.status === 'requested' ? 'Processing' : p.status === 'paid' ? 'Paid' : 'Declined') + '</span></td></tr>';
      }).join('') + '</tbody></table></div>' : '';
    var myRw = (d.db.rewards || []).filter(function (r) { return r.userId === u.id; }).sort(function (a, b) { return b.at - a.at; });
    var rewardsHist = myRw.length ? '<h3>Survey rewards</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Survey</th><th>Date</th><th>Reward</th></tr></thead><tbody>' +
      myRw.slice(0, 20).map(function (r) {
        var sv = d.db.surveys.filter(function (x) { return x.id === r.surveyId; })[0];
        return '<tr><td>' + Q.esc(sv ? sv.title : 'Survey') + '</td><td>' + Q.date(r.at) + '</td><td>' + Q.fmt(r.amount, true) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="empty">No rewards yet. Finish a survey and it appears here.</div>';
    return '<div class="g2b mb-g2">' + hero + '<div class="card"><h3>Withdraw</h3>' + withdraw + history + '</div></div>' +
      '<div class="stats">' + stat('Survey rewards', Q.fmt(e.surveyEarned, true)) + stat('Invite commissions', Q.fmt(Math.max(0, e.lifetime - e.surveyEarned), true)) + stat('Surveys rewarded', e.surveys) + stat('Paid out', Q.fmt(e.paid, true)) + '</div>' + rewardsHist;
  }

  /* ---------- Invite ---------- */
  function inviteTab() {
    var d = data(), set = d.db.settings, e = Q.earnings(u.id), link = Q.refLink(d.me);
    var invited = d.db.users.filter(function (x) { return x.referredBy === u.id; }).sort(function (a, b) { return b.created - a.created; });
    var refs = d.db.referrals.filter(function (r) { return r.referrerId === u.id; });
    var mask = function (n) { var p = n.trim().split(/\s+/); return p[0] + (p[1] ? ' ' + p[1][0] + '.' : ''); };
    var stat = function (label, value) { return '<div class="stat"><b>' + value + '</b><span>' + label + '</span></div>'; };
    var rows = invited.map(function (x) {
      var r = refs.filter(function (k) { return k.refereeId === x.id; })[0], st = r ? Q.refStatus(r) : null;
      var state = !r ? '<span class="pill">Not subscribed yet</span>'
        : st === 'reversed' ? '<span class="pill pill-red">Cancelled (refunded)</span>'
        : st === 'pending' ? '<span class="pill pill-amber">Held until ' + Q.shortDate(r.availableAt) + '</span>'
        : '<span class="pill pill-green">Available</span>';
      return '<tr><td><strong>' + Q.esc(mask(x.name)) + '</strong></td><td>' + Q.date(x.created) + '</td><td>' + (r && st !== 'reversed' ? Q.fmt(r.amount, true) : '-') + '</td><td>' + state + '</td></tr>';
    }).join('');
    return '<div class="card" style="margin-bottom:20px"><h3>Your invite link</h3>' +
      '<p class="muted">Share this link with people you know. When someone signs up with it and subscribes to a plan, you earn <strong>' + set.refRate + '%</strong> of their first payment.</p>' +
      '<div class="linkrow"><input id="refLink" readonly value="' + Q.esc(link) + '" aria-label="Your invite link"><button class="btn btn-ink" id="copyLink" type="button">Copy link</button></div></div>' +
      '<div class="stats">' + stat('People invited', e.invited) + stat('Subscribed', e.subscribed) + stat('Held for ' + set.refHoldDays + ' days', Q.fmt(e.pending, true)) + stat('Commissions earned', Q.fmt(Math.max(0, e.lifetime - e.surveyEarned), true)) + '</div>' +
      '<div class="card" style="margin-bottom:20px"><h3>How it works</h3><ul class="rules">' +
      '<li>You earn once per person, on their first successful plan payment.</li>' +
      '<li>You need an active plan when they subscribe.</li>' +
      '<li>Each commission is held for ' + set.refHoldDays + ' days, then becomes available. It is cancelled if that payment is refunded.</li>' +
      '<li>Earnings depend entirely on whether the people you invite choose to subscribe. Nothing is guaranteed.</li></ul></div>' +
      '<h3>People you invited</h3>' + (rows ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Member</th><th>Joined</th><th>Commission</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="empty">Nobody has joined with your link yet. Copy it above and share it.</div>');
  }

  /* ---------- Settings: Profile / Payout / Security ---------- */
  var BANKS = ['Access Bank', 'Citibank Nigeria', 'Ecobank Nigeria', 'Fidelity Bank', 'First Bank of Nigeria', 'First City Monument Bank (FCMB)', 'Globus Bank', 'Guaranty Trust Bank (GTBank)', 'Keystone Bank', 'Kuda Bank', 'Moniepoint', 'Momo PSB', 'OPay', 'PalmPay', 'Polaris Bank', 'Providus Bank', 'Stanbic IBTC Bank', 'Standard Chartered', 'Sterling Bank', 'Union Bank', 'United Bank for Africa (UBA)', 'Unity Bank', 'Wema Bank', 'Zenith Bank'];
  function settingsTab() {
    var d = data(), me = d.me, q = Q.quota(me), ini = (me.name.trim()[0] || '?').toUpperCase();
    var tabs = '<div class="mb-tabs" role="tablist">' + [['profile', 'Profile'], ['payout', 'Payout'], ['security', 'Security']].map(function (t) {
      return '<a role="tab" href="#settings/' + t[0] + '" data-go="settings" data-sub="' + t[0] + '" aria-selected="' + (sub === t[0]) + '">' + t[1] + '</a>';
    }).join('') + '</div>';
    var body;
    if (sub === 'profile') {
      body = '<div class="card mb-set"><div class="mb-me"><span class="mb-avatar big">' + ini + '</span><div><strong>' + Q.esc(me.name) + '</strong><small>Member since ' + Q.date(me.created) + '</small></div></div>' +
        '<form id="profForm" novalidate><div class="field"><label for="pname">Full name</label><input id="pname" value="' + Q.esc(me.name) + '" autocomplete="name"></div>' +
        '<div class="field"><label for="pemail">Email address</label><input id="pemail" value="' + Q.esc(me.email) + '" disabled><div class="hint">Your email is your login. Contact support to change it.</div></div>' +
        '<div class="field"><label for="pphone">Phone number</label><input id="pphone" type="tel" inputmode="tel" autocomplete="tel" value="' + Q.esc(me.phone || '') + '" placeholder="e.g. 0803 000 0000"></div>' +
        '<button class="btn btn-ink btn-block" type="submit">Save profile</button></form></div>' +
        '<div class="card mb-status"><div class="mb-st-top"><span class="mb-st-ic">' + IC.shield + '</span><div><small>Account status</small><strong>Fully verified</strong></div></div>' +
        '<div class="mb-kv"><span>Membership</span><b>' + (q.plan ? Q.esc(q.plan.name) + ' plan' : 'No plan') + '</b></div>' +
        '<div class="mb-kv"><span>Joined</span><b>' + Q.date(me.created) + '</b></div>' +
        '<div class="mb-kv"><span>Email</span><b>Verified</b></div></div>';
    } else if (sub === 'payout') {
      body = '<div class="card mb-set"><div class="alert alert-info" style="margin-bottom:16px"><strong>Before you save.</strong> The account name should match your profile name (' + Q.esc(me.name) + '). Withdrawals to a different name can be delayed or declined.</div>' +
        '<form id="payForm" novalidate><div class="field"><label for="pbank">Bank or mobile money</label><input id="pbank" list="bankList" value="' + Q.esc(me.bank || '') + '" placeholder="Start typing, e.g. OPay" autocomplete="off"><datalist id="bankList">' + BANKS.map(function (b) { return '<option value="' + b + '">'; }).join('') + '</datalist></div>' +
        '<div class="field"><label for="pnum">Account number</label><input id="pnum" inputmode="numeric" value="' + Q.esc(me.accountNumber || '') + '" placeholder="Digits only" autocomplete="off"></div>' +
        '<div class="field"><label for="pacct">Account name</label><input id="pacct" value="' + Q.esc(me.accountName || me.name) + '" autocomplete="off"></div>' +
        '<button class="btn btn-ink btn-block" type="submit">' + (me.bank ? 'Update payout details' : 'Save payout details') + '</button></form></div>';
    } else {
      body = '<div class="card mb-set"><form id="secForm" novalidate>' +
        '<div class="field"><label for="spw0">Current password</label><input id="spw0" type="password" autocomplete="current-password"></div>' +
        '<div class="field"><label for="spw1">New password</label><input id="spw1" type="password" autocomplete="new-password"><div class="hint">At least 8 characters, with a number.</div></div>' +
        '<div class="field"><label for="spw2">Confirm new password</label><input id="spw2" type="password" autocomplete="new-password"></div>' +
        '<button class="btn btn-ink btn-block" type="submit">Update password</button></form>' +
        '<div class="mb-tip">' + IC.shield + '<span>Forgot your current password? Log out and use <strong>Forgot password</strong> on the login page to reset it with an emailed code.</span></div></div>';
    }
    return tabs + body;
  }
  function wireSettings() {
    var pf = Q.$('#profForm');
    if (pf) pf.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = Q.$('#pname').value.trim(), phone = Q.$('#pphone').value.replace(/[^\d+]/g, '');
      if (name.length < 2) { Q.toast('Enter your full name.', 'err'); return; }
      if (phone && (phone.replace(/\D/g, '').length < 6 || phone.length > 20)) { Q.toast('Enter a valid phone number.', 'err'); return; }
      var btn = pf.querySelector('[type="submit"]'); btn.disabled = true;
      if (!Q.BACKEND) { Q.updateUser(u.id, { name: name }); btn.disabled = false; Q.toast('Profile saved'); draw(); return; }
      Q.updateProfileAsync({ name: name, phone: phone }).then(function (r) { btn.disabled = false; if (r.error) { Q.toast(r.error, 'err'); return; } Q.toast('Profile saved'); draw(); });
    });
    var pay = Q.$('#payForm');
    if (pay) pay.addEventListener('submit', function (e) {
      e.preventDefault();
      var bank = Q.$('#pbank').value.trim(), num = Q.$('#pnum').value.replace(/\s/g, ''), nm = Q.$('#pacct').value.trim();
      if (bank.length < 2) { Q.toast('Enter your bank or mobile money provider.', 'err'); return; }
      if (!/^\d{6,20}$/.test(num)) { Q.toast('The account number must be 6 to 20 digits.', 'err'); return; }
      if (nm.length < 2) { Q.toast('Enter the account name.', 'err'); return; }
      var btn = pay.querySelector('[type="submit"]'); btn.disabled = true;
      if (!Q.BACKEND) { btn.disabled = false; Q.toast('Payout details need the live database.', 'err'); return; }
      Q.updateProfileAsync({ bank: bank, accountNumber: num, accountName: nm }).then(function (r) { btn.disabled = false; if (r.error) { Q.toast(r.error, 'err'); return; } Q.toast('Payout details saved'); draw(); });
    });
    var sec = Q.$('#secForm');
    if (sec) sec.addEventListener('submit', function (e) {
      e.preventDefault();
      var c = Q.$('#spw0').value, n1 = Q.$('#spw1').value, n2 = Q.$('#spw2').value;
      if (!c) { Q.toast('Enter your current password.', 'err'); return; }
      if (n1.length < 8 || !/\d/.test(n1)) { Q.toast('Use at least 8 characters and include a number.', 'err'); return; }
      if (n1 !== n2) { Q.toast('The two new passwords do not match.', 'err'); return; }
      if (n1 === c) { Q.toast('Choose a password you have not used before.', 'err'); return; }
      if (!Q.BACKEND) { Q.toast('Password changes need the live database.', 'err'); return; }
      var btn = sec.querySelector('[type="submit"]'); btn.disabled = true;
      Q.changePasswordAsync(c, n1).then(function (r) {
        btn.disabled = false;
        if (r.error) { Q.toast(r.error, 'err'); return; }
        sec.reset();
        if (window.PayveyCelebrate) PayveyCelebrate({ title: 'Password updated', sub: 'Your account is more secure', ms: 2600 }); else Q.toast('Password updated');
      });
    });
  }

  /* ---------- draw ---------- */
  function draw() {
    head(); shell();
    var map = { home: homeTab, surveys: surveysTab, earnings: earningsTab, invite: inviteTab, reports: reportsTab, billing: billingTab, settings: settingsTab };
    Q.$('#panel').innerHTML = '<div class="pane">' + map[tab]() + '</div>';
    play(); wireSettings();
    var copy = Q.$('#copyLink');
    if (copy) copy.addEventListener('click', function () {
      var inp = Q.$('#refLink');
      var done = function () { Q.toast('Link copied'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(inp.value).then(done, function () { inp.select(); document.execCommand('copy'); done(); });
      else { inp.select(); document.execCommand('copy'); done(); }
    });
    var wb = Q.$('#wdBtn');
    if (wb) wb.addEventListener('click', function () {
      var me = data().me, det = { bankName: me.bank, accountName: me.accountName, accountNumber: me.accountNumber };
      wb.disabled = true;
      if (Q.BACKEND) {
        Q.requestPayoutAsync(det).then(function (r2) { wb.disabled = false; if (r2.error) { Q.toast(r2.error, 'err'); return; } Q.toast('Withdrawal requested'); draw(); });
        return;
      }
      var r = Q.requestPayout(u.id, det); wb.disabled = false;
      if (r.error) { Q.toast(r.error, 'err'); return; }
      Q.toast('Withdrawal requested'); draw();
    });
  }

  Q.$('#panel').addEventListener('click', function (e) {
    var f = e.target.closest('[data-f]');
    if (f) { filter = f.getAttribute('data-f'); Q.$$('.fchip').forEach(function (c) { c.classList.toggle('on', c === f); }); Q.$$('.sv-list .scard').forEach(function (c) { c.style.display = filter === 'all' || c.getAttribute('data-s') === filter ? '' : 'none'; }); return; }
    var g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(g.dataset.go, g.dataset.sub); }
  });
  window.addEventListener('hashchange', function () { var r = route(); tab = r.tab; sub = r.sub; draw(); window.scrollTo(0, 0); setMenu(false); });

  /* menu open / close */
  Q.$('#mbBurger').addEventListener('click', function () { setMenu(!document.body.classList.contains('mb-open')); });
  Q.$('#mbClose').addEventListener('click', function () { setMenu(false); });
  Q.$('#mbScrim').addEventListener('click', function () { setMenu(false); });
  Q.$('#mbDrawer').addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  if (mq.addEventListener) mq.addEventListener('change', function () { setMenu(false); });
  Q.$$('#admOut, #admOut2').forEach(function (b) { b.addEventListener('click', function () { Q.logout(); location.href = 'index.html'; }); });
  var curs = Q.curList(), cur = Q.currency();
  Q.$('#curSel').innerHTML = Object.keys(curs).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + curs[k].label + '</option>'; }).join('');
  Q.$('#curSel').addEventListener('change', function (e) { Q.setCurrency(e.target.value); location.reload(); });
  setMenu(false);
  draw();
})();
