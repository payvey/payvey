/* Payvey success animation: the intro's shield draws itself, the ring closes and the tick is drawn, then a short message appears.
 * Use:  PayveyCelebrate({ title: 'Email verified', sub: 'Welcome to Payvey', done: function () { ... } })
 * Tap anywhere to continue sooner. */
(function () {
  'use strict';
  var BODY = 'M1188.9 465.0 L1168.0 479.0 L1110.0 513.0 L1082.0 527.0 L1036.8 547.0 L1009.8 557.0 L969.6 570.0 L921.2 582.0 L893.6 587.0 L865.9 591.0 L864.9 593.0 L864.7 616.0 L864.8 773.0 L865.0 828.0 L866.1 849.0 L870.8 885.0 L877.2 917.0 L889.5 959.0 L901.4 990.0 L918.3 1026.0 L939.3 1065.0 L963.1 1099.0 L971.1 1112.0 L978.0 1119.0 L987.2 1131.0 L998.4 1144.0 L1023.7 1170.0 L1043.6 1189.0 L1078.0 1218.0 L1099.6 1234.0 L1120.9 1248.0 L1148.9 1265.0 L1184.5 1284.0 L1189.9 1286.0 L1202.9 1282.0 L1247.9 1257.0 L1295.7 1225.0 L1323.0 1203.0 L1339.1 1189.0 L1354.7 1174.0 L1383.5 1144.0 L1408.1 1115.0 L1442.0 1066.0 L1468.4 1017.0 L1476.0 1001.0 L1486.5 976.0 L1496.9 946.0 L1504.7 919.0 L1507.7 906.0 L1512.6 881.0 L1515.4 860.0 L1517.9 828.0 L1518.4 608.0 L1518.2 594.0 L1517.1 591.0 L1478.3 585.0 L1443.9 578.0 L1419.8 572.0 L1392.8 564.0 L1355.4 551.0 L1319.8 536.0 L1272.5 513.0 L1248.7 499.0 L1246.0 498.0 L1214.7 479.0 L1193.8 465.0Z', EDGE = 'M1188.9 465.0 L1168.0 479.0 L1110.0 513.0 L1082.0 527.0 L1036.8 547.0 L1009.8 557.0 L969.6 570.0 L921.2 582.0 L893.6 587.0 L865.9 591.0 L864.9 593.0 L864.7 616.0 L864.8 773.0 L865.0 828.0 L866.1 849.0 L870.8 885.0 L877.2 917.0 L889.5 959.0 L901.4 990.0 L918.3 1026.0 L939.3 1065.0 L963.1 1099.0 L971.1 1112.0 L978.0 1119.0 L987.2 1131.0 L998.4 1144.0 L1023.7 1170.0 L1043.6 1189.0 L1078.0 1218.0 L1099.6 1234.0 L1120.9 1248.0 L1148.9 1265.0 L1184.5 1284.0 L1189.9 1286.0 L1202.9 1282.0 L1247.9 1257.0 L1295.7 1225.0 L1323.0 1203.0 L1339.1 1189.0 L1354.7 1174.0 L1383.5 1144.0 L1408.1 1115.0 L1442.0 1066.0 L1468.4 1017.0 L1476.0 1001.0 L1486.5 976.0 L1496.9 946.0 L1504.7 919.0 L1507.7 906.0 L1512.6 881.0 L1515.4 860.0 L1517.9 828.0 L1518.4 608.0 L1518.2 594.0 L1517.1 591.0 L1478.3 585.0 L1443.9 578.0 L1419.8 572.0 L1392.8 564.0 L1355.4 551.0 L1319.8 536.0 L1272.5 513.0 L1248.7 499.0 L1246.0 498.0 L1214.7 479.0 L1193.8 465.0Z';
  var css = [
    'html.pvok-lock,html.pvok-lock body{overflow:hidden!important}',
    '.pvok{position:fixed;inset:0;z-index:2147483000;background:#01122F;display:grid;place-items:center;cursor:pointer;opacity:0;animation:okIn .3s ease forwards;transition:opacity .45s ease,transform .45s ease}',
    '.pvok.out{opacity:0!important;transform:scale(1.04);pointer-events:none}',
    '.pvok-stage{display:flex;flex-direction:column;align-items:center;padding:0 24px;text-align:center}',
    '.pvok-shield{width:min(34vw,160px);height:auto;overflow:visible;animation:okPop .8s cubic-bezier(.2,.9,.25,1.12) both,okGlow 1.2s ease 1.35s both}',
    '.pvok-body{fill:#226BE8;opacity:0;animation:okFade .4s ease .45s forwards}',
    '.pvok-edge{fill:none;stroke:#7FB2FF;stroke-width:12;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;animation:okDraw .75s cubic-bezier(.55,.1,.25,1) .05s forwards,okOut .3s ease .8s forwards}',
    '.pvok-ring{fill:none;stroke:#ADD3FE;stroke-width:41.3;stroke-dasharray:1;stroke-dashoffset:1;transform:rotate(-90deg);transform-origin:1191px 876px;animation:okDraw .65s cubic-bezier(.5,.1,.2,1) .8s forwards}',
    '.pvok-check{fill:none;stroke:#fff;stroke-width:67;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:1;stroke-dashoffset:1;animation:okDraw .5s cubic-bezier(.4,.1,.2,1) 1.3s forwards}',
    '.pvok-rip{fill:none;stroke:#78B2FF;stroke-width:14;opacity:0;transform-origin:1191px 876px;animation:okRip 1s ease-out forwards}',
    '.pvok-rip.r1{animation-delay:1.75s}.pvok-rip.r2{animation-delay:1.95s}',
    '.pvok-title{margin:26px 0 0;font:800 clamp(28px,8vw,44px)/1.1 "Bricolage Grotesque","Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:-.02em;color:#fff;opacity:0;transform:translateY(14px);animation:okRise .55s cubic-bezier(.2,.9,.25,1.15) 1.75s forwards}',
    '.pvok-sub{margin:10px 0 0;font:500 clamp(14px,3.8vw,18px)/1.4 "DM Sans","Helvetica Neue",Helvetica,Arial,sans-serif;color:#98B4E0;opacity:0;transform:translateY(10px);animation:okRise .55s ease 2s forwards}',
    '.pvok-dots{display:flex;gap:6px;margin-top:20px;opacity:0;animation:okFade .4s ease 2.2s forwards}',
    '.pvok-dots i{width:7px;height:7px;border-radius:50%;background:#2AA8FF;animation:okDot 1s ease-in-out infinite}',
    '.pvok-dots i:nth-child(2){animation-delay:.15s}.pvok-dots i:nth-child(3){animation-delay:.3s}',
    '@keyframes okIn{to{opacity:1}}',
    '@keyframes okDraw{to{stroke-dashoffset:0}}',
    '@keyframes okFade{to{opacity:1}}',
    '@keyframes okOut{to{opacity:0}}',
    '@keyframes okPop{from{transform:scale(.8)}to{transform:scale(1)}}',
    '@keyframes okRise{to{opacity:1;transform:none}}',
    '@keyframes okRip{0%{opacity:.7;transform:scale(1)}100%{opacity:0;transform:scale(1.9)}}',
    '@keyframes okDot{0%,100%{opacity:.3;transform:translateY(0)}50%{opacity:1;transform:translateY(-4px)}}',
    '@keyframes okGlow{0%{filter:drop-shadow(0 0 0 rgba(70,140,255,0))}50%{filter:drop-shadow(0 0 30px rgba(70,140,255,.85))}100%{filter:drop-shadow(0 0 12px rgba(70,140,255,.35))}}',
    '@media (prefers-reduced-motion:reduce){.pvok *{animation-duration:.01s!important;animation-delay:0s!important}}'
  ].join('');

  function celebrate(o) {
    o = o || {};
    var d = document, root = d.documentElement, finished = false;
    if (!d.getElementById('pvok-style')) { var st = d.createElement('style'); st.id = 'pvok-style'; st.textContent = css; (d.head || root).appendChild(st); }
    var el = d.createElement('div'); el.className = 'pvok'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    el.innerHTML = '<div class="pvok-stage"><svg class="pvok-shield" viewBox="860 460 663 832" aria-hidden="true">' +
      '<circle class="pvok-rip r1" cx="1191" cy="876" r="222"/><circle class="pvok-rip r2" cx="1191" cy="876" r="222"/>' +
      '<path class="pvok-body" d="' + BODY + '"/><path class="pvok-edge" pathLength="1" d="' + EDGE + '"/>' +
      '<circle class="pvok-ring" pathLength="1" cx="1191.0" cy="876.0" r="222.4"/><path class="pvok-check" pathLength="1" d="M1085 867L1159.5 941.5L1304 801.5"/></svg>' +
      '<h2 class="pvok-title">' + esc(o.title || 'Done') + '</h2>' + (o.sub ? '<p class="pvok-sub">' + esc(o.sub) + '</p>' : '') +
      '<div class="pvok-dots" aria-hidden="true"><i></i><i></i><i></i></div></div>';
    root.classList.add('pvok-lock'); d.body.appendChild(el);
    try { if (navigator.vibrate) navigator.vibrate([18, 40, 28]); } catch (e) { /* ignore */ }
    function end() {
      if (finished) return; finished = true; clearTimeout(timer);
      el.classList.add('out');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); root.classList.remove('pvok-lock'); }, 480);
      if (typeof o.done === 'function') o.done();
    }
    var timer = setTimeout(end, o.ms || 3200);
    el.addEventListener('click', end);
  }
  window.PayveyCelebrate = celebrate;
  if (window.Q) window.Q.celebrate = celebrate;
})();

