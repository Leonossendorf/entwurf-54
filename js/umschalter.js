(function (w, d) {
'use strict';
var K = w.Krumme, H = w.krummeHero;
if (!K || !H || !H.el) { return; }
var html = K.html, feld = K.qs('#umschalter'), knoepfe = K.qsa('[data-hero-wahl]', feld);
var NAMEN = { a: 'A', b: 'B', c: 'C', d: 'D', alt: 'Bisher' };
var teile = {}, geladen = {}, aktiv = H.wahl, laeuft = '', nr = 0;
var altesEl = aktiv === 'alt' ? H.el : null;     // die alte Buehne wird nur einmal gebaut und dann aufgehoben
function lade(x) {
if (x === 'alt' || teile[x]) { return Promise.resolve(); }
if (!geladen[x]) {
geladen[x] = new Promise(function (ok) {
var s = d.createElement('script');
s.src = H.daten[x].js;
s.onload = s.onerror = ok;
d.head.appendChild(s);
});
}
return geladen[x];
}
function starte(x, erstes) {
laeuft = x;
if (x === 'alt') { if (!erstes && K.hineinEin) { K.hineinEin(); } return; }
if (!teile[x] || !teile[x].start) { return; }
try {
teile[x].start(H.el, {
ruhig: K.ruhig(), erstes: !!erstes, hoch: w.matchMedia('(max-aspect-ratio:2/3)').matches,
grob: w.matchMedia('(pointer:coarse)').matches, datei: K.wurzel + 'hero/' + x + '/'
});
} catch (e) { if (w.console) { console.error('Hero ' + x + ' start:', e); } }
}
function halt() {
var x = laeuft;
laeuft = '';
if (!x) { return; }
if (x === 'alt') { if (K.hineinAus) { K.hineinAus(); } return; }
try { if (teile[x] && teile[x].stop) { teile[x].stop(); } } catch (e) { if (w.console) { console.error('Hero ' + x + ' stop:', e); } }
}
function bilder(el) {
var liste = K.qsa('img', el).filter(function (i) { return i.loading !== 'lazy' && i.decode; });
return Promise.race([
Promise.all(liste.map(function (i) { return i.decode().catch(function () {}); })),
new Promise(function (ok) { w.setTimeout(ok, 4000); })
]);
}
function tausche(x, el) {
halt();
H.el.remove();
H.zeig(x);
if (x === 'alt') { altesEl = el; K.klasse('mit-buehne', !K.ruhig() && !!w.krummeBuehne && w.krummeBuehne()); }
K.klasse('kopf-weg', false);
K.klasse('kopf-fest', false);
H.rein(el);
aktiv = x;
w.scrollTo(0, 0);
K.sag('mass');
starte(x, false);
H.merke(x);
K.takt.stoss();
}
function nichts() {}
function wechsle(x) {
if (!H.daten[x]) { return; }
var meine = ++nr;
markiere(x);
feld.removeAttribute('aria-busy');
if (x === aktiv) { w.scrollTo(0, 0); return; }
feld.setAttribute('aria-busy', 'true');
var el = (x === 'alt' && altesEl) || H.bau(x);
Promise.all([lade(x), bilder(el)]).then(function () {
if (meine !== nr) { return; }
feld.removeAttribute('aria-busy');
if (d.startViewTransition && !K.ruhig()) {
html.setAttribute('data-hero-wechsel', '');
var vt = d.startViewTransition(function () { if (meine === nr) { tausche(x, el); } });
vt.ready.catch(nichts);
vt.updateCallbackDone.catch(nichts);
vt.finished.catch(nichts).then(function () { if (meine === nr) { html.removeAttribute('data-hero-wechsel'); } });
} else { tausche(x, el); }
});
}
K.hero = {
melde: function (x, teil) { teile[x] = teil; },
setze: wechsle,
kopf: function (quer, hoch) { html.setAttribute('data-kopf', quer); html.setAttribute('data-kopf-hoch', hoch || quer); },
stand: function () { return { aktiv: aktiv, laeuft: laeuft, gemeldet: Object.keys(teile) }; }
};
K.auf('ruhig', function () {
if (aktiv === 'alt') { return; }
halt();
H.el.remove();
H.rein(H.bau(aktiv));
starte(aktiv, false);
});
var griff = K.qs('.um-griff', feld), gross = w.matchMedia('(min-width:1100px)');
function markiere(x) {
knoepfe.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-hero-wahl') === x ? 'true' : 'false'); });
K.qs('[data-um-jetzt]', feld).textContent = NAMEN[x];
}
function klappe(auf, merken) {
feld.classList.toggle('auf', auf);
griff.setAttribute('aria-expanded', auf ? 'true' : 'false');
griff.setAttribute('aria-label', auf ? 'Umschalter einklappen' : 'Startbild wechseln, jetzt ' + K.qs('[data-um-jetzt]', feld).textContent);
if (merken && gross.matches) { K.schreibe('krumme-umschalter', auf ? 'auf' : 'zu'); }
}
griff.addEventListener('click', function () { klappe(!feld.classList.contains('auf'), true); });
knoepfe.forEach(function (b, i) {
b.addEventListener('click', function () { wechsle(b.getAttribute('data-hero-wahl')); });
b.addEventListener('keydown', function (e) {
var s = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
if (s) { e.preventDefault(); knoepfe[(i + s + knoepfe.length) % knoepfe.length].focus(); }
});
});
feld.addEventListener('keydown', function (e) {
if (e.key === 'Escape' && feld.classList.contains('auf')) { klappe(false, true); griff.focus(); }
});
markiere(aktiv);
klappe(gross.matches && K.lese('krumme-umschalter', '') !== 'zu');
function zu(e) { if (!gross.matches && feld.classList.contains('auf') && !(e.target.closest && e.target.closest('#umschalter'))) { klappe(false); } }
d.addEventListener('pointerdown', zu, { passive: true, capture: true });
feld.hidden = false;
K.takt.an(function (z) {
feld.classList.toggle('weg', H.el.getBoundingClientRect().bottom < z.vh * 0.5);
return false;
});
lade(aktiv).then(function () { if (!laeuft) { starte(aktiv, true); } });
})(window, document);
