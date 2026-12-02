/* Payvey intro: the animated logo that plays first when the site opens.
 * Plays once per browser tab (and again when the home page is reloaded).
 * Add ?intro=1 to any page address to replay it. Tap anywhere to skip. */
(function () {
  'use strict';
  var KEY = 'payvey_intro', d = document, root = d.documentElement;
  var force = /[?&]intro(=|&|$)/.test(location.search);
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isHome = /(^|\/)(index\.html)?$/.test(location.pathname);
  var navType = '';
  try { navType = (performance.getEntriesByType('navigation')[0] || {}).type || ''; } catch (e) { /* ignore */ }
  var seen = false;
  try { seen = !!sessionStorage.getItem(KEY); } catch (e) { /* ignore */ }
  if (reduce && !force) return;
  if (!force && seen && !(isHome && navType === 'reload')) return;
  try { sessionStorage.setItem(KEY, '1'); } catch (e) { /* ignore */ }

  var css = [
    'html.pv-lock,html.pv-lock body{overflow:hidden!important}',
    '.pv-splash{position:fixed;inset:0;z-index:2147483000;background:#01122F;display:grid;place-items:center;cursor:pointer;transition:opacity .55s ease,transform .55s ease,visibility 0s linear .55s}',
    '.pv-splash.pv-out{opacity:0;transform:scale(1.05);visibility:hidden;pointer-events:none}',
    '.pv-stage{display:flex;flex-direction:column;align-items:center;padding:0 24px}',
    '.pv-shield{width:min(36vw,176px);height:auto;overflow:visible;animation:pvPop .95s cubic-bezier(.2,.9,.25,1.12) both,pvGlow 1.3s ease 1.9s both}',
    '.pv-body{fill:#226BE8;opacity:0;animation:pvFade .5s ease .6s forwards}',
    '.pv-edge{fill:none;stroke:#7FB2FF;stroke-width:12;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;animation:pvDraw .9s cubic-bezier(.55,.1,.25,1) .05s forwards,pvOut .35s ease .95s forwards}',
    '.pv-ring{fill:none;stroke:#ADD3FE;stroke-width:41.3;stroke-dasharray:1;stroke-dashoffset:1;transform:rotate(-90deg);transform-origin:%CX%px %CY%px;animation:pvDraw .75s cubic-bezier(.5,.1,.2,1) 1s forwards}',
    '.pv-check{fill:none;stroke:#fff;stroke-width:67;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:1;stroke-dashoffset:1;animation:pvDraw .55s cubic-bezier(.4,.1,.2,1) 1.5s forwards}',
    '.pv-word{display:flex;margin-top:20px;font:700 clamp(42px,12vw,78px)/1 "Helvetica Neue",Helvetica,Arial,sans-serif;letter-spacing:-.025em;color:#fff}',
    '.pv-word span{display:inline-block;opacity:0;transform:translateY(.55em);animation:pvRise .55s cubic-bezier(.2,.9,.25,1.15) forwards;animation-delay:calc(1.6s + var(--i)*.07s)}',
    '.pv-word .v{color:#78B2FF}',
    '.pv-line{display:block;height:4px;width:0;border-radius:2px;background:#2AA8FF;margin-top:22px;animation:pvLine .6s ease 2.15s forwards}',
    '.pv-tag{margin:18px 0 0;max-width:92vw;text-align:center;font:400 clamp(11px,3.1vw,17px)/1.3 \"Helvetica Neue\",Helvetica,Arial,sans-serif;letter-spacing:.14em;color:#98A0AB;opacity:0;transform:translateY(8px);animation:pvTag .6s ease 2.6s forwards}',
    '.pv-skip{position:absolute;bottom:max(28px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);background:none;border:0;color:rgba(255,255,255,.55);font:500 .9rem system-ui,sans-serif;padding:10px 18px;cursor:pointer;opacity:0;animation:pvFade .5s ease .9s forwards}',
    '@keyframes pvDraw{to{stroke-dashoffset:0}}',
    '@keyframes pvFade{to{opacity:1}}',
    '@keyframes pvOut{to{opacity:0}}',
    '@keyframes pvPop{from{transform:scale(.82)}to{transform:scale(1)}}',
    '@keyframes pvRise{to{opacity:1;transform:none}}',
    '@keyframes pvTag{to{opacity:1;transform:none}}',
    '@keyframes pvLine{to{width:min(54vw,230px)}}',
    '@keyframes pvGlow{0%{filter:drop-shadow(0 0 0 rgba(70,140,255,0))}50%{filter:drop-shadow(0 0 28px rgba(70,140,255,.8))}100%{filter:drop-shadow(0 0 12px rgba(70,140,255,.35))}}'
  ].join('').replace(/%CX%/g, '1191.0').replace(/%CY%/g, '876.0');

  var style = d.createElement('style'); style.textContent = css;
  (d.head || root).appendChild(style);

  var letters = 'Payvey'.split('').map(function (c, i) {
    return '<span class="' + (i > 2 ? 'v' : '') + '" style="--i:' + i + '">' + c + '</span>';
  }).join('');
  var el = d.createElement('div');
  el.className = 'pv-splash';
  el.innerHTML =
    '<div class="pv-stage" role="img" aria-label="Payvey">' +
    '<svg class="pv-shield" viewBox="860 460 663 832" aria-hidden="true">' +
    '<path class="pv-body" d="M1188.9 465.0 L1168.0 479.0 L1110.0 513.0 L1082.0 527.0 L1036.8 547.0 L1009.8 557.0 L969.6 570.0 L921.2 582.0 L893.6 587.0 L865.9 591.0 L864.9 593.0 L864.7 616.0 L864.8 773.0 L865.0 828.0 L866.1 849.0 L870.8 885.0 L877.2 917.0 L889.5 959.0 L901.4 990.0 L918.3 1026.0 L939.3 1065.0 L963.1 1099.0 L971.1 1112.0 L978.0 1119.0 L987.2 1131.0 L998.4 1144.0 L1023.7 1170.0 L1043.6 1189.0 L1078.0 1218.0 L1099.6 1234.0 L1120.9 1248.0 L1148.9 1265.0 L1184.5 1284.0 L1189.9 1286.0 L1202.9 1282.0 L1247.9 1257.0 L1295.7 1225.0 L1323.0 1203.0 L1339.1 1189.0 L1354.7 1174.0 L1383.5 1144.0 L1408.1 1115.0 L1442.0 1066.0 L1468.4 1017.0 L1476.0 1001.0 L1486.5 976.0 L1496.9 946.0 L1504.7 919.0 L1507.7 906.0 L1512.6 881.0 L1515.4 860.0 L1517.9 828.0 L1518.4 608.0 L1518.2 594.0 L1517.1 591.0 L1478.3 585.0 L1443.9 578.0 L1419.8 572.0 L1392.8 564.0 L1355.4 551.0 L1319.8 536.0 L1272.5 513.0 L1248.7 499.0 L1246.0 498.0 L1214.7 479.0 L1193.8 465.0Z"/>' +
    '<path class="pv-edge" pathLength="1" d="M1188.9 465.0 L1168.0 479.0 L1110.0 513.0 L1082.0 527.0 L1036.8 547.0 L1009.8 557.0 L969.6 570.0 L921.2 582.0 L893.6 587.0 L865.9 591.0 L864.9 593.0 L864.7 616.0 L864.8 773.0 L865.0 828.0 L866.1 849.0 L870.8 885.0 L877.2 917.0 L889.5 959.0 L901.4 990.0 L918.3 1026.0 L939.3 1065.0 L963.1 1099.0 L971.1 1112.0 L978.0 1119.0 L987.2 1131.0 L998.4 1144.0 L1023.7 1170.0 L1043.6 1189.0 L1078.0 1218.0 L1099.6 1234.0 L1120.9 1248.0 L1148.9 1265.0 L1184.5 1284.0 L1189.9 1286.0 L1202.9 1282.0 L1247.9 1257.0 L1295.7 1225.0 L1323.0 1203.0 L1339.1 1189.0 L1354.7 1174.0 L1383.5 1144.0 L1408.1 1115.0 L1442.0 1066.0 L1468.4 1017.0 L1476.0 1001.0 L1486.5 976.0 L1496.9 946.0 L1504.7 919.0 L1507.7 906.0 L1512.6 881.0 L1515.4 860.0 L1517.9 828.0 L1518.4 608.0 L1518.2 594.0 L1517.1 591.0 L1478.3 585.0 L1443.9 578.0 L1419.8 572.0 L1392.8 564.0 L1355.4 551.0 L1319.8 536.0 L1272.5 513.0 L1248.7 499.0 L1246.0 498.0 L1214.7 479.0 L1193.8 465.0Z"/>' +
    '<circle class="pv-ring" pathLength="1" cx="1191.0" cy="876.0" r="222.4"/>' +
    '<path class="pv-check" pathLength="1" d="M1085 867L1159.5 941.5L1304 801.5"/>' +
    '</svg><div class="pv-word" aria-hidden="true">' + letters + '</div><i class="pv-line"></i><p class="pv-tag">Earn more than you can imagine</p></div>' +
    '<button class="pv-skip" type="button">Skip</button>';
  root.appendChild(el);
  root.classList.add('pv-lock');

  var done = false;
  function hide() {
    if (done) return; done = true;
    el.classList.add('pv-out'); root.classList.remove('pv-lock');
    setTimeout(function () { el.remove(); style.remove(); }, 800);
  }
  el.addEventListener('click', hide);
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Enter') hide(); });
  setTimeout(hide, 4000);
})();
