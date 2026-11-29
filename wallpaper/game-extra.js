"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · systèmes en plus
   Météo (pluie, orage, brouillard, routes mouillées), santé et hôpital,
   missions d'ambulance, voitures en panne qui fument, téléphone (GPS,
   Bourse, mécanicien, météo), bateaux et hélicoptère.
   ===================================================================== */

/* ---------- météo ---------- */
const WX = { kind: "clear", left: 3, cloud: .15, rain: 0, wet: 0, fog: 0, bolt: 8 };
const WX_KINDS = { clear: { c: .12, r: 0, f: 0, n: "Grand soleil" }, cloudy: { c: .62, r: 0, f: 0, n: "Nuageux" }, rain: { c: .86, r: 1, f: .0005, n: "Pluie" },
  storm: { c: 1, r: 1, f: .0008, n: "Orage" }, fog: { c: .5, r: 0, f: .0022, n: "Brouillard" } };
function nextWeather() { const r = Math.random(); return r < .4 ? "clear" : r < .65 ? "cloudy" : r < .83 ? "rain" : r < .9 ? "storm" : "fog"; }
function weatherUpdate(dt) {
  WX.left -= dt / 60;
  if (WX.left <= 0) { const k = nextWeather(); if (k !== WX.kind && G.world === "real") toast("Météo : " + WX_KINDS[k].n.toLowerCase()); WX.kind = k; WX.left = 2 + Math.random() * 4; }
  const T = WX_KINDS[WX.kind], k = Math.min(1, dt * .08);
  WX.cloud += (T.c - WX.cloud) * k; WX.rain += (T.r - WX.rain) * Math.min(1, dt * .12); WX.fog += (T.f - WX.fog) * k;
  WX.wet = clamp(WX.wet + (WX.rain > .3 ? dt * .03 : -dt * .006), 0, 1);
  if (WX.kind === "storm" && G.world === "real" && (WX.bolt -= dt) <= 0) { WX.bolt = 6 + Math.random() * 12; G.flash = Math.max(G.flash, .7); setTimeout(() => sfx("thunder"), 300 + Math.random() * 1500); }
  rainSound();
}
let RAIN = null;
function rainSound() {
  const vol = G.world === "real" ? WX.rain * volume() * (G.world === "inside" ? .1 : .35) : 0;
  if (!RAIN && vol > .01) { const a = audioCtx(); if (!a) return; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = "bandpass"; f.frequency.value = 2400; f.Q.value = .4; g.gain.value = 0; s.connect(f).connect(g).connect(a.destination); s.start(); RAIN = { s, g }; }
  if (RAIN) RAIN.g.gain.setTargetAtTime(vol, AC.currentTime, .4);
}
function drawRain(cam) {
  if (G.world !== "real" || WX.rain < .05) return;
  const e = cam.eye, n = Math.round(260 * WX.rain);
  for (let i = 0; i < n; i++) {
    const hx = h1(i * 3.7), hz = h1(i * 9.1), hy = h1(i * 5.3);
    const x = e[0] + ((hx * 70 + G.t * 1.5) % 70) - 35, z = e[2] + ((hz * 70) % 70) - 35, y = e[1] + 22 - ((G.t * 26 + hy * 44) % 44);
    pBox(x, y, z, 0, .025, 1.1, .025, .72, .76, .82, .25);
  }
}
function envWeather() {
  if (G.world !== "real") return;
  const c = WX.cloud, mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], lum = .25 + .75 * (1 - ENV.night);
  ENV.sunCol = ENV.sunCol.map(v => v * (1 - .72 * c));
  ENV.skyTop = mixc(ENV.skyTop, [.42 * lum, .45 * lum, .5 * lum], c * .8);
  ENV.fog = mixc(ENV.fog, [.55 * lum, .57 * lum, .6 * lum], c * .7);
  ENV.skyAmb = mixc(ENV.skyAmb, [.38 * lum, .4 * lum, .44 * lum], c * .5);
  ENV.fogK += WX.fog; if (c > .7) ENV.shadow = false;
}

