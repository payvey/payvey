/* Payvey core
 * Demo backend that keeps everything in the browser's localStorage so the whole
 * site works with no server. For a live launch, replace the functions marked
 * "BACKEND" with calls to a real API (accounts, payments, database).
 */
(function () {
  'use strict';
  var DB_KEY = 'quorum_db_v1';
  var SESSION_KEY = 'quorum_session_v1';
  var DAY = 86400000;
  var Q = (window.Q = {});
  // Brand shield drawn inline so it never depends on an image file loading.
  Q.mark = '<svg class="brand-mark" viewBox="860 460 663 832" width="26" height="32" aria-hidden="true"><path d="M1189 465 L1110 513 L1037 547 L970 570 L921 582 L866 591 L865 773 L866 849 L877 917 L890 959 L901 990 L939 1065 L971 1112 L998 1144 L1044 1189 L1100 1234 L1149 1265 L1190 1286 L1203 1282 L1248 1257 L1296 1225 L1323 1203 L1355 1174 L1384 1144 L1408 1115 L1442 1066 L1468 1017 L1486 976 L1497 946 L1508 906 L1515 860 L1518 828 L1518 608 L1517 591 L1444 578 L1393 564 L1355 551 L1272 513 L1194 465Z" fill="#226BE8"/><circle cx="1191" cy="876" r="222.4" fill="none" stroke="#ADD3FE" stroke-width="41.3"/><path d="M1061 892L1109 842L1160 893L1281 779L1327 824L1159 990Z" fill="#fff"/></svg>';
  Q.DAY = DAY;
  /* LEGAL DETAILS: fill these in before you go live. They appear on the Terms, Privacy and Refund pages and in the footer.
     Anything still in [square brackets] shows as a highlighted draft on those pages. */
  Q.legal = {
    brand: 'Payvey',
    company: 'Payvey',
    address: 'Oslo Island Estate, 128B Remi Olowude Street, Lekki Phase 1, Lagos State 106104, Nigeria',
    email: 'payvay.org@gmail.com',
    law: 'the Federal Republic of Nigeria',
    courts: 'Lagos State, Nigeria',
    updated: '31 October 2026',
    refundDays: '7',
    payoutDays: '5'
  };
  var REF_KEY = 'quorumx_ref';
  var CUR_KEY = 'quorumx_cur';
  var DEFAULT_RATES = { NGN: 1500, GHS: 14, KES: 130, ZAR: 18, GBP: 0.78, EUR: 0.92 };
  var CUR = {
    USD: { loc: 'en-US', step: 0.01, label: 'USD $' },
    NGN: { loc: 'en-NG', step: 100, label: 'NGN \u20A6' },
    GHS: { loc: 'en-GH', step: 5, label: 'GHS \u20B5' },
    KES: { loc: 'en-KE', step: 50, label: 'KES KSh' },
    ZAR: { loc: 'en-ZA', step: 5, label: 'ZAR R' },
    GBP: { loc: 'en-GB', step: 1, label: 'GBP \u00A3' },
    EUR: { loc: 'en-IE', step: 1, label: 'EUR \u20AC' }
  };
  Q.CURRENCIES = CUR;
  // Remember an invite code from ?ref=CODE so it survives until the visitor signs up.
  try { var rc = new URLSearchParams(location.search).get('ref'); if (rc) localStorage.setItem(REF_KEY, rc.trim().toUpperCase()); } catch (e) { /* ignore */ }

  /* ---------- helpers ---------- */
  Q.uid = function (p) { return (p || 'id') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3); };
  Q.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  Q.money = function (n) {
    n = Number(n) || 0;
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  };
  Q.date = function (t) { return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
  Q.shortDate = function (t) { return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  Q.$ = function (s, el) { return (el || document).querySelector(s); };
  Q.$$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  // Simple non-cryptographic hash. BACKEND: use bcrypt/argon2 on the server.
  Q.hash = function (str) {
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0, ch; i < str.length; i++) {
      ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  };

  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- seed data ---------- */
  function defaultPlans() {
    return [
      { id: 'starter', name: 'Starter', price: 9, surveys: 3, popular: false,
        desc: 'For trying the library and reading your first reports.',
        features: ['3 surveys each month', 'Personal comparison report', 'Email support'] },
      { id: 'pro', name: 'Pro', price: 24, surveys: 15, popular: true,
        desc: 'For regular members who want the full picture.',
        features: ['15 surveys each month', 'Personal comparison report', 'Early access to new surveys', 'Priority support'] },
      { id: 'elite', name: 'Elite', price: 49, surveys: -1, popular: false,
        desc: 'Unlimited access for heavy contributors.',
        features: ['Unlimited surveys', 'Personal comparison report', 'Early access to new surveys', 'Downloadable result summaries', 'Dedicated support'] }
    ];
  }
  function defaultSurveys() {
    var rate = function (id, text) { return { id: id, type: 'rating', text: text, options: [] }; };
    return [
      { id: 'sv_shop', title: 'Online shopping in 2026', category: 'Consumer', minutes: 5, status: 'published',
        desc: 'How people choose, pay and decide when they buy from small online stores.',
        questions: [
          { id: 'q1', type: 'single', text: 'How often do you shop online?', options: ['Daily', 'Weekly', 'Monthly', 'Rarely'] },
          { id: 'q2', type: 'multi', text: 'Which payment methods do you use?', options: ['Debit or credit card', 'Mobile wallet', 'Bank transfer', 'Buy now, pay later', 'Cash on delivery'] },
          rate('q3', 'How much do you trust small online stores?'),
          { id: 'q4', type: 'single', text: 'What most often makes you abandon a cart?', options: ['Shipping cost', 'Slow delivery estimate', 'Forced account creation', 'Doubts about the seller', 'Found it cheaper elsewhere'] },
          { id: 'q5', type: 'text', text: 'What would make you buy from a store you have never heard of?', options: [] }
        ] },
      { id: 'sv_work', title: 'Remote work and focus', category: 'Workplace', minutes: 4, status: 'published',
        desc: 'Where people work, what breaks their concentration and what helps.',
        questions: [
          { id: 'q1', type: 'single', text: 'Where do you do most of your work?', options: ['Home', 'Office', 'Co-working space', 'A mix of places'] },
          rate('q2', 'How focused do you feel on a typical workday?'),
          { id: 'q3', type: 'multi', text: 'What breaks your focus most?', options: ['Messages', 'Meetings', 'Noise', 'Social media', 'Household tasks'] },
          { id: 'q4', type: 'text', text: 'Which single change would improve your workday?', options: [] }
        ] },
      { id: 'sv_ai', title: 'AI tools in everyday life', category: 'Technology', minutes: 5, status: 'published',
        desc: 'How often people use AI assistants, for what, and how far they trust them.',
        questions: [
          { id: 'q1', type: 'single', text: 'How often do you use an AI assistant?', options: ['Several times a day', 'Daily', 'Weekly', 'Never'] },
          { id: 'q2', type: 'multi', text: 'What do you use it for?', options: ['Writing', 'Research', 'Coding', 'Learning', 'Planning', 'Images'] },
          rate('q3', 'How much do you trust its answers?'),
          { id: 'q4', type: 'single', text: 'Which concern matters most to you?', options: ['Accuracy', 'Privacy', 'Jobs', 'Misuse', 'None of these'] }
        ] },
      { id: 'sv_sleep', title: 'Sleep and energy', category: 'Wellbeing', minutes: 3, status: 'published',
        desc: 'Sleep habits and what actually helps people wake up rested.',
        questions: [
          { id: 'q1', type: 'single', text: 'How many hours do you sleep on a typical night?', options: ['Under 5', '5 to 6', '7 to 8', 'Over 8'] },
          rate('q2', 'How rested do you feel when you wake up?'),
          { id: 'q3', type: 'multi', text: 'What helps you sleep better?', options: ['A fixed bedtime', 'No screens before bed', 'Exercise', 'Reading', 'A quiet room'] }
        ] },
      { id: 'sv_code', title: 'Learning to code', category: 'Education', minutes: 4, status: 'draft',
        desc: 'What helps beginners stick with programming past the first month.',
        questions: [
          { id: 'q1', type: 'single', text: 'How do you prefer to learn?', options: ['Video courses', 'Books', 'Building projects', 'With a teacher'] },
          { id: 'q2', type: 'text', text: 'What nearly made you quit?', options: [] }
        ] }
    ];
  }
  function randomAnswer(q, R) {
    if (q.type === 'single') {
      var w = q.options.map(function () { return R() + 0.15; });
      var top = w.indexOf(Math.max.apply(null, w));
      return top;
    }
    if (q.type === 'multi') {
      var picks = [];
      q.options.forEach(function (o, i) { if (R() < 0.42) picks.push(i); });
      if (!picks.length) picks.push(Math.floor(R() * q.options.length));
      return picks;
    }
    if (q.type === 'rating') return Math.min(5, Math.max(1, Math.round(2.4 + R() * 3)));
    var pool = ['Clear return policy', 'Honest reviews and fast delivery', 'A recommendation from a friend', 'Fewer notifications', 'Quiet hours at work', 'Shorter meetings', 'A clear path to a first project', 'Someone to ask questions'];
    return pool[Math.floor(R() * pool.length)];
  }
  function seed() {
    var R = rng(2026), now = Date.now(), disc = 20;
    var db = { plans: defaultPlans(), surveys: defaultSurveys(), users: [], responses: [], payments: [], settings: { yearlyDiscount: disc, rates: JSON.parse(JSON.stringify(DEFAULT_RATES)), refRate: 10, refHoldDays: 7, minPayout: 10 }, referrals: [], payouts: [] };
    db.users.push({ id: 'usr_admin', name: 'Payvey Admin', email: 'admin@quorum.app', pass: Q.hash('Admin@123'), role: 'admin', status: 'active', created: now - 40 * DAY, sub: null });
    var names = ['Amara Okafor', 'Daniel Mensah', 'Sofia Alvarez', 'Liam Carter', 'Chidi Nwosu', 'Hannah Brooks', 'Tunde Bello', 'Maya Patel', 'Ethan Walker', 'Ngozi Eze',
      'Isabella Rossi', 'Kwame Asante', 'Olivia Grant', 'Yusuf Danjuma', 'Grace Adeyemi', 'Noah Fischer', 'Zainab Musa', 'Lucas Moreau', 'Ada Obi', 'Chloe Bennett',
      'Emeka Obi', 'Priya Nair', 'Samuel Boateng', 'Layla Hassan'];
    var published = db.surveys.filter(function (s) { return s.status === 'published'; });
    names.forEach(function (nm, i) {
      var created = now - Math.floor((0.03 + R() * 0.97) * 30 * DAY);
      var u = { id: 'usr_demo' + i, name: nm, email: nm.toLowerCase().replace(' ', '.') + '@example.com', pass: Q.hash('demo1234'), role: 'member', status: R() < 0.06 ? 'suspended' : 'active', created: created, sub: null, demo: true };
      db.users.push(u);
      if (R() < 0.85) {
        var r = R(), pid = r < 0.45 ? 'starter' : r < 0.85 ? 'pro' : 'elite';
        var plan = db.plans.filter(function (p) { return p.id === pid; })[0];
        var cycle = R() < 0.75 ? 'monthly' : 'yearly';
        var at = Math.min(now - 60000, created + 1200000 + R() * 10000000);
        u.sub = { planId: pid, cycle: cycle, start: at, end: at + (cycle === 'yearly' ? 365 : 30) * DAY, used: 0 };
        var pcur = R() < 0.4 ? 'NGN' : 'USD';
        db.payments.push({ id: Q.uid('pay'), receipt: 'QR-' + (10000 + Math.floor(R() * 89999)), userId: u.id, planId: pid, planName: plan.name, cycle: cycle, amount: Q.price(plan, cycle, disc), at: at, status: 'paid', brand: 'Visa', last4: String(1000 + Math.floor(R() * 8999)), currency: pcur, localAmount: Q.convert(Q.price(plan, cycle, disc), pcur, true, db.settings.rates) });
        var quota = plan.surveys < 0 ? 4 : plan.surveys;
        var n = Math.min(quota, published.length, Math.floor(R() * 4) + 1);
        published.slice().sort(function () { return R() - 0.5; }).slice(0, n).forEach(function (s) {
          var ans = {};
          s.questions.forEach(function (q) { ans[q.id] = randomAnswer(q, R); });
          db.responses.push({ id: Q.uid('res'), surveyId: s.id, userId: u.id, at: at + R() * (now - at), answers: ans });
        });
        u.sub.used = n;
      }
    });
    // a few demo invites so the referral screens are not empty
    var subbed = db.users.filter(function (x) { return x.demo && x.sub; });
    var referrers = subbed.slice(0, 4);
    subbed.slice(4).forEach(function (x) {
      if (R() > 0.55) return;
      var rf = referrers[Math.floor(R() * referrers.length)];
      var pay = db.payments.filter(function (pp) { return pp.userId === x.id; })[0];
      if (!rf || !pay || rf.created >= x.created || rf.sub.start > pay.at) return;
      x.referredBy = rf.id;
      db.referrals.push({ id: Q.uid('ref'), referrerId: rf.id, refereeId: x.id, paymentId: pay.id, amount: Math.round(pay.amount * db.settings.refRate) / 100, status: 'pending', at: pay.at, availableAt: pay.at + db.settings.refHoldDays * DAY });
    });
    return db;
  }

  /* ---------- storage ---------- */
  function normalize(db) {
    db.referrals = db.referrals || []; db.payouts = db.payouts || []; db.rewards = db.rewards || [];
    var st = (db.settings = db.settings || {});
    if (st.yearlyDiscount == null) st.yearlyDiscount = 20;
    if (st.refRate == null) st.refRate = 10;
    if (st.refHoldDays == null) st.refHoldDays = 7;
    if (st.minPayout == null) st.minPayout = 10;
    if (st.surveyReward == null) st.surveyReward = 0.5;
    db.users.forEach(function (u) { if (u.id === 'usr_admin' && /^Quorum/.test(u.name)) u.name = 'Payvey Admin'; });
    st.rates = st.rates || {};
    Object.keys(DEFAULT_RATES).forEach(function (k) { if (!st.rates[k]) st.rates[k] = DEFAULT_RATES[k]; });
    return db;
  }
  Q.load = function () {
    var raw = null;
    try { raw = localStorage.getItem(DB_KEY); } catch (e) { /* storage blocked */ }
    if (raw) { try { return normalize(JSON.parse(raw)); } catch (e) { /* fall through */ } }
    var db = seed();
    Q.save(db);
    return db;
  };
  Q.save = function (db) { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) { /* ignore */ } };
  Q.resetDemo = function () { localStorage.removeItem(DB_KEY); Q.load(); };

  /* ---------- plans & pricing ---------- */
  Q.price = function (plan, cycle, disc) {
    if (cycle !== 'yearly') return plan.price;
    var d = disc == null ? Q.load().settings.yearlyDiscount : disc;
    return Math.round(plan.price * 12 * (1 - d / 100));
  };
  Q.plan = function (id) { return Q.load().plans.filter(function (p) { return p.id === id; })[0]; };

  /* ---------- auth (BACKEND) ---------- */
  Q.user = function () {
    var id; try { id = localStorage.getItem(SESSION_KEY); } catch (e) { return null; }
    if (!id) return null;
    return Q.load().users.filter(function (u) { return u.id === id; })[0] || null;
  };
  Q.signup = function (o) {
    var db = Q.load(), email = o.email.trim().toLowerCase();
    if (db.users.some(function (u) { return u.email === email; })) return { error: 'An account with this email already exists. Log in instead.' };
    var u = { id: Q.uid('usr'), name: o.name.trim(), email: email, pass: Q.hash(o.password), role: 'member', status: 'active', created: Date.now(), sub: null, verified: false, agreed: { at: Date.now(), v: Q.legal.updated } };
    var code = null; try { code = localStorage.getItem(REF_KEY); } catch (e) { /* ignore */ }
    if (code) {
      var inviter = db.users.filter(function (x) { return x.refCode === code && x.role === 'member'; })[0];
      if (inviter) u.referredBy = inviter.id;
    }
    db.users.push(u); Q.save(db);
    try { localStorage.removeItem(REF_KEY); } catch (e) { /* ignore */ }
    localStorage.setItem(SESSION_KEY, u.id);
    if (!Q.MAIL_LIVE) Q.sendCode(u.id);   // with real email the verify page sends it, so it can report a failed send
    return { user: u };
  };
  Q.login = function (email, password) {
    var db = Q.load(); email = email.trim().toLowerCase();
    var u = db.users.filter(function (x) { return x.email === email; })[0];
    if (!u || u.pass !== Q.hash(password)) return { error: 'Email or password is incorrect.' };
    if (u.status === 'suspended') return { error: 'This account is suspended. Contact support to restore access.' };
    localStorage.setItem(SESSION_KEY, u.id);
    return { user: u };
  };
  /* ---------- email verification ----------
     BACKEND: your server should create the code, email it, and check it. Until then the code is shown on the verify page (demo). */
  /* To send real emails: host server/mail-server.js (see README, "Real verification emails") and put its address here,
     for example 'https://payvey-mail.onrender.com'. While this is empty the site stays in demo mode and shows the code on the verify page. */
  /* Backend (Supabase). These two values are safe to publish; the database security rules protect the data. */
  Q.SUPABASE_URL = 'https://qqyajyjfuldjywaffmze.supabase.co';
  Q.SUPABASE_KEY = 'sb_publishable_HURNoszcWs7iO75pIVzhog_pfgqC2Cv';
  Q.MAIL_URL = '';
  Q.MAIL_LIVE = !!Q.MAIL_URL;
  Q.mailCode = function (u, code) {
    function done(ok, status) { try { window.dispatchEvent(new CustomEvent('payvey:mail', { detail: { ok: ok, status: status } })); } catch (e) { /* ignore */ } }
    if (typeof fetch !== 'function') { done(false, 0); return; }
    fetch(Q.MAIL_URL.replace(/\/+$/, '') + '/send-code', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: u.email, name: u.name, code: code }) })
      .then(function (r) { done(r.ok, r.status); }).catch(function () { done(false, 0); });
  };
  Q.sendCode = function (userId) {
    var db = Q.load(), u = db.users.filter(function (x) { return x.id === userId; })[0]; if (!u) return null;
    if (u.vcode && Date.now() - u.vcode.sent < 60000) return { wait: Math.ceil((60000 - (Date.now() - u.vcode.sent)) / 1000) };
    var n = 0;
    try { var a = new Uint32Array(1); crypto.getRandomValues(a); n = a[0]; } catch (e) { n = Math.floor(Math.random() * 4294967295); }
    var code = String(100000 + (n % 900000));
    u.vcode = { code: code, exp: Date.now() + 600000, tries: 0, sent: Date.now() };
    Q.save(db);
    if (Q.MAIL_LIVE) Q.mailCode(u, code);
    return { code: code };
  };
  Q.verifyCode = function (userId, input) {
    var db = Q.load(), u = db.users.filter(function (x) { return x.id === userId; })[0];
    if (!u || !u.vcode) return { error: 'Request a new code.' };
    if (Date.now() > u.vcode.exp) return { error: 'That code has expired. Request a new one.' };
    if (u.vcode.tries >= 5) return { error: 'Too many wrong tries. Request a new code.' };
    if (String(input).trim() !== u.vcode.code) { u.vcode.tries++; Q.save(db); return { error: 'That code is not right. ' + (5 - u.vcode.tries) + ' tries left.' }; }
    u.verified = true; delete u.vcode; Q.save(db); return { ok: true };
  };
  Q.logout = function () { try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ } };
  Q.updateUser = function (id, patch) {
    var db = Q.load(), u = db.users.filter(function (x) { return x.id === id; })[0];
    if (!u) return null;
    Object.keys(patch).forEach(function (k) { u[k] = patch[k]; });
    Q.save(db); return u;
  };

  /* ---------- guards ---------- */
  Q.requireUser = function () {
    var u = Q.user();
    if (!u) { location.replace('login.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); return null; }
    if (u.status === 'suspended') { Q.logout(); location.replace('login.html?suspended=1'); return null; }
    if (u.role !== 'admin' && u.verified === false) { location.replace('verify.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search)); return null; }
    return u;
  };
  Q.requireActive = function () {
    var u = Q.requireUser(); if (!u) return null;
    if (u.role === 'admin') return u;
    if (!Q.activeSub(u)) { location.replace('plans.html?need=1'); return null; }
    return u;
  };
  Q.requireAdmin = function () {
    var u = Q.user();
    if (!u || u.role !== 'admin') { location.replace('login.html?admin=1'); return null; }
    return u;
  };

  /* ---------- subscriptions & payments (BACKEND) ---------- */
  Q.activeSub = function (u) { return u && u.sub && u.sub.end > Date.now() ? u.sub : null; };
  Q.quota = function (u) {
    var s = Q.activeSub(u); if (!s) return null;
    var plan = Q.plan(s.planId), total = plan ? plan.surveys : 0;
    return { total: total, used: s.used, left: total < 0 ? Infinity : Math.max(0, total - s.used), plan: plan, sub: s };
  };
  // Card details are never stored in full: only brand and last four digits.
  // BACKEND: replace with Stripe, Paystack or Flutterwave. Create the charge on
  // your server and only save the result here.
  Q.pay = function (o) {
    var db = Q.load(), u = db.users.filter(function (x) { return x.id === o.userId; })[0];
    var plan = db.plans.filter(function (p) { return p.id === o.planId; })[0];
    var amount = Q.price(plan, o.cycle, db.settings.yearlyDiscount), now = Date.now();
    var cur = Q.currency();
    var pay = { id: Q.uid('pay'), receipt: 'QR-' + (10000 + Math.floor(Math.random() * 89999)), userId: u.id, planId: plan.id, planName: plan.name, cycle: o.cycle, amount: amount, at: now, status: 'paid', brand: o.brand, last4: o.last4, currency: cur, localAmount: Q.convert(amount, cur, true, db.settings.rates) };
    var firstPayment = !db.payments.some(function (x) { return x.userId === u.id; });
    db.payments.push(pay);
    var carried = u.sub && u.sub.end > now ? u.sub.used : 0;
    u.sub = { planId: plan.id, cycle: o.cycle, start: now, end: now + (o.cycle === 'yearly' ? 365 : 30) * DAY, used: carried };
    // Referral commission: once, on an invited member's first successful payment,
    // and only if the person who invited them has an active plan at that moment.
    if (firstPayment && u.referredBy) {
      var rf = db.users.filter(function (x) { return x.id === u.referredBy; })[0];
      if (rf && rf.status === 'active' && rf.sub && rf.sub.end > now) {
        db.referrals.push({ id: Q.uid('ref'), referrerId: rf.id, refereeId: u.id, paymentId: pay.id, amount: Math.round(amount * db.settings.refRate) / 100, status: 'pending', at: now, availableAt: now + db.settings.refHoldDays * DAY });
      }
    }
    Q.save(db);
    return pay;
  };

  /* ---------- currency by country ---------- */
  // Country code -> currency. Any country not listed here is shown in USD.
  var REGION = { NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', GB: 'GBP', GG: 'GBP', JE: 'GBP', IM: 'GBP' };
  'AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK MC SM VA AD'.split(' ').forEach(function (c) { REGION[c] = 'EUR'; });
  // Time zone -> currency (instant, needs no network).
  var TZ = { 'Africa/Lagos': 'NGN', 'Africa/Accra': 'GHS', 'Africa/Nairobi': 'KES', 'Africa/Johannesburg': 'ZAR',
    'Europe/London': 'GBP', 'Europe/Belfast': 'GBP', 'Europe/Jersey': 'GBP', 'Europe/Guernsey': 'GBP', 'Europe/Isle_of_Man': 'GBP' };
  var EUR_TZ = /^(Europe\/(Paris|Berlin|Madrid|Rome|Amsterdam|Brussels|Vienna|Dublin|Lisbon|Helsinki|Athens|Luxembourg|Tallinn|Riga|Vilnius|Bratislava|Ljubljana|Malta|Zagreb|Nicosia|Monaco|San_Marino|Vatican|Andorra|Busingen)|Atlantic\/(Azores|Madeira)|Africa\/Ceuta|Atlantic\/Canary|Asia\/Nicosia|Asia\/Famagusta)$/;
  var GEO_KEY = 'quorumx_geo';   // { c: currency or null, t: time } kept for 30 days (1 hour after a failed lookup)
  var usedCur = null;            // the currency this page was first drawn with

  function tzCurrency() {
    try {
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (TZ[tz]) return TZ[tz];
      if (EUR_TZ.test(tz)) return 'EUR';
    } catch (e) { /* ignore */ }
    return null;
  }
  function langCurrency() {
    var langs = typeof navigator === 'undefined' ? [] : (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']);
    for (var i = 0; i < langs.length; i++) {
      var m = /-([A-Za-z]{2})$/.exec(langs[i] || '');
      if (m && REGION[m[1].toUpperCase()]) return REGION[m[1].toUpperCase()];
    }
    return null;
  }
  function geoCached() {
    try {
      var g = JSON.parse(localStorage.getItem(GEO_KEY) || 'null');
      if (g && g.c && CUR[g.c] && Date.now() - g.t < 30 * DAY) return g.c;
    } catch (e) { /* ignore */ }
    return null;
  }
  function geoTried() {
    try { var g = JSON.parse(localStorage.getItem(GEO_KEY) || 'null'); return !!(g && Date.now() - g.t < (g.c ? 30 * DAY : 3600000)); } catch (e) { return false; }
  }
  // Best guess with no network: country of the visitor's connection (once looked up), then time zone, then browser language.
  Q.detectCurrency = function () { return geoCached() || tzCurrency() || langCurrency() || 'USD'; };
  Q.currency = function () {
    var c = null; try { c = localStorage.getItem(CUR_KEY); } catch (e) { /* ignore */ }
    var v = c && CUR[c] ? c : Q.detectCurrency();
    if (usedCur === null) usedCur = v;
    return v;
  };
  Q.setCurrency = function (c) { if (CUR[c]) { try { localStorage.setItem(CUR_KEY, c); } catch (e) { /* ignore */ } } };

  // Looks up the visitor's country from their IP address (a free lookup service, no key needed), once per 30 days.
  // The page draws at once with the time zone guess; if the country says something different, the page reloads once
  // with the right currency. Never reloads pages with forms (checkout, sign up, log in, survey, admin) or when the visitor chose a currency.
  function lookup(urls, done) {
    if (!urls.length || typeof fetch !== 'function') return done(null);
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, timer = ctl && setTimeout(function () { ctl.abort(); }, 4000);
    fetch(urls[0], ctl ? { signal: ctl.signal } : {}).then(function (r) { return r.text(); }).then(function (t) {
      if (timer) clearTimeout(timer);
      var m = /"country(?:_code)?"\s*:\s*"([A-Za-z]{2})"/.exec(t) || /^\s*([A-Za-z]{2})\s*$/.exec(t);
      if (m) done(m[1].toUpperCase()); else lookup(urls.slice(1), done);
    }).catch(function () { if (timer) clearTimeout(timer); lookup(urls.slice(1), done); });
  }
  Q.geoCurrency = function () {
    try { if (localStorage.getItem(CUR_KEY) || geoTried() || location.protocol === 'file:') return; } catch (e) { return; }
    lookup(['https://api.country.is/', 'https://get.geojs.io/v1/ip/country.json'], function (cc) {
      var cur = cc ? (REGION[cc] || 'USD') : null;
      try { localStorage.setItem(GEO_KEY, JSON.stringify({ c: cur, t: Date.now() })); } catch (e) { return; }
      if (!cur) return;
      var apply = function () {
        if (usedCur !== null && usedCur !== Q.currency() && !/(checkout|signup|login|verify|survey|admin)/.test(location.pathname)) location.reload();
      };
      if (document.readyState === 'complete') apply(); else window.addEventListener('load', apply);
    });
  };
  Q.geoCurrency();
  // Prices are stored in USD. nice=true rounds to a clean local price (for example 13,500 naira).
  Q.convert = function (usd, code, nice, rates) {
    if (code === 'USD' || !CUR[code]) return usd;
    var r = (rates || Q.load().settings.rates)[code]; if (!r) return usd;
    var v = usd * r;
    if (nice) { var st = CUR[code].step; v = Math.max(st, Math.round(v / st) * st); } else v = Math.round(v * 100) / 100;
    return v;
  };
  Q.fmtIn = function (v, code) {
    var c = CUR[code] || CUR.USD, hi = code === 'USD' || code === 'GBP' || code === 'EUR';
    try { return new Intl.NumberFormat(c.loc, { style: 'currency', currency: code, minimumFractionDigits: hi && v % 1 ? 2 : 0, maximumFractionDigits: hi ? 2 : 0 }).format(v); }
    catch (e) { return code + ' ' + Math.round(v).toLocaleString('en-US'); }
  };
  Q.fmt = function (usd, exact) { var code = Q.currency(); return Q.fmtIn(Q.convert(usd, code, !exact), code); };

  /* ---------- referrals (BACKEND) ---------- */
  Q.refCode = function (u) {
    if (u.refCode) return u.refCode;
    var db = Q.load(), me = db.users.filter(function (x) { return x.id === u.id; })[0]; if (!me) return '';
    var base = me.name.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() || 'QX', code;
    do { code = base + Math.random().toString(36).slice(2, 6).toUpperCase(); } while (db.users.some(function (x) { return x.refCode === code; }));
    me.refCode = code; Q.save(db); return code;
  };
  Q.refLink = function (u) { return location.href.split(/[?#]/)[0].replace(/[^\/]*$/, '') + 'signup.html?ref=' + Q.refCode(u); };
  Q.pendingRef = function () {
    var code = null; try { code = localStorage.getItem(REF_KEY); } catch (e) { /* ignore */ }
    if (!code) return null;
    return Q.load().users.filter(function (x) { return x.refCode === code && x.role === 'member' && x.status === 'active'; })[0] || null;
  };
  // A commission is held for the refund window, then becomes available.
  Q.refStatus = function (r) { return r.status === 'pending' && Date.now() >= r.availableAt ? 'available' : r.status; };
  Q.earnings = function (userId, dbIn) {
    var db = dbIn || Q.load(), s0 = new Date(); s0.setHours(0, 0, 0, 0);
    var out = { invited: 0, subscribed: 0, pending: 0, available: 0, requested: 0, paid: 0, lifetime: 0, today: 0, balance: 0, surveys: 0, surveyEarned: 0 };
    db.users.forEach(function (x) { if (x.referredBy === userId) out.invited++; });
    db.referrals.filter(function (r) { return r.referrerId === userId; }).forEach(function (r) {
      var st = Q.refStatus(r); if (st === 'reversed') return;
      out.subscribed++; out.lifetime += r.amount;
      if (r.at >= s0.getTime()) out.today += r.amount;
      if (st === 'pending') out.pending += r.amount; else out.available += r.amount;
    });
    // Survey rewards: added to the balance as soon as a member finishes a survey.
    (db.rewards || []).filter(function (r) { return r.userId === userId; }).forEach(function (r) {
      out.surveys++; out.surveyEarned += r.amount; out.lifetime += r.amount; out.available += r.amount;
      if (r.at >= s0.getTime()) out.today += r.amount;
    });
    out.surveyEarned = Math.round(out.surveyEarned * 100) / 100;
    db.payouts.filter(function (p) { return p.userId === userId; }).forEach(function (p) {
      if (p.status === 'paid') out.paid += p.amount; else if (p.status === 'requested') out.requested += p.amount;
    });
    out.balance = Math.max(0, Math.round((out.available - out.paid - out.requested) * 100) / 100);
    return out;
  };
  // Withdraws the member's whole available balance. BACKEND: pay out with Paystack Transfers.
  Q.requestPayout = function (userId, bank) {
    var db = Q.load(), e = Q.earnings(userId), min = db.settings.minPayout;
    if (e.balance < min) return { error: 'You can withdraw once your available balance reaches ' + Q.fmt(min, true) + '.' };
    if (db.payouts.some(function (p) { return p.userId === userId && p.status === 'requested'; })) return { error: 'You already have a withdrawal waiting to be processed.' };
    var code = Q.currency();
    var p = { id: Q.uid('po'), userId: userId, amount: e.balance, currency: code, localAmount: Q.convert(e.balance, code, false, db.settings.rates), status: 'requested', at: Date.now(), bankName: bank.bankName, accountName: bank.accountName, accountNumber: bank.accountNumber };
    db.payouts.push(p); Q.save(db);
    return { payout: p };
  };

  /* ---------- media: images, videos and links on surveys ---------- */
  // Uploaded files live in IndexedDB (browsers cannot keep large files in localStorage).
  // BACKEND: store uploads in Supabase Storage, Cloudinary or S3 and keep only the file URL on the survey.
  var mediaDB = null, urlCache = {};
  function mdb() {
    return new Promise(function (res, rej) {
      if (mediaDB) return res(mediaDB);
      if (typeof indexedDB === 'undefined') return rej(new Error('File storage is not available in this browser.'));
      var req = indexedDB.open('quorumx_media', 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('files'); };
      req.onsuccess = function () { mediaDB = req.result; res(mediaDB); };
      req.onerror = function () { rej(req.error); };
    });
  }
  function tx(mode, fn) {
    return mdb().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction('files', mode), out = fn(t.objectStore('files'));
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
        t.onerror = t.onabort = function () { rej(t.error); };
      });
    });
  }
  Q.media = {
    put: function (blob) { var id = Q.uid('m'); return tx('readwrite', function (st) { st.put(blob, id); }).then(function () { return id; }); },
    get: function (id) { return tx('readonly', function (st) { return st.get(id); }); },
    del: function (id) { delete urlCache[id]; return tx('readwrite', function (st) { st.delete(id); }).catch(function () { /* ignore */ }); },
    url: function (id) {
      if (urlCache[id]) return Promise.resolve(urlCache[id]);
      return Q.media.get(id).then(function (b) { if (!b) return ''; return (urlCache[id] = URL.createObjectURL(b)); }).catch(function () { return ''; });
    },
    // Shrinks big phone photos so they load fast.
    compressImage: function (file) {
      return new Promise(function (res) {
        if (file.type === 'image/gif') return res(file);
        var img = new Image(), url = URL.createObjectURL(file);
        img.onload = function () {
          var sc = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
          c.width = Math.round(img.naturalWidth * sc); c.height = Math.round(img.naturalHeight * sc);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          c.toBlob(function (b) { URL.revokeObjectURL(url); res(b && b.size < file.size ? b : file); }, file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.82);
        };
        img.onerror = function () { URL.revokeObjectURL(url); res(file); };
        img.src = url;
      });
    }
  };
  // Only http and https web addresses are allowed (blocks javascript: links).
  Q.safeUrl = function (u) {
    u = String(u || '').trim(); if (!u) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
    try { var a = new URL(u); return a.protocol === 'https:' || a.protocol === 'http:' ? a.href : ''; } catch (e) { return ''; }
  };
  // Turns a YouTube, Vimeo or direct video link into something we can embed.
  Q.parseVideoUrl = function (input) {
    var url = Q.safeUrl(input); if (!url) return null;
    var a = new URL(url), host = a.hostname.replace(/^www\./, ''), id = null, m;
    if (host === 'youtu.be') id = a.pathname.slice(1).split('/')[0];
    else if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (a.pathname === '/watch') id = a.searchParams.get('v');
      else { m = /^\/(embed|shorts|live)\/([\w-]{11})/.exec(a.pathname); if (m) id = m[2]; }
    }
    if (id && /^[\w-]{11}$/.test(id)) return { type: 'embed', provider: 'youtube', url: url, src: 'https://www.youtube-nocookie.com/embed/' + id };
    if (host === 'vimeo.com') { m = /^\/(\d+)/.exec(a.pathname); if (m) return { type: 'embed', provider: 'vimeo', url: url, src: 'https://player.vimeo.com/video/' + m[1] }; }
    if (/\.(mp4|webm|ogg)$/i.test(a.pathname)) return { type: 'embed', provider: 'file', url: url, src: url };
    return null;
  };
  Q.mediaIds = function (s) {
    var out = [];
    var take = function (list) { (list || []).forEach(function (a) { if (a.mid) out.push(a.mid); }); };
    take(s.attachments); (s.questions || []).forEach(function (q) { take(q.attachments); });
    return out;
  };
  Q.attachHtml = function (list) {
    if (!list || !list.length) return '';
    return '<div class="atts">' + list.map(function (a) {
      if (a.type === 'image') return '<figure class="att"><img data-mid="' + Q.esc(a.mid) + '" alt="' + Q.esc(a.name || '') + '"></figure>';
      if (a.type === 'video') return '<figure class="att"><video controls playsinline preload="metadata" data-mid="' + Q.esc(a.mid) + '"></video></figure>';
      if (a.type === 'embed' && a.provider === 'file') return '<figure class="att"><video controls playsinline preload="metadata" src="' + Q.esc(a.src) + '"></video></figure>';
      if (a.type === 'embed') return '<div class="att att-embed"><iframe src="' + Q.esc(a.src) + '" title="Video" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture"></iframe></div>';
      if (a.type === 'link') return '<a class="att-link" href="' + Q.esc(a.url) + '" target="_blank" rel="noopener noreferrer">' + Q.esc(a.label || a.url) + '</a>';
      return '';
    }).join('') + '</div>';
  };
  // Fills in uploaded images and videos after the markup is on the page.
  Q.hydrate = function (root) {
    Q.$$('[data-mid]', root).forEach(function (el) {
      Q.media.url(el.dataset.mid).then(function (u) {
        if (u) el.src = u;
        else if (el.parentNode) el.parentNode.innerHTML = '<span class="muted" style="font-size:.9rem">This file is not available on this device.</span>';
      });
    });
  };

  /* ---------- surveys ---------- */
  Q.surveyById = function (id) { return Q.load().surveys.filter(function (s) { return s.id === id; })[0]; };
  Q.responseOf = function (userId, surveyId) {
    return Q.load().responses.filter(function (r) { return r.userId === userId && r.surveyId === surveyId; })[0];
  };
  Q.submit = function (surveyId, userId, answers) {
    var db = Q.load();
    var u = db.users.filter(function (x) { return x.id === userId; })[0];
    db.responses.push({ id: Q.uid('res'), surveyId: surveyId, userId: userId, at: Date.now(), answers: answers });
    if (u && u.sub) u.sub.used += 1;
    var amt = db.settings.surveyReward, rewarded = 0;
    if (u && u.role === 'member' && amt > 0 && !db.rewards.some(function (r) { return r.userId === userId && r.surveyId === surveyId; })) {
      db.rewards.push({ id: Q.uid('rw'), userId: userId, surveyId: surveyId, amount: amt, at: Date.now() }); rewarded = amt;
    }
    Q.save(db);
    return { reward: rewarded };
  };
  Q.stats = function (surveyId) {
    var db = Q.load();
    var s = db.surveys.filter(function (x) { return x.id === surveyId; })[0];
    var rs = db.responses.filter(function (r) { return r.surveyId === surveyId; });
    var questions = s.questions.map(function (q) {
      var vals = rs.map(function (r) { return r.answers[q.id]; }).filter(function (v) { return v !== undefined && v !== null && v !== ''; });
      if (q.type === 'single' || q.type === 'multi') {
        var counts = q.options.map(function () { return 0; });
        vals.forEach(function (v) { (Array.isArray(v) ? v : [v]).forEach(function (i) { if (counts[i] !== undefined) counts[i]++; }); });
        return { q: q, answered: vals.length, counts: counts };
      }
      if (q.type === 'rating') {
        var c = [0, 0, 0, 0, 0];
        vals.forEach(function (v) { if (c[v - 1] !== undefined) c[v - 1]++; });
        var avg = vals.length ? vals.reduce(function (a, b) { return a + b; }, 0) / vals.length : 0;
        return { q: q, answered: vals.length, counts: c, avg: avg };
      }
      return { q: q, answered: vals.length, texts: vals };
    });
    return { survey: s, n: rs.length, questions: questions };
  };
  Q.answerText = function (q, v) {
    if (v === undefined || v === null || v === '') return '';
    if (q.type === 'single') return q.options[v] || '';
    if (q.type === 'multi') return (v || []).map(function (i) { return q.options[i]; }).join('; ');
    return String(v);
  };

  /* ---------- shared UI ---------- */
  Q.toast = function (msg, type) {
    var box = Q.$('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    var t = document.createElement('div'); t.className = 'toast' + (type === 'err' ? ' err' : ''); t.textContent = msg;
    box.appendChild(t); setTimeout(function () { t.remove(); }, 3600);
  };
  /* Turns a draft from the AI server into a normal draft survey (never published automatically). */
  Q.aiToSurvey = function (a, sources) {
    return { id: Q.uid('sv'), title: String(a.title || 'Untitled survey').slice(0, 90), category: String(a.category || 'General').slice(0, 30),
      minutes: Math.min(60, Math.max(1, parseInt(a.minutes, 10) || 4)), status: 'draft', desc: String(a.desc || '').slice(0, 300), attachments: [],
      aiSources: (sources || []).filter(function (x) { return Q.safeUrl(x.url); }).slice(0, 8).map(function (x) { return { url: x.url, title: String(x.title || x.url).slice(0, 120) }; }),
      questions: (a.questions || []).map(function (q) { return { id: Q.uid('q'), type: q.type, text: q.text, options: q.options || [], attachments: [] }; }) };
  };

  /* Reads a pasted survey (JSON, optionally with text around it) and returns a safe draft survey, or throws a readable error. */
  Q.importSurvey = function (text) {
    var a = String(text || ''), i = a.indexOf('{'), j = a.lastIndexOf('}'), o;
    if (i < 0 || j < i) throw new Error('Paste the survey text you were given. It should start with { and end with }.');
    try { o = JSON.parse(a.slice(i, j + 1)); } catch (e) { throw new Error('That text is not complete. Copy the whole survey again, from the first { to the last }.'); }
    if (o.survey) o = o.survey;
    var types = ['single', 'multi', 'rating', 'text'], cl = function (s, n) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); };
    var qs = (Array.isArray(o.questions) ? o.questions : []).map(function (q) {
      var type = types.indexOf(q.type) > -1 ? q.type : 'single', opts = (type === 'single' || type === 'multi') ? (Array.isArray(q.options) ? q.options : []).map(function (x) { return cl(x, 80); }).filter(Boolean).slice(0, 8) : [];
      if (!cl(q.text, 220) || ((type === 'single' || type === 'multi') && opts.length < 2)) return null;
      return { type: type, text: cl(q.text, 220), options: opts };
    }).filter(Boolean).slice(0, 15);
    if (qs.length < 1) throw new Error('No usable questions were found in that text.');
    return Q.aiToSurvey({ title: cl(o.title, 90), category: cl(o.category, 30), minutes: o.minutes, desc: cl(o.desc || o.description, 300), questions: qs }, Array.isArray(o.sources) ? o.sources : []);
  };

  Q.modal = function (html, wide) {
    var w = document.createElement('div'); w.className = 'modal-wrap';
    w.innerHTML = '<div class="modal' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(w);
    var onKey = function (e) { var all = document.querySelectorAll('.modal-wrap'); if (e.key === 'Escape' && all[all.length - 1] === w) close(); };
    var close = function () { w.remove(); document.removeEventListener('keydown', onKey); };
    w.addEventListener('mousedown', function (e) { if (e.target === w) close(); });
    w.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', onKey);
    return { el: w.firstElementChild, close: close };
  };
  Q.csv = function (rows, name) {
    var out = rows.map(function (r) { return r.map(function (c) { return '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"'; }).join(','); }).join('\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([out], { type: 'text/csv' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
  };
  Q.curList = function () { return CUR; };
  /* Fills the shared top bar (currency list, account menu, footer email) on the new-style pages. */
  Q.shellInit = function (u) {
    var cs = document.getElementById('curSel');
    if (cs) {
      var cur = Q.currency();
      cs.innerHTML = Object.keys(CUR).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + CUR[k].label + '</option>'; }).join('');
      cs.addEventListener('change', function (e) { Q.setCurrency(e.target.value); location.reload(); });
    }
    var mn = document.getElementById('meName');
    if (mn && u) { mn.textContent = u.name; var em = document.getElementById('meEmail'); if (em) em.textContent = u.email; }
    var out = document.getElementById('admOut'); if (out) out.addEventListener('click', function () { Q.logout(); location.href = 'index.html'; });
    var fm = document.getElementById('footMail'); if (fm) fm.textContent = Q.legal.email;
  };
  Q.nav = function () {
    var el = document.getElementById('nav'); if (!el) return;
    var u = Q.user(), home = u && u.role === 'admin' ? 'admin.html' : 'dashboard.html', cur = Q.currency();
    var curSel = '<select class="cur-sel" id="curSel" aria-label="Currency" title="Prices are shown in the currency for your location">' +
      Object.keys(CUR).map(function (k) { return '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + CUR[k].label + '</option>'; }).join('') + '</select>';
    var right = u
      ? '<a class="btn btn-line nav-b1" href="' + home + '">' + (u.role === 'admin' ? 'Admin' : 'Dashboard') + '</a><button class="btn btn-ink" id="navOut" type="button">Log out</button>'
      : '<a class="btn btn-line nav-b1" href="login.html">Log in</a><a class="btn btn-ink" href="signup.html"><span class="t-long">Create account</span><span class="t-short">Sign up</span></a>';
    el.innerHTML = '<div class="nav-pill"><a class="brand" href="index.html">' + Q.mark + '<span class="wm">Pay<b>vey</b></span></a>' +
      '<nav class="nav-links" aria-label="Main"><a href="index.html#how">How it works</a><a href="index.html#library">Surveys</a><a href="index.html#plans">Plans</a><a href="index.html#faq">FAQ</a></nav>' +
      '<div class="nav-cta">' + curSel + '<button type="button" class="ic" id="admTheme" aria-label="Switch theme"><svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg></button>' + right + '</div></div>';
    Q.$('#curSel').addEventListener('change', function (e) { Q.setCurrency(e.target.value); location.reload(); });
    var out = Q.$('#navOut');
    if (out) out.addEventListener('click', function () { Q.logout(); location.href = 'index.html'; });
  };
  Q.footer = function () {
    var el = document.getElementById('footer'); if (!el) return;
    el.className = 'footer';
    el.innerHTML = '<div class="foot-card"><a class="brand" href="index.html">' + Q.mark + '<span class="wm">Pay<b>vey</b></span></a>' +
      '<div class="foot-links"><a href="index.html#plans">Plans</a><a href="terms.html">Terms</a><a href="privacy.html">Privacy</a><a href="refunds.html">Refunds</a><a href="login.html">Log in</a><a href="signup.html">Create account</a></div>' +
      '<small>Payvey. Surveys worth your time.<br>Contact: ' + Q.esc(Q.legal.email) + '</small></div>';
    if (document.body.classList.contains('adm-body') && !document.querySelector('.theme-pill')) {
      var tp = document.createElement('div'); tp.className = 'theme-pill'; tp.setAttribute('role', 'group'); tp.setAttribute('aria-label', 'Theme');
      tp.innerHTML = '<button type="button" data-th="glass" aria-pressed="true"><i></i>Glass</button><button type="button" data-th="ember" aria-pressed="false"><i></i>Ember</button><button type="button" data-th="night" aria-pressed="false"><i></i>Night</button>';
      document.body.appendChild(tp);
    }
  };
  Q.planCard = function (p, cycle, href, label, current) {
    var db = Q.load(), yearly = cycle === 'yearly';
    var per = yearly ? Q.price(p, 'yearly', db.settings.yearlyDiscount) / 12 : p.price;
    var billed = yearly ? 'Paid ' + Q.fmt(Q.price(p, 'yearly', db.settings.yearlyDiscount)) + ' once a year, no automatic renewal' : 'Paid monthly, no automatic renewal';
    return '<article class="plan' + (p.popular ? ' popular' : '') + '">' +
      (p.popular ? '<span class="tag">Most chosen</span>' : '') +
      '<h3>' + Q.esc(p.name) + '</h3><p class="desc">' + Q.esc(p.desc) + '</p>' +
      '<div class="price">' + Q.fmt(per) + '<small> /month</small></div><div class="billed">' + billed + '</div>' +
      '<ul>' + p.features.map(function (f) { return '<li>' + Q.esc(f) + '</li>'; }).join('') + '</ul>' +
      (current ? '<span class="btn btn-line btn-block" aria-disabled="true">Your current plan</span>'
        : '<a class="btn ' + (p.popular ? 'btn-ink' : 'btn-line') + ' btn-block" href="' + href + '">' + Q.esc(label) + '</a>') +
      '</article>';
  };
})();

/* ---------- show / hide password (eye button on every password field) ---------- */
(function () {
  var SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path class="lid" vector-effect="non-scaling-stroke" d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle class="iris" cx="12" cy="12" r="3.2"/>' +
    '<path class="lash" d="M5.2 15.2l-1.7 2.3M9.3 17.2l-.8 2.7M14.7 17.2l.8 2.7M18.8 15.2l1.7 2.3"/></svg>';
  function enhance(inp) {
    if (inp.type !== 'password' || inp.getAttribute('data-pw-eye') || (inp.closest && inp.closest('.pw-wrap'))) return;
    inp.setAttribute('data-pw-eye', '1');
    var wrap = document.createElement('span'); wrap.className = 'pw-wrap';
    inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
    var b = document.createElement('button'); b.type = 'button'; b.className = 'pw-eye';
    b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', 'Show password'); b.innerHTML = SVG; wrap.appendChild(b);
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });          // keep the keyboard open and the cursor in place
    b.addEventListener('click', function () {
      var show = inp.type === 'password', s = null, e = null;
      try { s = inp.selectionStart; e = inp.selectionEnd; } catch (x) { /* ignore */ }
      inp.type = show ? 'text' : 'password';
      b.setAttribute('aria-pressed', show ? 'true' : 'false'); b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
      try { if (s !== null) inp.setSelectionRange(s, e); } catch (x) { /* ignore */ }
    });
  }
  function scan() { Array.prototype.forEach.call(document.querySelectorAll('input[type="password"]'), enhance); }
  function start() { scan(); if (window.MutationObserver) { var t = 0; new MutationObserver(function () { clearTimeout(t); t = setTimeout(scan, 30); }).observe(document.body, { childList: true, subtree: true }); } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* ---------- Backend (Supabase): sign up, log in, verify email ----------
   Uses Supabase's REST address directly, so no extra library is needed. The data pages still use the browser copy until they are connected too. */
(function () {
  var BASE = (Q.SUPABASE_URL || '').replace(/\/+$/, ''), KEY = Q.SUPABASE_KEY || '', SK = 'payvey_sb_session_v1', PK = 'payvey_sb_pending_v1', LOCAL_SESSION = 'quorum_session_v1';
  Q.BACKEND = !!(BASE && KEY);
  if (!Q.BACKEND) return;
  function sess() { try { return JSON.parse(localStorage.getItem(SK) || 'null'); } catch (e) { return null; } }
  function setSess(v) { try { if (v) localStorage.setItem(SK, JSON.stringify(v)); else localStorage.removeItem(SK); } catch (e) { /* ignore */ } }
  function pack(d) { return { access_token: d.access_token, refresh_token: d.refresh_token, expires_at: d.expires_at || (Math.floor(Date.now() / 1000) + (d.expires_in || 3600)), user: d.user }; }
  function api(path, o) {
    o = o || {}; var h = { apikey: KEY, 'Content-Type': 'application/json' }; if (o.token) h.Authorization = 'Bearer ' + o.token;
    if (o.headers) Object.keys(o.headers).forEach(function (k) { h[k] = o.headers[k]; });
    return fetch(BASE + path, { method: o.method || 'GET', headers: h, keepalive: !!o.keepalive, body: o.body ? JSON.stringify(o.body) : undefined })
      .then(function (r) { return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { /* not json */ } return { ok: r.ok, status: r.status, data: j }; }); })
      .catch(function () { return { ok: false, status: 0, data: { msg: 'NETWORK' } }; });
  }
  function token() {
    var s0 = sess(); if (!s0) return Promise.resolve(null);
    if (s0.expires_at * 1000 - Date.now() > 60000) return Promise.resolve(s0.access_token);
    return api('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s0.refresh_token } }).then(function (r) {
      if (r.ok && r.data && r.data.access_token) { setSess(pack(r.data)); return r.data.access_token; }
      if (r.status !== 0) setSess(null); return null;
    });
  }
  Q.sb = {
    api: api, token: token, session: sess, clear: function () { setSess(null); },
    rest: function (path, o) { return token().then(function (t) { o = o || {}; o.token = t; return api('/rest/v1/' + path, o); }); },
    rpc: function (fn, args) { return Q.sb.rest('rpc/' + fn, { method: 'POST', body: args || {} }); }
  };
  function say(r) {
    var d = r.data || {}, m = String(d.msg || d.message || d.error_description || d.error || ''), c = d.error_code || '';
    if (m === 'NETWORK' || r.status === 0) return 'Could not reach the server. Check your internet connection and try again.';
    if (c === 'user_already_exists' || /already registered/i.test(m)) return 'An account with this email already exists. Log in instead.';
    if (c === 'user_banned' || /banned/i.test(m)) return 'SUSPENDED';
    if (c === 'invalid_credentials' || /invalid login/i.test(m)) return 'Email or password is incorrect.';
    if (c === 'email_not_confirmed' || /not confirmed/i.test(m)) return 'NOT_VERIFIED';
    if (c === 'weak_password') return 'Choose a stronger password (at least 8 characters with a number).';
    if (c === 'over_email_send_rate_limit' || r.status === 429) return 'Too many tries. Please wait a minute and try again.';
    if (c === 'otp_expired' || /expired|invalid/i.test(m)) return 'That code is not right or has expired. Request a new one.';
    return m || 'Something went wrong. Please try again.';
  }
  // Copy the member's profile from the database into the browser copy, so the pages that are not connected yet keep working.
  function mirror(authUser) {
    return Q.sb.rest('profiles?id=eq.' + encodeURIComponent(authUser.id) + '&select=*').then(function (r) {
      var p = r.ok && r.data && r.data[0]; if (!p) return null;
      var db = Q.load(), u = db.users.filter(function (x) { return x.id === p.id; })[0];
      if (!u) { u = { id: p.id, pass: '', sub: null }; db.users.push(u); }
      u.name = p.name; u.email = p.email; u.role = p.role; u.status = p.status; u.refCode = p.ref_code; u.verified = true;
      u.created = Date.parse(p.created_at) || Date.now();
      Q.save(db); try { localStorage.setItem(LOCAL_SESSION, p.id); } catch (e) { /* ignore */ }
      return u;
    });
  }
  function finish(d) {
    setSess(pack(d)); try { localStorage.removeItem(PK); } catch (e) { /* ignore */ }
    return mirror(d.user).then(function (u) {
      if (!u) { setSess(null); return { error: 'Your account was created but its profile could not be loaded. Please try logging in again.' }; }
      if (u.status === 'suspended') { Q.logout(); return { suspended: true, error: 'This account is suspended. Contact support to restore access.' }; }
      return (Q.hydrate ? Q.hydrate() : Promise.resolve()).then(function () { return { user: Q.user() || u }; });
    });
  }
  Q.getPending = function () { try { return JSON.parse(localStorage.getItem(PK) || 'null'); } catch (e) { return null; } };
  Q.signupAsync = function (o) {
    var ref = null; try { ref = localStorage.getItem('quorumx_ref'); } catch (e) { /* ignore */ }
    var data = { name: o.name.trim(), agreed_version: Q.legal.updated }; if (ref) data.ref = ref;
    return api('/auth/v1/signup', { method: 'POST', body: { email: o.email.trim().toLowerCase(), password: o.password, data: data } }).then(function (r) {
      if (!r.ok) return { error: say(r) };
      var d = r.data || {};
      if (d.access_token) return finish(d);                                  // email confirmation is switched off in Supabase
      var uo = d.user || d;   // with email confirmation on, the reply is the user itself
      if (uo.identities && uo.identities.length === 0) return { error: 'An account with this email already exists. Log in instead.' };
      var pend = { email: o.email.trim().toLowerCase(), name: data.name, sent: Date.now() };
      try { localStorage.setItem(PK, JSON.stringify(pend)); } catch (e) { /* ignore */ }
      return { pending: pend };
    });
  };
  Q.loginAsync = function (email, password) {
    email = email.trim().toLowerCase();
    return api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: email, password: password } }).then(function (r) {
      if (!r.ok) {
        var m = say(r);
        if (m === 'SUSPENDED') return { suspended: true, error: 'This account is suspended. Contact support to restore access.' };
        if (m === 'NOT_VERIFIED') { try { localStorage.setItem(PK, JSON.stringify({ email: email, name: '', sent: 0 })); } catch (e) { /* ignore */ } return { unverified: true }; }
        return { error: m };
      }
      return finish(r.data);
    });
  };
  Q.verifyAsync = function (email, code) {
    return api('/auth/v1/verify', { method: 'POST', body: { type: 'signup', email: email, token: String(code).trim() } }).then(function (r) {
      if (!r.ok || !r.data || !r.data.access_token) return { error: say(r) };
      return finish(r.data);
    });
  };
  Q.resendAsync = function (email) {
    return api('/auth/v1/resend', { method: 'POST', body: { type: 'signup', email: email } }).then(function (r) {
      if (r.ok) { var p = Q.getPending(); if (p) { p.sent = Date.now(); try { localStorage.setItem(PK, JSON.stringify(p)); } catch (e) { /* ignore */ } } return { ok: true }; }
      return { error: say(r) };
    });
  };
  // Forgot password: Supabase emails a 6-digit code; the code plus a new password sets the new password and logs the member in.
  Q.recoverAsync = function (email) {
    return api('/auth/v1/recover', { method: 'POST', body: { email: email.trim().toLowerCase() } }).then(function (r) {
      if (r.ok) return { ok: true };
      return { error: say(r) };
    });
  };
  Q.resetAsync = function (email, code, password) {
    email = email.trim().toLowerCase();
    return api('/auth/v1/verify', { method: 'POST', body: { type: 'recovery', email: email, token: String(code).trim() } }).then(function (r) {
      if (!r.ok || !r.data || !r.data.access_token) return { error: say(r) };
      var d = r.data;
      return api('/auth/v1/user', { method: 'PUT', token: d.access_token, body: { password: password } }).then(function (u) {
        if (!u.ok) {
          var c = (u.data && u.data.error_code) || '';
          return { error: c === 'same_password' ? 'Choose a password you have not used before.' : say(u) };
        }
        return finish(d);
      });
    });
  };
  // Only a real Supabase session counts as logged in now.
  var oldUser = Q.user; Q.user = function () { return sess() ? oldUser() : null; };
  var oldLogout = Q.logout;
  Q.logout = function () {
    var s0 = sess(); if (s0) api('/auth/v1/logout', { method: 'POST', token: s0.access_token, keepalive: true });
    setSess(null); try { localStorage.removeItem(PK); } catch (e) { /* ignore */ } oldLogout();
  };
  token();   // keeps the session fresh when a page opens
})();

