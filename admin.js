(function () {
  var me = Q.requireAdmin(); if (!me) return;
  var $ = Q.$, esc = Q.esc, money = Q.money, DAY = Q.DAY;

  var TITLES = {
    overview: ['Dashboard', ''],
    members: ['Members', 'Everyone who has created an account.'],
    surveys: ['Surveys', 'Create, publish and manage the survey library.'],
    responses: ['Responses', 'Results for each survey.'],
    payments: ['Payments', 'Every charge in USD, with the amount members paid in their own currency.'],
    referrals: ['Referrals', 'Invite commissions and withdrawal requests.'],
    earnings: ['Daily earnings', 'Net earnings per day in USD, after refunds.'],
    plans: ['Plans', 'Set prices, limits and what each plan includes.'],
    settings: ['Settings', 'Security, backup and demo data.']
  };
  var PLAN_COLORS = ['#1D4FB8', '#77AEFF', '#1E7B66', '#8FA3C4'];
  var state = { q: '', plan: 'all', survey: null };
  var views = {};

  $('#meName').textContent = me.name;
  $('#meEmail').textContent = me.email;
  $('#admOut').addEventListener('click', function () { Q.logout(); location.href = 'login.html'; });

  /* ---------- helpers ---------- */
  function uname(db, id) { var u = db.users.filter(function (x) { return x.id === id; })[0]; return u ? u.name : 'Deleted member'; }
  function sum(arr) { return arr.reduce(function (t, p) { return t + p.amount; }, 0); }
  function confirmBox(title, text, okLabel, cb) {
    var m = Q.modal('<h3>' + esc(title) + '</h3><p class="muted">' + esc(text) + '</p><div class="modal-actions"><button class="btn btn-line" data-close type="button">Cancel</button><button class="btn btn-danger" id="okBtn" type="button">' + esc(okLabel) + '</button></div>');
    $('#okBtn', m.el).addEventListener('click', function () { m.close(); cb(); });
  }
  function setHead(key, actions) {
    $('#vTitle').textContent = TITLES[key][0]; $('#vSub').textContent = TITLES[key][1];
    $('#vActions').innerHTML = actions || '';
    document.title = TITLES[key][0] + ' | Payvey admin';
  }
  function initials(n) { return String(n || '?').split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 2).toUpperCase(); }
  function hue(n) { var h = 0, t = String(n); for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 360; return h; }
  function av(n) { return '<span class="hav" style="--h:' + hue(n) + '">' + esc(initials(n)) + '</span>'; }
  function empty(msg) { return '<div class="empty">' + esc(msg) + '</div>'; }

  /* ---------- overview (see js/admin-home.js) ---------- */
  views.overview = function () { setHead('overview'); AdminHome.render(); };

  /* ---------- members ---------- */
  views.members = function () {
    state.mview = state.mview || 'cards';
    setHead('members', '<div class="seg-ctl" role="group" aria-label="Layout"><button type="button" data-mv="cards" aria-pressed="' + (state.mview === 'cards') + '">Cards</button><button type="button" data-mv="table" aria-pressed="' + (state.mview === 'table') + '">Table</button></div> <button class="btn btn-line" id="expMembers" type="button">Export CSV</button>');
    var db = Q.load();
    $('#view').innerHTML =
      '<div class="toolbar"><input id="mq" type="search" placeholder="Search name or email" value="' + esc(state.q) + '" aria-label="Search members">' +
      '<select id="mp" aria-label="Filter by plan"><option value="all">All members</option><option value="none">No active plan</option>' +
      db.plans.map(function (p) { return '<option value="' + p.id + '"' + (state.plan === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="tbl-wrap" id="mTable"></div>';
    $('#mp').value = state.plan;
    function rows() {
      var d = Q.load(), q = state.q.trim().toLowerCase();
      return d.users.filter(function (u) {
        if (u.role !== 'member') return false;
        if (q && (u.name + ' ' + u.email).toLowerCase().indexOf(q) < 0) return false;
        var s = Q.activeSub(u);
        if (state.plan === 'none') return !s;
        if (state.plan !== 'all') return s && s.planId === state.plan;
        return true;
      }).sort(function (a, b) { return b.created - a.created; });
    }
    function draw() {
      var d = Q.load(), list = rows();
      var tableHtml = !list.length ? empty('No members match this filter.') :
        '<table class="tbl"><thead><tr><th>Member</th><th>Plan</th><th>Surveys done</th><th>Joined</th><th>Status</th><th></th></tr></thead><tbody>' +
        list.map(function (u) {
          var s = Q.activeSub(u), plan = s ? d.plans.filter(function (p) { return p.id === s.planId; })[0] : null;
          var n = d.responses.filter(function (r) { return r.userId === u.id; }).length;
          return '<tr><td><strong>' + esc(u.name) + '</strong><span class="sub">' + esc(u.email) + '</span></td>' +
            '<td>' + (plan ? '<span class="pill pill-green">' + esc(plan.name) + '</span>' : '<span class="pill">None</span>') + '</td>' +
            '<td>' + n + '</td><td>' + Q.date(u.created) + '</td>' +
            '<td><span class="pill ' + (u.status === 'active' ? 'pill-green' : 'pill-red') + '">' + (u.status === 'active' ? 'Active' : 'Suspended') + '</span></td>' +
            '<td class="act"><button class="btn btn-line btn-sm" data-act="view" data-id="' + u.id + '" type="button">Details</button>' +
            '<button class="btn btn-line btn-sm" data-act="toggle" data-id="' + u.id + '" type="button">' + (u.status === 'active' ? 'Suspend' : 'Restore') + '</button>' +
            '<button class="btn btn-danger btn-sm" data-act="del" data-id="' + u.id + '" type="button">Remove</button></td></tr>';
        }).join('') + '</tbody></table>';
      var cards = '<div class="cardgrid">' + list.map(function (u, i) {
        var s2 = Q.activeSub(u), plan = s2 ? d.plans.filter(function (p) { return p.id === s2.planId; })[0] : null, n = d.responses.filter(function (r) { return r.userId === u.id; }).length;
        return '<article class="mcard"><div class="mc-top">' + av(u.name) + '<div><strong>' + esc(u.name) + '</strong><small>' + esc(u.email) + '</small></div><span class="pill ' + (u.status === 'active' ? 'pill-green' : 'pill-red') + '">' + (u.status === 'active' ? 'Active' : 'Suspended') + '</span></div>' +
          '<div class="mc-stats"><div><b>' + (plan ? esc(plan.name) : 'None') + '</b><small>Plan</small></div><div><b>' + n + '</b><small>Surveys</small></div><div><b>' + Q.shortDate(u.created) + '</b><small>Joined</small></div></div>' +
          '<div class="mc-act"><button class="btn btn-line btn-sm" data-act="view" data-id="' + u.id + '" type="button">Details</button><button class="btn btn-line btn-sm" data-act="toggle" data-id="' + u.id + '" type="button">' + (u.status === 'active' ? 'Suspend' : 'Restore') + '</button><button class="btn btn-danger btn-sm" data-act="del" data-id="' + u.id + '" type="button">Remove</button></div></article>';
      }).join('') + '</div>';
      $('#mTable').innerHTML = (!list.length || state.mview === 'table') ? tableHtml : cards;
      $('#mTable').classList.toggle('plain', state.mview !== 'table');
    }
    draw();
    Q.$$('[data-mv]').forEach(function (b) { b.addEventListener('click', function () { state.mview = b.getAttribute('data-mv'); views.members(); }); });
    $('#mq').addEventListener('input', function (e) { state.q = e.target.value; draw(); });
    $('#mp').addEventListener('change', function (e) { state.plan = e.target.value; draw(); });
    $('#expMembers').addEventListener('click', function () {
      var d = Q.load();
      Q.csv([['Name', 'Email', 'Plan', 'Status', 'Joined']].concat(rows().map(function (u) {
        var s = Q.activeSub(u); return [u.name, u.email, s ? s.planId : 'none', u.status, new Date(u.created).toISOString().slice(0, 10)];
      })), 'payvey-members.csv');
    });
    $('#mTable').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var d = Q.load(), u = d.users.filter(function (x) { return x.id === b.dataset.id; })[0]; if (!u) return;
      if (b.dataset.act === 'toggle') {
        Q.updateUser(u.id, { status: u.status === 'active' ? 'suspended' : 'active' });
        Q.toast(u.status === 'active' ? u.name + ' suspended' : u.name + ' restored'); draw();
      } else if (b.dataset.act === 'del') {
        confirmBox('Remove ' + u.name + '?', 'This deletes the account and their survey answers. Payment records are kept for your books.', 'Remove member', function () {
          var dd = Q.load();
          dd.users = dd.users.filter(function (x) { return x.id !== u.id; });
          dd.responses = dd.responses.filter(function (r) { return r.userId !== u.id; });
          Q.save(dd); Q.toast('Member removed'); draw();
        });
      } else {
        var s = Q.activeSub(u), pays = d.payments.filter(function (p) { return p.userId === u.id; });
        var m = Q.modal('<h3>' + esc(u.name) + '</h3><p class="muted">' + esc(u.email) + '</p>' +
          '<div class="list-row"><span>Joined</span><strong>' + Q.date(u.created) + '</strong></div>' +
          '<div class="list-row"><span>Current plan</span><strong>' + (s ? esc(Q.plan(s.planId).name) + ' until ' + Q.date(s.end) : 'None') + '</strong></div>' +
          '<div class="list-row"><span>Surveys used this period</span><strong>' + (s ? s.used : 0) + '</strong></div>' +
          '<div class="list-row"><span>Total paid</span><strong>' + money(sum(pays.filter(function (p) { return p.status === 'paid'; }))) + '</strong></div>' +
          '<div class="modal-actions"><button class="btn btn-ink" data-close type="button">Close</button></div>');
        void m;
      }
    });
  };

  /* ---------- surveys ---------- */
  function openBuilder(existing) {
    var draft = existing ? JSON.parse(JSON.stringify(existing)) : { id: Q.uid('sv'), title: '', category: '', minutes: 4, status: 'draft', desc: '', attachments: [], questions: [{ id: 'q1', type: 'single', text: '', options: ['', ''], attachments: [] }] };
    var m = Q.modal('<div id="bld"></div><input type="file" id="fImg" accept="image/png,image/jpeg,image/webp,image/gif" hidden><input type="file" id="fVid" accept="video/mp4,video/webm,video/quicktime" hidden>', true), box = $('#bld', m.el);
    var pending = null;
    function getList(own) { var t = own === 's' ? draft : draft.questions[+own]; t.attachments = t.attachments || []; return t.attachments; }
    function attList(list, own) {
      var rows = (list || []).map(function (a, i) {
        var name = a.type === 'image' ? 'Image: ' + esc(a.name || '') : a.type === 'video' ? 'Video: ' + esc(a.name || '') : a.type === 'embed' ? 'Video link: ' + esc(a.url) : 'Link: ' + esc(a.label || a.url);
        return '<div class="att-row" data-own="' + own + '" data-ai="' + i + '">' + (a.type === 'image' ? '<img class="thumb" data-mid="' + esc(a.mid) + '" alt="">' : '') +
          '<span class="t">' + name + '</span><button class="btn btn-danger btn-sm att-del" type="button">Remove</button></div>';
      }).join('');
      return '<div class="attbox"><div class="att-btns">' +
        '<button class="btn btn-line btn-sm att-add" data-k="image" data-own="' + own + '" type="button">Upload image</button>' +
        '<button class="btn btn-line btn-sm att-add" data-k="video" data-own="' + own + '" type="button">Upload video</button>' +
        '<button class="btn btn-line btn-sm att-add" data-k="vlink" data-own="' + own + '" type="button">Video link</button>' +
        '<button class="btn btn-line btn-sm att-add" data-k="link" data-own="' + own + '" type="button">Add link</button></div>' + rows + '</div>';
    }
    function askLink(kind, done) {
      var isVideo = kind === 'vlink';
      var lm = Q.modal('<h3>' + (isVideo ? 'Add a video link' : 'Add a link') + '</h3><div id="lkErr"></div>' +
        '<div class="field"><label for="lkUrl">Web address</label><input id="lkUrl" type="url" inputmode="url" placeholder="https://"></div>' +
        (isVideo ? '<p class="muted" style="font-size:.9rem;margin:0">Paste a YouTube or Vimeo link, or a direct .mp4 or .webm link.</p>' : '<div class="field"><label for="lkLabel">Button text</label><input id="lkLabel" placeholder="Read the full article"></div>') +
        '<div class="modal-actions"><button class="btn btn-line" data-close type="button">Cancel</button><button class="btn btn-ink" id="lkAdd" type="button">Add</button></div>');
      $('#lkAdd', lm.el).addEventListener('click', function () {
        var raw = $('#lkUrl', lm.el).value, att;
        if (isVideo) { att = Q.parseVideoUrl(raw); if (!att) { $('#lkErr', lm.el).innerHTML = '<div class="alert alert-err">That does not look like a YouTube, Vimeo or .mp4 link.</div>'; return; } }
        else {
          var url = Q.safeUrl(raw); if (!url) { $('#lkErr', lm.el).innerHTML = '<div class="alert alert-err">Enter a valid web address.</div>'; return; }
          att = { type: 'link', url: url, label: $('#lkLabel', lm.el).value.trim() || 'Open link' };
        }
        lm.close(); done(att);
      });
    }
    function onFile(kind, input) {
      var f = input.files[0]; input.value = '';
      if (!f || !pending) return;
      var own = pending.own; pending = null;
      var okType = kind === 'image' ? /^image\/(jpeg|png|webp|gif)$/.test(f.type) : /^video\/(mp4|webm|quicktime)$/.test(f.type);
      if (!okType) { Q.toast(kind === 'image' ? 'Use a JPG, PNG, WebP or GIF image.' : 'Use an MP4 or WebM video.', 'err'); return; }
      if (f.size > (kind === 'image' ? 15 : 50) * 1048576) { Q.toast((kind === 'image' ? 'Images' : 'Videos') + ' can be up to ' + (kind === 'image' ? 15 : 50) + ' MB here.', 'err'); return; }
      Q.toast('Uploading ' + f.name + '...');
      (kind === 'image' ? Q.media.compressImage(f) : Promise.resolve(f)).then(function (blob) { return Q.media.put(blob); }).then(function (id) {
        sync(); getList(own).push({ type: kind, mid: id, name: f.name }); paint(); Q.toast('Added');
      }).catch(function () { Q.toast('Could not save that file. Your browser storage may be full.', 'err'); });
    }
    function typeSel(t) {
      return [['single', 'Single choice'], ['multi', 'Multiple choice'], ['rating', 'Rating 1 to 5'], ['text', 'Short text']].map(function (o) { return '<option value="' + o[0] + '"' + (t === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
    }
    function paint() {
      box.innerHTML = '<h3>' + (existing ? 'Edit survey' : 'New survey') + '</h3><div id="bErr"></div>' +
        '<div class="row"><div class="field"><label for="bt">Title</label><input id="bt" value="' + esc(draft.title) + '"></div><div class="field"><label for="bc">Category</label><input id="bc" value="' + esc(draft.category) + '" placeholder="Consumer, Workplace..."></div></div>' +
        '<div class="row"><div class="field"><label for="bm">Minutes to complete</label><input id="bm" type="number" min="1" max="60" value="' + esc(draft.minutes) + '"></div>' +
        '<div class="field"><label for="bs">Status</label><select id="bs"><option value="draft"' + (draft.status === 'draft' ? ' selected' : '') + '>Draft (hidden from members)</option><option value="published"' + (draft.status === 'published' ? ' selected' : '') + '>Published</option></select></div></div>' +
        '<div class="field"><label for="bd">Description</label><textarea id="bd" style="min-height:70px">' + esc(draft.desc) + '</textarea></div>' +
        '<div class="field"><label>Intro media (shown before the first question)</label>' + attList(draft.attachments, 's') + '</div>' +
        '<h4>Questions</h4>' + draft.questions.map(function (q, i) {
          var choice = q.type === 'single' || q.type === 'multi';
          return '<div class="bq" data-i="' + i + '"><div class="bq-top"><select class="bq-type" aria-label="Question type">' + typeSel(q.type) + '</select>' +
            '<button class="btn btn-danger btn-sm bq-del" type="button"' + (draft.questions.length < 2 ? ' disabled' : '') + '>Remove</button></div>' +
            '<input class="bq-text" placeholder="Question ' + (i + 1) + '" value="' + esc(q.text) + '" aria-label="Question text">' +
            (choice ? '<textarea class="bq-opts" placeholder="One answer option per line" aria-label="Answer options">' + esc((q.options || []).join('\n')) + '</textarea>' : '') +
            attList(q.attachments, i) + '</div>';
        }).join('') +
        '<button class="btn btn-line btn-sm" id="bAdd" type="button">Add question</button>' +
        '<div class="modal-actions"><button class="btn btn-line" data-close type="button">Cancel</button><button class="btn btn-ink" id="bSave" type="button">Save survey</button></div>';
      Q.hydrate(box);
    }
    function sync() {
      draft.title = $('#bt', box).value.trim(); draft.category = $('#bc', box).value.trim();
      draft.minutes = Math.max(1, parseInt($('#bm', box).value, 10) || 1); draft.status = $('#bs', box).value; draft.desc = $('#bd', box).value.trim();
      Q.$$('.bq', box).forEach(function (el, i) {
        var q = draft.questions[i]; q.type = $('.bq-type', el).value; q.text = $('.bq-text', el).value.trim();
        var o = $('.bq-opts', el); if (o) q.options = o.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
        if (q.type === 'rating' || q.type === 'text') q.options = [];
        else if (!o && (!q.options || !q.options.length)) q.options = ['', ''];
      });
    }
    paint();
    box.addEventListener('change', function (e) { if (e.target.classList.contains('bq-type')) { sync(); paint(); } });
    $('#fImg', m.el).addEventListener('change', function (e) { onFile('image', e.target); });
    $('#fVid', m.el).addEventListener('change', function (e) { onFile('video', e.target); });
    box.addEventListener('click', function (e) {
      var add = e.target.closest('.att-add');
      if (add) {
        sync(); var own = add.dataset.own, k = add.dataset.k;
        if (k === 'image' || k === 'video') { pending = { own: own }; $(k === 'image' ? '#fImg' : '#fVid', m.el).click(); }
        else askLink(k, function (att) { getList(own).push(att); sync(); paint(); });
        return;
      }
      var rm = e.target.closest('.att-del');
      if (rm) { sync(); var row = rm.closest('.att-row'); getList(row.dataset.own).splice(+row.dataset.ai, 1); paint(); return; }
      if (e.target.id === 'bAdd') { sync(); draft.questions.push({ id: Q.uid('q'), type: 'single', text: '', options: ['', ''], attachments: [] }); paint(); return; }
      var del = e.target.closest('.bq-del');
      if (del) { sync(); draft.questions.splice(+del.closest('.bq').dataset.i, 1); paint(); return; }
      if (e.target.id === 'bSave') {
        sync();
        var err = '';
        if (!draft.title) err = 'Give the survey a title.';
        else if (!draft.category) err = 'Add a category.';
        else draft.questions.some(function (q, i) {
          if (!q.text) { err = 'Question ' + (i + 1) + ' needs text.'; return true; }
          if ((q.type === 'single' || q.type === 'multi') && q.options.length < 2) { err = 'Question ' + (i + 1) + ' needs at least two answer options.'; return true; }
          return false;
        });
        if (err) { $('#bErr', box).innerHTML = '<div class="alert alert-err" role="alert">' + esc(err) + '</div>'; box.parentNode.scrollTop = 0; return; }
        if (existing) { var keep = Q.mediaIds(draft); Q.mediaIds(existing).forEach(function (id) { if (keep.indexOf(id) < 0) Q.media.del(id); }); }
        var db = Q.load(), at = db.surveys.map(function (s) { return s.id; }).indexOf(draft.id);
        if (at > -1) db.surveys[at] = draft; else db.surveys.push(draft);
        Q.save(db); m.close(); Q.toast('Survey saved'); views.surveys();
      }
    });
  }

  /* ---------- AI survey writer ---------- */
  function aiCfg() { try { return JSON.parse(localStorage.getItem('payvey_ai') || '{}'); } catch (e) { return {}; } }
  function openAI() {
    var cfg = aiCfg();
    var m = Q.modal('<h3>Create a survey with AI</h3>' +
      '<p class="muted" style="margin-top:0">The AI searches the web, then writes a draft survey. It stays a draft until you review and publish it.</p><div id="aiMsg"></div>' +
      '<div class="field"><label for="aiTopic">Topic (leave empty to let the AI pick one)</label><input id="aiTopic" maxlength="160" placeholder="e.g. mobile money habits in West Africa"></div>' +
      '<div class="row"><div class="field"><label for="aiCat">Category (optional)</label><input id="aiCat" maxlength="30"></div>' +
      '<div class="field"><label for="aiN">Questions</label><select id="aiN"><option>5</option><option selected>6</option><option>8</option><option>10</option></select></div></div>' +
      '<div class="modal-actions"><button class="btn btn-line" data-close type="button">Cancel</button><button class="btn btn-ink" id="aiGo" type="button">Generate draft</button></div>');
    var box = $('#aiMsg', m.el), go = $('#aiGo', m.el);
    var note = function (t, c) { box.innerHTML = '<div class="alert alert-' + c + '" role="alert">' + esc(t) + '</div>'; };
    if (!cfg.url || !cfg.key) note('Set up the AI server first: open Settings and fill in the AI survey writer panel.', 'err');
    go.addEventListener('click', function () {
      if (!cfg.url || !cfg.key) return note('Set up the AI server first in Settings.', 'err');
      go.disabled = true; go.textContent = 'Searching and writing... (up to a minute)'; box.innerHTML = '';
      var db = Q.load();
      fetch(cfg.url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Admin-Key': cfg.key },
        body: JSON.stringify({ topic: $('#aiTopic', m.el).value, category: $('#aiCat', m.el).value, count: $('#aiN', m.el).value, existing: db.surveys.map(function (x) { return x.title; }) }) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || 'Server error ' + r.status); return j; }); })
        .then(function (j) {
          var sv = Q.aiToSurvey(j.survey, j.sources);
          box.innerHTML = '';
          m.close();
          var m2 = Q.modal('<h3>Draft ready</h3><p class="muted" style="margin-top:0"><strong>' + esc(sv.title) + '</strong> with ' + sv.questions.length + ' questions. Check the facts and wording before you publish.</p>' +
            (sv.aiSources.length ? '<p style="margin:0 0 6px"><strong>Pages the AI read:</strong></p><ul style="margin:0 0 14px;padding-left:18px">' + sv.aiSources.map(function (x) { return '<li><a href="' + esc(Q.safeUrl(x.url) || '#') + '" target="_blank" rel="noopener noreferrer">' + esc(x.title) + '</a></li>'; }).join('') + '</ul>' : '') +
            '<div class="modal-actions"><button class="btn btn-ink" id="aiOpen" type="button">Review and edit</button></div>');
          $('#aiOpen', m2.el).addEventListener('click', function () { m2.close(); openBuilder(sv); });
        })
        .catch(function (e) { go.disabled = false; go.textContent = 'Generate draft'; note(e && e.message === 'Failed to fetch' ? 'Could not reach the AI server. Check the address in Settings and that the server is running.' : (e.message || 'Something went wrong.'), 'err'); });
    });
  }

  function openImport() {
    var m = Q.modal('<h3>Import a survey</h3><p class="muted" style="margin-top:0">Paste the survey text you got from Claude. It becomes a draft that you can check and edit before publishing.</p><div id="imMsg"></div>' +
      '<div class="field"><label for="imText">Survey text</label><textarea id="imText" rows="9" spellcheck="false" placeholder="{ &quot;title&quot;: ... }"></textarea></div>' +
      '<div class="modal-actions"><button class="btn btn-line" data-close type="button">Cancel</button><button class="btn btn-ink" id="imGo" type="button">Import as draft</button></div>');
    $('#imGo', m.el).addEventListener('click', function () {
      try { var sv = Q.importSurvey($('#imText', m.el).value); m.close(); openBuilder(sv); }
      catch (e) { $('#imMsg', m.el).innerHTML = '<div class="alert alert-err" role="alert">' + esc(e.message) + '</div>'; }
    });
  }

  views.surveys = function () {
    setHead('surveys', '<button class="btn btn-line" id="imSv" type="button">Import</button> <button class="btn btn-line" id="aiSv" type="button">Create with AI</button> <button class="btn btn-ink" id="newSv" type="button">New survey</button>');
    var db = Q.load(), act = Math.max(1, db.users.filter(function (u) { return u.role === 'member' && Q.activeSub(u); }).length);
    $('#view').innerHTML = !db.surveys.length ? empty('No surveys yet. Create the first one.') :
      '<div class="cardgrid" id="svCards">' + db.surveys.map(function (s, i) {
        var n = db.responses.filter(function (r) { return r.surveyId === s.id; }).length, pub = s.status === 'published';
        return '<article class="scard c' + (i % 3) + '"><div class="sc-top"><span class="chip ' + (pub ? 'up' : 'flat') + '">' + (pub ? 'Published' : 'Draft') + '</span><span class="muted">' + esc(s.category) + '</span></div>' +
          '<h3>' + esc(s.title) + '</h3><p class="sc-meta">' + s.questions.length + ' questions &middot; ' + s.minutes + ' min</p>' +
          '<div class="sc-stats"><div><b>' + n + '</b><small>Responses</small></div><div><b>' + Math.min(100, Math.round(n / act * 100)) + '%</b><small>Reach</small></div></div>' +
          '<div class="sc-act"><a class="btn btn-line btn-sm" href="survey.html?id=' + s.id + '">Preview</a><button class="btn btn-line btn-sm" data-a="edit" data-id="' + s.id + '" type="button">Edit</button>' +
          '<button class="btn btn-line btn-sm" data-a="pub" data-id="' + s.id + '" type="button">' + (pub ? 'Unpublish' : 'Publish') + '</button><button class="btn btn-danger btn-sm" data-a="del" data-id="' + s.id + '" type="button">Delete</button></div></article>';
      }).join('') + '<button class="newtile" id="newTile" type="button"><span>+</span>New survey</button></div>';
    if ($('#newTile')) $('#newTile').addEventListener('click', function () { openBuilder(null); });
    $('#imSv').addEventListener('click', openImport);
    $('#aiSv').addEventListener('click', openAI);
    $('#newSv').addEventListener('click', function () { openBuilder(null); });
    var tbl = $('#svCards'); if (!tbl) return;
    tbl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return;
      var d = Q.load(), s = d.surveys.filter(function (x) { return x.id === b.dataset.id; })[0]; if (!s) return;
      if (b.dataset.a === 'edit') openBuilder(s);
      else if (b.dataset.a === 'pub') { s.status = s.status === 'published' ? 'draft' : 'published'; Q.save(d); Q.toast(s.status === 'published' ? 'Survey published' : 'Survey moved to drafts'); views.surveys(); }
      else confirmBox('Delete "' + s.title + '"?', 'The survey and all of its responses will be removed. This cannot be undone.', 'Delete survey', function () {
        Q.mediaIds(s).forEach(function (id) { Q.media.del(id); });
        var dd = Q.load();
        dd.surveys = dd.surveys.filter(function (x) { return x.id !== s.id; });
        dd.responses = dd.responses.filter(function (r) { return r.surveyId !== s.id; });
        Q.save(dd); Q.toast('Survey deleted'); views.surveys();
      });
    });
  };

  /* ---------- responses ---------- */
  views.responses = function () {
    var db = Q.load();
    if (!db.surveys.length) { setHead('responses'); $('#view').innerHTML = empty('Create a survey to start collecting responses.'); return; }
    if (!state.survey || !db.surveys.some(function (s) { return s.id === state.survey; })) state.survey = db.surveys[0].id;
    setHead('responses', '<button class="btn btn-line" id="expRes" type="button">Export CSV</button>');
    var st = Q.stats(state.survey);
    var body = st.questions.map(function (r) {
      var q = r.q, h = '<div class="panel" style="margin-bottom:18px"><div class="ph"><h3>' + esc(q.text) + '</h3><small>' + r.answered + ' answered</small></div>';
      if (q.type === 'single' || q.type === 'multi') {
        h += q.options.map(function (o, i) {
          var pct = r.answered ? Math.round(r.counts[i] / r.answered * 100) : 0;
          return '<div class="hbar"><span class="t">' + esc(o) + '</span><span class="track"><i style="width:' + pct + '%"></i></span><em>' + pct + '% (' + r.counts[i] + ')</em></div>';
        }).join('');
      } else if (q.type === 'rating') {
        h += '<p class="muted" style="margin:0 0 8px">Average rating <strong style="color:var(--ink)">' + (r.avg ? r.avg.toFixed(2) : '0') + '</strong> out of 5</p>' +
          [1, 2, 3, 4, 5].map(function (v) {
            var pct = r.answered ? Math.round(r.counts[v - 1] / r.answered * 100) : 0;
            return '<div class="hbar gold"><span class="t">' + v + '</span><span class="track"><i style="width:' + pct + '%"></i></span><em>' + pct + '% (' + r.counts[v - 1] + ')</em></div>';
          }).join('');
      } else {
        h += r.texts.length ? '<div class="texts">' + r.texts.slice().reverse().map(function (t) { return '<div>' + esc(t) + '</div>'; }).join('') + '</div>' : '<p class="muted" style="margin:0">No written answers yet.</p>';
      }
      return h + '</div>';
    }).join('');
    $('#view').innerHTML = '<div class="toolbar"><select id="rs" aria-label="Choose survey">' +
      db.surveys.map(function (s) { return '<option value="' + s.id + '"' + (s.id === state.survey ? ' selected' : '') + '>' + esc(s.title) + '</option>'; }).join('') + '</select>' +
      '<span class="muted" style="align-self:center">' + st.n + ' response' + (st.n === 1 ? '' : 's') + '</span></div>' + (st.n ? body : empty('No responses for this survey yet.'));
    $('#rs').addEventListener('change', function (e) { state.survey = e.target.value; views.responses(); });
    $('#expRes').addEventListener('click', function () {
      var d = Q.load(), s = st.survey;
      var rows = [['Member', 'Email', 'Submitted'].concat(s.questions.map(function (q) { return q.text; }))];
      d.responses.filter(function (r) { return r.surveyId === s.id; }).forEach(function (r) {
        var u = d.users.filter(function (x) { return x.id === r.userId; })[0];
        rows.push([u ? u.name : 'Deleted member', u ? u.email : '', new Date(r.at).toISOString()].concat(s.questions.map(function (q) { return Q.answerText(q, r.answers[q.id]); })));
      });
      Q.csv(rows, 'payvey-' + s.id + '-responses.csv');
    });
  };

  /* ---------- payments ---------- */
  views.payments = function () {
    setHead('payments', '<button class="btn btn-line" id="expPay" type="button">Export CSV</button>');
    var db = Q.load();
    var paid = db.payments.filter(function (p) { return p.status === 'paid'; }), refunded = db.payments.filter(function (p) { return p.status !== 'paid'; });
    var list = db.payments.slice().sort(function (a, b) { return b.at - a.at; });
    $('#view').innerHTML =
      '<div class="sumrow"><div class="kpi"><small>Net revenue</small><b>' + money(sum(paid)) + '</b></div>' +
      '<div class="kpi"><small>Successful payments</small><b>' + paid.length + '</b></div>' +
      '<div class="kpi"><small>Refunded</small><b>' + money(sum(refunded)) + '</b></div></div>' +
      (!list.length ? empty('No payments yet.') :
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Receipt</th><th>Member</th><th>Plan</th><th>Date</th><th>Method</th><th>Amount</th><th>Status</th><th></th></tr></thead><tbody>' +
        list.map(function (p) {
          return '<tr><td>' + esc(p.receipt) + '</td><td>' + esc(uname(db, p.userId)) + '</td><td>' + esc(p.planName) + ' (' + p.cycle + ')</td><td>' + Q.date(p.at) + '</td><td>' + esc(p.brand) + ' ' + esc(p.last4) + '</td><td>' + money(p.amount) + (p.currency && p.currency !== 'USD' ? '<span class="sub">Paid ' + Q.fmtIn(p.localAmount, p.currency) + '</span>' : '') + '</td>' +
            '<td><span class="pill ' + (p.status === 'paid' ? 'pill-green' : 'pill-amber') + '">' + (p.status === 'paid' ? 'Paid' : 'Refunded') + '</span></td>' +
            '<td class="act">' + (p.status === 'paid' ? '<button class="btn btn-line btn-sm" data-id="' + p.id + '" type="button">Refund</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>');
    $('#expPay').addEventListener('click', function () {
      var d = Q.load();
      Q.csv([['Receipt', 'Member', 'Plan', 'Billing', 'Date', 'Amount (USD)', 'Status', 'Paid currency', 'Paid amount']].concat(list.map(function (p) {
        return [p.receipt, uname(d, p.userId), p.planName, p.cycle, new Date(p.at).toISOString().slice(0, 10), p.amount, p.status, p.currency || 'USD', p.localAmount || p.amount];
      })), 'payvey-payments.csv');
    });
    var tbl = $('#view .tbl'); if (!tbl) return;
    tbl.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-id]'); if (!b) return;
      var d = Q.load(), p = d.payments.filter(function (x) { return x.id === b.dataset.id; })[0]; if (!p) return;
      confirmBox('Refund ' + money(p.amount) + '?', 'This marks the payment as refunded and ends the member\'s access if it is their current plan.', 'Refund payment', function () {
        var dd = Q.load(), pay = dd.payments.filter(function (x) { return x.id === p.id; })[0]; pay.status = 'refunded';
        var u = dd.users.filter(function (x) { return x.id === pay.userId; })[0];
        if (u && u.sub && Math.abs(u.sub.start - pay.at) < 1000) u.sub = null;
        dd.referrals.forEach(function (r) { if (r.paymentId === pay.id && r.status === 'pending') r.status = 'reversed'; });
        Q.save(dd); Q.toast('Payment refunded'); views.payments();
      });
    });
  };

  /* ---------- daily earnings ---------- */
  function dailyRows(db, n) {
    var s0 = new Date(); s0.setHours(0, 0, 0, 0); var t0 = s0.getTime(), rows = [];
    for (var i = 0; i < n; i++) {
      var a = t0 - i * DAY, b = a + DAY;
      var all = db.payments.filter(function (p) { return p.at >= a && p.at < b; });
      var ref = all.filter(function (p) { return p.status !== 'paid'; });
      var gross = sum(all), refunds = sum(ref);
      rows.push({ a: a, count: all.length, gross: gross, refunds: refunds, net: gross - refunds });
    }
    return rows;
  }
  function netSum(rows) { return rows.reduce(function (t, r) { return t + r.net; }, 0); }
  views.earnings = function () {
    setHead('earnings', '<button class="btn btn-line" id="expEarn" type="button">Export CSV</button>');
    var db = Q.load(), rows = dailyRows(db, 30), chron = rows.slice().reverse();
    var today = rows[0], yest = rows[1], week = rows.slice(0, 7), weekTotal = netSum(week);
    var best = rows.reduce(function (m, r) { return r.net > m.net ? r : m; }, rows[0]);
    var diff = today.net - yest.net;
    var max = Math.max.apply(null, chron.map(function (r) { return r.net; }).concat([1]));
    var bars = chron.map(function (r, i) {
      return '<div class="bar" title="' + Q.shortDate(r.a) + ': ' + money(r.net) + '"><span style="height:' + Math.max(2, r.net / max * 100) + '%"></span><em>' + (i % 5 === 0 ? new Date(r.a).getDate() : '&nbsp;') + '</em></div>';
    }).join('');
    $('#view').innerHTML =
      '<div class="kpis">' +
      '<div class="kpi"><small>Earned today</small><b>' + money(today.net) + '</b><span class="' + (diff >= 0 ? '' : 'flat') + '">' + (diff >= 0 ? '+' : '-') + money(Math.abs(diff)) + ' vs yesterday</span></div>' +
      '<div class="kpi"><small>Yesterday</small><b>' + money(yest.net) + '</b><span class="flat">' + yest.count + ' payment' + (yest.count === 1 ? '' : 's') + '</span></div>' +
      '<div class="kpi"><small>Daily average, last 7 days</small><b>' + money(Math.round(weekTotal / 7)) + '</b><span class="flat">' + money(weekTotal) + ' this week</span></div>' +
      '<div class="kpi"><small>Best day, last 30 days</small><b>' + money(best.net) + '</b><span class="flat">' + Q.date(best.a) + '</span></div></div>' +
      '<div class="panel" style="margin-bottom:18px"><div class="ph"><h3>Net earnings per day</h3><small>Last 30 days, after refunds</small></div><div class="bars b30">' + bars + '</div></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Payments</th><th>Gross</th><th>Refunds</th><th>Net earnings</th></tr></thead><tbody>' +
      rows.map(function (r, i) {
        return '<tr><td><strong>' + Q.date(r.a) + '</strong>' + (i === 0 ? ' <span class="pill pill-amber">Today</span>' : '') + '</td><td>' + r.count + '</td><td>' + money(r.gross) + '</td><td>' + (r.refunds ? '-' + money(r.refunds) : money(0)) + '</td><td><strong>' + money(r.net) + '</strong></td></tr>';
      }).join('') + '</tbody></table></div>';
    $('#expEarn').addEventListener('click', function () {
      Q.csv([['Date', 'Payments', 'Gross', 'Refunds', 'Net']].concat(rows.map(function (r) {
        return [new Date(r.a).toISOString().slice(0, 10), r.count, r.gross, r.refunds, r.net];
      })), 'payvey-daily-earnings.csv');
    });
  };

  /* ---------- referrals ---------- */
  views.referrals = function () {
    setHead('referrals');
    var db = Q.load(), st = db.settings;
    var live = db.referrals.filter(function (r) { return Q.refStatus(r) !== 'reversed'; });
    var held = live.filter(function (r) { return Q.refStatus(r) === 'pending'; });
    var asked = db.payouts.filter(function (p) { return p.status === 'requested'; });
    var paidOut = db.payouts.filter(function (p) { return p.status === 'paid'; });
    var pays = db.payouts.slice().sort(function (a, b) { return b.at - a.at; });
    var refs = db.referrals.slice().sort(function (a, b) { return b.at - a.at; });
    var amt = function (list) { return list.reduce(function (t, x) { return t + x.amount; }, 0); };

    $('#view').innerHTML =
      '<div class="kpis">' +
      '<div class="kpi"><small>Commissions earned</small><b>' + money(amt(live)) + '</b><span class="flat">' + live.length + ' successful invites</span></div>' +
      '<div class="kpi"><small>Held (refund window)</small><b>' + money(amt(held)) + '</b><span class="flat">' + held.length + ' commission' + (held.length === 1 ? '' : 's') + '</span></div>' +
      '<div class="kpi"><small>Withdrawals waiting</small><b>' + money(amt(asked)) + '</b><span class="' + (asked.length ? '' : 'flat') + '">' + asked.length + ' request' + (asked.length === 1 ? '' : 's') + '</span></div>' +
      '<div class="kpi"><small>Paid out</small><b>' + money(amt(paidOut)) + '</b><span class="flat">' + paidOut.length + ' withdrawal' + (paidOut.length === 1 ? '' : 's') + '</span></div></div>' +
      '<div class="panel" style="margin-bottom:18px"><div class="ph"><h3>Program rules</h3><small>Applies to new invites</small></div>' +
      '<div class="row" style="grid-template-columns:repeat(3,1fr)"><div class="field"><label for="rr">Commission (% of first payment)</label><input id="rr" type="number" min="0" max="50" step="1" value="' + st.refRate + '"></div>' +
      '<div class="field"><label for="rh">Hold period (days)</label><input id="rh" type="number" min="0" max="60" step="1" value="' + st.refHoldDays + '"></div>' +
      '<div class="field"><label for="rm">Minimum withdrawal (USD)</label><input id="rm" type="number" min="1" step="1" value="' + st.minPayout + '"></div></div>' +
      '<div class="field"><label for="rw">Reward per finished survey (USD)</label><input id="rw" type="number" min="0" step="0.05" value="' + st.surveyReward + '"><div class="hint">Added to a member\'s balance when they finish a survey. Set 0 to turn rewards off.</div></div>' +
      '<button class="btn btn-ink" id="saveRef" type="button">Save rules</button></div>' +
      '<h3>Withdrawal requests</h3>' + (!pays.length ? empty('No withdrawal requests yet.') :
        '<div class="tbl-wrap" style="margin-bottom:28px"><table class="tbl" id="payTbl"><thead><tr><th>Member</th><th>Amount</th><th>Bank details</th><th>Requested</th><th>Status</th><th></th></tr></thead><tbody>' +
        pays.map(function (p) {
          var pill = p.status === 'paid' ? 'pill-green' : p.status === 'rejected' ? 'pill-red' : 'pill-amber';
          return '<tr><td><strong>' + esc(uname(db, p.userId)) + '</strong></td><td>' + money(p.amount) + '<span class="sub">Pay ' + Q.fmtIn(p.localAmount, p.currency) + '</span></td>' +
            '<td>' + esc(p.bankName) + '<span class="sub">' + esc(p.accountName) + ', ' + esc(p.accountNumber) + '</span></td><td>' + Q.date(p.at) + '</td>' +
            '<td><span class="pill ' + pill + '">' + (p.status === 'requested' ? 'Waiting' : p.status === 'paid' ? 'Paid' : 'Declined') + '</span></td>' +
            '<td class="act">' + (p.status === 'requested' ? '<button class="btn btn-ink btn-sm" data-po="paid" data-id="' + p.id + '" type="button">Mark paid</button><button class="btn btn-danger btn-sm" data-po="rejected" data-id="' + p.id + '" type="button">Decline</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div><p class="muted" style="margin:-14px 0 28px;font-size:.88rem">Send the money from your Paystack dashboard (Transfers), then mark the request as paid.</p>') +
      '<h3>Invites and commissions</h3>' + (!refs.length ? empty('No invites have converted yet.') :
        '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Invited by</th><th>New member</th><th>First payment</th><th>Commission</th><th>Status</th></tr></thead><tbody>' +
        refs.map(function (r) {
          var pay = db.payments.filter(function (x) { return x.id === r.paymentId; })[0], s2 = Q.refStatus(r);
          var pill = s2 === 'reversed' ? '<span class="pill pill-red">Cancelled</span>' : s2 === 'pending' ? '<span class="pill pill-amber">Held until ' + Q.shortDate(r.availableAt) + '</span>' : '<span class="pill pill-green">Available</span>';
          return '<tr><td><strong>' + esc(uname(db, r.referrerId)) + '</strong></td><td>' + esc(uname(db, r.refereeId)) + '</td><td>' + (pay ? money(pay.amount) : '-') + '</td><td>' + money(r.amount) + '</td><td>' + pill + '</td></tr>';
        }).join('') + '</tbody></table></div>');

    $('#saveRef').addEventListener('click', function () {
      var d = Q.load(), rate = parseFloat($('#rr').value), hold = parseInt($('#rh').value, 10), min = parseFloat($('#rm').value);
      if (isNaN(rate) || rate < 0 || rate > 50 || isNaN(hold) || hold < 0 || !(min >= 1)) { Q.toast('Check the rules: commission 0 to 50%, a hold of 0 or more days, and a minimum of at least 1.', 'err'); return; }
      d.settings.refRate = rate; d.settings.refHoldDays = hold; d.settings.minPayout = min; var rwv = parseFloat($('#rw').value); d.settings.surveyReward = rwv >= 0 ? Math.round(rwv * 100) / 100 : 0;
      Q.save(d); Q.toast('Referral rules saved'); views.referrals();
    });
    var pt = $('#payTbl');
    if (pt) pt.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-po]'); if (!b) return;
      var d = Q.load(), po = d.payouts.filter(function (x) { return x.id === b.dataset.id; })[0]; if (!po) return;
      po.status = b.dataset.po; if (po.status === 'paid') po.paidAt = Date.now();
      Q.save(d); Q.toast(po.status === 'paid' ? 'Marked as paid' : 'Request declined'); views.referrals();
    });
  };

  /* ---------- plans ---------- */
  views.plans = function () {
    setHead('plans', '<button class="btn btn-ink" id="savePlans" type="button">Save changes</button>');
    var db = Q.load();
    $('#view').innerHTML =
      '<div class="pcards">' + db.plans.map(function (p) {
        return '<div class="pcard" data-id="' + p.id + '"><h3>' + esc(p.name) + '</h3>' +
          '<div class="field"><label>Plan name</label><input data-f="name" value="' + esc(p.name) + '"></div>' +
          '<div class="row"><div class="field"><label>Base monthly price (USD)</label><input data-f="price" type="number" min="1" step="1" value="' + p.price + '"><div class="hint" data-prev></div></div>' +
          '<div class="field"><label>Surveys per period</label><input data-f="surveys" type="number" min="-1" step="1" value="' + p.surveys + '"></div></div>' +
          '<p class="hint muted" style="font-size:.8rem;margin:-6px 0 12px">Use -1 for unlimited surveys.</p>' +
          '<div class="field"><label>Short description</label><input data-f="desc" value="' + esc(p.desc) + '"></div>' +
          '<div class="field"><label>What is included (one per line)</label><textarea data-f="features">' + esc(p.features.join('\n')) + '</textarea></div>' +
          '<label class="check"><input type="checkbox" data-f="popular"' + (p.popular ? ' checked' : '') + '><span>Mark as most chosen</span></label></div>';
      }).join('') + '</div>' +
      '<div class="panel" style="max-width:420px"><h3>Yearly billing discount</h3><p class="muted" style="font-size:.92rem">Applied when a member pays for 12 months at once.</p>' +
      '<div class="field" style="margin:0"><label for="yd">Discount (%)</label><input id="yd" type="number" min="0" max="60" value="' + db.settings.yearlyDiscount + '"></div></div>' +
      '<div class="panel" style="max-width:640px;margin-top:18px"><h3>Exchange rates</h3><p class="muted" style="font-size:.92rem">Prices are set in USD. Members see them converted to their local currency (for example naira in Nigeria). Enter how many units equal 1 USD, and update these when rates move.</p>' +
      '<div class="row">' + ['NGN', 'GHS', 'KES', 'ZAR', 'GBP', 'EUR'].map(function (c) {
        return '<div class="field"><label for="rate' + c + '">1 USD in ' + c + '</label><input id="rate' + c + '" data-rate="' + c + '" type="number" step="any" min="0.01" value="' + db.settings.rates[c] + '"></div>';
      }).join('') + '</div></div>';
    function pvw(inp) {
      var v = parseFloat(inp.value) || 0, h = inp.parentNode.querySelector('[data-prev]'); if (!h) return;
      h.textContent = v > 0 ? 'You set this in USD. Members see it in their own currency: ' + ['NGN', 'GHS', 'KES', 'ZAR', 'GBP', 'EUR'].map(function (c) { return Q.fmtIn(Q.convert(v, c, true), c); }).join(', ') + ' and more.' : '';
    }
    Q.$$('[data-f="price"]').forEach(function (i) { pvw(i); i.addEventListener('input', function () { pvw(i); }); });
    $('#savePlans').addEventListener('click', function () {
      var d = Q.load(), ok = true;
      Q.$$('.pcard').forEach(function (card) {
        var p = d.plans.filter(function (x) { return x.id === card.dataset.id; })[0];
        var g = function (f) { return $('[data-f="' + f + '"]', card); };
        var price = parseFloat(g('price').value), sv = parseInt(g('surveys').value, 10);
        if (!g('name').value.trim() || !(price > 0) || isNaN(sv) || sv < -1) { ok = false; return; }
        p.name = g('name').value.trim(); p.price = price; p.surveys = sv; p.desc = g('desc').value.trim();
        p.features = g('features').value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean); p.popular = g('popular').checked;
      });
      if (!ok) { Q.toast('Check the plan fields: every plan needs a name, a price and a survey limit.', 'err'); return; }
      var disc = parseFloat($('#yd').value); d.settings.yearlyDiscount = isNaN(disc) ? 0 : Math.min(60, Math.max(0, disc));
      Q.$$('[data-rate]').forEach(function (i) { var v = parseFloat(i.value); if (v > 0) d.settings.rates[i.dataset.rate] = v; });
      Q.save(d); Q.toast('Plans updated'); views.plans();
    });
  };

  /* ---------- settings ---------- */
  views.settings = function () {
    setHead('settings');
    $('#view').innerHTML =
      '<div class="g2b">' +
      '<form class="panel" id="pwForm" novalidate><h3>Change admin password</h3><div id="pwMsg"></div>' +
      '<div class="field"><label for="pw0">Current password</label><input id="pw0" type="password" autocomplete="current-password"></div>' +
      '<div class="field"><label for="pw1">New password</label><input id="pw1" type="password" autocomplete="new-password"><div class="hint">At least 8 characters with a number.</div></div>' +
      '<button class="btn btn-ink" type="submit">Update password</button></form>' +
      '<div class="panel"><h3>AI survey writer</h3><div id="aiSetMsg"></div>' +
      '<div class="field"><label for="aiUrl">AI server address</label><input id="aiUrl" placeholder="https://your-server.example.com/" value="' + esc(aiCfg().url || '') + '"></div>' +
      '<div class="field"><label for="aiKey">Admin key</label><input id="aiKey" type="password" autocomplete="off" value="' + esc(aiCfg().key || '') + '"><div class="hint">The same ADMIN_KEY you set on the server. Saved in this browser only. It is not included in backups.</div></div>' +
      '<button class="btn btn-ink" id="aiSave" type="button">Save</button></div>' +
      '<div class="panel"><h3>Data</h3><p class="muted">All data lives in this browser. Download a backup before clearing browser storage.</p>' +
      '<p style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn btn-line" id="backup" type="button">Download backup</button><button class="btn btn-danger" id="reset" type="button">Reset demo data</button></p>' +
      '<p class="muted" style="font-size:.88rem;margin:10px 0 0">Resetting replaces everything, including accounts members created, with fresh sample data.</p></div></div>';
    $('#aiSave').addEventListener('click', function () {
      var u = $('#aiUrl').value.trim(), k = $('#aiKey').value.trim();
      if (u && !/^https?:\/\//i.test(u)) { $('#aiSetMsg').innerHTML = '<div class="alert alert-err" role="alert">The address must start with http:// or https://</div>'; return; }
      try { localStorage.setItem('payvey_ai', JSON.stringify({ url: u, key: k })); Q.toast('Saved'); } catch (e) { Q.toast('Could not save in this browser.', 'err'); }
    });
    $('#pwForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var cur = Q.user(), a = $('#pw0').value, b = $('#pw1').value, box = $('#pwMsg');
      var msg = function (t, c) { box.innerHTML = '<div class="alert alert-' + c + '" role="alert">' + esc(t) + '</div>'; };
      if (cur.pass !== Q.hash(a)) return msg('Your current password is incorrect.', 'err');
      if (b.length < 8 || !/\d/.test(b)) return msg('Use at least 8 characters and include a number.', 'err');
      Q.updateUser(cur.id, { pass: Q.hash(b) }); $('#pwForm').reset(); msg('Password updated.', 'ok');
    });
    $('#backup').addEventListener('click', function () {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(Q.load(), null, 2)], { type: 'application/json' }));
      a.download = 'payvey-backup.json'; document.body.appendChild(a); a.click(); a.remove();
    });
    $('#reset').addEventListener('click', function () {
      if (Q.BACKEND) { Q.toast('Reset is switched off. Payvey now runs on a real database, so this would be unsafe.', 'err'); return; }
      confirmBox('Reset all data?', 'Every account, survey, payment and response is replaced with sample data. The admin login returns to admin@quorum.app with the default password.', 'Reset everything', function () {
        Q.resetDemo(); Q.toast('Demo data restored'); views.settings();
      });
    });
  };

  /* ---------- router ---------- */
  function route() {
    var raw = (location.hash || '#overview').slice(1), key = raw.split('?')[0], flag = raw.split('?')[1];
    if (!views[key]) key = 'overview';
    Q.$$('#admNav a').forEach(function (a) { if (a.getAttribute('href') === '#' + key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    var vw = $('#view'); vw.setAttribute('data-page', key); vw.classList.add('fx');
    views[key]();
    if (window.AdminFX) AdminFX.decorate();
    setTimeout(function () { vw.classList.remove('fx'); }, 1800);
    window.scrollTo(0, 0);
    if (flag) {
      history.replaceState(null, '', '#' + key);
      var go = { 'new': function () { openBuilder(null); }, ai: openAI, 'import': openImport }[flag];
      if (go && key === 'surveys') go();
    }
  }
  window.addEventListener('hashchange', route);
  route();
})();
