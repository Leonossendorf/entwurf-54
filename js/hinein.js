/* hinein.js – "Hineingehen": Kamerafahrt in ein Foto.
   Bauart: Flaechenmodell mit Kamera-Projektion. Die Szene ist je Foto von Hand als Modell aus ebenen Flaechen gebaut
   (params.json), das Foto wird darauf projiziert. Dazu eine wandernde Schaerfe (Unschaerfekreis je Bildpunkt aus der
   echten Entfernung) und Scharfstellen per Tipp.
   Eigener Code, keine fremden Bibliotheken. WebGL2, Ausweg WebGL1. Gezeichnet wird nur, wenn sich etwas aendert.

     var h = Hinein.create(canvas, {basis: 'hinein/<id>/', blick: [0.5, 0.5]});
     h.ready               Promise; erfuellt, sobald gezeichnet werden kann (abgelehnt ohne WebGL oder bei Ladefehler)
     h.setProgress(p)      0 bis 1. Bei 0 zeigt die Flaeche genau das Foto ("cover" mit Blickpunkt)
     h.setPointer(x, y)    je -1 bis 1; wirkt bei p = 0 nicht
     h.setFocus(x, y)      Punkt der Flaeche (0 bis 1 von links / von oben): Die Schaerfe zieht dorthin. setFocus() ohne Angabe: zurueck
     h.resize()            nach Groessenaenderung der Flaeche
     h.destroy()
     h.info()              Zahlen fuer die Pruefung

   Weitere Angaben in opt (alle freiwillig):
     blick      [x, y] wie object-position (Vorgabe aus params.json)
     bildmass   [breite, hoehe] des <img>, das an derselben Stelle steht. Fehlt es, wird das <img> neben der Flaeche gefragt.
                Daraus folgt, welchen Ausschnitt des Fotos das <img> zeigt (Hochformat-Fassung am Handy).
     feld       [x0, y0, x1, y1] dieser Ausschnitt direkt, in Bildpunkten des Originalfotos (geht vor bildmass)
     variante   'rechner' oder 'handy' erzwingen;  guete  0 (beste) bis 3 erzwingen;  maxDpr  (Vorgabe 2) */
