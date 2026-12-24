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
var menue = d.getElementById('menue'), kapitel = K.qsa('.s-verzeichnis a', neu), titel = d.getElementById('auftakt-liste');
if (menue && kapitel.length && !K.qs('.menue-kapitel', menue)) {
var block = d.createElement('div'), ol = d.createElement('ol'), p = d.createElement('p');
block.className = 'menue-kapitel';
p.textContent = titel ? titel.textContent : 'Auf dieser Seite';
kapitel.forEach(function (a, i) {
var li = d.createElement('li'), l = d.createElement('a'), nr = d.createElement('span'), name = K.qs('.s-vz-name', a);
l.href = a.getAttribute('href');
nr.textContent = (i < 9 ? '0' : '') + (i + 1);
nr.setAttribute('aria-hidden', 'true');
l.appendChild(nr);
l.appendChild(d.createTextNode(name ? name.textContent : ''));
li.appendChild(l);
ol.appendChild(li);
});
block.appendChild(p);
block.appendChild(ol);
p = d.createElement('p');
p.textContent = 'Weitere Seiten';
block.appendChild(p);
menue.insertBefore(block, menue.firstChild);
var seiten = K.qsa('.menue-liste a', menue);
kapitel.forEach(function (a) {
var lang = a.getAttribute('data-seite'), name = K.qs('.s-vz-name', a);
seiten.forEach(function (l) {
if (!lang || !name || l.children.length || l.textContent.trim() !== name.textContent.trim()) { return; }
var kurz = d.createElement('span'), ganz = d.createElement('span');
kurz.className = 'menue-kurz'; kurz.textContent = l.textContent;
ganz.className = 'menue-lang'; ganz.textContent = lang;
l.textContent = '';
l.appendChild(kurz); l.appendChild(ganz);
});
});
}
var fotos = K.qsa('a[data-ansicht][data-gruppe]', neu), ansicht = d.getElementById('ansicht'), zur = null;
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
var b = a.closest('.s-buehne'), knopf = b && K.qs('.s-buehne-knoepfe .knopf', b);
if (ansicht) {
if (!zur) { zur = d.createElement('a'); zur.className = 's-ansicht-kueche'; ansicht.appendChild(zur); }
zur.hidden = !knopf;
if (knopf) { zur.href = knopf.href; zur.innerHTML = knopf.innerHTML; }
}
}, true);
K.auf('mass', an);
an();
}
d.addEventListener('click', function (e) {
var a = e.target.closest && e.target.closest('a[href$="welt/"]');
if (!a) { return; }
var st = d.createElement('style');
st.textContent = '@view-transition{navigation:none}';
d.head.appendChild(st);
w.setTimeout(function () { st.remove(); }, 3000);
});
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
var weg = stapel.getBoundingClientRect().top - (parseFloat(getComputedStyle(buehne).top) || 0);
for (var b = buehne.previousElementSibling; b; b = b.previousElementSibling) { weg += b.offsetHeight; }
if (Math.abs(weg) > 2) { w.scrollBy({ top: weg, behavior: 'instant' }); }
}, 0);
});
var buehnen = K.qsa('.s-buehne', stapel).map(function (el) { return { el: el, bild: K.qs('figure', el), r: 0, kommt: false, klebt: false }; }), seher = null;
function zeige() {
var da = buehnen.filter(function (b) { return b.el.offsetHeight; });
da.forEach(function (b, i) {
b.el.classList.toggle('s-zu', !!da[i + 1] && da[i + 1].r >= 0.02);
b.el.classList.toggle('s-kommt', b.kommt && b.klebt);
});
}
function beobachte() {
if (seher) { seher.disconnect(); seher = null; }
var s = getComputedStyle(buehnen[0].el), oben = parseFloat(s.top) || 0;
buehnen.forEach(function (b) { b.r = 0; b.kommt = false; b.klebt = getComputedStyle(b.el).position === 'sticky'; });
zeige();
if (s.position !== 'sticky' || !w.IntersectionObserver) { return; }
seher = new w.IntersectionObserver(function (liste) {
liste.forEach(function (e) {
buehnen.forEach(function (b) {
if (b.bild !== e.target) { return; }
b.r = e.isIntersecting ? e.intersectionRatio : 0;
b.kommt = b.r < 0.98 && e.boundingClientRect.top > (e.rootBounds ? e.rootBounds.top : oben) + 1;
});
});
zeige();
}, { rootMargin: -oben + 'px 0px ' + (oben + buehnen[0].bild.offsetHeight - w.innerHeight) + 'px 0px', threshold: [0, 0.02, 0.98, 1] });
buehnen.forEach(function (b) { seher.observe(b.bild); });
}
if (buehnen.length) { K.auf('mass', beobachte); beobachte(); }
})(window, document);
(function (w, d) {
'use strict';
var K = w.Krumme, neu = d.getElementById('start-neu'), nav = neu && d.getElementById('s-anzeige');
if (!K || !nav || !w.IntersectionObserver) { return; }
var links = K.qsa('a', nav).concat(K.qsa('.menue-kapitel a')), in_ = {}, seite = false, fuss = false;
function zeig() { nav.classList.toggle('da', seite && !fuss); }
var mitte = new IntersectionObserver(function (liste) {
liste.forEach(function (e) { in_[e.target.id] = e.isIntersecting; });
seite = false;
links.forEach(function (a) {
if (in_[a.hash.slice(1)]) { a.setAttribute('aria-current', 'true'); seite = true; } else { a.removeAttribute('aria-current'); }
});
zeig();
}, { rootMargin: '-50% 0px -50% 0px' });
K.qsa('a', nav).forEach(function (a) { var el = d.getElementById(a.hash.slice(1)); if (el) { mitte.observe(el); } });
var f = d.getElementById('fuss');
if (f) { new IntersectionObserver(function (l) { fuss = l[l.length - 1].isIntersecting; zeig(); }, { rootMargin: '0px 0px -28% 0px' }).observe(f); }
})(window, document);
