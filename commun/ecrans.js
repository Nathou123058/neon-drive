/* Neon Drive — mode « écrans choisis »
   Lively étend la page sur TOUS les écrans (mode étendu). La caisse Arsenal (http://127.0.0.1:47321/screens)
   dit où sont les écrans et lesquels ont été choisis à l'installation :
   - la scène animée est ramenée sur le rectangle des écrans « animés » ;
   - chaque autre écran (tablette, écran virtuel, vidéoprojecteur…) reçoit un fond FIXE
     (dessin immobile, l'horloge change une fois par minute seulement).
   Un écran qui apparaît ou disparaît (ex. tablette en écran virtuel) est suivi tout seul.
   Sans la caisse, ou si tous les écrans sont animés : rien ne change. */
(function () {
  "use strict";
  var me = document.currentScript;
  var THEME = (me && me.getAttribute("data-theme")) || "neon";
  var TITRE = "NEON DRIVE";
  var URL = "http://127.0.0.1:47321/screens";

  function desc(n) { return Object.getOwnPropertyDescriptor(window, n) || Object.getOwnPropertyDescriptor(Window.prototype, n); }
  var dW = desc("innerWidth"), dH = desc("innerHeight");
  function realW() { return dW && dW.get ? dW.get.call(window) : document.documentElement.clientWidth; }
  function realH() { return dH && dH.get ? dH.get.call(window) : document.documentElement.clientHeight; }

  var S = null;       // scène animée {x,y,w,h} en px de la page ; null = toute la page
  var FX = [];        // écrans fixes [{x,y,w,h}]
  var sig = "", last = null, fails = 0;

  // ---- la scène voit une fenêtre de la taille des écrans animés
  try {
    Object.defineProperty(window, "innerWidth", { configurable: true, get: function () { return S ? S.w : realW(); } });
    Object.defineProperty(window, "innerHeight", { configurable: true, get: function () { return S ? S.h : realH(); } });
  } catch (e) { }

  // ---- souris et rectangles ramenés dans le repère de la scène
  function patchGet(proto, name, off) {
    var d = Object.getOwnPropertyDescriptor(proto, name);
    if (!d || !d.get) return null;
    try { Object.defineProperty(proto, name, { configurable: true, get: function () { return d.get.call(this) - (S ? off() : 0); } }); } catch (e) { }
    return d.get;
  }
  var gX = patchGet(MouseEvent.prototype, "clientX", function () { return S.x; });
  var gY = patchGet(MouseEvent.prototype, "clientY", function () { return S.y; });
  var gbr = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    var r = gbr.call(this);
    return S && (S.x || S.y) ? new DOMRect(r.x - S.x, r.y - S.y, r.width, r.height) : r;
  };
  // un clic sur un écran fixe ne va pas au jeu
  ["mousedown", "mousemove", "click", "dblclick", "wheel", "contextmenu", "pointerdown", "pointermove"].forEach(function (t) {
    window.addEventListener(t, function (e) {
      if (!S || !gX) return;
      var x = gX.call(e), y = gY.call(e);
      if (x < S.x || y < S.y || x >= S.x + S.w || y >= S.y + S.h) e.stopImmediatePropagation();
    }, true);
  });

  // ---- calcul des zones à partir de la réponse de la caisse
  function apply(j) {
    if (!document.body) return;
    var rw = realW(), rh = realH(), ns = null, nf = [];
    if (j && j.mons && j.mons.length > 1 && j.vw > 0 && j.vh > 0 && rw > 64 && rh > 64) {
      var sx = rw / j.vw, sy = rh / j.vh;
      if (Math.abs(sx - sy) / sx < 0.03) {                     // la page couvre bien tous les écrans (mode étendu)
        var full = j.mons.filter(function (m) { return m.full; }), fixe = j.mons.filter(function (m) { return !m.full; });
        if (full.length && fixe.length) {
          var R = function (m) { var x = Math.round(m.x * sx), y = Math.round(m.y * sy); return { x: x, y: y, w: Math.round((m.x + m.w) * sx) - x, h: Math.round((m.y + m.h) * sy) - y }; };
          var a = full.map(R);
          var x0 = Math.min.apply(null, a.map(function (r) { return r.x; })), y0 = Math.min.apply(null, a.map(function (r) { return r.y; }));
          var x1 = Math.max.apply(null, a.map(function (r) { return r.x + r.w; })), y1 = Math.max.apply(null, a.map(function (r) { return r.y + r.h; }));
          ns = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
          nf = fixe.map(R);
        }
      }
    }
    var s = JSON.stringify([ns, nf, rw, rh, THEME]);
    if (s === sig) return;
    sig = s; S = ns; FX = nf;
    var b = document.body.style;
    if (S) { b.position = "fixed"; b.margin = "0"; b.overflow = "hidden"; b.left = S.x + "px"; b.top = S.y + "px"; b.width = S.w + "px"; b.height = S.h + "px"; }
    else { b.position = b.left = b.top = b.width = b.height = ""; }
    drawFixes();
    window.dispatchEvent(new Event("resize"));                   // la scène se redimensionne
  }

  function poll() {
    fetch(URL, { cache: "no-store" }).then(function (r) { return r.json(); })
      .then(function (j) { fails = 0; last = j; apply(j); })
      .catch(function () { if (++fails >= 3) { last = null; apply(null); } });
  }
  window.addEventListener("resize", function (e) { if (e.isTrusted) { apply(last); poll(); } });

  // ---- les écrans fixes
  var box = null, clockT = 0;
  function drawFixes() {
    if (!box) {
      box = document.createElement("div");
      box.id = "ndFixes";
      box.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;z-index:2147483000;pointer-events:none";
      document.documentElement.appendChild(box);
    }
    box.innerHTML = "";
    clearTimeout(clockT);
    if (!FX.length) return;
    var dpr = window.devicePixelRatio || 1;
    FX.forEach(function (r) {
      var c = document.createElement("canvas");
      c.style.cssText = "position:fixed;left:" + r.x + "px;top:" + r.y + "px;width:" + r.w + "px;height:" + r.h + "px";
      c.width = Math.round(r.w * dpr); c.height = Math.round(r.h * dpr);
      box.appendChild(c);
      var x = c.getContext("2d"); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (THEME === "seasons") drawSeason(x, r.w, r.h); else drawNeon(x, r.w, r.h);
      drawClock(x, r.w, r.h);
    });
    var n = new Date();
    clockT = setTimeout(drawFixes, (60 - n.getSeconds()) * 1000 + 80);   // une fois par minute
  }

  function grad(x, w, h, a, b) { var g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  function drawNeon(x, w, h) {
    grad(x, w, h, "#12042a", "#05010d");
    var cx = w / 2, hz = h * .66;
    var sr = Math.min(w, h) * .16, sy = hz - sr * .5;
    var sg = x.createLinearGradient(0, sy - sr, 0, sy + sr); sg.addColorStop(0, "#ffd36a"); sg.addColorStop(.5, "#ff5aa0"); sg.addColorStop(1, "#b02cff");
    x.save(); x.globalAlpha = .55; x.beginPath(); x.arc(cx, sy, sr, 0, 7); x.clip(); x.fillStyle = sg; x.fillRect(cx - sr, sy - sr, sr * 2, sr * 2);
    x.fillStyle = "#0b0220"; for (var i = 0; i < 7; i++) { var yy = sy + sr * (i / 7) * .95; x.fillRect(cx - sr, yy + i * 1.5, sr * 2, 3 + i * 1.3); } x.restore();
    var s = 7; var rnd = function () { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
    x.fillStyle = "#cfe8ff"; for (i = 0; i < 80; i++) { var px = rnd() * w, py = rnd() * hz * .9; x.globalAlpha = .25 + rnd() * .5; x.fillRect(px, py, 1.5, 1.5); } x.globalAlpha = 1;
    x.fillStyle = "#05010d"; x.fillRect(0, hz, w, h - hz);
    x.strokeStyle = "rgba(255,43,214,.9)"; x.lineWidth = 2; x.shadowColor = "#ff2bd6"; x.shadowBlur = 16; x.beginPath(); x.moveTo(0, hz); x.lineTo(w, hz); x.stroke(); x.shadowBlur = 0;
    x.strokeStyle = "rgba(176,38,255,.5)"; x.lineWidth = 1.4;
    for (i = -12; i <= 12; i++) { x.beginPath(); x.moveTo(cx + i * (w * .045), hz); x.lineTo(cx + i * (w * .5), h); x.stroke(); }
    for (var j = 1; j <= 9; j++) { var t = j / 9, y2 = hz + (h - hz) * t * t; x.globalAlpha = .6 - t * .3; x.beginPath(); x.moveTo(0, y2); x.lineTo(w, y2); x.stroke(); } x.globalAlpha = 1;
  }
  function season() {
    var m = new Date().getMonth();
    if (m === 11 || m <= 1) return { name: "HIVER", icon: "❄", top: "#0a1730", bot: "#5b7fb0" };
    if (m <= 4) return { name: "PRINTEMPS", icon: "🌸", top: "#163a1a", bot: "#7fc27a" };
    if (m <= 7) return { name: "ÉTÉ", icon: "☀", top: "#1e6fb0", bot: "#ffd36a" };
    return { name: "AUTOMNE", icon: "🍂", top: "#2c160a", bot: "#c57a2e" };
  }
  function drawSeason(x, w, h) {
    var s = season(); grad(x, w, h, s.top, s.bot);
    var r = Math.min(w, h) * .6, g = x.createRadialGradient(w / 2, h * .4, 0, w / 2, h * .4, r);
    g.addColorStop(0, "rgba(255,255,255,.16)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.textAlign = "center"; x.textBaseline = "middle"; x.globalAlpha = .9;
    x.font = Math.round(Math.min(w, h) * .14) + "px Segoe UI Emoji, sans-serif"; x.fillText(s.icon, w / 2, h * .80);
    x.globalAlpha = 1; x.textBaseline = "alphabetic";
  }
  var JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  var MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  function drawClock(x, w, h) {
    var n = new Date(), p = function (v) { return (v < 10 ? "0" : "") + v; };
    var k = Math.min(w / 1280, h / 720) * 1.0, seas = THEME === "seasons";
    var glow = seas ? "rgba(0,0,0,.35)" : "#b026ff", cy = h * (seas ? .38 : .30);
    x.textAlign = "center"; x.textBaseline = "alphabetic";
    x.font = "600 " + Math.round(26 * k) + "px Bahnschrift, Segoe UI, sans-serif";
    x.fillStyle = seas ? "rgba(255,255,255,.85)" : "#00e5ff"; x.shadowColor = seas ? glow : "#00e5ff"; x.shadowBlur = 12 * k;
    var t = (seas ? season().name : TITRE).split("").join(String.fromCharCode(8202)); x.fillText(t, w / 2, cy - 120 * k);
    x.font = "700 " + Math.round(170 * k) + "px Bahnschrift, Segoe UI, sans-serif"; x.fillStyle = "#fff";
    x.shadowColor = glow; x.shadowBlur = 40 * k; x.fillText(p(n.getHours()) + ":" + p(n.getMinutes()), w / 2, cy + 40 * k);
    x.shadowBlur = 14 * k; x.font = "400 " + Math.round(30 * k) + "px Bahnschrift, Segoe UI, sans-serif"; x.fillStyle = seas ? "rgba(255,255,255,.9)" : "#d9b8ff";
    x.fillText((JOURS[n.getDay()] + " " + n.getDate() + " " + MOIS[n.getMonth()]).toUpperCase(), w / 2, cy + 100 * k);
    x.shadowBlur = 0;
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", poll); else poll();
  setInterval(poll, 3000);
})();