/* ---------- santé, hôpital ---------- */
function hurt(n, why) {
  if (G.world === "sim" || G.fading) return;
  if (buffOn("hp")) n *= .5;                                    // pilule Titan : on encaisse deux fois mieux
  if (GS.armor > 0) { const a = Math.min(GS.armor, n * .7); GS.armor -= a; n -= a; }
  const nh = Math.max(0, (GS.hp == null ? 100 : GS.hp) - n);
  // la police t'arrête au lieu de te tuer (si une arrestation est possible)
  if (nh <= 0 && GS.wanted > 0 && PL.mode === "foot" && !G.arrest && !GS.jail && typeof arrestStart === "function" && !(typeof bossFight === "function" && bossFight(90)) && /police|armée|swat|sniper|garde|hélico|blind|plongeur|vedette|moto|mitraill|flamme|touché|abattu|arrestation/.test(why || "") && UNITS.some(u => (u.world || "real") === "real" && u.mode !== "down" && ["cop","swat","soldier","sniper","guard"].indexOf(u.kind) >= 0 && Math.hypot(u.x - PL.x, u.z - PL.z) < 22)) {
    GS.hp = 15; G.hurtT = 0; G.hurtFx = 1; arrestStart(GS.wanted >= 2 ? "jail" : "fine"); return;
  }
  GS.hp = nh; G.hurtT = 0; G.hurtFx = 1;
  if (GS.hp <= 0) hospital(why);
}
function healthUpdate(dt) {
  if (GS.hp == null) GS.hp = 100;
  G.hurtT = (G.hurtT || 0) + dt; G.hurtFx = Math.max(0, (G.hurtFx || 0) - dt * 1.5);
  if (G.hurtT > 6 && GS.hp < 100) GS.hp = Math.min(100, GS.hp + dt * 3);
}
function hospital(why) {
  if (GS.jail && typeof jailCaught === "function") { GS.hp = 100; jailCaught("Tu t'es évanoui"); return; }
  if (typeof questFail === "function") questFail("tu as été blessé");
  const fee = Math.max(100, Math.min(1500, Math.round(GS.money * .08)));
  money(-fee); setWanted(0); endMission(null); GS.stats.hosp = (GS.stats.hosp || 0) + 1;
  fadeTo("HOSPITALISÉ", () => {
    if (INT) { INT = null; MENU = null; G.world = "real"; } ROB = null; clearInsideUnits();
    const hv = WORLD.venues.find(v => v.kind === "hospital");
    if (PL.mode === "car") leaveVehicleQuiet();
    Object.assign(PL, { x: hv.door[0] + hv.nx * 2, z: hv.door[1] + hv.nz * 2, y: 0, vx: 0, vz: 0, vy: 0, yaw: hv.yaw, down: 0, para: false, swim: false });
    GS.hp = 100; toast("Frais d'hôpital : " + fmt(fee) + (why ? " (" + why + ")" : ""), "#ff5a6a"); saveGame();
  }, 1);
}