/* ---------- Backend data layer ----------
   Every page opens by loading what the signed-in person is allowed to see from the database (one request), into the same shape the pages
   already read. Admin edits are sent back when the page saves. Member actions (pay, answer, withdraw) go through secured database functions. */
(function () {
  function loadAll(files) { files.forEach(function (f) { var el = document.createElement('script'); el.src = f; el.async = false; document.body.appendChild(el); }); }
  if (!Q.BACKEND) { Q.boot = loadAll; return; }
  var DBK = 'quorum_db_v1', SESSION = 'quorum_session_v1', snap = null, queue = Promise.resolve();
  function ms(t) { return t ? Date.parse(t) : 0; }
  function sig(o) { return JSON.stringify(o); }
  function shell() { return { _server: true, plans: [], surveys: [], users: [], responses: [], payments: [], referrals: [], payouts: [], rewards: [], settings: {} }; }
  try { var cur = JSON.parse(localStorage.getItem(DBK) || 'null'); if (!cur || !cur._server) localStorage.setItem(DBK, JSON.stringify(shell())); } catch (e) { /* ignore */ }

  function build(st) {
    var db = shell(), cfg = st.settings || {};
    db.plans = (st.plans || []).map(function (p) { return { id: p.id, name: p.name, price: +p.price, surveys: p.surveys, popular: !!p.popular, desc: p.description || '', features: p.features || [] }; });
    db.settings = { yearlyDiscount: +cfg.yearly_discount, refRate: +cfg.ref_rate, refHoldDays: +cfg.ref_hold_days, minPayout: +cfg.min_payout, surveyReward: +cfg.survey_reward,
      rates: cfg.rates || {}, demoPayments: !!cfg.demo_payments, paystackCurrencies: cfg.paystack_currencies || ['NGN'] };
    if (!st.me) return db;
    db.surveys = (st.surveys || []).map(function (x) {
      var o = { id: x.id, title: x.title, category: x.category, minutes: x.minutes, status: x.status, desc: x.description || '', questions: x.questions || [], created: ms(x.created_at) };
      if (x.attachments && x.attachments.length) o.attachments = x.attachments; if (x.ai_sources && x.ai_sources.length) o.aiSources = x.ai_sources; return o;
    });
    var subs = {}; (st.subscriptions || []).forEach(function (x) { subs[x.user_id] = { planId: x.plan_id, cycle: x.cycle, start: ms(x.start_at), end: ms(x.end_at), used: x.used }; });
    db.users = (st.profiles || []).map(function (p) {
      return { id: p.id, name: p.name, email: p.email, role: p.role, status: p.status, created: ms(p.created_at), verified: true, refCode: p.ref_code, referredBy: p.referred_by || null,
        pass: '', sub: subs[p.id] || null, agreed: p.agreed_at ? { at: ms(p.agreed_at), v: p.agreed_version } : null,
        phone: p.phone || '', bank: p.bank_name || '', accountNumber: p.account_number || '', accountName: p.account_name || '' };
    });
    db.payments = (st.payments || []).map(function (x) { return { id: x.id, receipt: x.receipt, userId: x.user_id, planId: x.plan_id, planName: x.plan_name, cycle: x.cycle, amount: +x.amount, at: ms(x.created_at), status: x.status, brand: x.brand || x.provider || '', last4: x.last4 || '', currency: x.currency, localAmount: x.local_amount == null ? +x.amount : +x.local_amount }; });
    db.responses = (st.responses || []).map(function (x) { return { id: x.id, surveyId: x.survey_id, userId: x.user_id, at: ms(x.created_at), answers: x.answers }; });
    (st.community || []).forEach(function (x, i) { db.responses.push({ id: 'c' + i, surveyId: x.survey_id, userId: 'community', at: 0, answers: x.answers }); });
    db.rewards = (st.rewards || []).map(function (x) { return { id: x.id, userId: x.user_id, surveyId: x.survey_id, amount: +x.amount, at: ms(x.created_at) }; });
    db.referrals = (st.referrals || []).map(function (x) { return { id: x.id, referrerId: x.referrer_id, refereeId: x.referee_id, paymentId: x.payment_id, amount: +x.amount, status: x.status, at: ms(x.created_at), availableAt: ms(x.available_at) }; });
    db.payouts = (st.payouts || []).map(function (x) { return { id: x.id, userId: x.user_id, amount: +x.amount, currency: x.currency, localAmount: x.local_amount == null ? +x.amount : +x.local_amount, status: x.status, at: ms(x.created_at), processedAt: ms(x.processed_at), bankName: x.bank_name, accountName: x.account_name, accountNumber: x.account_number }; });
    return db;
  }
  function takeSnap(db) {
    snap = { plans: {}, surveys: {}, users: {}, payments: {}, payouts: {}, settings: sig(db.settings) };
    db.plans.forEach(function (p, i) { snap.plans[p.id] = sig(p) + '|' + i; });
    db.surveys.forEach(function (x) { snap.surveys[x.id] = sig(x); });
    db.users.forEach(function (u) { snap.users[u.id] = { status: u.status, role: u.role, name: u.name }; });
    db.payments.forEach(function (x) { snap.payments[x.id] = x.status; });
    db.payouts.forEach(function (x) { snap.payouts[x.id] = x.status; });
  }
  Q.hydrate = function (again) {
    return Q.sb.rpc('get_app_state', {}).then(function (r) {
      if (r.status === 401 && !again) { Q.sb.clear(); return Q.hydrate(true); }
      if (!r.ok || !r.data) return false;
      var db = build(r.data);
      try {
        if (r.data.me) localStorage.setItem(SESSION, r.data.me.id); else localStorage.removeItem(SESSION);
        localStorage.setItem(DBK, JSON.stringify(db));
      } catch (e) { /* ignore */ }
      takeSnap(db); return true;
    });
  };
  Q.boot = function (files) {
    var done = false, t = setTimeout(go, 7000);
    function go() { if (done) return; done = true; clearTimeout(t); loadAll(files); }
    Q.hydrate().then(go, go);
  };

  /* ----- admin edits and member name changes: find what changed and send it ----- */
  function msgOf(r) {
    var d = r.data || {}, m = String(d.message || d.msg || d.error || '');
    if (d.code === '23503') return 'This is still in use (for example a plan that members are on), so it cannot be deleted.';
    return r.status === 0 ? 'Could not reach the server.' : (m || 'The server refused the change.');
  }
  function planRow(p, i) { return { id: p.id, name: p.name, price: p.price, surveys: p.surveys, popular: !!p.popular, description: p.desc || '', features: p.features || [], position: i + 1 }; }
  function surveyRow(x) { return { id: x.id, title: x.title, category: x.category || 'General', minutes: parseInt(x.minutes, 10) || 4, status: x.status === 'published' ? 'published' : 'draft', description: x.desc || '', questions: x.questions || [], attachments: x.attachments || [], ai_sources: x.aiSources || [], updated_at: new Date().toISOString() }; }
  function upsert(t, row) { return function () { return Q.sb.rest(t + '?on_conflict=id', { method: 'POST', body: row, headers: { Prefer: 'resolution=merge-duplicates,return=minimal' } }); }; }
  function remove(t, id) { return function () { return Q.sb.rest(t + '?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }); }; }
  function patch(t, where, row) { return function () { return Q.sb.rest(t + '?' + where, { method: 'PATCH', body: row, headers: { Prefer: 'return=minimal' } }); }; }
  function call(fn, args) { return function () { return Q.sb.rpc(fn, args); }; }
  function jobsFor(db, me) {
    var jobs = [], i;
    if (me.role === 'admin') {
      db.plans.forEach(function (p, ix) { if (snap.plans[p.id] !== sig(p) + '|' + ix) jobs.push(upsert('plans', planRow(p, ix))); });
      Object.keys(snap.plans).forEach(function (id) { if (!db.plans.some(function (p) { return p.id === id; })) jobs.push(remove('plans', id)); });
      db.surveys.forEach(function (x) { if (snap.surveys[x.id] !== sig(x)) jobs.push(upsert('surveys', surveyRow(x))); });
      Object.keys(snap.surveys).forEach(function (id) { if (!db.surveys.some(function (x) { return x.id === id; })) jobs.push(remove('surveys', id)); });
      if (sig(db.settings) !== snap.settings) {
        var c = db.settings;
        jobs.push(patch('settings', 'id=eq.1', { yearly_discount: c.yearlyDiscount, ref_rate: c.refRate, ref_hold_days: c.refHoldDays, min_payout: c.minPayout, survey_reward: c.surveyReward, rates: c.rates }));
      }
      db.users.forEach(function (u) { var o = snap.users[u.id]; if (o && o.status !== u.status && u.role !== 'admin') jobs.push(call('admin_set_user_status', { p_user: u.id, p_status: u.status })); });
      Object.keys(snap.users).forEach(function (id) { if (snap.users[id].role === 'member' && !db.users.some(function (u) { return u.id === id; })) jobs.push(call('admin_delete_user', { p_user: id })); });
      db.payments.forEach(function (x) { if (snap.payments[x.id] === 'paid' && x.status === 'refunded') jobs.push(call('admin_refund_payment', { p_id: x.id })); });
      db.payouts.forEach(function (x) { if (snap.payouts[x.id] === 'requested' && (x.status === 'paid' || x.status === 'rejected')) jobs.push(call('admin_process_payout', { p_id: x.id, p_status: x.status })); });
    } else {
      for (i = 0; i < db.users.length; i++) { var u2 = db.users[i], o2 = snap.users[u2.id]; if (u2.id === me.id && o2 && o2.name !== u2.name) jobs.push(patch('profiles', 'id=eq.' + encodeURIComponent(me.id), { name: u2.name })); }
    }
    return jobs;
  }
  var baseSave = Q.save;
  Q.save = function (db) {
    baseSave(db);
    if (!db || !db._server || !snap) return;
    var me = Q.user(); if (!me) return;
    var jobs = jobsFor(db, me); if (!jobs.length) return;
    takeSnap(db);
    queue = queue.then(function () {
      var chain = Promise.resolve(true);
      jobs.forEach(function (j) { chain = chain.then(function (ok) { if (!ok) return false; return j().then(function (r) { if (r.ok) return true; Q.toast('Not saved: ' + msgOf(r), 'err'); return false; }); }); });
      return chain.then(function (ok) { if (!ok) setTimeout(function () { Q.hydrate().then(function () { location.reload(); }); }, 1800); });
    });
  };
  Q.resetDemo = function () { /* the live database cannot be reset from the browser */ };

  /* ----- profile, payout details and password (Settings page) ----- */
  Q.updateProfileAsync = function (f) {
    var me = Q.user(); if (!me) return Promise.resolve({ error: 'Please log in again.' });
    var row = {};
    if ('name' in f) row.name = f.name; if ('phone' in f) row.phone = f.phone || null;
    if ('bank' in f) row.bank_name = f.bank || null; if ('accountNumber' in f) row.account_number = f.accountNumber || null; if ('accountName' in f) row.account_name = f.accountName || null;
    return Q.sb.rest('profiles?id=eq.' + encodeURIComponent(me.id), { method: 'PATCH', body: row, headers: { Prefer: 'return=minimal' } }).then(function (r) {
      if (!r.ok) {
        var d = r.data || {}, m = String(d.message || '');
        if (d.code === '23514') return { error: /account_number/.test(m) ? 'The account number must be 6 to 20 digits.' : /phone/.test(m) ? 'Enter a valid phone number.' : 'Please check what you entered.' };
        return { error: errMsg0(r) };
      }
      return Q.hydrate().then(function () { return { ok: true }; });
    });
  };
  function errMsg0(r) { var d = r.data || {}; return r.status === 0 ? 'Could not reach the server. Check your internet connection.' : (d.message || d.msg || 'Something went wrong. Please try again.'); }
  Q.changePasswordAsync = function (current, next) {
    var me = Q.user(); if (!me) return Promise.resolve({ error: 'Please log in again.' });
    // prove it is really them by signing in with the current password, then set the new one
    return Q.sb.api('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: me.email, password: current } }).then(function (r) {
      if (!r.ok || !r.data || !r.data.access_token) return { error: r.status === 0 ? 'Could not reach the server. Check your internet connection.' : 'Your current password is not correct.' };
      return Q.sb.api('/auth/v1/user', { method: 'PUT', token: r.data.access_token, body: { password: next } }).then(function (u) {
        if (!u.ok) { var c = (u.data && u.data.error_code) || ''; return { error: c === 'same_password' ? 'Choose a password you have not used before.' : (c === 'weak_password' ? 'Choose a stronger password.' : errMsg0(u)) }; }
        return { ok: true };
      });
    });
  };

  /* ----- member actions ----- */
  function errMsg(r) { var d = r.data || {}; return r.status === 0 ? 'Could not reach the server. Check your internet connection.' : (d.message || d.msg || 'Something went wrong. Please try again.'); }
  Q.submitAsync = function (surveyId, answers) {
    return Q.sb.rpc('submit_survey', { p_survey: surveyId, p_answers: answers }).then(function (r) {
      if (!r.ok) return { error: errMsg(r) };
      var reward = (r.data && r.data.reward) || 0;
      return Q.hydrate().then(function () { return { reward: reward }; });
    });
  };
  Q.requestPayoutAsync = function (bank) {
    var me = Q.user(), code = Q.currency(), bal = Q.earnings(me.id).balance;
    return Q.sb.rpc('request_payout', { p_bank: bank.bankName, p_account_name: bank.accountName, p_account_number: bank.accountNumber, p_currency: code, p_local: Q.convert(bal, code, false) }).then(function (r) {
      if (!r.ok) return { error: errMsg(r) };
      return Q.hydrate().then(function () { return { ok: true }; });
    });
  };
  function fn(path, body) {
    return Q.sb.token().then(function (t) {
      if (!t) return { ok: false, status: 401, data: { error: 'Please log in again.' } };
      return fetch(Q.SUPABASE_URL.replace(/\/+$/, '') + '/functions/v1/paystack/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: Q.SUPABASE_KEY, Authorization: 'Bearer ' + t }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); })
        .catch(function () { return { ok: false, status: 0, data: {} }; });
    });
  }
  Q.paystackInit = function (planId, cycle) {
    return fn('init', { plan: planId, cycle: cycle, currency: Q.currency() }).then(function (r) { return r.ok ? r.data : { error: r.status === 0 ? 'Could not reach the server. Check your internet connection.' : ((r.data && r.data.error) || 'Could not start the payment.') }; });
  };
  Q.paystackVerify = function (reference) {
    return fn('verify', { reference: reference }).then(function (r) { var d = r.data || {}; if (r.status === 0) d = { ok: false, error: 'Could not reach the server.' }; return d; });
  };
})();
