(function (w, d) {
'use strict';
var K = w.Krumme, ab = null;
var DAUER = 1150, VERSATZ = 70, KURVE = 'cubic-bezier(.66,0,.16,1)';
function start(el, info) {
ab = new AbortController();
var hoer = { signal: ab.signal }, lebt = function () { return !hoer.signal.aborted; };
var wand = K.qs('.hc-wand', el), tueren = K.qs('.hc-tueren', el), sag = K.qs('[data-hc-sag]', el);
var blaetter = K.qsa('.hc-blatt', el), striche = K.qsa('.hc-lauf button', el), zahl = K.qs('[data-hc-zahl]', el);
var name = K.qs('[data-hc-titel]', el), ziel = K.qs('[data-hc-ziel]', el), pause = K.qs('[data-hc-pause]', el), N = blaetter.length;
var TAKT = (parseFloat(el.getAttribute('data-hc-takt')) || 7) * 1000;
var offen = Math.max(0, blaetter.findIndex(function (f) { return f.hasAttribute('data-offen'); }));
var nr = 0, fahrtUhr = 0, faehrt = false, schwach = false;
var geholt = [];
function hole(n) {
n = (n + N) % N;
if (geholt[n]) { return geholt[n]; }
var bild = K.qs('.hc-gross', blaetter[n]);
K.qsa('[data-srcset]', blaetter[n]).forEach(function (b) {
b.srcset = b.getAttribute('data-srcset');
b.removeAttribute('data-srcset');
});
geholt[n] = new Promise(function (ok) {
function entschluesseln() { (bild.decode ? bild.decode() : Promise.resolve()).catch(function () {}).then(function () { ok(bild.naturalWidth > 0); }); }
if (bild.complete && bild.naturalWidth) { entschluesseln(); return; }
bild.addEventListener('load', entschluesseln, { once: true });
bild.addEventListener('error', function () { geholt[n] = null; ok(false); }, { once: true });
});
return geholt[n];
}
function stelle(n) {
var alt = blaetter[offen], neu = blaetter[n], drin = wand.contains(d.activeElement);
alt.removeAttribute('data-offen');
K.qs('.hc-link', alt).tabIndex = -1;
neu.setAttribute('data-offen', '');
K.qs('.hc-link', neu).tabIndex = 0;
striche[offen].removeAttribute('aria-current');
striche[n].setAttribute('aria-current', 'true');
zahl.textContent = n + 1;
name.textContent = neu.getAttribute('data-hc-name');
ziel.href = K.qs('.hc-link', neu).href;
offen = n;
if (drin) { K.qs('.hc-link', neu).focus({ preventScroll: true }); }
try { sessionStorage.setItem('krumme-hc', n); } catch (e) {}
taktNeu(); lauf();
}
function raeume() {
w.clearTimeout(fahrtUhr);
tueren.getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); });
tueren.textContent = '';
el.removeAttribute('data-hc-faehrt');
faehrt = false;
}
function baue(richtung) {
var bild = K.qs('.hc-gross', blaetter[offen]), src = bild.currentSrc || bild.src;
var B = wand.clientWidth, H = wand.clientHeight, lage = getComputedStyle(bild).objectPosition;
var zahlF = B >= 900 ? 5 : 4, kanten = [], i, teile = [], warte = [];
for (i = 0; i <= zahlF; i++) { kanten.push(Math.round(B * i / zahlF)); }
for (i = 0; i < zahlF; i++) {
var t = d.createElement('div'), innen = d.createElement('div'), im = new Image(), kante = d.createElement('div'), schatten = d.createElement('div');
t.className = 'hc-tuer';
t.setAttribute('data-seite', richtung > 0 ? 'l' : 'r');
t.style.left = kanten[i] + 'px';
t.style.width = (kanten[i + 1] - kanten[i]) + 'px';
t.style.zIndex = richtung > 0 ? i + 1 : zahlF - i;
innen.className = 'hc-tuer-bild';
im.decoding = 'sync';
im.alt = '';
im.draggable = false;
im.style.left = -kanten[i] + 'px';
im.style.width = B + 'px';
im.style.objectPosition = lage;
im.src = src;
kante.className = 'hc-tuer-kante';
schatten.className = 'hc-tuer-schatten';
innen.appendChild(im);
t.appendChild(innen); t.appendChild(schatten); t.appendChild(kante);
teile.push({ el: t, kante: kante, schatten: schatten, weg: richtung > 0 ? kanten[i + 1] + 2 : B - kanten[i] + 2, rang: richtung > 0 ? zahlF - 1 - i : i, aussen: richtung > 0 ? i === 0 : i === zahlF - 1 });
warte.push(im.decode ? im.decode().catch(function () {}) : Promise.resolve());
}
return Promise.all(warte).then(function () { return { teile: teile, B: B, H: H, richtung: richtung }; });
}
function fahre(n, bau) {
var gesamt = DAUER + VERSATZ * (bau.teile.length - 1), bilder = 0, t0 = 0, letzte = 0;
if (bau.B !== wand.clientWidth || bau.H !== wand.clientHeight) { stelle(n); return; }
faehrt = true;
el.setAttribute('data-hc-faehrt', '');
bau.teile.forEach(function (t) { tueren.appendChild(t.el); });
stelle(n);
bau.teile.forEach(function (t) {
var warten = t.rang * VERSATZ;
t.el.animate([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(' + (-bau.richtung * t.weg) + 'px,0,0)' }],
{ duration: DAUER, delay: warten, easing: KURVE, fill: 'both' });
if (!t.aussen) {
t.kante.animate([{ opacity: 0 }, { opacity: 1, offset: .12 }, { opacity: 1, offset: .9 }, { opacity: 0 }], { duration: DAUER, delay: warten, easing: 'linear', fill: 'both' });
t.schatten.animate([{ opacity: 0 }, { opacity: 1, offset: .22 }, { opacity: 1, offset: .8 }, { opacity: 0 }], { duration: DAUER, delay: warten, easing: 'linear', fill: 'both' });
}
});
function zaehle(t) {
if (!faehrt || !lebt()) { return; }
if (!t0) { t0 = t; }
bilder++; letzte = t;
w.requestAnimationFrame(zaehle);
}
w.requestAnimationFrame(zaehle);
w.clearTimeout(fahrtUhr);
fahrtUhr = w.setTimeout(function () {
if (bilder > 4 && (letzte - t0) / (bilder - 1) > 42 && d.visibilityState === 'visible') { schwach = true; }
raeume();
}, gesamt + 60);
}
function blende(n) {
var bild = K.qs('.hc-gross', blaetter[offen]), kopie = d.createElement('div'), im = new Image();
kopie.className = 'hc-blende';
im.decoding = 'sync'; im.alt = ''; im.src = bild.currentSrc || bild.src;
im.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:' + getComputedStyle(bild).objectPosition;
kopie.appendChild(im);
faehrt = true;
tueren.appendChild(kopie);
stelle(n);
kopie.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease', fill: 'both' });
w.clearTimeout(fahrtUhr);
fahrtUhr = w.setTimeout(raeume, 500);
}
function oeffne(n, richtung) {
n = (n + N) % N;
var meine = ++nr;
if (n === offen) { return; }
if (faehrt) { raeume(); }
hole(n + 1);
var grenze = new Promise(function (ok) { w.setTimeout(ok, 6000); });
Promise.race([hole(n), grenze]).then(function () {
if (!lebt() || meine !== nr) { return; }
if (K.ruhig() || !wand.animate || d.visibilityState !== 'visible') { stelle(n); return; }
if (schwach) { blende(n); return; }
return baue(richtung).then(function (bau) { if (lebt() && meine === nr) { fahre(n, bau); } });
});
sag.textContent = blaetter[n].getAttribute('data-hc-name') + ', ' + (n + 1) + ' von ' + N;
}
var selbst = !info.ruhig && !(navigator.connection && navigator.connection.saveData), sichtbar = true, taktUhr = 0, rest = TAKT, seit = 0, fuell = null;
function strich() { return K.qs('i', striche[offen]); }
function zeige() {
el.toggleAttribute('data-hc-steht', !selbst);
pause.setAttribute('aria-label', selbst ? 'Wechsel anhalten' : 'Wechsel fortsetzen');
}
function fuellWeg() { if (fuell) { fuell.cancel(); fuell = null; } }
function halt() {
if (!taktUhr) { return; }
w.clearTimeout(taktUhr); taktUhr = 0;
rest = Math.max(600, rest - (performance.now() - seit));
if (fuell) { fuell.pause(); }
}
function lauf() {
if (taktUhr || !selbst || !sichtbar || d.visibilityState !== 'visible' || !lebt()) { return; }
seit = performance.now();
if (!fuell && strich().animate) {
fuell = strich().animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: TAKT, easing: 'linear', fill: 'both' });
fuell.currentTime = TAKT - rest;
}
if (fuell) { fuell.play(); }
taktUhr = w.setTimeout(function () {
taktUhr = 0;
hole(offen + 1).then(function (da) { if (lebt() && selbst && sichtbar && !taktUhr) { if (da) { oeffne(offen + 1, 1); } else { taktNeu(); lauf(); } } });
}, rest);
}
function taktNeu() { w.clearTimeout(taktUhr); taktUhr = 0; fuellWeg(); rest = TAKT; }
function bedient() {
if (!selbst) { return; }
selbst = false; taktNeu(); zeige();
}
pause.addEventListener('click', function () {
selbst = !selbst;
zeige();
if (selbst) { lauf(); } else { halt(); }
}, hoer);
d.addEventListener('visibilitychange', function () { if (d.visibilityState === 'visible') { lauf(); } else { halt(); } }, hoer);
if ('IntersectionObserver' in w) {
var io = new IntersectionObserver(function (e) {
sichtbar = e[e.length - 1].intersectionRatio >= 0.5;
if (sichtbar) { lauf(); } else { halt(); }
}, { threshold: [0, 0.5, 1] });
io.observe(wand);
ab.signal.addEventListener('abort', function () { io.disconnect(); });
}
el.addEventListener('click', function (e) {
if (e.target.closest('.hc-kueche') && !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
e.preventDefault();
K.qs('.hc-link', blaetter[offen]).click();
return;
}
var b = e.target.closest('[data-hc-auf],[data-hc-schritt]');
if (!b) { return; }
bedient();
if (b.hasAttribute('data-hc-schritt')) {
var s = +b.getAttribute('data-hc-schritt');
oeffne(offen + s, s);
} else {
var n = +b.getAttribute('data-hc-auf');
oeffne(n, n > offen ? 1 : -1);
}
}, hoer);
d.addEventListener('keydown', function (e) {
var s = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
if (!s || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) { return; }
if (e.target.closest && e.target.closest('input,textarea,select,#umschalter,#kopf,dialog,[role="dialog"]')) { return; }
if (el.getBoundingClientRect().bottom < w.innerHeight * 0.4) { return; }
e.preventDefault();
bedient();
oeffne(offen + s, s);
}, hoer);
wand.addEventListener('dragstart', function (e) { e.preventDefault(); }, hoer);
w.addEventListener('resize', function () { if (faehrt) { raeume(); } }, hoer);
zeige();
hole(offen).then(function () {
if (!lebt()) { return; }
if (selbst) { hole(offen + 1); } else { (w.requestIdleCallback || w.setTimeout)(function () { if (lebt()) { hole(offen + 1); } }, w.requestIdleCallback ? { timeout: 2500 } : 1200); }
lauf();
});
ab.signal.addEventListener('abort', function () {
w.clearTimeout(fahrtUhr); w.clearTimeout(taktUhr);
fuellWeg();
tueren.textContent = '';
el.removeAttribute('data-hc-faehrt');
});
}
K.hero.melde('c', {
start: start,
stop: function () { if (ab) { ab.abort(); ab = null; } }
});
})(window, document);
