(function (w, d) {
'use strict';
var K = w.Krumme, ab = null;
function start(el, info) {
ab = new AbortController();
var hoer = { signal: ab.signal }, lebt = function () { return !hoer.signal.aborted; };
var wand = K.qs('.hc-wand', el), leiste = K.qs('.hc-leiste', el), sag = K.qs('[data-hc-sag]', el);
var fronten = K.qsa('.hc-front', el), kleine = K.qsa('button', leiste), texte = K.qsa('.hc-text', el), zahl = K.qs('[data-hc-zahl]', el), N = fronten.length;
var stapel = w.matchMedia('(max-aspect-ratio:1/1)');   // Hochformat: eine Kueche fuellt die Breite
var offen = Math.max(0, fronten.findIndex(function (f) { return f.hasAttribute('data-offen'); }));
var nr = 0, uhr = 0;
fronten.forEach(function (f, i) { K.qs('.hc-link', f).tabIndex = i === offen ? 0 : -1; });
var geholt = [];
function hole(n) {
if (geholt[n]) { return geholt[n]; }
var bild = K.qs('.hc-gross', fronten[n]);
K.qsa('[data-srcset]', fronten[n]).forEach(function (b) {
b.srcset = b.getAttribute('data-srcset');
b.removeAttribute('data-srcset');
});
geholt[n] = bild.decode().catch(function () {}).then(function () { bild.setAttribute('data-da', ''); });
return geholt[n];
}
function hintergrund() {
if (!lebt()) { return; }
var liste = fronten.map(function (f, i) { return i; }).sort(function (a, b) { return Math.abs(a - offen) - Math.abs(b - offen); });
var sparen = navigator.connection && navigator.connection.saveData;
if (sparen) { liste = liste.slice(0, 3); }
(function weiter() {
if (!lebt() || !liste.length) { return; }
hole(liste.shift()).then(function () { (w.requestIdleCallback || w.setTimeout)(weiter, w.requestIdleCallback ? { timeout: 800 } : 60); });
})();
}
function ruhe() { if (lebt()) { (w.requestIdleCallback || w.setTimeout)(hintergrund, w.requestIdleCallback ? { timeout: 1500 } : 400); } }
if (d.readyState === 'complete') { w.setTimeout(ruhe, 700); } else { w.addEventListener('load', function () { w.setTimeout(ruhe, 700); }, hoer); }
function stelle(n) {
var alt = fronten[offen], neu = fronten[n], drin = wand.contains(d.activeElement);
alt.removeAttribute('data-offen');
K.qs('.hc-link', alt).tabIndex = -1;
neu.setAttribute('data-offen', '');
K.qs('.hc-link', neu).tabIndex = 0;
kleine[offen].removeAttribute('aria-current');
kleine[n].setAttribute('aria-current', 'true');
texte[offen].removeAttribute('data-offen');
texte[n].setAttribute('data-offen', '');
zahl.textContent = n + 1;
el.style.setProperty('--o', n);
offen = n;
if (drin) { K.qs('.hc-link', neu).focus({ preventScroll: true }); }
sag.textContent = texte[n].getAttribute('data-hc-name') + ', ' + (n + 1) + ' von ' + N;
try { sessionStorage.setItem('krumme-hc', n); } catch (e) {}
}
function dabei(liste) {
fronten.forEach(function (f, i) { f.toggleAttribute('data-dabei', liste.indexOf(i) > -1); });
}
function fahrt() {
el.removeAttribute('data-hc-wart');
el.removeAttribute('data-hc-los');
el.setAttribute('data-faehrt', '');
w.clearTimeout(uhr);
uhr = w.setTimeout(function () { el.removeAttribute('data-faehrt'); dabei([]); }, 1000);
}
function fahre(n) {
if (K.ruhig()) {
if (d.startViewTransition) {
var vt = d.startViewTransition(function () { stelle(n); }), still = function () {};
vt.ready.catch(still); vt.finished.catch(still); vt.updateCallbackDone.catch(still);
} else { stelle(n); }
return;
}
dabei([offen, n]);
wand.getBoundingClientRect();
fahrt();
stelle(n);
}
function oeffne(n) {
n = (n + N) % N;
var meine = ++nr;
if (n === offen) { return; }
var warte = new Promise(function (ok) { w.setTimeout(ok, 1200); });
Promise.race([hole(n), warte]).then(function () { if (lebt() && meine === nr) { fahre(n); } });
hole((n + 1) % N);
}
el.addEventListener('click', function (e) {
if (e.target.closest('.hc-text') && !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
e.preventDefault();
K.qs('.hc-link', fronten[offen]).click();
return;
}
var b = e.target.closest('[data-hc-auf],[data-hc-schritt]');
if (!b) { return; }
if (b.hasAttribute('data-hc-schritt')) { oeffne(offen + (+b.getAttribute('data-hc-schritt'))); } else { oeffne(+b.getAttribute('data-hc-auf')); }
}, hoer);
fronten.forEach(function (f, i) { K.qs('.hc-auf', f).addEventListener('pointerenter', function () { hole(i); }, hoer); });
d.addEventListener('keydown', function (e) {
var s = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
if (!s || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) { return; }
if (e.target.closest && e.target.closest('input,textarea,select,#umschalter,#kopf,dialog,[role="dialog"]')) { return; }
if (el.getBoundingClientRect().bottom < w.innerHeight * 0.4) { return; }
e.preventDefault();
oeffne(offen + s);
}, hoer);
var zug = null, gezogen = 0;
function lage(dx) {
var b = wand.clientWidth, vor = fronten[offen + 1], zurueck = fronten[offen - 1];
if ((dx < 0 && !vor) || (dx > 0 && !zurueck)) { dx = dx * 0.25; }     // am Ende der Reihe: schwer, aber nicht starr
fronten[offen].style.transform = 'translateX(' + (dx > 0 && zurueck ? dx : dx * 0.3) + 'px)';
if (vor) { vor.style.transform = dx < 0 ? 'translateX(' + (b + 3 + dx) + 'px)' : ''; }
if (zurueck) { zurueck.style.transform = dx > 0 ? 'translateX(' + (-0.3 * b + 0.3 * dx) + 'px)' : ''; }
}
function los() { fronten.forEach(function (f) { f.style.transform = ''; }); }
wand.addEventListener('pointerdown', function (e) {
if (e.pointerType === 'mouse' || !e.isPrimary) { return; }
zug = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, an: false, letzte: [[e.timeStamp, e.clientX]] };
}, hoer);
wand.addEventListener('pointermove', function (e) {
if (!zug || e.pointerId !== zug.id) { return; }
var dx = e.clientX - zug.x, dy = e.clientY - zug.y;
if (!zug.an) {
if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) { return; }
zug.an = true;
zug.x += dx > 0 ? 8 : -8;      // ohne Ruck anfangen
dx = e.clientX - zug.x;
try { wand.setPointerCapture(e.pointerId); } catch (x) {}
++nr;
if (stapel.matches && !K.ruhig()) {
w.clearTimeout(uhr);
el.removeAttribute('data-faehrt');
dabei([offen - 1, offen, offen + 1]);
}
if (fronten[offen + 1]) { hole(offen + 1); }
if (fronten[offen - 1]) { hole(offen - 1); }
}
zug.letzte.push([e.timeStamp, e.clientX]);
if (zug.letzte.length > 6) { zug.letzte.shift(); }
if (stapel.matches && !K.ruhig()) { lage(dx); }
}, hoer);
wand.addEventListener('touchmove', function (e) { if (zug && zug.an && e.cancelable) { e.preventDefault(); } }, { passive: false, signal: ab.signal });
function ende(e) {
if (!zug || e.pointerId !== zug.id) { return; }
var z = zug;
zug = null;
if (!z.an) { return; }
gezogen = e.timeStamp;
var dx = e.clientX - z.x, erste = z.letzte[0], v = (e.clientX - erste[1]) / Math.max(1, e.timeStamp - erste[0]);
var ziel = offen;
if (e.type === 'pointerup' && (Math.abs(dx) > wand.clientWidth * 0.24 || (Math.abs(v) > 0.3 && Math.abs(dx) > 16 && v * dx > 0))) { ziel = offen + (dx < 0 ? 1 : -1); }
if (ziel < 0 || ziel >= N) { ziel = offen; }
if (!stapel.matches || K.ruhig()) { if (ziel !== offen) { oeffne(ziel); } return; }
wand.getBoundingClientRect();
fahrt();
if (ziel !== offen) { stelle(ziel); }
los();
}
wand.addEventListener('pointerup', ende, hoer);
wand.addEventListener('pointercancel', ende, hoer);
wand.addEventListener('click', function (e) {
if (gezogen && e.timeStamp - gezogen < 350) { e.preventDefault(); e.stopPropagation(); }
gezogen = 0;
}, { capture: true, signal: ab.signal });
wand.addEventListener('dragstart', function (e) { e.preventDefault(); }, hoer);
ab.signal.addEventListener('abort', function () { w.clearTimeout(uhr); });
}
K.hero.melde('c', {
start: start,
stop: function () { if (ab) { ab.abort(); ab = null; } }
});
})(window, document);