/* ---------- ambulance ---------- */
function startAmbulance() {
  const hv = WORLD.venues.find(v => v.kind === "hospital");
  const v = needVehicle("ambulance", [hv.drivePt[0], hv.drivePt[1], hv.yaw]); v.siren = false;
  MIS = { kind: "ambu", veh: v, n: 0, hits: 0, off: 0, patient: null, onboard: false }; nextPatient();
}
function nextPatient() {
  const p = playerPos(), c = NPCS.filter(n => n.mode === "walk" && Math.hypot(n.x - p[0], n.z - p[2]) > 180 && Math.hypot(n.x - p[0], n.z - p[2]) < 650);
  const n = c.length ? pickR(c) : NPCS.find(n => n.mode === "walk"); n.mode = "hurt"; n.rot = 1.5; say(n, "À l'aide…", 6);
  Object.assign(MIS, { patient: n, onboard: false, tx: n.x, tz: n.z, timer: Math.hypot(n.x - p[0], n.z - p[2]) / 11 + 40 }); bigMsg("URGENCE " + (MIS.n + 1));
}
function updateAmbulance(dt, dist, sp) {
  const hv = WORLD.venues.find(v => v.kind === "hospital"), n = MIS.patient;
  MIS.timer -= dt; MIS.veh.siren = true;
  if (MIS.timer <= 0) { if (n.mode === "hurt" || n.mode === "ride") { n.mode = "back"; n.rot = 0; } endMission("Trop tard… le patient a été pris en charge par une autre équipe.", "#ff5a6a"); MIS = null; return; }
  if (!MIS.onboard) {
    G.missionText = "Va chercher le blessé (croix rouge) · " + Math.round(dist) + " m · " + Math.ceil(MIS.timer) + " s";
    if (dist < 9 && sp < 3) { n.mode = "ride"; n.rot = 0; MIS.onboard = true; MIS.tx = hv.drivePt[0]; MIS.tz = hv.drivePt[1]; MIS.timer += 25; toast("Patient à bord ! Fonce à l'hôpital."); sfx("click"); }
  } else {
    G.missionText = "Ramène le patient à l'hôpital · " + Math.round(dist) + " m · " + Math.ceil(MIS.timer) + " s";
    if (dist < 10 && sp < 4) {
      const pay = Math.round((150 + MIS.timer * 4 + MIS.n * 25) * payMul()); MIS.n++; GS.stats.saved = (GS.stats.saved || 0) + 1;
      const lot = lotOf(hv.door[0], hv.door[1]); if (lot) { n.i = lot.i; n.j = lot.j; } n.x = hv.door[0]; n.z = hv.door[1]; n.mode = "back";
      reward("Patient sauvé !", pay); nextPatient();
    }
  }
}

/* ---------- voitures abîmées : fumée, panne ---------- */
const SMOKE = [];
function smokeUpdate(dt, cam) {
  const e = cam.eye;
  for (const v of VEHS) {
    if (v.world !== G.world || v.dmg < .62 || Math.abs(v.x - e[0]) > 160 || Math.abs(v.z - e[2]) > 160) continue;
    v.smokeT = (v.smokeT || 0) - dt;
    if (v.smokeT <= 0) { v.smokeT = v.dmg >= 1 ? .07 : .16; const f = Math.sin(v.yaw), g = -Math.cos(v.yaw), L = v.T.len * .38;
      SMOKE.push({ x: v.x + f * L + rnd(-.3, .3), y: v.y + v.T.h * .7, z: v.z + g * L + rnd(-.3, .3), s: .4, life: 2.2, dark: v.dmg >= 1 }); }
  }
  for (let i = SMOKE.length - 1; i >= 0; i--) {
    const s = SMOKE[i]; s.life -= dt; if (s.life <= 0 || SMOKE.length > 400) { SMOKE.splice(i, 1); continue; }
    if (!s.foam) { s.y += dt * 1.6; s.x += dt * .4; } s.s += dt * .9; const c = s.foam ? .95 : s.dark ? .18 : .55, k = s.s * Math.min(1, s.life);
    if (s.foam) pBox(s.x, .06, s.z, s.life * 2, k * 1.6, .03, k * 1.6, .93, .95, .97, .15); else if (s.gas) pBox(s.x, s.y, s.z, s.life, k, k, k, .62, .78, .45, .1); else pBox(s.x, s.y, s.z, s.life, k, k, k, c, c, c * 1.02);
  }
}

