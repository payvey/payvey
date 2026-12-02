/* Checkout (demo mode)
 * The form validates the card like a real checkout, but no money moves.
 * To take real payments, replace processPayment() with a call to your server,
 * which creates the charge with Paystack, Flutterwave or Stripe, then call
 * Q.pay() with the result. Never send raw card numbers to your own database.
 */
(function () {
  var u = Q.requireUser(); if (!u) return;
  if (u.role === 'admin') { location.replace('admin.html'); return; }
  Q.shellInit(u);

  var params = new URLSearchParams(location.search);
  var db = Q.load();
  var plan = db.plans.filter(function (p) { return p.id === params.get('plan'); })[0];
  if (!plan) { location.replace('plans.html'); return; }
  var cycle = params.get('cycle') === 'yearly' ? 'yearly' : 'monthly';
  var app = Q.$('#app');

  function luhn(num) {
    var sum = 0, dbl = false;
    for (var i = num.length - 1; i >= 0; i--) {
      var d = +num[i]; if (dbl) { d *= 2; if (d > 9) d -= 9; } sum += d; dbl = !dbl;
    }
    return sum % 10 === 0;
  }
  function brandOf(n) {
    if (/^4/.test(n)) return 'Visa';
    if (/^(5[1-5]|2[2-7])/.test(n)) return 'Mastercard';
    if (/^3[47]/.test(n)) return 'Amex';
    if (/^(506|650)/.test(n)) return 'Verve';
    return 'Card';
  }
  function setErr(name, msg) {
    var el = Q.$('[data-for="' + name + '"]'); if (el) el.textContent = msg || '';
    var i = Q.$('[name="' + name + '"]'); if (i) i.classList.toggle('bad', !!msg);
  }

  function psNote() {
    var cur0 = (db.settings.paystackCurrencies || ['NGN'])[0], total0 = Q.price(plan, cycle, db.settings.yearlyDiscount);
    var local = Q.convert(total0, cur0, true, db.settings.rates);
    return '<div class="alert alert-info" role="note" style="margin:6px 0 14px">You will pay about <strong>' + Q.fmtIn(local, cur0) + '</strong> securely with Paystack. You can use a card, a bank transfer or USSD. Your card details go to Paystack and are never seen or stored by Payvey.</div>';
  }
  function draw() {
    var total = Q.price(plan, cycle, db.settings.yearlyDiscount);
    var monthly = plan.price * 12, saved = monthly - total;
    var quotaText = plan.surveys < 0 ? 'Unlimited surveys' : plan.surveys + ' surveys each month';
    app.innerHTML =
      '<header class="adm-top"><div><h1>Complete your payment</h1>' +
      '<p>One last step before your first survey. You can switch plans from your dashboard at any time.</p></div></header>' +
      '<div class="co-grid">' +
      '<form class="card" id="payForm" novalidate>' +
        '<div class="cyc" role="radiogroup" aria-label="Billing period">' +
          '<label><input type="radio" name="cycle" value="monthly"' + (cycle === 'monthly' ? ' checked' : '') + '><strong>Monthly</strong>' + Q.fmt(plan.price) + ' per month</label>' +
          '<label><input type="radio" name="cycle" value="yearly"' + (cycle === 'yearly' ? ' checked' : '') + '><strong>Yearly</strong>' + Q.fmt(Q.price(plan, 'yearly', db.settings.yearlyDiscount)) + ' per year</label>' +
        '</div>' +
        '<div id="payAlert"></div>' +
        (Q.BACKEND ? psNote() : '' +
        '<div class="field"><label for="cname">Name on card</label><input id="cname" name="cname" autocomplete="cc-name" value="' + Q.esc(u.name) + '"><div class="err" data-for="cname"></div></div>' +
        '<div class="field"><label for="cnum">Card number</label><input id="cnum" name="cnum" inputmode="numeric" autocomplete="cc-number" placeholder="1234 5678 9012 3456" maxlength="23"><div class="err" data-for="cnum"></div></div>' +
        '<div class="row">' +
          '<div class="field"><label for="cexp">Expiry date</label><input id="cexp" name="cexp" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/YY" maxlength="5"><div class="err" data-for="cexp"></div></div>' +
          '<div class="field"><label for="ccvc">Security code</label><input id="ccvc" name="ccvc" inputmode="numeric" autocomplete="cc-csc" placeholder="123" maxlength="4"><div class="err" data-for="ccvc"></div></div>' +
        '</div>' +
        '<p class="hint muted" style="font-size:.85rem">Demo mode: use 4242 4242 4242 4242, any future date and any 3 digits. Use 4000 0000 0000 0002 to see a declined card.</p>') +
        '<label class="check" style="margin:14px 0"><input type="checkbox" id="agree"><span>I have read and agree to the <a href="terms.html" target="_blank" rel="noopener">Terms of Service</a> and the <a href="refunds.html" target="_blank" rel="noopener">Refund Policy</a>. This plan does not renew automatically.</span></label>' +
        '<button class="btn btn-ink btn-lg btn-block" type="submit" id="payBtn">Pay ' + Q.fmt(total) + '</button>' +
        '<div class="secure">Your full card number is never stored. Only the brand and last four digits are kept.</div>' +
      '</form>' +
      '<aside class="card sum"><h3>Order summary</h3>' +
        '<div class="sum-row"><span>' + Q.esc(plan.name) + ' plan</span><span>' + (cycle === 'yearly' ? 'Yearly' : 'Monthly') + '</span></div>' +
        '<div class="sum-row"><span>Includes</span><span>' + quotaText + '</span></div>' +
        (cycle === 'yearly' ? '<div class="sum-row"><span>Yearly saving</span><span style="color:var(--green);font-weight:700">' + Q.fmt(saved) + '</span></div>' : '') +
        '<div class="sum-row total"><span>Total today</span><span>' + Q.fmt(total) + '</span></div>' +
        '<p class="muted" style="font-size:.85rem;margin:14px 0 0">Prices are shown in ' + Q.currency() + ' for your location. Change it from the currency menu at the top of the page.</p><p class="muted" style="font-size:.85rem;margin:8px 0 0">Access starts immediately and lasts ' + (cycle === 'yearly' ? '12 months' : '30 days') + '.</p>' +
      '</aside></div>';
    bind();
  }

  function bind() {
    var form = Q.$('#payForm');
    form.addEventListener('change', function (e) {
      if (e.target.name === 'cycle') { cycle = e.target.value; history.replaceState(null, '', 'checkout.html?plan=' + plan.id + '&cycle=' + cycle); draw(); }
    });
    if (form.cnum) {
      form.cnum.addEventListener('input', function () {
        var d = form.cnum.value.replace(/\D/g, '').slice(0, 19);
        form.cnum.value = d.replace(/(.{4})/g, '$1 ').trim();
      });
      form.cexp.addEventListener('input', function () {
        var d = form.cexp.value.replace(/\D/g, '').slice(0, 4);
        form.cexp.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
      });
      form.ccvc.addEventListener('input', function () { form.ccvc.value = form.ccvc.value.replace(/\D/g, '').slice(0, 4); });
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); submit(form); });
  }

  function validate(form) {
    var ok = true, num = form.cnum.value.replace(/\s/g, '');
    ['cname', 'cnum', 'cexp', 'ccvc'].forEach(function (n) { setErr(n, ''); });
    if (form.cname.value.trim().length < 2) { setErr('cname', 'Enter the name on the card.'); ok = false; }
    if (num.length < 13 || !luhn(num)) { setErr('cnum', 'Enter a valid card number.'); ok = false; }
    var m = /^(\d{2})\/(\d{2})$/.exec(form.cexp.value);
    if (!m || +m[1] < 1 || +m[1] > 12) { setErr('cexp', 'Use the format MM/YY.'); ok = false; }
    else {
      var exp = new Date(2000 + +m[2], +m[1], 1);
      if (exp <= new Date()) { setErr('cexp', 'This card has expired.'); ok = false; }
    }
    if (!/^\d{3,4}$/.test(form.ccvc.value)) { setErr('ccvc', 'Enter the 3 or 4 digit code.'); ok = false; }
    return ok ? num : null;
  }

  // BACKEND: replace this with a real charge request.
  function processPayment(num) {
    return new Promise(function (resolve) {
      setTimeout(function () {
        if (num === '4000000000000002') resolve({ error: 'Your card was declined. Try a different card.' });
        else resolve({ ok: true, brand: brandOf(num), last4: num.slice(-4) });
      }, 1600);
    });
  }

  function submit(form) {
    if (!Q.$('#agree').checked) { Q.$('#payAlert').innerHTML = '<div class="alert alert-err" role="alert">Please accept the Terms of Service and Refund Policy to continue.</div>'; return; }
    if (Q.BACKEND) { payBackend(); return; }
    var num = validate(form); if (!num) return;
    var btn = Q.$('#payBtn'); btn.disabled = true; btn.textContent = 'Processing payment...';
    Q.$('#payAlert').innerHTML = '';
    processPayment(num).then(function (r) {
      if (r.error) {
        btn.disabled = false; btn.textContent = 'Pay ' + Q.fmt(Q.price(plan, cycle, db.settings.yearlyDiscount));
        Q.$('#payAlert').innerHTML = '<div class="alert alert-err" role="alert">' + Q.esc(r.error) + '</div>';
        return;
      }
      var pay = Q.pay({ userId: u.id, planId: plan.id, cycle: cycle, brand: r.brand, last4: r.last4 });
      done(pay);
    });
  }


  /* Real payment with Paystack: the server sets the price and confirms the payment; the card is entered in Paystack's own window. */
  function loadPaystack() {
    return new Promise(function (res, rej) {
      if (window.PaystackPop) return res();
      var el = document.createElement('script'); el.src = 'https://js.paystack.co/v2/inline.js'; el.onload = res; el.onerror = function () { rej(new Error('load')); }; document.head.appendChild(el);
    });
  }
  function payBackend() {
    var btn = Q.$('#payBtn'), label = btn.textContent; btn.disabled = true; btn.textContent = 'Opening Paystack...';
    function fail(m) { btn.disabled = false; btn.textContent = label; Q.$('#payAlert').innerHTML = '<div class="alert alert-err" role="alert">' + Q.esc(m) + '</div>'; }
    function confirmPay(ref, init, tries) {
      Q.paystackVerify(ref).then(function (v) {
        if (v.ok) {
          Q.hydrate().then(function () {
            var pay = Q.load().payments.filter(function (x) { return x.receipt === v.receipt; })[0] ||
              { planName: plan.name, receipt: v.receipt || '', localAmount: init.amount, currency: init.currency, brand: 'Paystack', last4: '' };
            done(pay);
          });
          return;
        }
        if (v.pending && tries < 6) { setTimeout(function () { confirmPay(ref, init, tries + 1); }, 2500); return; }
        fail((v.error || 'We could not confirm the payment yet.') + ' If you were charged, your plan starts automatically within a few minutes.');
      });
    }
    Q.paystackInit(plan.id, cycle).then(function (init) {
      if (init.error) { fail(init.error); return; }
      loadPaystack().then(function () {
        new window.PaystackPop().resumeTransaction(init.access_code, {
          onSuccess: function (tx) { btn.textContent = 'Confirming payment...'; confirmPay((tx && tx.reference) || init.reference, init, 0); },
          onCancel: function () { fail('Payment was cancelled. You have not been charged.'); },
          onError: function (e) { fail((e && e.message) || 'Paystack could not process this payment.'); }
        });
      }, function () { location.href = init.authorization_url; });
    });
  }

  function done(pay) {
    var show = function () { showDone(pay); };
    if (window.PayveyCelebrate) PayveyCelebrate({ title: 'Payment successful', sub: 'Your ' + pay.planName + ' plan is now active', done: show }); else show();
  }
  function showDone(pay) {
    app.innerHTML =
      '<div class="card success" style="max-width:560px;margin:0 auto">' +
      '<div class="ok" aria-hidden="true"></div>' +
      '<h1 style="font-size:2.2rem">Payment received</h1>' +
      '<p class="muted">Your ' + Q.esc(pay.planName) + ' plan is active. Receipt ' + Q.esc(pay.receipt) + ' for ' + Q.fmtIn(pay.localAmount, pay.currency) + (pay.last4 ? ', paid with ' + Q.esc(pay.brand) + ' ending ' + Q.esc(pay.last4) : ', paid with Paystack') + '.</p>' +
      '<a class="btn btn-ink btn-lg" href="dashboard.html">Start your first survey</a></div>';
    window.scrollTo(0, 0);
  }

  draw();
})();
