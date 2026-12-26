(function (w, d) {
'use strict';
var K = w.Krumme;
var B = 1560, H = 1040, D0 = 0.3;                               // D0: diese Tiefe bleibt beim Seitblick stehen (Regal, Geraetewand)
var Q = 55, QHOCH = 80, DMAX = 0.99;                            // groesster Seitblick in u (Rechner, hochkant), groesste Tiefe im Bild
var WINK = 2.2, FLUG = 1.5;                                     // Dauer des Auftakts und des Wegs in eine Nahsicht (s)
var HAHN = [963, 448, 124, 220];                                // Kasten der Armatur in u: links, oben, breit, hoch
var HOCH = '(max-aspect-ratio: 1/1)';
var REGAL = [-10, 414.3, 353, 414.3, 366, 415.4, 425.4, 418.6, 425.6, 415.6, 520, 399.4, 545.4, 400.2, 545.8, 394.6, 628, 384.4, 634.4, 386.2, 635.4, 380.6, 737, 364.2, 761.2, 366, 761.5, 359.6, 928, 331.8, 949.6, 336.9, 950.8, 328.9, 1023, 316.2, 1032, 314.6, 1570, 314.6];
var INSEL = [-20, 535.3, 281, 535.3, 300, 533, 415, 530.6, 480, 531, 640, 547, 760, 558, 800, 562.4, 860, 567.8, 900, 571.3, 985, 579.8, 1040, 585.6, 1100, 591.8, 1135, 594.6, 1180, 598.7, 1212, 602.2, 1600, 602.2];
var BP = [876.5, 635.8, 1038.5, 589.5, 1178.5, 602.5, 1056.5, 666.3], BD = [0.7536, 0.5268, 0.5905];
var DF = BD[0] + (BD[1] - BD[0]) * (996 - BP[0]) / (BP[2] - BP[0]);   // Tiefe der Armatur = Beckenboden an ihrem Fuss
var NAH = {
becken: { c: [1030, 584], m: [360, 240], k: [700, 380, 740, 420], weg: [70, 64], q: 32, feld: [850, 450, 1225, 900] },
regal: { c: [790, 236], m: [560, 330], k: [300, 0, 880, 450], weg: [130, 100], q: 46, feld: [350, 40, 1085, 425] },
geraete: { c: [372, 476], m: [400, 236], k: [40, 280, 680, 420], weg: [70, 90], q: 46, feld: [0, 330, 480, 625] }
};
var jetzt = null;
var ECK = '#version 300 es\nuniform vec4 feld;void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(mix(feld.xy,feld.zw,k),0.,1.);}';
var GEMEIN = '#version 300 es\nprecision highp float;precision highp int;\nuniform vec4 blick;uniform float seit;out vec4 aus;const float D0=' + D0.toFixed(4) + ';\n';
function kante(i) {            // Gerade durch zwei Ecken des Beckens: (nx, ny, c) mit nx*x + ny*y - c > 0 ausserhalb
var a = [BP[2 * i], BP[2 * i + 1]], b = [BP[(2 * i + 2) % 8], BP[(2 * i + 3) % 8]], g = [BP[(2 * i + 4) % 8], BP[(2 * i + 5) % 8]];
var l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
if (nx * (g[0] - a[0]) + ny * (g[1] - a[1]) > 0) { nx = -nx; ny = -ny; }
return 'vec3(' + nx.toFixed(6) + ',' + ny.toFixed(6) + ',' + (nx * a[0] + ny * a[1]).toFixed(4) + ')';
}
var FOTO = GEMEIN + 'uniform sampler2D foto,tiefe,linie,nah0,nah1;uniform vec4 kachel0,kachel1;uniform vec4 korn;uniform vec2 da;\n' +
'const vec2 G=vec2(1560.,1040.);const vec3 E[4]=vec3[4](' + [0, 1, 2, 3].map(kante).join(',') + ');\n' +
'vec2 linbei(float x){x=clamp(x,0.,1559.);int i=int(x);return mix(texelFetch(linie,ivec2(i,0),0).rg,texelFetch(linie,ivec2(i+1,0),0).rg,fract(x));}\n' +
'vec3 nah(sampler2D s,vec4 k,float l,float a,vec2 q,vec3 c){vec2 t=(q-k.xy)/k.zw,r=min(t,1.-t)*k.zw;a*=clamp(min(r.x,r.y)/12.,0.,1.);return a>0.?mix(c,textureLod(s,t,l).rgb,a):c;}\n' +
'vec3 hol(vec2 q){vec3 c=textureLod(foto,q/G,korn.x).rgb;if(da.x>0.)c=nah(nah0,kachel0,korn.y,da.x,q,c);if(da.y>0.)c=nah(nah1,kachel1,korn.z,da.y,q,c);return c;}\n' +
'float boden(float x){return x<' + BP[2].toFixed(1) + '?mix(' + BD[0] + ',' + BD[1] + ',clamp((x-' + BP[0].toFixed(1) + ')/' + (BP[2] - BP[0]).toFixed(1) + ',0.,1.)):mix(' + BD[1] + ',' + BD[2] + ',clamp((x-' + BP[2].toFixed(1) + ')/' + (BP[4] - BP[2]).toFixed(1) + ',0.,1.));}\n' +
'void main(){vec2 p=vec2(blick.x+gl_FragCoord.x*blick.z,blick.y+(blick.w-gl_FragCoord.y)*blick.z),q=p,h=p;\n' +
'for(int i=0;i<4;i++){q.x=p.x-(textureLod(tiefe,vec2(clamp(q.x,.5,1559.5)/3120.,q.y/1040.),0.).r-D0)*seit;}\n' +
'vec2 l=linbei(q.x);float v=clamp(max(l.x-p.y,p.y-l.y)/blick.z+.5,0.,1.);\n' +
'if(v<1.){for(int i=0;i<4;i++){h.x=p.x-(textureLod(tiefe,vec2(.5+clamp(h.x,.5,1559.5)/3120.,h.y/1040.),0.).r-D0)*seit;}}\n' +
'vec3 c=vec3(0.);if(v>0.)c+=hol(q)*v;if(v<1.)c+=hol(h)*(1.-v);\n' +
'float inn=1e9;for(int i=0;i<4;i++)inn=min(inn,E[i].z-dot(E[i].xy,q));float bk=clamp((inn-.4)/blick.z+.5,0.,1.);\n' +
'if(bk>0.){vec2 b=p;for(int i=0;i<4;i++){b.x=p.x-(boden(b.x)-D0)*seit;}\n' +
'for(int i=3;i>1;i--){float sd=dot(E[i].xy,b)-E[i].z+2.5;if(sd>0.)b-=2.*sd*E[i].xy;}c=mix(c,hol(b),bk);}\n' +
'aus=vec4(c,1.);}';
var HAHNF = GEMEIN + 'uniform sampler2D hahn;uniform vec4 kasten;uniform float tief,korn;\n' +
'void main(){vec2 q=vec2(blick.x+gl_FragCoord.x*blick.z-(tief-D0)*seit,blick.y+(blick.w-gl_FragCoord.y)*blick.z);\n' +
'if(q.x<kasten.x||q.y<kasten.y||q.x>kasten.x+kasten.z||q.y>kasten.y+kasten.w)discard;\n' +
'aus=textureLod(hahn,(q-kasten.xy)/kasten.zw,korn);}';
function feder(o, ziel, om, dt) {
var a = o.x - ziel, b = o.v + om * a, e = Math.exp(-om * dt);
o.x = ziel + (a + b * dt) * e;
o.v = (b - om * (a + b * dt)) * e;
}
function weich(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function laden(adresse) {
return new Promise(function (ok, nein) {
var i = new Image();
i.decoding = 'async';
i.onload = function () { if (i.decode) { i.decode().then(function () { ok(i); }, function () { ok(i); }); } else { ok(i); } };
i.onerror = nein;
i.src = adresse;
});
}
function baue(el) {
var ab = new AbortController(), sig = { signal: ab.signal }, tot = false;
var buehne = K.qs('.ha-buehne', el), band = K.qs('.ha-band', el), foto = K.qs('.ha-foto', el);
var leiste = K.qs('.ha-leiste', el), heim = K.qs('.ha-heim', el), knoepfe = K.qsa('[data-nah]', el), ansage = K.qs('.ha-ansage', el);
var g = null, bild = 0, zuletzt = 0, sichtbar = true, wecker = [];
var m = null, modus = '', flug = null, wink = null, zug = null, benutzt = false;
var seit = { x: 0, v: 0 }, seitZiel = 0;                         // Seitblick in u; nach rechts gezogen ist positiv (Vorderes folgt der Hand)
var ort = { x: 0, v: 0 }, hoehe = { x: 0, v: 0 }, ortZiel = [0, 0];   // Nahsicht: Versatz des Ausschnitts gegen seine Mitte (u)
var omega = 6, stufe = 0, traege = false, zeiten = [];
var kacheln = {}, steht = '', neu = 0, platz = [null, null], klar = [{ x: 0, v: 0 }, { x: 0, v: 0 }];
function warte(fn, ms) { wecker.push(w.setTimeout(function () { if (!tot) { fn(); } }, ms)); }
function miss() {
var p = w.devicePixelRatio || 1, ry = w.pageYOffset, r = buehne.getBoundingClientRect(), s = w.getComputedStyle(el), f = foto.getBoundingClientRect();
var e = f.width / B;
m = { b: r.width, h: r.height, e: e, hoch: w.matchMedia(HOCH).matches, p: p };
function ganz(v) { return Math.round(v * p) / p; }
m.links = B / 2 - ((ganz(f.left) + ganz(f.right)) / 2 - r.left) / e;
m.oben = H / 2 - ((ganz(f.top + ry) + ganz(f.bottom + ry)) / 2 - r.top - ry) / e;
m.cx = m.links + m.b / 2 / e;
m.cy = m.oben + m.h / 2 / e;
var rand = Math.min(m.links, B - m.links - m.b / e) - 2;
m.q = K.grenze(Math.min(m.hoch ? QHOCH : Q, rand / (DMAX - D0)), 0, 200);
m.emax = Math.max(4 / p, 2) * (w.innerWidth >= 2400 && p <= 1 ? 1.15 : 1);
}
function nahsicht(id) {
var n = NAH[id], f = m.hoch ? 0.8 : 1, frei = m.hoch ? [0, 0] : [parseFloat(w.getComputedStyle(el).getPropertyValue('--kopf')) || 0, leiste.offsetHeight];
var e = Math.min(m.emax, m.b / (n.m[0] * f), (m.h - frei[0] - frei[1]) / (n.m[1] * f));
e = Math.max(e, m.e * 1.25);
var hb = m.b / 2 / e, hh = m.h / 2 / e, k = n.k, rx = (DMAX - D0) * n.q * 0.6 + 12, cy = n.c[1] - (frei[0] - frei[1]) / 2 / e;
var x0 = Math.min(0, k[0] + rx + hb - n.c[0]), x1 = Math.max(0, k[0] + k[2] - rx - hb - n.c[0]);
var y0 = Math.min(0, k[1] + (k[1] > 0 ? 12 : 0) + hh - cy), y1 = Math.max(0, k[1] + k[3] - 12 - hh - cy);
return { cx: n.c[0], cy: cy, e: e, q: n.q, x: [Math.max(x0, -n.weg[0]), Math.min(x1, n.weg[1])], y: [Math.max(y0, -n.m[1] * 0.4), Math.min(y1, n.m[1] * 0.4)] };
}
function sicht() {
if (flug) { return flug.jetzt; }
if (!modus) { return { cx: m.cx, cy: m.cy, e: m.e, s: seit.x }; }
var n = m.nah;
return { cx: n.cx + ort.x, cy: n.cy + hoehe.x, e: n.e, s: seit.x };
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
if (quelle) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, quelle); }
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, stufen ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
return t;
}
function ganzes(gl, quelle, flicken) {
var t = textur(gl, quelle, true), k = quelle.naturalWidth / B, kh = quelle.naturalHeight / H, max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
if (quelle.naturalWidth > max || quelle.naturalHeight > max) { throw new Error('Foto zu gross'); }
var x0 = HAHN[0] * k, y0 = HAHN[1] * kh, x1 = x0 + HAHN[2] * k, y1 = y0 + HAHN[3] * kh, ix = Math.ceil(x0), iy = Math.ceil(y0);
var c = d.createElement('canvas');
c.width = Math.floor(x1) - ix;
c.height = Math.floor(y1) - iy;
var z = c.getContext('2d');
z.imageSmoothingQuality = 'high';
z.drawImage(flicken, x0 - ix, y0 - iy, x1 - x0, y1 - y0);
gl.texSubImage2D(gl.TEXTURE_2D, 0, ix, iy, gl.RGBA, gl.UNSIGNED_BYTE, c);
c.width = c.height = 0;
gl.generateMipmap(gl.TEXTURE_2D);
return { t: t, k: k };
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
function tiefen(gl, karte) {
var c = d.createElement('canvas'), b = karte.naturalWidth, h = karte.naturalHeight;
c.width = b;
c.height = h;
var z = c.getContext('2d', { willReadFrequently: true });
z.drawImage(karte, 0, 0);
var roh = z.getImageData(0, 0, b, h).data, a = new Float32Array(b * h);
for (var i = 0, j = 0; i < a.length; i++, j += 4) { a[i] = (roh[j] * 256 + roh[j + 1]) / 65535; }
c.width = c.height = 0;
var t = textur(gl, null, false);
gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, b, h, 0, gl.RED, gl.FLOAT, a);
return t;
}
function richteEin(karte, hahn, dahinter, ganz) {
var flaeche = d.createElement('canvas');
flaeche.setAttribute('aria-hidden', 'true');
var gl = flaeche.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
if (!gl) { return false; }
gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
var o = { gl: gl, flaeche: flaeche, f: programm(gl, FOTO), h: programm(gl, HAHNF) };
gl.bindVertexArray(gl.createVertexArray());
o.quelle = ganz.src;
o.foto = ganzes(gl, ganz, dahinter);
o.linie = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, o.linie);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, B + 1, 1, 0, gl.RG, gl.FLOAT, linien());
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
o.tiefe = tiefen(gl, karte);
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
o.hahn = textur(gl, hahn, true);
gl.generateMipmap(gl.TEXTURE_2D);
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
if (gl.getError()) { return false; }
flaeche.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); ohne(); }, sig);
band.after(flaeche);
g = o;
return true;
}
function groesse(voll) {       // voll: Standbild, immer in ganzer Schaerfe
var dpr = Math.min(w.devicePixelRatio || 1, 3) * (voll ? 1 : [1, 0.75, 0.55][Math.min(stufe, 2)]), max = 8.4e6;
dpr = Math.min(dpr, Math.sqrt(max / (m.b * m.h)));
var b = Math.round(m.b * dpr), h = Math.round(m.h * dpr);
if (g.flaeche.width !== b || g.flaeche.height !== h) { g.flaeche.width = b; g.flaeche.height = h; }
}
function fein(k, je) { return Math.max(0, Math.log2(k * je) - 0.75); }
function zeichne(voll) {
if (!g || !m) { return; }
groesse(voll);
var gl = g.gl, b = g.flaeche.width, h = g.flaeche.height, s = sicht(), je = m.b / b / s.e;
var links = modus || flug ? s.cx - m.b / 2 / s.e : m.links, oben = modus || flug ? s.cy - m.h / 2 / s.e : m.oben;
function gemein(p) {
gl.useProgram(p.p);
gl.uniform4f(p.o.blick, links, oben, je, h);
gl.uniform1f(p.o.seit, s.s);
}
gl.viewport(0, 0, b, h);
gl.disable(gl.BLEND);
gemein(g.f);
gl.uniform1i(g.f.o.foto, 0);
gl.uniform1i(g.f.o.tiefe, 1);
gl.uniform1i(g.f.o.linie, 2);
gl.uniform1i(g.f.o.nah0, 3);
gl.uniform1i(g.f.o.nah1, 4);
var korn = [fein(g.foto.k, je), 0, 0];
platz.forEach(function (k, i) {
gl.activeTexture(gl.TEXTURE3 + i);
gl.bindTexture(gl.TEXTURE_2D, k ? k.t : g.foto.t);
if (k) { gl.uniform4f(g.f.o['kachel' + i], k.k[0], k.k[1], k.k[2], k.k[3]); korn[i + 1] = fein(k.korn, je); }
});
gl.uniform2f(g.f.o.da, platz[0] ? klar[0].x : 0, platz[1] ? klar[1].x : 0);
gl.uniform4f(g.f.o.korn, korn[0], korn[1], korn[2], 0);
gl.activeTexture(gl.TEXTURE2);
gl.bindTexture(gl.TEXTURE_2D, g.linie);
gl.activeTexture(gl.TEXTURE1);
gl.bindTexture(gl.TEXTURE_2D, g.tiefe);
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, g.foto.t);
gl.uniform4f(g.f.o.feld, -1, -1, 1, 1);
gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
var hx = HAHN[0] + (DF - D0) * s.s;
gl.enable(gl.BLEND);
gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
gemein(g.h);
gl.uniform1i(g.h.o.hahn, 0);
gl.bindTexture(gl.TEXTURE_2D, g.hahn);
gl.uniform1f(g.h.o.tief, DF);
gl.uniform4f(g.h.o.kasten, HAHN[0], HAHN[1], HAHN[2], HAHN[3]);
gl.uniform1f(g.h.o.korn, fein(4, je));
gl.uniform4f(g.h.o.feld, (hx - links) / je / b * 2 - 1, 1 - (HAHN[1] + HAHN[3] - oben) / je / h * 2, (hx + HAHN[2] - links) / je / b * 2 - 1, 1 - (HAHN[1] - oben) / je / h * 2);
gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function hole(id) {
if (kacheln[id] || !g) { return; }
var gl = g.gl, gross = Math.min(m.emax, 4) * m.p > 2.4 && Math.max(NAH[id].k[2], NAH[id].k[3]) * 4 <= gl.getParameter(gl.MAX_TEXTURE_SIZE) && !(navigator.connection && navigator.connection.saveData);
var name = 'data-nah-' + id + '-' + (gross ? 4 : 2) + (/\.avif/.test(foto.currentSrc) ? '-avif' : '');
var k = kacheln[id] = { id: id, k: NAH[id].k, korn: gross ? 4 : 2, t: null, da: false };
laden(el.getAttribute(name)).then(function (i) {
if (tot || !g || kacheln[id] !== k) { return; }
k.bild = i;
if (steht === id) { steht = ''; starte(id); } else if (modus === id) { lege(id); weiter(); }
}, function () {
delete kacheln[id];
if (steht === id && !tot) { steht = ''; starte(id); }
});
}
function lege(id) {
var k = kacheln[id];
if (!k || !k.bild || !g || platz.indexOf(k) >= 0) { return; }
var gl = g.gl, i = !platz[0] ? 0 : (!platz[1] ? 1 : 1 - neu);       // voll: der aeltere Platz wird frei
neu = i;
if (platz[i]) { gl.deleteTexture(platz[i].t); platz[i].t = null; }
gl.activeTexture(gl.TEXTURE0);
k.t = textur(gl, k.bild, true);
gl.generateMipmap(gl.TEXTURE_2D);
platz[i] = k;
klar[i].x = klar[i].v = 0;
}
function weiter() { if (!bild && !tot && sichtbar) { bild = w.requestAnimationFrame(takt); } }
function takt(t) {
bild = 0;
if (tot || !m) { return; }
var roh = zuletzt ? t - zuletzt : 16.7, dt = Math.min(0.05, roh / 1000), ruhig = K.ruhig(), i;
if (zuletzt && g) { pruefe(roh); }
zuletzt = t;
if (flug) {
if (!flug.ab) { flug.ab = t; }
var p = ruhig ? 1 : Math.min(1, (t - flug.ab) / 1000 / flug.dauer);
fliege(p);
if (p >= 1) { lande(); }
} else if (wink) {
if (!wink.ab) { wink.ab = t; }
var pw = Math.min(1, (t - wink.ab) / 1000 / WINK), sn = Math.sin(Math.PI * Math.pow(pw, 0.85));
seit.x = wink.weit * sn * sn;
seit.v = 0;
if (pw >= 1) { wink = null; seit.x = 0; }
} else {
if (modus) {
if (ruhig) { ort.x = ortZiel[0]; hoehe.x = ortZiel[1]; ort.v = hoehe.v = 0; } else { feder(ort, ortZiel[0], omega, dt); feder(hoehe, ortZiel[1], omega, dt); }
}
if (ruhig) { seit.x = seitZiel; seit.v = 0; } else { feder(seit, seitZiel, omega, dt); }
}
var blendet = false;
for (i = 0; i < 2; i++) { if (platz[i] && klar[i].x < 1) { klar[i].x = ruhig ? 1 : Math.min(1, klar[i].x + dt / 0.35); blendet = blendet || klar[i].x < 1; } }
var ruht = !flug && !wink && !blendet && (!modus || Math.abs(ort.x - ortZiel[0]) < 0.02 && Math.abs(ort.v) < 0.1 && Math.abs(hoehe.x - ortZiel[1]) < 0.02 && Math.abs(hoehe.v) < 0.1) && Math.abs(seit.x - seitZiel) < 0.02 && Math.abs(seit.v) < 0.1;
if (ruht) { if (zug) { zuletzt = 0; zeichne(); } else { einrasten(); } return; }
zeichne();
weiter();
}
function einrasten() {
zuletzt = 0;
zeiten = [];
if (!flug && !wink) {
if (modus) { ort.x = ortZiel[0]; hoehe.x = ortZiel[1]; }
seit.x = seitZiel;
ort.v = hoehe.v = seit.v = 0;
}
zeichne(true);
if (traege && g && !modus) {                                   // zu langsam fuer die Tiefe: ruhig auf das reine Foto uebergehen
if (Math.abs(seit.x) < 0.3) { ohne(); } else { seitZiel = 0; omega = 4; weiter(); }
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
if (!g || benutzt || zug || modus || flug || K.ruhig() || w.pageYOffset > 40 || d.hidden || !sichtbar || w.performance.now() - geboren > 4000) { return; }
var n = 0, vor = 0;
function zaehl(t) {
if (tot || benutzt || zug || !g || modus || flug) { return; }
if (vor && t - vor > 36) { n = 0; }
vor = t;
if (++n < 5) { w.requestAnimationFrame(zaehl); return; }
if (w.performance.now() - geboren > 4500) { return; }
wink = { ab: 0, weit: m.q * 0.62 };
seitZiel = 0;
warte(function () { if (wink) { wink = null; seit.x = seitZiel = 0; einrasten(); } }, WINK * 1000 + 250);
weiter();
}
w.requestAnimationFrame(zaehl);
}
function ohne() {                                                // Flaeche weg, das Foto darunter steht schon richtig
if (!g) { return; }
var alt = g;
wink = flug = null;
g = null;
if (modus) { modus = ''; zeige(); }
seit.x = seitZiel = 0;
kacheln = {};
platz = [null, null];
el.classList.remove('ha-gl', 'ha-lupe');
alt.flaeche.remove();
loese(alt);
}
function loese(o) {
var x = o.gl.getExtension('WEBGL_lose_context');
if (x) { x.loseContext(); }
}
function gehe(id) {
if (!g || !m) { return; }
erstes();
steht = '';
if (id && !(kacheln[id] && kacheln[id].bild)) {
hole(id);
steht = id;
knoepfe.forEach(function (k) { k.setAttribute('aria-pressed', k.getAttribute('data-nah') === id ? 'true' : 'false'); });   // sofort zeigen, dass der Klick angekommen ist
warte(function () { if (steht === id) { steht = ''; starte(id); } }, 600);
return;
}
starte(id);
}
function starte(id) {
if (!g || !m || id === modus && !flug) { return; }
if (flug && flug.id === id) { return; }
var von = sicht(), nach;
wink = null;
if (id) { hole(id); m.nah = nahsicht(id); nach = { cx: m.nah.cx, cy: m.nah.cy, e: m.nah.e, s: 0 }; } else { nach = { cx: m.cx, cy: m.cy, e: m.e, s: 0 }; }
var seite = nach.cx - von.cx, gleich = Math.abs(Math.log(nach.e / von.e)) < 0.2;
flug = { von: von, nach: nach, id: id, ab: 0, dauer: gleich ? FLUG * 0.85 : FLUG, jetzt: von, gleich: gleich,
schwung: (Math.abs(seite) < 30 ? -1 : -Math.sign(seite)) * Math.min(m.q, 55) * 0.5 };
modus = id;
ort.x = ort.v = hoehe.x = hoehe.v = 0;
ortZiel = [0, 0];
seitZiel = 0;
if (id) { lege(id); }
zeige();
weiter();
}
function fliege(p) {
var a = flug.von, b = flug.nach, u = weich(p), bogen = Math.sin(Math.PI * u);
var le = Math.log(a.e) + (Math.log(b.e) - Math.log(a.e)) * u - (flug.gleich ? 0.3 * bogen : 0), e = Math.exp(le), k = u;
if (!flug.gleich) { k = (1 / a.e - 1 / e) / (1 / a.e - 1 / b.e); }
flug.jetzt = { cx: a.cx + (b.cx - a.cx) * k, cy: a.cy + (b.cy - a.cy) * k, e: e, s: a.s * (1 - u) + b.s * u + flug.schwung * bogen };
}
function lande() {
flug = null;
seit.x = seit.v = 0;
seitZiel = 0;
ansage.textContent = modus ? K.qs('[data-nah="' + modus + '"]', el).getAttribute('data-lang') : heim.textContent;
}
function zeige() {
el.classList.toggle('ha-nahsicht', !!modus);
heim.hidden = !modus;
knoepfe.forEach(function (k) { k.setAttribute('aria-pressed', k.getAttribute('data-nah') === modus ? 'true' : 'false'); });
if (!modus) { el.classList.remove('ha-lupe'); }
}
function stelle(e) {
if (!g || modus || flug) { return ''; }
var r = buehne.getBoundingClientRect(), x = m.links + (e.clientX - r.left) / m.e, y = m.oben + (e.clientY - r.top) / m.e, id;
for (id in NAH) { if (x >= NAH[id].feld[0] && y >= NAH[id].feld[1] && x <= NAH[id].feld[2] && y <= NAH[id].feld[3]) { return id; } }
return '';
}
function erstes() {
if (benutzt) { return; }
benutzt = true;
el.classList.add('ha-benutzt');
if (g) { Object.keys(NAH).forEach(hole); }                   // wer das Bild anfasst, will vielleicht naeher heran: Kacheln schon holen
}
function sanft(x, L) {
var a = Math.abs(x), k = L * 0.5;
if (!L) { return 0; }
if (a > L - k) { a = L - k * Math.exp((L - k - a) / k); }
return x < 0 ? -a : a;
}
function zurueck(x, L) {
var a = Math.abs(x), k = L * 0.5;
if (!L) { return 0; }
if (a > L - k) { a = L - k - k * Math.log(Math.max(0.02, (L - a) / k)); }
return x < 0 ? -a : a;
}
function rand(x, grenzen, hin) {
var L = x < 0 ? -grenzen[0] : grenzen[1], a = Math.abs(x), k = Math.min(L, 40);
if (L < 0.5) { return 0; }
if (a > L - k) { a = hin > 0 ? L - k * Math.exp((L - k - a) / k) : L - k - k * Math.log(Math.max(0.02, (L - a) / k)); }
return x < 0 ? -a : a;
}
function hand() {
buehne.addEventListener('pointerdown', function (e) {
if (zug || !m || !g || flug || e.button > 0 || !e.isPrimary) { return; }
zug = { id: e.pointerId, x: e.clientX, y: e.clientY, los: false, maus: e.pointerType !== 'touch', stelle: stelle(e) };
if (wink) { wink = null; seitZiel = seit.x; omega = 5; weiter(); }
}, sig);
w.addEventListener('pointermove', function (e) {
if (!zug || e.pointerId !== zug.id) { return; }
var dx = e.clientX - zug.x, dy = e.clientY - zug.y;
if (!zug.los) {
if (zug.maus ? Math.hypot(dx, dy) < 4 : (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy))) { return; }
zug.los = true;
zug.x = e.clientX;
zug.y = e.clientY;
dx = dy = 0;
zug.q = modus ? m.nah.q : m.q;
zug.s0 = zurueck(seitZiel, zug.q);
zug.o0 = modus ? [rand(ortZiel[0], m.nah.x, -1), rand(ortZiel[1], m.nah.y, -1)] : [0, 0];
el.classList.add('ha-zieht');
erstes();
}
omega = 24;
if (modus) {
var n = m.nah;
ortZiel[0] = rand(zug.o0[0] - dx / n.e, n.x, 1);
if (zug.maus) { ortZiel[1] = rand(zug.o0[1] - dy / n.e, n.y, 1); }
}
seitZiel = sanft(zug.s0 + dx / (m.b * 0.15) * zug.q * 0.5, zug.q);
weiter();
}, sig);
function los(e) {
if (!zug || e.pointerId !== zug.id) { return; }
var z = zug;
zug = null;
el.classList.remove('ha-zieht');
omega = 5.2;
if (!z.los && e.type === 'pointerup' && z.stelle && z.stelle === stelle(e)) { gehe(z.stelle); }
weiter();
}
w.addEventListener('pointerup', los, sig);
w.addEventListener('pointercancel', los, sig);
buehne.addEventListener('dragstart', function (e) { e.preventDefault(); }, sig);
buehne.addEventListener('pointermove', function (e) {
if (e.pointerType !== 'mouse' || zug) { return; }
var s = stelle(e);
el.classList.toggle('ha-lupe', !!s);
if (s) { hole(s); }
}, sig);
buehne.addEventListener('pointerleave', function () { el.classList.remove('ha-lupe'); }, sig);
knoepfe.forEach(function (k) {
var id = k.getAttribute('data-nah');
k.addEventListener('click', function () { gehe(modus === id && !flug ? '' : id); }, sig);
k.addEventListener('pointerenter', function () { hole(id); }, sig);
k.addEventListener('focus', function () { hole(id); }, sig);
});
heim.addEventListener('click', function () {
var k = K.qs('[data-nah="' + modus + '"]', el);
gehe('');
if (k && d.activeElement === heim) { k.focus({ preventScroll: true }); }
}, sig);
d.addEventListener('keydown', function (e) {
if (!g || e.altKey || e.ctrlKey || e.metaKey) { return; }
if (e.key === 'Escape' && modus && sichtbar) {
var k = K.qs('[data-nah="' + modus + '"]', el), innen = el.contains(d.activeElement);
gehe('');
if (innen && k) { k.focus({ preventScroll: true }); }
return;
}
if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !el.contains(d.activeElement) || flug) { return; }
var r = e.key === 'ArrowLeft' ? 1 : -1;
e.preventDefault();
erstes();
omega = 6;
var q = modus ? m.nah.q : m.q;
if (modus) { ortZiel[0] = K.grenze(ortZiel[0] - r * 40, m.nah.x[0], m.nah.x[1]); }
seitZiel = K.grenze(seitZiel + r * q * 0.5, -q, q);
weiter();
}, sig);
}
function schwach() {
if (navigator.deviceMemory && navigator.deviceMemory < 2) { return true; }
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
if (schwach()) { return; }
return Promise.all([laden(el.getAttribute('data-tiefe')), laden(el.getAttribute('data-hahn')), laden(el.getAttribute('data-dahinter')), laden(foto.currentSrc)]).then(function (t) {
if (tot) { return; }
if (!richteEin(t[0], t[1], t[2], t[3])) { throw new Error('WebGL'); }
miss();
zeichne(true);
el.classList.add('ha-gl');
if (m.q > 6) { el.classList.add('ha-hinweis'); }
weiter();
warte(winke, 300);
});
}).catch(function (f) {
if (tot) { return; }
if (w.console && f && f.message) { console.warn('Hero A ohne WebGL:', f.message); }
ohne();
});
}
var geboren = w.performance.now();
miss();
hand();
anlauf();
var mass = new ResizeObserver(function () {
if (tot) { return; }
miss();
if (flug) { flug = null; seit.x = 0; }
if (modus) { m.nah = nahsicht(modus); ortZiel = [K.grenze(ortZiel[0], m.nah.x[0], m.nah.x[1]), K.grenze(ortZiel[1], m.nah.y[0], m.nah.y[1])]; ort.x = ortZiel[0]; hoehe.x = ortZiel[1]; }
seitZiel = modus ? 0 : K.grenze(seitZiel, -m.q, m.q);
seit.x = seitZiel;
zeichne(true);
weiter();
});
mass.observe(el);
mass.observe(buehne);
foto.addEventListener('load', function () {
if (!g || foto.currentSrc === g.quelle) { return; }
ohne();
benutzt = true;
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
wecker.forEach(function (n) { w.clearTimeout(n); });
if (bild) { w.cancelAnimationFrame(bild); }
el.classList.remove('ha-gl', 'ha-lupe', 'ha-nahsicht', 'ha-zieht', 'ha-hinweis', 'ha-benutzt');
heim.hidden = true;
if (g) { g.flaeche.remove(); loese(g); g.flaeche.width = g.flaeche.height = 1; g = null; }
},
gehe: gehe,
stand: function () {
var s = m ? sicht() : {};
return { gl: !!g, stufe: stufe, modus: modus, flug: !!flug, auftakt: !!wink, laeuft: !!bild, seit: s.s, ziel: seitZiel, q: m && m.q, e: s.e, cx: s.cx, cy: s.cy, heim: m && { e: m.e, links: m.links, oben: m.oben, b: m.b, h: m.h, emax: m.emax },
nah: m && m.nah, ort: [ort.x, hoehe.x], foto: foto.currentSrc.split('/').pop().split('?')[0], fotoK: g && g.foto.k,
kacheln: platz.map(function (k, i) { return k ? k.id + '-' + k.korn + ':' + klar[i].x.toFixed(2) : ''; }), flaeche: g ? [g.flaeche.width, g.flaeche.height] : null };
}
};
}
K.hero.melde('a', {
start: function (el, info) { jetzt = baue(el, info); K.hero.a = jetzt.stand; K.hero.aGehe = jetzt.gehe; },
stop: function () { if (jetzt) { jetzt.stop(); jetzt = null; K.hero.a = null; K.hero.aGehe = null; } }
});
})(window, document);