/* Payvey error animation: a red ring draws, a cross is drawn inside it, the icon shakes, then the message and buttons appear.
 * Use:  PayveyFail({ title: 'Account suspended', message: '...', email: 'help@x.com', onClose: function () {} })  */
(function () {
  'use strict';
  var css = [
    '.pvx{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse at 50% 35%,#3a0f1c 0%,#14040a 62%,#0b0206 100%);opacity:0;animation:xIn .3s ease forwards;overflow:auto}',
    '.pvx.out{opacity:0!important;transition:opacity .3s}',
    '.pvx-stage{display:flex;flex-direction:column;align-items:center;text-align:center;max-width:420px;width:100%}',
    '.pvx-icon{width:min(38vw,150px);height:auto;overflow:visible;animation:xShake .6s cubic-bezier(.36,.07,.19,.97) 1.15s both,xGlow 1.4s ease 1.1s both}',
    '.pvx-ring{fill:none;stroke:#FF4D5E;stroke-width:6;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1;transform:rotate(-90deg);transform-origin:60px 60px;animation:xDraw .7s cubic-bezier(.5,.1,.2,1) .1s forwards}',
    '.pvx-fill{fill:rgba(255,77,94,.12);opacity:0;animation:xFade .4s ease .7s forwards}',
    '.pvx-x{fill:none;stroke:#FF4D5E;stroke-width:8;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:1}',
    '.pvx-x.a{animation:xDraw .32s ease .8s forwards}.pvx-x.b{animation:xDraw .32s ease 1s forwards}',
    '.pvx-rip{fill:none;stroke:#FF6B7A;stroke-width:3;opacity:0;transform-origin:60px 60px;animation:xRip 1s ease-out 1.2s forwards}',
    '.pvx-title{margin:26px 0 0;font:800 clamp(26px,7vw,38px)/1.1 "Bricolage Grotesque","Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:-.02em;color:#fff;opacity:0;transform:translateY(12px);animation:xRise .5s ease 1.55s forwards}',
    '.pvx-msg{margin:12px 0 0;font:500 clamp(15px,4vw,18px)/1.5 "DM Sans","Helvetica Neue",Helvetica,Arial,sans-serif;color:#F2C4CB;opacity:0;transform:translateY(10px);animation:xRise .5s ease 1.75s forwards}',
    '.pvx-msg a{color:#fff;font-weight:700}',
    '.pvx-btns{display:flex;flex-direction:column;gap:10px;width:100%;margin-top:26px;opacity:0;transform:translateY(10px);animation:xRise .5s ease 1.95s forwards}',
    '.pvx-btns a,.pvx-btns button{display:block;width:100%;padding:15px 18px;border-radius:999px;border:0;font:700 16px "DM Sans","Helvetica Neue",Helvetica,Arial,sans-serif;cursor:pointer;text-decoration:none;text-align:center}',
    '.pvx-btns .p{background:#fff;color:#1a0710}.pvx-btns .s{background:rgba(255,255,255,.1);color:#fff}',
    '@keyframes xIn{to{opacity:1}}@keyframes xDraw{to{stroke-dashoffset:0}}@keyframes xFade{to{opacity:1}}@keyframes xRise{to{opacity:1;transform:none}}',
    '@keyframes xShake{10%,90%{transform:translateX(-2px)}20%,80%{transform:translateX(4px)}30%,50%,70%{transform:translateX(-7px)}40%,60%{transform:translateX(7px)}}',
    '@keyframes xRip{0%{opacity:.7;transform:scale(1)}100%{opacity:0;transform:scale(1.8)}}',
    '@keyframes xGlow{0%{filter:drop-shadow(0 0 0 rgba(255,77,94,0))}50%{filter:drop-shadow(0 0 26px rgba(255,77,94,.8))}100%{filter:drop-shadow(0 0 10px rgba(255,77,94,.35))}}',
    '@media (prefers-reduced-motion:reduce){.pvx *{animation-duration:.01s!important;animation-delay:0s!important}}'
  ].join('');
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function fail(o) {
    o = o || {}; var d = document, root = d.documentElement;
    if (d.querySelector('.pvx')) return;
    if (!d.getElementById('pvx-style')) { var st = d.createElement('style'); st.id = 'pvx-style'; st.textContent = css; (d.head || root).appendChild(st); }
    var el = d.createElement('div'); el.className = 'pvx'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-live', 'assertive'); el.setAttribute('aria-label', o.title || 'Error');
    var mail = o.email ? '<a class="p" href="mailto:' + esc(o.email) + '?subject=' + encodeURIComponent(o.subject || 'Payvey support') + '">Contact support</a>' : '';
    el.innerHTML = '<div class="pvx-stage"><svg class="pvx-icon" viewBox="0 0 120 120" aria-hidden="true">' +
      '<circle class="pvx-rip" cx="60" cy="60" r="54"/><circle class="pvx-fill" cx="60" cy="60" r="54"/>' +
      '<circle class="pvx-ring" pathLength="1" cx="60" cy="60" r="54"/>' +
      '<path class="pvx-x a" pathLength="1" d="M42 42 L78 78"/><path class="pvx-x b" pathLength="1" d="M78 42 L42 78"/></svg>' +
      '<h2 class="pvx-title">' + esc(o.title || 'Something went wrong') + '</h2>' +
      '<p class="pvx-msg">' + esc(o.message || '') + (o.email ? ' <br>Email <a href="mailto:' + esc(o.email) + '">' + esc(o.email) + '</a>' : '') + '</p>' +
      '<div class="pvx-btns">' + mail + '<button type="button" class="s" id="pvxClose">' + esc(o.closeLabel || 'Back to log in') + '</button></div></div>';
    d.body.appendChild(el); root.classList.add('pvok-lock');
    try { if (navigator.vibrate) navigator.vibrate([60, 40, 60]); } catch (e) { /* ignore */ }
    function close() { el.classList.add('out'); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); root.classList.remove('pvok-lock'); if (typeof o.onClose === 'function') o.onClose(); }, 320); }
    el.querySelector('#pvxClose').addEventListener('click', close);
    d.addEventListener('keydown', function esc2(e) { if (e.key === 'Escape') { d.removeEventListener('keydown', esc2); close(); } });
  }
  window.PayveyFail = fail;
  if (window.Q) window.Q.fail = fail;
})();
