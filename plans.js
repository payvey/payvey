(function () {
  var u = Q.requireUser(); if (!u) return;
  if (u.role === 'admin') { location.replace('admin.html'); return; }
  Q.shellInit(u);

  var db = Q.load(), cycle = 'monthly';
  var sub = Q.activeSub(u);
  if (sub) Q.$('#backDash').hidden = false;
  Q.$('#save').textContent = 'Save ' + db.settings.yearlyDiscount + '%';

  if (!sub) {
    Q.$('#notice').innerHTML = '<div class="alert alert-info">Welcome, ' + Q.esc(u.name.split(' ')[0]) + '. Choose a plan to unlock the survey library.</div>';
  }

  function render() {
    Q.$$('#cycle button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.c === cycle)); });
    Q.$('#planGrid').innerHTML = db.plans.map(function (p) {
      var current = sub && sub.planId === p.id && sub.cycle === cycle;
      return Q.planCard(p, cycle, 'checkout.html?plan=' + p.id + '&cycle=' + cycle, sub ? 'Switch to ' + p.name : 'Choose ' + p.name, current);
    }).join('');
  }
  Q.$('#cycle').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    cycle = b.dataset.c; render();
  });
  render();
})();
