(function (w, d) {
'use strict';
var K = w.Krumme;
if (!K) { return; }
var kopf = d.getElementById('kopf'), fuss = K.qs('.fuss'), ende = K.qs('[data-c-ende]');
var wechsel = K.qsa('[data-c-kante]').map(function (el) {
return { el: el, fest: K.qs('.c-wechsel-fest', el), neu: K.qs('.c-blatt-neu', el), alt: K.qs('.c-blatt-alt', el), nacht: el.getAttribute('data-c-kante') === 'nacht' };
});
var zeit = K.qs('[data-c-zeit]'), zfest = zeit && K.qs('.c-zeit-fest', zeit), blaetter = zeit ? K.qsa('.c-zeit-blatt', zeit) : [];
var ZEIT = [[0.04, 0.386], [0.56, 0.906]], ZEIT_HOCH = [[-0.195, 0.24], [0.40, 0.835]];
var kanten = [], stufen = [], endeOben = 0;
function haelt(el) { return w.getComputedStyle(el).position === 'sticky'; }
function messen() {
var y = w.pageYOffset, vh = K.z.vh, kh = (kopf ? kopf.offsetHeight : 64) / 2, ruhig = K.ruhig();
kanten.forEach(function (k) { if (k.alt) { k.alt.style.visibility = ''; } });
kanten = []; stufen = [];
function kante(y0, len, fh, nacht, neu, alt) {
kanten.push({ y0: y0, len: len, neu: neu, alt: alt, p: -1, zu: false });
stufen.push({ o: y0 + len * (1 - kh / fh), u: y0 + len * 40 / fh, nacht: nacht });
}
function grenze(el, nacht) {
var t = el.getBoundingClientRect().top + y;
stufen.push({ o: t - kh, u: t - vh + 40, nacht: nacht });
}
wechsel.forEach(function (t) {
var r = t.el.getBoundingClientRect(), fh = t.fest.offsetHeight, weg = r.height - fh;
if (!ruhig && weg > 8 && haelt(t.fest)) { kante(r.top + y, weg, fh, t.nacht, t.neu, t.alt); } else { grenze(t.el, t.nacht); }
});
if (zeit && blaetter.length === 3) {
var r = zeit.getBoundingClientRect(), fh = zfest.offsetHeight, weg = r.height - fh;
if (!ruhig && weg > 8 && haelt(zfest)) {
var Z = K.z.vw <= vh ? ZEIT_HOCH : ZEIT;
kante(r.top + y + Z[0][0] * weg, (Z[0][1] - Z[0][0]) * weg, fh, true, blaetter[1], blaetter[0]);
kante(r.top + y + Z[1][0] * weg, (Z[1][1] - Z[1][0]) * weg, fh, false, blaetter[2], blaetter[1]);
} else {
grenze(blaetter[1], true);
grenze(blaetter[2], false);
}
}
if (fuss) { grenze(fuss, false); }
stufen.sort(function (a, b) { return a.o - b.o; });
endeOben = ende ? ende.getBoundingClientRect().top + y : 0;
K.takt.stoss();
}
K.auf('mass', messen);
K.auf('ruhig', function () { w.setTimeout(messen, 0); });
messen();
K.takt.an(function (z) {
var y = z.y, i, k, p, o = false, u = false;
for (i = 0; i < kanten.length; i++) {
k = kanten[i];
p = K.grenze((y - k.y0) / k.len, 0, 1);
if (p !== k.p) {
k.p = p;
k.neu.style.setProperty('--p', p.toFixed(4));
if (k.alt) {
if ((p >= 1) !== k.zu) { k.zu = p >= 1; k.alt.style.visibility = k.zu ? 'hidden' : ''; }
}
}
}
for (i = 0; i < stufen.length; i++) {
if (y >= stufen[i].o) { o = stufen[i].nacht; }
if (y >= stufen[i].u) { u = stufen[i].nacht; }
}
K.klasse('c-nacht', o);
K.klasse('c-nacht-u', u);
K.klasse('c-ende', !!ende && y + z.vh > endeOben + 64);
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
weg = Math.max(1, r.height - fh);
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
