/* Aus der Nähe: eine Kamerafahrt durch ein echtes Foto.
   Die Kamera steht, wo der Fotograf stand. Sie schwenkt, neigt und zoomt (optisch exakt)
   und zeigt die echten Pixel des Originals aus Bildkacheln in drei Stufen.
   Optik: Aus einer Tiefenkarte des Fotos entsteht geringe Schärfentiefe wie bei einem lichtstarken Objektiv
   (die Schärfe wandert, der Rest wird weich) und ein kleiner seitlicher Versatz der Kamera (Raumtiefe).
   Nichts wird ins Bild gemalt: unscharfe Stellen sind Mischungen echter Nachbarpunkte des Fotos.
   Armaturen sind freigestellt und liegen als eigene Ebene über dem Hintergrund: scharf mit weicher, genauer Kante, sonst stufenlos unscharf.
   Führung: Die Fahrt läuft von selbst und stellt selbst scharf; die Maus bewirkt dabei nichts. Wer ins Bild tippt, zieht oder näher
   herangeht, hält sie an und erkundet selbst, bis er sie fortsetzt. Nur dann stellt die Maus scharf (dort, wo der Zeiger steht; am Handy
   ein Tipp), und ein Rahmen am Zeiger zeigt es. Was gerade gilt, steht im Schild.
   Eigenes Skript ohne Bibliothek. Aufruf: Nah.verbinden() oder Nah.oeffnen({...}). */
