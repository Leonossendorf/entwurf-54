(function (w, d) {
'use strict';
var K = w.Krumme, neu = d.getElementById('start-neu');
if (!K || !neu) { return; }
K.qsa('[data-reihe]', neu).forEach(function (reihe) {
var bahn = K.qs('.s-reihe-bahn', reihe), zahl = K.qs('[data-reihe-zahl]', reihe), knoepfe = K.qsa('[data-reihe-schritt]', reihe);
var stuecke = Array.prototype.slice.call(bahn.children), da = [], erstes = 0, letztes = 0;
function zeig() {
var i = da.indexOf(true), j = da.lastIndexOf(true);
if (i < 0) { return; }
erstes = i; letztes = j;
if (zahl) { zahl.textContent = (i === j ? (i + 1) : (i + 1) + ' bis ' + (j + 1)) + ' von ' + stuecke.length; }
knoepfe.forEach(function (b) {
b.setAttribute('aria-disabled', (+b.getAttribute('data-reihe-schritt') < 0 ? i === 0 : j === stuecke.length - 1) ? 'true' : 'false');
});
}
function mass() { reihe.classList.toggle('s-reihe-passt', bahn.scrollWidth <= bahn.clientWidth + 2); }
if (w.IntersectionObserver) {
var io = new IntersectionObserver(function (liste) {
liste.forEach(function (e) { da[stuecke.indexOf(e.target)] = e.intersectionRatio >= 0.85; });
zeig();
}, { root: bahn, threshold: [0, 0.85] });
stuecke.forEach(function (s, i) { da[i] = false; io.observe(s); });
}
knoepfe.forEach(function (b) {
b.addEventListener('click', function () {
var r = +b.getAttribute('data-reihe-schritt'), n = Math.max(1, letztes - erstes + 1);
var ziel = stuecke[K.grenze(erstes + r * n, 0, stuecke.length - 1)];
bahn.scrollTo({ left: ziel.offsetLeft - stuecke[0].offsetLeft, behavior: K.ruhig() ? 'auto' : 'smooth' });
});
});
K.auf('mass', mass);
mass();
});
var fotos = K.qsa('a[data-ansicht][data-gruppe]', neu);
function an() {
fotos.forEach(function (a) {
if (a.hasAttribute('href') || !a.getAttribute('data-href')) { return; }
a.setAttribute('href', a.getAttribute('data-href'));
if (a.getAttribute('data-label')) { a.setAttribute('aria-label', a.getAttribute('data-label')); }
});
}
if (fotos.length) {
d.addEventListener('click', function (e) {
var a = e.target.closest && e.target.closest('a[data-ansicht]');
if (!a) { return; }
var gruppe = a.getAttribute('data-gruppe');
K.qsa('a[data-ansicht]').forEach(function (l) { if (l.getAttribute('data-gruppe') !== gruppe) { l.removeAttribute('href'); } });
w.setTimeout(an, 0);
}, true);
K.auf('mass', an);
an();
}
})(window, document);
(function (w, d) {
'use strict';
var K = w.Krumme, neu = d.getElementById('start-neu'), stapel = neu && K && K.qs('[data-stapel]', neu);
if (!stapel) { return; }
stapel.addEventListener('focusin', function (e) {
var el = e.target, buehne = el.closest('.s-buehne');
if (!buehne || !el.matches(':focus-visible')) { return; }
w.setTimeout(function () {
if (d.activeElement !== el || getComputedStyle(buehne).position !== 'sticky') { return; }
var weg = stapel.getBoundingClientRect().top;
for (var b = buehne.previousElementSibling; b; b = b.previousElementSibling) { weg += b.offsetHeight; }
if (Math.abs(weg) > 2) { w.scrollBy({ top: weg, behavior: 'instant' }); }
}, 0);
});
})(window, document);
(function (w, d) {
'use strict';
var K = w.Krumme, neu = d.getElementById('start-neu'), nav = neu && d.getElementById('s-anzeige');
if (!K || !nav || !w.IntersectionObserver) { return; }
var links = K.qsa('a', nav), in_ = {}, seite = false, fuss = false;
function zeig() { nav.classList.toggle('da', seite && !fuss); }
var mitte = new IntersectionObserver(function (liste) {
liste.forEach(function (e) { in_[e.target.id] = e.isIntersecting; });
links.forEach(function (a) {
if (in_[a.hash.slice(1)]) { a.setAttribute('aria-current', 'true'); } else { a.removeAttribute('aria-current'); }
});
}, { rootMargin: '-50% 0px -50% 0px' });
links.forEach(function (a) { var el = d.getElementById(a.hash.slice(1)); if (el) { mitte.observe(el); } });
new IntersectionObserver(function (l) { seite = l[l.length - 1].isIntersecting; zeig(); }, { rootMargin: '0px 0px -72% 0px' }).observe(neu);
var f = d.getElementById('fuss');
if (f) { new IntersectionObserver(function (l) { fuss = l[l.length - 1].isIntersecting; zeig(); }, { rootMargin: '0px 0px -28% 0px' }).observe(f); }
})(window, document);
