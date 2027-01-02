(function (w, d) {
'use strict';
var K = w.Krumme;
if (!K || !w.IntersectionObserver) { return; }
var menue = K.qsa('.menue-liste a'), teile = K.qsa('#inhalt [data-seite]'), drin = [];
var io = new IntersectionObserver(function (l) {
l.forEach(function (e) { drin[teile.indexOf(e.target)] = e.isIntersecting; });
var nr = drin.indexOf(true), hier = nr < 0 ? '' : teile[nr].getAttribute('data-seite');
menue.forEach(function (a) { a.toggleAttribute('data-hier', !!hier && a.getAttribute('href').slice(-hier.length) === hier); });
}, { rootMargin: '-50% 0px -50% 0px' });
teile.forEach(function (t) { io.observe(t); });
})(window, document);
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
