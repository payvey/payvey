(function () {
  var params = new URLSearchParams(location.search);
  var alertBox = Q.$('#formAlert');
  var forgotLink = Q.$('#forgotLink');
  if (forgotLink) forgotLink.addEventListener('click', function () { var em = (Q.$('#email') || {}).value; if (em) forgotLink.href = 'forgot.html?email=' + encodeURIComponent(em.trim()); });

  function route(u) {
    if (u.role === 'admin') return 'admin.html';
    if (u.verified === false) return 'verify.html' + location.search;
    var next = params.get('next');
    if (next && /^[a-z]+\.html/.test(next)) return next;
    var plan = params.get('plan');
    if (!Q.activeSub(u)) return plan ? 'checkout.html?plan=' + encodeURIComponent(plan) + '&cycle=monthly' : 'plans.html';
    return 'dashboard.html';
  }
  function showSuspended() {
    var msg = 'This account is suspended. Contact support to restore access.';
    if (window.PayveyFail) PayveyFail({ title: 'Account suspended', message: msg, email: Q.legal.email, subject: 'Suspended Payvey account' });
    else showAlert(msg, 'err');
  }
  function showAlert(msg, type) { alertBox.innerHTML = '<div class="alert alert-' + type + '" role="alert">' + Q.esc(msg) + '</div>'; }
  function fieldErr(name, msg) {
    var el = Q.$('[data-for="' + name + '"]'); if (el) el.textContent = msg || '';
    var input = Q.$('[name="' + name + '"]'); if (input) input.classList.toggle('bad', !!msg);
  }
  function clearErrs() { Q.$$('.err').forEach(function (e) { e.textContent = ''; }); Q.$$('input.bad').forEach(function (i) { i.classList.remove('bad'); }); alertBox.innerHTML = ''; }

  var existing = Q.user();
  if (existing && existing.status !== 'suspended') { location.replace(route(existing)); return; }

  /* Login */
  var login = Q.$('#loginForm');
  if (login) {
    if (params.get('suspended')) showSuspended();
    else if (params.get('admin')) showAlert('Log in with an admin account to open the dashboard.', 'info');
    else if (params.get('next')) showAlert('Log in to continue.', 'info');
    login.addEventListener('submit', function (e) {
      e.preventDefault(); clearErrs();
      var email = login.email.value, pw = login.password.value, bad = false;
      if (!/^\S+@\S+\.\S+$/.test(email)) { fieldErr('email', 'Enter a valid email address.'); bad = true; }
      if (!pw) { fieldErr('password', 'Enter your password.'); bad = true; }
      if (bad) return;
      if (!Q.BACKEND) {
        var r = Q.login(email, pw);
        if (r.error) { showAlert(r.error, 'err'); return; }
        location.href = route(r.user); return;
      }
      var btn = login.querySelector('[type="submit"]'), label = btn.textContent; btn.disabled = true; btn.textContent = 'Logging in...';
      Q.loginAsync(email, pw).then(function (r) {
        btn.disabled = false; btn.textContent = label;
        if (r.unverified) { location.href = 'verify.html' + location.search; return; }
        if (r.suspended) { showSuspended(); return; }
        if (r.error) { showAlert(r.error, 'err'); return; }
        location.href = route(r.user);
      });
    });
  }

  /* Signup */
  var signup = Q.$('#signupForm');
  if (signup) {
    var inviter = Q.pendingRef();
    if (inviter) showAlert('You were invited by ' + inviter.name.split(' ')[0] + '.', 'info');
    var meter = Q.$('#meter'), meterText = Q.$('#meterText');
    signup.password.addEventListener('input', function () {
      var v = signup.password.value, score = 0;
      if (v.length >= 8) score++; if (/[A-Z]/.test(v)) score++; if (/\d/.test(v)) score++; if (/[^A-Za-z0-9]/.test(v)) score++;
      var colors = ['#B3392F', '#B3392F', '#E3A72F', '#1E7B66', '#1E7B66'], labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'];
      meter.style.width = (v ? score * 25 : 0) + '%'; meter.style.background = colors[score];
      meterText.textContent = v ? labels[score] : 'Use at least 8 characters with a number.';
    });
    signup.addEventListener('submit', function (e) {
      e.preventDefault(); clearErrs();
      var name = Q.$('#name').value.trim(), email = Q.$('#email').value.trim(), pw = Q.$('#password').value, bad = false;
      if (name.length < 2) { fieldErr('name', 'Enter your full name.'); bad = true; }
      if (!/^\S+@\S+\.\S+$/.test(email)) { fieldErr('email', 'Enter a valid email address.'); bad = true; }
      if (pw.length < 8 || !/\d/.test(pw)) { fieldErr('password', 'Use at least 8 characters and include a number.'); bad = true; }
      if (!Q.$('#terms').checked) { var t = Q.$('[data-for="terms"]'); t.textContent = 'Accept the terms to continue.'; bad = true; }
      if (bad) return;
      if (!Q.BACKEND) {
        var r = Q.signup({ name: name, email: email, password: pw });
        if (r.error) { fieldErr('email', r.error); return; }
        location.href = route(r.user); return;
      }
      var btn = signup.querySelector('[type="submit"]'), label = btn.textContent; btn.disabled = true; btn.textContent = 'Creating your account...';
      Q.signupAsync({ name: name, email: email, password: pw }).then(function (r) {
        btn.disabled = false; btn.textContent = label;
        if (r.error) { if (/already exists/i.test(r.error)) fieldErr('email', r.error); else showAlert(r.error, 'err'); return; }
        if (r.pending) { location.href = 'verify.html' + location.search; return; }
        location.href = route(r.user);
      });
    });
  }
})();