/* ---------- téléphone ---------- */
function gpsMenu() {
  const p = playerPos(), list = [];
  for (const v of WORLD.venues) list.push({ name: v.name + (v.kind === "prop" ? (GS.owned[v.id] ? " (à toi)" : " (à vendre)") : ""), x: v.door[0], z: v.door[1] });
  for (const m of MARKERS) list.push({ name: m.label, x: m.x, z: m.z });
  for (const h of HOMES) if (GS.homes && GS.homes[h.id]) list.push({ name: "⌂ Ta maison", x: h.door[0], z: h.door[1] });
  list.push({ name: "✪ Base militaire (zone interdite)", x: BASE.x1 + 12, z: -650 });
  for (const v of VEHS) if (v.mine) list.push({ name: "Ma voiture (" + v.T.name + ")", x: v.x, z: v.z });
  list.sort((a, b) => Math.hypot(a.x - p[0], a.z - p[2]) - Math.hypot(b.x - p[0], b.z - p[2]));
  const it = list.map(d => ({ label: d.name + " · " + (Math.hypot(d.x - p[0], d.z - p[2]) / 1000).toFixed(1) + " km", act: () => { GS.wp = d; toast("GPS : " + d.name); sfx("chime"); } }));
  it.push({ label: "Fermer", act: closeMenu });
  phoneMenu("GPS · DESTINATIONS", it);
}
// itinéraire par les rues (recherche en largeur sur les carrefours)
let ROUTE = null;
function gpsUpdate() {
  if (!GS.wp || G.world !== "real") { ROUTE = null; return; }
  const p = playerPos();
  if (Math.hypot(GS.wp.x - p[0], GS.wp.z - p[2]) < 22) { toast("Tu es arrivé : " + GS.wp.name, "#7dff7a"); GS.wp = null; ROUTE = null; return; }
  if ((G.routeT = (G.routeT || 0) - G.dt) > 0 && ROUTE) return; G.routeT = .8;
  const node = (x, z) => [clamp(Math.round((x + 800) / 100), 0, 16), clamp(Math.round((z + 800) / 100), 0, 16)];
  const s = node(p[0], p[2]), g = node(GS.wp.x, GS.wp.z), key = (k, l) => k * 17 + l, prev = new Int16Array(289).fill(-1), q = [key(s[0], s[1])]; prev[q[0]] = q[0];
  while (q.length) { const c = q.shift(), k = (c / 17) | 0, l = c % 17; if (k === g[0] && l === g[1]) break;
    for (let d = 0; d < 4; d++) { if (!validNext(k, l, d)) continue; const nk = key(k + DIRX[d], l + DIRZ[d]); if (prev[nk] < 0) { prev[nk] = c; q.push(nk); } } }
  const path = []; let c = key(g[0], g[1]); if (prev[c] < 0) { ROUTE = [[p[0], p[2]], [GS.wp.x, GS.wp.z]]; return; }
  while (c !== key(s[0], s[1])) { path.unshift([LN((c / 17) | 0), LN(c % 17)]); c = prev[c]; }
  path.unshift([LN(s[0]), LN(s[1])]);
  ROUTE = [[p[0], p[2]], ...path, [GS.wp.x, GS.wp.z]];
}
function drawRoute(c, width) {
  if (!ROUTE || ROUTE.length < 2) return;
  c.strokeStyle = "#c04bff"; c.lineWidth = width; c.lineJoin = "round"; c.lineCap = "round"; c.beginPath(); c.moveTo(ROUTE[0][0], ROUTE[0][1]);
  for (let i = 1; i < ROUTE.length; i++) c.lineTo(ROUTE[i][0], ROUTE[i][1]); c.stroke();
}

/* ---------- Bourse NEON (entreprises imaginaires) ---------- */
const STOCKS = [
  { sym: "NBR", name: "Neon Burger", p: 42, vol: .04 }, { sym: "APR", name: "Auto Prime", p: 120, vol: .035 }, { sym: "NOV", name: "Nova Énergie", p: 65, vol: .06 },
  { sym: "SKY", name: "Skyline Immobilier", p: 210, vol: .03 }, { sym: "TXJ", name: "Taxis Jaunes", p: 18, vol: .05 }, { sym: "PIX", name: "Pixel Studio", p: 88, vol: .07 }
];
const NEWS = [["NOV", .16, "nouveau contrat solaire"], ["NOV", -.14, "panne géante"], ["PIX", .2, "jeu à succès"], ["PIX", -.18, "jeu reporté"], ["NBR", .1, "nouveau burger viral"], ["NBR", -.1, "rappel de produits"],
  ["APR", .12, "ventes record"], ["APR", -.09, "rappel de voitures"], ["SKY", .08, "boom de l'immobilier"], ["SKY", -.07, "taux en hausse"], ["TXJ", .15, "licence élargie"], ["TXJ", -.12, "grève des chauffeurs"]];
