(function () {
  Q.nav(); Q.footer();
  var left = 0;
  Array.prototype.forEach.call(document.querySelectorAll('[data-l]'), function (el) {
    var v = Q.legal[el.getAttribute('data-l')]; if (v == null) return;
    el.textContent = v;
    if (/^\[/.test(String(v))) { el.classList.add('phd'); left++; }
  });
  var note = document.getElementById('draftNote');
  if (left && note) note.innerHTML = '<div class="alert alert-err" role="alert"><strong>Draft.</strong> Fill in the highlighted details in the Q.legal settings near the top of js/store.js, and have a lawyer review this page before you go live.</div>';
})();