(function (root) {
  'use strict';

  var TAPS = [24, 12, 0, 0];            // Abtastpunkte der Unschaerfe je Guetestufe
  var SKALA = [1, 1, 1, 0.7];           // Aufloesung der Flaeche je Guetestufe
  var GOLD = 2.39996323;

  function vertexQuelle(gl2) {
    return (gl2 ? '#version 300 es\n#define attribute in\n#define varying out\n' : '') + [
      'attribute vec3 aP;',
      'uniform vec4 uA; uniform vec3 uC; uniform float uNah;',
      'varying vec3 vX;',
      'void main(){',
      '  vX = aP; vec3 q = aP - uC;',
      '  gl_Position = vec4(uA.x*q.x + uA.z*q.z, uA.y*q.y + uA.w*q.z, q.z - 2.0*uNah, q.z);',
      '}'].join('\n');
  }

  // art: 0 = deckend (Schale), 1 = mit Deckung (Teile aus dem Atlas, vormultipliziert)
  function fragmentQuelle(gl2, taps, art, grad) {
    var kopf;
    if (gl2) kopf = '#version 300 es\nprecision highp float;\n#define varying in\n#define T(u,a,b) textureGrad(uT,u,a,b)\n#define AUS oF\nout vec4 oF;\n';
    else if (grad) kopf = '#extension GL_OES_standard_derivatives : enable\n#extension GL_EXT_shader_texture_lod : enable\nprecision highp float;\n#define T(u,a,b) texture2DGradEXT(uT,u,a,b)\n#define AUS gl_FragColor\n';
    else kopf = 'precision highp float;\n#define T(u,a,b) texture2D(uT,u)\n#define AUS gl_FragColor\n#define OHNE_ABL\n';
    return kopf + '#define TAPS ' + taps + '\n#define ART ' + art + '\n' + [
      'varying vec3 vX;',
      'uniform sampler2D uT;',
      'uniform vec3 uK;',        // Brennweite, Fluchtpunkt x, y (Bildpunkte des Originals)
      'uniform vec4 uUv;',       // Bildpunkt -> Texturort: uv = sp*uUv.xy + uUv.zw
      'uniform vec4 uUvG;',      // Grenzen des Texturorts
      'uniform vec4 uFeld;',     // ausserhalb dieses Rechtecks (Bildpunkte) ist ein Teil durchsichtig
      'uniform vec4 uF;',        // Staerke der Unschaerfe, 1/Schaerfeebene, Schaerfezone, groesster Kreis (Flaechenpunkte)
      'uniform vec2 uZ;',        // Kamera z, Schaerfe der Abtastung im Ruhezustand
      'vec4 probe(vec2 q, vec2 gx, vec2 gy){',
      '  vec4 c = T(clamp(q*uUv.xy + uUv.zw, uUvG.xy, uUvG.zw), gx, gy);',
      '#if ART == 1',
      '  vec2 e = step(uFeld.xy, q)*step(q, uFeld.zw); c *= e.x*e.y;',
      '#endif',
      '  return c;',
      '}',
      'void main(){',
      '  vec2 sp = uK.x*vX.xy/vX.z + uK.yz;',
      '#ifdef OHNE_ABL',
      '  vec4 col = probe(sp, vec2(0.), vec2(0.));',
      '#else',
      '  vec2 dx = dFdx(sp), dy = dFdy(sp);',
      '  vec2 gx = dx*uUv.xy, gy = dy*uUv.xy;',
      '  vec4 col;',
      '#if TAPS > 0',
      '  float zc = max(vX.z - uZ.x, 1e-3);',
      '  float R = min(uF.w, uF.x*max(0.0, abs(uF.y - 1.0/zc) - uF.z));',
      '  if (R > 0.3) {',
      '    float g = max(uZ.y, R*' + (taps >= 20 ? '0.5' : '0.68') + ');',
      '    vec2 hx = gx*g, hy = gy*g;',
      '    vec4 acc = vec4(0.);',
      '    vec2 w = vec2(1., 0.);',
      '    const mat2 D = mat2(' + Math.cos(GOLD).toFixed(8) + ', ' + Math.sin(GOLD).toFixed(8) + ', ' + (-Math.sin(GOLD)).toFixed(8) + ', ' + Math.cos(GOLD).toFixed(8) + ');',
      '    for (int i = 0; i < TAPS; i++) {',
      '      vec2 o = w*(sqrt((float(i) + 0.5)/float(TAPS))*R);',
      '      acc += probe(sp + dx*o.x + dy*o.y, hx, hy);',
      '      w = D*w;',
      '    }',
      '    col = acc/float(TAPS);',
      '  } else',
      '#endif',
      '  col = probe(sp, gx*uZ.y, gy*uZ.y);',
      '#endif',
      '#if ART == 0',
      '  AUS = vec4(col.rgb, 1.);',
      '#else',
      '  AUS = col;',
      '#endif',
      '}'].join('\n');
  }

  function ladeBild(url) {
    return new Promise(function (ok, nein) {
      var im = new Image();
      im.decoding = 'async';
      im.onload = function () {
        if (im.decode) im.decode().then(function () { ok(im); }, function () { ok(im); }); else ok(im);
      };
      im.onerror = function () { nein(new Error('Hinein: Bild fehlt: ' + url)); };
      im.src = url;
    });
  }

  function zweierpotenz(n, max) { var p = 1; while (p < n && p * 2 <= max) p *= 2; return p; }
  function grenze(v, a, b) { return v < a ? a : v > b ? b : v; }
  function weich(a, b, x) { x = grenze((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function jetzt() { return (root.performance && performance.now) ? performance.now() : Date.now(); }

  function create(canvas, opt) {
    opt = opt || {};
    var basis = opt.basis || '';
    if (basis && basis.slice(-1) !== '/') basis += '/';
    var gl = null, gl2 = false, grad = true, P = null, V = null, bilder = null, R = {}, tot = false, raf = 0, verloren = false;
    var Z = {
      p: 0, zx: 0, zy: 0,
      guete: opt.guete == null ? 0 : +opt.guete, gueteFest: opt.guete != null,
      fok: null,            // Scharfstellen per Tipp: {d: Ziel (1/m), von: Start, t0: Zeit, p: Stand der Fahrt beim Tipp, an: 0..1}
      fokLauf: false, ms: 0, bilder: 0, mess: [], feld: null
    };
    var maxDpr = opt.maxDpr || 2, MAXPIXEL = opt.maxPixel || 3.4e6;

    var api = {
      ready: null,
      setProgress: function (p) { p = grenze(+p || 0, 0, 1); if (p !== Z.p) { Z.p = p; bitte(); } },
      setPointer: function (x, y) {
        x = grenze(+x || 0, -1, 1); y = grenze(+y || 0, -1, 1);
        if (x !== Z.zx || y !== Z.zy) { Z.zx = x; Z.zy = y; if (Z.p > 0) bitte(); }
      },
      setFocus: function (x, y) { stelleScharf(x, y); },
      resize: function () { if (!tot && P) { masse(); zeichne(); } },
      render: function () { zeichne(); },
      destroy: zerstoere,
      info: function () {
        return {
          webgl: gl ? (gl2 ? 2 : 1) : 0, guete: Z.guete, taps: TAPS[Z.guete] || 0, variante: V && V.name, ms: Z.ms, bilder: Z.bilder,
          breite: canvas.width, hoehe: canvas.height, messung: Z.mess.slice(), sicht: Z.sicht || null, kamera: Z.kam || null,
          schaerfe: Z.schaerfe || null
        };
      }
    };

    var glOpt = { alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: !!opt.halten, powerPreference: 'high-performance' };
    if (!opt.nurWebgl1) { try { gl = canvas.getContext('webgl2', glOpt); gl2 = !!gl; } catch (e) { gl = null; } }
    if (!gl) { try { gl = canvas.getContext('webgl', glOpt) || canvas.getContext('experimental-webgl', glOpt); } catch (e2) { gl = null; } }
    if (!gl) { api.ready = Promise.reject(new Error('Hinein: kein WebGL')); api.ready.catch(function () { }); return api; }
    var hoch = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!hoch || !hoch.precision) { api.ready = Promise.reject(new Error('Hinein: Grafik zu ungenau')); api.ready.catch(function () { }); return api; }

    function erweiterungen() {
      if (gl2) { grad = true; return; }
      grad = !!(gl.getExtension('OES_standard_derivatives') && gl.getExtension('EXT_shader_texture_lod'));
    }

    function bitte() { if (!raf && !tot && R.bereit) raf = root.requestAnimationFrame(function () { raf = 0; zeichne(); }); }

    /* ---------- Groesse und Ausschnitt ---------- */
    function flaechenMass() {
      var w = canvas.clientWidth, h = canvas.clientHeight, e = canvas.parentNode;
      if ((!w || !h) && e) { w = e.clientWidth; h = e.clientHeight; }     // die Flaeche ist noch ausgeblendet: Mass vom Elternteil
      return [w || 0, h || 0];
    }
    function masse() {
      var m = flaechenMass(); if (!m[0] || !m[1]) return false;
      var dpr = Math.min(root.devicePixelRatio || 1, maxDpr) * (SKALA[Z.guete] || 1);
      if (m[0] * m[1] * dpr * dpr > MAXPIXEL) dpr = Math.sqrt(MAXPIXEL / (m[0] * m[1]));
      var w = Math.max(1, Math.round(m[0] * dpr)), h = Math.max(1, Math.round(m[1] * dpr));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      return true;
    }
    // Welchen Teil des Originalfotos zeigt das <img> an dieser Stelle? (Ganzes Foto oder die Hochformat-Fassung der Seite)
    function fotoFeld() { return opt.feld || V.schnitt || [0, 0, P.bild[0], P.bild[1]]; }
    function blick() { return opt.blick || V.blick || P.blick || [0.5, 0.5]; }
    // Sichtfenster in Bildpunkten des Originals: [x0, y0, Massstab]; wie object-fit: cover mit object-position
    function sicht() {
      var F = fotoFeld(), b = blick(), cw = canvas.width, ch = canvas.height;
      var fw = F[2] - F[0], fh = F[3] - F[1], s = Math.max(cw / fw, ch / fh);
      return [F[0] - (cw - fw * s) * b[0] / s, F[1] - (ch - fh * s) * b[1] / s, s];
    }
    function waehleVariante() {
      var vs = P.varianten, i, name = opt.variante, bm = opt.bildmass, el, m = flaechenMass(), best = vs[0], d = 1e9;
      if (name) { for (i = 0; i < vs.length; i++) if (vs[i].name === name) return vs[i]; }
      if (!bm) { el = canvas.parentNode && canvas.parentNode.querySelector && canvas.parentNode.querySelector('img'); if (el && el.naturalWidth) bm = [el.naturalWidth, el.naturalHeight]; }
      // Die Seite liefert im Hochformat einen eigenen Ausschnitt: die Fassung nehmen, deren Ausschnitt dasselbe Seitenverhaeltnis hat
      var ziel = bm ? bm[0] / bm[1] : (m[0] && m[1] && m[0] / m[1] < 2 / 3 ? 0.75 : P.bild[0] / P.bild[1]);
      for (i = 0; i < vs.length; i++) {
        var sc = vs[i].schnitt, q = Math.abs(Math.log((sc[2] - sc[0]) / (sc[3] - sc[1]) / ziel));
        if (q < d - 1e-6) { d = q; best = vs[i]; }
      }
      return best;
    }

    /* ---------- Grafik aufbauen ---------- */
    function programm(taps, art) {
      var p = gl.createProgram();
      function sh(typ, src) {
        var s = gl.createShader(typ); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { var log = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error('Hinein: Shader: ' + log); }
        gl.attachShader(p, s); return s;
      }
      var a = sh(gl.VERTEX_SHADER, vertexQuelle(gl2)), b = sh(gl.FRAGMENT_SHADER, fragmentQuelle(gl2, grad ? taps : 0, art, grad));
      gl.bindAttribLocation(p, 0, 'aP');
      gl.linkProgram(p);
      gl.deleteShader(a); gl.deleteShader(b);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Hinein: Programm: ' + gl.getProgramInfoLog(p));
      var u = {}, n = ['uA', 'uC', 'uNah', 'uT', 'uK', 'uUv', 'uUvG', 'uFeld', 'uF', 'uZ'];
      for (var i = 0; i < n.length; i++) u[n[i]] = gl.getUniformLocation(p, n[i]);
      return { p: p, u: u };
    }
    function textur(bild, mitDeckung) {
      var t = gl.createTexture(), q = bild, w = bild.naturalWidth || bild.width, h = bild.naturalHeight || bild.height;
      var max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      if (!gl2 || w > max || h > max) {       // aeltere Grafik: Verkleinerungsstufen nur fuer Zweierpotenzen
        var c = document.createElement('canvas');
        c.width = gl2 ? Math.min(w, max) : zweierpotenz(w, Math.min(max, 4096)); c.height = gl2 ? Math.min(h, max) : zweierpotenz(h, Math.min(max, 4096));
        var k = c.getContext('2d'); k.imageSmoothingQuality = 'high'; k.drawImage(bild, 0, 0, c.width, c.height); q = c;
      }
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!mitDeckung);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      var f = mitDeckung ? gl.RGBA : gl.RGB;
      gl.texImage2D(gl.TEXTURE_2D, 0, f, f, gl.UNSIGNED_BYTE, q);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      var an = gl.getExtension('EXT_texture_filter_anisotropic');
      if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      return t;
    }
    function baue() {
      erweiterungen();
      R = { prog: {} };
      R.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, R.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(P.ecken), gl.STATIC_DRAW);
      R.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, R.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(P.dreiecke), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
      R.tex = [textur(bilder[0], false), bilder[1] ? textur(bilder[1], true) : null];
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.activeTexture(gl.TEXTURE0);
      R.bereit = true;
    }
    function prog(art) {
      var k = Z.guete + '_' + art;
      if (!R.prog[k]) R.prog[k] = programm(TAPS[Z.guete] || 0, art);
      return R.prog[k];
    }
    function raeume() {
      try {
        for (var k in R.prog) gl.deleteProgram(R.prog[k].p);
        if (R.tex) R.tex.forEach(function (t) { if (t) gl.deleteTexture(t); });
        if (R.vb) gl.deleteBuffer(R.vb); if (R.ib) gl.deleteBuffer(R.ib);
      } catch (e) { }
      R = {};
    }
    function weg(e) { e.preventDefault(); verloren = true; if (raf) { root.cancelAnimationFrame(raf); raf = 0; } R = {}; }
    function wieder() { if (tot || !P || !bilder) return; try { verloren = false; baue(); zeichne(); } catch (e) { } }
    canvas.addEventListener('webglcontextlost', weg, false);
    canvas.addEventListener('webglcontextrestored', wieder, false);

    /* ---------- Kamera ---------- */
    // Stand der Kamera fuer Fahrt p und Zeiger. Liefert {c: Ort, vx, vy: Bildversatz, zf: Schaerfeebene, st: Staerke}
    function kamera(S) {
      var F = P.fahrt, p = Z.p, K = P.kamera, B = P.bild, i;
      var c = [F.weg[0] * p, F.weg[1] * p, F.weg[2] * p];
      if (F.bogen) { var bg = Math.sin(Math.PI * p); c[0] += F.bogen[0] * bg; c[1] += F.bogen[1] * bg; }
      var zt = F.ziel[2] - c[2];                                 // Abstand zum Ziel
      // Die Fahrt haelt das Ziel an seinem Ort im Bild, wenn "halten" gesetzt ist (Versatz statt Drehung: keine stuerzenden Linien)
      var vx = 0, vy = 0;
      if (F.halten) { vx = K.f * c[0] / zt * F.halten; vy = K.f * c[1] / zt * F.halten; }
      // Zeiger: kleiner seitlicher Versatz der Kamera. Er waechst mit der Fahrt und nur so weit, dass nie ein Bildrand hereinkommt.
      var Zg = P.zeiger, kz = weich(0, Zg.ab || 0.12, p), cz = c[2], x0 = S[0], y0 = S[1], x1 = S[0] + canvas.width / S[2], y1 = S[1] + canvas.height / S[2], Fd = V.feld, Rd = V.rand || P.rand;
      function spiel(vp, rand0, rand1, s0, s1, zr0, zr1, c0, v0) {
        // groesster Versatz nach links/oben (negativ) und rechts/unten (positiv), bei dem der Fotorand ausserhalb bleibt
        var a0 = 1 / Math.max(zr0 - cz, 1e-3) - 1 / zt, a1 = 1 / Math.max(zr1 - cz, 1e-3) - 1 / zt;
        var u0 = ((rand0 - vp) * zr0 - K.f * c0) / Math.max(zr0 - cz, 1e-3) + vp + v0;       // wo der Fotorand jetzt steht
        var u1 = ((rand1 - vp) * zr1 - K.f * c0) / Math.max(zr1 - cz, 1e-3) + vp + v0;
        return [a0 > 1e-6 ? Math.max(0, (s0 - u0) / (K.f * a0)) : 0, a1 > 1e-6 ? Math.max(0, (u1 - s1) / (K.f * a1)) : 0];
      }
      var sx = spiel(K.c[0], Fd[0], Fd[2], x0, x1, Rd[0], Rd[2], c[0], vx), sy = spiel(K.c[1], Fd[1], Fd[3], y0, y1, Rd[1], Rd[3], c[1], vy);
      var tx = Z.zx * Math.min(Zg.weg[0] * kz, 0.85 * (Z.zx < 0 ? sx[0] : sx[1])), ty = Z.zy * Math.min(Zg.weg[1] * kz, 0.85 * (Z.zy < 0 ? sy[0] : sy[1]));
      c[0] += tx; c[1] += ty; vx += K.f * tx / zt; vy += K.f * ty / zt;
      // Schaerfe: Die Schaerfeebene liegt im Ziel und geht mit; die Staerke waechst mit der Fahrt (bei p = 0 ist alles scharf)
      var Sch = P.schaerfe, st = Sch.k * weich(Sch.von || 0, Sch.bis || 0.5, p), d = 1 / zt;
      if (Sch.weg) {            // Schaerfeebene wandert: Stuetzstellen [p, Entfernung ab Startkamera]
        var w = Sch.weg; d = 1 / Math.max(0.05, w[w.length - 1][1] - cz);
        for (i = 1; i < w.length; i++) if (p <= w[i][0]) { var t = (p - w[i - 1][0]) / Math.max(1e-6, w[i][0] - w[i - 1][0]); t = t * t * (3 - 2 * t); d = 1 / Math.max(0.05, w[i - 1][1] + (w[i][1] - w[i - 1][1]) * t - cz); break; }
      }
      var f = Z.fok;
      if (f) {
        var an = f.an * (1 - weich(0.06, 0.16, Math.abs(p - f.p)));           // wer weiterscrollt, bekommt die Schaerfe der Fahrt zurueck
        var dz = 1 / Math.max(0.05, f.z - cz);                                  // der angetippte Ort bleibt scharf, auch wenn die Kamera sich bewegt
        d += (dz - d) * an;
        st += (Sch.k * (Sch.tipp || 1) * weich(0, 0.05, p) - st) * an;
        if (an <= 0 && !Z.fokLauf) Z.fok = null;
      }
      return { c: c, vx: vx, vy: vy, d: d, st: st, zt: zt };
    }

    /* ---------- Zeichnen ---------- */
    function zeichne() {
      if (tot || verloren || !R.bereit || gl.isContextLost()) return;
      if (!masse()) return;
      var t0 = jetzt(), cw = canvas.width, ch = canvas.height, K = P.kamera, S = sicht(), kam = kamera(S), s = S[2], i;
      Z.sicht = S; Z.kam = kam;
      gl.viewport(0, 0, cw, ch);
      var A = [2 * s * K.f / cw, -2 * s * K.f / ch, 2 * s * (K.c[0] + kam.vx - S[0]) / cw - 1, 1 - 2 * s * (K.c[1] + kam.vy - S[1]) / ch];
      var st = kam.st * s, rmax = P.schaerfe.rmax * s;
      Z.schaerfe = { k: st, d: kam.d, rmax: rmax };
      var ruhe = opt.abtastung != null ? +opt.abtastung : (P.abtastung == null ? 0.8 : P.abtastung);
      var L = P.schichten, alt = null;
      for (i = 0; i < L.length; i++) {
        var l = L[i], lage = l.t ? V.lage[l.n] : null;
        if (l.t && !lage) continue;                       // dieses Teil gibt es in dieser Fassung nicht (liegt ausserhalb des Ausschnitts)
        var pr = prog(l.t ? 1 : 0), u = pr.u;
        if (pr !== alt) {
          gl.useProgram(pr.p); alt = pr;
          gl.uniform4f(u.uA, A[0], A[1], A[2], A[3]); gl.uniform3f(u.uC, kam.c[0], kam.c[1], kam.c[2]); gl.uniform1f(u.uNah, P.nah || 0.02);
          gl.uniform3f(u.uK, K.f, K.c[0], K.c[1]); gl.uniform1i(u.uT, 0);
          gl.uniform4f(u.uF, st, kam.d, P.schaerfe.zone || 0, rmax); gl.uniform2f(u.uZ, kam.c[2], ruhe);
        }
        var T = l.t ? V.teile : V.schale, tw = T.mass[0], th = T.mass[1];
        if (!l.t) {
          var f = V.feld, sk = T.skala;                   // Texturfeld der Schale in Bildpunkten des Originals
          gl.disable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, R.tex[0]);
          gl.uniform4f(u.uUv, sk / tw, sk / th, -f[0] * sk / tw, -f[1] * sk / th);
          gl.uniform4f(u.uUvG, 0.5 / tw, 0.5 / th, 1 - 0.5 / tw, 1 - 0.5 / th);
        } else {
          // lage: [ax, ay, breite, hoehe im Atlas, x0, y0 im Original, Massstab, offene Seiten]
          var sk2 = lage[6], off = lage[7] || 0, gross = 1e7;
          gl.enable(gl.BLEND); gl.bindTexture(gl.TEXTURE_2D, R.tex[1]);
          gl.uniform4f(u.uUv, sk2 / tw, sk2 / th, (lage[0] - lage[4] * sk2) / tw, (lage[1] - lage[5] * sk2) / th);
          gl.uniform4f(u.uUvG, (lage[0] + 0.5) / tw, (lage[1] + 0.5) / th, (lage[0] + lage[2] - 0.5) / tw, (lage[1] + lage[3] - 0.5) / th);
          gl.uniform4f(u.uFeld, off & 1 ? -gross : lage[4], off & 2 ? -gross : lage[5], off & 4 ? gross : lage[4] + lage[2] / sk2, off & 8 ? gross : lage[5] + lage[3] / sk2);
        }
        gl.drawElements(gl.TRIANGLES, l.e[1], gl.UNSIGNED_SHORT, l.e[0] * 2);
      }
      Z.bilder++; Z.ms = jetzt() - t0;
    }

    /* ---------- Selbstmessung: Wie lange braucht ein Bild? Danach steht die Guetestufe fest. ---------- */
    function messe() {
      if (Z.gueteFest || opt.ohneMessung) return;
      var px = new Uint8Array(4), alt = Z.p, gewollt = Z.guete;
      function probe(g, n) {            // mittlere Zeit fuer ein Bild in Guetestufe g (das erste Bild zaehlt nicht: Programme, Texturen)
        Z.guete = g; masse(); Z.p = 0.7; zeichne(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        var t = jetzt(), i;
        for (i = 0; i < n; i++) { Z.p = 0.72 + 0.04 * i; zeichne(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
        var ms = (jetzt() - t) / n; Z.mess.push([g, Math.round(ms * 10) / 10]); return ms;
      }
      try {
        // Zuerst das einfache Bild (ohne Unschaerfe). Ist schon das langsam, wird die Unschaerfe gar nicht erst versucht:
        // so blockiert die Messung ein schwaches Geraet nur kurz.
        var einfach = probe(2, 2);
        if (einfach > 22) probe(3, 1);                                  // sehr schwach: kleinere Flaeche
        else if (einfach > 5) Z.guete = 2;                              // schwach: volle Aufloesung, keine Unschaerfe
        else if (probe(gewollt, 2) > 13) { if (probe(1, 2) > 13) Z.guete = 2; }
      } catch (e) { Z.guete = 2; }
      Z.p = alt;
    }

    /* ---------- Scharfstellen per Tipp ---------- */
    // Entfernung der Szene an einem Punkt der Flaeche (0..1): Strahl gegen die Dreiecke, vorderste Schicht zuerst
    function tiefeBei(x, y) {
      if (!Z.sicht || !Z.kam) return null;
      var K = P.kamera, S = Z.sicht, kam = Z.kam, E = P.ecken, D = P.dreiecke, L = P.schichten;
      var u = S[0] + x * canvas.width / S[2], v = S[1] + y * canvas.height / S[2];
      var r = [(u - K.c[0] - kam.vx) / K.f, (v - K.c[1] - kam.vy) / K.f, 1], o = kam.c, li, k;
      for (li = L.length - 1; li >= 0; li--) {
        var l = L[li], lage = l.t ? V.lage[l.n] : null, best = null;
        if (l.t && !lage) continue;
        for (k = l.e[0]; k < l.e[0] + l.e[1]; k += 3) {
          var a = D[k] * 3, b = D[k + 1] * 3, c = D[k + 2] * 3;
          var e1 = [E[b] - E[a], E[b + 1] - E[a + 1], E[b + 2] - E[a + 2]], e2 = [E[c] - E[a], E[c + 1] - E[a + 1], E[c + 2] - E[a + 2]];
          var pv = [r[1] * e2[2] - r[2] * e2[1], r[2] * e2[0] - r[0] * e2[2], r[0] * e2[1] - r[1] * e2[0]];
          var det = e1[0] * pv[0] + e1[1] * pv[1] + e1[2] * pv[2];
          if (Math.abs(det) < 1e-12) continue;
          var tv = [o[0] - E[a], o[1] - E[a + 1], o[2] - E[a + 2]], uu = (tv[0] * pv[0] + tv[1] * pv[1] + tv[2] * pv[2]) / det;
          if (uu < 0 || uu > 1) continue;
          var qv = [tv[1] * e1[2] - tv[2] * e1[1], tv[2] * e1[0] - tv[0] * e1[2], tv[0] * e1[1] - tv[1] * e1[0]];
          var vv = (r[0] * qv[0] + r[1] * qv[1] + r[2] * qv[2]) / det;
          if (vv < 0 || uu + vv > 1) continue;
          var t = (e2[0] * qv[0] + e2[1] * qv[1] + e2[2] * qv[2]) / det;
          if (t > (P.nah || 0.02) && (best === null || t < best)) best = t;
        }
        if (best === null) continue;
        var X = [o[0] + r[0] * best, o[1] + r[1] * best, o[2] + r[2] * best];
        if (l.t) {                                           // Teile: nur wo sie wirklich decken
          var sp = [K.f * X[0] / X[2] + K.c[0], K.f * X[1] / X[2] + K.c[1]];
          if (deckung(lage, sp) < 0.5) continue;
        }
        return X[2];                                         // Entfernung ab Startkamera
      }
      return null;
    }
    function deckung(lage, sp) {
      var D = R.deck;
      if (!D) {
        if (!bilder || !bilder[1]) return 1;
        try {
          var c = document.createElement('canvas'), T = V.teile, q = 0.25;
          c.width = Math.ceil(T.mass[0] * q); c.height = Math.ceil(T.mass[1] * q);
          var k = c.getContext('2d'); k.drawImage(bilder[1], 0, 0, c.width, c.height);
          D = R.deck = { w: c.width, h: c.height, q: q, d: k.getImageData(0, 0, c.width, c.height).data };
        } catch (e) { D = R.deck = { leer: true }; }
      }
      if (D.leer) return 1;
      var ax = lage[0] + (sp[0] - lage[4]) * lage[6], ay = lage[1] + (sp[1] - lage[5]) * lage[6];
      if (ax < lage[0] || ay < lage[1] || ax > lage[0] + lage[2] || ay > lage[1] + lage[3]) return (lage[7] || 0) ? 1 : 0;
      var ix = grenze(Math.floor(ax * D.q), 0, D.w - 1), iy = grenze(Math.floor(ay * D.q), 0, D.h - 1);
      return D.d[(iy * D.w + ix) * 4 + 3] / 255;
    }
    function stelleScharf(x, y) {
      if (tot || !R.bereit) return;
      var kam = Z.kam || kamera(sicht()), von = Z.fok ? Z.fok : null, z = null;
      if (x != null && y != null && isFinite(x) && isFinite(y)) z = tiefeBei(grenze(+x, 0, 1), grenze(+y, 0, 1));
      var start = jetzt(), dauer = (P.schaerfe.zug || 520);
      if (z === null) {                                      // zurueck zur Schaerfe der Fahrt
        if (!Z.fok) return;
        var f0 = Z.fok, a0 = f0.an;
        Z.fokLauf = true;
        (function lauf() {
          if (tot || Z.fok !== f0) return;
          var t = grenze((jetzt() - start) / dauer, 0, 1); f0.an = a0 * (1 - t * t * (3 - 2 * t)); zeichne();
          if (t < 1) root.requestAnimationFrame(lauf); else { Z.fokLauf = false; Z.fok = null; }
        })();
        return;
      }
      var f = { z: z, p: Z.p, an: von ? 1 : 0, zVon: von ? von.z : null };
      // schon scharf gestellt: von dort weiterziehen (in 1/Entfernung, so wandert die Schaerfe gleichmaessig)
      var dVon = von ? 1 / Math.max(0.05, von.z - kam.c[2]) : 0, dZiel = 1 / Math.max(0.05, z - kam.c[2]);
      Z.fok = f; Z.fokLauf = true;
      (function lauf() {
        if (tot || Z.fok !== f) return;
        var t = grenze((jetzt() - start) / dauer, 0, 1), e = t * t * (3 - 2 * t);
        if (von) { var d = dVon + (dZiel - dVon) * e; f.z = kam.c[2] + 1 / d; f.an = 1; } else f.an = e;
        if (t >= 1) { f.z = z; Z.fokLauf = false; }
        zeichne();
        if (t < 1) root.requestAnimationFrame(lauf);
      })();
    }

    function zerstoere() {
      if (tot) return;
      tot = true;
      if (raf) root.cancelAnimationFrame(raf);
      canvas.removeEventListener('webglcontextlost', weg, false);
      canvas.removeEventListener('webglcontextrestored', wieder, false);
      raeume();
      bilder = null; P = null;
    }

    api.ready = fetch(basis + 'params.json' + (opt.v ? '?v=' + opt.v : '')).then(function (r) {
      if (!r.ok) throw new Error('Hinein: params.json fehlt');
      return r.json();
    }).then(function (p) {
      if (tot) throw new Error('Hinein: beendet');
      P = p; V = waehleVariante();
      var q = opt.v ? '?v=' + opt.v : '';
      return Promise.all([ladeBild(basis + V.schale.datei + q), V.teile ? ladeBild(basis + V.teile.datei + q) : null]);
    }).then(function (b) {
      if (tot) throw new Error('Hinein: beendet');
      bilder = b;
      baue(); masse(); messe(); masse(); zeichne();
      return api;
    });
    api.ready.catch(function () { });
    return api;
  }

  root.Hinein = { create: create };
})(typeof window !== 'undefined' ? window : this);