function stocksInit() { if (!GS.prices) { GS.prices = {}; GS.hist = {}; for (const s of STOCKS) { GS.prices[s.sym] = s.p; GS.hist[s.sym] = [s.p]; } } if (!GS.port) GS.port = {}; }
function stocksHour() {
  stocksInit();
  for (const s of STOCKS) { const g = (Math.random() + Math.random() + Math.random() - 1.5) * 1.15; let p = GS.prices[s.sym] * Math.exp(g * s.vol + .001); p = clamp(p, s.p * .2, s.p * 6); GS.prices[s.sym] = Math.round(p * 100) / 100; const h = GS.hist[s.sym]; h.push(GS.prices[s.sym]); if (h.length > 24) h.shift(); }
  if (Math.random() < .12) { const [sym, ch, why] = pickR(NEWS); GS.prices[sym] = Math.round(GS.prices[sym] * (1 + ch) * 100) / 100; const st = STOCKS.find(s => s.sym === sym); toast("Bourse : " + st.name + " " + (ch > 0 ? "+" : "") + Math.round(ch * 100) + " % (" + why + ")", ch > 0 ? "#7dff7a" : "#ff5a6a"); }
}
function stockMenu() {
  stocksInit();
  const it = [], val = Object.keys(GS.port).reduce((a, k) => a + GS.port[k].q * GS.prices[k], 0);
  it.push({ label: "Portefeuille : " + fmt(val) + "  ·  argent : " + fmt(GS.money) });
  for (const s of STOCKS) {
    const p = GS.prices[s.sym], h = GS.hist[s.sym], ch = h.length > 1 ? (p / h[Math.max(0, h.length - 7)] - 1) * 100 : 0, own = GS.port[s.sym];
    it.push({ label: s.sym + " · " + s.name + " · " + p.toFixed(2).replace(".", ",") + " $ " + (ch >= 0 ? "▲" : "▼") + Math.abs(ch).toFixed(1).replace(".", ",") + " %" + (own && own.q ? " · tu as " + own.q : ""), act: () => stockTrade(s) });
  }
  it.push({ label: "Fermer", act: closeMenu });
  phoneMenu("BOURSE NEON", it);
}
function stockTrade(s) {
  const p = GS.prices[s.sym], own = GS.port[s.sym] || { q: 0, cost: 0 }, it = [];
  it.push({ label: s.name + " · " + p.toFixed(2).replace(".", ",") + " $ l'action" + (own.q ? " · tu as " + own.q + " (payées " + (own.cost / own.q).toFixed(2).replace(".", ",") + " $)" : "") });
  for (const n of [1, 10, 100, 1000]) it.push({ label: "Acheter " + n + " — " + fmt(p * n), act: () => buy(Math.round(p * n), () => { own.q += n; own.cost += p * n; GS.port[s.sym] = own; toast("Achat : " + n + " " + s.sym); }), keep: true });
  if (own.q) it.push({ label: "Tout vendre (" + own.q + ") — " + fmt(p * own.q) + " (" + (p * own.q - own.cost >= 0 ? "+" : "") + fmt(p * own.q - own.cost) + ")", act: () => { const g = p * own.q; money(g); toast("Vente : +" + fmt(g), g >= own.cost ? "#7dff7a" : "#ff5a6a"); if (g > own.cost) addXP(Math.round((g - own.cost) / 20)); delete GS.port[s.sym]; saveGame(); stockMenu(); } });
  it.push({ label: "‹ Bourse", act: stockMenu, keep: true });
  phoneMenu("BOURSE · " + s.sym, it);
}

