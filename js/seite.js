(function (w, d) {
'use strict';
var K = w.Krumme = w.Krumme || {};
var html = d.documentElement;
K.html = html;
K.wurzel = html.getAttribute('data-w') || '';
K.qs = function (s, el) { return (el || d).querySelector(s); };
K.qsa = function (s, el) { return Array.prototype.slice.call((el || d).querySelectorAll(s)); };
K.lese = function (k, sonst) {
try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : sonst; } catch (e) { return sonst; }
};
K.schreibe = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
K.ruhig = function () { return html.classList.contains('ruhig'); };
K.grenze = function (x, a, b) { return x < a ? a : (x > b ? b : x); };
K.klasse = function (name, an) {
if (html.classList.contains(name) !== !!an) { html.classList.toggle(name, !!an); }
};
var hoerer = {};
K.auf = function (name, fn) { (hoerer[name] = hoerer[name] || []).push(fn); };
K.sag = function (name, wert) { (hoerer[name] || []).forEach(function (fn) { fn(wert); }); };
var teilnehmer = [], geplant = false, letzte = 0;
var z = K.z = { y: 0, vh: w.innerHeight, vw: html.clientWidth, dt: 16.7, roh: 16.7 };
function bild(t) {
geplant = false;
z.roh = letzte ? t - letzte : 16.7;
z.dt = Math.min(50, z.roh);
letzte = t;
z.y = w.pageYOffset;
var weiter = false;
for (var i = 0; i < teilnehmer.length; i++) {
if (teilnehmer[i](z) === true) { weiter = true; }
}
if (weiter) { stoss(); } else { letzte = 0; }
}
function stoss() {
if (!geplant) { geplant = true; w.requestAnimationFrame(bild); }
}
K.takt = { an: function (fn) { teilnehmer.push(fn); stoss(); }, stoss: stoss };
K.daempfe = function (ist, ziel, dt, tau, genau) {
var rest = ziel - ist;
if (Math.abs(rest) < (genau || 0.0005)) { return ziel; }
return ist + rest * (1 - Math.exp(-dt / tau));
};
function mass() {
z.vh = w.innerHeight;
z.vw = html.clientWidth;
K.sag('mass');
stoss();
}
w.addEventListener('scroll', stoss, { passive: true });
w.addEventListener('resize', mass);
w.addEventListener('load', mass);
w.addEventListener('pageshow', function (e) { if (e.persisted) { mass(); K.sag('zurueck'); } });
if (d.fonts && d.fonts.ready) { d.fonts.ready.then(mass); }
if (w.STAND && w.fetch && /^https?:$/.test(w.location.protocol)) {
w.fetch(K.wurzel + 'stand.txt?' + Date.now(), { cache: 'no-store' }).then(function (r) {
return r.ok ? r.text() : '';
}).then(function (t) {
t = (t || '').trim();
var schon = '';
try { schon = sessionStorage.getItem('krumme-stand') || ''; } catch (e) {}
if (/^\d{8}-\d{6}$/.test(t) && t !== w.STAND && t !== schon) {
try { sessionStorage.setItem('krumme-stand', t); } catch (e) { return; }
w.location.replace(w.location.pathname + '?s=' + t + w.location.hash);
}
}).catch(function () {});
}
})(window, document);
(function (w, d) {
'use strict';
var K = w.Krumme, html = K.html;
var kopf = K.qs('#kopf'), menue = K.qs('#menue'), knopf = K.qs('.menue-knopf');
if (!kopf) { return; }
var raum = K.qs('.raum'), bahn = null, vorspann = null, abschluss = K.qs('.abschluss');
var offen = false, erzwungen = false, yAlt = w.pageYOffset, raumEnde = 0, bahnEnde = 0, imFeld = false;
var heroAb = 0, heroEnde = 0, abschlussOben = 0, merkZeit = 0;
var neuSeite = d.getElementById('start-neu'), heldEnde = 0, halt = 0;
var rahmen = w.matchMedia ? w.matchMedia('(max-aspect-ratio:2/3)') : null;
var breit = w.matchMedia ? w.matchMedia('(min-width:1100px)') : null;
if (yAlt > 8) { K.klasse('kopf-fest', true); }
function messen() {
var y = w.pageYOffset;
bahn = K.qs('.bahn'); vorspann = K.qs('.hero-kopf');
raumEnde = raum ? raum.getBoundingClientRect().bottom + y - kopf.offsetHeight - 8 : 0;
bahnEnde = bahn ? bahn.getBoundingClientRect().bottom + y : 0;
heroAb = vorspann ? vorspann.getBoundingClientRect().bottom + y - kopf.offsetHeight : 0;
heroEnde = vorspann ? bahnEnde - kopf.offsetHeight - 8 : 0;
abschlussOben = abschluss ? abschluss.getBoundingClientRect().top + y : 0;
var held = neuSeite && d.getElementById('start');
heldEnde = held ? held.getBoundingClientRect().bottom + y - kopf.offsetHeight : 0;
}
K.auf('mass', messen);
messen();
function setze(an, fokus) {
if (offen === an) { return; }
offen = an;
K.klasse('menue-offen', an);
if (knopf) { knopf.setAttribute('aria-expanded', an ? 'true' : 'false'); }
if (an) {
K.klasse('kopf-weg', false);
if (fokus) { var erster = K.qs('a', menue); if (erster) { erster.focus(); } }
} else if (fokus && knopf) {
knopf.focus();
}
K.takt.stoss();
}
K.menue = setze;
if (knopf && menue) {
knopf.addEventListener('click', function (e) { setze(!offen, e.detail === 0); });
menue.addEventListener('click', function (e) { if (e.target.closest('a')) { setze(false); } });
d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && offen) { setze(false, true); } });
d.addEventListener('click', function (e) {
if (offen && !e.target.closest('#kopf')) { setze(false); }
});
}
d.addEventListener('click', function (e) {
var b = e.target.closest('[data-menue-auf]');
if (!b) { return; }
e.stopPropagation();
erzwungen = true;
K.klasse('kopf-weg', false);
if (knopf && knopf.offsetParent) { setze(true, e.detail === 0); } else { var l = K.qs('a', menue); if (l && e.detail === 0) { l.focus(); } }
});
kopf.addEventListener('focusin', function () { erzwungen = true; if (w.pageYOffset > 8) { K.klasse('kopf-fest', true); } K.klasse('kopf-weg', false); });
K.auf('gemerkt', function () {
if (!merkZeit && !html.classList.contains('kopf-weg')) { return; }
erzwungen = true;
if (w.pageYOffset > 8) { K.klasse('kopf-fest', true); }
K.klasse('kopf-weg', false);
w.clearTimeout(merkZeit);
merkZeit = w.setTimeout(function () {
merkZeit = 0;
if (offen || kopf.contains(d.activeElement) || w.pageYOffset <= 8) { return; }
erzwungen = false;
K.klasse('kopf-weg', true);
}, 2600);
});
if (neuSeite) {
d.addEventListener('click', function (e) {
var a = e.target.closest && e.target.closest('a[href^="#"]');
if (!a || a.getAttribute('href').length < 2 || e.defaultPrevented) { return; }
halt = Date.now() + 1600;
K.klasse('kopf-fest', true);
K.klasse('kopf-weg', false);
K.takt.stoss();
});
w.addEventListener('scrollend', function () { if (halt > 1) { halt = 1; yAlt = w.pageYOffset; } });
}
d.addEventListener('focusin', function (e) { imFeld = !!(e.target.closest && e.target.closest('input,textarea')); K.takt.stoss(); });
d.addEventListener('focusout', function () { imFeld = false; K.takt.stoss(); });
K.takt.an(function (z) {
var y = z.y, weg = y - yAlt, sichtbar = !html.classList.contains('kopf-weg'), war = sichtbar;
K.klasse('gescrollt', y > 4);
if (merkZeit && Math.abs(weg) > 6) { w.clearTimeout(merkZeit); merkZeit = 0; }
if (offen) {
sichtbar = true;
} else if (vorspann && rahmen && rahmen.matches && y < heroEnde && html.classList.contains('mit-buehne')) {
sichtbar = true; erzwungen = false;
} else if ((raum && y < raumEnde && !(breit && breit.matches)) || (vorspann && y > heroAb && y < heroEnde && html.classList.contains('mit-buehne'))) {
if (erzwungen && weg > 6) { erzwungen = false; }
sichtbar = erzwungen;
} else {
if (y <= 8) { sichtbar = true; erzwungen = false; halt = 0; }
else if (neuSeite && breit && breit.matches && y > heldEnde) { sichtbar = true; halt = 0; K.klasse('kopf-fest', true); }
else if (halt && (Date.now() < halt || weg <= 6)) { sichtbar = true; if (Date.now() < halt) { yAlt = y; } }
else if (weg > 6) { sichtbar = false; erzwungen = false; halt = 0; }
else if (weg < -6) { sichtbar = true; }
}
if (Math.abs(weg) > 6) { yAlt = y; }
if (!sichtbar && offen) { setze(false); }
if (y <= 8) { K.klasse('kopf-fest', false); } else if (sichtbar && !war) { K.klasse('kopf-fest', true); }
K.klasse('kopf-weg', !sichtbar);
var inBuehne = html.classList.contains('mit-buehne') && bahn && y < bahnEnde - z.vh * 0.45;
var imAbschluss = abschluss && y + z.vh > abschlussOben + 64;
K.klasse('daumen-da', y > z.vh * 0.9 && !inBuehne && !imFeld && !imAbschluss);
return false;
});
function eng() {
K.qsa('[data-eng]').forEach(function (el) {
el.style.width = '';
var r = d.createRange();
r.selectNodeContents(el);
var b = Math.ceil(r.getBoundingClientRect().width);
if (b > 0 && b < el.clientWidth - 2) { el.style.width = (b + 1) + 'px'; }
});
}
K.auf('mass', eng);
eng();
})(window, document);
(function (d) {
'use strict';
var alle = Array.prototype.slice.call(d.querySelectorAll('.logo-tausch')), h = d.documentElement;
function zeig() { alle.forEach(function (b) { b.setAttribute('aria-pressed', h.getAttribute('data-logo') === 'alt' ? 'true' : 'false'); }); }
zeig();
alle.forEach(function (b) {
b.addEventListener('click', function () {
var alt = h.getAttribute('data-logo') === 'alt';
if (alt) { h.removeAttribute('data-logo'); } else { h.setAttribute('data-logo', 'alt'); }
try { localStorage.setItem('krumme-logo', alt ? 'neu' : 'alt'); } catch (e) {}
zeig();
});
});
})(document);
(function (w, d) {
'use strict';
var K = w.Krumme;
if (!K) { return; }
var html = K.html, hier = html.getAttribute('data-start') || '';
function stand() { return html.getAttribute('data-aufbau') || 'a'; }
function start(x) { return (K.wurzel || './') + (x === 'a' ? '' : x + '/'); }
var wurzel = d.createElement('a');
wurzel.href = K.wurzel || './';
var pfade = [wurzel.pathname, wurzel.pathname + 'b/', wurzel.pathname + 'c/'];
function links() {
var x = stand();
K.qsa('a[href]').forEach(function (a) {
if ((a.getAttribute('href') || '').charAt(0) === '#' || a.host !== w.location.host || pfade.indexOf(a.pathname) < 0) { return; }
var ziel = start(x) + a.hash;
if (a.getAttribute('href') !== ziel) { a.setAttribute('href', ziel); }
});
}
function ordne() {
var name = 'data-f' + stand(), eltern = [];
K.qsa('[' + name + ']').forEach(function (el) { if (eltern.indexOf(el.parentNode) < 0) { eltern.push(el.parentNode); } });
eltern.forEach(function (p) {
var kinder = Array.prototype.slice.call(p.children), platz = function (el) { return el.hasAttribute(name) ? +el.getAttribute(name) : 99; };
var neu = kinder.slice().sort(function (a, b) { return platz(a) - platz(b) || kinder.indexOf(a) - kinder.indexOf(b); });
if (neu.some(function (el, i) { return el !== kinder[i]; })) { neu.forEach(function (el) { p.appendChild(el); }); }
});
}
function wende() { links(); ordne(); }
wende();
function wechsle(x) {
if (!/^[abc]$/.test(x) || x === stand()) { return; }
try { localStorage.setItem('krumme-aufbau', x); } catch (e) {}
if (hier) { w.location.href = start(x) + (x === 'a' ? '?aufbau=a' : ''); return; }
if (K.menue) { K.menue(false); }
html.setAttribute('data-aufbau', x);
var l = w.location, q = l.search.replace(/^\?/, '').split('&').filter(function (t) { return t && !/^aufbau=/.test(t); });
q.push('aufbau=' + x);
try { w.history.replaceState(w.history.state, '', l.pathname + '?' + q.join('&') + l.hash); } catch (e) {}
wende();
markiere();
K.sag('aufbau', x);
K.sag('mass');
K.takt.stoss();
}
K.aufbau = { stand: stand, start: start, setze: wechsle };
var feld = K.qs('#umschalter'), knoepfe = feld ? K.qsa('[data-aufbau-wahl]', feld) : [];
var griff = feld && K.qs('.um-griff', feld), jetzt = feld && K.qs('[data-um-jetzt]', feld), gross = w.matchMedia('(min-width:1100px)');
function markiere() {
if (!feld) { return; }
var x = stand();
knoepfe.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-aufbau-wahl') === x ? 'true' : 'false'); });
jetzt.textContent = x.toUpperCase();
if (!feld.classList.contains('auf')) { griff.setAttribute('aria-label', 'Aufbau wechseln, jetzt ' + jetzt.textContent); }
}
w.addEventListener('storage', function (e) {
if (e.key === 'krumme-aufbau' && /^[abc]$/.test(e.newValue || '') && !hier && e.newValue !== stand()) {
html.setAttribute('data-aufbau', e.newValue); wende(); markiere(); K.sag('aufbau', e.newValue); K.sag('mass');
}
});
if (!feld) { return; }
var y_auf = 0;
function klappe(auf_, merken) {
y_auf = w.pageYOffset;
feld.classList.toggle('auf', auf_);
griff.setAttribute('aria-expanded', auf_ ? 'true' : 'false');
griff.setAttribute('aria-label', auf_ ? 'Feld einklappen' : 'Aufbau wechseln, jetzt ' + jetzt.textContent);
if (merken && gross.matches) { K.schreibe('krumme-umschalter', auf_ ? 'auf' : 'zu'); }
K.takt.stoss();
}
griff.addEventListener('click', function () { klappe(!feld.classList.contains('auf'), true); });
knoepfe.forEach(function (b, i) {
b.addEventListener('click', function () { wechsle(b.getAttribute('data-aufbau-wahl')); });
b.addEventListener('keydown', function (e) {
var s = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
if (s) { e.preventDefault(); knoepfe[(i + s + knoepfe.length) % knoepfe.length].focus(); }
});
});
feld.addEventListener('keydown', function (e) {
if (e.key === 'Escape' && feld.classList.contains('auf')) { e.stopPropagation(); klappe(false, true); griff.focus(); }
});
klappe(gross.matches && K.lese('krumme-umschalter', '') !== 'zu');
markiere();
d.addEventListener('pointerdown', function (e) {
if (!gross.matches && feld.classList.contains('auf') && !(e.target.closest && e.target.closest('#umschalter'))) { klappe(false); }
}, { passive: true, capture: true });
var herzen = [], im_fokus = null;
function sammle() { herzen = K.qsa('.herz,[data-merk]').filter(function (el) { return !el.closest('dialog,#umschalter'); }); }
function trifft(a, el) {
var b = el.getBoundingClientRect();
return b.width > 0 && b.left < a.right - 1 && b.right > a.left + 1 && b.top < a.bottom - 1 && b.bottom > a.top + 1;
}
function pruefe(z) {
var offen = !gross.matches && feld.classList.contains('auf');
if (offen && Math.abs(z.y - y_auf) > 24) { klappe(false); offen = false; }
var a = feld.getBoundingClientRect(), weg = false;
if (a.width > 0 && !offen) {
for (var i = 0; i < herzen.length && !weg; i++) { weg = trifft(a, herzen[i]); }
if (!weg && im_fokus && d.contains(im_fokus)) { weg = trifft(a, im_fokus); }
}
if (feld.classList.contains('weicht') !== weg) { feld.classList.toggle('weicht', weg); }
return false;
}
d.addEventListener('focusin', function (e) {
im_fokus = feld.contains(e.target) || !e.target.getBoundingClientRect ? null : e.target;
K.takt.stoss();
});
K.auf('mass', sammle);
K.auf('gemerkt', function () { w.setTimeout(function () { sammle(); K.takt.stoss(); }, 0); });
sammle();
feld.hidden = false;
K.takt.an(pruefe);
})(window, document);
(function (w, d) {
'use strict';
var K = w.Krumme, NAME = 'krumme-von', hier = K && K.html.getAttribute('data-start');
if (!K) { return; }
function merke(v) { try { if (v) { sessionStorage.setItem(NAME, v); } else { sessionStorage.removeItem(NAME); } } catch (e) {} }
if (hier) {
d.addEventListener('click', function (e) {
var a = e.target.closest && e.target.closest('a[href*="kuechen/"]'), stelle = a && a.closest('[data-marke]');
if (a) { merke(stelle && stelle.id ? hier + '#' + stelle.id : ''); }
});
return;
}
var link = K.qs('[data-zurueck]'), wort = link && K.qs('[data-zurueck-wort]', link);
if (!wort) { merke(''); return; }
var alt = { ziel: link.getAttribute('href'), wort: wort.innerHTML };
function setze() {
var von = null;
try { von = /^([abc])#([\w-]+)$/.exec(sessionStorage.getItem(NAME) || ''); } catch (e) {}
var ja = !!von && !!K.aufbau && von[1] === K.aufbau.stand();
link.setAttribute('href', ja ? K.aufbau.start(von[1]) + '#' + von[2] : alt.ziel);
wort.innerHTML = ja ? 'Zurück<span class="lage-lang"> zur Startseite</span>' : alt.wort;
if (ja) { link.setAttribute('aria-label', 'Zurück zur Startseite, an die Stelle von vorhin'); } else { link.removeAttribute('aria-label'); }
}
setze();
K.auf('aufbau', setze);
K.auf('zurueck', setze);
})(window, document);
(function (w, d) {
'use strict';
var K = w.Krumme, html = K.html;
var feld = K.qs('#hilfen');
if (!feld) { return; }
var ausloeser = K.qsa('.hilfe-knopf,.hilfe-zeile');
var schalter = K.qsa('[data-schalter]', feld);
var wahl = K.lese('krumme-anzeige', {}) || {};
function zeige() {
schalter.forEach(function (b) {
var k = b.getAttribute('data-schalter');
b.setAttribute('aria-checked', html.classList.contains(k) ? 'true' : 'false');
});
}
function auf(an, fokus) {
feld.hidden = !an;
ausloeser.forEach(function (b) { b.setAttribute('aria-expanded', an ? 'true' : 'false'); });
if (an && fokus && schalter[0]) { schalter[0].focus(); }
}
ausloeser.forEach(function (b) {
b.addEventListener('click', function (e) { auf(feld.hidden, e.detail === 0); });
});
d.addEventListener('keydown', function (e) {
if (e.key === 'Escape' && !feld.hidden) {
var sichtbar = ausloeser.filter(function (b) { return b.offsetParent; })[0];
auf(false);
if (sichtbar) { sichtbar.focus(); }
}
});
d.addEventListener('click', function (e) {
if (!feld.hidden && !e.target.closest('#hilfen,.hilfe-knopf,.hilfe-zeile')) { auf(false); }
});
schalter.forEach(function (b) {
b.addEventListener('click', function () {
var k = b.getAttribute('data-schalter'), an = !html.classList.contains(k);
wahl[k] = an;
K.schreibe('krumme-anzeige', wahl);
html.classList.toggle(k, an);
zeige();
K.sag(k, an);
K.sag('mass');
K.takt.stoss();
});
});
zeige();
})(window, document);
(function (w, d) {
'use strict';
var K = w.Krumme;
var daten = {};
try { daten = JSON.parse(K.qs('#kuechen-daten').textContent) || {}; } catch (e) {}
var feld = K.qs('#merkliste');
var SCHLUESSEL = 'krumme-merk';
function lies() {
var l = K.lese(SCHLUESSEL, []);
return Array.isArray(l) ? l.filter(function (id) { return daten[id]; }) : [];
}
var liste = lies();
K.merkliste = function () { return liste.map(function (id) { return daten[id].n; }); };
var herzBild = K.qs('.merk-knopf .sym');
function gross(id) {
var k = daten[id], li = d.createElement('li'), a = d.createElement('a'), img = d.createElement('img'), name = d.createElement('a'), herz = d.createElement('button');
a.href = name.href = K.wurzel + k.u;
a.className = 'merk-bild'; a.tabIndex = -1; a.setAttribute('aria-hidden', 'true');
img.src = K.wurzel + (k.g || k.b); img.width = 960; img.height = 640; img.alt = ''; img.loading = 'lazy';
a.appendChild(img);
name.className = 'merk-name'; name.textContent = k.n;
herz.type = 'button'; herz.className = 'herz herz-ecke';
herz.setAttribute('data-merk', id); herz.setAttribute('aria-pressed', 'true');
herz.setAttribute('aria-label', k.n + ' ist gemerkt, von der Merkliste entfernen');
if (herzBild) { herz.appendChild(herzBild.cloneNode(true)); }
li.appendChild(a); li.appendChild(herz); li.appendChild(name);
return li;
}
function eintrag(id) {
var k = daten[id], li = d.createElement('li');
var a = d.createElement('a'), img = d.createElement('img'), name = d.createElement('a'), weg = d.createElement('button');
a.href = name.href = K.wurzel + k.u;
a.className = 'merk-bild';
a.tabIndex = -1;
a.setAttribute('aria-hidden', 'true');
img.src = K.wurzel + k.b;
img.width = 96; img.height = 64; img.alt = ''; img.loading = 'lazy';
a.appendChild(img);
name.textContent = k.n;
weg.type = 'button';
weg.textContent = 'Entfernen';
weg.setAttribute('aria-label', k.n + ' von der Merkliste entfernen');
weg.setAttribute('data-merk-weg', id);
li.appendChild(a); li.appendChild(name); li.appendChild(weg);
return li;
}
function zeichne() {
var n = liste.length;
K.klasse('hat-merk', n > 0);
K.qsa('[data-merk-zahl]').forEach(function (el) { el.textContent = n ? String(n) : ''; });
K.qsa('.merk-knopf').forEach(function (b) {
b.setAttribute('aria-label', n ? 'Merkliste öffnen, ' + n + (n === 1 ? ' Küche' : ' Küchen') + ' gemerkt' : 'Merkliste öffnen');
});
K.qsa('[data-merk]').forEach(function (b) {
var id = b.getAttribute('data-merk'), an = liste.indexOf(id) > -1, k = daten[id];
b.setAttribute('aria-pressed', an ? 'true' : 'false');
var wort = K.qs('[data-merk-wort]', b);
if (wort) { var nm = wort.getAttribute('data-merk-name'); wort.textContent = nm ? (an ? nm + ' ist gemerkt' : nm + ' merken') : (an ? 'Gemerkt' : 'Merken'); }
else if (k) { b.setAttribute('aria-label', an ? k.n + ' ist gemerkt, von der Merkliste entfernen' : k.n + ' merken'); }
});
K.qsa('[data-merk-liste]').forEach(function (ul) {
var imFeld = feld && feld.contains(ul);
ul.textContent = '';
liste.forEach(function (id) { ul.appendChild(imFeld ? gross(id) : eintrag(id)); });
});
var erste = Object.keys(daten)[0];
K.qsa('[data-merk-leer-bild]').forEach(function (img) { if (!n && erste && !img.getAttribute('src')) { img.src = K.wurzel + (daten[erste].g || daten[erste].b); } });
K.qsa('[data-merk-leer]').forEach(function (el) { el.hidden = n > 0; });
K.qsa('[data-merk-fuss],[data-merk-feld]').forEach(function (el) { el.hidden = n === 0; });
K.qsa('[data-merk-wert]').forEach(function (el) { el.value = K.merkliste().join(', '); });
}
function setze(id, an) {
liste = lies();
var i = liste.indexOf(id), neu = an && i < 0 && !!daten[id];
if (neu) { liste.push(id); }
if (!an && i > -1) { liste.splice(i, 1); }
K.schreibe(SCHLUESSEL, liste);
zeichne();
var n = liste.length, k = daten[id];
K.qsa('[data-merk-sag]').forEach(function (el) {
el.textContent = !k ? '' : (neu ? k.n + ' gemerkt. ' + n + (n === 1 ? ' Küche' : ' Küchen') + ' auf der Merkliste.' : k.n + ' von der Merkliste entfernt.');
});
if (neu) { K.sag('gemerkt', id); }
zeichen(neu ? id : '');
if (!an && feld && feld.open) { var z = K.qs('[data-merk]', feld) || K.qs('[data-zu]', feld); if (z) { z.focus(); } }
}
var zeichenEl = K.qs('[data-merk-zeichen]'), zeichenZeit = 0;
function zeichen(id) {
if (!zeichenEl) { return; }
w.clearTimeout(zeichenZeit);
var k = daten[id];
if (!k || (feld && feld.open)) { zeichenEl.hidden = true; return; }
K.qs('img', zeichenEl).src = K.wurzel + k.b;
K.qs('[data-merk-zeichen-name]', zeichenEl).textContent = k.n + ' ist gemerkt';
zeichenEl.hidden = false;
zeichenZeit = w.setTimeout(function () { if (!zeichenEl.contains(d.activeElement)) { zeichenEl.hidden = true; } }, 4200);
}
d.addEventListener('click', function (e) {
var b = e.target.closest('[data-merk]');
if (b) { setze(b.getAttribute('data-merk'), b.getAttribute('aria-pressed') !== 'true'); return; }
var weg = e.target.closest('[data-merk-weg]');
if (weg) {
var naechster = weg.closest('li').nextElementSibling || weg.closest('li').previousElementSibling;
var ul = weg.closest('ul');
setze(weg.getAttribute('data-merk-weg'), false);
var ziel = ul.querySelector('button') || (feld && feld.open ? K.qs('[data-zu]', feld) : null);
if (ziel && naechster !== undefined) { ziel.focus(); }
return;
}
if (e.target.closest('.merk-knopf')) { auf(); return; }
var leer = e.target.closest('[data-merk-leer]');
if (leer && feld && feld.open && leer.pathname === w.location.pathname) { e.preventDefault(); zu(); }
});
function auf() {
if (!feld || feld.open) { return; }
if (zeichenEl) { zeichenEl.hidden = true; }
feld.showModal();
w.requestAnimationFrame(function () { feld.classList.add('offen'); });
}
function zu() {
if (!feld || !feld.open) { return; }
feld.classList.remove('offen');
if (K.ruhig()) { feld.close(); return; }
w.setTimeout(function () { if (!feld.classList.contains('offen')) { feld.close(); } }, 260);
}
if (feld) {
feld.addEventListener('cancel', function (e) { e.preventDefault(); zu(); });
feld.addEventListener('click', function (e) {
if (e.target === feld || e.target.closest('[data-zu]')) {
if (e.target === feld) {
var r = feld.getBoundingClientRect();
if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { return; }
}
zu();
}
});
}
w.addEventListener('storage', function (e) { if (e.key === SCHLUESSEL) { liste = lies(); zeichne(); } });
K.auf('zurueck', function () { liste = lies(); zeichne(); });
zeichne();
})(window, document);
(function (w, d) {
'use strict';
var K = w.Krumme;
function fehler(el, text) {
var feld = el.closest('.feld'), alt = feld && feld.querySelector('.fehler');
if (alt) { alt.remove(); }
if (text) {
var p = d.createElement('p');
p.className = 'fehler';
p.id = el.id + '-fehler';
p.textContent = text;
feld.appendChild(p);
el.setAttribute('aria-invalid', 'true');
el.setAttribute('aria-describedby', p.id);
} else {
el.removeAttribute('aria-invalid');
el.removeAttribute('aria-describedby');
}
}
function pruefe(el) {
var v = el.value.trim(), ok = v.length > 0;
if (ok && el.getAttribute('data-pruefe') === 'kontakt') {
ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || v.replace(/\D/g, '').length >= 6;
}
fehler(el, ok ? '' : el.getAttribute('data-fehler') || 'Bitte ausfüllen.');
return ok;
}
K.qsa('form[data-formular]').forEach(function (form) {
var best = form.parentNode.querySelector('[data-bestaetigung]');
var pflicht = K.qsa('[required]', form);
pflicht.forEach(function (el) {
el.addEventListener('input', function () { if (el.hasAttribute('aria-invalid')) { pruefe(el); } });
});
function fertig() {
var namen = form.querySelector('[data-merk-wert]'), zeile = best.querySelector('[data-bestaetigung-merk]');
if (zeile) {
zeile.hidden = !(namen && namen.value);
if (namen && namen.value) { zeile.textContent = (form.getAttribute('data-ziel') ? 'Mit der Anfrage gehen Ihre gemerkten Küchen mit: ' : 'In der fertigen Seite gehen auch Ihre gemerkten Küchen mit: ') + namen.value + '.'; }
}
form.hidden = true;
best.hidden = false;
best.focus();
var r = best.getBoundingClientRect();
if (r.top < 80 || r.top > w.innerHeight * 0.6) { w.scrollBy(0, r.top - 120); }
}
form.addEventListener('submit', function (e) {
e.preventDefault();
var erster = null;
pflicht.forEach(function (el) { if (!pruefe(el) && !erster) { erster = el; } });
if (erster) { erster.focus(); return; }
var ziel = form.getAttribute('data-ziel');
if (!ziel) { fertig(); return; }
var knopf = form.querySelector('[type="submit"]');
knopf.disabled = true;
w.fetch(ziel, { method: 'POST', body: new FormData(form) }).then(function (r) {
if (!r.ok) { throw new Error('Status ' + r.status); }
fertig();
}).catch(function () {
knopf.disabled = false;
fehler(pflicht[pflicht.length - 1], 'Das hat nicht geklappt. Bitte noch einmal versuchen oder anrufen.');
});
});
var nochmal = best && best.querySelector('[data-nochmal]');
if (nochmal) {
nochmal.addEventListener('click', function () {
best.hidden = true;
form.hidden = false;
var erstes = form.querySelector('input:not([type="hidden"])');
if (erstes) { erstes.focus(); }
});
}
});
})(window, document);
(function (w, d) {
'use strict';
var K = w.Krumme;
var felder = K.qsa('#ansicht,#merkliste').map(function (f) {
return { id: f.id, el: f, was: 'open', offen: function () { return f.open; }, zu: function () { f.classList.remove('offen'); f.close(); } };
}), eigen = false, geht = false, yVor = null;
if (K.menue) {
felder.push({ id: 'menue', el: K.html, was: 'class', offen: function () { return K.html.classList.contains('menue-offen'); }, zu: function () { K.menue(false); } });
}
function marke() { var s = w.history.state; return s && s.krummeFeld; }
function merke(id, neu) {
try {
var s = {}, a = w.history.state || {}, k, n = 0;
for (k in a) { if (k !== 'krummeFeld') { s[k] = a[k]; n++; } }
if (id) { s.krummeFeld = id; n++; }
w.history[neu ? 'pushState' : 'replaceState'](n ? s : null, '');
} catch (e) {}
}
function feld(id) { return felder.filter(function (f) { return f.id === id; })[0]; }
function bleib(y) { if (Math.abs(w.pageYOffset - y) > 1) { w.scrollTo({ top: y, behavior: 'instant' }); } }
function raeume() { var m = marke(), f = feld(m); geht = false; if (m && !(f && f.offen())) { merke('', false); } }
if (w.MutationObserver && w.history.pushState) {
felder.forEach(function (f) {
f.war = f.offen();
new MutationObserver(function () {
var an = f.offen();
if (an === f.war) { return; }
f.war = an;
if (an) { if (!marke() && !eigen) { merke(f.id, true); } }
else if (marke() === f.id && !eigen && !geht) { eigen = true; yVor = w.pageYOffset; w.history.back(); }
}).observe(f.el, { attributes: true, attributeFilter: [f.was] });
});
w.addEventListener('popstate', function () {
var war = eigen, m = marke(), y = yVor;
eigen = false; yVor = null;
felder.forEach(function (f) {
if (!f.offen()) { return; }
if (war) { if (!marke()) { merke(f.id, true); } } else { f.zu(); }
});
if (war && y !== null) { bleib(y); w.requestAnimationFrame(function () { bleib(y); }); }
if (m && !war) { eigen = true; w.history.back(); }
});
d.addEventListener('click', function (e) {
var a = e.target.closest && e.target.closest('a[href]'), f = feld(marke()), l = w.location;
if (!a || !f || !f.offen() || a.hasAttribute('data-ansicht') || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey ||
a.target === '_blank' || a.hasAttribute('download') || !/^https?:$/.test(a.protocol)) { return; }
geht = true;
w.setTimeout(function () { geht = false; }, 1000);
if (!(a.hash && a.pathname === l.pathname && a.search === l.search)) { e.preventDefault(); }
l.replace(a.href);
}, true);
w.addEventListener('pageshow', raeume);
raeume();
}
var dlg = K.qs('#ansicht'), alle = K.qsa('a[data-ansicht]');
if (!dlg || !alle.length || !dlg.showModal) { return; }
var flaeche = K.qs('[data-ansicht-flaeche]', dlg), img = K.qs('img', flaeche);
var zahl = K.qs('[data-ansicht-zahl]', dlg), zeile = K.qs('[data-ansicht-zeile]', dlg);
var links = alle, nr = 0, von = null;
var schwenk = false, sx = 0, sMin = 0, ueber = 0;
var wink = null, winkWeg = K.lese('krumme-schwenk', false);
function zeigWink(an) {
if (an && !winkWeg && !wink) {
wink = d.createElement('p');
wink.textContent = 'Ziehen: umsehen';
wink.style.cssText = 'position:absolute;left:0;bottom:0;margin:0;padding:13px 18px 13px var(--rand);background:#111;color:#fff;font-size:.9375rem;font-weight:500;line-height:1.2;pointer-events:none';
flaeche.appendChild(wink);
}
if (wink) { wink.hidden = !an || winkWeg; }
}
alle.forEach(function (a) {
a.setAttribute('data-href', a.getAttribute('href'));
a.setAttribute('data-label', a.getAttribute('aria-label') || '');
});
function art(a) {
var bw = +a.getAttribute('data-w') || 0, bh = +a.getAttribute('data-h') || 0;
var fw = K.z.vw, fh = K.z.vh - 128;   // Flaeche der Ansicht: Bildschirm ohne ihre Kopf- und Fusszeile
if (!bw || !bh || fw >= 700 || fh < fw * 1.1 || bw / bh < fw / fh * 1.25) { return 'ganz'; }
return bh >= fh * 1.4 ? 'schwenk' : 'nichts';
}
function pruefe() {
alle.forEach(function (a) {
var an = art(a) !== 'nichts';
if (an === a.hasAttribute('href')) { return; }
if (an) { a.setAttribute('href', a.getAttribute('data-href')); a.setAttribute('aria-label', a.getAttribute('data-label')); }
else { a.removeAttribute('href'); a.removeAttribute('aria-label'); }
});
if (dlg.open) { lege(false); }
}
function stelle(x, y) {
img.style.transform = x || y ? 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)' : '';
}
function lege(neu) {
var a = links[nr], klein = K.qs('img', a), typ = art(a);
var fh = flaeche.clientHeight, fw = flaeche.clientWidth, bw = 0, hh = fh;
if (typ !== 'ganz') {
var dw = +a.getAttribute('data-w') || 3, dh = +a.getAttribute('data-h') || 2;
if (typ === 'nichts') { hh = Math.min(fh, Math.round(dh * 1.2)); }
bw = Math.round(hh * dw / dh);
}
var war = schwenk;
schwenk = bw > fw + 8;
flaeche.classList.toggle('schwenk', schwenk);
zeigWink(schwenk);
if (schwenk) {
sMin = Math.min(0, fw - bw);
img.style.width = bw + 'px';
img.style.top = img.style.bottom = Math.round((fh - hh) / 2) + 'px';
img.sizes = bw + 'px';
if (neu || !war) {
var bx = parseFloat(a.getAttribute('data-anfang') || (klein ? getComputedStyle(klein).objectPosition : 50));
sx = sMin * (isNaN(bx) ? 50 : bx) / 100;
}
sx = K.grenze(sx, sMin, 0);
} else {
img.style.width = img.style.top = img.style.bottom = '';
img.sizes = '100vw';
sx = sMin = 0;
}
stelle(sx, 0);
}
function zeige(n) {
nr = (n + links.length) % links.length;
var a = links[nr], klein = K.qs('img', a);
img.classList.remove('zurueck');
img.removeAttribute('srcset');
img.src = klein ? (klein.currentSrc || klein.src) : a.getAttribute('data-href');
img.width = +a.getAttribute('data-w') || 0;
img.height = +a.getAttribute('data-h') || 0;
lege(true);
img.srcset = a.getAttribute('data-srcset') || '';
img.alt = klein ? klein.alt : '';
zeile.textContent = a.getAttribute('data-zeile') || '';
zahl.textContent = (nr + 1) + ' von ' + links.length;
}
function zu() {
if (dlg.open) { dlg.close(); }
if (von) { von.focus(); }
}
alle.forEach(function (a) {
a.addEventListener('click', function (e) {
if (!a.hasAttribute('href') || e.metaKey || e.ctrlKey || e.shiftKey) { return; }
e.preventDefault();
von = a;
links = alle.filter(function (l) { return l.hasAttribute('href'); });
dlg.showModal();
zeige(links.indexOf(a));
});
});
K.qs('[data-zu]', dlg).addEventListener('click', zu);
K.qs('[data-ansicht-vor]', dlg).addEventListener('click', function () { zeige(nr - 1); });
K.qs('[data-ansicht-weiter]', dlg).addEventListener('click', function () { zeige(nr + 1); });
dlg.addEventListener('keydown', function (e) {
if (e.key === 'ArrowRight') { zeige(nr + 1); }
if (e.key === 'ArrowLeft') { zeige(nr - 1); }
});
dlg.addEventListener('close', function () { if (von) { von.focus(); } });
K.auf('mass', pruefe);
pruefe();
var start = null, dx = 0, dy = 0, quer = null;
flaeche.addEventListener('pointerdown', function (e) {
if (e.pointerType === 'mouse' && e.button !== 0) { return; }
if (!e.isPrimary) {
if (start) { sx = start.sx; start = null; ueber = 0; img.classList.add('zurueck'); stelle(sx, 0); }
return;
}
start = { x: e.clientX, y: e.clientY, sx: sx, t: e.timeStamp, vx: e.clientX, vt: e.timeStamp, nx: e.clientX, nt: e.timeStamp };
dx = dy = ueber = 0; quer = null;
img.classList.remove('zurueck');
try { flaeche.setPointerCapture(e.pointerId); } catch (x) {}
});
flaeche.addEventListener('touchstart', function (e) { if (e.cancelable) { e.preventDefault(); } }, { passive: false });
flaeche.addEventListener('pointermove', function (e) {
if (!start || !e.isPrimary) { return; }
dx = e.clientX - start.x; dy = e.clientY - start.y;
if (e.timeStamp - start.nt > 40) { start.vx = start.nx; start.vt = start.nt; start.nx = e.clientX; start.nt = e.timeStamp; }
if (quer === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) { quer = Math.abs(dx) > Math.abs(dy); }
if (quer === null) { return; }
if (schwenk && quer) {
var roh = start.sx + dx;
sx = K.grenze(roh, sMin, 0);
ueber = roh - sx;
stelle(sx + ueber * 0.4, 0);
if (!winkWeg) { winkWeg = true; K.schreibe('krumme-schwenk', true); zeigWink(false); }
return;
}
if (K.ruhig()) { return; }
stelle(sx + (quer ? dx : 0), quer ? 0 : Math.max(0, dy));
});
function ende(e) {
if (!start || !e.isPrimary) { return; }
var s0 = start.sx, zeit = e.timeStamp - start.t, vdx = e.clientX - start.vx;
var kurz = zeit < 240 || (zeit < 600 && Math.abs(dx) > 0.45 * zeit) || (vdx * dx > 0 && Math.abs(vdx) > 0.4 * Math.max(1, e.timeStamp - start.vt));
start = null;
if (quer === null && e.type === 'pointerup' && e.pointerType === 'mouse') {
var r = flaeche.getBoundingClientRect(), a = links[nr], dw = +a.getAttribute('data-w') || 3, dh = +a.getAttribute('data-h') || 2;
var m = Math.min(r.width / dw, r.height / dh), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
if (!schwenk && (Math.abs(x) > dw * m / 2 || Math.abs(y) > dh * m / 2)) { zu(); return; }
if (links.length > 1) { zeige(nr + (x > 0 ? 1 : -1)); }
return;
}
var weit = schwenk ? ueber : dx;
if (schwenk && kurz && e.type === 'pointerup' && Math.abs(dx) > 64) { weit = dx; }
else if (schwenk && !(weit < 0 ? s0 <= sMin + 2 : s0 >= -2)) { weit = 0; }
if (vdx * dx < 0 && Math.abs(vdx) > 12) { weit = 0; }
if (quer === true && Math.abs(weit) > 56) { zeige(nr + (weit < 0 ? 1 : -1)); return; }
if (quer === false && dy > 80) { stelle(sx, 0); zu(); return; }
img.classList.add('zurueck');
stelle(sx, 0);
}
flaeche.addEventListener('pointerup', ende);
flaeche.addEventListener('pointercancel', ende);
})(window, document);
(function lauf(w, d) {
'use strict';
var K = w.Krumme, html = K.html;
var bahn = K.qs('.bahn[data-hinein]');
if (!bahn) { K.hineinEin = function () { lauf(w, d); }; return; }
var buehne = K.qs('.buehne', bahn), fenster = K.qs('.buehne-fenster', bahn);
var foto = K.qs('img', fenster), flaeche = K.qs('canvas', fenster);
var schild = K.qs('.buehne-schild', bahn), zeilen = K.qsa('.schild-zeilen span', bahn);
var abschnitt = bahn.closest('section'), vorspann = K.qs('.hero-kopf', abschnitt);
var alsFenster = bahn.getAttribute('data-art') === 'fenster';
var platzhalter = html.getAttribute('data-buehne') === 'platzhalter';
var gesperrt = false, holtDatei = false;   // gesperrt: Der Umschalter zeigt ein anderes Startbild
var TAU = 110;          // Daempfung der Fahrt in Millisekunden
var TAU_ZEIGER = 220;   // Daempfung des Zeigers
var NEIG = 9;           // Neigen am Handy: so viele Grad aus der Haltung heraus sind der volle Ausschlag
var SCHILD_AB = platzhalter ? 0.35 : 0.6;
var LANGSAM = 40;       // mehr Millisekunden je Bild im Mittel: keine Buehne
var an = false, h = null, bereit = false, frisch = true, verloren = false;
var m = { oben: 0, h0: 0, weg: 1, bh: 1, rand: 0, schild: 0, versatz: 0 };
var p = 0, gez = { p: -1, s: -1, v: -1, q: -1, zeile: 0, faehrt: false, zx: 0, zy: 0 };
var HOLT = 450, pBild = 0, holt = false, holtAb = 0;
var zeiger = { x: 0, y: 0, zx: 0, zy: 0 };
var neigung = { x: null, y: null };
var proben = [], gemessen = false, vorherGezeichnet = false, yVor = w.pageYOffset, geladen = false;
var nochmal = false, nachgemessen = false;
try { nachgemessen = sessionStorage.getItem('krumme-stufe') === 'schwach'; } catch (e) {}
var hochkant = w.matchMedia('(max-aspect-ratio: 2/3)'), warHoch = hochkant.matches;
var scharf = { kann: false };
function sanft(x) { return 0.4 * x + 0.6 * x * x * (3 - 2 * x); }
function messen() {
if (!an) { return; }
m.oben = bahn.getBoundingClientRect().top + w.pageYOffset;
m.bh = buehne.offsetHeight || w.innerHeight;
m.h0 = alsFenster && vorspann ? vorspann.offsetHeight : 0;
m.weg = (parseFloat(getComputedStyle(bahn).getPropertyValue('--weg')) || 1) * m.bh;
m.rand = parseFloat(getComputedStyle(html).getPropertyValue('--rand')) || 0;
m.versatz = alsFenster ? Math.min((parseFloat(getComputedStyle(buehne).getPropertyValue('--v0')) || 0) * m.bh, m.h0) : 0;
if (hochkant.matches) {
m.weg = Math.max(1, bahn.offsetHeight - buehne.offsetHeight);
m.versatz = 0;
if (alsFenster) {
var kopfOben = abschnitt.getBoundingClientRect().top + w.pageYOffset;
m.h0 = Math.max(0, m.oben - (parseFloat(getComputedStyle(buehne).top) || 0) - kopfOben);
m.oben = kopfOben;
}
}
schildMass();
if (h && hochkant.matches !== warHoch) {
beende();
starte();
} else if (h && bereit && h.resize) { h.resize(); }
frisch = true;
gez.p = gez.s = gez.v = gez.q = -1;
}
function schildMass() {
if (!an || !schild) { return; }
m.schild = schild.offsetHeight + (m.bh - schild.offsetTop - schild.offsetHeight) + 4;
gez.q = -1;
}
function zeigeZeile(n, sofort) {
if (n === gez.zeile || !zeilen.length) { return; }
zeilen[0].parentNode.classList.toggle('sofort', !!sofort || Math.abs(n - gez.zeile) > 1);
gez.zeile = n;
zeilen.forEach(function (el, i) { el.classList.toggle('da', i === n); });
}
function bild(z) {
if (!an) { return false; }
var rel = z.y - m.oben;
if (alsFenster) {
var t = m.h0 > 0 ? K.grenze(rel / m.h0, 0, 1) : 1;
var s = Math.round(m.rand * (1 - t) * 4) / 4;
if (s !== gez.s) { gez.s = s; buehne.style.setProperty('--s', s + 'px'); }
var v = Math.round(m.versatz * (1 - t) * 2) / 2;
if (v !== gez.v) { gez.v = v; buehne.style.setProperty('--v', v + 'px'); }
}
var ziel = K.grenze((rel - m.h0) / m.weg, 0, 1);
var sprung = frisch || Math.abs(z.y - yVor) > Math.max(0.35 * m.weg, 0.5 * m.bh);
yVor = z.y;
p = sprung ? ziel : K.daempfe(p, ziel, z.dt, TAU);
if (bereit && !verloren) {
pBild = p;
if (holt) {
var jetzt = w.performance.now();
if (!holtAb) { holtAb = jetzt; }
var g = K.grenze((jetzt - holtAb) / HOLT, 0, 1);
pBild = p * g * g * (3 - 2 * g);
if (g >= 1 || p === 0) { holt = false; }
}
var e = sanft(pBild), gezeichnet = false;
if (Math.abs(e - gez.p) > 0.0001) {
h.setProgress(e);
gez.p = e;
gezeichnet = true;
}
zeiger.x = frisch ? zeiger.zx : K.daempfe(zeiger.x, zeiger.zx, z.dt, TAU_ZEIGER, 0.002);
zeiger.y = frisch ? zeiger.zy : K.daempfe(zeiger.y, zeiger.zy, z.dt, TAU_ZEIGER, 0.002);
if (zeiger.x !== gez.zx || zeiger.y !== gez.zy) {
h.setPointer(zeiger.x, zeiger.y);
gez.zx = zeiger.x; gez.zy = zeiger.y;
}
var faehrt = e > 0.0002;
if (faehrt !== gez.faehrt) {
gez.faehrt = faehrt;
if (h.render) { h.render(); }
fenster.classList.toggle('faehrt', faehrt);
if (!faehrt) { neigung.x = neigung.y = null; }
if (faehrt && html.classList.contains('ende-bild')) { w.setTimeout(standbildWeg, 240); }
if (!faehrt && nochmal) { w.setTimeout(nachmessen, 400); }
}
if (!gemessen && gezeichnet && vorherGezeichnet && z.roh < 400) {
proben.push(z.roh);
if (proben.length >= 12) {
gemessen = true;
proben.sort(function (a, b) { return a - b; });
proben.pop();
var mittel = proben.reduce(function (a, b) { return a + b; }, 0) / proben.length;
if (mittel > LANGSAM) { ab('langsam'); return false; }
}
}
vorherGezeichnet = gezeichnet;
}
var weit = Math.min(p, ziel);
if (schild) {
var q = K.grenze((weit - SCHILD_AB) / 0.2, 0, 1);
q = 1 - (1 - q) * (1 - q);
q = Math.round(q * 500) / 500;
if (q !== gez.q) {
gez.q = q;
schild.style.transform = q >= 1 ? 'none' : 'translate3d(0,' + Math.round((1 - q) * m.schild) + 'px,0)';
}
}
if (zeilen.length > 1) { zeigeZeile(Math.min(zeilen.length - 1, Math.floor(p * zeilen.length * 0.999)), sprung); }
K.klasse('unterwegs', rel > 12);
frisch = false;
return p !== ziel || holt || zeiger.x !== zeiger.zx || zeiger.y !== zeiger.zy;
}
function standPruefen() {
if (geladen && bereit && !gez.faehrt) { standbildWeg(); }
}
function nachmessen() {
if (!nochmal || !an || !bereit || !geladen || gez.faehrt || html.classList.contains('ende-bild')) { return; }
nochmal = false;
nachgemessen = true;
beende();
starte();
}
function standbildWeg() {
if (!html.classList.contains('ende-bild')) { return; }
html.classList.remove('ende-bild');
var pic = foto.parentNode, st = d.getElementById('ende-stil');
if (pic && pic.style) { pic.style.backgroundImage = ''; }
if (st) { st.remove(); }
}
function beende() {
if (h) { try { h.destroy(); } catch (e) {} }
h = null; bereit = false; verloren = false; holt = false;
fenster.classList.remove('faehrt');
gez.faehrt = false; gez.p = -1;
warHoch = hochkant.matches;
}
function starte() {
if (!an || h) { return; }
try {
var stil = getComputedStyle(foto).objectPosition.split(' ');
warHoch = hochkant.matches;
h = w.Hinein.create(flaeche, {
basis: K.wurzel + bahn.getAttribute('data-hinein'),
v: bahn.getAttribute('data-hv') || '',
variante: warHoch ? 'handy' : 'rechner',
foto: foto.currentSrc || foto.src,
blick: [(parseFloat(stil[0]) || 50) / 100, (parseFloat(stil[1]) || 50) / 100]
});
var meins = h;
Promise.resolve(h.ready).then(function () {
if (!an || h !== meins) { return; }
var inf = h.info ? h.info() : null, i;
if (inf && inf.messung) {
for (i = 0; i < inf.messung.length; i++) {
if (inf.messung[i][0] === inf.guete && inf.messung[i][1] > LANGSAM) { ab('langsam'); return; }
}
}
var knapp = !!inf && inf.guete >= 2 && !!inf.messung && inf.messung.length === 1 && inf.messung[0][1] <= 22;
if (knapp && nachgemessen) { try { sessionStorage.setItem('krumme-stufe', 'schwach'); } catch (e) {} }
nochmal = knapp && !nachgemessen;
if (nochmal) { w.setTimeout(nachmessen, 600); }
bereit = true;
if (h.resize) { h.resize(); }
scharf.kann = !!(inf && inf.taps > 0 && h.setFocus);
gez.p = -1;
if (html.classList.contains('ende-bild')) { frisch = true; w.setTimeout(standPruefen, 60); } else { holt = true; holtAb = 0; }
K.takt.stoss();
}).catch(function () { if (h === meins) { ab('fehler'); } });
} catch (e) { ab('fehler'); }
}
function auf() {
if (an || gesperrt || !html.classList.contains('mit-buehne')) { return; }
if (!w.Hinein || !w.Hinein.create) {
var quelle = w.krummeHero && w.krummeHero.hinein;
if (!quelle || holtDatei === 'da') { ab('fehlt'); return; }
if (holtDatei) { return; }
holtDatei = true;
var sk = d.createElement('script');
sk.src = quelle;
sk.onload = sk.onerror = function () { holtDatei = 'da'; auf(); };
d.head.appendChild(sk);
return;
}
an = true;
messen();
if ((foto.complete && foto.naturalWidth) || html.classList.contains('ende-bild')) { starte(); }
else { foto.addEventListener('load', starte, { once: true }); }
K.takt.stoss();
}
function ab(grund) {
var war = html.classList.contains('mit-buehne');
var y = w.pageYOffset, danach = abschnitt.nextElementSibling;
var vorher = danach ? danach.getBoundingClientRect().top : 0;
var ende = m.oben + m.h0 + m.weg;
html.classList.remove('mit-buehne');
beende();
standbildWeg();
buehne.style.removeProperty('--s');
buehne.style.removeProperty('--v');
if (schild) { schild.style.transform = ''; }
zeigeZeile(0);
scharf.kann = false;
K.klasse('unterwegs', false);
if (an && war) {
if (y > m.oben + m.h0 && y <= ende) { w.scrollTo(0, m.oben + m.h0); }
else if (y > ende && danach) { w.scrollBy(0, danach.getBoundingClientRect().top - vorher); }
}
an = false;
if (grund === 'langsam') { try { sessionStorage.setItem('krumme-langsam', '1'); } catch (e) {} }
K.sag('mass');
K.takt.stoss();
}
K.hineinStand = function () { return an ? p : 0; };
K.hineinZeiger = function (v) {
if (v && isFinite(v[0]) && isFinite(v[1])) {
zeiger.x = zeiger.zx = K.grenze(+v[0], -1, 1);
zeiger.y = zeiger.zy = K.grenze(+v[1], -1, 1);
neigung.x = neigung.y = null;
frisch = true;
K.takt.stoss();
}
return [zeiger.zx, zeiger.zy];
};
K.hineinBild = function () {
if (!an || !bereit || verloren || platzhalter || !gez.faehrt || !h.render) { return ''; }
try { h.render(); return flaeche.toDataURL('image/jpeg', 0.9); } catch (e) { return ''; }
};
K.hineinInfo = function () { return h && bereit && h.info ? h.info() : null; };
K.hineinMass = function () { return an ? { oben: m.oben, h0: m.h0, weg: m.weg, bh: m.bh, rahmen: hochkant.matches } : null; };
if (w.krummeVT && w.krummeVT.zeiger) { K.hineinZeiger(w.krummeVT.zeiger); }
if (w.krummeStand && w.krummeStand.z) { K.hineinZeiger(w.krummeStand.z); }
function istGeladen() { w.setTimeout(function () { geladen = true; standPruefen(); nachmessen(); }, 300); }
if (d.readyState === 'complete') { istGeladen(); } else { w.addEventListener('load', istGeladen, { once: true }); }
w.addEventListener('pagehide', function () {
var b = '', r, name = 'krumme-stand:' + w.location.pathname;
if (an && gez.faehrt && p > 0.02) {
r = buehne.getBoundingClientRect();
if (r.bottom > 0 && r.top < w.innerHeight) { b = K.hineinBild(); }
}
try {
if (b) { sessionStorage.setItem(name, JSON.stringify({ y: Math.round(w.pageYOffset), b: w.innerWidth, z: [zeiger.zx, zeiger.zy], bild: b })); }
else { sessionStorage.removeItem(name); }
} catch (e) { try { sessionStorage.removeItem(name); } catch (x) {} }
});
K.auf('mass', messen);
K.auf('ruhig', function (ruhig) {
if (gesperrt) { return; }
if (ruhig) { ab('ruhig'); }
else if (w.krummeBuehne && w.krummeBuehne()) { html.classList.add('mit-buehne'); auf(); K.sag('mass'); }
});
K.takt.an(bild);
buehne.addEventListener('pointermove', function (e) {
if (!an || e.pointerType !== 'mouse') { return; }
zeiger.zx = K.grenze(e.clientX / K.z.vw * 2 - 1, -1, 1);
zeiger.zy = K.grenze(e.clientY / K.z.vh * 2 - 1, -1, 1);
K.takt.stoss();
});
function schiebe(roh, achse, ziel) {
var b = neigung[achse];
if (b === null) { b = roh - ziel * NEIG; }
if (roh - b > NEIG) { b = roh - NEIG; } else if (roh - b < -NEIG) { b = roh + NEIG; }
neigung[achse] = b;
return K.grenze((roh - b) / NEIG, -1, 1);
}
if ('ondeviceorientation' in w) {
w.addEventListener('deviceorientation', function (e) {
if (!an || !bereit || !gez.faehrt || e.gamma == null || e.beta == null) { return; }
var lage = (w.screen && w.screen.orientation ? w.screen.orientation.angle : w.orientation) || 0;
var gx = e.gamma, gy = e.beta;
if (lage === 90) { gx = e.beta; gy = -e.gamma; }
else if (lage === 270 || lage === -90) { gx = -e.beta; gy = e.gamma; }
else if (lage === 180) { gx = -e.gamma; gy = -e.beta; }
var x = schiebe(gx, 'x', zeiger.zx), y = schiebe(gy, 'y', zeiger.zy);
if (Math.abs(x - zeiger.zx) < 0.04 && Math.abs(y - zeiger.zy) < 0.04) { return; }
zeiger.zx = x; zeiger.zy = y;
K.takt.stoss();
});
}
buehne.addEventListener('click', function (e) {
if (!an || !bereit || verloren || !scharf.kann || !gez.faehrt || gez.p < 0.05) { return; }
if (e.target.closest && e.target.closest('a,button,.buehne-name,.buehne-schild,.schild')) { return; }
var r = flaeche.getBoundingClientRect();
if (!r.width || !r.height) { return; }
if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { return; }
h.setFocus(K.grenze((e.clientX - r.left) / r.width, 0, 1), K.grenze((e.clientY - r.top) / r.height, 0, 1));
});
flaeche.addEventListener('webglcontextlost', function () {
verloren = true;
fenster.classList.remove('faehrt');
gez.faehrt = false;
});
flaeche.addEventListener('webglcontextrestored', function () {
verloren = false;
gez.p = -1;
frisch = true;
K.takt.stoss();
});
if (schild) {
schild.addEventListener('focusin', function () {
if (an && p < 0.99 && !hochkant.matches) { w.scrollTo(0, Math.ceil(m.oben + m.h0 + m.weg)); frisch = true; K.takt.stoss(); }
});
}
K.hineinAus = function () { gesperrt = true; ab('wechsel'); };
K.hineinEin = function () { gesperrt = false; auf(); };
auf();
})(window, document);
(function (w, d) {
'use strict';
var K = w.Krumme, html = K.html, VT = w.krummeVT;
var kann = 'onpagereveal' in w && !!d.startViewTransition;
function nichts() {}
function still(vt) {
['ready', 'finished', 'updateCallbackDone'].forEach(function (k) { if (vt[k] && vt[k].catch) { vt[k].catch(nichts); } });
}
function wachse(img, ziel) {
var r = img.getBoundingClientRect(), k = d.createElement('div');
k.className = 'wachs';
k.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;' +
'background-image:url("' + (img.currentSrc || img.src) + '");background-position:' + getComputedStyle(img).objectPosition;
d.body.appendChild(k);
k.getBoundingClientRect();
k.style.left = '0px'; k.style.top = '0px'; k.style.width = '100vw'; k.style.height = '100vh';
var fertig = false;
function los() { if (!fertig) { fertig = true; w.location.href = ziel; } }
k.addEventListener('transitionend', los);
w.setTimeout(los, 700);
}
d.addEventListener('click', function (e) {
var a = e.target.closest && e.target.closest('a[data-kueche],a[data-kueche-name],a[data-kueche-drin]');
if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) { return; }
var drin = a.getAttribute('data-kueche-drin');
var rahmen = a.closest('figure,.kueche,.buehne') || a, img = rahmen.querySelector('img'), bild = rahmen.querySelector('picture');
if (!img || !bild) { return; }
var merk = {
id: drin || a.getAttribute('data-kueche') || a.getAttribute('data-kueche-name'), src: img.currentSrc || img.src, t: Date.now(),
drin: !!drin && html.classList.contains('mit-buehne') && !!K.hineinStand && K.hineinStand() > 0.5,
z: drin && K.hineinZeiger ? K.hineinZeiger() : null
};
if (merk.drin && K.hineinBild && !K.ruhig()) { merk.ende = K.hineinBild(); }
try { sessionStorage.setItem('krumme-klick', JSON.stringify(merk)); } catch (x) {
delete merk.ende;
try { sessionStorage.setItem('krumme-klick', JSON.stringify(merk)); } catch (y) {}
}
if (K.ruhig()) { return; }
if (kann) {
VT.leeren();
VT.name(drin ? (bild.closest('.buehne-fenster') || bild) : bild, 'kueche');
html.style.setProperty('--vt-b', getComputedStyle(bild).getPropertyValue('--b') || '50% 50%');
return;
}
e.preventDefault();
wachse(img, a.href);
});
w.addEventListener('pageswap', function (e) {
if (!e.viewTransition) { return; }
still(e.viewTransition);
if (K.ruhig()) { e.viewTransition.skipTransition(); return; }
if (d.querySelector('[data-vt-name="kueche"]')) { return; }
var b = K.qs('[data-uebergang-ziel]'), nach = '';
try { nach = new URL(e.activation.entry.url).pathname; } catch (x) {}
if (!b || !nach || /\/kuechen\/[^/]+\/$/.test(nach)) { return; }
var r = b.getBoundingClientRect();
if (r.bottom < w.innerHeight * 0.4 || r.top > w.innerHeight * 0.6) { return; }
VT.name(b, 'kueche');
var im = b.querySelector('img');
try { sessionStorage.setItem('krumme-zurueck', JSON.stringify({ src: im ? (im.currentSrc || im.src) : '', t: Date.now() })); } catch (x) {}
});
K.auf('zurueck', function () {
VT.leeren();
K.qsa('.wachs').forEach(function (el) { el.remove(); });
});
})(window, document);
