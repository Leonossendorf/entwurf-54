(function (w, d) {
'use strict';
var K = w.Krumme, jetzt = null;
var AUTO = 0.6;                                                  // Anteil des groessten Seitblicks, den der Lauf von selbst nutzt
var ZU = 620, AUF = 900;                                         // Fronten schliessen und oeffnen (ms)
var ECK = '#version 300 es\nuniform vec4 feld;void main(){vec2 k=vec2(gl_VertexID&1,gl_VertexID>>1);gl_Position=vec4(mix(feld.xy,feld.zw,k),0.,1.);}';
var GEMEIN = '#version 300 es\nprecision highp float;precision highp int;\nuniform vec4 blick;uniform float seit;uniform vec2 korn;out vec4 aus;\n';
var FOTO = GEMEIN + 'uniform sampler2D foto,karte,linie;uniform vec2 G,kk;uniform float mitLinie;\n' +
'vec2 linbei(float x){x=clamp(x,0.,G.x-1.);int i=int(x);return mix(texelFetch(linie,ivec2(i,0),0).rg,texelFetch(linie,ivec2(i+1,0),0).rg,fract(x));}\n' +
'vec3 hol(vec2 q){return textureLod(foto,q/G,korn.y).rgb;}\n' +
'float vorn(vec2 q){if(mitLinie<.5)return 1.;vec2 l=linbei(q.x);return clamp(max(l.x-q.y,q.y-l.y)/blick.z+.5,0.,1.);}\n' +
'void main(){vec2 p=vec2(blick.x+gl_FragCoord.x*blick.z,blick.y+(blick.w-gl_FragCoord.y)*blick.z),q=p,h=p;\n' +
'for(int i=0;i<4;i++){q.x=p.x-(textureLod(karte,q/G,0.).r*kk.x+kk.y)*seit;}\n' +
'float v=vorn(q);if(v<1.){for(int i=0;i<4;i++){h.x=p.x-(textureLod(karte,h/G,0.).b*kk.x+kk.y)*seit;}}\n' +
'vec3 c=vec3(0.);if(v>0.)c+=hol(q)*v;if(v<1.)c+=hol(h)*(1.-v);aus=vec4(c,1.);}';
var TEIL = GEMEIN + 'uniform sampler2D atlas;uniform vec4 kasten,uvk,offen;uniform vec3 e1,e2;uniform float zwei,nul;uniform vec2 rein;\n' +
'void main(){vec2 p=vec2(blick.x+gl_FragCoord.x*blick.z,blick.y+(blick.w-gl_FragCoord.y)*blick.z),q=p;\n' +
'for(int i=0;i<3;i++){float t=e1.x+e1.y*q.x+e1.z*q.y;if(zwei>.5)t=min(t,e2.x+e2.y*q.x+e2.z*q.y);q.x=p.x-(t-nul)*seit;}\n' +
'vec2 r=(q-kasten.xy)/kasten.zw;\n' +
'if((r.x<0.&&offen.x<.5)||(r.y<0.&&offen.y<.5)||(r.x>1.&&offen.z<.5)||(r.y>1.&&offen.w<.5))discard;\n' +
'aus=textureLod(atlas,uvk.xy+clamp(r,rein,1.-rein)*uvk.zw,korn.y);}';
function schichtShader(sc) {
var P = sc.becken.p, T = sc.becken.d;
function kante(i) {
var a = [P[2 * i], P[2 * i + 1]], b = [P[(2 * i + 2) % 8], P[(2 * i + 3) % 8]], g = [P[(2 * i + 4) % 8], P[(2 * i + 5) % 8]];
var l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
if (nx * (g[0] - a[0]) + ny * (g[1] - a[1]) > 0) { nx = -nx; ny = -ny; }
return 'vec3(' + nx.toFixed(6) + ',' + ny.toFixed(6) + ',' + (nx * a[0] + ny * a[1]).toFixed(4) + ')';
}
return GEMEIN + 'uniform sampler2D foto,tiefe,maske,fuell;uniform vec2 G;uniform int schicht;uniform float nul,mk;\n' +
'const vec3 E[4]=vec3[4](' + [0, 1, 2, 3].map(kante).join(',') + ');\n' +
'vec3 hol(vec2 q){return textureLod(foto,q/G,korn.y).rgb;}\n' +
'float tief(vec2 q){return textureLod(tiefe,vec2((clamp(q.x,1.,G.x-1.)/G.x+float(schicht))*.25,q.y/G.y),0.).r;}\n' +
'float boden(float x){return x<' + P[2].toFixed(1) + '?mix(' + T[0] + ',' + T[1] + ',clamp((x-' + P[0].toFixed(1) + ')/' + (P[2] - P[0]).toFixed(1) + ',0.,1.)):mix(' + T[1] + ',' + T[2] + ',clamp((x-' + P[2].toFixed(1) + ')/' + (P[4] - P[2]).toFixed(1) + ',0.,1.));}\n' +
'void main(){vec2 p=vec2(blick.x+gl_FragCoord.x*blick.z,blick.y+(blick.w-gl_FragCoord.y)*blick.z),q=p;\n' +
'for(int i=0;i<5;i++){q.x=p.x-(tief(q)-nul)*seit;}\n' +
'float a=1.;vec4 f=textureLod(fuell,q/G,mk);vec3 m=textureLod(maske,q/G,mk).rgb;\n' +
'if(schicht>0){a=schicht==1?m.r:(schicht==2?m.g:m.b);if(a<.003)discard;}\n' +
'vec3 c=hol(q);if(schicht==0)c=c*(1.-f.a)+f.rgb;\n' +
'if(schicht==2){float inn=1e9;for(int i=0;i<4;i++)inn=min(inn,E[i].z-dot(E[i].xy,q));float bk=clamp((inn-.4)/blick.z+.5,0.,1.);\n' +
'if(bk>0.){vec2 b=p;for(int i=0;i<4;i++){b.x=p.x-(boden(b.x)-nul)*seit;}\n' +
'for(int i=3;i>1;i--){float sd=dot(E[i].xy,b)-E[i].z+2.5;if(sd>0.)b-=2.*sd*E[i].xy;}c=mix(c,hol(b),bk);}}\n' +
'aus=vec4(c*a,a);}';
}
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
function weichEnde(x) { return x / Math.pow(1 + Math.pow(Math.abs(x), 4), 0.25); }       // laeuft sanft gegen 1
function baue(el, info) {
var ab = new AbortController(), sig = { signal: ab.signal }, tot = false, wecker = [], geboren = w.performance.now();
var buehne = K.qs('.hd-buehne', el), figs = K.qsa('.hd-kueche', el), namen = K.qsa('.hd-name', el), striche = K.qsa('.hd-lauf button', el);
var standEl = K.qs('[data-hd-stand]', el), zahlEl = K.qs('[data-hd-zahl]', el), sagEl = K.qs('[data-hd-sag]', el), pauseKnopf = K.qs('[data-hd-pause]', el);
var KU = JSON.parse(el.getAttribute('data-kuechen')), DATEI = JSON.parse(el.getAttribute('data-dateien')), TXT = JSON.parse(el.getAttribute('data-stand'));
var DAUER = (parseFloat(el.getAttribute('data-dauer')) || 8) * 1000, N = KU.length, HOCH = '(max-aspect-ratio: 1/1)';
var ruhig = !!info.ruhig, nr = 0, modus = ruhig ? 'halt' : 'lauf', benutzt = false, sichtbar = true, wechselt = false, vorgemerkt = null, offen = !el.hasAttribute('data-hd-zu');
var G = null, glAus = false, szenen = KU.map(function () { return { zustand: 'neu' }; }), tief = false;
var m = null, bild = 0, zuletzt = 0, zeiten = [], lahm = 0;
var s = { x: 0, v: 0 }, ziel = 0, omega = 4, kraft = { x: 1, v: 0 }, zug = null;   // s: Seitblick von -1 bis 1
var lauf = 0, fahrt = 0, richtung = 1, von = -AUTO, nach = AUTO;                                             // lauf: Zeit dieser Kueche (ms), fahrt: Zeit der Kamerafahrt
var wink = d.createElement('span');
wink.className = 'hd-wink';
standEl.parentNode.appendChild(wink);
function warte(fn, ms) { var n = w.setTimeout(function () { if (!tot) { fn(); } }, ms); wecker.push(n); return n; }
function foto(i) { return K.qs('.hd-foto', figs[i]); }
function merk(k, v) { try { w.sessionStorage.setItem(k, v); } catch (e) {} }
function miss() {
var r = buehne.getBoundingClientRect(), p = w.devicePixelRatio || 1, k = KU[nr], B = k.mass[0], H = k.mass[1];
var hoch = w.matchMedia(HOCH).matches, bl = hoch ? k.blick_hoch : k.blick, rand = r.width * 0.015, bb = r.width + 2 * rand;
var e = Math.max(bb / B, r.height / H);
function ganz(v) { return Math.round(v * p) / p; }
var x0 = ganz(-rand + (bb - B * e) * bl[0]), y0 = ganz((r.height - H * e) * bl[1]), x1 = ganz(x0 + B * e), y1 = ganz(y0 + H * e);
e = (x1 - x0) / B;
m = { b: r.width, h: r.height, e: e, B: B, H: H, links: -x0 / e, oben: -y0 / ((y1 - y0) / H), ey: (y1 - y0) / H };
var f = foto(nr).style;
f.left = x0 + 'px'; f.top = y0 + 'px'; f.width = (x1 - x0) + 'px'; f.height = (y1 - y0) + 'px';
var t = k.tiefe;
m.weg = t ? Math.min(t.weg, Math.max(0, Math.min(m.links, B - m.links - m.b / e) - 0.5) / (t.amp || 1)) : 0;
}
function programm(gl, frag) {
var p = gl.createProgram();
[[gl.VERTEX_SHADER, ECK], [gl.FRAGMENT_SHADER, frag]].forEach(function (t) {
var sh = gl.createShader(t[0]);
gl.shaderSource(sh, t[1]);
gl.compileShader(sh);
gl.attachShader(p, sh);
});
gl.linkProgram(p);
if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { throw new Error('Shader: ' + gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(function (x) { return gl.getShaderInfoLog(x); }).join(' ')); }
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
function richteGL() {
var flaeche = d.createElement('canvas');
flaeche.setAttribute('aria-hidden', 'true');
var gl = flaeche.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
if (!gl) { return false; }
var o = { gl: gl, flaeche: flaeche, f: programm(gl, FOTO), t: programm(gl, TEIL), max: gl.getParameter(gl.MAX_TEXTURE_SIZE) };
gl.bindVertexArray(gl.createVertexArray());
o.leer = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, o.leer);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, 2, 1, 0, gl.RG, gl.FLOAT, new Float32Array(4));
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
flaeche.addEventListener('webglcontextlost', function (ev) { ev.preventDefault(); ohneGL(); }, sig);
K.qs('.hd-tueren', el).before(flaeche);
G = o;
return true;
}
function linien(gl, k) {
var B = k.mass[0], a = new Float32Array(2 * (B + 1));
k.tiefe.linien.forEach(function (l, n) {
for (var x = 0, i = 0; x <= B; x++) {
while (i < l.length - 4 && l[i + 2] < x) { i += 2; }
a[2 * x + n] = l[i + 1] + (l[i + 3] - l[i + 1]) * K.grenze((x - l[i]) / (l[i + 2] - l[i]), 0, 1);
}
});
var t = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, t);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, B + 1, 1, 0, gl.RG, gl.FLOAT, a);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
return t;
}
function tiefen(gl, karte) {
var c = d.createElement('canvas'), b = karte.naturalWidth, h = karte.naturalHeight;
c.width = b;
c.height = h;
var zz = c.getContext('2d', { willReadFrequently: true });
zz.drawImage(karte, 0, 0);
var roh = zz.getImageData(0, 0, b, h).data, a = new Float32Array(b * h);
for (var i = 0, j = 0; i < a.length; i++, j += 4) { a[i] = (roh[j] * 256 + roh[j + 1]) / 65535 * 1.2; }
c.width = c.height = 0;
var t = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, t);
gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, b, h, 0, gl.RED, gl.FLOAT, a);
gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
return t;
}
function flaechig(gl, bild, halb, breite) {
var q = bild, c = null;
if (halb || bild.naturalWidth > G.max) {
c = d.createElement('canvas');
c.width = bild.naturalWidth >> 1;
c.height = bild.naturalHeight >> 1;
var zz = c.getContext('2d');
zz.imageSmoothingQuality = 'high';
zz.drawImage(bild, 0, 0, c.width, c.height);
q = c;
}
var t = textur(gl, q, true);
gl.generateMipmap(gl.TEXTURE_2D);
var k = (c ? c.width : bild.naturalWidth) / breite;
if (c) { c.width = c.height = 0; }
return { t: t, k: k };
}
function richte(i) {
var z = szenen[i], k = KU[i], t = k.tiefe, gl = G.gl, q = z.bilder;
if (z.zustand === 'da') { return true; }
if (z.zustand !== 'geholt' || !G) { return false; }
try {
if (q.foto.naturalWidth > G.max || q.foto.naturalHeight > G.max) { throw new Error('Foto zu gross'); }
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
z.foto = textur(gl, q.foto, true);
z.kf = q.foto.naturalWidth / k.mass[0];
(t.flicken || []).forEach(function (f, n) {                  // Stellen, an denen eine eigene Schicht steht: dort liegt im Foto das Bild dahinter
var kh = q.foto.naturalHeight / k.mass[1], x0 = f.ort[0] * z.kf, y0 = f.ort[1] * kh, x1 = x0 + f.ort[2] * z.kf, y1 = y0 + f.ort[3] * kh, ix = Math.ceil(x0), iy = Math.ceil(y0);
var c = d.createElement('canvas');
c.width = Math.floor(x1) - ix;
c.height = Math.floor(y1) - iy;
var zz = c.getContext('2d');
zz.imageSmoothingQuality = 'high';
zz.drawImage(q.flicken[n], x0 - ix, y0 - iy, x1 - x0, y1 - y0);
gl.texSubImage2D(gl.TEXTURE_2D, 0, ix, iy, gl.RGBA, gl.UNSIGNED_BYTE, c);
c.width = c.height = 0;
});
gl.generateMipmap(gl.TEXTURE_2D);
z.linie = t.linien ? linien(gl, k) : null;
if (t.schichten) {
if (!G.s) { G.s = programm(gl, schichtShader(t.schichten)); }
var halb = Math.max(w.screen.width, w.screen.height) < 1000 || (navigator.deviceMemory && navigator.deviceMemory < 4);
z.karte = tiefen(gl, q.karte);
z.maske = flaechig(gl, q.mehr[0], halb, k.mass[0]);
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
z.fuell = flaechig(gl, q.mehr[1], halb, k.mass[0]);
} else {
gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
z.karte = textur(gl, q.karte, false);
gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
}
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
z.atlas = (t.teile || []).map(function (a, n) {
var x = textur(gl, q.teile[n], true);
gl.generateMipmap(gl.TEXTURE_2D);
return { t: x, b: q.teile[n].naturalWidth, h: q.teile[n].naturalHeight, teile: a.teile, mass: a.mass };
});
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
if (gl.getError()) { throw new Error('WebGL'); }
z.zustand = 'da';
z.bilder = null;
return true;
} catch (f) {
if (w.console) { console.warn('Hero D ohne Tiefe (' + k.id + '):', f.message); }
z.zustand = 'fehlt';
return false;
}
}
function raeume(i) {                                             // Texturen einer Kueche freigeben
var z = szenen[i];
if (z.zustand !== 'da' || !G) { return; }
var gl = G.gl;
[z.foto, z.karte, z.linie, z.maske && z.maske.t, z.fuell && z.fuell.t].concat(z.atlas.map(function (a) { return a.t; })).forEach(function (t) { if (t) { gl.deleteTexture(t); } });
szenen[i] = { zustand: 'neu' };
}
function groesse() {
var dpr = Math.min(w.devicePixelRatio || 1, 3), max = 6.2e6;
dpr = Math.min(dpr, Math.sqrt(max / (m.b * m.h)));
var b = Math.round(m.b * dpr), h = Math.round(m.h * dpr);
if (G.flaeche.width !== b || G.flaeche.height !== h) { G.flaeche.width = b; G.flaeche.height = h; }
}
function zeichne() {
var z = szenen[nr];
if (!G || !m || !tief || z.zustand !== 'da') { return; }
groesse();
var gl = G.gl, k = KU[nr], t = k.tiefe, b = G.flaeche.width, h = G.flaeche.height, je = m.b / b / m.e;
var seit = s.x * kraft.x * m.weg, links = m.links, oben = m.oben, nul = t.null || 0;
function gemein(p, kf) {
gl.useProgram(p.p);
gl.uniform4f(p.o.blick, links, oben, je, h);
gl.uniform1f(p.o.seit, seit);
gl.uniform2f(p.o.korn, kf, Math.max(0, Math.log2(kf * je) - 0.75));
}
gl.viewport(0, 0, b, h);
gl.disable(gl.BLEND);
var sc = t.schichten;
function schicht(i) {
var o = sc.kaesten[i], r = Math.abs(seit) + 3;
gemein(G.s, z.kf);
gl.uniform1i(G.s.o.schicht, i);
var x0 = o ? K.grenze((o[0] - r - links) / je / b * 2 - 1, -1, 1) : -1, x1 = o ? K.grenze((o[2] + r - links) / je / b * 2 - 1, -1, 1) : 1;
var y1 = o ? K.grenze(1 - (o[1] - oben) / je / h * 2, -1, 1) : 1, y0 = o ? K.grenze(1 - (o[3] - oben) / je / h * 2, -1, 1) : -1;
if (x1 <= x0 || y1 <= y0) { return; }
gl.uniform4f(G.s.o.feld, x0, y0, x1, y1);
gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
if (sc) {
gemein(G.s, z.kf);
gl.uniform1i(G.s.o.foto, 0);
gl.uniform1i(G.s.o.tiefe, 1);
gl.uniform1i(G.s.o.maske, 2);
gl.uniform1i(G.s.o.fuell, 3);
gl.uniform2f(G.s.o.G, k.mass[0], k.mass[1]);
gl.uniform1f(G.s.o.nul, nul);
gl.uniform1f(G.s.o.mk, Math.max(0, Math.log2(z.maske.k * je) - 0.75));
gl.activeTexture(gl.TEXTURE3);
gl.bindTexture(gl.TEXTURE_2D, z.fuell.t);
gl.activeTexture(gl.TEXTURE2);
gl.bindTexture(gl.TEXTURE_2D, z.maske.t);
gl.activeTexture(gl.TEXTURE1);
gl.bindTexture(gl.TEXTURE_2D, z.karte);
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, z.foto);
schicht(0);
gl.enable(gl.BLEND);
gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
schicht(1);
schicht(2);
} else {
gemein(G.f, z.kf);
gl.uniform1i(G.f.o.foto, 0);
gl.uniform1i(G.f.o.karte, 1);
gl.uniform1i(G.f.o.linie, 2);
gl.activeTexture(gl.TEXTURE2);
gl.bindTexture(gl.TEXTURE_2D, z.linie || G.leer);
gl.activeTexture(gl.TEXTURE1);
gl.bindTexture(gl.TEXTURE_2D, z.karte);
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, z.foto);
gl.uniform2f(G.f.o.G, k.mass[0], k.mass[1]);
gl.uniform2f(G.f.o.kk, t.mal || 1, (t.plus || 0) - nul);
gl.uniform1f(G.f.o.mitLinie, z.linie ? 1 : 0);
gl.uniform4f(G.f.o.feld, -1, -1, 1, 1);
gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
if (!z.atlas.length && !sc) { return; }
gl.enable(gl.BLEND);
gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
var rand = Math.abs(seit) * (t.amp || 1) + 2 * je;
z.atlas.forEach(function (a) {
var ka = a.mass ? a.b / a.mass[0] : 0;
a.teile.forEach(function (c) {
var o = c.ort, off = c.offen || 0, kf = a.mass ? ka : a.b / o[2];
var x0 = off & 1 ? -1 : K.grenze((o[0] - rand - links) / je / b * 2 - 1, -1, 1), x1 = off & 4 ? 1 : K.grenze((o[0] + o[2] + rand - links) / je / b * 2 - 1, -1, 1);
var y1 = off & 2 ? 1 : K.grenze(1 - (o[1] - oben) / je / h * 2, -1, 1), y0 = off & 8 ? -1 : K.grenze(1 - (o[1] + o[3] - oben) / je / h * 2, -1, 1);
if (x1 <= x0 || y1 <= y0) { return; }
gemein(G.t, kf);
gl.uniform1i(G.t.o.atlas, 0);
gl.bindTexture(gl.TEXTURE_2D, a.t);
gl.uniform4f(G.t.o.kasten, o[0], o[1], o[2], o[3]);
if (c.atlas) { gl.uniform4f(G.t.o.uvk, c.atlas[0] / a.mass[0], c.atlas[1] / a.mass[1], c.atlas[2] / a.mass[0], c.atlas[3] / a.mass[1]); } else { gl.uniform4f(G.t.o.uvk, 0, 0, 1, 1); }
gl.uniform2f(G.t.o.rein, 0.5 / (o[2] * kf), 0.5 / (o[3] * kf));
gl.uniform4f(G.t.o.offen, off & 1, off & 2, off & 4, off & 8);
var e = c.ebenen;
gl.uniform3f(G.t.o.e1, e[0][0], e[0][1], e[0][2]);
gl.uniform3f(G.t.o.e2, e[1] ? e[1][0] : 0, e[1] ? e[1][1] : 0, e[1] ? e[1][2] : 0);
gl.uniform1f(G.t.o.zwei, e[1] ? 1 : 0);
gl.uniform1f(G.t.o.nul, nul);
gl.uniform4f(G.t.o.feld, x0, y0, x1, y1);
gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
});
});
if (sc) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, z.foto); schicht(3); }
}
function loese(o) {
var x = o.gl.getExtension('WEBGL_lose_context');
if (x) { x.loseContext(); }
}
function ohneGL() {                                               // Flaeche weg, die Fotos bleiben
if (!G) { return; }
var alt = G;
G = null;
glAus = true;
setzeTief(false);
alt.flaeche.remove();
loese(alt);
holeFoto(nr);
}
function setzeTief(an) {
tief = an;
el.classList.toggle('hd-gl', an);
el.classList.toggle('hd-tief', an && m && m.weg > 1);
zeigStand();
}
function waehle(i) {                                             // kleinste Fassung, die fuer diesen Bildschirm scharf genug ist
var k = KU[i], B = k.mass[0], H = k.mass[1], r = buehne.getBoundingClientRect(), dpr = Math.min(w.devicePixelRatio || 1, 3);
var noetig = Math.max(r.width * 1.03 / B, r.height / H) * B * dpr * 0.94, art = /\.avif/.test(foto(0).currentSrc || '') ? 'avif' : 'webp';
var b = k.breiten.filter(function (x) { return x >= noetig && (!G || x <= G.max); })[0] || k.breiten[k.breiten.length - 1];
if (G && b > G.max) { b = k.breiten[0]; }
return DATEI[k.datei + '-' + b + '.' + art];
}
function holeSzene(i) {
var z = szenen[i], k = KU[i], t = k.tiefe;
if (!t || !G) { return Promise.resolve(false); }
if (z.versprechen) { return z.versprechen; }
var f = foto(i), eigen = !t.basis;
z.zustand = 'laedt';
z.gleich = eigen;                                              // die Flaeche zeigt dieselbe Datei wie das Foto: Uebergabe geht auch bei offenen Fronten
var basis = t.basis ? DATEI[t.basis] : (f.currentSrc && f.complete && f.naturalWidth ? f.currentSrc : waehle(i));
z.versprechen = Promise.all([laden(basis), laden(DATEI[t.karte]),
Promise.all((t.flicken || []).map(function (x) { return laden(DATEI[x.datei]); })),
Promise.all((t.teile || []).map(function (x) { return laden(DATEI[x.datei]); })),
Promise.all(t.schichten ? [laden(DATEI[t.schichten.masken]), laden(DATEI[t.schichten.fuell])] : [])]).then(function (q) {
if (tot || szenen[i] !== z) { return false; }
z.bilder = { foto: q[0], karte: q[1], flicken: q[2], teile: q[3], mehr: q[4] };
z.zustand = 'geholt';
return true;
}, function () { z.zustand = 'fehlt'; return false; });
return z.versprechen;
}
function holeFoto(i) {
var f = foto(i), z = szenen[i];
if (z.fotoDa) { return z.fotoDa; }
K.qsa('[data-srcset]', figs[i]).forEach(function (x) { x.srcset = x.getAttribute('data-srcset'); x.removeAttribute('data-srcset'); });
f.loading = 'eager';
z.fotoDa = new Promise(function (ok) {
function da() { (f.decode ? f.decode() : Promise.resolve()).then(ok, ok); }
if (f.complete && f.naturalWidth) { da(); } else { f.addEventListener('load', da, { once: true, signal: ab.signal }); f.addEventListener('error', ok, { once: true, signal: ab.signal }); }
});
return z.fotoDa;
}
function bereit(i) {
var p = (G && KU[i].tiefe && szenen[i].zustand !== 'fehlt' ? holeSzene(i) : Promise.resolve(false)).then(function (ok) { return ok || holeFoto(i); });
return Promise.race([p, new Promise(function (ok) { warte(ok, 6000); })]);
}
function tueren(zu, ms, dann) {
if (ruhig) { ms = 0; }
if (ms) {
el.removeAttribute('data-hd-hart');
el.style.setProperty('--hd-t', ms + 'ms');
void el.offsetWidth;
} else { el.setAttribute('data-hd-hart', ''); }
if (zu) { el.setAttribute('data-hd-zu', ''); } else { el.removeAttribute('data-hd-zu'); }
offen = !zu;
warte(function () { el.setAttribute('data-hd-hart', ''); if (dann) { dann(); } }, ms ? ms + 70 : 0);
}
function zeige(i, erst) {
var alt = nr;
nr = i;
if (!erst) {
figs[alt].removeAttribute('data-da');
namen[alt].removeAttribute('data-da');
striche[alt].removeAttribute('aria-current');
figs[i].setAttribute('data-da', '');
namen[i].setAttribute('data-da', '');
striche[i].setAttribute('aria-current', 'true');
zahlEl.textContent = i + 1;
sagEl.textContent = 'Küche ' + (i + 1) + ' von ' + N + ': ' + namen[i].textContent.trim();
richtung = -richtung;
}
merk('krumme-hd', i);
lauf = 0;
fahrt = 0;
von = -AUTO * richtung;
nach = AUTO * richtung;
el.style.setProperty('--hd-p', ruhig ? 1 : 0);
miss();
var an = !!G && !lahm && (szenen[i].zustand === 'da' || richte(i));
if (an) { foto(i).style.visibility = szenen[i].gleich ? '' : 'hidden'; } else { foto(i).style.visibility = ''; holeFoto(i); }
s.v = 0;
s.x = ziel = modus === 'lauf' && an ? von : 0;
kraft.x = 1;
kraft.v = 0;
setzeTief(an);
zeichne();
for (var n = 0; n < N; n++) { if (n !== i && n !== (i + 1) % N) { raeume(n); } }
if (!ruhig) { warte(function () { if (nr === i) { bereit((i + 1) % N); } }, 1500); }
}
function wechsle(nach, vonHand) {
nach = (nach + N) % N;
if (vonHand && modus === 'lauf') { setzeModus('halt'); }
if (wechselt) { vorgemerkt = nach; return; }
if (nach === nr) { return; }
wechselt = true;
vorgemerkt = null;
var fertig = bereit(nach);
function auf() {
fertig.then(function () {
if (tot) { return; }
zeige(nach);
w.requestAnimationFrame(function () { w.requestAnimationFrame(function () {
if (tot) { return; }
tueren(false, AUF, ende);
weiter();
}); });
});
}
function ende() {
wechselt = false;
if (vorgemerkt !== null && vorgemerkt !== nr) { wechsle(vorgemerkt); } else { weiter(); }
}
if (ruhig || !offen) { auf(); } else { tueren(true, ZU, auf); }
weiter();
}
function zeigStand() {
el.setAttribute('data-hd-modus', modus);
standEl.textContent = ruhig ? '' : TXT[modus];
wink.textContent = !ruhig && tief && !benutzt && modus === 'lauf' && m && m.weg > 1 ? TXT.wink : '';
pauseKnopf.setAttribute('aria-label', modus === 'lauf' ? 'Anhalten' : 'Weiterlaufen lassen');
}
function setzeModus(x) {
if (ruhig) { x = 'halt'; }
if (x === modus) { return; }
modus = x;
if (x === 'lauf') { omega = 2.2; zuletzt = 0; fahrt = 0; von = tief ? s.x : von; nach = tief ? (s.x > 0 ? -AUTO : AUTO) : nach; }
if (x === 'halt' && !zug) { ziel = s.x + s.v * 0.25; omega = 4; }
zeigStand();
weiter();
}
function weiter() { if (!bild && !tot && sichtbar && !d.hidden) { bild = w.requestAnimationFrame(takt); } }
function fahrtLage() {                                           // Lauf der Kamera: ruhig von einer Seite zur anderen, an beiden Enden weich
var u = K.grenze(fahrt / (DAUER + ZU + 400), 0, 1);
return von + (nach - von) * (0.65 * u + 0.35 * u * u * (3 - 2 * u));
}
function takt(t) {
bild = 0;
if (tot || !m) { return; }
var roh = zuletzt ? t - zuletzt : 16.7, dt = Math.min(0.05, roh / 1000);
if (zuletzt && tief) { pruefe(roh); }
zuletzt = t;
var laeuft = modus === 'lauf' && !ruhig;
if (laeuft) {
fahrt += dt * 1000;
if (offen && !wechselt) {
lauf += dt * 1000;
el.style.setProperty('--hd-p', K.grenze(lauf / DAUER, 0, 1).toFixed(4));
if (lauf >= DAUER) { wechsle(nr + 1); }
}
if (tief) { ziel = fahrtLage(); }
}
if (tief) {
if (ruhig) { s.x = ziel; s.v = 0; } else { feder(s, ziel, zug ? 26 : omega, dt); }
feder(kraft, 1, 5, dt);
zeichne();
}
var ruht = !laeuft && !zug && (!tief || (Math.abs(s.x - ziel) < 0.0015 && Math.abs(s.v) < 0.004 && Math.abs(kraft.x - 1) < 0.003));
if (ruht) { zuletzt = 0; zeiten = []; return; }
weiter();
}
function pruefe(ms) {
if (ms > 400) { return; }
zeiten.push(ms);
if (zeiten.length < 24) { return; }
var mitte = zeiten.slice().sort(function (a, b) { return a - b; })[12];
zeiten = [];
if (mitte > 30) { if (++lahm >= 2) { modusOhneTiefe(); } } else { lahm = 0; }
}
function modusOhneTiefe() {
lahm = 9;
holeFoto(nr).then(function () { if (!tot) { foto(nr).style.visibility = ''; setzeTief(false); ohneGL(); } });
}
function hand() {
buehne.addEventListener('pointerdown', function (e) {
if (zug || !m || !tief || m.weg <= 1 || !offen || e.button > 0 || !e.isPrimary) { return; }
zug = { id: e.pointerId, x: e.clientX, y: e.clientY, start: 0, los: false };
}, sig);
w.addEventListener('pointermove', function (e) {
if (!zug || e.pointerId !== zug.id) { return; }
var dx = e.clientX - zug.x, dy = e.clientY - zug.y;
if (!zug.los) {
if (Math.abs(dx) < (e.pointerType === 'mouse' ? 4 : 8) || Math.abs(dx) < Math.abs(dy)) { return; }
zug.los = true;
zug.x += dx > 0 ? 4 : -4;
dx = e.clientX - zug.x;
zug.start = s.x;
benutzt = true;
el.classList.add('hd-zieht');
setzeModus('hand');
}
ziel = weichEnde(zug.start + dx / Math.max(260, Math.min(m.b * 0.3, 520)));
weiter();
}, sig);
function los(e) {
if (!zug || e.pointerId !== zug.id) { return; }
var war = zug.los;
zug = null;
el.classList.remove('hd-zieht');
if (war) { omega = 5; setzeModus('halt'); }
weiter();
}
w.addEventListener('pointerup', los, sig);
w.addEventListener('pointercancel', los, sig);
buehne.addEventListener('dragstart', function (e) { e.preventDefault(); }, sig);
}
function tasten() {
pauseKnopf.addEventListener('click', function () { setzeModus(modus === 'lauf' ? 'halt' : 'lauf'); }, sig);
K.qsa('[data-hd-schritt]', el).forEach(function (b) {
b.addEventListener('click', function () { wechsle((vorgemerkt !== null ? vorgemerkt : nr) + (+b.getAttribute('data-hd-schritt')), true); }, sig);
});
striche.forEach(function (b, i) { b.addEventListener('click', function () { wechsle(i, true); }, sig); });
d.addEventListener('keydown', function (e) {
var r = { ArrowLeft: -1, ArrowRight: 1 }[e.key], z = e.target;
if (!r || e.altKey || e.ctrlKey || e.metaKey || !sichtbar || w.pageYOffset > 80) { return; }
if (z && z !== d.body && !el.contains(z)) { return; }
if (z && /^(INPUT|TEXTAREA|SELECT)$/.test(z.tagName)) { return; }
e.preventDefault();
wechsle((vorgemerkt !== null ? vorgemerkt : nr) + r, true);
}, sig);
}
function schwach() {
if (ruhig || (navigator.deviceMemory && navigator.deviceMemory < 2)) { return true; }
var c = d.createElement('canvas'), gl = c.getContext('webgl2'), x, n;
if (!gl) { return true; }
x = gl.getExtension('WEBGL_debug_renderer_info');
n = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
loese({ gl: gl });
return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(n);
}
function uebernimm() {
if (tot || tief || !G || lahm || wechselt || szenen[nr].zustand !== 'geholt' || (offen && !szenen[nr].gleich)) { return; }
if (!richte(nr)) { return; }
miss();
kraft.x = offen ? 0 : 1;
kraft.v = 0;
s.v = 0;
if (offen) { von = 0; fahrt = 0; }
s.x = ziel = modus === 'lauf' ? von : 0;
setzeTief(true);
zeichne();
weiter();
}
function auftakt() {
var gross = el.hasAttribute('data-hd-gross');
function auf() {
w.requestAnimationFrame(function () { w.requestAnimationFrame(function () {
if (tot) { return; }
w.clearTimeout(el.krummeHdUhr);
if (gross) {
el.removeAttribute('data-hd-gross');
warte(function () { tueren(false, AUF, function () { weiter(); }); weiter(); }, 150);
} else { tueren(false, AUF - 100, function () { weiter(); }); weiter(); }
merk('krumme-hd-war', '1');
}); });
}
warte(auf, gross ? Math.max(0, 450 - (w.performance.now() - geboren)) : 0);
}
function anlauf() {
var zurueck = false, start = 0;
try {
var nav = w.performance.getEntriesByType('navigation')[0], zz = JSON.parse(w.sessionStorage.getItem('krumme-zurueck'));
zurueck = (nav && nav.type === 'back_forward') || (zz && Date.now() - zz.t < 6000);
if (zurueck && info.erstes) { start = K.grenze(+w.sessionStorage.getItem('krumme-hd') || 0, 0, N - 1); }
} catch (e) {}
var kann = !schwach();
if (kann) { try { kann = richteGL(); } catch (f) { kann = false; if (w.console) { console.warn('Hero D ohne WebGL:', f.message); } } }
if (!kann) { glAus = true; }
if (kann && KU[0].tiefe) { var t0 = KU[0].tiefe; [t0.karte].concat((t0.flicken || []).concat(t0.teile || []).map(function (x) { return x.datei; })).forEach(function (n) { laden(DATEI[n]).catch(function () {}); }); }
zeige(0, true);
zeigStand();
if (start) {                                                   // zurueck von einer Projektseite: dieselbe Kueche wie vorhin, ohne Auftakt
tueren(true, 0);
bereit(start).then(function () {
if (tot) { return; }
zeige(start);
w.requestAnimationFrame(function () { w.requestAnimationFrame(function () { if (!tot) { tueren(false, AUF - 150, weiter); weiter(); } }); });
});
return;
}
holeFoto(0).then(function () {
if (tot) { return; }
miss();
var los = false;
function oeffne() {
if (los || tot) { return; }
los = true;
if (!offen) { uebernimm(); auftakt(); } else { weiter(); }
}
if (kann && KU[0].tiefe) {
holeSzene(0).then(function () { if (!tot) { if (los) { uebernimm(); } else { oeffne(); } } });
warte(oeffne, 900);                                        // laenger warten die Fronten nicht auf die Flaeche
} else { oeffne(); }
});
}
hand();
tasten();
miss();
anlauf();
var mass = new ResizeObserver(function () {
if (tot) { return; }
miss();
el.classList.toggle('hd-tief', tief && m.weg > 1);
zeichne();
weiter();
});
mass.observe(buehne);
var seher = new IntersectionObserver(function (e) {
sichtbar = e[e.length - 1].intersectionRatio > 0.3;
if (sichtbar) { zuletzt = 0; weiter(); }
}, { threshold: [0, 0.3, 0.6] });
seher.observe(el);
d.addEventListener('visibilitychange', function () { if (!d.hidden) { zuletzt = 0; weiter(); } }, sig);
return {
stop: function () {
tot = true;
ab.abort();
mass.disconnect();
seher.disconnect();
wecker.forEach(function (n) { w.clearTimeout(n); });
w.clearTimeout(el.krummeHdUhr);
if (bild) { w.cancelAnimationFrame(bild); }
if (G) { loese(G); G.flaeche.width = G.flaeche.height = 1; G = null; }
},
stand: function () {
return { nr: nr, modus: modus, tief: tief, gl: !!G, glAus: glAus, offen: offen, wechselt: wechselt, s: s.x, ziel: ziel, kraft: kraft.x, weg: m && m.weg, lauf: lauf, lahm: lahm,
laeuft: !!bild, szenen: szenen.map(function (z) { return z.zustand; }), m: m };
},
probe: function (x) { setzeModus('halt'); benutzt = true; s.x = ziel = x; s.v = 0; kraft.x = 1; zeichne(); zeigStand(); },
gehe: function (i) { wechsle(i, true); },
modus: setzeModus
};
}
K.hero.melde('d', {
start: function (el, info) { jetzt = baue(el, info); K.hero.d = jetzt; },
stop: function () { if (jetzt) { jetzt.stop(); jetzt = null; K.hero.d = null; } }
});
})(window, document);