/* ---------- bateaux ---------- */
function boatPhysics(v, inp, dt) {
  const gi = groundInfo(v.x, v.z, 0), water = gi.water;
  const fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = Math.sin(v.yaw);
  let vf = v.vx * fx + v.vz * fz, vl = v.vx * rx + v.vz * rz;
  if (water && v.dmg < 1) { const max = v.T.maxV * (inp.turbo ? 1.25 : 1); if (inp.thr > 0) vf += (vf < max ? v.T.acc * inp.thr : 0) * dt; else if (inp.thr < 0) vf -= (vf > 0 ? 8 : 4) * -inp.thr * dt; }
  vf -= Math.sign(vf) * (.4 + .006 * vf * vf) * dt * (water ? 1 : 30); if (!water) vf *= Math.exp(-6 * dt);
  v.yawRate += (inp.steer * .9 * clamp(Math.abs(vf) / 6, .2, 1) * Math.sign(vf || 1) - v.yawRate) * Math.min(1, dt * 3); v.yaw += v.yawRate * dt;
  vl *= Math.exp(-v.T.grip * dt);
  const nfx = Math.sin(v.yaw), nfz = -Math.cos(v.yaw), nrx = Math.cos(v.yaw), nrz = Math.sin(v.yaw);
  v.vx = nfx * vf + nrx * vl; v.vz = nfz * vf + nrz * vl;
  v.x += v.vx * dt; v.z += v.vz * dt; v.y = water ? Math.sin(G.t * 1.7 + v.id) * .08 : Math.max(0, v.y - dt);
  v.pitch += ((water ? -Math.min(.16, Math.abs(vf) * .006) + Math.sin(G.t * 1.3 + v.id) * .03 : 0) - v.pitch) * Math.min(1, dt * 4);
  v.roll += (-v.yawRate * vf * .01 - v.roll) * Math.min(1, dt * 4); v.speed = vf; v.onGround = true; v.inWater = false; v.vy = 0; v.susp = 0;
  if (water && Math.abs(vf) > 4 && Math.random() < dt * 30) SMOKE.push({ x: v.x - nfx * v.T.len * .55 + rnd(-.6, .6), y: .06, z: v.z - nfz * v.T.len * .55 + rnd(-.6, .6), s: .25, life: 1.4, foam: true });
}
function drawBoat(v, F, pc) {
  const L = v.T.len, Wd = v.T.w;
  pL(F, 0, .2, .4, Wd, .7, L * .72, pc[0], pc[1], pc[2], -10); pLX(F, 0, .2, -L * .36, .785, 0, Wd * .7, .7, Wd * .7, pc[0], pc[1], pc[2], -10);
  pL(F, 0, .58, .4, Wd * .96, .06, L * .7, .92, .92, .9); pLX(F, 0, .58, -L * .36, .785, 0, Wd * .66, .06, Wd * .66, .92, .92, .9);
  pL(F, 0, .25, .4, Wd + .02, .12, L * .72, .1, .2, .5);
  pL(F, 0, .95, -.2, Wd * .8, .7, 1.4, .92, .92, .92); pLX(F, 0, 1.35, -.9, 0, -.6, Wd * .78, .05, .9, .06, .07, .09, -1);
  for (const s of [-.45, .45]) pL(F, s, .85, .9, .6, .4, .7, .85, .8, .7, -4);
  pL(F, 0, .6, L * .42, .5, .9, .4, .1, .1, .12); pL(F, 0, .15, L * .45, .2, .5, .2, .4, .4, .42, -11);
  if (v === PL.veh || v.driver) pLC(F, -.45, 1.45, .5, .22, .25, .22, (v.driver || GS.look).skin);
}

