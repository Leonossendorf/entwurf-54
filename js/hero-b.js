(function (w) {
'use strict';
var K = w.Krumme, zurueck = null;
function start(el) {
if (zurueck) { zurueck(); }
var alt = K.qs('#auftakt .s-verzeichnis a[href="#ausgezeichnet"] picture'), vorlage = K.qs('.hb-ersatz', el);
if (!alt || !vorlage || !vorlage.content || w.matchMedia('(max-width:480px) and (max-aspect-ratio:4/5)').matches) { return; }
var neu = vorlage.content.firstElementChild;
if (!neu) { return; }
neu = neu.cloneNode(true);
neu.className = alt.className;
alt.parentNode.replaceChild(neu, alt);
zurueck = function () {
if (neu.parentNode) { neu.parentNode.replaceChild(alt, neu); }
zurueck = null;
};
}
K.hero.melde('b', { start: start, stop: function () { if (zurueck) { zurueck(); } } });
})(window);
