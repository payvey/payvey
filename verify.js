(function () {
  var params = new URLSearchParams(location.search), u = Q.user();
  if (Q.BACKEND) { backendFlow(); return; }
  if (!u) { location.replace('login.html'); return; }
  function go(user) {
    var next = params.get('next');
    if (next && /^[a-z]+\.html/.test(next)) { location.replace(next); return; }
    var plan = params.get('plan');
    location.replace(user.role === 'admin' ? 'admin.html' : !Q.activeSub(user) ? (plan ? 'checkout.html?plan=' + encodeURIComponent(plan) + '&cycle=monthly' : 'plans.html') : 'dashboard.html');
  }
  if (u.verified !== false) { go(u); return; }
  Q.$('#vemail').textContent = u.email;
  var alertBox = Q.$('#formAlert'), demo = Q.$('#demoMail'), cool = Q.$('#cool'), resend = Q.$('#resend'), timer = null;
  function msg(t, type) { alertBox.innerHTML = '<div class="alert alert-' + type + '" role="alert">' + Q.esc(t) + '</div>'; }
  function showDemo(code) {
    if (Q.MAIL_LIVE || !code) { demo.hidden = true; return; }
    demo.hidden = false;
    demo.innerHTML = '<strong>Demo mode.</strong> No email service is connected yet, so your code is shown here instead of your inbox: <b class="demo-code">' + Q.esc(code) + '</b>';
  }
  function countdown(sec) {
    clearInterval(timer); resend.disabled = sec > 0;
    function tick() { if (sec <= 0) { clearInterval(timer); resend.disabled = false; cool.textContent = ''; return; } cool.textContent = '(wait ' + sec + 's)'; sec--; }
    tick(); timer = setInterval(tick, 1000);
  }
  function current() { return Q.load().users.filter(function (x) { return x.id === u.id; })[0]; }
  var cur = current();
  if (cur && cur.vcode) { showDemo(cur.vcode.code); countdown(Math.max(0, 60 - Math.floor((Date.now() - cur.vcode.sent) / 1000))); }
  else { var r0 = Q.sendCode(u.id); if (r0 && r0.code) { showDemo(r0.code); countdown(60); } }
  window.addEventListener('payvey:mail', function (e) {
    if (e.detail && e.detail.ok) { msg('We emailed a 6-digit code to ' + u.email + '. It can take a minute to arrive; check your spam folder too.', 'info'); return; }
    msg('We could not send the email just now. Check that ' + u.email + ' is right, then tap "Send a new code" in a minute.', 'err');
  });
  resend.addEventListener('click', function () {
    var r = Q.sendCode(u.id);
    if (r && r.wait) { countdown(r.wait); return; }
    if (r) { showDemo(r.code); if (!Q.MAIL_LIVE) msg('A new code was sent to ' + u.email + '.', 'info'); countdown(60); }
  });
  Q.$('#verifyForm').addEventListener('submit', function (e) {
    e.preventDefault(); Q.$('[data-for="vcode"]').textContent = '';
    var v = Q.$('#vcode').value.trim();
    if (!/^\d{6}$/.test(v)) { Q.$('[data-for="vcode"]').textContent = 'Enter the 6 digits from the email.'; return; }
    var r = Q.verifyCode(u.id, v);
    if (r.error) { msg(r.error, 'err'); return; }
    var nu = Q.user();
    if (window.PayveyCelebrate) PayveyCelebrate({ title: 'Email verified', sub: 'Welcome to Payvey', done: function () { go(nu); } });
    else { msg('Email verified. Taking you to the next step...', 'info'); setTimeout(function () { go(nu); }, 700); }
  });
  Q.$('#vout').addEventListener('click', function () { Q.logout(); });

  /* Real accounts (Supabase): the code is emailed by Supabase and checked by Supabase. */
  function backendFlow() {
    var pend = Q.getPending();
    function go2(user) {
      var next = params.get('next');
      if (next && /^[a-z]+\.html/.test(next)) { location.replace(next); return; }
      var plan = params.get('plan');
      location.replace(user.role === 'admin' ? 'admin.html' : !Q.activeSub(user) ? (plan ? 'checkout.html?plan=' + encodeURIComponent(plan) + '&cycle=monthly' : 'plans.html') : 'dashboard.html');
    }
    if (u) { go2(u); return; }
    if (!pend || !pend.email) { location.replace('login.html'); return; }
    Q.$('#vemail').textContent = pend.email;
    var alertBox = Q.$('#formAlert'), cool = Q.$('#cool'), resend = Q.$('#resend'), timer = null;
    Q.$('#demoMail').hidden = true;
    function msg(t, type) { alertBox.innerHTML = '<div class="alert alert-' + type + '" role="alert">' + Q.esc(t) + '</div>'; }
    function countdown(sec) {
      clearInterval(timer); resend.disabled = sec > 0;
      function tick() { if (sec <= 0) { clearInterval(timer); resend.disabled = false; cool.textContent = ''; return; } cool.textContent = '(wait ' + sec + 's)'; sec--; }
      tick(); timer = setInterval(tick, 1000);
    }
    msg('We emailed a 6-digit code to ' + pend.email + '. It can take a minute to arrive; check your spam folder too.', 'info');
    countdown(Math.max(0, 60 - Math.floor((Date.now() - (pend.sent || 0)) / 1000)));
    resend.addEventListener('click', function () {
      resend.disabled = true;
      Q.resendAsync(pend.email).then(function (r) {
        if (r.error) { msg(r.error, 'err'); resend.disabled = false; return; }
        msg('A new code was sent to ' + pend.email + '.', 'info'); countdown(60);
      });
    });
    Q.$('#verifyForm').addEventListener('submit', function (e) {
      e.preventDefault(); Q.$('[data-for="vcode"]').textContent = '';
      var v = Q.$('#vcode').value.trim();
      if (!/^\d{6}$/.test(v)) { Q.$('[data-for="vcode"]').textContent = 'Enter the 6 digits from the email.'; return; }
      var btn = Q.$('#verifyForm [type="submit"]'), label = btn.textContent; btn.disabled = true; btn.textContent = 'Checking...';
      Q.verifyAsync(pend.email, v).then(function (r) {
        btn.disabled = false; btn.textContent = label;
        if (r.error) { msg(r.error, 'err'); return; }
        if (window.PayveyCelebrate) PayveyCelebrate({ title: 'Email verified', sub: 'Welcome to Payvey', done: function () { go2(r.user); } });
        else { msg('Email verified. Taking you to the next step...', 'info'); setTimeout(function () { go2(r.user); }, 700); }
      });
    });
    Q.$('#vout').addEventListener('click', function () { Q.logout(); });
  }
})();
