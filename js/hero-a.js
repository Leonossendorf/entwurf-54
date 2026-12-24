(function (w, d) {
'use strict';
var K = w.Krumme;
var B = 1560, H = 1040, Q = 25, D0 = 0.15, DF = 0.736;          // Q: groesster Seitblick in u, DF: Tiefe der Armatur
var WINK = 2.1, HALTE = 1700;                                   // Dauer des Auftakts (s), wie lange ein Tipp scharf stellt (ms)
var HAHN = [963, 448, 124, 220];                                // Kasten der Armatur in u: links, oben, breit, hoch
var HANDY = '(max-aspect-ratio: 1/1) and (max-width: 599px)', HOCH = '(max-aspect-ratio: 1/1)';
var REGAL = [-10, 414.3, 353, 414.3, 366, 415.4, 425.4, 418.6, 425.6, 415.6, 520, 399.4, 545.4, 400.2, 545.8, 394.6, 628, 384.4, 634.4, 386.2, 635.4, 380.6, 737, 364.2, 761.2, 366, 761.5, 359.6, 928, 331.8, 949.6, 336.9, 950.8, 328.9, 1023, 316.2, 1032, 314.6, 1570, 314.6];
var INSEL = [-20, 535.3, 281, 535.3, 300, 533, 415, 530.6, 480, 531, 640, 547, 760, 558, 800, 562.4, 860, 567.8, 900, 571.3, 985, 579.8, 1040, 585.6, 1100, 591.8, 1135, 594.6, 1180, 598.7, 1212, 602.2, 1600, 602.2];
var jetzt = null;
var ECK = '#version 300 es\nuniform vec4 feld;void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(mix(feld.xy,feld.zw,k),0.,1.);}';
var GEMEIN = '#version 300 es\nprecision highp float;precision highp int;\n' +
'uniform vec4 blick;uniform float seit;uniform vec3 fokus;uniform float radius;uniform int proben;out vec4 aus;\n' +
'float weich(float a,float b,float x){return smoothstep(a,b,x);}\n' +
'float unscharf(float t){return fokus.y*weich(.07,.5,abs(t-fokus.x))*(t>fokus.x?fokus.z:1.);}\n' +
'const mat2 GOLD=mat2(-.7373688,.6754903,-.6754903,-.7373688);\n';
var FOTO = GEMEIN + 'uniform sampler2D foto,karte,linie;uniform vec2 teil,grenze;uniform vec2 korn;const vec2 G=vec2(1560.,1040.);\n' +
'vec2 lin,nei;float mit;\n' +
'float tiefe(vec2 q){vec2 l=lin+nei*(q.x-mit);q.y=q.y<l.x?min(q.y,l.x-2.4):q.y>l.y?max(q.y,l.y+1.5):clamp(q.y,l.x+2.4,l.y-1.5);return textureLod(karte,q/G,0.).g;}\n' +
'float seitig(vec2 q,bool nah){vec2 l=lin;q.y=nah?(q.y+q.y<l.x+l.y?min(q.y,l.x-2.4):max(q.y,l.y+1.5)):clamp(q.y,l.x+2.4,l.y-1.5);return textureLod(karte,q/G,0.).g;}\n' +
'vec2 linbei(float x){x=clamp(x,0.,1559.);int i=int(x);return mix(texelFetch(linie,ivec2(i,0),0).rg,texelFetch(linie,ivec2(i+1,0),0).rg,fract(x));}\n' +
'vec3 hol(vec2 q,float l){return textureLod(foto,vec2((q.x-teil.x)/teil.y,q.y/1040.),l).rgb;}\n' +
'float vorn(vec2 q){vec2 l=linbei(q.x);return clamp(max(l.x-q.y,q.y-l.y)/blick.z+.5,0.,1.);}\n' +
'vec3 farbe(vec2 q,bool nah){vec3 c=hol(q,korn.y);if(radius<=0.)return c;\n' +
'mit=q.x;lin=linbei(mit);nei=clamp((linbei(mit+3.)-linbei(mit-3.))/6.,-.3,.3);\n' +
'float t=seitig(q,nah),m=unscharf(t)*radius,n=float(proben),fl=radius*radius/n,sch=radius/sqrt(n);\n' +
'if(m>sch*.5)c=hol(q,max(korn.y,log2(max(1.,min(m,sch)*1.3*korn.x))));\n' +
'float g=min(1.,fl/max(m*m,1e-4));vec3 su=c*c*g;vec2 r=vec2(1.,0.);\n' +
'for(int i=0;i<proben;i++){r=GOLD*r;float a=sqrt((float(i)+.7)/n)*radius;vec2 o=q+r*a;float ti=tiefe(o),mi=unscharf(ti)*radius;\n' +
'if(ti<t)mi=min(mi,m);float dr=clamp((mi-a)/sch+.5,0.,1.);if(dr>0.){dr*=min(1.,fl/max(mi*mi,1e-4));vec3 e=hol(o,log2(max(1.,min(mi,sch*1.2)*1.3*korn.x)));su+=e*e*dr;g+=dr;}}\n' +
'return sqrt(su/g);}\n' +
'void main(){vec2 p=vec2(blick.x+gl_FragCoord.x*blick.z,blick.y+(blick.w-gl_FragCoord.y)*blick.z),q=p,h=p;\n' +
'for(int i=0;i<4;i++){q.x=p.x-(textureLod(karte,q/G,0.).r-.15)*seit;}\n' +
'float v=vorn(q);if(v<1.){for(int i=0;i<4;i++){h.x=p.x-(textureLod(karte,h/G,0.).b-.15)*seit;}}\n' +
'float x=v>.5?q.x:h.x;if(x<grenze.x||x>=grenze.y)discard;\n' +
'vec3 c=vec3(0.);if(v>0.)c+=farbe(q,true)*v;if(v<1.)c+=farbe(h,false)*(1.-v);aus=vec4(c,1.);}';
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
var raum = { x: 0, v: 0 }, raumZiel = 1;                         // wie stark der Seitblick wirkt: waechst ruhig an, wenn die Flaeche erst kommt, waehrend schon gezogen wird
var wink = null, zug = null, m = null, stufe = 0, traege = false, zeiten = [], benutzt = false, seiten = null, fehlt = false, loesen = 0, sicher = 0;
function warte(fn, ms) { wecker.push(w.setTimeout(function () { if (!tot) { fn(); } }, ms)); }
function miss() {
var p = w.devicePixelRatio || 1, ry = w.pageYOffset, r = el.getBoundingClientRect(), s = w.getComputedStyle(el), f = foto.getBoundingClientRect();
var handy = w.matchMedia(HANDY).matches, u0 = handy ? 780 : 0, ub = handy ? 530 : B, e = f.width / ub, b = g ? 0 : ort.x * e;
m = { b: r.width, h: r.height, e: e, c: parseFloat(s.getPropertyValue('--c')), hoch: w.matchMedia(HOCH).matches };
function ganz(v) { return Math.round(v * p) / p; }
m.links = u0 + ub / 2 - ((ganz(f.left - b) + ganz(f.right - b)) / 2 - r.left) / e;
m.oben = H / 2 - ((ganz(f.top + ry) + ganz(f.bottom + ry)) / 2 - r.top - ry) / e;
var halb = m.b / 2 / e, li = Math.max(0, m.c - halb - (m.hoch ? 0 : 5)), re = Math.max(0, B - m.c - halb), rand = (DF - D0 + 0.06) * Q;
if (fehlt && handy) { li = Math.min(li, Math.max(0, m.c - halb - 780)); re = Math.min(re, Math.max(0, 1310 - m.c - halb)); }
if (m.hoch) { m.weit = 0; m.max = Math.max(0, li - rand); m.min = -Math.max(0, re - rand); }
else {
m.weit = Math.max(1, Math.max(li, re) - rand);
m.max = li / (1 + rand / m.weit);
m.min = -re / (1 + rand / m.weit);
}
}
function knie(x) { var L = x < 0 ? -m.min : m.max; return [L, m.hoch ? Math.min(60, L) : L]; }
function sanft(p) {
var k = knie(p), a = Math.abs(p), ab = k[0] - k[1];
if (!k[0]) { return 0; }
if (a > ab) { a = k[0] - k[1] * Math.exp((ab - a) / k[1]); }
return p < 0 ? -a : a;
}
function handweg(x) {
var k = knie(x), a = Math.abs(x), ab = k[0] - k[1];
if (!k[0]) { return 0; }
if (a > ab) { a = ab - k[1] * Math.log(Math.max(0.03, (k[0] - a) / k[1])); }
return x < 0 ? -a : a;
}
function seitblick(x) {
if (!g) { return 0; }
return raum.x * (m.hoch ? x / Math.sqrt(x * x + 8100) : K.grenze(x / m.weit, -1, 1));
}
function setze() {
el.style.setProperty('--x', (ort.x * m.e).toFixed(2) + 'px');
el.style.setProperty('--s', seitblick(ort.x).toFixed(4));
el.style.setProperty('--ha-weg', g ? '0px' : (ort.x * m.e).toFixed(2) + 'px');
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
if (o.handy) { ['links', 'rechts'].forEach(function (n) { var i = K.qs('.ha-' + n, el); if (i) { haenge(n, i); } }); }
return true;
}
function groesse(voll) {       // voll: Standbild, immer in ganzer Schaerfe
var dpr = Math.min(w.devicePixelRatio || 1, 3) * (voll ? 1 : [1, 0.75, 0.55][Math.min(stufe, 2)]), max = 8.4e6;
dpr = Math.min(dpr, Math.sqrt(max / (m.b * m.h)));
var b = Math.round(m.b * dpr), h = Math.round(m.h * dpr);
if (g.flaeche.width !== b || g.flaeche.height !== h) { g.flaeche.width = b; g.flaeche.height = h; }
}
function zeichne(voll) {
if (!g || !m) { return; }
groesse(voll);
var gl = g.gl, b = g.flaeche.width, h = g.flaeche.height, je = m.b / b / m.e, s = seitblick(ort.x) * Q;
var links = m.links - ort.x, oben = m.oben;
var r = staerke.x > 0.004 ? (m.hoch ? 3 : 3.8) / m.e : 0;
var proben = stufe > 1 ? 14 : (m.hoch ? 22 : 30);
function gemein(p) {
gl.useProgram(p.p);
gl.uniform4f(p.o.blick, links, oben, je, h);
gl.uniform1f(p.o.seit, s);
gl.uniform3f(p.o.fokus, blick.x, staerke.x, m.hoch ? 0.72 : 0.85);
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
if (wink) {
if (!wink.ab) { wink.ab = t; }
var p = Math.min(1, (t - wink.ab) / 1000 / WINK), sn = Math.sin(Math.PI * Math.pow(p, 0.82));
var neu = wink.weit * sn * sn;
ort.v = K.grenze((neu - ort.x) / dt, -300, 300);
ort.x = neu;
if (p >= 1) { wink = null; ort.x = ort.v = 0; }
} else if (K.ruhig()) { ort.x = ziel; ort.v = 0; } else { feder(ort, ziel, omega, dt); }
ort.x = K.grenze(ort.x, m.min, m.max);
feder(blick, blickZiel, 9, dt);
feder(staerke, staerkeZiel, staerkeZiel ? 9 : 5, dt);
feder(raum, raumZiel, 6, dt);
var ruht = !wink && Math.abs(ort.x - ziel) < 0.03 && Math.abs(ort.v) < 0.12 && Math.abs(blick.x - blickZiel) < 0.002 && Math.abs(staerke.x - staerkeZiel) < 0.004 && Math.abs(raum.x - raumZiel) < 0.004;
if (ruht) { if (zug) { zuletzt = 0; } else { einrasten(); } return; }
setze();
zeichne();
weiter();
}
function einrasten() {
zuletzt = 0;
zeiten = [];
ort.x = ziel;
staerke.x = staerkeZiel;
blick.x = blickZiel;
raum.x = raumZiel;
ort.v = staerke.v = blick.v = raum.v = 0;
setze();
zeichne(true);
if (traege && g) {                                             // zu langsam fuer die Tiefe: ruhig auf das reine Foto uebergehen
if (Math.abs(seitblick(ort.x)) < 0.01) { ohne(); } else { raumZiel = 0; weiter(); }
}
}
function pruefe(ms) {
if (ms > 400) { return; }
zeiten.push(ms);
if (zeiten.length < 16) { return; }
var mitte = zeiten.slice().sort(function (a, b) { return a - b; })[8];
zeiten = [];
if (mitte > 27) {
if (stufe >= 2) { traege = true; }
stufe = Math.min(2, stufe + (mitte > 60 ? 2 : 1));
}
}
function winke() {
if (!g || benutzt || zug || w.pageYOffset > 40 || d.hidden || !sichtbar || w.performance.now() - geboren > 4000) { return; }
var n = 0, seit = 0;
function zaehl(t) {
if (tot || benutzt || zug || !g) { return; }
if (seit && t - seit > 36) { n = 0; }
seit = t;
if (++n < 5) { w.requestAnimationFrame(zaehl); return; }
if (w.performance.now() - geboren > 4500) { return; }
wink = { ab: 0, weit: m.hoch ? Math.min(44, m.max * 0.6) : Math.min(50, m.max * 0.78) };
ziel = 0;
warte(function () { if (wink) { wink = null; ziel = 0; einrasten(); } }, WINK * 1000 + 250);
weiter();
}
w.requestAnimationFrame(zaehl);
}
function ohne() {                                                // Flaeche weg, das Foto darunter steht schon richtig
if (!g) { return; }
var alt = g;
wink = null;
staerke.x = staerke.v = staerkeZiel = 0;
g = null;
setze();
el.classList.remove('ha-gl');
alt.flaeche.remove();
loese(alt);
ziel = K.grenze(ziel, m.min, m.max);
weiter();
}
function loese(o) {
var x = o.gl.getExtension('WEBGL_lose_context');
if (x) { x.loseContext(); }
}
function holeSeiten() {
if (seiten || !w.matchMedia(HANDY).matches) { return seiten || Promise.resolve(); }
var fein = (w.devicePixelRatio || 1) >= 2 && !(navigator.connection && navigator.connection.saveData) ? '2080' : '1440';
var art = /\.avif/.test(foto.currentSrc) ? '-avif' : '';
seiten = ['links', 'rechts'].map(function (n) {
return laden(el.getAttribute('data-' + n + '-' + fein + art)).then(function (i) {
if (tot) { return; }
i.className = 'ha-' + n;
i.alt = '';
mini.after(i);
if (g && g.handy) { haenge(n, i); weiter(); }
});
});
seiten = Promise.all(seiten).catch(function () { if (!tot) { fehlt = true; miss(); ziel = K.grenze(ziel, m.min, m.max); weiter(); } });
return seiten;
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
var u = m.links - ort.x + px / m.e, v = m.oben + py / m.e, q = u, i, t, a;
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
if (!staerkeZiel && staerke.x < 0.05) { blick.x = t; blick.v = 0; }
blickZiel = t;
staerkeZiel = 1;
wink = null;
w.clearTimeout(loesen);
w.clearTimeout(sicher);
loesen = w.setTimeout(function () { staerkeZiel = 0; weiter(); }, HALTE);
sicher = w.setTimeout(function () { if (!tot && !staerkeZiel && staerke.x) { staerke.x = staerke.v = 0; if (!zug) { einrasten(); } } }, HALTE + 1800);
if (K.ruhig()) { blick.x = blickZiel; staerke.x = staerkeZiel; }
weiter();
}
function hand() {
el.addEventListener('pointerdown', function (e) {
if (zug || !m || e.button > 0 || !e.isPrimary || (e.target.closest && e.target.closest('a,button'))) { return; }
zug = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, start: 0, weg: 0, los: false, spur: [[e.timeStamp, e.clientX]] };
if (wink) { wink = null; ziel = 0; omega = 5; weiter(); }
}, sig);
w.addEventListener('pointermove', function (e) {
if (!zug || e.pointerId !== zug.id) { return; }
var dx = e.clientX - zug.x, dy = e.clientY - zug.y;
if (!zug.los) {
if (Math.abs(dx) < (e.pointerType === 'mouse' ? 4 : 8) || Math.abs(dx) < Math.abs(dy)) { return; }
zug.los = true;
zug.x += dx > 0 ? 4 : -4;
dx = e.clientX - zug.x;
zug.start = handweg(ort.x);
el.classList.add('ha-zieht');
erstes();
}
zug.spur.push([e.timeStamp, e.clientX]);
if (zug.spur.length > 6) { zug.spur.shift(); }
omega = 26;
zug.weg = zug.start + dx / m.e;
ziel = sanft(zug.weg);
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
if (!K.ruhig()) { ziel = sanft(z.weg + v * 0.3); }
weiter();
} else if (e.type === 'pointerup' && g && e.timeStamp - z.t < 500 && Math.abs(e.clientX - z.x) < 9 && Math.abs(e.clientY - z.y) < 9) {
erstes();
tippe(e.clientX, e.clientY);
} else { weiter(); }
}
w.addEventListener('pointerup', los, sig);
w.addEventListener('pointercancel', los, sig);
el.addEventListener('dragstart', function (e) { e.preventDefault(); }, sig);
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
function anlauf() {
fertigesFoto().then(function () {
if (tot) { return; }
miss();
el.classList.add('ha-bereit');
var rest = holeSeiten();
if (schwach()) { hinweis(); return; }
return Promise.all([laden(el.getAttribute('data-karte')), laden(el.getAttribute('data-hahn')), laden(el.getAttribute('data-dahinter')), laden(foto.currentSrc)]).then(function (t) {
if (tot) { return; }
if (!richteEin(t[0], t[1], t[2], t[3])) { throw new Error('WebGL'); }
miss();
raumZiel = 1;
raum.x = zug || Math.abs(ort.x) > 0.5 ? 0 : 1;
setze();
zeichne(true);
el.classList.add('ha-gl');
hinweis();
weiter();
rest.then(function () { warte(winke, 300); });
});
}).catch(function (f) {
if (tot) { return; }
if (w.console && f && f.message) { console.warn('Hero A ohne WebGL:', f.message); }
ohne();
hinweis();
});
}
function hinweis() { el.classList.add('ha-hinweis'); }
var geboren = w.performance.now();
miss();
hand();
anlauf();
var mass = new ResizeObserver(function () {
if (tot) { return; }
miss();
ziel = K.grenze(ziel, m.min, m.max);
ort.x = K.grenze(ort.x, m.min, m.max);
setze();
zeichne(true);
weiter();
});
mass.observe(el);
foto.addEventListener('load', function () {
if (!g || foto.currentSrc === g.quelle) { return; }
var handy = g.handy;
ohne();
if (handy !== w.matchMedia(HANDY).matches) {
seiten = null;
K.qsa('.ha-links,.ha-rechts', el).forEach(function (i) { i.remove(); });
ort.x = ziel = 0;
}
benutzt = true;
setze();
anlauf();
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
wecker.concat(loesen, sicher).forEach(function (n) { w.clearTimeout(n); });
if (bild) { w.cancelAnimationFrame(bild); }
if (g) { loese(g); g.flaeche.width = g.flaeche.height = 1; g = null; }
},
stand: function () { return { gl: !!g, stufe: stufe, x: ort.x, min: m.min, max: m.max, e: m.e, staerke: staerke.x, blick: blick.x, raum: raum.x, laeuft: !!bild, auftakt: !!wink, ziel: ziel, links: m.links, oben: m.oben, foto: foto.currentSrc.split('/').pop(), teile: g ? g.teile.map(function (t) { return t.k; }) : [] }; }
};
}
K.hero.melde('a', {
start: function (el, info) { jetzt = baue(el, info); K.hero.a = jetzt.stand; },
stop: function () { if (jetzt) { jetzt.stop(); jetzt = null; K.hero.a = null; } }
});
})(window, document);
