(function (w) {
'use strict';
var K = w.Krumme, zurueck = null;
function start(el) {
if (zurueck) { zurueck(); }
var bild = K.qs('#kuechen a[data-kueche="alles-schwarz"] img');
if (!bild || w.matchMedia('(max-aspect-ratio:2/3)').matches) { return; }
var liste = [], hoch = K.qs('source', bild.parentNode);
function setze(ziel, name, wert) {
liste.push([ziel, name, ziel.getAttribute(name)]);
ziel.setAttribute(name, wert);
}
if (hoch) { setze(hoch, 'srcset', el.getAttribute('data-kachel-hoch')); }
setze(bild, 'srcset', el.getAttribute('data-kachel-quer'));
setze(bild, 'src', el.getAttribute('data-kachel-quer').split(' ')[0]);
setze(bild, 'alt', el.getAttribute('data-kachel-alt'));
zurueck = function () {
liste.forEach(function (x) { x[0].setAttribute(x[1], x[2]); });
zurueck = null;
};
}
K.hero.melde('b', { start: start, stop: function () { if (zurueck) { zurueck(); } } });
})(window);
