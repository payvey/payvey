/* Forgot password: email -> 6-digit code + new password -> logged in. Works for members and for the admin. */
(function () {
  var params = new URLSearchParams(location.search), email = '', timer = null;
  var stepEmail = Q.$('#stepEmail'), stepReset = Q.$('#stepReset');
  function box(id, msg, type) { Q.$(id).innerHTML = msg ? '<div class="alert alert-' + type + '" role="alert">' + Q.esc(msg) + '</div>' : ''; }
  function err(name, msg) { var el = Q.$('[data-for="' + name + '"]'); if (el) el.textContent = msg || ''; }
  function busy(btn, on, text) { if (on) { btn.dataset.l = btn.textContent; btn.textContent = text; btn.disabled = true; } else { btn.textContent = btn.dataset.l || btn.textContent; btn.disabled = false; } }
  function countdown(sec) {
    var resend = Q.$('#resend'), cool = Q.$('#cool'); clearInterval(timer); resend.disabled = sec > 0;
    function tick() { if (sec <= 0) { clearInterval(timer); resend.disabled = false; cool.textContent = ''; return; } cool.textContent = '(wait ' + sec + 's)'; sec--; }
    tick(); timer = setInterval(tick, 1000);
  }
  function showReset() {
    stepEmail.hidden = true; stepReset.hidden = false;
    Q.$('#sentTo').innerHTML = 'If an account exists for <strong>' + Q.esc(email) + '</strong>, we sent it a 6-digit code. It can take a minute to arrive; check your spam folder too.';
    countdown(60); setTimeout(function () { Q.$('#code').focus(); }, 50);
  }
  function route(u) { return u.role === 'admin' ? 'admin.html' : (Q.activeSub(u) ? 'dashboard.html' : 'plans.html'); }

  if (!Q.BACKEND) { box('#formAlert', 'Password recovery needs the live database, which is not connected on this copy of the site.', 'err'); Q.$('#emailForm').hidden = true; return; }
  var pre = params.get('email'); if (pre) Q.$('#email').value = pre;

  Q.$('#emailForm').addEventListener('submit', function (e) {
    e.preventDefault(); err('email', ''); box('#formAlert', '');
    var v = Q.$('#email').value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { err('email', 'Enter a valid email address.'); return; }
    var btn = Q.$('#emailForm [type="submit"]'); busy(btn, true, 'Sending...');
    Q.recoverAsync(v).then(function (r) {
      busy(btn, false);
      if (r.error) { box('#formAlert', r.error, 'err'); return; }
      email = v; showReset();
    });
  });
  Q.$('#resend').addEventListener('click', function () {
    Q.$('#resend').disabled = true; box('#resetAlert', '');
    Q.recoverAsync(email).then(function (r) {
      if (r.error) { box('#resetAlert', r.error, 'err'); Q.$('#resend').disabled = false; return; }
      box('#resetAlert', 'A new code was sent to ' + email + '.', 'info'); countdown(60);
    });
  });
  Q.$('#code').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 6); });
  Q.$('#resetForm').addEventListener('submit', function (e) {
    e.preventDefault(); ['code', 'npw', 'npw2'].forEach(function (n) { err(n, ''); }); box('#resetAlert', '');
    var code = Q.$('#code').value.trim(), pw = Q.$('#npw').value, pw2 = Q.$('#npw2').value, bad = false;
    if (!/^\d{6}$/.test(code)) { err('code', 'Enter the 6 digits from the email.'); bad = true; }
    if (pw.length < 8 || !/\d/.test(pw)) { err('npw', 'Use at least 8 characters and include a number.'); bad = true; }
    if (pw !== pw2) { err('npw2', 'The two passwords do not match.'); bad = true; }
    if (bad) return;
    var btn = Q.$('#resetForm [type="submit"]'); busy(btn, true, 'Saving...');
    Q.resetAsync(email, code, pw).then(function (r) {
      busy(btn, false);
      if (r.error) { box('#resetAlert', r.error, 'err'); return; }
      var go = function () { location.replace(route(r.user)); };
      if (window.PayveyCelebrate) PayveyCelebrate({ title: 'Password updated', sub: 'You are signed in', done: go }); else go();
    });
  });
})();