(function () {
  'use strict';
  var Nah = window.Nah = window.Nah || {};
  var aktiv = null;
  var lager = {};                     // vorab geladene Szenen und Grundbilder

  function ruhigGewuenscht() {
    var h = document.documentElement;
    return (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) ||
      h.classList.contains('weniger-bewegung') || h.getAttribute('data-bewegung') === 'wenig';
  }
  function klemme(v, a, b) { return v < a ? a : v > b ? b : v; }
  function misch(a, b, t) { return a + (b - a) * t; }
  function weich(t) { t = klemme(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); }
  function glatt(a, b, x) { x = klemme((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function feder(o, g, k, ziel, w, dt, mass) {       // kritisch gedämpfte Feder: folgt weich, schwingt nie über
    var d = o[k] - ziel, v = g[k] || 0, tmp = (v + w * d) * dt, e = Math.exp(-w * dt);
    o[k] = ziel + (d + tmp) * e; g[k] = (v - w * tmp) * e;
    if (Math.abs(o[k] - ziel) < mass && Math.abs(g[k]) < mass * 4) { o[k] = ziel; g[k] = 0; return 0; }
    return 1;
  }
  function kleinesGeraet() { return window.innerWidth < 760; }
  var optikOk = null;
  function optikErlaubt() {             // ohne Grafikkarte (der Rechner malt selbst) oder im Datensparmodus: die einfache, scharfe Kamera
    if (Nah.ohneOptik || Nah.ohneGL) return false;
    if (Nah.optikTrotzdem) return true;
    if (optikOk !== null) return optikOk;
    optikOk = true;
    try {
      if (navigator.connection && navigator.connection.saveData) optikOk = false;
      var c = document.createElement('canvas'), g = c.getContext('webgl2') || c.getContext('webgl');
      if (!g) optikOk = false;
      else {
        var e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : '';
        if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(n)) optikOk = false;
        var v = g.getExtension('WEBGL_lose_context'); if (v) v.loseContext();
      }
    } catch (x) {}
    return optikOk;
  }
  function stapelName(i) { return (kleinesGeraet() ? 'sk-' : 's-') + i + '.webp'; }
  function tiefeName(o) { return kleinesGeraet() && o.tiefeKlein ? o.tiefeKlein : o.tiefe; }
  function alsBild(bl) { return window.createImageBitmap ? createImageBitmap(bl).catch(function () { return alsImg(bl); }) : alsImg(bl); }
  function el(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
  function jetzt() { return performance.now(); }

  /* ---------- Vorladen ---------- */
  function holeSzene(url, v) {
    var k = 's|' + url;
    if (!lager[k]) {
      lager[k] = fetch(url + (v ? '?v=' + v : '')).then(function (r) { if (!r.ok) throw new Error('Szene ' + r.status); return r.json(); })
        .then(function (s) { s._basis = url.replace(/[^\/]*$/, ''); s._kb = s._basis + (s.kacheln || ''); return s; });      // kacheln: Ordner der Bildkacheln, wenn sie woanders liegen (ein zweiter Entwurf desselben Fotos)
      lager[k].catch(function () { delete lager[k]; });
    }
    return lager[k];
  }
  function holeBild(url) {
    if (!lager[url]) {
      lager[url] = fetch(url).then(function (r) { if (!r.ok) throw new Error('Bild ' + r.status); return r.blob(); }).then(function (b) {
        if (window.createImageBitmap) return createImageBitmap(b).catch(function () { return alsImg(b); });
        return alsImg(b);
      });
      lager[url].catch(function () { delete lager[url]; });
    }
    return lager[url];
  }
  function holeBlob(url) {            // Datei holen; läuft derselbe Abruf schon (Vorladen), wird er mitbenutzt
    var k = 'b|' + url, p = lager[k];
    if (p) { delete lager[k]; return p; }
    p = fetch(url).then(function (r) { if (!r.ok) throw new Error('Datei ' + r.status); return r.blob(); });
    return p;
  }
  function merkeBlob(url) { var k = 'b|' + url; if (!lager[k]) { lager[k] = holeBlob(url); lager[k].catch(function () { delete lager[k]; }); } }
  function alsImg(blob) {
    return new Promise(function (ok, nein) {
      var i = new Image(), u = URL.createObjectURL(blob);
      i.onload = function () { URL.revokeObjectURL(u); ok(i); }; i.onerror = function () { URL.revokeObjectURL(u); nein(new Error('Bild')); };
      i.src = u;
    });
  }
  Nah.vorladen = function (o) {
    if (o._vor) return; o._vor = 1;
    var v = o.v ? '?v=' + o.v : '';
    holeSzene(o.szene, o.v).then(function (s) {
      holeBild(s._kb + 'z2.webp' + v);
      if (Nah.ohneGL) return;
      for (var y = 0; y < 2; y++) for (var x = 0; x < 3; x++) merkeBlob(s._kb + 'z1-' + x + '-' + y + '.webp' + v);
      if (s.optik && optikErlaubt()) {
        merkeBlob(s._basis + tiefeName(s.optik) + v); merkeBlob(s._basis + s.optik.deck.datei + v); merkeBlob(s._basis + s.optik.weich + v);
        for (var i = 0; i < s.optik.f.length; i++) merkeBlob(s._basis + stapelName(i) + v);
        if (s.optik.dinge) { merkeBlob(s._basis + s.optik.dinge.farbe + v); merkeBlob(s._basis + s.optik.dinge.deck + v); if (s.optik.dinge.platte) merkeBlob(s._basis + s.optik.dinge.platte + v); }
      }
    }).catch(function () { o._vor = 0; });
  };

  /* ---------- Einstieg verbinden ---------- */
  Nah.verbinden = function (wurzel) {
    var liste = (wurzel || document).querySelectorAll('[data-nah]');
    Array.prototype.forEach.call(liste, function (knopf) {
      if (knopf._nah) return; knopf._nah = 1;
      var o = {
        szene: knopf.getAttribute('data-nah'), v: knopf.getAttribute('data-nah-v') || '',
        bild: knopf.getAttribute('data-nah-bild') ? document.querySelector(knopf.getAttribute('data-nah-bild')) : null,
        termin: knopf.getAttribute('data-nah-termin') || '', ausloeser: knopf
      };
      var vor = function () { Nah.vorladen(o); };
      knopf.addEventListener('pointerenter', vor, { passive: true });
      knopf.addEventListener('touchstart', vor, { passive: true });
      knopf.addEventListener('focus', vor);
      knopf.addEventListener('click', function (e) { e.preventDefault(); Nah.oeffnen(o); });
    });
  };

  /* ---------- Öffnen ---------- */
  Nah.oeffnen = function (o) {
    if (aktiv) return;
    var b = aktiv = new Buehne(o);
    if (o.ausloeser) o.ausloeser.classList.add('nah-laedt');
    holeSzene(o.szene, o.v).then(function (s) { if (aktiv === b) b.start(s); })
      .catch(function () { if (aktiv === b) { aktiv = null; if (o.ausloeser) o.ausloeser.classList.remove('nah-laedt'); } });
  };
  Nah.schliessen = function () { if (aktiv) aktiv.schliessen(); };
  Nah.buehne = function () { return aktiv; };

  /* ---------- Bühne ---------- */
  function Buehne(o) {
    this.o = o; this.ruhig = ruhigGewuenscht();
    this.phase = 'warte';             // warte, auf, flug, halt, ende, zu
  }
  var P = Buehne.prototype;

  P.start = function (s) {
    var b = this, o = this.o;
    this.s = s; this.K = s.bild; this.W = s.bild.breite; this.H = s.bild.hoehe;
    this.v = o.v ? '?v=' + o.v : '';
    this.n = s.stationen.length;
    this.baueDom();
    this.flach = !this.glStart();
    this.kacheln = {}; this.warteschlange = []; this.laedt = 0; this.fertig = [];
    this.guete = 1; this.gueteFahrt = 1; this.dtMittel = 16; this.langsam = 0;
    this.z = null; this.gesch = { y: 0, p: 0, z: 0, ox: 0, oy: 0 };
    this.flug = null; this.i = -1; this.haltSeit = 0; this.haltDauer = 0; this.haltZeit = 0;
    this.zeiger = {}; this.zeigerZahl = 0; this.frei = false; this.nurPause = false;
    this.auf = 0; this.raf = 0; this.letzt = 0; this.gemalt = null; this.ruhe = true;
    this.fok = { f: 0.5, a: 0, cx: 0, cy: 0, w: 0 }; this.fokG = {}; this.fokHand = null; this.optik = null; this.fahrtS = 0; this.schub = null;
    if (!this.flach && s.optik && this.p0 && optikErlaubt()) this.ladeOptik(); else this.optikAus = true;

    // Seite ruhigstellen
    this.scrollY = window.pageYOffset;
    var h = document.documentElement, sb = window.innerWidth - h.clientWidth;
    this.altStil = { o: h.style.overflow, p: document.body.style.paddingRight };
    h.style.overflow = 'hidden'; if (sb > 0) document.body.style.paddingRight = sb + 'px';
    this.vorFokus = document.activeElement;

    // Startkamera: genau der Ausschnitt, den das Bild auf der Seite zeigt
    document.body.appendChild(this.dom);
    this.messen();
    this.held = this.heldRahmen();
    var st0 = this.held ? this.rahmenKamera(this.held.quelle, this.held.kasten) : this.rahmenKamera(this.heldQuelle(), this.sichtKasten());
    this.z = kopie(st0); this.zielSt = kopie(st0);
    this.dom.offsetWidth;             // Stil anwenden
    this.dom.classList.add('nah-an');
    if (!this.held || this.ruhig) { this.dom.classList.add('nah-blende'); this.auf = this.ruhig ? 1 : 0; }
    this.setzeAusschnitt();

    // Grundbild, dann los
    var basis = s._basis, x, y;
    this.startKacheln = [];
    if (this.flach) {
      var los = function () { b.los(); };
      this.flachBild.src = s._kb + 'z1.webp' + this.v;
      if (this.flachBild.decode) this.flachBild.decode().then(los, los); else this.flachBild.onload = los;
    } else {
      var gUrl = s._kb + 'z2.webp' + this.v;
      holeBild(gUrl).then(function (bild) {
        delete lager[gUrl]; if (aktiv !== b) return;
        b.grund = b.textur(bild); b.frist = jetzt() + 1500; b.lauf();
      }, function () { if (aktiv === b) b.abbau(); });
      // Braucht schon das Startbild die mittlere Stufe (Handy, scharfe Bildschirme)? Dann wird auf genau diese Kacheln gewartet.
      if (K0(this, st0) < 4.2) {
        var r = this.umriss(st0, { x: 0, y: 0, b: this.vw, h: this.vh }) || { x0: 0, y0: 0, x1: this.W, y1: this.H }, kq = this.K.kachel * 2;
        for (y = klemme(Math.floor(r.y0 / kq), 0, 1); y <= klemme(Math.floor(r.y1 / kq), 0, 1); y++)
          for (x = klemme(Math.floor(r.x0 / kq), 0, 2); x <= klemme(Math.floor(r.x1 / kq), 0, 2); x++) { this.startKacheln.push('1-' + x + '-' + y); this.brauche(1, x, y, 9); }
      }
      for (y = 0; y < 2; y++) for (x = 0; x < 3; x++) this.brauche(1, x, y, 5);
    }
    this.hoere();
  };
  function K0(b, st) { return b.K.f / Math.exp(st.z) / b.dpr; }      // Quellpixel je Gerätepixel
  P.pruefeStart = function () {
    if (this.phase !== 'warte' || !this.grund) return;
    if (jetzt() < this.frist) for (var i = 0; i < this.startKacheln.length; i++) { var ka = this.kacheln[this.startKacheln[i]]; if (ka && ka.zustand < 2) return; }
    if (this.s.optik && !this.flach && !this.optik && !this.optikAus && jetzt() < this.frist - 1050) return;   // nur einen Augenblick auf die Optik warten; kommt sie später, blendet sie weich ein
    this.los();
  };
  P.los = function () {
    if (aktiv !== this || this.phase !== 'warte') return;
    if (this.o.ausloeser) this.o.ausloeser.classList.remove('nah-laedt');
    this.dom.classList.add('nah-bereit');
    this.phase = 'auf';
    try { history.pushState({ nah: 1 }, ''); this.inVerlauf = true; } catch (e) {}
    this.gehe(0, true);
    this.dom.focus({ preventScroll: true });
    this.lauf();
  };

  function kopie(s) { return { y: s.y, p: s.p, z: s.z, ox: s.ox, oy: s.oy }; }

  /* ----- Aufbau der Oberfläche ----- */
  P.baueDom = function () {
    var b = this, s = this.s;
    var d = this.dom = el('div', 'nah');
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.tabIndex = -1; d.setAttribute('aria-label', s.titel + ': aus der Nähe');
    this.grundEl = el('div', 'nah-grund'); d.appendChild(this.grundEl);
    this.cv = el('canvas', 'nah-bild'); this.cv.setAttribute('aria-hidden', 'true'); d.appendChild(this.cv);
    this.flachBild = el('img', 'nah-flach'); this.flachBild.alt = ''; this.flachBild.setAttribute('aria-hidden', 'true');
    this.scharfEl = el('div', 'nah-scharf'); this.scharfEl.setAttribute('aria-hidden', 'true'); d.appendChild(this.scharfEl);
    if (this.ruhig) d.classList.add('nah-ruhig');
    this.zu = el('button', 'nah-zu'); this.zu.type = 'button';
    this.zu.innerHTML = '<span>Schließen</span><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2.5 2.5l11 11M13.5 2.5l-11 11" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>';
    d.appendChild(this.zu);
    var sch = this.schild = el('div', 'nah-schild');
    var text = el('div', 'nah-text'); text.setAttribute('aria-live', 'polite');
    this.nameEl = el('p', 'nah-name'); this.zeileEl = el('p', 'nah-zeile'); text.appendChild(this.nameEl); text.appendChild(this.zeileEl);
    sch.appendChild(text);
    var fuss = el('div', 'nah-fuss');
    this.gang = el('div', 'nah-gang'); this.gang.setAttribute('aria-hidden', 'true'); this.striche = [];
    for (var i = 0; i < this.n; i++) { var st = el('span'); var f = el('i'); st.appendChild(f); this.gang.appendChild(st); this.striche.push(f); }
    fuss.appendChild(this.gang);
    var pfeil = function (klasse, name, weg) {
      var k = el('button', klasse); k.type = 'button'; k.setAttribute('aria-label', name);
      k.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="' + weg + '" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
      return k;
    };
    this.vorKnopf = pfeil('nah-pfeil nah-vor', 'Zurück', 'M14.5 5.5L8 12l6.5 6.5');
    this.weiterKnopf = pfeil('nah-pfeil nah-weiter', 'Weiter', 'M9.5 5.5L16 12l-6.5 6.5');
    // Anhalten und Fortsetzen: zeigt zugleich, ob die Fahrt gerade von selbst läuft
    this.haltKnopf = el('button', 'nah-pfeil nah-halt'); this.haltKnopf.type = 'button';
    this.haltKnopf.innerHTML = '<svg class="nah-i-halt" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M9 6.5v11M15 6.5v11" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>' +
      '<svg class="nah-i-los" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M9.2 6.2l9.3 5.8-9.3 5.8z" fill="currentColor"/></svg>' +
      '<span class="nah-halt-wort" aria-hidden="true">Weiter</span>';      // angehalten: der Knopf sagt selbst, wie es weitergeht
    fuss.appendChild(this.vorKnopf); fuss.appendChild(this.haltKnopf); fuss.appendChild(this.weiterKnopf);
    sch.appendChild(fuss);
    this.hinweisEl = el('p', 'nah-hinweis'); this.hinweisEl.setAttribute('role', 'status'); sch.appendChild(this.hinweisEl);
    var ende = this.endeEl = el('div', 'nah-ende'); ende.hidden = true;
    if (this.o.termin) { var a = el('a', 'nah-knopf', s.ende && s.ende.knopf || 'Termin vereinbaren'); a.href = this.o.termin; ende.appendChild(a); this.terminLink = a; }
    this.nochmal = el('button', 'nah-link', 'Noch einmal ansehen'); this.nochmal.type = 'button'; ende.appendChild(this.nochmal);
    sch.appendChild(ende);
    d.appendChild(sch);
  };

  /* ----- Maße ----- */
  P.messen = function () {
    this.vw = window.innerWidth; this.vh = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.hoch = this.vh > this.vw * 1.05;
    this.dom.classList.toggle('nah-hoch', this.hoch);
    // Fläche, die das Schild am Handy unten verdeckt
    this.unten = 0;
    if (this.hoch && this.schild.parentNode && this.dom.parentNode) this.unten = this.schild.getBoundingClientRect().height;
    else if (this.hoch) this.unten = 150;
  };
  P.sichtKasten = function () {      // sichtbare Bildfläche, bezogen auf die Bildschirmmitte
    return { x: 0, y: -this.unten / 2, b: this.vw, h: this.vh - this.unten };
  };
  P.heldQuelle = function () {
    var q = this.s.bild, r = this.hoch && q.hoch ? q.hoch : (q.quer || [0, 0, this.W, this.H]);
    return { x0: r[0], y0: r[1], x1: r[2], y1: r[3] };
  };
  P.heldRahmen = function () {       // das Bild auf der Seite: wo steht es, welchen Ausschnitt zeigt es?
    var img = this.o.bild; if (!img || !img.getBoundingClientRect) return null;
    var r = img.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return null;
    var sichtbar = Math.max(0, Math.min(r.bottom, this.vh) - Math.max(r.top, 0)) * Math.max(0, Math.min(r.right, this.vw) - Math.max(r.left, 0));
    if (sichtbar < 0.5 * Math.min(r.width * r.height, this.vw * this.vh)) return null;
    var q = this.s.bild, hochBild = img.naturalWidth && img.naturalHeight > img.naturalWidth;
    var a = hochBild && q.hoch ? q.hoch : (q.quer || [0, 0, this.W, this.H]);
    return {
      quelle: { x0: a[0], y0: a[1], x1: a[2], y1: a[3] },
      kasten: { x: r.left + r.width / 2 - this.vw / 2, y: r.top + r.height / 2 - this.vh / 2, b: r.width, h: r.height },
      rand: { o: Math.max(0, r.top), r: Math.max(0, this.vw - r.right), u: Math.max(0, this.vh - r.bottom), l: Math.max(0, r.left) }
    };
  };
  // Kamera ohne Drehung, die den Quell-Ausschnitt q deckend in den Kasten k legt (wie object-fit: cover)
  P.rahmenKamera = function (q, k) {
    var K = this.K, m = Math.max(k.b / (q.x1 - q.x0), k.h / (q.y1 - q.y0)), F = K.f * m;
    return { y: 0, p: 0, z: Math.log(F), ox: k.x - m * ((q.x0 + q.x1) / 2 - K.cx), oy: k.y - m * ((q.y0 + q.y1) / 2 - K.cy) };
  };

  /* ----- Kamera-Rechnung ----- */
  function achsen(st) {
    var cp = Math.cos(st.p), sp = Math.sin(st.p), cy = Math.cos(st.y), sy = Math.sin(st.y);
    return { r: [cy, 0, -sy], u: [-sy * sp, cp, -cy * sp], v: [sy * cp, sp, cy * cp] };
  }
  P.matrix = function (st) {          // Quellpixel (x, y, 1) -> Clip (X, Y, W), spaltenweise
    var a = achsen(st), K = this.K, F = Math.exp(st.z), hx = this.vw / 2, hy = this.vh / 2;
    var A = F / hx, B = F / hy, ox = st.ox / hx, oy = st.oy / hy, r = a.r, u = a.u, v = a.v;
    var z0 = [A * r[0] + ox * v[0], A * r[1] + ox * v[1], A * r[2] + ox * v[2]];
    var z1 = [-(B * u[0] + oy * v[0]), -(B * u[1] + oy * v[1]), -(B * u[2] + oy * v[2])];
    var z2 = v, f = K.f;
    function zeile(q) { return [q[0] / f, q[1] / f, q[2] - (q[0] * K.cx + q[1] * K.cy) / f]; }
    var m0 = zeile(z0), m1 = zeile(z1), m2 = zeile(z2);
    return [m0[0], m1[0], m2[0], m0[1], m1[1], m2[1], m0[2], m1[2], m2[2]];
  };
  P.quelle = function (st, sx, sy, a) {   // Bildschirmpunkt (Mitte = 0) -> Quellpixel
    a = a || achsen(st); var F = Math.exp(st.z), xv = (sx - st.ox) / F, yv = (sy - st.oy) / F, r = a.r, u = a.u, v = a.v;
    var dx = r[0] * xv + u[0] * yv + v[0], dy = r[1] * xv + u[1] * yv + v[1], dz = r[2] * xv + u[2] * yv + v[2];
    if (dz < 0.05) return null;
    return [this.K.cx + this.K.f * dx / dz, this.K.cy + this.K.f * dy / dz];
  };
  P.strahl = function (st, sx, sy) {      // Blickrichtung eines Bildschirmpunkts
    var a = achsen(st), F = Math.exp(st.z), xv = (sx - st.ox) / F, yv = (sy - st.oy) / F, r = a.r, u = a.u, v = a.v;
    var d = [r[0] * xv + u[0] * yv + v[0], r[1] * xv + u[1] * yv + v[1], r[2] * xv + u[2] * yv + v[2]];
    var l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]); return [d[0] / l, d[1] / l, d[2] / l];
  };
  // Umriss des Kastens k in Quellpixeln
  P.umriss = function (st, k) {
    var a = achsen(st), x0 = k.x - k.b / 2, x1 = k.x + k.b / 2, y0 = k.y - k.h / 2, y1 = k.y + k.h / 2;
    var pkt = [[x0, y0], [k.x, y0], [x1, y0], [x1, k.y], [x1, y1], [k.x, y1], [x0, y1], [x0, k.y]];
    var r = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    for (var i = 0; i < 8; i++) {
      var q = this.quelle(st, pkt[i][0], pkt[i][1], a); if (!q) return null;
      if (q[0] < r.x0) r.x0 = q[0]; if (q[0] > r.x1) r.x1 = q[0]; if (q[1] < r.y0) r.y0 = q[1]; if (q[1] > r.y1) r.y1 = q[1];
    }
    return r;
  };
  // Kamera so nachführen, dass die sichtbare Fläche ganz im Foto liegt (nie ein leerer Rand)
  P.maxNah = function (hand) { return this.dpr >= 1.5 ? (hand ? 1.9 : 1.6) : (hand ? 1.3 : 1.25); };   // Gerätepixel je Bildpunkt des Fotos: nie so nah, dass das Korn des Fotos groß wird
  P.einpassen = function (st, grenze) {
    var K = this.K, W = this.W, H = this.H, k = this.sichtKasten(), m = 1, F, t;
    var maxZ = Math.log(K.f * (grenze || this.maxNah()) / this.dpr);   // nur wenig über die echten Bildpunkte hinaus
    var minZ = Math.log(K.f * Math.max(k.b / (W - 2 * m), k.h / (H - 2 * m)));   // weiter weg als das ganze Foto geht nicht
    if (st.z > maxZ) st.z = maxZ;
    if (st.z < minZ) st.z = minZ;
    if (!this.flach) { st.y = klemme(st.y, -1.2, 1.2); st.p = klemme(st.p, -1.1, 1.1); }
    for (var i = 0; i < 24; i++) {
      var r = this.umriss(st, k);
      if (!r) { st.z += 0.4; st.y *= 0.8; st.p *= 0.8; continue; }
      var g = Math.max((r.x1 - r.x0) / (W - 2 * m), (r.y1 - r.y0) / (H - 2 * m));
      if (g > 1) { st.z += Math.log(g) + 0.002; continue; }
      var dx = r.x0 < m ? m - r.x0 : r.x1 > W - m ? W - m - r.x1 : 0;
      var dy = r.y0 < m ? m - r.y0 : r.y1 > H - m ? H - m - r.y1 : 0;
      if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) break;
      if (this.flach) { F = Math.exp(st.z); st.ox -= dx * F / K.f; st.oy -= dy * F / K.f; continue; }
      if (dx) { t = ((dx > 0 ? r.x0 : r.x1) - K.cx) / K.f; st.y += dx / K.f / (1 + t * t); }
      if (dy) { t = ((dy > 0 ? r.y0 : r.y1) - K.cy) / K.f; st.p += dy / K.f / (1 + t * t); }
    }
    return st;
  };
  // Zielkamera einer Station (oder des Schlussbilds)
  P.zielVon = function (i) {
    var K = this.K, k = this.sichtKasten(), st;
    if (i >= this.n) return this.rahmenKamera(this.heldQuelle(), k);
    var a = this.s.stationen[i]; if (this.hoch && a.hoch) a = { x: a.hoch.x, y: a.hoch.y, r: a.hoch.r };
    var m = Math.min(k.b, k.h), F = (m / 2) * K.f / a.r;
    if (this.flach) st = { y: 0, p: 0, z: Math.log(F), ox: k.x - F * (a.x - K.cx) / K.f, oy: k.y - F * (a.y - K.cy) / K.f };
    else {
      var dx = (a.x - K.cx) / K.f, dy = (a.y - K.cy) / K.f;
      st = { y: Math.atan(dx), p: Math.atan(dy / Math.sqrt(1 + dx * dx)), z: Math.log(F), ox: k.x, oy: k.y };
    }
    return this.einpassen(st);
  };

  /* ----- Flug: Schwenk und Zoom auf einer ruhigen Bahn ----- */
  P.planeFlug = function (von, nach, dauerFest, gerade) {
    var k = this.sichtKasten(), a = this.strahl(von, k.x, k.y), c = this.strahl(nach, k.x, k.y);
    var winkel = Math.acos(klemme(a[0] * c[0] + a[1] * c[1] + a[2] * c[2], -1, 1));
    var m = Math.min(k.b, k.h), zNah = Math.max(von.z, nach.z);
    var strecke = winkel * Math.exp(zNah) / m;                 // Weg in Bildschirmbreiten beim näheren Zoom
    var huegel = gerade ? 0 : Math.max(0, klemme(0.55 * Math.log(Math.max(1, strecke / 1.1)), 0, 1.1) - 0.6 * Math.abs(nach.z - von.z));
    var N = 48, zs = [], g = [0], sum = 0, i, e;
    for (i = 0; i <= N; i++) { e = i / N; zs.push(misch(von.z, nach.z, e) - huegel * Math.pow(Math.sin(Math.PI * e), 2)); }
    for (i = 1; i <= N; i++) { sum += (Math.exp(-zs[i - 1]) + Math.exp(-zs[i])) / 2; g.push(sum); }
    for (i = 0; i <= N; i++) g[i] /= sum;
    var T = dauerFest || klemme(2.0 + 0.7 * Math.log(1 + strecke) + 0.6 * Math.abs(nach.z - von.z), 2.2, 4.8);
    return { von: kopie(von), nach: kopie(nach), zs: zs, g: g, N: N, T: T, t: 0 };
  };
  P.flugStand = function (f) {
    var e = weich(f.t / f.T), x = e * f.N, i = Math.min(f.N - 1, Math.floor(x)), r = x - i;
    var z = misch(f.zs[i], f.zs[i + 1], r), g = misch(f.g[i], f.g[i + 1], r), a = f.von, b = f.nach;
    return { y: misch(a.y, b.y, g), p: misch(a.p, b.p, g), z: z, ox: misch(a.ox, b.ox, g), oy: misch(a.oy, b.oy, g) };
  };

  /* ----- Ablauf ----- */
  P.gehe = function (i, erster) {
    i = klemme(i, 0, this.n);
    this.fokVon = this.optik && this.offen ? this.fok.f : null;      // von hier wandert die Schärfe unterwegs zum nächsten Motiv (aus der Totale: gleich dorthin, da ist ohnehin alles scharf)
    this.i = i; this.frei = false; this.nurPause = false; this.fokHand = null; this.markeWeg();
    this.beschrifte(i); this.messen();
    var ziel = this.zielVon(i);
    this.marke = (this.marke || 0) + 1;
    this.ladeFuer(ziel, 9); if (i + 1 <= this.n && this.vw >= 760) this.ladeFuer(this.zielVon(i + 1), 2);
    if (this.ruhig) { this.z = kopie(ziel); this.zielSt = kopie(ziel); this.gesch = { y: 0, p: 0, z: 0, ox: 0, oy: 0 }; this.flug = null; this.ankunft(); this.lauf(); return; }
    var von = erster ? this.z : this.zielSt;
    if (!erster && !this.flug && this.phase !== 'auf' && Math.abs(von.y - ziel.y) + Math.abs(von.p - ziel.p) < 0.0015 && Math.abs(von.z - ziel.z) < 0.006 &&
      Math.abs(von.ox - ziel.ox) + Math.abs(von.oy - ziel.oy) < 1.5) { this.zielSt = kopie(ziel); this.ankunft(); this.lauf(); return; }   // steht schon dort: kein Flug
    this.flug = this.planeFlug(von, ziel, 0, !!erster);
    this.phase = this.phase === 'auf' ? 'auf' : 'flug';
    this.lauf();
  };
  P.ankunft = function () {
    this.phase = this.i >= this.n ? 'ende' : 'halt';
    this.haltZeit = 0; this.haltDauer = this.i < this.n ? (this.s.stationen[this.i].dauer || 4.8) : 0;
    this.basis = kopie(this.zielSt);
  };
  P.weiter = function () { if (this.phase === 'zu' || this.phase === 'warte') return; if (this.i < this.n) this.gehe(this.i + 1); };
  P.zurueck = function () { if (this.phase === 'zu' || this.phase === 'warte') return; if (this.i > 0) this.gehe(this.i - 1); };
  P.beschrifte = function (i) {
    var s = this.s, a = i < this.n ? s.stationen[i] : (s.ende || { name: s.titel, zeile: '' });
    this.nameEl.textContent = a.name; this.zeileEl.textContent = a.zeile || '';
    var ende = i >= this.n;
    this.endeEl.hidden = !ende; this.dom.classList.toggle('nah-am-ende', ende);
    this.vorKnopf.disabled = i <= 0; this.weiterKnopf.disabled = ende;
    for (var j = 0; j < this.n; j++) this.striche[j].style.transform = 'scaleX(' + (j < i || (this.ruhig && j === i) ? 1 : 0) + ')';      // ruhige Fassung: der Strich der Station, an der man steht, ist voll
    this.zustand();
  };
  // Was gerade gilt, steht immer im Schild: Läuft die Fahrt von selbst, oder führt der Besucher? Und was bewirkt was?
  P.zustand = function () {
    var ende = this.i >= this.n, selbst = !!this.frei, optik = !!this.optik || (!this.optikAus && !this.flach && !!this.s.optik);
    var maus = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
    var offen = optik && this.offen !== false;      // in der Totale ist alles scharf, da gibt es nichts zu stellen
    var scharf = optik ? (maus ? 'Klicken: scharf stellen. ' : 'Tippen: scharf stellen. ') : '';
    var tun = (offen ? (maus && !this.ruhig ? 'Die Maus stellt scharf. ' : scharf) : '') + 'Ziehen: umsehen. ' + (maus ? 'Mausrad: näher heran.' : 'Zwei Finger: näher heran.');
    var lage = '', rest = '', e = this.s.ende || {};
    if (ende) rest = selbst ? tun : ((maus && e.hinweisMaus) || e.hinweis || '');
    else if (this.ruhig) rest = 'Weiter mit dem Pfeil. ' + scharf;
    else if (selbst) { lage = 'Angehalten.'; rest = tun; }
    else { lage = 'Die Fahrt läuft von selbst.'; rest = maus ? 'Ins Bild klicken hält sie an.' + (optik ? ' Dann stellt die Maus scharf.' : '') : 'Ins Bild tippen hält sie an.'; }
    if (lage + '|' + rest !== this.hinweisText) {
      this.hinweisText = lage + '|' + rest; this.hinweisEl.textContent = '';
      if (lage) { this.hinweisEl.appendChild(el('span', 'nah-lage', lage)); this.hinweisEl.appendChild(document.createTextNode(' ')); }
      this.hinweisEl.appendChild(document.createTextNode(rest));
    }
    this.dom.classList.toggle('nah-selbst', selbst);
    this.haltKnopf.setAttribute('aria-label', selbst ? 'Fahrt fortsetzen' : 'Fahrt anhalten');
    this.nochmal.textContent = ende && selbst ? 'Ganzes Bild' : 'Noch einmal ansehen';
  };
  P.anhalten = function () {
    if (this.phase === 'zu' || this.phase === 'warte' || this.frei || this.ruhig || this.i >= this.n) return;
    var stand = !this.flug; this.uebernehmen(); this.nurPause = stand; this.lauf();
  };
  P.fortsetzen = function () {
    if (this.phase === 'zu' || this.phase === 'warte' || !this.frei) return;
    if (this.nurPause && !this.flug && this.i < this.n) { this.frei = false; this.nurPause = false; this.fokHand = null; this.markeWeg(); this.zustand(); this.lauf(); return; }   // nur angehalten, nichts verstellt: genau dort weiter (die Schärfe stellt wieder die Fahrt)
    this.gehe(this.i);                // sonst zurück zur Station (am Ende: zum ganzen Bild), von dort läuft es weiter
  };
  P.zeigeMarke = function (sx, sy) {    // kurzes Zeichen an der Stelle, auf die die Kamera scharf stellt
    var m = this.scharfEl; m.style.left = (this.vw / 2 + sx) + 'px'; m.style.top = (this.vh / 2 + sy) + 'px';
    m.classList.remove('nah-scharf-folgt'); m.classList.remove('nah-scharf-sucht'); this.dom.classList.remove('nah-folgt'); this.folgt = false;
    m.classList.remove('nah-scharf-an'); m.offsetWidth; m.classList.add('nah-scharf-an');
  };
  P.markeWeg = function () {
    if (!this.scharfEl) return;
    this.scharfEl.classList.remove('nah-scharf-an'); this.scharfEl.classList.remove('nah-scharf-folgt'); this.scharfEl.classList.remove('nah-scharf-sucht');
    this.dom.classList.remove('nah-folgt'); this.folgt = false;
  };
  // Erkunden mit der Maus: Die Kamera stellt dorthin scharf, wo der Zeiger steht, und ein Rahmen am Zeiger zeigt es.
  // Während die Fahrt läuft, bewirkt die Maus nichts: Dann stellt die Fahrt selbst scharf.
  P.schwebe = function (sx, sy) {
    if (!this.frei || !this.optik || this.ruhig || this.phase === 'zu' || this.auf < 1 || this.zeigerZahl > 0) return;
    this.maus = { x: sx, y: sy };
    if (this.fok.a < 0.25) { this.markeWeg(); this.lauf(); return; }      // in der Totale ist alles scharf: nichts zu stellen
    var m = this.scharfEl; m.style.left = (this.vw / 2 + sx) + 'px'; m.style.top = (this.vh / 2 + sy) + 'px';
    if (!this.folgt) { m.classList.remove('nah-scharf-an'); m.classList.add('nah-scharf-folgt'); this.dom.classList.add('nah-folgt'); this.folgt = true; }
    this.lauf();
  };
  P.mausSchaerfe = function (st) {      // je Bild: Wohin zeigt die Maus gerade im Foto? (Die Kamera kann sich unter ihr bewegen.)
    if (!this.folgt || !this.maus || this.zeigerZahl > 0) return;
    var q = this.quelle(st, this.maus.x, this.maus.y); if (!q) return;
    this.fokHand = this.schaerfeBei(klemme(q[0], 0, this.W), klemme(q[1], 0, this.H), 9 * K0(this, st) * this.dpr);
  };

  P.haelt = function () { return this.phase === 'flug' || this.phase === 'halt' || this.phase === 'ende'; };

  /* ----- Bild für Bild ----- */
  // Die Bildschleife läuft immer nur einmal: Wer mitten in einem Bild "weiter" ruft, bekommt das nächste Bild, keine zweite Schleife.
  P.lauf = function () {
    if (aktiv !== this) return;
    if (this.imBild) { this.wiederBild = true; return; }
    if (!this.raf) { this.letzt = 0; this.raf = requestAnimationFrame(this.bild.bind(this)); }
  };
  P.bild = function (t) {
    this.raf = 0; if (aktiv !== this) return;
    this.imBild = true; this.wiederBild = false;
    var weiter = false;
    try { weiter = this.bildKern(t); } finally { this.imBild = false; }
    if (aktiv === this && (weiter || this.wiederBild) && !this.raf) this.raf = requestAnimationFrame(this.bild.bind(this));
  };
  P.bildKern = function (t) {
    if (aktiv !== this) return false;
    var dt = this.letzt ? Math.min(0.05, (t - this.letzt) / 1000) : 0.016; var roh = this.letzt ? (t - this.letzt) : 16; this.letzt = t;
    var bewegt = false, lebt = false, k, d, w = 11, e, st;

    // Öffnen und Schließen der Blende
    if (this.phase === 'zu') { this.auf = Math.max(0, this.auf - dt / 0.42); bewegt = true; }
    else if (this.phase === 'warte') { this.pruefeStart(); lebt = !!this.grund; }
    else if (this.auf < 1) { this.auf = Math.min(1, this.auf + dt / 0.6); bewegt = true; }
    this.setzeAusschnitt();

    // Soll-Kamera
    if (this.flug) {
      this.flug.t = Math.min(this.flug.T, this.flug.t + dt);
      this.zielSt = this.flugStand(this.flug);
      if (this.haelt()) this.einpassen(this.zielSt, this.maxNah(1));
      if (this.flug.t >= this.flug.T) { this.flug = null; if (this.phase === 'zu') this.zuEnde = true; else this.ankunft(); }
      bewegt = true;
    } else if (this.phase === 'halt' && !this.ruhig) {
      var haelt = this.zeigerZahl > 0 || document.hidden || this.frei;      // angehalten bleibt angehalten, bis der Besucher fortsetzt
      if (!haelt) {
        this.haltZeit += dt;
        if (!this.optik && !this.frei && this.gueteFahrt >= 1) { this.zielSt.z = this.basis.z + 0.0052 * this.haltZeit; this.einpassen(this.zielSt, this.maxNah(1)); }   // ganz langsames Näherkommen
        if (this.haltZeit >= this.haltDauer) { this.gehe(this.i + 1); }
      }
      if (this.i < this.n && this.striche[this.i]) this.striche[this.i].style.transform = 'scaleX(' + klemme(this.haltZeit / this.haltDauer, 0, 1) + ')';
      if (!this.frei) lebt = true;
    }

    // Ist-Kamera folgt weich (kritisch gedämpft): nie ein Ruck, auch wenn mitten im Flug umgesteuert wird
    if (this.ruhig) { this.z = kopie(this.zielSt); }
    else {
      e = Math.exp(-w * dt); var ruhe = true;
      for (k in this.z) {
        d = this.z[k] - this.zielSt[k]; var v = this.gesch[k], tmp = (v + w * d) * dt;
        this.z[k] = this.zielSt[k] + (d + tmp) * e; this.gesch[k] = (v - w * tmp) * e;
        var mass = (k === 'ox' || k === 'oy') ? 0.05 : 0.00004;
        if (Math.abs(this.z[k] - this.zielSt[k]) > mass || Math.abs(this.gesch[k]) > mass * 4) ruhe = false;
      }
      this.ruhe = ruhe;
      if (!ruhe) bewegt = true;
      else if (!this.flug) { for (k in this.z) { this.z[k] = this.zielSt[k]; this.gesch[k] = 0; } }
    }
    st = kopie(this.z);
    if (this.haelt()) this.einpassen(st, this.maxNah(1));

    // Kacheln nachladen und hochladen
    var neu = this.ladeSchritt(t);
    // Optik: Blende, Schärfe und der kleine Versatz der Kamera
    var fb = this.optikSchritt(st, dt, t), fo = this.fok; if (fb) bewegt = true;
    var g = this.gemalt, schnell = !!this.flug || !this.ruhe || this.zeigerZahl > 0 || (fb > 1 && this.gueteFahrt < 1);
    var gleich = g && !neu && !this.blendet && g.q === (schnell ? this.gueteFahrt : 1) && g.vw === this.vw && g.vh === this.vh &&
      Math.abs(g.y - st.y) < 1e-7 && Math.abs(g.p - st.p) < 1e-7 && Math.abs(g.z - st.z) < 1e-7 && Math.abs(g.ox - st.ox) < 0.01 && Math.abs(g.oy - st.oy) < 0.01 &&
      g.op === !!this.optik && Math.abs(g.ff - fo.f) < 1e-4 && Math.abs(g.fa - fo.a) < 1e-3 && Math.abs(g.fx - fo.cx) < 1e-5 && Math.abs(g.fy - fo.cy) < 1e-5;
    var blendet = this.blendet;
    if (!gleich) {
      blendet = this.blendet = this.zeichne(st, t, schnell); g = this.gemalt = kopie(st); g.q = this.guete; g.vw = this.vw; g.vh = this.vh;
      g.op = !!this.optik; g.ff = fo.f; g.fa = fo.a; g.fx = fo.cx; g.fy = fo.cy;
    }
    if (this.zeigerZahl > 0) lebt = true;

    // Tempo messen: wird es zu langsam, rechnet die Fahrt mit weniger Bildpunkten und schärft im Stand nach
    if (!gleich && !this.flach && (schnell || (fb && this.gueteFahrt >= 1))) {
      var zt = this.zeiten || (this.zeiten = []); zt.push(Math.min(roh, 100)); if (zt.length > 24) zt.shift();
      if (zt.length === 24) {          // mittlere Bildzeit der letzten 24 Bilder (einzelne Aussetzer zählen nicht)
        this.dtMittel = zt.slice().sort(function (p, q) { return p - q; })[12];
        if (this.dtMittel > 23 && this.gueteFahrt > 0.5) { this.gueteFahrt = this.optik && this.dtMittel > 34 ? 0.5 : Math.max(0.5, this.gueteFahrt - 0.25); zt.length = 0; }
        else if (this.dtMittel > 28 && this.optik && !this.einfach && !Nah.fest) { this.optikWeg(); zt.length = 0; }   // immer noch zu langsam: ohne Schärfe-Spiel weiter, dafür flüssig
      }
      Nah.mess = { ms: this.dtMittel, guete: this.gueteFahrt, optik: !!this.optik, schritte: this.schritte || 0, einfach: !!this.einfach };
    }
    if (this.phase === 'zu' && this.zuEnde && this.auf <= 0 && (this.ruhe || this.ruhig || this.dom.classList.contains('nah-blende') || (this.zuSeit = (this.zuSeit || t)) < t - 400)) {
      if (this.dom.classList.contains('nah-blende')) { this.abbau(); return false; }
      if (!this.weg) { this.weg = t; this.dom.classList.add('nah-weg'); }
      else if (t - this.weg > 240) { this.abbau(); return false; }
    }
    return !!(bewegt || lebt || neu || blendet || this.fertig.length || this.phase === 'zu');
  };

  // Blende: öffnet sich vom Bild auf der Seite zum ganzen Bildschirm
  P.setzeAusschnitt = function () {
    var a = weich(this.auf), h = this.held;
    if (this.phase === 'warte') return;
    if (this.dom.classList.contains('nah-blende')) { this.dom.style.opacity = a; this.grundEl.style.opacity = 1; return; }
    this.grundEl.style.opacity = a;
    var ziel = this.flach ? this.flachBild : this.cv;
    if (h && a < 1) ziel.style.clipPath = 'inset(' + (h.rand.o * (1 - a)) + 'px ' + (h.rand.r * (1 - a)) + 'px ' + (h.rand.u * (1 - a)) + 'px ' + (h.rand.l * (1 - a)) + 'px)';
    else ziel.style.clipPath = '';
  };

  /* ----- Zeichnen mit WebGL ----- */
  P.glStart = function () {
    var opt = { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: 'default' };
    var gl = null, zwei = true, cv = this.cv, b = this;
    try { if (Nah.ohneGL) throw 0; gl = Nah.ohneZwei ? null : cv.getContext('webgl2', opt); if (!gl) { zwei = false; gl = cv.getContext('webgl', opt) || cv.getContext('experimental-webgl', opt); } } catch (e) { gl = null; }
    var ohne = function () { b.gl = null; b.dom.insertBefore(b.flachBild, b.cv); b.cv.style.display = 'none'; return false; };
    if (!gl) return ohne();
    this.gl = gl; this.zwei = zwei;
    // Ecke eines Rechtecks im Foto -> Bildschirm; v = Ort im Foto (Bildpunkte), wie ihn die unbewegte Kamera sieht
    var vs = 'EIN vec2 a;uniform mat3 m;uniform vec4 r;AUS vec2 v;' +
      'void main(){vec2 p=mix(r.xy,r.zw,a);vec3 c=m*vec3(p,1.0);v=p;gl_Position=vec4(c.xy,0.0,c.z);}';
    var kopf = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
    // Raumtiefe: Die Kamera ist ein Stück versetzt, Nahes wandert dabei weiter als Fernes. Der Versatz folgt einer geglätteten Tiefe,
    // in der jeder Gegenstand samt einem Saum um ihn herum eine Tiefe hat: Er bleibt starr, und an seinen Kanten reißt nichts auf.
    // Der Hintergrund dicht neben ihm wird dafür ein wenig gedehnt. Gesucht ist die Stelle im Foto, die nach dem Versatz hier landet.
    var versatz = 'vec2 p=v;if(n>0.5){float hs=HOLE(Tw,clamp(v/g,0.0,1.0)).r;for(int l=0;l<4;l++){hs=HOLE(Tw,clamp((v+hs*q)/g,0.0,1.0)).r;}p=clamp(v+hs*q,vec2(0.5),g-0.5);}';
    // Schärfe: Wie groß ist der Unschärfekreis an dieser Stelle? Scharf bleibt nur, was in der Schärfeebene liegt und nicht von Unscharfem davor überdeckt wird.
    // Die Tiefenkarte hat drei Werte: Rot = Tiefe des Hintergrunds, Grün = dieselbe, Nahes etwas verbreitert (direkt an der Kante von etwas Unscharfem
    // davor bleibt nichts scharf, sonst zöge sich eine scharfe Linie darum), Blau = hier steht ein freigestellter Gegenstand (eine Armatur).
    // Wo so ein Gegenstand steht, zeigt das scharfe Foto ihn nur, solange er selbst in der Schärfe liegt (ob); sonst kommt er als eigene Ebene darüber.
    var kern = 'float fuss=0.0;float scharf(vec2 w,float px){vec3 td=TIEFE(w);fuss=td.b;float coc=max(0.0,abs(td.r-f.x)-tz)*f.y;vec2 wc=clamp(w,hc,1.0-hc);' +
      'float cv=mix(HOLE(D,d0.xy+wc*d0.zw).r,HOLE(D,d1.xy+wc*d1.zw).r,f.z);' +
      'float cn=max(0.0,td.g-f.x-tz)*f.y;' +
      'float so=mix(1.0,px<ob.x?ob.y:ob.z,td.b);' +
      'return (1.0-smoothstep(0.7,2.2,coc))*(1.0-cv)*(1.0-smoothstep(1.0,3.0,cn))*sw*so;}';
    var fs = kopf + 'uniform sampler2D s;uniform sampler2D T;uniform sampler2D Tw;uniform sampler2D S0;uniform sampler2D S1;uniform sampler2D D;' +
      'uniform vec4 k;uniform vec4 kt;uniform vec4 f;uniform vec4 d0;uniform vec4 d1;uniform vec2 g;uniform vec2 q;uniform vec2 hc;uniform vec3 ob;uniform float tz;uniform float sw;' +
      'uniform float n;uniform float o;uniform float e;uniform float lb;EIN vec2 v;FARBE HELFER' + kern +
      'void main(){' + versatz +
      'if(p.x<k.x-0.5||p.y<k.y-0.5||p.x>k.z+0.5||p.y>k.w+0.5)discard;' +
      'vec2 w=p/g;float sh=1.0;float sr=1.0;' +
      'if(f.w>0.002){sr=scharf(w,p.x);sh=mix(1.0,sr,f.w);}' +
      'float al=o*(e>0.5?1.0:sh);if(e<-0.5)al=o*f.w*sr*fuss;if(al<0.004)discard;' +      // e<0: das Bild hinter einer Armatur, nur wo sie steht und der Raum dahinter scharf ist
      'vec2 t=(p-k.xy)*kt.xy+kt.zw;vec3 c=KACHEL;' +
      'if(e>0.5&&sh<0.998){vec3 bl=mix(HOLE(S0,w).rgb,HOLE(S1,w).rgb,f.z);c=mix(bl,c,sh);}' +
      'ZIEL=vec4(c*al,al);}';
    // Die freigestellten Gegenstände (Armaturen) als eigene Ebene über dem Hintergrund: Eigenfarbe F und Deckkraft A in voller Auflösung.
    // Unscharf wird die Ebene hier selbst gerechnet, stufenlos nach ihrem Abstand zur Schärfeebene: 16 Proben auf einer Kreisscheibe.
    // Gemischt wird im Licht (nicht in den gespeicherten Farbwerten), damit eine dunkle Armatur vor hellem Grund so schmal bleibt wie im Foto.
    // bg ist der Hintergrund an dieser Stelle (aus dem Schärfestapel); ausgegeben wird, was darüber gelegt genau das gemischte Bild ergibt.
    var fd = kopf + 'uniform sampler2D T;uniform sampler2D Tw;uniform sampler2D S0;uniform sampler2D S1;uniform sampler2D D;uniform sampler2D F;uniform sampler2D A;' +
      'uniform vec4 f;uniform vec4 d0;uniform vec4 d1;uniform vec2 g;uniform vec2 q;uniform vec2 hc;uniform vec3 ob;uniform float tz;uniform float sw;uniform float n;' +
      'uniform vec4 oa;uniform vec2 ou;EIN vec2 v;FARBE HELFER' + kern +
      'void main(){' + versatz +
      'vec2 uv=(p-oa.xy)*oa.zw;vec3 cs=vec3(0.0);float da=0.0;' +
      'if(ou.x<0.3){vec3 c=NIMM(F,uv,ou.y).rgb;da=NIMM(A,uv,ou.y).r;cs=c*c*da;}' +
      'else{for(int i=0;i<16;i++){float fi=float(i);float rr=sqrt((fi+0.5)/16.0)*ou.x;float th=fi*2.3999632;vec2 t=uv+vec2(cos(th),sin(th))*rr*oa.zw;' +
      'vec3 c=NIMM(F,t,ou.y).rgb;float al=NIMM(A,t,ou.y).r;cs+=c*c*al;da+=al;}cs*=0.0625;da*=0.0625;}' +
      'if(da<0.003)discard;' +
      'vec2 w=p/g;float s1=scharf(w,p.x);float wg=f.w*(1.0-s1*fuss);' +
      'vec3 bg=mix(HOLE(S0,w).rgb,HOLE(S1,w).rgb,f.z);' +
      'vec3 og=sqrt(bg*bg*(1.0-da)+cs);' +
      'ZIEL=vec4((og-bg*(1.0-da))*wg,da*wg);}';
    // Das einfache Programm: die Kamera ohne Optik. Es ist sehr sparsam und läuft auch dort, wo das große zu schwer ist.
    var vs1 = 'EIN vec2 a;uniform mat3 m;uniform vec4 r;uniform vec4 k;uniform vec4 kt;AUS vec2 v;' +
      'void main(){vec2 p=mix(r.xy,r.zw,a);vec3 c=m*vec3(p,1.0);v=(p-k.xy)*kt.xy+kt.zw;gl_Position=vec4(c.xy,0.0,c.z);}';
    var fs1 = kopf +
      'uniform sampler2D s;uniform float o;uniform float bi;EIN vec2 v;FARBE void main(){vec3 c=NIMM(s,v,bi).rgb;ZIEL=vec4(c*o,o);}';
    function fuer(q, frag, helfer) {
      if (zwei) return '#version 300 es\n' + q.replace(/EIN/g, 'in').replace(/AUS/g, 'out').replace('FARBE', 'out vec4 farbe;').replace('ZIEL', 'farbe')
        .replace(/TIEFE\(/g, 'tiefe(').replace(/HOLE\(/g, 'hole(').replace(/NIMM\(/g, 'texture(')
        .replace('HELFER', frag && helfer ? 'vec3 tiefe(vec2 x){return textureLod(T,x,0.0).rgb;}vec4 hole(sampler2D x,vec2 y){return textureLod(x,y,0.0);}' : '')
        .replace('KACHEL', 'textureGrad(s,t,dFdx(v)*kt.xy*lb,dFdy(v)*kt.xy*lb).rgb');
      return q.replace(/EIN/g, frag ? 'varying' : 'attribute').replace(/AUS/g, 'varying').replace('FARBE', '').replace('ZIEL', 'gl_FragColor')
        .replace(/TIEFE\(/g, 'tiefe(').replace(/NIMM\(/g, 'texture2D(').replace('HELFER', frag && helfer ? 'vec3 tiefe(vec2 x){return texture2D(T,x).rgb;}' : '')
        .replace(/HOLE\(/g, 'texture2D(').replace('KACHEL', 'texture2D(s,t).rgb');
    }
    var fehl = '';
    function sh(art, q) { var s = gl.createShader(art); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) fehl = gl.getShaderInfoLog(s) || 'Fehler'; return s; }
    function programm(v, f, helfer) {
      var p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, fuer(v, false, false))); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fuer(f, true, helfer)));
      gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { Nah.fehler = fehl || gl.getProgramInfoLog(p); return null; }
      return p;
    }
    function orte(p, namen) { var u = {}; for (var i = 0; i < namen.length; i++) u[namen[i]] = gl.getUniformLocation(p, namen[i]); return u; }
    var p1 = this.p1 = programm(vs1, fs1, false); if (!p1) return ohne();
    var u1 = this.u1 = orte(p1, ['m', 'r', 'k', 'kt', 'o', 'bi', 's']);
    gl.useProgram(p1); gl.uniform1i(u1.s, 0); gl.uniform1f(u1.bi, -0.3);
    // Das große Programm: Schärfe und Raumtiefe. Baut es ein Gerät nicht, bleibt es beim einfachen.
    var p = this.p0 = this.s.optik && optikErlaubt() ? programm(vs, fs, true) : null;
    if (p) {
      gl.useProgram(p);
      var u = this.u = orte(p, ['m', 'r', 'k', 'kt', 'f', 'd0', 'd1', 'g', 'q', 'hc', 'n', 'o', 'e', 'lb', 's', 'T', 'Tw', 'S0', 'S1', 'D', 'tz', 'ob', 'sw']);
      gl.uniform1i(u.s, 0); gl.uniform1i(u.T, 1); gl.uniform1i(u.S0, 2); gl.uniform1i(u.S1, 3); gl.uniform1i(u.D, 4); gl.uniform1i(u.Tw, 5);
      gl.uniform2f(u.g, this.W, this.H); gl.uniform1f(u.lb, Math.pow(2, -0.3)); gl.uniform2f(u.hc, 0, 0);
      gl.uniform4f(u.f, 0, 0, 0, 0); gl.uniform2f(u.q, 0, 0); gl.uniform1f(u.n, 0); gl.uniform3f(u.ob, 0, 1, 1);
      if (this.s.optik.dinge) {       // das Programm für die Armaturen; baut es ein Gerät nicht, bleibt es bei der einfachen Kamera
        var p2 = this.p2 = programm(vs, fd, true);
        if (!p2) p = this.p0 = null;
        else {
          gl.useProgram(p2);
          var u2 = this.u2 = orte(p2, ['m', 'r', 'f', 'd0', 'd1', 'g', 'q', 'hc', 'n', 'T', 'Tw', 'S0', 'S1', 'D', 'F', 'A', 'tz', 'ob', 'sw', 'oa', 'ou']);
          gl.uniform1i(u2.T, 1); gl.uniform1i(u2.S0, 2); gl.uniform1i(u2.S1, 3); gl.uniform1i(u2.D, 4); gl.uniform1i(u2.Tw, 5); gl.uniform1i(u2.F, 6); gl.uniform1i(u2.A, 7);
          gl.uniform2f(u2.g, this.W, this.H); gl.uniform2f(u2.hc, 0, 0);
        }
      }
    }
    var puf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, puf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); b.schliessen(true); });
    return true;
  };
  // art: 'L' = Graustufen (Deckung), 'RGB' = drei Werte (Tiefe), 'glatt' = ohne Verkleinerungsstufen,
  // 'stufen' und 'Lstufen' = immer mit Verkleinerungsstufen (das Bild hat dafür Kantenlängen aus Zweierpotenzen)
  P.textur = function (bild, art) {
    var gl = this.gl, t = gl.createTexture(), fm = art === 'L' || art === 'Lstufen' ? gl.LUMINANCE : art === 'RGB' ? gl.RGB : gl.RGBA;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, fm, fm, gl.UNSIGNED_BYTE, bild);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (art === 'stufen' || art === 'Lstufen' || (this.zwei && !art)) {
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (this.aniso && !art) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    if (bild.close) try { bild.close(); } catch (e) {}
    return t;
  };

  /* ----- Optik: Tiefenkarte, Schärfestapel, Deckung ----- */
  P.ladeOptik = function () {
    var b = this, o = this.s.optik, basis = this.s._basis, v = this.v, teile = [], i;
    var hol = function (name) { return holeBlob(basis + name + v).then(alsBild); };
    teile.push(hol(tiefeName(o))); teile.push(hol(o.deck.datei)); teile.push(hol(o.weich));
    for (i = 0; i < o.f.length; i++) teile.push(hol(stapelName(i)));
    if (o.dinge) { teile.push(hol(o.dinge.farbe)); teile.push(hol(o.dinge.deck)); if (o.dinge.platte) teile.push(hol(o.dinge.platte)); }
    Promise.all(teile).then(function (r) { if (aktiv !== b || !b.gl) return; b.optikRoh = r; b.optikTeil = { st: [] }; b.lauf(); },
      function () { b.optikAus = true; if (aktiv === b) { b.beschrifte(Math.max(0, b.i)); b.lauf(); } });
  };
  P.optikWeg = function () {            // das Gerät schafft die Optik nicht: zurück zur einfachen, scharfen Kamera
    this.optik = null; this.optikRoh = null; this.optikAus = true; this.fokHand = null; this.schub = null; this.markeWeg();
    this.gueteFahrt = 0.75; Nah.optikWeg = true;
    this.beschrifte(Math.max(0, this.i));
  };
  P.optikSchrittLaden = function () {   // je Bild ein Teil an die Grafikkarte, damit nichts stockt
    var r = this.optikRoh, o = this.s.optik, tl = this.optikTeil, gl = this.gl, j = tl.j || 0;
    if (j === 0) {
      try {                             // die Tiefe auch als kleines Feld im Speicher: daraus liest die Kamera, wohin sie scharf stellt
        var c = document.createElement('canvas'); c.width = 624; c.height = 416;
        var x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(r[0], 0, 0, 624, 416);
        var d = x.getImageData(0, 0, 624, 416).data, fe = this.feld = new Uint8Array(624 * 416);
        for (var i = 0; i < fe.length; i++) fe[i] = d[i * 4];
      } catch (e) { this.feld = null; }
      tl.tb = r[0].width || 3120; tl.th = r[0].height || 2080;
      tl.tiefe = this.textur(r[0], 'RGB');
    } else if (j === 1) tl.deck = this.textur(r[1], 'L');
    else if (j === 2) tl.weich = this.textur(r[2], 'L');
    else if (j < 3 + o.f.length) tl.st.push(this.textur(r[j], 'glatt'));
    else if (j === 3 + o.f.length) tl.dingF = this.textur(r[j], 'stufen');
    else if (j === 5 + o.f.length) tl.dingP = this.textur(r[j], 'stufen');      // der Raum hinter den Armaturen in voller Auflösung
    else {
      try {                             // die Deckkraft der Armaturen auch im Speicher: So weiß die Kamera, ob der Zeiger auf einer steht
        var c2 = document.createElement('canvas'); c2.width = o.dinge.b; c2.height = o.dinge.h;
        var x2 = c2.getContext('2d', { willReadFrequently: true }); x2.drawImage(r[j], 0, 0);
        var d2 = x2.getImageData(0, 0, o.dinge.b, o.dinge.h).data, f2 = this.dingFeld = new Uint8Array(o.dinge.b * o.dinge.h);
        for (var i2 = 0; i2 < f2.length; i2++) f2[i2] = d2[i2 * 4];
      } catch (e) { this.dingFeld = null; }
      tl.dingA = this.textur(r[j], 'Lstufen');
    }
    tl.j = j + 1;
    if (tl.j < r.length) return;
    this.optikRoh = null;
    if (!this.feld || (o.dinge && !this.p2)) { this.optikAus = true; return; }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tl.tiefe); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tl.deck);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, tl.weich);
    if (o.dinge) { gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tl.dingF); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tl.dingA); }
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(this.p0); gl.uniform2f(this.u.hc, 0.5 / o.deck.b, 0.5 / o.deck.h);
    if (o.dinge) { gl.useProgram(this.p2); gl.uniform2f(this.u2.hc, 0.5 / o.deck.b, 0.5 / o.deck.h); }
    this.optik = { st: tl.st, f: o.f, A: o.A, dmax: o.dmax, deck: o.deck, zone: o.zone || 0, fahrt: o.fahrt || 0.02, dinge: o.dinge || null, platte: tl.dingP || null };
    if (o.dinge) {                      // Grenze zwischen den Armaturen (von links nach rechts): Links und rechts davon gilt je eine
      var tt = o.dinge.teile.slice().sort(function (p, q) { return p.kasten[0] - q.kasten[0]; });
      this.optik.links = tt[0]; this.optik.rechts = tt[1] || tt[0];
      this.optik.grenze = tt[1] ? (tt[0].kasten[2] + tt[1].kasten[0]) / 2 : 1e9;
    }
    this.fok.f = this.schaerfeZiel(jetzt()); this.fokG = {};
    this.optikSeit = this.phase === 'warte' ? -1e9 : jetzt();      // mitten in der Fahrt fertig geworden: weich einblenden, nicht umspringen
  };
  P.tiefeBei = function (qx, qy) {      // Tiefe an einem Ort im Foto (0 = fern, 1 = nah), Mittelwert der mittleren Nachbarn
    var f = this.feld; if (!f) return 0.5;
    var x = klemme(Math.round(qx / this.W * 624 - 0.5), 1, 622), y = klemme(Math.round(qy / this.H * 416 - 0.5), 1, 414), l = [], i, j;
    for (j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) l.push(f[(y + j) * 624 + x + i]);
    l.sort(function (a, c) { return a - c; });
    return (l[3] + l[4] + l[5]) / 765;
  };
  P.dingBei = function (qx, qy, tol) {  // steht an diesem Ort im Foto eine freigestellte Armatur? tol: so weit daneben zählt noch (Bildpunkte des Fotos)
    var dg = this.optik && this.optik.dinge, fe = this.dingFeld; if (!dg || !fe) return null;
    for (var i = 0; i < dg.teile.length; i++) {
      var t = dg.teile[i], k = t.kasten; if (qx < k[0] - tol || qy < k[1] - tol || qx > k[2] + tol || qy > k[3] + tol) continue;
      for (var j = 0; j < 17; j++) {
        var rr = j === 0 ? 0 : j < 9 ? tol / 2 : tol, x = Math.round(qx + Math.cos(j * 0.7854) * rr), y = Math.round(qy + Math.sin(j * 0.7854) * rr);
        if (x < k[0] || y < k[1] || x >= k[2] || y >= k[3]) continue;
        if (fe[(y - k[1] + t.ort[1]) * dg.b + (x - k[0] + t.ort[0])] > 127) return t;
        if (!tol) break;
      }
    }
    return null;
  };
  P.schaerfeBei = function (qx, qy, tol) {   // Tiefe, auf die die Kamera scharf stellt, wenn sie auf diesen Ort im Foto zielt
    var d = this.dingBei(qx, qy, tol || 0); return d ? d.tiefe : this.tiefeBei(qx, qy);
  };
  P.schaerfeZiel = function (t) {       // worauf die Kamera jetzt scharf stellt
    this.fokEil = false;
    if (this.fokHand != null) { this.fokEil = true; return this.fokHand; }      // der Besucher hat scharf gestellt: das gilt, bis es weitergeht
    var b = this, i = klemme(this.i, 0, this.n - 1), a = this.s.stationen[i], p = (this.hoch && a.hoch && a.hoch.scharf) || a.scharf;
    var wert = function (e) { return typeof e === 'number' ? e : b.schaerfeBei(e[0], e[1]); };      // ein Ort im Foto oder gleich eine Tiefe
    var f1 = p ? wert(p[p.length - 1]) : this.schaerfeBei(a.x, a.y);      // das Motiv der Station
    // Die Schärfe eilt der Kamera voraus: Sie wandert schon unterwegs zum nächsten Motiv und steht dort, bevor die Kamera ankommt.
    var fl = this.flug;
    if (fl && !this.ruhig && this.fokVon != null && this.i < this.n) { this.fokEil = true; return misch(this.fokVon, f1, glatt(0.08, 0.5, fl.t / fl.T)); }
    return f1;
  };
  P.optikSchritt = function (st, dt, t) {
    var op = this.optik, fo = this.fok, gs = this.fokG;
    if (!op) { fo.a = 0; fo.cx = fo.cy = 0; return 0; }
    var K = this.K, k = this.sichtKasten(), minZ = Math.log(K.f * Math.max(k.b / this.W, k.h / this.H));
    var sl = this.vw + 'x' + this.vh, zn = 9, j, schubLebt = 0;        // Blende: in der Totale alles scharf (das Foto, wie es ist), an jeder Station ganz offen
    if (this.blendeFuer !== sl) { for (j = 0; j < this.n; j++) zn = Math.min(zn, this.zielVon(j).z); this.blendeFuer = sl; this.blendeZ = zn; this.blendeZ0 = Math.max(minZ, this.zielVon(this.n).z); }
    var z0 = this.blendeZ0, auf = glatt(0.12, 0.85, (st.z - z0) / Math.max(0.25, this.blendeZ - z0));   // 0 im Ruhebild (Anfang und Schluss), 1 an den Stationen
    var ein = this.ruhig ? 1 : weich((t - this.optikSeit) / 900); auf *= ein; if (ein < 1) schubLebt = 1;
    var offen = auf > 0.25; if (offen !== this.offen) { this.offen = offen; this.zustand(); if (!offen && this.folgt) this.markeWeg(); }
    if (this.frei) this.mausSchaerfe(st);
    var zf = this.schaerfeZiel(t), zx = 0, zy = 0, bew = 0;
    if (!this.ruhig && this.phase !== 'zu') {
      var mas = 0.3 + 0.7 * auf, i = this.i, a = i >= 0 && i < this.n ? this.s.stationen[i] : null, s = 0;
      var ri = a && a.fahrt ? a.fahrt : [i % 2 ? -1 : 1, 0];
      if (a && this.gueteFahrt >= 1) s = this.frei ? this.fahrtS : (this.phase === 'halt' ? -1 + 2 * klemme(this.haltZeit / this.haltDauer, 0, 1) : -1);
      this.fahrtS = s;
      zx = ri[0] * op.fahrt * s * mas; zy = ri[1] * op.fahrt * s * mas;
      var sb = this.schub;            // mit dem Finger gezogen: die Kamera rückt ein Stück mit zur Seite und kommt ruhig zurück
      if (sb) {
        if (!this.zeigerZahl) { var ab = Math.exp(-dt / 0.9); sb.x *= ab; sb.y *= ab; }
        zx += sb.x * mas; zy += sb.y * mas;
        if (Math.abs(sb.x) + Math.abs(sb.y) < 3e-4) this.schub = null; else schubLebt = 1;
      }
    }
    var fe = Nah.fest; if (fe) { if (fe.f != null) zf = fe.f; if (fe.cx != null) { zx = fe.cx; zy = fe.cy || 0; } if (fe.a != null) auf = fe.a; }
    if (this.ruhig || fe && fe.hart) { fo.f = zf; fo.cx = zx; fo.cy = zy; fo.w = 0; }
    else {
      bew = feder(fo, gs, 'f', zf, this.fokEil ? 7 : 3.6, dt, 2e-4);
      bew = feder(fo, gs, 'cx', zx, 3.0, dt, 2e-5) || bew; bew = feder(fo, gs, 'cy', zy, 3.0, dt, 2e-5) || bew;
      // Solange die Schärfe schnell wandert, zeigt die Seite nur die weich gerechneten Bilder; das gestochen Scharfe kommt, sobald sie ankommt.
      // So blitzt unterwegs nichts einzeln auf (die geschätzte Tiefe ist an Kanten nie ganz genau), und es wirkt wie eine Kamera, die scharf stellt.
      var eil = glatt(0.3, 1.0, Math.abs(gs.f || 0)), w0 = fo.w || 0;
      fo.w = eil >= w0 ? Math.min(eil, w0 + dt / 0.09) : Math.max(eil, w0 - dt / 0.24);
      if (fo.w > 0.001) bew = 1; else fo.w = 0;
    }
    fo.a = auf;
    var sucht = !!this.folgt && Math.abs(fo.f - zf) > 0.02;      // der Rahmen am Zeiger ist etwas weiter, solange die Kamera noch scharf stellt
    if (sucht !== this.sucht) { this.sucht = sucht; this.scharfEl.classList.toggle('nah-scharf-sucht', sucht); }
    return bew || schubLebt ? (Math.abs(fo.f - zf) > 0.004 ? 2 : 1) : 0;
  };
  P.tipp = function (sx, sy, finger) {  // ins Bild getippt: Die Fahrt hält an. Aus der Nähe stellt die Kamera dort scharf, aus der Ferne geht sie dorthin.
    var q = this.quelle(this.z, sx, sy); if (!q) return;
    q[0] = klemme(q[0], 0, this.W); q[1] = klemme(q[1], 0, this.H);
    var zNah = this.zielVon(0).z - 0.1, nah = this.z.z >= zNah - 0.3;
    this.uebernehmen(); this.nurPause = false;
    if (this.optik) this.fokHand = this.schaerfeBei(q[0], q[1], (finger ? 15 : 9) * K0(this, this.z) * this.dpr);      // eine schmale Armatur trifft man auch knapp daneben
    if (nah) {
      if (this.optik && !finger && !this.ruhig) { this.schwebe(sx, sy); if (!this.folgt) this.zeigeMarke(sx, sy); }      // Maus: der Rahmen bleibt am Zeiger
      else if (this.optik) this.zeigeMarke(sx, sy);                                                                        // Finger: kurzes Zeichen an der Stelle
      this.lauf(); return;
    }
    var K = this.K, k = this.sichtKasten(), dx = (q[0] - K.cx) / K.f, dy = (q[1] - K.cy) / K.f, st = kopie(this.zielSt);
    st.z = Math.max(st.z, zNah);
    if (this.flach) { var F = Math.exp(st.z); st.ox = k.x - F * dx; st.oy = k.y - F * dy; }
    else { st.y = Math.atan(dx); st.p = Math.atan(dy / Math.sqrt(1 + dx * dx)); st.ox = k.x; st.oy = k.y; }
    this.einpassen(st, this.maxNah(1));
    this.marke = (this.marke || 0) + 1; this.ladeFuer(st, 9);
    if (this.ruhig) { this.zielSt = st; this.z = kopie(st); }
    else { this.flug = this.planeFlug(this.z, st, 0, true); if (this.phase === 'halt') this.phase = 'flug'; }
    this.lauf();
  };

  P.zeichne = function (st, t, bewegt) {
    if (this.flach) return this.zeichneFlach(st);
    var gl = this.gl, K = this.K, W = this.W, H = this.H, cv = this.cv, u = this.u, op = this.optik, fo = this.fok;
    var q = bewegt ? this.gueteFahrt : 1; this.guete = q;
    var bw = Math.max(2, Math.round(this.vw * this.dpr * q)), bh = Math.max(2, Math.round(this.vh * this.dpr * q));
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
    gl.viewport(0, 0, bw, bh); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.grund) return false;
    // Wie fein muss es sein? Quellpixel je Gerätepixel in Blickrichtung
    var a = achsen(st), v = a.v, t2 = (v[0] * v[0] + v[1] * v[1]) / (v[2] * v[2]);
    var fein = K.f / Math.exp(st.z) * Math.sqrt(1 + t2) / (this.dpr * q), sw = this.dpr >= 2.5 ? 1.4 : 1.8;
    // Optik für dieses Bild
    var qx = 0, qy = 0, n = 0, ex = 0, einfach = true;
    if (op) {
      qx = K.f * fo.cx * op.dmax; qy = K.f * fo.cy * op.dmax; var ql = Math.sqrt(qx * qx + qy * qy);
      if (ql > 0.4) { n = 1; ex = ql + 2; }      // Kamera versetzt: Das Foto wird nach der geglätteten Tiefe verschoben
      einfach = fo.a <= 0.002 && n === 0;      // Blende zu, Kamera am Platz: das Foto, wie es ist
    }
    this.einfach = einfach;
    if (einfach) { u = this.u1; qx = qy = 0; n = 0; ex = 0; }
    gl.useProgram(einfach ? this.p1 : this.p0);
    gl.uniformMatrix3fv(u.m, false, this.matrix(st));
    if (!einfach) {
      var fs = op.f, i0 = 0, dk = op.deck; while (i0 < fs.length - 2 && fo.f > fs[i0 + 1]) i0++;
      var mi = klemme((fo.f - fs[i0]) / (fs[i0 + 1] - fs[i0]), 0, 1), i1 = i0 + 1;
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, op.st[i0]); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, op.st[i1]); gl.activeTexture(gl.TEXTURE0);
      var D0 = [(i0 % dk.spalten) / dk.spalten, Math.floor(i0 / dk.spalten) / dk.zeilen, 1 / dk.spalten, 1 / dk.zeilen];
      var D1 = [(i1 % dk.spalten) / dk.spalten, Math.floor(i1 / dk.spalten) / dk.zeilen, 1 / dk.spalten, 1 / dk.zeilen];
      // Armaturen: Unschärfekreis jeder Armatur (Bildpunkte des Fotos) und wie weit das scharfe Foto sie noch selbst zeigt
      var ob = [0, 1, 1], kreis = function (tl) { return op.A * Math.max(0, Math.abs(tl.tiefe - fo.f) - op.zone); };
      if (op.dinge) ob = [op.grenze, 1 - glatt(0.7, 2.2, kreis(op.links) / fein), 1 - glatt(0.7, 2.2, kreis(op.rechts) / fein)];
      var setze = function (u) {
        gl.uniform4f(u.f, fo.f, op.A / fein, mi, fo.a); gl.uniform1f(u.tz, op.zone); gl.uniform1f(u.sw, 1 - (fo.w || 0));
        gl.uniform4f(u.d0, D0[0], D0[1], D0[2], D0[3]); gl.uniform4f(u.d1, D1[0], D1[1], D1[2], D1[3]); gl.uniform3f(u.ob, ob[0], ob[1], ob[2]);
      };
      setze(u);
    }
    gl.uniform2f(u.q, qx, qy); gl.uniform1f(u.n, n); this.schritte = n;
    // Stufe 2: das ganze Foto (und, wo unscharf, der Schärfestapel)
    gl.bindTexture(gl.TEXTURE_2D, this.grund);
    gl.uniform4f(u.r, -ex, -ex, W + ex, H + ex); gl.uniform4f(u.k, 0, 0, W, H); gl.uniform4f(u.kt, 1 / W, 1 / H, 0, 0);
    gl.uniform1f(u.o, 1); gl.uniform1f(u.e, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.uniform1f(u.e, 0);
    var voll = { x: 0, y: 0, b: this.vw, h: this.vh }, r = this.umriss(st, voll) || { x0: 0, y0: 0, x1: W, y1: H };
    var blendet = false, z, kg = K.kachel, rd = K.rand, ges = kg + 2 * rd;
    this.feinStufe = fein < sw + 0.2 ? 0 : fein < 4.2 ? 1 : 2;
    for (z = 1; z >= 0; z--) {
      var deck = z === 1 ? klemme((4.2 - fein) / 0.4, 0, 1) : klemme((sw + 0.2 - fein) / 0.2, 0, 1);
      if (deck <= 0) continue;
      var mass = 1 << z, kq = kg * mass;
      var x0 = klemme(Math.floor((r.x0 - ex) / kq), 0, W / kq - 1), x1 = klemme(Math.floor((r.x1 + ex) / kq), 0, W / kq - 1);
      var y0 = klemme(Math.floor((r.y0 - ex) / kq), 0, H / kq - 1), y1 = klemme(Math.floor((r.y1 + ex) / kq), 0, H / kq - 1);
      gl.uniform4f(u.kt, 1 / (mass * ges), 1 / (mass * ges), rd / ges, rd / ges);
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
        var ka = this.kacheln[z + '-' + x + '-' + y];
        if (!ka || ka.zustand !== 2) continue;
        var o = klemme((t - ka.seit) / 260, 0, 1); if (o < 1) blendet = true;
        ka.zuletzt = t;
        gl.bindTexture(gl.TEXTURE_2D, ka.tex);
        gl.uniform4f(u.r, x * kq - ex, y * kq - ex, (x + 1) * kq + ex, (y + 1) * kq + ex); gl.uniform4f(u.k, x * kq, y * kq, (x + 1) * kq, (y + 1) * kq);
        gl.uniform1f(u.o, o * deck);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    // Hinter einer unscharfen Armatur: der Raum in voller Auflösung (das Foto ohne Armatur). Ohne dieses Bild käme er dort aus dem
    // kleineren Schärfebild und wäre rund um die Armatur eine Spur weicher als daneben.
    if (!einfach && op.dinge && op.platte && fo.a > 0.002) {
      var dp = op.dinge;
      gl.bindTexture(gl.TEXTURE_2D, op.platte); gl.uniform1f(u.e, -1); gl.uniform3f(u.ob, 0, 1, 1);
      gl.uniform4f(u.kt, 1 / dp.b, 1 / dp.h, 0, 0);
      for (var pi = 0; pi < dp.teile.length; pi++) {
        var tp = dp.teile[pi], kp = tp.kasten, weg = 1 - (tp === op.links ? ob[1] : ob[2]);
        if (weg < 0.004 || kp[2] < r.x0 - ex || kp[0] > r.x1 + ex || kp[3] < r.y0 - ex || kp[1] > r.y1 + ex) continue;
        gl.uniform4f(u.r, kp[0] - ex, kp[1] - ex, kp[2] + ex, kp[3] + ex); gl.uniform4f(u.k, kp[0], kp[1], kp[2], kp[3]);
        gl.uniform4f(u.kt, 1 / dp.b, 1 / dp.h, tp.ort[0] / dp.b, tp.ort[1] / dp.h);
        gl.uniform1f(u.o, weg);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.uniform1f(u.e, 0); gl.uniform3f(u.ob, ob[0], ob[1], ob[2]);
    }
    // Die Armaturen als eigene Ebene darüber: scharf mit weicher, genauer Kante, sonst so unscharf, wie es ihr Abstand zur Schärfeebene verlangt
    if (!einfach && op.dinge && fo.a > 0.002) {
      var u2 = this.u2, dg = op.dinge, lam = Math.log(fein) / Math.LN2;
      gl.useProgram(this.p2); gl.uniformMatrix3fv(u2.m, false, this.matrix(st)); setze(u2);
      gl.uniform2f(u2.q, qx, qy); gl.uniform1f(u2.n, n);
      for (var di = 0; di < dg.teile.length; di++) {
        var tl = dg.teile[di], kk = tl.kasten, rk = kreis(tl), rd2 = rk * 1.1 + ex + 2;
        if (kk[2] + rd2 < r.x0 - ex || kk[0] - rd2 > r.x1 + ex || kk[3] + rd2 < r.y0 - ex || kk[1] - rd2 > r.y1 + ex) continue;      // nicht im Bild
        // Verkleinerungsstufe: Jede der 16 Proben soll etwa ein Viertel der Scheibe abdecken, dann wird die Unschärfe glatt
        var stufe = rk < 0.3 ? -0.3 : Math.max(0, Math.log(Math.max(1, 0.5 * rk)) / Math.LN2 - lam);
        gl.uniform4f(u2.r, kk[0] - rd2, kk[1] - rd2, kk[2] + rd2, kk[3] + rd2);
        gl.uniform4f(u2.oa, kk[0] - tl.ort[0], kk[1] - tl.ort[1], 1 / dg.b, 1 / dg.h);
        gl.uniform2f(u2.ou, rk * 0.93, stufe);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    // im Stand: was jetzt zu sehen ist, in voller Feinheit anfordern
    if (!bewegt || this.frei) this.ladeFuer(st, 6);
    return blendet;
  };
  P.zeichneFlach = function (st) {     // ohne WebGL: dasselbe Foto als einfaches Bild, verschoben und vergrößert
    var K = this.K, m = Math.exp(st.z) / K.f, b = this.flachBild;
    b.style.width = this.W + 'px'; b.style.height = this.H + 'px';
    b.style.transform = 'translate(' + (this.vw / 2 + st.ox - m * K.cx) + 'px,' + (this.vh / 2 + st.oy - m * K.cy) + 'px) scale(' + m + ')';
    return false;
  };

  /* ----- Kacheln laden ----- */
  P.ladeFuer = function (st, rang) {
    if (this.flach) return;
    var K = this.K, a = achsen(st), v = a.v, t2 = (v[0] * v[0] + v[1] * v[1]) / (v[2] * v[2]);
    var fein = K.f / Math.exp(st.z) * Math.sqrt(1 + t2) / this.dpr;
    if (fein >= (this.dpr >= 2.5 ? 1.6 : 2.0)) return;
    var r = this.umriss(st, this.sichtKasten()); if (!r) return;
    var kq = K.kachel, x0 = klemme(Math.floor(r.x0 / kq), 0, this.W / kq - 1), x1 = klemme(Math.floor(r.x1 / kq), 0, this.W / kq - 1);
    var y0 = klemme(Math.floor(r.y0 / kq), 0, this.H / kq - 1), y1 = klemme(Math.floor(r.y1 / kq), 0, this.H / kq - 1);
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) this.brauche(0, x, y, rang);
  };
  P.brauche = function (z, x, y, rang) {
    var id = z + '-' + x + '-' + y, ka = this.kacheln[id];
    if (!ka) ka = this.kacheln[id] = { id: id, z: z, x: x, y: y, zustand: 0, rang: rang, zuletzt: 0 };
    ka.marke = this.marke || 0;
    if (ka.zustand === 0) { if (this.warteschlange.indexOf(ka) < 0) this.warteschlange.push(ka); if (rang > ka.rang) ka.rang = rang; this.lauf(); }
  };
  P.ladeSchritt = function (t) {
    var b = this, neu = false;
    while (this.laedt < 4 && this.warteschlange.length) {
      this.warteschlange.sort(function (p, q) { return p.rang - q.rang; });
      var ka = this.warteschlange.pop(); if (ka.zustand !== 0) continue;
      ka.zustand = 1; this.laedt++;
      (function (ka) {
        var url = b.s._kb + 'z' + ka.id + '.webp' + b.v;
        holeBlob(url).then(function (bl) { return window.createImageBitmap ? createImageBitmap(bl).catch(function () { return alsImg(bl); }) : alsImg(bl); })
          .then(function (bild) { b.laedt--; if (aktiv !== b) return; ka.bild = bild; b.fertig.push(ka); b.lauf(); },
            function () { b.laedt--; ka.fehl = (ka.fehl || 0) + 1; ka.zustand = ka.fehl > 1 ? 3 : 0; ka.rang = -1; });
      })(ka);
    }
    if (this.optikRoh && this.gl && this.grund) { this.optikSchrittLaden(); neu = true; }
    else if (this.fertig.length && this.gl) {      // je Bild höchstens eine Kachel an die Grafikkarte geben
      var k = this.fertig.shift();
      k.tex = this.textur(k.bild); k.bild = null; k.zustand = 2; k.seit = this.phase === 'warte' ? -1e9 : t; k.zuletzt = t; neu = true;
      this.raeume(t);
    }
    return neu;
  };
  P.raeume = function (t) {            // Speicher schonen: alte feine Kacheln freigeben
    var grenze = this.vw < 760 ? 14 : 28, liste = [], id;
    for (id in this.kacheln) { var k = this.kacheln[id]; if (k.z === 0 && k.zustand === 2) { if (t - k.zuletzt < 700 || k.marke === this.marke) grenze--; else liste.push(k); } }
    grenze = Math.max(0, grenze);
    if (liste.length <= grenze) return;
    liste.sort(function (a, c) { return a.zuletzt - c.zuletzt; });
    for (var i = 0; i < liste.length - grenze; i++) { this.gl.deleteTexture(liste[i].tex); liste[i].tex = null; liste[i].zustand = 0; liste[i].rang = -1; }
  };

  /* ----- Bedienung ----- */
  P.hoere = function () {
    var b = this, d = this.dom, weg = [];
    function an(ziel, art, f, opt) { ziel.addEventListener(art, f, opt); weg.push(function () { ziel.removeEventListener(art, f, opt); }); }
    this.entferneHoerer = function () { weg.forEach(function (f) { f(); }); };
    an(this.zu, 'click', function () { b.schliessen(); });
    an(this.vorKnopf, 'click', function () { b.zurueck(); });
    an(this.weiterKnopf, 'click', function () { b.weiter(); });
    an(this.haltKnopf, 'click', function () { if (b.frei) b.fortsetzen(); else b.anhalten(); });
    an(this.nochmal, 'click', function () { if (b.i >= b.n && b.frei) { b.gehe(b.n); return; } b.gehe(0); b.weiterKnopf.focus({ preventScroll: true }); });
    if (this.terminLink) an(this.terminLink, 'click', function (e) {
      var h = b.terminLink.getAttribute('href'); if (h.charAt(0) !== '#') return;
      e.preventDefault(); b.nachher = function () { var z = document.querySelector(h); if (z) z.scrollIntoView({ behavior: b.ruhig ? 'auto' : 'smooth', block: 'start' }); };
      b.schliessen(false, true);
    });
    an(window, 'keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); b.schliessen(); return; }
      var imKnopf = e.target && /^(BUTTON|A)$/.test(e.target.tagName);
      if (e.key === ' ' && !imKnopf) { e.preventDefault(); if (b.ruhig || b.i >= b.n) b.weiter(); else if (b.frei) b.fortsetzen(); else b.anhalten(); }
      else if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); b.weiter(); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); b.zurueck(); }
      else if (e.key === 'Tab') {      // Fokus bleibt in der Bühne
        var f = Array.prototype.filter.call(d.querySelectorAll('button,a[href]'), function (x) { return !x.disabled && x.offsetParent !== null; });
        if (!f.length) return; var i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    an(window, 'popstate', function () { b.inVerlauf = false; b.schliessen(true); });
    an(window, 'resize', function () { b.neuMessen(); });
    an(document, 'visibilitychange', function () { if (!document.hidden) b.lauf(); });
    an(d, 'touchmove', function (e) { e.preventDefault(); }, { passive: false });
    an(d, 'wheel', function (e) {
      e.preventDefault();
      if (b.phase === 'zu' || b.phase === 'warte' || b.auf < 1) return;
      if (e.target && e.target.closest && e.target.closest('.nah-schild,.nah-zu')) return;
      b.handZoom(-e.deltaY * (e.deltaMode === 1 ? 32 : 1) * (e.ctrlKey ? 0.01 : 0.0024), e.clientX - b.vw / 2, e.clientY - b.vh / 2);   // das Rad geht näher heran oder zurück
      if (b.mausDa) b.schwebe(e.clientX - b.vw / 2, e.clientY - b.vh / 2);
    }, { passive: false });

    // Finger und Maus: ziehen = sich umsehen, zwei Finger oder Rad = näher heran, kurzes Tippen = scharf stellen.
    // Die Maus ohne Taste: Während die Fahrt läuft, bewirkt sie nichts. Wer angehalten hat und erkundet, stellt mit ihr scharf.
    var fl = this.flach ? this.flachBild : this.cv;
    an(fl, 'pointerdown', function (e) {
      if (b.phase === 'zu' || b.phase === 'warte' || b.auf < 1) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      try { fl.setPointerCapture(e.pointerId); } catch (x) {}
      b.zeiger[e.pointerId] = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: jetzt(), weit: 0 };
      b.zeigerZahl = Object.keys(b.zeiger).length; b.abstand = 0; if (b.folgt && e.pointerType !== 'mouse') b.markeWeg(); b.lauf();      // Maus: der Rahmen bleibt beim Klick stehen und geht erst beim Ziehen weg
    });
    an(fl, 'pointerleave', function (e) { if (e.pointerType === 'mouse') { b.mausDa = false; if (b.folgt && !b.zeiger[e.pointerId]) b.markeWeg(); } });
    an(fl, 'pointermove', function (e) {
      var z = b.zeiger[e.pointerId];
      if (e.pointerType === 'mouse') b.mausDa = true;
      if (!z) { if (e.pointerType === 'mouse') b.schwebe(e.clientX - b.vw / 2, e.clientY - b.vh / 2); return; }
      var dx = e.clientX - z.x, dy = e.clientY - z.y; z.x = e.clientX; z.y = e.clientY;
      z.weit = Math.max(z.weit, Math.abs(z.x - z.x0) + Math.abs(z.y - z.y0));
      var ids = Object.keys(b.zeiger);
      if (ids.length === 1) {
        if (z.weit > 8) {
          b.handZug(dx, dy);
          if (b.optik && !b.ruhig) { var sb = b.schub || (b.schub = { x: 0, y: 0 }); sb.x = klemme(sb.x - dx / b.vw * 0.06, -0.022, 0.022); sb.y = klemme(sb.y - dy / b.vh * 0.04, -0.014, 0.014); }
        }
      }
      else if (ids.length === 2) {
        var p = b.zeiger[ids[0]], q = b.zeiger[ids[1]], ab = Math.hypot(p.x - q.x, p.y - q.y);
        if (b.abstand > 0 && ab > 0) b.handZoom(Math.log(ab / b.abstand), (p.x + q.x) / 2 - b.vw / 2, (p.y + q.y) / 2 - b.vh / 2);
        b.abstand = ab; b.handZug(dx / 2, dy / 2);
      }
    });
    var hoch = function (e) {
      var z = b.zeiger[e.pointerId]; if (!z) return;
      delete b.zeiger[e.pointerId]; b.zeigerZahl = Object.keys(b.zeiger).length; b.abstand = 0;
      if (e.type === 'pointerup' && z.weit <= 8 && jetzt() - z.t0 < 450 && b.zeigerZahl === 0) {
        b.tipp(e.clientX - b.vw / 2, e.clientY - b.vh / 2, e.pointerType !== 'mouse');
      }
      else if (e.type === 'pointerup' && e.pointerType === 'mouse' && b.zeigerZahl === 0) b.schwebe(e.clientX - b.vw / 2, e.clientY - b.vh / 2);
      b.lauf();
    };
    an(fl, 'pointerup', hoch); an(fl, 'pointercancel', hoch);
  };
  P.uebernehmen = function () {        // der Besucher führt: Die Fahrt hält an und bleibt angehalten, bis er sie fortsetzt
    if (this.flug) { this.flug = null; this.zielSt = kopie(this.z); this.ankunft(); }
    var neu = !this.frei; this.frei = true;
    if (neu) this.zustand();
  };
  P.handZug = function (dx, dy) {
    this.uebernehmen(); this.nurPause = false; this.markeWeg();
    var st = this.zielSt, F = Math.exp(st.z);
    if (this.flach) { st.ox += dx; st.oy += dy; } else { st.y -= dx / F / Math.max(0.5, Math.cos(st.p)); st.p -= dy / F; }
    this.einpassen(st, this.maxNah(1)); this.lauf();
  };
  P.handZoom = function (dz, sx, sy) {
    this.uebernehmen(); this.nurPause = false; this.markeWeg();
    var st = this.zielSt, F0 = Math.exp(st.z); st.z += klemme(dz, -0.4, 0.4); this.einpassen(st, this.maxNah(1)); var F1 = Math.exp(st.z);
    if (this.flach) { var m = F1 / F0; st.ox = sx - (sx - st.ox) * m; st.oy = sy - (sy - st.oy) * m; }
    else { st.y += Math.atan((sx - st.ox) / F0) - Math.atan((sx - st.ox) / F1); st.p += Math.atan((sy - st.oy) / F0) - Math.atan((sy - st.oy) / F1); }
    this.einpassen(st, this.maxNah(1)); this.lauf();
  };
  P.neuMessen = function () {
    if (this.phase === 'zu' || this.phase === 'warte') return;
    if (Math.abs(window.innerWidth - this.vw) < 2 && Math.abs(window.innerHeight - this.vh) < 2) return;
    this.messen(); this.held = null;
    var ziel = this.zielVon(this.i);
    if (this.ruhig) { this.zielSt = ziel; this.z = kopie(ziel); }
    else { this.flug = this.planeFlug(this.z, ziel, 0.6); if (this.phase === 'halt' || this.phase === 'ende') this.phase = 'flug'; }
    this.lauf();
  };

  /* ----- Schließen ----- */
  P.schliessen = function (ausVerlauf, sofort) {
    if (this.phase === 'zu') return;
    if (this.phase === 'warte') { this.abbau(); return; }
    this.phase = 'zu'; this.dom.classList.add('nah-geht'); this.zuSeit = 0;
    if (this.inVerlauf && !ausVerlauf) { this.inVerlauf = false; this.warteVerlauf = true; try { history.back(); } catch (e) {} }
    this.messen(); this.unten = 0;
    var held = sofort ? null : this.heldRahmen();
    if (!held || this.ruhig) {       // kein Bild zum Zurückkehren in Sicht: ruhig ausblenden
      this.held = null; this.dom.classList.add('nah-blende'); this.zuEnde = true; this.flug = null;
      this.auf = Math.min(this.auf, this.ruhig ? 0.01 : 1);
    } else {
      this.held = held; this.zuEnde = false; this.dom.classList.remove('nah-blende'); this.dom.style.opacity = '';
      var heim = this.rahmenKamera(held.quelle, held.kasten);
      this.flug = this.planeFlug(this.z, heim, klemme(0.6 + 0.25 * Math.abs(this.z.z - heim.z), 0.6, 1.0), true);
      this.auf = 1 + (this.flug.T - 0.42) / 0.42;      // die Blende schließt erst am Ende des Rückflugs
    }
    this.lauf();
  };
  P.abbau = function () {
    if (aktiv !== this) return; aktiv = null;
    if (this.o.ausloeser) this.o.ausloeser.classList.remove('nah-laedt');
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.entferneHoerer) this.entferneHoerer();
    if (this.gl) { var ext = this.gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); }
    if (this.dom && this.dom.parentNode) this.dom.parentNode.removeChild(this.dom);
    if (this.altStil) { var h = document.documentElement; h.style.overflow = this.altStil.o; document.body.style.paddingRight = this.altStil.p; }
    var f = this.o.ausloeser || this.vorFokus; if (f && f.focus) try { f.focus({ preventScroll: true }); } catch (e) {}
    if (this.nachher) setTimeout(this.nachher, 140);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { Nah.verbinden(); });
  else Nah.verbinden();
})();
