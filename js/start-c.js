(function (w, d) {
'use strict';
var K = w.Krumme;
if (!K) { return; }
var teile = K.qsa('[data-c-wechsel]').map(function (el) {
return { el: el, fest: K.qs('.c-wechsel-fest', el), neu: K.qs('.c-blatt-neu', el), art: el.getAttribute('data-c-wechsel'), top: 0, weg: 1, p: -1 };
});
var nacht = teile.filter(function (t) { return t.art === 'nacht'; })[0], hell = teile.filter(function (t) { return t.art === 'hell'; })[0];
var schwarz = d.getElementById('alles-schwarz'), kopf = d.getElementById('kopf');
if (!nacht || !hell || !schwarz) { return; }
var bewegt = true, o1 = 0, o2 = 0, u1 = 0, u2 = 0;
function messen() {
var y = w.pageYOffset, vh = K.z.vh, kh = (kopf ? kopf.offsetHeight : 64) / 2;
bewegt = !K.ruhig();
teile.forEach(function (t) {
var r = t.el.getBoundingClientRect();
t.top = r.top + y;
t.weg = Math.max(1, r.height - t.fest.offsetHeight);
t.p = -1;
});
if (bewegt) {
o1 = nacht.top + nacht.weg - kh; u1 = nacht.top + 24;
o2 = hell.top + hell.weg - kh; u2 = hell.top + 24;
} else {
var s = schwarz.getBoundingClientRect().top + y;
o1 = s - kh; u1 = s - vh + 24;
o2 = hell.top - kh; u2 = hell.top - vh + 24;
}
K.takt.stoss();
}
K.auf('mass', messen);
K.auf('ruhig', function () { w.setTimeout(messen, 0); });
messen();
K.takt.an(function (z) {
var y = z.y;
for (var i = 0; i < teile.length; i++) {
var t = teile[i], p = bewegt ? K.grenze((y - t.top) / t.weg, 0, 1) : 0;
if (p !== t.p) { t.p = p; t.neu.style.setProperty('--p', p.toFixed(4)); }
}
K.klasse('c-nacht', y >= o1 && y < o2);
K.klasse('c-nacht-u', y >= u1 && y < u2);
return false;
});
})(window, document);
(function (w, d) {
'use strict';
var K = w.Krumme, html = d.documentElement;
var strecke = K && K.qs('[data-c-strecke]');
if (!strecke || !html.classList.contains('c-faehrt')) { return; }
var fest = K.qs('.c-fest', strecke), feld = K.qs('[data-c-feld]', strecke), satz = K.qs('[data-c-satz]', strecke), schleier = K.qs('.c-schleier', strecke);
var saetze = K.qsa('.c-halte figcaption').map(function (e) { return e.textContent; });
var PLAN = [[0, 0.15], [0.08, 0.5], [0.22, 0.5], [0.40, 1.5], [0.50, 1.5], [0.66, 2.5], [0.76, 2.5], [0.90, 3.5], [1, 3.5]];
var top = 0, weg = 1, fh = 1, ort = -1, station = -1, foto = false, geladen = false, gezeigt = 0, dunkel = -1;
function ziel(p) {
for (var i = 1; i < PLAN.length; i++) {
if (p <= PLAN[i][0]) { var a = PLAN[i - 1], b = PLAN[i]; return a[1] + (b[1] - a[1]) * (p - a[0]) / (b[0] - a[0]); }
}
return PLAN[PLAN.length - 1][1];
}
function sende(o) {
if (!geladen) { return; }
o.krumme = 'welt';
try { feld.contentWindow.postMessage(o, w.location.origin); } catch (e) {}
}
function zeige() {
var i = station < 0 ? Math.min(3, Math.max(0, Math.floor(ort))) : (foto ? 3 : Math.min(station, 2));
if (i === gezeigt || !saetze[i]) { return; }
gezeigt = i;
satz.textContent = saetze[i];
satz.classList.remove('c-neu');
void satz.offsetWidth;
satz.classList.add('c-neu');
}
function messen() {
fh = fest.offsetHeight || K.z.vh;
var r = strecke.getBoundingClientRect();
top = r.top + w.pageYOffset;
weg = Math.max(1, r.height - 2 * fh);
ort = -1;
K.takt.stoss();
}
K.auf('mass', messen);
K.auf('ruhig', function () { w.setTimeout(messen, 0); });
messen();
feld.addEventListener('load', function () { geladen = true; sende({ ort: ort }); });
w.addEventListener('message', function (e) {
var m = e.data;
if (e.origin !== w.location.origin || e.source !== feld.contentWindow || !m || m.krumme !== 'welt') { return; }
if (m.bereit || m.ohne3d) { sende({ ort: ort }); }
if (m.ohne3d && !m.ruhig) { try { sessionStorage.setItem('krumme-langsam', '1'); } catch (x) {} }
if ('station' in m) { station = m.station; zeige(); }
if ('foto' in m) { foto = !!m.foto; zeige(); }
});
if ('IntersectionObserver' in w) {
new IntersectionObserver(function (e) { sende({ aktiv: e[e.length - 1].isIntersecting }); }).observe(strecke);
}
K.takt.an(function (z) {
if (K.ruhig() || !strecke.offsetHeight) { return false; }
var weit = z.y - top, neu = ziel(K.grenze(weit / weg, 0, 1));
if (!feld.getAttribute('src') && weit > -2.2 * z.vh && weit < weg + 2 * fh) {
feld.setAttribute('src', feld.getAttribute('data-src') + '&lauf=' + (neu / 4).toFixed(3));
}
if (neu !== ort) { ort = neu; sende({ ort: ort }); if (station < 0) { zeige(); } }
var t = K.grenze((weit + 0.35 * fh) / (0.5 * fh), 0, 1), s = 1 - t * t * (3 - 2 * t);
if (s !== dunkel) { dunkel = s; schleier.style.opacity = s.toFixed(3); schleier.style.visibility = s ? '' : 'hidden'; }
return false;
});
})(window, document);
