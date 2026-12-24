(function (w, d) {
'use strict';
var K = w.Krumme;
var B = 1560, H = 1040, Q = 25, D0 = 0.15, DF = 0.736;          // Q: groesster Seitblick in u, DF: Tiefe der Armatur
var HAHN = [963, 448, 124, 220];                                // Kasten der Armatur in u: links, oben, breit, hoch
var HANDY = '(max-aspect-ratio: 1/1) and (max-width: 599px)', HOCH = '(max-aspect-ratio: 1/1)';
var REGAL = [-10, 414.3, 353, 414.3, 366, 415.4, 425.4, 418.6, 425.6, 415.6, 520, 399.4, 545.4, 400.2, 545.8, 394.6, 628, 384.4, 634.4, 386.2, 635.4, 380.6, 737, 364.2, 761.2, 366, 761.5, 359.6, 928, 331.8, 949.6, 336.9, 950.8, 328.9, 1023, 316.2, 1032, 314.6, 1570, 314.6];
var INSEL = [-20, 535.3, 281, 535.3, 300, 533, 415, 530.6, 480, 531, 640, 547, 760, 558, 800, 562.4, 860, 567.8, 900, 571.3, 985, 579.8, 1040, 585.6, 1100, 591.8, 1135, 594.6, 1180, 598.7, 1212, 602.2, 1600, 602.2];
var jetzt = null;
var ECK = '#version 300 es\nuniform vec4 feld;void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(mix(feld.xy,feld.zw,k),0.,1.);}';
var GEMEIN = '#version 300 es\nprecision highp float;precision highp int;\n' +
'uniform vec4 blick;uniform float seit;uniform vec4 fokus;uniform float radius;uniform int proben;out vec4 aus;\n' +
'float weich(float a,float b,float x){return smoothstep(a,b,x);}\n' +
'float unscharf(float t){return max(fokus.y*weich(.07,.5,abs(t-fokus.x)),fokus.w*clamp((fokus.z-t)*1.7,0.,1.));}\n' +
'const mat2 GOLD=mat2(-.7373688,.6754903,-.6754903,-.7373688);\n';
var FOTO = GEMEIN + 'uniform sampler2D foto,karte,linie;uniform vec2 teil,grenze;uniform vec2 korn;const vec2 G=vec2(1560.,1040.);\n' +
'float tiefe(vec2 q){return textureLod(karte,q/G,0.).g;}\n' +
'vec3 hol(vec2 q,float l){return textureLod(foto,vec2((q.x-teil.x)/teil.y,q.y/1040.),l).rgb;}\n' +
'float vorn(vec2 q){float x=clamp(q.x,0.,1559.);int i=int(x);vec2 l=mix(texelFetch(linie,ivec2(i,0),0).rg,texelFetch(linie,ivec2(i+1,0),0).rg,fract(x));return clamp(max(l.x-q.y,q.y-l.y)/blick.z+.5,0.,1.);}\n' +
'vec3 farbe(vec2 q){vec3 c=hol(q,korn.y);if(radius<=0.)return c;\n' +
'float t=tiefe(q),m=unscharf(t)*radius,n=float(proben),fl=radius*radius/n,sch=radius/sqrt(n);\n' +
'if(m>sch*.5)c=hol(q,max(korn.y,log2(max(1.,min(m,sch)*1.3*korn.x))));\n' +
'float g=min(1.,fl/max(m*m,1e-4));vec3 su=c*c*g;vec2 r=vec2(1.,0.);\n' +
'for(int i=0;i<proben;i++){r=GOLD*r;float a=sqrt((float(i)+.7)/n)*radius;vec2 o=q+r*a;float ti=tiefe(o),mi=unscharf(ti)*radius;\n' +
'if(ti<t)mi=min(mi,m);float dr=clamp((mi-a)/sch+.5,0.,1.);if(dr>0.){dr*=min(1.,fl/max(mi*mi,1e-4));vec3 e=hol(o,log2(max(1.,min(mi,sch*1.2)*1.3*korn.x)));su+=e*e*dr;g+=dr;}}\n' +
'return sqrt(su/g);}\n' +
'void main(){vec2 p=vec2(blick.x+gl_FragCoord.x*blick.z,blick.y+(blick.w-gl_FragCoord.y)*blick.z),q=p,h=p;\n' +
'for(int i=0;i<4;i++){q.x=p.x-(textureLod(karte,q/G,0.).r-.15)*seit;}\n' +
'float v=vorn(q);if(v<1.){for(int i=0;i<4;i++){h.x=p.x-(textureLod(karte,h/G,0.).b-.15)*seit;}}\n' +
'float x=v>.5?q.x:h.x;if(x<grenze.x||x>=grenze.y)discard;\n' +
'vec3 c=vec3(0.);if(v>0.)c+=farbe(q)*v;if(v<1.)c+=farbe(h)*(1.-v);aus=vec4(c,1.);}';
var HAHNF = GEMEIN + 'uniform sampler2D hahn;uniform vec4 kasten;uniform vec2 korn;uniform float tief;\n' +
'vec4 hol(vec2 q,float l){return textureLod(hahn,(q-kasten.xy)/kasten.zw,l);}\n' +
'void main(){vec2 q=vec2(blick.x+gl_FragCoord.x*blick.z-(tief-.15)*seit,blick.y+(blick.w-gl_FragCoord.y)*blick.z);\n' +
'if(q.x<kasten.x||q.y<kasten.y||q.x>kasten.x+kasten.z||q.y>kasten.y+kasten.w)discard;\n' +
'float m=radius<=0.?0.:unscharf(tief)*radius;if(m*korn.x<.6){aus=hol(q,korn.y);return;}\n' +
'float n=float(proben),l=max(korn.y,log2(max(1.,m/sqrt(n)*1.4*korn.x)));vec4 su=hol(q,l);vec2 r=vec2(1.,0.);\n' +
'for(int i=0;i<proben;i++){r=GOLD*r;su+=hol(q+r*sqrt((float(i)+.7)/n)*m,l);}aus=su/(n+1.);}';
function feder(o, ziel, om, dt) {
var a = o.x - ziel, b = o.v + om * a, e = Math.exp(-om * dt);
o.x = ziel + (a + b * dt) * e;
o.v = (b - om * (a + b * dt)) * e;
}
function laden(adresse) {
return new Promise(function (ok, nein) {
var i = new Image();
i.decoding = 'async';
i.onload = function () { if (i.decode) { i.decode().then(function () { ok(i); }, function () { ok(i); }); } else { ok(i); } };
i.onerror = nein;
i.src = adresse;
});
}
function baue(el, info) {
var ab = new AbortController(), sig = { signal: ab.signal }, tot = false;
var band = K.qs('.ha-band', el), foto = K.qs('.ha-foto', el), mini = K.qs('.ha-mini', el), marke = K.qs('.ha-marke', el);
var g = null, bild = 0, zuletzt = 0, sichtbar = true, wecker = [];
var ort = { x: 0, v: 0 }, ziel = 0, omega = 6;                   // Versatz des Fotos in u, nach rechts positiv
var blick = { x: 0.5, v: 0 }, staerke = { x: 0, v: 0 }, blickZiel = 0.5, staerkeZiel = 0;
var auftakt = null, zug = null, m = null, stufe = 0, zeiten = [], benutzt = false, seiten = null;
function warte(fn, ms) { wecker.push(w.setTimeout(function () { if (!tot) { fn(); } }, ms)); }
function miss() {
var r = el.getBoundingClientRect(), s = w.getComputedStyle(el), e = band.getBoundingClientRect().width / B;
m = { b: r.width, h: r.height, e: e, c: parseFloat(s.getPropertyValue('--c')), u: parseFloat(s.getPropertyValue('--unten')), hoch: w.matchMedia(HOCH).matches };
var halb = m.b / 2 / e, li = Math.max(0, m.c - halb), re = Math.max(0, B - m.c - halb), rand = (DF - D0 + 0.06) * Q;
m.weit = 0;
if (!g) { m.max = li; m.min = -re; }
else if (m.hoch) { m.max = Math.max(0, li - rand); m.min = -Math.max(0, re - rand); }
else {
m.weit = Math.max(1, Math.max(li, re) - rand);
m.max = li / (1 + rand / m.weit);
m.min = -re / (1 + rand / m.weit);
}
}
function seitblick(x) {
if (!g) { return 0; }
return m.hoch ? x / Math.sqrt(x * x + 8100) : K.grenze(x / m.weit, -1, 1);
}
function setze() {
el.style.setProperty('--x', (ort.x * m.e).toFixed(2) + 'px');
el.style.setProperty('--s', seitblick(ort.x).toFixed(4));
}
function programm(gl, frag) {
var p = gl.createProgram();
[[gl.VERTEX_SHADER, ECK], [gl.FRAGMENT_SHADER, frag]].forEach(function (t) {
var s = gl.createShader(t[0]);
gl.shaderSource(s, t[1]);
gl.compileShader(s);
gl.attachShader(p, s);
});
gl.linkProgram(p);
if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { throw new Error('Shader: ' + gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(function (s) { return gl.getShaderInfoLog(s); }).join(' ')); }
var o = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i); o[a.name] = gl.getUniformLocation(p, a.name); }
return { p: p, o: o };
}
function textur(gl, quelle, stufen) {
var t = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, t);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, quelle);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, stufen ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
return t;
}
function teil(gl, quelle, links, breit, von, bis, flicken) {
var t = textur(gl, quelle, true), tb = quelle.naturalWidth, k = tb / breit, kh = quelle.naturalHeight / H, max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
if (tb > max || quelle.naturalHeight > max) { throw new Error('Foto zu gross'); }
if (flicken) {
var x0 = (HAHN[0] - links) * k, y0 = HAHN[1] * kh, x1 = x0 + HAHN[2] * k, y1 = y0 + HAHN[3] * kh, ix = Math.ceil(x0), iy = Math.ceil(y0);
var c = d.createElement('canvas');
c.width = Math.floor(x1) - ix;
c.height = Math.floor(y1) - iy;
var z = c.getContext('2d');
z.imageSmoothingQuality = 'high';
z.drawImage(flicken, x0 - ix, y0 - iy, x1 - x0, y1 - y0);
gl.texSubImage2D(gl.TEXTURE_2D, 0, ix, iy, gl.RGBA, gl.UNSIGNED_BYTE, c);
c.width = c.height = 0;
}
gl.generateMipmap(gl.TEXTURE_2D);
return { t: t, links: links, breit: breit, von: von, bis: bis, k: k };
}
function linien() {
var a = new Float32Array(2 * (B + 1));
[REGAL, INSEL].forEach(function (l, n) {
for (var x = 0, i = 0; x <= B; x++) {
while (i < l.length - 4 && l[i + 2] < x) { i += 2; }
a[2 * x + n] = l[i + 1] + (l[i + 3] - l[i + 1]) * K.grenze((x - l[i]) / (l[i + 2] - l[i]), 0, 1);
}
});
return a;
}
function lesbar(quelle, b, h) {
var c = d.createElement('canvas');
c.width = b;
c.height = h;
var z = c.getContext('2d', { willReadFrequently: true });
z.drawImage(quelle, 0, 0, b, h);
return { b: b, h: h, d: z.getImageData(0, 0, b, h).data };
}
function richteEin(karte, hahn, dahinter, ganz) {
var flaeche = d.createElement('canvas');
flaeche.setAttribute('aria-hidden', 'true');
var gl = flaeche.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
if (!gl) { return false; }
gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
var o = { gl: gl, flaeche: flaeche, f: programm(gl, FOTO), h: programm(gl, HAHNF), teile: [] };
gl.bindVertexArray(gl.createVertexArray());
o.handy = w.matchMedia(HANDY).matches;
o.quelle = ganz.src;
if (o.handy) {
o.teile.push(teil(gl, ganz, 780, 530, 808, 1284, dahinter));
o.links = teil(gl, mini, 0, B, -900, 808);
o.rechts = teil(gl, mini, 0, B, 1284, 2400);
o.teile.push(o.links, o.rechts);
} else { o.teile.push(teil(gl, ganz, 0, B, -900, 2400, dahinter)); }
o.linie = gl.createTexture();
o.zeilen = linien();
gl.bindTexture(gl.TEXTURE_2D, o.linie);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, B + 1, 1, 0, gl.RG, gl.FLOAT, o.zeilen);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
o.karte = textur(gl, karte, false);
o.lies = lesbar(karte, 520, 346);
gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
o.hahn = textur(gl, hahn, true);
gl.generateMipmap(gl.TEXTURE_2D);
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
o.maske = lesbar(hahn, 124, 220);
if (gl.getError()) { return false; }
flaeche.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); ohne(); }, sig);
band.after(flaeche);
g = o;
return true;
}
function groesse() {
var dpr = Math.min(w.devicePixelRatio || 1, 3) * [1, 0.75, 0.55][Math.min(stufe, 2)], max = 4.6e6;
dpr = Math.min(dpr, Math.sqrt(max / (m.b * m.h)));
var b = Math.round(m.b * dpr), h = Math.round(m.h * dpr);
if (g.flaeche.width !== b || g.flaeche.height !== h) { g.flaeche.width = b; g.flaeche.height = h; }
}
function zeichne() {
if (!g || !m) { return; }
groesse();
var gl = g.gl, b = g.flaeche.width, h = g.flaeche.height, je = m.b / b / m.e, s = seitblick(ort.x) * Q;
var links = m.c - ort.x - m.b / 2 / m.e, oben = m.u - m.h / m.e;
var an = auftakt ? 1 : 0, r = auftakt ? 12 / m.e : (staerke.x > 0.004 ? (m.hoch ? 3.8 : 4.5) / m.e : 0);
var proben = stufe > 1 ? 14 : (m.hoch ? 22 : 30);
function gemein(p) {
gl.useProgram(p.p);
gl.uniform4f(p.o.blick, links, oben, je, h);
gl.uniform1f(p.o.seit, s);
gl.uniform4f(p.o.fokus, blick.x, staerke.x, auftakt ? auftakt.tiefe : 0, an);
gl.uniform1f(p.o.radius, r);
gl.uniform1i(p.o.proben, proben);
}
gl.viewport(0, 0, b, h);
gl.disable(gl.BLEND);
gemein(g.f);
gl.uniform1i(g.f.o.foto, 0);
gl.uniform1i(g.f.o.karte, 1);
gl.uniform1i(g.f.o.linie, 2);
gl.activeTexture(gl.TEXTURE2);
gl.bindTexture(gl.TEXTURE_2D, g.linie);
gl.activeTexture(gl.TEXTURE1);
gl.bindTexture(gl.TEXTURE_2D, g.karte);
gl.activeTexture(gl.TEXTURE0);
g.teile.forEach(function (t) {
var x0 = K.grenze((t.von - Q - links) / je / b * 2 - 1, -1, 1), x1 = K.grenze((t.bis + Q - links) / je / b * 2 - 1, -1, 1);
if (x1 <= x0) { return; }
gl.bindTexture(gl.TEXTURE_2D, t.t);
gl.uniform4f(g.f.o.feld, x0, -1, x1, 1);
gl.uniform2f(g.f.o.teil, t.links, t.breit);
gl.uniform2f(g.f.o.grenze, t.von, t.bis);
gl.uniform2f(g.f.o.korn, t.k, Math.max(0, Math.log2(t.k * je) - 0.75));
gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
});
var hx = HAHN[0] + (DF - D0) * s;
gl.enable(gl.BLEND);
gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
gemein(g.h);
gl.uniform1i(g.h.o.hahn, 0);
gl.bindTexture(gl.TEXTURE_2D, g.hahn);
gl.uniform1f(g.h.o.tief, DF);
gl.uniform4f(g.h.o.kasten, HAHN[0], HAHN[1], HAHN[2], HAHN[3]);
gl.uniform2f(g.h.o.korn, 4, Math.max(0, Math.log2(4 * je) - 0.75));
gl.uniform4f(g.h.o.feld, (hx - links) / je / b * 2 - 1, 1 - (HAHN[1] + HAHN[3] - oben) / je / h * 2, (hx + HAHN[2] - links) / je / b * 2 - 1, 1 - (HAHN[1] - oben) / je / h * 2);
gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function weiter() { if (!bild && !tot && sichtbar) { bild = w.requestAnimationFrame(takt); } }
function takt(t) {
bild = 0;
if (tot || !m) { return; }
var roh = zuletzt ? t - zuletzt : 16.7, dt = Math.min(0.05, roh / 1000);
if (zuletzt && g) { pruefe(roh); }
zuletzt = t;
if (auftakt) {
auftakt.t += dt;
var p = Math.min(1, auftakt.t / 1.75), q = p * p * (3 - 2 * p);
auftakt.tiefe = 1.35 + (0.08 - 1.35) * (0.35 * p + 0.65 * q);
if (p >= 1) { auftakt = null; }
}
if (K.ruhig()) { ort.x = ziel; ort.v = 0; } else { feder(ort, ziel, omega, dt); }
ort.x = K.grenze(ort.x, m.min, m.max);
feder(blick, blickZiel, 7.5, dt);
feder(staerke, staerkeZiel, 7.5, dt);
var ruht = !auftakt && Math.abs(ort.x - ziel) < 0.03 && Math.abs(ort.v) < 0.12 && Math.abs(blick.x - blickZiel) < 0.002 && Math.abs(staerke.x - staerkeZiel) < 0.004;
if (ruht) { ort.x = ziel; ort.v = 0; blick.x = blickZiel; staerke.x = staerkeZiel; staerke.v = blick.v = 0; }
setze();
zeichne();
if (ruht && !zug) { zuletzt = 0; } else { weiter(); }
}
function pruefe(ms) {
if (ms > 400) { return; }
zeiten.push(ms);
if (zeiten.length < 16) { return; }
var mitte = zeiten.slice().sort(function (a, b) { return a - b; })[8];
zeiten = [];
if (mitte > 27) {
stufe += mitte > 60 ? 2 : 1;
if (stufe > 3) { ohne(); }
}
}
function ohne() {
if (!g) { return; }
var alt = g;
g = null;
auftakt = null;
staerkeZiel = 0;
el.classList.remove('ha-gl');
el.classList.add('ha-an', 'ha-sofort');
alt.flaeche.remove();
loese(alt);
miss();
ziel = K.grenze(ziel, m.min, m.max);
weiter();
}
function loese(o) {
var x = o.gl.getExtension('WEBGL_lose_context');
if (x) { x.loseContext(); }
}
function holeSeiten() {
if (seiten || !w.matchMedia(HANDY).matches) { return; }
var fein = (w.devicePixelRatio || 1) >= 2 && !(navigator.connection && navigator.connection.saveData) ? '2080' : '1440';
var art = /\.avif/.test(foto.currentSrc) ? '-avif' : '';
seiten = ['links', 'rechts'].map(function (n) {
return laden(el.getAttribute('data-' + n + '-' + fein + art)).then(function (i) {
if (tot) { return; }
i.className = 'ha-' + n;
i.alt = '';
mini.after(i);
if (g && g.handy) { haenge(n, i); weiter(); }
}, function () {});
});
}
function haenge(n, i) {
var gl = g.gl, neu = n === 'links' ? teil(gl, i, 0, 830, -900, 808) : teil(gl, i, 1260, 300, 1284, 2400);
g.teile[n === 'links' ? 1 : 2] = neu;
}
function erstes() {
if (benutzt) { return; }
benutzt = true;
el.classList.add('ha-benutzt');
}
function karteBei(x, y) {
var l = g.lies, i = 4 * (K.grenze(Math.round(y / H * l.h), 0, l.h - 1) * l.b + K.grenze(Math.round(x / B * l.b), 0, l.b - 1));
return [l.d[i] / 255, l.d[i + 1] / 255, l.d[i + 2] / 255];
}
function tippe(cx, cy) {
var r = el.getBoundingClientRect(), px = cx - r.left, py = cy - r.top, s = seitblick(ort.x) * Q;
var u = m.c - ort.x + (px - m.b / 2) / m.e, v = m.u - (m.h - py) / m.e, q = u, i, t, a;
for (i = 0; i < 4; i++) { q = u - (karteBei(q, v)[0] - D0) * s; }
a = 2 * Math.round(K.grenze(q, 0, B));
if (v > g.zeilen[a] && v < g.zeilen[a + 1]) { for (i = 0, q = u; i < 4; i++) { q = u - (karteBei(q, v)[2] - D0) * s; } }
t = karteBei(q, v)[1];
var hx = u - (DF - D0) * s - HAHN[0], hy = v - HAHN[1], nah = Math.round((m.hoch ? 9 : 5) / m.e), mk = g.maske, b, tr = 0;
for (a = -nah; a <= nah; a++) {
for (b = -nah; b <= nah; b++) {
var X = Math.round(hx + a), Y = Math.round(hy + b);
if (X >= 0 && Y >= 0 && X < mk.b && Y < mk.h) { tr = Math.max(tr, mk.d[4 * (Y * mk.b + X) + 3]); }
}
}
if (tr > 120) { t = DF; }
marke.style.left = px + 'px';
marke.style.top = py + 'px';
marke.classList.remove('an');
void marke.getBoundingClientRect();
marke.classList.add('an');
if (staerkeZiel && Math.abs(blickZiel - t) < 0.05) { staerkeZiel = 0; }      // noch einmal dieselbe Stelle: alles wieder scharf
else {
if (!staerkeZiel && staerke.x < 0.05) { blick.x = t; blick.v = 0; }
blickZiel = t;
staerkeZiel = 1;
}
if (K.ruhig()) { blick.x = blickZiel; staerke.x = staerkeZiel; }
auftakt = null;
weiter();
}
function hand() {
el.addEventListener('pointerdown', function (e) {
if (zug || !m || e.button > 0 || !e.isPrimary || (e.target.closest && e.target.closest('a,button'))) { return; }
zug = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, start: ort.x, los: false, spur: [[e.timeStamp, e.clientX]] };
holeSeiten();
}, sig);
w.addEventListener('pointermove', function (e) {
if (!zug || e.pointerId !== zug.id) { return; }
var dx = e.clientX - zug.x, dy = e.clientY - zug.y;
if (!zug.los) {
if (Math.abs(dx) < (e.pointerType === 'mouse' ? 4 : 8) || Math.abs(dx) < Math.abs(dy)) { return; }
zug.los = true;
zug.x += dx > 0 ? 4 : -4;
dx = e.clientX - zug.x;
zug.start = ort.x;
el.classList.add('ha-zieht');
erstes();
}
zug.spur.push([e.timeStamp, e.clientX]);
if (zug.spur.length > 6) { zug.spur.shift(); }
omega = 24;
ziel = K.grenze(zug.start + dx / m.e, m.min, m.max);
weiter();
}, sig);
function los(e) {
if (!zug || e.pointerId !== zug.id) { return; }
var z = zug;
zug = null;
el.classList.remove('ha-zieht');
if (z.los) {
var a = z.spur[0], b = z.spur[z.spur.length - 1], v = e.timeStamp - b[0] < 80 && b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) * 1000 / m.e : 0;
omega = 5.2;
if (!K.ruhig()) { ziel = K.grenze(ziel + v * 0.3, m.min, m.max); }
weiter();
} else if (e.type === 'pointerup' && g && e.timeStamp - z.t < 500 && Math.abs(e.clientX - z.x) < 9 && Math.abs(e.clientY - z.y) < 9) {
erstes();
tippe(e.clientX, e.clientY);
}
}
w.addEventListener('pointerup', los, sig);
w.addEventListener('pointercancel', los, sig);
el.addEventListener('dragstart', function (e) { e.preventDefault(); }, sig);
}
function zeigeFoto() { el.classList.add('ha-an'); }
function bereit() {
if (m.max - m.min > 8 || g) { el.classList.add('ha-bereit'); }
warte(function () { if (sichtbar) { holeSeiten(); } }, info.erstes ? 2600 : 900);
}
function schwach() {
if (K.ruhig() || (navigator.deviceMemory && navigator.deviceMemory < 2)) { return true; }
var c = d.createElement('canvas'), gl = c.getContext('webgl2'), x, n;
if (!gl) { return true; }
x = gl.getExtension('WEBGL_debug_renderer_info');
n = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
loese({ gl: gl });
return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(n);
}
function fertigesFoto() {
return new Promise(function (ok) {
function da() { (foto.decode ? foto.decode() : Promise.resolve()).then(ok, ok); }
if (foto.complete && foto.naturalWidth) { da(); } else { foto.addEventListener('load', da, { once: true, signal: ab.signal }); }
});
}
function anlauf(mitAuftakt) {
var begonnen = w.performance.now(), einfach = schwach();
if (einfach) {
fertigesFoto().then(function () { if (!tot) { zeigeFoto(); bereit(); } });
return;
}
var gezeigt = false;
fertigesFoto().then(function () { warte(function () { if (!g) { gezeigt = true; zeigeFoto(); } }, 900); });
Promise.all([laden(el.getAttribute('data-karte')), laden(el.getAttribute('data-hahn')), laden(el.getAttribute('data-dahinter')),
fertigesFoto().then(function () { return laden(foto.currentSrc); })]).then(function (t) {
if (tot) { return; }
if (!richteEin(t[0], t[1], t[2], t[3])) { throw new Error('WebGL'); }
miss();
if (mitAuftakt && !gezeigt && w.performance.now() - begonnen < 4000 && w.pageYOffset < m.h * 0.4) {
auftakt = { t: 0, tiefe: 1.35 };
ort.x = m.hoch ? Math.min(46, m.max * 0.4) : m.max * 0.62;
omega = 3.6;
} else { zeigeFoto(); }
setze();
zeichne();
el.classList.add('ha-gl');
warte(zeigeFoto, 450);
bereit();
weiter();
}).catch(function (f) {
if (tot) { return; }
if (w.console && f && f.message) { console.warn('Hero A ohne WebGL:', f.message); }
if (g) { ohne(); }
zeigeFoto();
bereit();
});
}
miss();
hand();
anlauf(!info.ruhig);
var mass = new ResizeObserver(function () {
if (tot) { return; }
miss();
ziel = K.grenze(ziel, m.min, m.max);
ort.x = K.grenze(ort.x, m.min, m.max);
setze();
zeichne();
weiter();
});
mass.observe(el);
foto.addEventListener('load', function () {
if (!g || foto.currentSrc === g.quelle) { return; }
var alt = g;
g = null;
el.classList.remove('ha-gl');
el.classList.add('ha-an', 'ha-sofort');
alt.flaeche.remove();
loese(alt);
seiten = null;
K.qsa('.ha-links,.ha-rechts', el).forEach(function (i) { i.remove(); });
ziel = 0;
miss();
anlauf(false);
}, sig);
var seher = new IntersectionObserver(function (e) {
sichtbar = e[e.length - 1].isIntersecting;
if (sichtbar) { zuletzt = 0; weiter(); }
});
seher.observe(el);
return {
stop: function () {
tot = true;
ab.abort();
mass.disconnect();
seher.disconnect();
wecker.forEach(w.clearTimeout);
if (bild) { w.cancelAnimationFrame(bild); }
if (g) { loese(g); g = null; }
},
stand: function () { return { gl: !!g, stufe: stufe, x: ort.x, min: m.min, max: m.max, e: m.e, staerke: staerke.x, blick: blick.x, laeuft: !!bild, auftakt: !!auftakt, foto: foto.currentSrc.split('/').pop(), teile: g ? g.teile.map(function (t) { return t.k; }) : [] }; }
};
}
K.hero.melde('a', {
start: function (el, info) { jetzt = baue(el, info); K.hero.a = jetzt.stand; },
stop: function () { if (jetzt) { jetzt.stop(); jetzt = null; } }
});
})(window, document);