/* ---------- hélicoptère ---------- */
function heliPhysics(v, inp, dt) {
  const mine = v === PL.veh;
  v.rotor = clamp((v.rotor || 0) + (mine && v.dmg < 1 ? dt * .45 : -dt * .3), 0, 1); v.rotAng = (v.rotAng || 0) + v.rotor * dt * 28;
  const lift = v.rotor > .7, air = v.y > groundInfo(v.x, v.z, v.y).h + .3;
  const vyT = lift ? (inp.fly ? 9 : inp.turbo ? -7 : air ? 0 : -1) : -9.8;
  v.vy += (vyT - v.vy) * Math.min(1, dt * (lift ? 2 : 1));
  if (lift) v.yaw += inp.steer * 1.1 * dt;
  v.pitch += ((air ? -inp.thr * .32 : 0) - v.pitch) * Math.min(1, dt * 2.5); v.roll += ((air ? -inp.steer * .16 : 0) - v.roll) * Math.min(1, dt * 3);
  const fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw);
  if (air) { const a = -v.pitch * 34; v.vx += fx * a * dt; v.vz += fz * a * dt; }
  const drag = air ? .35 : 4; v.vx *= Math.exp(-drag * dt); v.vz *= Math.exp(-drag * dt);
  const sp = Math.hypot(v.vx, v.vz); if (sp > v.T.maxV) { v.vx *= v.T.maxV / sp; v.vz *= v.T.maxV / sp; }
  const px = v.x, pz = v.z; v.x += v.vx * dt; v.z += v.vz * dt; v.y += v.vy * dt; if (v.y > 700) { v.y = 700; v.vy = 0; }
  const gi = groundInfo(v.x, v.z, v.y);
  if (v.y <= gi.h) { if (v.vy < -8 && mine) { impact(v, -v.vy * 1.5); sfx("land"); } v.y = gi.h; v.vy = Math.max(0, v.vy); v.onGround = true; } else v.onGround = false;
  if (gi.water && v.y < .5) { v.inWater = true; }
  collideVehWorld(v, px, pz);
  v.speed = v.vx * fx + v.vz * fz; v.susp = 0;
  if (mine) engineSound(true, 300 + v.rotor * 500 + Math.abs(v.vy) * 20);
}
function drawHeli(v, F, pc) {
  pL(F, 0, 1.3, 0, 2.2, 1.9, 3.6, pc[0], pc[1], pc[2], -10); pLX(F, 0, 1.45, -1.9, 0, 0, 2.0, 1.4, 1.2, .06, .07, .09, -1);
  pL(F, 0, 1.6, 0, 2.24, .8, 2.4, .06, .07, .09, -1);
  pL(F, 0, 1.75, 4, .45, .45, 5, pc[0], pc[1], pc[2], -10); pL(F, 0, 2.4, 6.3, .12, 1.4, .9, pc[0], pc[1], pc[2], -10);
  pLX(F, .3, 2.5, 6.4, 0, v.rotAng * 1.7 || 0, .05, 1.5, .14, .2, .2, .22);
  for (const s of [-1, 1]) { pL(F, s * 1.05, .1, 0, .12, .12, 3.8, .2, .2, .22, -11); for (const z of [-.9, .9]) pL(F, s * .95, .4, z, .08, .6, .08, .2, .2, .22, -11); }
  pL(F, 0, 2.35, 0, .3, .3, .3, .2, .2, .22, -11);
  for (const k of [0, Math.PI / 2]) pLX(F, 0, 2.5, 0, (v.rotAng || 0) + k, 0, .35, .06, 10.5, .12, .12, .13);
  pL(F, 0, 1.0, -1.79, .3, .15, .02, 1, .97, .9, .3 + ENV.night * 1.5); pL(F, 0, .4, 0, .2, .1, .2, 1, .1, .1, Math.floor(G.t * 2) % 2 ? 2 : .1);
  if (v === PL.veh || v.driver) pLC(F, -.5, 1.6, -1.1, .22, .25, .22, (v.driver || GS.look).skin);
}
function heliMenu(v) {
  if (GS.items.heli) { enterVehicle(v); return; }
  openMenu("HÉLIPORT · " + v.T.name, [
    { label: "Louer pour un vol — " + fmt(1000), act: () => buy(1000, () => { v.rented = true; enterVehicle(v); toast("ESPACE monter · MAJ descendre · ↑↓ avancer/reculer · ←→ tourner"); }) },
    { label: "Acheter l'hélicoptère — " + fmt(250000), act: () => buy(250000, () => { GS.items.heli = 1; enterVehicle(v); addXP(2000); bigMsg("PILOTE !"); }) },
    { label: "Fermer", act: closeMenu }]);
}
