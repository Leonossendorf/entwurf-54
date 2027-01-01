(function (w) {
'use strict';
var K = w.Krumme, fotos = K ? K.qsa('[data-b-auf]') : [];
if (!fotos.length) { return; }
var alt = fotos.map(function () { return -1; });
K.takt.an(function (z) {
var werte = fotos.map(function (el) {
if (K.ruhig()) { return 0; }
var t = K.grenze((el.getBoundingClientRect().top / z.vh - 0.3) / 0.62, 0, 1);
return Math.round(t * t * (3 - 2 * t) * 1000) / 1000;
});
werte.forEach(function (v, i) { if (v !== alt[i]) { alt[i] = v; fotos[i].style.setProperty('--auf', v); } });
});
K.auf('ruhig', K.takt.stoss);
})(window);
(function (w, d) {
'use strict';
var K = w.Krumme, feld = d.querySelector('[data-b-feld]'), nah = false, rahmen = null;
if (!K || !feld || !w.IntersectionObserver) { return; }
function stelle() {
if (K.ruhig()) { if (rahmen) { rahmen.remove(); rahmen = null; } return; }
if (!nah || rahmen) { return; }
rahmen = d.createElement('iframe');
rahmen.title = 'Rundgang durch die Küche „Alles schwarz“';
rahmen.tabIndex = -1;
rahmen.setAttribute('aria-hidden', 'true');
rahmen.src = feld.getAttribute('data-b-feld');
feld.appendChild(rahmen);
}
var io = new IntersectionObserver(function (l) {
if (l[l.length - 1].isIntersecting) { nah = true; io.disconnect(); stelle(); }
}, { rootMargin: '150% 0px' });
io.observe(feld);
K.auf('ruhig', stelle);
})(window, document);
