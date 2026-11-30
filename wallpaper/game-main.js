"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · boucle principale, caméra, commandes, interface
   ===================================================================== */
const CAMS = { pos: null };
const KP = {}, KPREV = {};
const kp = k => !!KP[k];
function updateKeys() { for (const k of "LRUDBTXCEMOHGPK1234567Q") { const d = key(k); KP[k] = d && !KPREV[k]; KPREV[k] = d; } }

/* ---------- caméra ---------- */
function cameraUpdate() {
  const sp = playerSpeed(); let eye, tgt, up = [0, 1, 0], fov = 60;
  if (PL.mode === "car" && G.world !== "inside") {
    const v = PL.veh, fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw);
    fov = 58 + clamp(sp / 95, 0, 1) * 13;
    if (G.view === 0 && !v.T.noCock) {
      const F = mkF(v.x, v.y + v.susp, v.z, v.yaw, v.pitch, v.roll);
      eye = fPt(F, 0, v.T.h - .14, .2); tgt = fPt(F, 0, v.T.h - .19, -20); up = V3.norm(F.b); CAMS.pos = null;
    } else {
      const far = G.view === 2 ? 1.7 : 1, dist = (5 + v.T.len) * far, h = (1.6 + v.T.h) * far;
      const want = [v.x - fx * dist, v.y + h, v.z - fz * dist];
      if (!CAMS.pos) CAMS.pos = want;
      const k = Math.min(1, G.dt * 6); CAMS.pos = CAMS.pos.map((c, i) => c + (want[i] - c) * k);
      eye = CAMS.pos; tgt = [v.x + fx * 6, v.y + 1.2, v.z + fz * 6];
    }
  } else {
    const fx = Math.sin(PL.yaw), fz = -Math.cos(PL.yaw), far = G.view === 1 ? 1.8 : 1;
    const dist = (PL.para ? 8 : 4.3) * far, h = (PL.para ? 3 : 1.75) * far;
    const want = [PL.x - fx * dist, PL.y + h + .5, PL.z - fz * dist];
    if (!CAMS.pos) CAMS.pos = want;
    const k = Math.min(1, G.dt * 7); CAMS.pos = CAMS.pos.map((c, i) => c + (want[i] - c) * k);
    eye = CAMS.pos.slice(); tgt = [PL.x + fx * 2, PL.y + 1.45, PL.z + fz * 2];
    if (G.faceCam) { eye = [0, 1.66, 42.2]; tgt = [0, 1.6, 40]; }
    if (PL.swim) tgt[1] = PL.y + 1.6;
  }
  // G : regarder derrière soi
  if (key("G") && G.world !== "inside") {
    const o = PL.mode === "car" ? PL.veh : PL, fx = Math.sin(o.yaw), fz = -Math.cos(o.yaw), ln = PL.mode === "car" ? o.T.len : 1, h = PL.mode === "car" ? o.T.h + 1 : 2;
    eye = [o.x + fx * (ln * .5 + 1.5), o.y + h, o.z + fz * (ln * .5 + 1.5)]; tgt = [o.x - fx * 25, o.y + 1, o.z - fz * 25]; up = [0, 1, 0]; CAMS.pos = null;
  }
  if (G.world === "inside" && INT) { eye = [clamp(eye[0], -INT.w / 2 + .3, INT.w / 2 - .3), clamp(eye[1], .5, INT.h - .3), clamp(eye[2], -INT.d / 2 + .3, INT.d / 2 - .3)]; fov = 66; }
  else if (!(PL.mode === "car" && G.view === 0)) {
    // la caméra ne rentre pas dans les murs : on la rapproche
    for (let i = 0; i < 6; i++) {
      let inside = false; forBoxes(eye[0], eye[2], (bx, bz, bw, bd, bh) => { if (Math.abs(eye[0] - bx) < bw / 2 + .3 && Math.abs(eye[2] - bz) < bd / 2 + .3 && eye[1] < bh + .3) inside = true; });
      if (!inside) break; eye = [lerp(eye[0], tgt[0], .3), lerp(eye[1], tgt[1] + .5, .3), lerp(eye[2], tgt[2], .3)];
    }
    const gh = groundInfo(eye[0], eye[2], eye[1]).h; if (eye[1] < gh + .4) eye[1] = gh + .4;
    if (CAMS.pos) CAMS.pos = eye.slice();
  }
  return makeView(fov * Math.PI / 180, eye, tgt, up);
}

/* ---------- monter / descendre de voiture ---------- */
function enterVehicle(v, silent) {
  if (v.ai && v.driver) {                              // on vole la voiture : le conducteur s'enfuit
    const lot = lotOf(v.x, v.z), n = { look: v.driver, i: lot ? lot.i : 8, j: lot ? lot.j : 9, mode: "flee", x: v.x - Math.cos(v.yaw) * 1.6, y: 0, z: v.z - Math.sin(v.yaw) * 1.6, yaw: 0, ph: 0, timer: 3, vx: -Math.cos(v.yaw), vz: -Math.sin(v.yaw), vy: 0, rot: 0, spd: 1.3, dir: 1, t: 0, say: "", sayT: 0 };
    say(n, pickR(["Ma voiture !!", "Au voleur !!", "Hé ! Reviens !", "Non mais je rêve…"])); NPCS.push(n);
    if (v.type === "police") addHeat(2, true); else addHeat(1, copNear(110));
  }
  if (v.ai && v.ai.mode === "race") return;
  if (v.mil && !v.stolen && G.world === "real") { v.stolen = true; const big = v.T.tank || v.T.jet; G.chaos = (G.chaos || 0) + (big ? 3 : 1); setWanted(Math.max(GS.wanted, big ? 4 : 3)); bigMsg(big ? "VÉHICULE MILITAIRE VOLÉ !" : "VÉHICULE VOLÉ À L'ARMÉE");
    toast(v.T.tank ? "Char : ↑↓ avancer · ←→ tourner · Clic / Ctrl : canon" : v.T.jet ? "Avion : ↑ gaz · ↓ freiner · ←→ s'incliner · ESPACE cabrer (décoller à 210 km/h) · MAJ piquer · Clic / Ctrl : mitrailleuses" : v.T.name, "#ffd84a"); }
  v.ai = null; v.driver = null; v.siren = false; v.world = G.world;
  PL.mode = "car"; PL.veh = v; PL.dance = false; G.view = G.carView == null ? 1 : G.carView; CAMS.pos = null;
  if (!silent) { sfx("click"); toast(v.T.name + (v.fly && G.world === "sim" ? " · peut voler (ESPACE)" : "")); }
}
function exitVehicle() {
  if (G.on && !G.fading) setTimeout(() => { try { saveGame(); } catch (e) { } }, 0);
  const v = PL.veh, sp = Math.hypot(v.vx, v.vz), lx = Math.cos(v.yaw), lz = Math.sin(v.yaw), off = v.T.w / 2 + .75;
  Object.assign(PL, { mode: "foot", veh: null, x: v.x - lx * off, z: v.z - lz * off, y: v.y + (v.onGround ? 0 : .5), yaw: v.yaw, vx: v.vx * .6, vz: v.vz * .6, vy: v.vy, para: false, swim: false });
  G.carView = G.view; G.view = 0; CAMS.pos = null; engineSound(false, 0); v.brake = false; if (v.T.heli && !GS.items.heli) v.rented = false;
  if (sp > 9 && v.onGround) { PL.down = 1.6; PL.rot = 0; toast("Tu sautes de la voiture en marche !"); }
  else if (!v.onGround && v.y > 15) toast("Tu sautes dans le vide… ESPACE pour le parachute !");
  sfx("click");
}
function leaveVehicleQuiet() { if (PL.mode !== "car") return; const v = PL.veh; exitVehicle(); PL.down = 0; v.vx = v.vz = 0; }
function horn() { tone("square", 420, 400, .45, .25); tone("square", 520, 500, .45, .2);
  const v = PL.veh; for (const n of NPCS) if (Math.hypot(n.x - v.x, n.z - v.z) < 18 && (n.mode === "walk" || n.mode === "plaza")) { n.mode = "flee"; n.timer = 1.5; const e = Math.hypot(n.x - v.x, n.z - v.z) || 1; n.vx = (n.x - v.x) / e; n.vz = (n.z - v.z) / e; if (Math.random() < .4) say(n, pickR(["Ça va, ça va !", "Oh !", "Calme-toi !"]), 1.5); } }

const WALKIN = ["apt", "dealer", "shop", "club", "tower", "clothes", "burger", "prop", "guns", "hospital", "bank", "gas", "police"];
const lbl = l => typeof l === "function" ? l() : l;
/* ---------- action de la touche E selon ce qu'il y a autour ---------- */
function context() {
  let best = null; const p = playerPos(), sp = playerSpeed();
  const offer = (label, act, d) => { if (!best || d < best.d) best = { label, act, d }; };
  if (G.world === "inside" && INT) {
    for (const s of INT.stations) { const d = Math.hypot(s.x - PL.x, s.z - PL.z); if (d < 1.8) offer(lbl(s.label), () => s.act(), d); }
    if (INT.kind !== "prison" && PL.z > INT.d / 2 - 2.2 && Math.abs(PL.x) < 1.6) offer("Sortir", () => exitInterior(), 0);
  } else if (G.world === "real") {
    for (const v of WORLD.venues) {
      if (PL.mode === "foot" && WALKIN.includes(v.kind)) { const d = Math.hypot(v.door[0] - p[0], v.door[1] - p[2]);
        if (d < 2.8) { if (v.kind === "prop" && !GS.owned[v.id]) offer("À vendre : " + v.name + " — " + fmt(v.price), () => propMenu(v), d); else offer("Entrer : " + v.name, () => enterVenue(v), d); } }
      if (PL.mode === "car" && sp < 5 && (v.kind === "garage" || v.kind === "wash" || v.kind === "repair")) { const d = Math.hypot(v.drivePt[0] - p[0], v.drivePt[1] - p[2]);
        if (d < 8) offer(v.kind === "garage" ? "Garage NEON (réparer, peinture, moteur, revendre)" : v.kind === "repair" ? "Stand de réparation" : "Lavage Express", () => v.kind === "garage" ? garageMenu(v) : v.kind === "repair" ? repairMenu(v) : washMenu(v), d); }
    }
    if (!MIS && !QUEST) for (const m of MARKERS) { const d = Math.hypot(m.x - p[0], m.z - p[2]); if (d < (PL.mode === "car" ? 8 : 3.5) && sp < 6) offer("Commencer : " + m.label, () => startMission(m), d); }
    if (MIS) { /* rien */ }
  }
  if (PL.mode === "foot" && G.world !== "inside") {
    for (const v of VEHS) { if (v.world !== G.world) continue; const d = Math.hypot(v.x - PL.x, v.z - PL.z); if (d < v.T.len / 2 + 1.8 && Math.abs(v.y - PL.y) < 2.5) offer(v.T.heli && !v.rented && !GS.items.heli && !v.mil ? "Hélicoptère : louer ou acheter" : (v.ai && v.driver ? "Voler : " : "Monter : ") + v.T.name + (v.mine ? " (à toi)" : ""), () => v.T.heli && !v.rented && !GS.items.heli && !v.mil ? heliMenu(v) : enterVehicle(v), d + .5); }
    if (G.world === "real") for (const n of NPCS) { if (n.mode === "down" || n.mode === "ride" || n.mode === "gone" || ["fight","brawl","robber","mugged","stand","flee","hurt"].indexOf(n.mode) >= 0 || n.hostile) continue; const d = Math.hypot(n.x - PL.x, n.z - PL.z); if (d < 2.3) offer("Parler", () => talk(n), d + .8); }
  } else if (PL.mode === "car" && G.world !== "inside") { const nm = PL.veh.T.tank ? "du char" : PL.veh.T.jet ? "l'avion" : PL.veh.T.heli ? "l'hélicoptère" : PL.veh.T.boat ? "du bateau" : PL.veh.T.bike ? "de la moto" : "de la voiture"; offer(PL.veh.T.boat ? "Quitter le bateau" : (PL.veh.onGround || PL.veh.y < 1 ? "Sortir " : "Sauter ") + (nm.startsWith("l'") ? "de " + nm : nm), exitVehicle, 50); }
  lifeOffers(offer, p); questOffers(offer, p); if (typeof wildOffers === "function") wildOffers(offer, p);
  if (best) { G.prompt = best.label; if (kp("E")) { KP.E = false; best.act(); } }
}
const TALK = ["Belle journée, hein ?", "T'as vu l'écran géant sur la place ? On dirait une autre ville dedans…", "Fais gaffe, la police patrouille dans le coin.", "Le club NEBULA est ouvert toute la nuit !",
  "La supérette vend des boissons énergisantes, ça fait courir plus vite.", "Il paraît qu'on peut monter tout en haut de la Tour Panorama.", "Le Garage NEON prépare les voitures : peinture, moteur, néons…",
  "Le Tour de l'île, c'est la course la plus dure !", "Je cherche mon chat. Tu l'as pas vu ?", "Ça fait une heure que j'attends le bus.", "La plage est trop belle au coucher du soleil.", "Salut !", "Laisse-moi tranquille.",
  "Au dépôt, ils paient bien pour les livraisons.", "Les taxis jaunes, ça rapporte si tu conduis bien.", "Y a un skatepark avec des rampes énormes à l'est.", "Tu sais qu'on peut sauter du bout de la jetée ?"];
function talk(n) {
  if (["fight","brawl","robber","mugged","stand"].indexOf(n.mode) >= 0 || n.hostile) return;   // un PNJ qui se défend/t'attaque ne se calme pas si on lui parle
  n.mode = "talk"; n.timer = 4.5;
  const r = Math.random(), un = WORLD.chips.map((c, i) => i).filter(i => GS.chips.indexOf(i) < 0 && GS.tips.indexOf(i) < 0 && WORLD.chips[i].w === "real");
  if (r < .18 && un.length) { const i = pickR(un); GS.tips.push(i); say(n, "Psst… j'ai vu une puce néon briller pas loin. Je te la note sur ta carte.", 5); toast("Nouvelle puce repérée sur la carte (M)"); }
  else if (r < .26 && !n.gave) { n.gave = true; say(n, "Tiens, pour ton essence !", 3.5); reward("Un passant te donne un peu d'argent", 20); }
  else say(n, pickR(TALK), 4.5);
}

/* ---------- la vitre / l'écran géant ---------- */
let shards = [];
function crossCheck(prev) {
  if (G.pendingWorld) return;
  const p = playerPos();
  if (G.world === "sim" && prev[2] < 0 && p[2] >= 0) breach("real");
  else if (G.world === "real" && prev[2] > .6 && p[2] <= .6 && Math.abs(p[0]) < MON.w / 2 - 1 && p[1] > MON.y0 - 1.5 && p[1] < MON.y0 + MON.h - 1) breach("sim");
}
function breach(to) {
  const p = playerPos(), vx = PL.mode === "car" ? PL.veh.vx : PL.vx, vz = PL.mode === "car" ? PL.veh.vz : PL.vz;
  for (let i = 0; i < 160; i++) { const a = Math.random() * 6.283, r = Math.random() * 14;
    shards.push({ p: [p[0] + Math.cos(a) * r, Math.max(.3, p[1] + 1 + Math.sin(a) * r * .6), p[2]], v: [vx * .5 + rnd(-7, 7), Math.random() * 9 + 2, vz * .6 + rnd(-5, 5)], r: [Math.random() * 6, Math.random() * 6], s: .3 + Math.random() * .9, life: 4 + Math.random() * 3 }); }
  G.flash = 1; G.slow = .9; G.shake = 1.6; sfx("explode"); sfx("zap");
  G.pendingWorld = to; G.pendingT = .12; G.breachSpeed = Math.hypot(vx, vz);
  bigMsg(to === "real" ? "SORTIE DE LA SIMULATION…" : "RETOUR DANS LA SIMULATION");
}
function arrive(to) {
  G.world = to; G.pendingWorld = null; G.shadowOnce = false; CAMS.pos = null;
  const sp = Math.max(PL.mode === "car" ? 18 : 3, G.breachSpeed || 0);
  if (to === "sim") { if (MIS) endMission("Mission abandonnée", "#ff5a6a"); if (GS.wanted) { toast("La police te suit dans la simulation !", "#ff5a6a"); G.simEvade = 0; } }
  const o = PL.mode === "car" ? PL.veh : PL; let yaw;
  if (to === "real") { o.x = clamp(o.x, -MON.w / 2 + 5, MON.w / 2 - 5); o.y = clamp(o.y, MON.y0 + .2, MON.y0 + MON.h - 4); o.z = 3; yaw = clamp(((o.yaw % 6.283) + 6.283) % 6.283, Math.PI - .5, Math.PI + .5); }
  else { o.z = -2; o.x = clamp(o.x, -400, 400); yaw = clamp(Math.atan2(Math.sin(o.yaw), Math.cos(o.yaw)), -.5, .5); }
  o.yaw = yaw; o.vx = Math.sin(yaw) * sp; o.vz = -Math.cos(yaw) * sp; if (o.vy < 0) o.vy = 2;
  if (PL.mode === "car") { PL.veh.world = to; PL.yaw = yaw; }
  bigMsg(to === "real" ? "MONDE RÉEL" : "SIMULATION"); saveGame();
  if (to === "real") reward("Tu es sorti de la simulation !", 100, "escape");
  for (const f of FIGH) { f.rag = null; f.gone = 0; }
}
function shardParts(dt) {
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i]; s.life -= dt; if (s.life <= 0) { shards.splice(i, 1); continue; }
    s.v[1] -= 9.8 * dt; s.p = V3.add(s.p, V3.mul(s.v, dt)); s.r[0] += dt * 5; s.r[1] += dt * 4;
    if (s.p[1] < .05) { s.p[1] = .05; s.v = [s.v[0] * .4, -s.v[1] * .2, s.v[2] * .4]; }
    const F = mkF(s.p[0], s.p[1], s.p[2], s.r[0], s.r[1], 0); pL(F, 0, 0, 0, s.s, s.s * .7, .03, .75, .95, 1, G.world === "sim" ? .6 : .15);
  }
}

/* ---------- ce qu'on dessine à chaque image ---------- */
function drawMarker(x, y, z, col, s = 1) {
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283 + G.t * .6; pBox(x + Math.cos(a) * 1.6 * s, y + .06, z + Math.sin(a) * 1.6 * s, a + 1.57, .9 * s, .06, .14, col[0], col[1], col[2], 1.4); }
  const F = mkF(x, y + 1.6 * s + Math.sin(G.t * 3) * .15, z, G.t * 2, .785, 0); pL(F, 0, 0, 0, .55 * s, .55 * s, .55 * s, col[0], col[1], col[2], 1.2);
}
function drawBeam(x, z, col) { pBox(x, 40, z, 0, .7, 80, .7, col[0], col[1], col[2], .9); drawMarker(x, 0, z, col, 1.6); }
function trafficLights(p) {
  const k0 = Math.round((p[0] + 800) / 100), l0 = Math.round((p[2] + 800) / 100);
  for (let k = k0 - 2; k <= k0 + 2; k++) for (let l = l0 - 2; l <= l0 + 2; l++) {
    if (k < 0 || k > 16 || l < 0 || l > 16) continue; const x = LN(k), z = LN(l); if (Math.abs(x) < 100 && Math.abs(z) < 100) continue;
    const sx0 = lightState(k, l, 0, G.t), sz0 = lightState(k, l, 1, G.t), C = [[.1, 1, .3], [1, .7, .05], [1, .08, .05]];
    for (const [sx, sz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      if (poleDown(k, l, sx, sz)) continue;
      const px = x + sx * 10.8, pz = z + sz * 10.8; pBox(px, 5.4, pz, 0, .4, .9, .4, .12, .12, .13);
      const a = C[sx0], b = C[sz0];
      pBox(px - sx * .21, 5.4 + (sx0 - 1) * -.25, pz, 0, .04, .22, .22, a[0], a[1], a[2], 2);
      pBox(px, 5.4 + (sz0 - 1) * -.25, pz - sz * .21, 0, .22, .22, .04, b[0], b[1], b[2], 2);
    }
  }
}
function buildScene(cam) {
  const e = cam.eye, F = cam.F, dt = G.dt;
  if (G.world === "inside") { drawInterior(); drawPlayerFoot(); drawUnits(cam); drawLasers(); gearDraw(); orderDraw(cam); weaponsDraw(dt); return; }
  for (const v of VEHS) {
    if (v.world !== G.world) continue;
    if (v === PL.veh && G.view === 0 && !v.T.noCock) continue;
    const dx = v.x - e[0], dz = v.z - e[2], d2 = dx * dx + dz * dz; if (d2 > 650 * 650) continue;
    if (dx * F[0] + dz * F[2] < -8 && d2 > 100) continue;
    drawVehicle(v, d2 > 240 * 240 ? 2 : d2 > 75 * 75 ? 1 : 0);
  }
  if (G.arrest) { drawArrest(); } else if (PL.mode === "foot") drawPlayerFoot();
  const p = playerPos();
  WORLD.chips.forEach((c, i) => { if (c.w !== G.world || GS.chips.indexOf(i) >= 0 || Math.abs(c.x - p[0]) > 300 || Math.abs(c.z - p[2]) > 300) return;
    const Fc = mkF(c.x, c.y + Math.sin(G.t * 2 + i) * .25, c.z, G.t * 2.5 + i, .785, 0); pL(Fc, 0, 0, 0, .8, .8, .8, 0, .95, 1, 1.8); pL(Fc, 0, 0, 0, .5, .5, .5, 1, 1, 1, 2); });
  if (G.world === "real") {
    drawNPCs(cam); drawUnits(cam); drawLasers(); boomDraw(dt); lifeDraw(cam); questDraw(); orderDraw(cam); if (typeof wildDraw === "function") wildDraw(cam); if (typeof mpDraw === "function") mpDraw(cam); trafficLights(p); for (const v of VEHS) if (v.ai && v.ai.mode === "air") drawSearchlight(v);
    for (const m of MARKERS) if (!MIS && Math.abs(m.x - p[0]) < 200 && Math.abs(m.z - p[2]) < 200) drawMarker(m.x, 0, m.z, m.col, 1.4);
    for (const v of WORLD.venues) if (WALKIN.includes(v.kind) && Math.abs(v.door[0] - p[0]) < 120 && Math.abs(v.door[1] - p[2]) < 120) drawMarker(v.door[0], 0, v.door[1], v.kind === "prop" && GS.owned[v.id] ? [.3, 1, .5] : v.col, .7);
    for (const v of WORLD.venues) if ((v.kind === "garage" || v.kind === "wash" || v.kind === "repair") && Math.abs(v.drivePt[0] - p[0]) < 150 && Math.abs(v.drivePt[1] - p[2]) < 150) drawMarker(v.drivePt[0], 0, v.drivePt[1], v.col, 2);
    if (Math.abs(p[0] - BASE.x1) < 160 && Math.abs(p[2] + 650) < 160) drawMarker(BASE.x1 + 8, 0, -650, [1, .2, .15], 1.2);
    if (MIS) {
      if (MIS.kind === "race") { for (let k = MIS.pcp; k < Math.min(MIS.cps.length, MIS.pcp + 2); k++) { const c = MIS.cps[k]; const col = k === MIS.pcp ? [1, .85, .2] : [.4, .4, .45];
        for (const s of [-1, 1]) for (const a of [0, 1]) pBox(c[0] + (a ? s * 10 : 0), 4, c[1] + (a ? 0 : s * 10), 0, .6, 8, .6, col[0], col[1], col[2], k === MIS.pcp ? 1.2 : .2);
        if (k === MIS.pcp) drawBeam(c[0], c[1], col); } }
      else if (MIS.kind === "taxi" && !MIS.dest) drawBeam(MIS.fare.x, MIS.fare.z, [.3, .6, 1]);
      else drawBeam(MIS.tx, MIS.tz, [1, .85, .2]);
    }
    updateFireworks(dt);
  } else if (G.world === "sim") { simTraffic(0, true); fighters(0, true); simDraw(cam, dt); }
  if (GS.wp && G.world === "real") drawBeam(GS.wp.x, GS.wp.z, [.75, .3, 1]);
  smokeUpdate(dt, cam); drawRain(cam); weaponsDraw(dt); gearDraw();
  shardParts(dt);
}

/* ---------- mise à jour du jeu ---------- */
function update(dt) {
  G.prompt = ""; G.missionText = "";
  if (kp("Q")) { if (MENU) closeMenu(); else pauseMenu(); }                 // Échap : menu pause
  if (MENU && MENU.pause) { pauseInput(); return; }
  if (G.arrest) { arrestUpdate(dt); sanitize(); radioTick(); sirenTick(); return; }   // arrestation en cours : monde figé, animation
  if (kp("C")) { if (PL.mode === "car") G.view = (G.view + 1) % 3 || (PL.veh.T.noCock ? 1 : 0); else G.view = 1 - G.view; CAMS.pos = null; sfx("click"); }
  if (kp("M")) { G.map = !G.map; sfx("click"); }
  if (kp("O")) { RADIO.st = (RADIO.st + 1) % 4; toast("Radio : " + RADIO.names[RADIO.st]); }
  if (kp("H") && PL.mode === "car") horn();
  if (kp("P")) { if (MENU && MENU.mobile) closeMenu(); else phone(); }
  if (MENU) menuInput();
  if (PL.dance && (key("U") || key("D") || key("L") || key("R"))) PL.dance = false;
  const prev = playerPos(), prevW = G.world;
  if (PL.mode === "car") {
    const v = PL.veh, lock = MENU || (MIS && MIS.kind === "race" && MIS.t < 0);
    const inp = lock ? { thr: 0, steer: 0 } : { thr: key("U") - key("D"), steer: key("R") - key("L"), fly: key("B"), turbo: key("T"), hand: G.world === "real" && key("B") && !v.T.heli && !v.T.boat && !v.T.jet };
    if (SET.invFly && (v.T.heli || v.T.jet)) { const t = inp.fly; inp.fly = inp.turbo; inp.turbo = t; }
    vehPhysics(v, inp, dt); v.hitT -= dt;
    PL.x = v.x; PL.y = v.y; PL.z = v.z; PL.yaw = v.yaw;
    const sp = Math.abs(v.speed); GS.stats.dist += sp * dt; GS.stats.maxKmh = Math.max(GS.stats.maxKmh, sp * 3.6);
    if (!v.T.heli && !v.T.jet) engineSound(true, (v.rpm || 900) * .27 + (inp.turbo ? 150 : 0) + (inp.fly && v.fly ? 200 : 0));
    if (inp.turbo && !G.tb && v.onGround) sfx("turbo"); G.tb = inp.turbo;
    if (v.inWater && !v.T.boat) splash(v);
  } else if (!MENU) footPhysics(dt); else { PL.vx = PL.vz = 0; }
  if (!MENU) context();
  if (G.world === prevW) crossCheck(prev);           // pas de passage d'écran en sortant d'un bâtiment
  if (G.pendingWorld && (G.pendingT -= dt) <= 0) arrive(G.pendingWorld);
  if (G.world === "real") {
    const t0 = GS.tod; GS.tod = (GS.tod + dt / 60) % 24; if (t0 < 8 && GS.tod >= 8) payday();
    updateVehicles(dt); updateNPCs(dt); updateWanted(dt); unitsUpdate(dt); updateMission(dt); updateCollect(dt);
  } else if (G.world === "sim") { simTraffic(dt, false); fighters(dt, false); updateCollect(dt); simUpdate(dt); if (G.frame === 8) G.snapNext = true; }
  else if (G.world === "inside") unitsUpdate(dt);
  robUpdate(dt); chaosUpdate(dt); lifeUpdate(dt); gearUpdate(dt); questUpdate(dt); questTick2(dt); orderUpdate(dt); if (typeof wildUpdate === "function") wildUpdate(dt); if (typeof mpUpdate === "function") mpUpdate(dt);
  sanitize();
  weatherUpdate(dt); healthUpdate(dt); gpsUpdate(); weaponsUpdate(dt);
  const hr = Math.floor(GS.tod); if (G.lastHour !== hr) { if (G.lastHour != null) stocksHour(); G.lastHour = hr; }
  GS.energy = Math.max(0, GS.energy - dt); GS.stats.play += dt;
  G.shake = Math.max(0, G.shake - dt * 2.5);
  if ((G.saveT = (G.saveT || 0) + dt) > 20) { G.saveT = 0; saveGame(); }
  radioTick(); sirenTick();
}
// filet de sécurité : une valeur invalide (NaN) ne doit jamais casser la partie
const ok = (...a) => a.every(Number.isFinite);
function sanitize() {
  if (!ok(PL.x, PL.y, PL.z, PL.vx, PL.vy, PL.vz, PL.yaw)) Object.assign(PL, { x: G.world === "sim" ? 4 : 10, y: 0, z: G.world === "sim" ? -18 : 110, vx: 0, vy: 0, vz: 0, yaw: 0, para: false, down: 0 });
  for (const v of VEHS) if (!ok(v.x, v.y, v.z, v.vx, v.vy, v.vz, v.yaw, v.yawRate, v.steer)) { Object.assign(v, { vx: 0, vy: 0, vz: 0, yawRate: 0, steer: 0, pitch: 0, roll: 0, y: 0 }); if (!ok(v.x, v.z, v.yaw)) { v.yaw = 0; if (v.ai) aiPlaceOnRoad(v); else { v.x = 10; v.z = 115; } } }
  if (!ok(GS.money)) GS.money = 0; if (!ok(GS.tod)) GS.tod = 12;
  if ((G.frame & 31) === 0) for (const n of NPCS) if (!ok(n.x, n.z, n.y) || (n.mode === "walk" && !ok(n.t))) {
    if (n.i === undefined) Object.assign(n, { mode: "plaza", x: 20, z: 40, y: 0, timer: 1 });
    else { n.t = Math.random() * PER; n.dir = n.dir || 1; n.spd = n.spd || 1.2; const q = perim(n.i, n.j, n.t); Object.assign(n, { mode: "walk", x: q[0], z: q[1], y: 0, vx: 0, vy: 0, vz: 0, rot: 0 }); }
  }
}
function splash(v) {
  sfx("whoosh"); noise(.6, .7, "lowpass", 900, 200);
  const k = Math.max(Math.abs(v.x), Math.abs(v.z)), s = 790 / k;
  Object.assign(v, { x: v.x * s, z: v.z * s, y: 0, vx: 0, vz: 0, vy: 0, yaw: yawTo(-v.x, -v.z) }); v.inWater = false;
  toast("Plouf ! Ta voiture a été repêchée et ramenée sur la côte."); G.flash = .5;
}
function updateVehicles(dt) {
  const p = playerPos(), act = [];
  for (const v of VEHS) {
    if (v.world !== "real" || v === PL.veh) continue;
    if (v.ai && v.ai.mode === "air") { airUpdate(v, dt); continue; }
    if (v.ai && v.ai.mode === "drop") { dropUpdate(v, dt); continue; }
    if (v.ai && (v.ai.mode === "sea" || v.ai.mode === "dog" || v.ai.mode === "gunship")) continue;            // vedettes et chasseurs : game-gear.js
    if (v.ai) { vehPhysics(v, aiControl(v, dt), dt); if (v.ai && (v.ai.mode !== "traffic" || v.ai.wreck > 0)) act.push(v); }
    else if (!v.onGround || Math.hypot(v.vx, v.vz) > .05) { vehPhysics(v, { thr: 0, steer: 0 }, dt); act.push(v); }
    if (v.inWater) { if (v.mine) splash(v); else { v.inWater = false; if (v.ai) aiPlaceOnRoad(v); else { v.x = v.x * .85; v.z = v.z * .85; v.y = 0; v.vx = v.vz = 0; } } }
    v.honk = Math.max(0, (v.honk || 0) - dt);
  }
  if (PL.mode === "car" && PL.veh.world === "real") act.push(PL.veh);
  for (const a of act) for (const b of VEHS) if (b !== a && b.world === "real") vehVsVeh(a, b);
  void p;
}

/* ---------- interface ---------- */
let HUD = null;
function gHudInit() {
  if (HUD) return;
  const st = document.createElement("style");
  st.textContent = `
  #gHud { position:absolute; left:0; top:0; z-index:22; pointer-events:none; font-family:Bahnschrift,"Segoe UI",sans-serif; color:#fff; display:none; }
  #gTop { position:absolute; right:34px; top:24px; text-align:right; }
  #gMoney { font-size:42px; font-weight:700; color:#7dff7a; text-shadow:0 2px 0 #000,0 0 14px rgba(0,0,0,.7); }
  #gStars { font-size:32px; letter-spacing:5px; color:rgba(255,255,255,.22); text-shadow:0 2px 0 #000; } #gStars b { color:#ffd84a; text-shadow:0 0 12px #ffb000; } #gStars b.r { color:#ff3a3a; text-shadow:0 0 14px #ff0000; }
  #gStars.blink b { animation:gbl .5s steps(2) infinite; } @keyframes gbl { 50% { color:#5aa0ff; text-shadow:0 0 12px #2060ff; } }
  #gClock { font-size:20px; color:#efe6ff; text-shadow:0 2px 0 #000; } #gExtra { font-size:16px; color:#9fe8ff; text-shadow:0 2px 0 #000; margin-top:2px; }
  #gRadarW { position:absolute; left:34px; bottom:34px; width:270px; height:270px; border-radius:50%; overflow:hidden; box-shadow:0 0 0 4px rgba(0,0,0,.6),0 0 24px rgba(0,0,0,.6); }
  #gHp { position:absolute; left:44px; bottom:18px; width:250px; height:8px; background:rgba(0,0,0,.6); border-radius:4px; overflow:hidden; }
  #gHp i { display:block; height:100%; width:100%; background:linear-gradient(90deg,#3bd16f,#7dff7a); transition:width .3s; }
  #gHp.low i { background:linear-gradient(90deg,#ff3040,#ff7a5a); }
  #gAr { position:absolute; left:44px; bottom:30px; width:250px; height:6px; background:rgba(0,0,0,.6); border-radius:3px; overflow:hidden; display:none; }
  #gAr i { display:block; height:100%; width:0; background:linear-gradient(90deg,#3a7bff,#7ab8ff); }
  #gWep { font-size:22px; font-weight:700; color:#fff; text-shadow:0 2px 0 #000; margin-top:4px; }
  #gHurt { position:absolute; left:0; top:0; pointer-events:none; opacity:0; background:radial-gradient(ellipse at center, rgba(255,0,0,0) 55%, rgba(200,0,0,.65) 100%); }
  #gMission { position:absolute; top:26px; transform:translateX(-50%); padding:9px 20px; background:rgba(8,4,16,.66); border-left:4px solid #ffd84a; font-size:20px; white-space:nowrap; display:none; }
  #gPrompt { position:absolute; transform:translateX(-50%); padding:9px 18px; background:rgba(8,4,16,.78); border-radius:8px; font-size:20px; white-space:nowrap; display:none; }
  #gPrompt b { display:inline-block; background:#fff; color:#000; border-radius:5px; padding:0 9px; margin-right:12px; font-weight:800; }
  #gFeed { position:absolute; left:34px; bottom:330px; width:560px; }
  .gT { background:rgba(8,4,16,.74); padding:8px 15px; margin-top:6px; font-size:18px; border-left:4px solid #00e5ff; transition:opacity .6s; text-shadow:0 1px 0 #000; }
  #gMenu { position:absolute; top:140px; width:560px; background:rgba(8,4,16,.9); border:1px solid rgba(0,229,255,.45); font-size:18px; display:none; }
  #gMenu h3 { margin:0; padding:13px 18px; background:linear-gradient(90deg,#b026ff,#00b8d4); font-size:20px; letter-spacing:2px; }
  #gMenu .i { padding:8px 18px; color:#9a92ad; } #gMenu .i.a { color:#fff; } #gMenu .i.s { background:rgba(255,255,255,.16); color:#fff; box-shadow:inset 4px 0 0 #ffd84a; }
  #gMenu .h { padding:9px 18px; font-size:14px; color:#9a8fb5; border-top:1px solid rgba(255,255,255,.1); }
  #gMap { position:absolute; display:none; box-shadow:0 0 0 3px rgba(0,0,0,.7),0 0 60px rgba(0,0,0,.8); }
  #gFade { position:absolute; left:0; top:0; background:#000; opacity:0; transition:opacity .35s; }
  #gFade span { position:absolute; top:44%; transform:translateX(-50%); font-size:60px; font-weight:700; letter-spacing:14px; color:#fff; text-shadow:0 0 30px #b026ff; }
  .gL { position:absolute; transform:translate(-50%,-100%); font-size:15px; white-space:nowrap; padding:3px 10px; border-radius:5px; background:rgba(8,4,16,.62); text-shadow:0 1px 0 #000; }
  .gB { position:absolute; transform:translate(-50%,-100%); font-size:16px; max-width:340px; padding:7px 13px; border-radius:14px; background:#fff; color:#111; box-shadow:0 3px 10px rgba(0,0,0,.4); }
  ` + PHONE_CSS;
  document.head.appendChild(st);
  const d = document.createElement("div"); d.id = "gHud";
  d.innerHTML = `<div id="gTop"><div id="gMoney">0 $</div><div id="gStars"></div><div id="gClock"></div><div id="gExtra"></div><div id="gWep"></div></div>
    <div id="gRadarW"><canvas id="gRadar" width="270" height="270"></canvas></div><div id="gHp"><i></i></div><div id="gAr"><i></i></div><div id="gHurt"></div><div id="gMission"></div><div id="gPrompt"></div><div id="gFeed"></div>
    <div id="gMenu"></div><div id="gPhone"><div class="pIn"></div></div><canvas id="gMap"></canvas><div id="gLabels"></div><div id="gFade"><span></span></div>`;
  document.body.appendChild(d);
  HUD = { root: d, money: $("gMoney"), stars: $("gStars"), clock: $("gClock"), extra: $("gExtra"), radar: $("gRadar").getContext("2d"), mission: $("gMission"), prompt: $("gPrompt"), feed: $("gFeed"), menu: $("gMenu"),
    map: $("gMap"), labels: $("gLabels"), fade: $("gFade"), hp: $("gHp"), ar: $("gAr"), phone: $("gPhone"), wep: $("gWep"), hurt: $("gHurt"), pool: [], last: {} };
}
function layoutHud() {
  if (!HUD) return;
  const sw1 = N >= 2 ? sw : W, pl = G.px - sw1 / 2;
  Object.assign(HUD.root.style, { width: W + "px", height: H + "px" });
  HUD.mission.style.left = G.px + "px"; HUD.prompt.style.left = G.px + "px"; HUD.prompt.style.top = (H * .66) + "px";
  HUD.menu.style.left = (pl + sw1 - 620) + "px"; Object.assign(HUD.phone.style, { left: (pl + sw1 - 380) + "px", top: (H - 700) + "px" });
  const ms = Math.round(Math.min(sw1, H) * .86); HUD.map.width = ms; HUD.map.height = ms; Object.assign(HUD.map.style, { left: (G.px - ms / 2) + "px", top: ((H - ms) / 2) + "px", width: ms + "px", height: ms + "px" });
  Object.assign(HUD.fade.style, { width: W + "px", height: H + "px" }); Object.assign(HUD.hurt.style, { width: W + "px", height: H + "px" }); HUD.fade.firstChild.style.left = G.px + "px";
  const m = $("cpWorld"); if (m) m.style.left = (G.px - 960) + "px";
}
function toast(text, col) {
  (G.msgLog = G.msgLog || []).push(clockStr() + " · " + text); if (G.msgLog.length > 40) G.msgLog.shift();
  if (!HUD) return; const t = document.createElement("div"); t.className = "gT"; t.textContent = text; if (col) t.style.borderLeftColor = col;
  HUD.feed.appendChild(t); while (HUD.feed.children.length > 5) HUD.feed.removeChild(HUD.feed.firstChild);
  setTimeout(() => { t.style.opacity = 0; setTimeout(() => t.remove(), 700); }, 5200);
}
function bigMsg(t) { const m = $("cpWorld"); if (!m) return; m.textContent = t; m.style.opacity = 1; G.msgT = 2.5; }
function fadeTo(text, fn, hold = .7) {
  if (!HUD || G.fading) { fn(); return; } G.fading = true;
  HUD.fade.firstChild.textContent = text; HUD.fade.style.opacity = 1;
  setTimeout(() => { try { fn(); } catch (e) { } CAMS.pos = null; setTimeout(() => { HUD.fade.style.opacity = 0; G.fading = false; }, hold * 1000); }, 380);
}
function clockStr() { const h = Math.floor(GS.tod), m = Math.floor((GS.tod - h) * 60); return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0"); }
function setTxt(el, k, v) { if (HUD.last[k] !== v) { HUD.last[k] = v; el.innerHTML = v; } }
function hud(dt, cam) {
  setTxt(HUD.money, "m", GS.money.toLocaleString("fr-FR") + " $");
  const ar = GS.armor || 0; HUD.ar.style.display = ar > 0 && G.world === "real" ? "block" : "none"; HUD.ar.firstChild.style.width = Math.min(100, ar > 100 ? ar / 2 : ar) + "%"; gearHud(); if (typeof simHud === "function") simHud(); if (typeof mpHud === "function") mpHud();
  const cw = curW(), clip = W8.clip[GS.cur] == null ? Math.min(cw.mag || 0, ammoOf(GS.cur)) : W8.clip[GS.cur];
  setTxt(HUD.wep, "w", PL.mode === "foot" && (G.world === "real" || armedInside()) && GS.cur !== "fist" ? cw.name + (cw.melee ? "" : cw.throw ? "  ×" + ammoOf(GS.cur) : "  " + (W8.reload > 0 ? "recharge…" : clip + " | " + Math.max(0, ammoOf(GS.cur) - clip))) : "");
  const hp = GS.hp == null ? 100 : GS.hp; HUD.hp.firstChild.style.width = hp + "%"; HUD.hp.className = hp < 35 ? "low" : ""; HUD.hp.style.display = G.world === "real" ? "block" : "none";
  HUD.hurt.style.opacity = Math.max((G.hurtFx || 0) * .8, hp < 35 ? (.25 + .2 * Math.sin(G.t * 5)) * (1 - hp / 35) : 0);
  setTxt(HUD.stars, "s", GS.wanted >= 6 ? '<b class="r">★★★★★★</b>' : GS.wanted ? "<b>" + "★".repeat(GS.wanted) + "</b>" + "★".repeat(5 - GS.wanted) : "");
  HUD.stars.className = GS.wanted && GS.evade < .5 ? "blink" : "";
  setTxt(HUD.clock, "c", G.world === "real" ? clockStr() : G.world === "sim" ? "SIMULATION" : INT ? INT.venue.name : "");
  setTxt(HUD.extra, "x", "Niveau " + level() + " · " + (GS.energy > 0 ? "⚡ énergie " + Math.ceil(GS.energy) + " s · " : "") + "puces " + GS.chips.length + "/" + WORLD.chips.length);
  setTxt(HUD.mission, "mi", G.missionText || ""); HUD.mission.style.display = G.missionText ? "block" : "none";
  setTxt(HUD.prompt, "p", G.prompt ? "<b>E</b>" + G.prompt : ""); HUD.prompt.style.display = G.prompt && !MENU ? "block" : "none";
  if (MENU && MENU.mobile) { setTxt(HUD.phone.firstChild, "ph", phoneHTML()); HUD.phone.style.display = "block"; } else HUD.phone.style.display = "none";
  if (MENU && !MENU.mobile) { const h = "<h3>" + MENU.title + "</h3>" + MENU.items.map((it, i) => `<div class="i${it.act ? " a" : ""}${i === MENU.sel ? " s" : ""}">${it.label}</div>`).join("") + `<div class="h">↑ ↓ choisir · E valider · argent : ${GS.money.toLocaleString("fr-FR")} $</div>`; setTxt(HUD.menu, "menu", h); }
  HUD.menu.style.display = MENU && !MENU.mobile ? "block" : "none";
  if ((G.radarT = (G.radarT || 0) - dt) <= 0) { G.radarT = .05; drawRadar(); if (G.map) drawMap(); }
  HUD.map.style.display = G.map ? "block" : "none";
  hudLabels(cam);
  const ch = PL.mode === "car" && G.view === 0 && !PL.veh.T.noCock && G.world !== "inside" && !key("G");
  for (const id of ["cockpit", "gauges", "yoke"]) $(id).style.display = ch ? "block" : "none";
  const sp = $("cpSpeed"); sp.style.display = PL.mode === "car" ? "block" : "none";
  if (PL.mode === "car") {
    const v = PL.veh, kmh = Math.abs(v.speed) * 3.6;
    setTxt(sp, "sp", Math.round(kmh) + "<small>KM/H</small>" + (ch ? "" : "<small> · " + Math.round(v.y) + " M</small>"));
    sp.style.top = (ch ? H * .80 : H - 120) + "px"; sp.style.left = (ch ? G.px : G.px) + "px";
    if (ch) { const c = gGa.getContext("2d"); c.clearRect(0, 0, 760, 220);
      for (const [x, val, max, col] of [[80, kmh, 340, "#00e5ff"], [680, v.y, 600, "#ff2bd6"]]) { const a = Math.PI * .75 + clamp(val / max, 0, 1) * Math.PI * 1.5;
        c.strokeStyle = col; c.lineWidth = 4; c.shadowColor = col; c.shadowBlur = 10; c.beginPath(); c.moveTo(x, 110); c.lineTo(x + Math.cos(a) * 62, 110 + Math.sin(a) * 62); c.stroke();
        c.lineWidth = 5; c.globalAlpha = .5; c.beginPath(); c.arc(x, 110, 70, Math.PI * .75, a); c.stroke(); c.globalAlpha = 1; c.shadowBlur = 0;
        c.fillStyle = "#fff"; c.font = "600 18px Bahnschrift, 'Segoe UI', sans-serif"; c.textAlign = "center"; c.fillText(Math.round(val), x, 116); }
      gYoke.style.transform = `rotate(${v.steer * 2.2}rad)`; }
  }
  const help = PL.mode === "car"
    ? `<div class="t">${PL.veh.T.heli || PL.veh.T.jet || PL.veh.T.tank ? "AUX COMMANDES" : PL.veh.T.boat ? "À LA BARRE" : "AU VOLANT"} <span>// ${PL.veh.T.name.toUpperCase()}</span></div><div>${PL.veh.T.jet ? "↑ gaz · ↓ réduire / freiner · ← → s'incliner · ESPACE cabrer (décolle vers 210 km/h) · MAJ piquer · Clic / Ctrl mitrailleuses" : PL.veh.T.tank ? "↑ ↓ avancer / reculer · ← → tourner · Clic / Ctrl : tirer au canon (vise tout seul)" : PL.veh.T.heli ? "ESPACE monter · MAJ descendre · ↑ ↓ avancer / reculer · ← → tourner" : PL.veh.T.boat ? "↑ avancer · ↓ reculer · ← → tourner · MAJ plein gaz" : "← → tourner · ↑ accélérer · ↓ freiner · MAJ turbo" + (PL.veh.fly && G.world === "sim" ? " · ESPACE voler" : " · ESPACE frein à main")}</div><div>E sortir · C vue · G regarder derrière · R radio · H klaxon · M carte · P téléphone · Échap menu</div>`
    : PL.swim ? `<div class="t">DANS L'EAU <span>// NAGE</span></div><div>↑ nager · MAJ crawl rapide · ↓ reculer · ← → tourner</div><div>E monter dans un bateau · M carte · P téléphone · Échap menu</div>`
    : `<div class="t">À PIED <span>// ${G.world === "inside" ? "INTÉRIEUR" : G.world === "sim" ? "SIMULATION" : "MONDE RÉEL"}</span></div><div>← → tourner · ↑ avancer · MAJ courir · ESPACE sauter</div><div>E interagir · C vue · G derrière · M carte · P téléphone · Échap menu</div><div>Clic / Ctrl tirer · 1-6 armes (${curW().name})</div>`;
  setTxt($("cpHud"), "help", help + (G.world === "sim" ? `<div class="v">La vitre est derrière toi : fonce dedans pour sortir</div>` : "") + `<div class="x"><b>X</b> : quitter le jeu</div>`);
  if (G.msgT > 0 && (G.msgT -= dt) <= 0) $("cpWorld").style.opacity = 0;
  if (G.flash > 0) { G.flash -= dt * 1.5; gCan.style.filter = G.flash > 0 ? `brightness(${1 + G.flash * 2})` : ""; }
}
function hudLabels(cam) {
  const list = [], p = playerPos();
  if (G.world === "real") {
    if (Math.hypot(BASE.x1 + 8 - p[0], -650 - p[2]) < 140) list.push({ x: BASE.x1 + 8, y: 7, z: -650, t: "BASE MILITAIRE · ZONE INTERDITE", c: "gL", col: [1, .2, .15] });
    for (const v of WORLD.venues) { const d = Math.hypot(v.door[0] - p[0], v.door[1] - p[2]); if (d < 90) list.push({ x: v.door[0], y: 4.6, z: v.door[1], t: v.kind === "prop" ? (GS.owned[v.id] ? v.name + " · à toi" : "À VENDRE · " + v.name + " · " + fmt(v.price)) : v.name + (GS.owned[v.id] ? " · à toi" : ""), c: "gL", col: v.kind === "prop" && GS.owned[v.id] ? [.3, 1, .5] : v.col }); }
    if (!MIS) for (const m of MARKERS) { const d = Math.hypot(m.x - p[0], m.z - p[2]); if (d < 110) list.push({ x: m.x, y: 4, z: m.z, t: m.label, c: "gL", col: m.col }); }
    for (const n of NPCS) if (n.sayT > 0 && n.say && Math.abs(n.x - p[0]) < 45 && Math.abs(n.z - p[2]) < 45) list.push({ x: n.x, y: 2.25, z: n.z, t: n.say, c: "gB" });
    if (MIS && MIS.kind !== "race") list.push({ x: MIS.kind === "taxi" && !MIS.dest ? MIS.fare.x : MIS.tx, y: 6, z: MIS.kind === "taxi" && !MIS.dest ? MIS.fare.z : MIS.tz, t: Math.round(Math.hypot((MIS.tx || 0) - p[0], (MIS.tz || 0) - p[2])) + " m", c: "gL", col: [1, .85, .2] });
  } else if (G.world === "inside" && INT) for (const s of INT.stations) list.push({ x: s.x, y: 2.2, z: s.z, t: lbl(s.label), c: "gL", col: [1, .85, .2] });
  if (typeof mpLabels === "function") mpLabels(list, p);
  let n = 0;
  for (const L of list) {
    const q = project(cam, L.x, L.y, L.z); if (!q || q[0] < -50 || q[0] > W + 50 || q[1] < 0 || q[1] > H) continue;
    let el = HUD.pool[n]; if (!el) { el = HUD.pool[n] = document.createElement("div"); HUD.labels.appendChild(el); }
    if (el.className !== L.c) el.className = L.c; if (el._t !== L.t) { el._t = L.t; el.textContent = L.t; }
    el.style.left = q[0] + "px"; el.style.top = q[1] + "px"; el.style.display = "block";
    if (L.col) el.style.borderBottom = "2px solid rgb(" + L.col.map(c => Math.round(c * 255)).join(",") + ")";
    if (++n >= 28) break;
  }
  for (let i = n; i < HUD.pool.length; i++) HUD.pool[i].style.display = "none";
}
// radar (en bas à gauche) : la carte tourne avec le joueur
function blips() {
  const out = [], p = playerPos();
  if (G.world === "real") {
    for (const v of WORLD.venues) out.push({ x: v.door[0], z: v.door[1], t: v.icon, col: GS.owned[v.id] ? [.3, 1, .5] : v.col, name: v.name + (v.kind === "prop" && !GS.owned[v.id] ? " (à vendre)" : GS.owned[v.id] ? " (à toi)" : "") });
    if (!MIS) for (const m of MARKERS) out.push({ x: m.x, z: m.z, t: m.kind === "race" ? "⚑" : m.kind === "taxi" ? "T" : "L", col: m.col, name: m.label });
    for (const v of VEHS) { if (v.mine && v !== PL.veh && v.world === "real") out.push({ x: v.x, z: v.z, t: "♦", col: [.3, 1, .5], name: "Ta voiture" }); if (v.siren && v.world === "real") out.push({ x: v.x, z: v.z, dot: Math.floor(G.t * 4) % 2 ? "#ff3040" : "#3070ff", edge: true }); }
    WORLD.chips.forEach((c, i) => { if (c.w === "real" && GS.chips.indexOf(i) < 0 && (GS.mapBought || GS.tips.indexOf(i) >= 0)) out.push({ x: c.x, z: c.z, dot: "#00e5ff", small: true }); });
    if (MIS) { if (MIS.kind === "race") { const c = MIS.cps[MIS.pcp]; if (c) out.push({ x: c[0], z: c[1], dot: "#ffd84a", edge: true, big: true }); for (const r of MIS.racers) out.push({ x: r.x, z: r.z, dot: "#ff8a30" }); }
      else out.push({ x: MIS.kind === "taxi" && !MIS.dest ? MIS.fare.x : MIS.tx, z: MIS.kind === "taxi" && !MIS.dest ? MIS.fare.z : MIS.tz, dot: MIS.kind === "taxi" && !MIS.dest ? "#4a8cff" : "#ffd84a", edge: true, big: true }); }
    if (GS.wp) out.push({ x: GS.wp.x, z: GS.wp.z, dot: "#c04bff", edge: true, big: true, name: GS.wp.name });
    for (const v of VEHS) if ((v.T.heli || v.T.boat) && v !== PL.veh && v.world === "real") out.push({ x: v.x, z: v.z, t: v.T.heli ? "H" : "⚓", col: [.4, .9, 1], name: v.T.name });
    for (const n of NPCS) if (n.mode === "hurt") out.push({ x: n.x, z: n.z, dot: "#ff3040", edge: true, big: true });
    out.push({ x: (BASE.x0 + BASE.x1) / 2, z: (BASE.z0 + BASE.z1) / 2, t: "✪", col: [1, .3, .2], name: "BASE MILITAIRE (zone interdite : chars, avions de chasse)", edge: true });
    for (const v of VEHS) if (v.mil && !v.stolen && (v.T.tank || v.T.jet) && v.world === "real") out.push({ x: v.x, z: v.z, t: v.T.jet ? "✈" : "▣", col: [.75, .85, .5] });
    lifeBlips(out); questBlips(out); orderBlips(out); if (typeof wildBlips === "function") wildBlips(out);
  } else if (G.world === "sim") { simBlips(out); }
  void p; return out;
}
function drawWorldMap(c, s, real) {
  if (!real) { c.fillStyle = "#14062a"; c.fillRect(-5000, -5000, 10000, 10000); c.strokeStyle = "rgba(176,38,255,.5)"; c.lineWidth = 14; for (let k = -40; k <= 40; k++) { c.beginPath(); c.moveTo(k * 90, -4000); c.lineTo(k * 90, 4000); c.moveTo(-4000, k * 90); c.lineTo(4000, k * 90); c.stroke(); }
    c.strokeStyle = "#00e5ff"; c.lineWidth = 6 / s; c.beginPath(); c.moveTo(-4000, 0); c.lineTo(4000, 0); c.stroke();
    if (WORLD.rings) { c.strokeStyle = "rgba(0,229,255,.5)"; c.lineWidth = 3 / s; c.beginPath(); for (let k = 0; k <= WORLD.rings.length; k++) { const rg = WORLD.rings[k % WORLD.rings.length]; if (k === 0) c.moveTo(rg.x, rg.z); else c.lineTo(rg.x, rg.z); } c.stroke();
      for (const rg of WORLD.rings) { c.fillStyle = "#1f8fff"; c.beginPath(); c.arc(rg.x, rg.z, 8 / s, 0, 6.28); c.fill(); } }
    c.fillStyle = "#ff2bd6"; c.fillRect(TOWER.x - TOWER.w / 2, TOWER.z - TOWER.d / 2, TOWER.w, TOWER.d); return; }
  c.fillStyle = "#1d4a66"; c.fillRect(-5000, -5000, 10000, 10000);
  c.fillStyle = "#cdbb8a"; c.fillRect(-900, -900, 1800, 1800); c.fillStyle = "#4f7a3a"; c.fillRect(-830, -830, 1660, 1660);
  c.fillStyle = "#6e6c68"; c.fillRect(-813, -813, 1626, 1626);
  for (const col of WORLD.lots) for (const lot of col) {
    c.fillStyle = lot.type === 1 ? "#3f7a34" : lot.type === 2 ? "#4d4d50" : lot.type === 3 ? "#9a968c" : lot.type === 4 ? "#567a45" : lot.type === 5 ? "#8d8a84" : lot.type === 7 ? "#5f8f4a" : lot.type === 8 ? "#6b6a66" : "#8a857c";
    c.fillRect(lot.x0 + 9, lot.z0 + 9, 82, 82);
    c.fillStyle = "#b9b2a5"; for (const b of lot.boxes) c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
  }
  c.fillStyle = "#9a968c"; c.fillRect(-90, -90, 180, 180);
  drawBaseOnMap(c); drawDistrictsOnMap(c);
  c.fillStyle = "#7a5a3a"; c.fillRect(295, 880, 10, 180);
  c.fillStyle = "#111"; c.fillRect(-MON.w / 2, -2, MON.w, 4);
  if (typeof wildMap === "function") wildMap(c);
}
function blipDraw(c, b, sx, sy, scale = 1) {
  if (b.dot) { c.fillStyle = b.dot; c.beginPath(); c.arc(sx, sy, (b.big ? 8 : b.small ? 3.5 : 5.5) * scale, 0, 6.283); c.fill(); if (b.big) { c.strokeStyle = "#000"; c.lineWidth = 2; c.stroke(); } return; }
  const col = "rgb(" + b.col.map(v => Math.round(v * 255)).join(",") + ")";
  c.fillStyle = "rgba(0,0,0,.75)"; c.beginPath(); c.arc(sx, sy, 11 * scale, 0, 6.283); c.fill(); c.strokeStyle = col; c.lineWidth = 2.5; c.stroke();
  c.fillStyle = col; c.font = `700 ${Math.round(13 * scale)}px Bahnschrift, 'Segoe UI', sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(b.t, sx, sy + 1);
}
function drawRadar() {
  const c = HUD.radar, S = 270, R = S / 2; c.save(); c.clearRect(0, 0, S, S);
  if (G.world === "inside") { c.fillStyle = "#120a1c"; c.fillRect(0, 0, S, S); c.fillStyle = "#fff"; c.font = "600 18px Bahnschrift"; c.textAlign = "center"; c.fillText(INT ? INT.venue.name : "", R, R); c.restore(); return; }
  const p = playerPos(), yaw = PL.mode === "car" ? PL.veh.yaw : PL.yaw, sp = playerSpeed(), scale = lerp(.6, .32, clamp(sp / 55, 0, 1)) * (p[1] > 60 ? .5 : 1);
  c.translate(R, R); c.rotate(-yaw); c.scale(scale, scale); c.translate(-p[0], -p[2]);
  drawWorldMap(c, scale, G.world === "real"); drawRoute(c, 9 / scale * .6);
  c.setTransform(1, 0, 0, 1, 0, 0);
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (const b of blips()) {
    const dx = b.x - p[0], dz = b.z - p[2]; let sx = (dx * cy + dz * sy) * scale, syy = (-dx * sy + dz * cy) * scale; const d = Math.hypot(sx, syy);
    if (d > R - 12) { if (!b.edge && !b.big) continue; sx *= (R - 12) / d; syy *= (R - 12) / d; }
    blipDraw(c, b, R + sx, R + syy, .85);
  }
  c.fillStyle = "#fff"; c.strokeStyle = "#000"; c.lineWidth = 2; c.beginPath(); c.moveTo(R, R - 11); c.lineTo(R + 8, R + 8); c.lineTo(R, R + 4); c.lineTo(R - 8, R + 8); c.closePath(); c.fill(); c.stroke();
  const nx = -sy * (R - 14), nz = -cy * (R - 14); c.fillStyle = "#ffd84a"; c.font = "700 15px Bahnschrift"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("N", R + nx * 1, R + nz * 1);
  c.restore();
}
function drawMap() {
  const c = HUD.map.getContext("2d"), S = HUD.map.width, sc = S / 1860, p = playerPos();
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S, S);
  c.translate(S / 2, S / 2); c.scale(sc, sc);
  if (G.world === "real") { drawWorldMap(c, sc, true); drawRoute(c, 5 / sc); } else { c.translate(-p[0], -p[2]); drawWorldMap(c, sc, false); }
  c.setTransform(1, 0, 0, 1, 0, 0);
  const toS = (x, z) => G.world === "real" ? [S / 2 + x * sc, S / 2 + z * sc] : [S / 2 + (x - p[0]) * sc, S / 2 + (z - p[2]) * sc];
  for (const b of blips()) { const [x, y] = toS(b.x, b.z); blipDraw(c, b, x, y, 1.1); if (b.name && !b.dot) { c.fillStyle = "#fff"; c.font = "600 13px Bahnschrift"; c.textAlign = "left"; c.fillText(b.name, x + 15, y); } }
  const [px, py] = toS(p[0], p[2]), yaw = PL.mode === "car" ? PL.veh.yaw : PL.yaw;
  c.save(); c.translate(px, py); c.rotate(yaw); c.fillStyle = "#fff"; c.strokeStyle = "#000"; c.lineWidth = 2; c.beginPath(); c.moveTo(0, -14); c.lineTo(10, 10); c.lineTo(0, 5); c.lineTo(-10, 10); c.closePath(); c.fill(); c.stroke(); c.restore();
  c.fillStyle = "rgba(8,4,16,.8)"; c.fillRect(0, 0, S, 44); c.fillStyle = "#fff"; c.font = "700 22px Bahnschrift"; c.textAlign = "left"; c.fillText(G.world === "real" ? "CARTE DE L'ÎLE  ·  M pour fermer" : "SIMULATION  ·  M pour fermer", 16, 29);
  c.restore();
}

/* ---------- cockpit 2D (vue intérieure) ---------- */
function drawCockpit2D() {
  gCock.width = W; gCock.height = H; gCock.style.width = W + "px"; gCock.style.height = H + "px";
  const c = gCock.getContext("2d"), cx = G.px, sw1 = N >= 2 ? sw : W, dashY = H * .76, dark = "#08020f", trim = "#00e5ff";
  c.clearRect(0, 0, W, H);
  const rg = c.createLinearGradient(0, 0, W * .4, H * .7); rg.addColorStop(0, "rgba(255,255,255,.05)"); rg.addColorStop(.5, "rgba(255,255,255,0)"); c.fillStyle = rg; c.fillRect(0, 0, W, dashY);
  c.fillStyle = dark; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, H * .05); c.quadraticCurveTo(cx, H * .1, 0, H * .05); c.closePath(); c.fill();
  const pillar = (xTop, xBot, wt, wb) => { c.fillStyle = dark; c.beginPath(); c.moveTo(xTop - wt, 0); c.lineTo(xTop + wt, 0); c.lineTo(xBot + wb, dashY + 10); c.lineTo(xBot - wb, dashY + 10); c.closePath(); c.fill();
    c.strokeStyle = trim; c.globalAlpha = .55; c.lineWidth = 1.5; c.beginPath(); c.moveTo(xTop + wt, 0); c.lineTo(xBot + wb, dashY + 10); c.moveTo(xTop - wt, 0); c.lineTo(xBot - wb, dashY + 10); c.stroke(); c.globalAlpha = 1; };
  pillar(cx - sw1 * .5, cx - sw1 * .42, 30, 70);
  if (N >= 2) { pillar(sw, sw, 40, 60); pillar(W, W - 60, 30, 60); } else pillar(cx + sw1 * .5, cx + sw1 * .42, 30, 70);
  const gr = c.createLinearGradient(0, dashY, 0, H); gr.addColorStop(0, "#1a0636"); gr.addColorStop(1, "#05010c");
  c.fillStyle = gr; c.beginPath(); c.moveTo(0, H); c.lineTo(0, dashY + 30); c.quadraticCurveTo(cx - sw1 * .3, dashY - 20, cx, dashY - 6); c.quadraticCurveTo(cx + sw1 * .3, dashY - 20, W, dashY + 30); c.lineTo(W, H); c.closePath(); c.fill();
  c.strokeStyle = trim; c.lineWidth = 3; c.shadowColor = trim; c.shadowBlur = 14;
  c.beginPath(); c.moveTo(0, dashY + 30); c.quadraticCurveTo(cx - sw1 * .3, dashY - 20, cx, dashY - 6); c.quadraticCurveTo(cx + sw1 * .3, dashY - 20, W, dashY + 30); c.stroke(); c.shadowBlur = 0;
  for (const [k, label] of [[-1, "KM/H"], [1, "ALTITUDE"]]) {
    const gx = cx + k * 300, gy = H * .885;
    c.fillStyle = "#0b0320"; c.beginPath(); c.arc(gx, gy, 78, 0, 6.283); c.fill();
    c.strokeStyle = k < 0 ? trim : "#ff2bd6"; c.lineWidth = 2; c.beginPath(); c.arc(gx, gy, 78, Math.PI * .75, Math.PI * 2.25); c.stroke();
    for (let i = 0; i <= 10; i++) { const a = Math.PI * .75 + i / 10 * Math.PI * 1.5; c.beginPath(); c.moveTo(gx + Math.cos(a) * 64, gy + Math.sin(a) * 64); c.lineTo(gx + Math.cos(a) * 74, gy + Math.sin(a) * 74); c.stroke(); }
    c.fillStyle = "#d9c8ff"; c.font = "600 13px Bahnschrift, 'Segoe UI', sans-serif"; c.textAlign = "center"; c.fillText(label, gx, gy + 40);
  }
  gGa.width = 760; gGa.height = 220; Object.assign(gGa.style, { width: "760px", height: "220px", position: "absolute", left: (cx - 380) + "px", top: (H * .885 - 110) + "px" });
  const yw = 560, yh = 300; gYoke.width = yw; gYoke.height = yh;
  Object.assign(gYoke.style, { width: yw + "px", height: yh + "px", position: "absolute", left: (cx - yw / 2) + "px", top: (H - yh * .62) + "px", transformOrigin: "50% 62%" });
  const y = gYoke.getContext("2d"); y.clearRect(0, 0, yw, yh); y.lineCap = "round"; y.lineJoin = "round"; y.strokeStyle = "#0b0318"; y.lineWidth = 34;
  y.beginPath(); y.moveTo(60, 200); y.lineTo(60, 120); y.quadraticCurveTo(60, 40, 150, 40); y.lineTo(410, 40); y.quadraticCurveTo(500, 40, 500, 120); y.lineTo(500, 200); y.stroke();
  y.lineWidth = 26; y.beginPath(); y.moveTo(150, 40); y.lineTo(230, 185); y.moveTo(410, 40); y.lineTo(330, 185); y.stroke();
  y.strokeStyle = trim; y.lineWidth = 2.5; y.shadowColor = trim; y.shadowBlur = 12;
  y.beginPath(); y.moveTo(60, 200); y.lineTo(60, 120); y.quadraticCurveTo(60, 23, 150, 23); y.lineTo(410, 23); y.quadraticCurveTo(500, 23, 500, 120); y.lineTo(500, 200); y.stroke();
  y.shadowBlur = 0; y.fillStyle = "#12052a"; y.beginPath(); y.arc(280, 186, 62, 0, 6.283); y.fill();
  y.strokeStyle = "#ff2bd6"; y.lineWidth = 3; y.beginPath(); y.arc(280, 186, 62, 0, 6.283); y.stroke();
  y.fillStyle = "#ff2bd6"; y.font = "700 22px Bahnschrift, 'Segoe UI', sans-serif"; y.textAlign = "center"; y.fillText("N", 280, 194);
}

/* ---------- boucle ---------- */
function gSize() { gCan.width = Math.round(W * G.scale); gCan.height = Math.round(H * G.scale); gCan.style.width = W + "px"; gCan.style.height = H + "px"; }
function gLoop(now) {
  if (!G.on) return;
  requestAnimationFrame(gLoop);
  let dt = clamp((now - G.last) / 1000 || .016, .001, .05); G.last = Math.max(G.last, now); G.frame++;
  G.ema += (dt * 1000 - G.ema) * .05;
  if ((G.adapt -= dt) <= 0) { G.adapt = 1.2;
    if (G.ema > 17.5 && G.scale > .5) { G.scale = Math.max(.5, G.scale - .1); gSize(); } else if (G.ema < 9.5 && G.scale < 1) { G.scale = Math.min(1, G.scale + .1); gSize(); } }
  if (G.slow > 0) { G.slow -= dt; dt *= .3; }
  G.dt = dt; G.t += dt;
  pollKeys(now); pollServer(now);
  if ((G.ping -= dt) <= 0) { G.ping = 1; fetch("http://127.0.0.1:47321/game?on=1", { cache: "no-store" }).catch(() => { }); }
  updateKeys();
  if (kp("X")) { exitCockpit(); return; }
  try { update(dt); render(); hud(dt, G.cam); } catch (e) { const el = $("err"); if (el && !G.errShown) { G.errShown = true; el.textContent += "jeu: " + e.message + "\n" + (e.stack || "").split("\n").slice(0, 3).join("\n") + "\n"; } }
}
let worldReady = false;
function worldInit() {
  loadGame();
  for (let i = 0; i < 130; i++) {
    const type = i < 14 ? "police" : i < 20 ? "bus" : i < 32 ? "taxi" : pickR(["berline", "berline", "berline", "suv", "suv", "van", "sport", "moto", "berline", "luxe"]);
    const v = newVeh(type, 0, 0, 0, { driver: randLook() }); aiPlaceOnRoad(v, "traffic");
  }
  for (const [x, z, yaw] of WORLD.parkSpots) if (Math.random() < .7) newVeh(pickR(["berline", "suv", "van", "sport", "berline"]), x, z, yaw);
  for (const [x, z, yaw] of WORLD.driveways) newVeh(pickR(["berline", "suv", "luxe", "berline", "sport", "van"]), x, z, yaw);   // voitures garées devant les maisons
  spawnMyCar(WORLD.venues.find(v => v.kind === "apt"));
  spawnNPCs(); setupMarkers(); initSimTraffic(); stocksInit();
  for (const [x, z, yaw] of [[290, 1080, Math.PI], [312, 1080, Math.PI], [-935, 300, -Math.PI / 2], [935, -200, Math.PI / 2]]) newVeh("boat", x, z, yaw, { paint: pickR([[.95, .95, .95], [.1, .2, .5], [.8, .15, .15]]) });
  for (let k = 0; k < 8; k++) { const u = newUnit("soldier", rnd(BASE.x0 + 30, BASE.x1 - 30), rnd(BASE.z0 + 30, BASE.z1 - 30), "patrol"); u.home = true; }
  for (const [x, z, yaw] of WORLD.baseTrucks || []) newVeh("army", x, z, yaw, { mil: true });
  for (const [x, z, yaw] of WORLD.baseTanks || []) newVeh("tank", x, z, yaw, { mil: true });
  for (const [x, z, yaw] of WORLD.baseJets || []) newVeh("jet", x, z, yaw, { mil: true });
  for (const [x, z, yaw] of WORLD.baseJeeps || []) newVeh("jeep", x, z, yaw, { mil: true });
  for (const [x, z] of WORLD.baseSnipers || []) { const u = newUnit("sniper", x, z, "post"); u.y = 10.75; u.home = true; u.yaw = yawTo(-650 - x, -650 - z) + Math.PI; }
  if (WORLD.baseHeli) { const h = newVeh("heli", WORLD.baseHeli[0], WORLD.baseHeli[1], WORLD.baseHeli[2], { paint: [.28, .32, .2], mil: true }); }
  if (WORLD.helipad) newVeh("heli", WORLD.helipad[0], WORLD.helipad[1], WORLD.helipad[2], { paint: [.9, .9, .92] });
  homesInit(); beatInit(); gangsInit(); simInit(); for (const [x, z, yaw] of WORLD.richCars) newVeh(pickR(["super", "luxe", "sport", "luxe"]), x, z, yaw);
  if (!G.saveHooks) { G.saveHooks = 1; const sv = () => { try { saveGame(); const j = localStorage.getItem(SAVE_KEY); if (j && navigator.sendBeacon) navigator.sendBeacon("http://127.0.0.1:47321/save", j); } catch (e) { } };
    window.addEventListener("beforeunload", sv); window.addEventListener("pagehide", sv);
    document.addEventListener("visibilitychange", () => { if (document.hidden) sv(); }); }
  worldReady = true;
}
function enterCockpit(k) {
  if (!window.__saveReady) {                                // on attend la sauvegarde durable avant de lancer
    if (!G.waitSave0) G.waitSave0 = performance.now();
    if (performance.now() - G.waitSave0 < 13000) { setTimeout(function () { try { if (!window.cockpitOn) enterCockpit(k); } catch (e) { } }, 150); return true; }
  }
  try { if (!GPU) { GPU = gInit(); if (GPU && !worldReady) worldInit(); } } catch (e) { const el = $("err"); if (el) el.textContent += "3D: " + e.message + "\n"; GPU = null; }
  if (!GPU) return false;
  G.on = true; window.cockpitOn = true; G.car = k; k.state = "cockpit"; carDrive = null; carHeld = null;
  G.world = "sim"; G.view = 0; G.px = N >= 2 ? sw * .5 : W * .5; G.scale = 1; G.ema = 8; G.ping = 0; G.frame = 0; G.map = false; shards = []; CAMS.pos = null; INT = null; MENU = null;
  if (!G.icpt) G.icpt = newVeh("interceptor", 4, -18, 0, { world: "sim" });
  const v = G.icpt; Object.assign(v, { world: "sim", x: 4, y: 0, z: -18, yaw: 0, vx: 0, vz: -12, vy: 0, steer: 0, yawRate: 0, pitch: 0, roll: 0, ai: null });
  PL.mode = "car"; PL.veh = v; PL.down = 0; G.carView = 0;
  setupFighters(); gHudInit(); gSize(); drawCockpit2D(); layoutHud();
  for (const id of ["gl", "cpHud", "cpSpeed", "cpWorld"]) $(id).style.display = "block"; HUD.root.style.display = "block";
  $("hud").style.visibility = "hidden";
  setTimeout(() => { if (G.on) for (const id of ["bg", "sun", "front", "lights", "fx"]) $(id).style.visibility = "hidden"; }, 400);
  requestAnimationFrame(() => { gCan.style.opacity = 1; });
  if (resumeLoad()) { bigMsg("REPRISE DE TA PARTIE"); toast("Tu reprends là où tu t'étais arrêté (" + GS.money.toLocaleString("fr-FR") + " $" + (GS.wanted ? ", " + "★".repeat(GS.wanted) : "") + ")"); }
  else { bigMsg("SIMULATION — fais demi-tour et fonce dans la vitre pour sortir"); toast("Bienvenue ! E pour interagir, M pour la carte, X pour quitter."); }
  fetch("http://127.0.0.1:47321/game?on=1", { cache: "no-store" }).catch(() => { });
  sfx("turbo"); G.last = performance.now(); requestAnimationFrame(gLoop);
  return true;
}
function exitCockpit() {
  if (!G.on) return;
  resumeSnapshot();
  if (INT) { INT = null; G.world = "real"; } MENU = null; G.map = false;
  G.on = false; window.cockpitOn = false; engineSound(false, 0); stopSounds(); sfx("whoosh"); saveGame();
  gCan.style.opacity = 0; gCan.style.filter = "";
  setTimeout(() => { for (const id of ["gl", "cockpit", "gauges", "yoke", "cpHud", "cpSpeed", "cpWorld"]) $(id).style.display = "none"; if (HUD) HUD.root.style.display = "none"; }, 350);
  $("hud").style.visibility = ""; for (const id of ["bg", "sun", "front", "lights", "fx"]) $(id).style.visibility = "";
  const k = G.car; if (k) { k.state = "lane"; k.trail = []; } G.car = null;
  for (const n in keys) keys[n] = false; srvKeys = "";
  fetch("http://127.0.0.1:47321/game?on=0", { cache: "no-store" }).catch(() => { });
  last = performance.now();
  // retour au fond d'écran 2D : on libère TOUTE la mémoire du jeu 3D (ville, voitures, textures) en rechargeant la page
  if (!window.NO_RELOAD) setTimeout(() => { try { const c = gCan.getContext("webgl2"), x = c && c.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } catch (e) { } location.reload(); }, 450);
}
window.addEventListener("resize", () => { if (G.on) { gSize(); drawCockpit2D(); layoutHud(); } });
gCan.addEventListener("webglcontextlost", e => { e.preventDefault(); exitCockpit(); GPU = null; });

/* ---------- tests visuels : ?demo=… ---------- */
(function () {
  const q = new URLSearchParams(location.search), d = q.get("demo");
  const all = ["cockpit", "chase", "tower", "break", "real", "realcock", "foot", "night", "shop", "club", "dealer", "apt", "race", "map", "police", "beach", "lobby", "clothes", "burger", "pent", "villa", "street", "houses", "rain", "heli", "boat", "people", "shoot", "guns", "face", "base", "swat", "phone", "phone2", "tank", "jet", "runway", "bank", "six", "mapbase", "swim", "villas", "indus", "gas", "copshop", "villain", "mapnew", "phone3"];
  if (!d || all.indexOf(d) < 0) return;
  setTimeout(() => { const k = cars[0]; if (!k || !enterCockpit(k)) return;
    if (d === "cockpit" || d === "chase") keys.U = true;
    if (d === "chase" || d === "tower") G.view = 1;
    if (d === "tower") Object.assign(PL.veh, { x: 60, y: 120, z: -205, yaw: 0, vx: 0, vz: -14 });
    if (d === "break") Object.assign(PL.veh, { x: 0, y: 3, z: -30, yaw: Math.PI, vx: 0, vz: 40 });
    const toReal = (fn) => setTimeout(() => { G.breachSpeed = 0; arrive("real"); G.snapReady = false; fn && fn(); }, 900);
    if (d === "real" || d === "realcock") toReal(() => { G.view = d === "real" ? 1 : 0; Object.assign(PL.veh, { x: 30, y: 0, z: 150, yaw: -.2, vx: 0, vz: 0, vy: 0 }); });
    if (d === "night") toReal(() => { GS.tod = 22; G.view = 1; Object.assign(PL.veh, { x: LN(9) + 2.4, y: 0, z: 250, yaw: 0, vx: 0, vz: 0 }); });
    if (d === "foot" || d === "beach") toReal(() => { const v = PL.veh; v.x = 8; v.z = 120; exitVehicle(); PL.down = 0; Object.assign(PL, d === "beach" ? { x: 300, z: 840, y: 0, yaw: Math.PI } : { x: 14, z: 105, yaw: Math.PI * .85 }); if (d === "beach") GS.tod = 19.9; });
    if (d === "phone" || d === "phone2") toReal(() => { G.view = 1; GS.tod = 16; phone(); if (d === "phone2") { MENU.sel = 3; stockMenu(); } });
    if (d === "base") toReal(() => { GS.tod = 14; G.view = 1; Object.assign(PL.veh, { x: -470, y: 0, z: -650, yaw: -Math.PI / 2, vx: 0, vz: 0 }); });
    if (d === "swat") toReal(() => { GS.tod = 21; G.view = 1; Object.assign(PL.veh, { x: 150, z: LN(10) + 2.4, yaw: Math.PI / 2 }); setWanted(5);
      [["swat", 30], ["army", -25], ["policeSUV", 45]].forEach(([t, o]) => { const c = newVeh(t, 150 + o, LN(10) - 2.4, -Math.PI / 2, { siren: true, unit: true }); c.ai = { mode: "chase", dir: 2, k: 9, l: 10, next: -1, cruise: 14, wreck: 0, stuck: 0 }; });
      for (let k = 0; k < 3; k++) { const u = newUnit("swat", 160 + k * 2, LN(10) + 8); u.aimT = 5; } });
    if (d === "tank") toReal(() => { GS.tod = 13; const t = VEHS.find(v => v.T.tank); leaveVehicleQuiet(); enterVehicle(t, true); G.view = 1; t.yaw = Math.PI / 2; t.turret = Math.PI * .7; GS.wanted = 0; });
    if (d === "jet") toReal(() => { GS.tod = 12; const j = VEHS.find(v => v.T.jet); leaveVehicleQuiet(); enterVehicle(j, true); G.view = 1; Object.assign(j, { x: -300, y: 140, z: -300, yaw: 2.2, speed: 120, throttle: .8, pitch: .05, bank: .35, roll: -.35, onGround: false }); GS.wanted = 0; });
    if (d === "runway") toReal(() => { GS.tod = 15; G.view = 2; Object.assign(PL.veh, { x: -500, y: 0, z: -560, yaw: -Math.PI / 2, vx: 0, vz: 0 }); exitVehicle(); PL.down = 0; Object.assign(PL, { x: -690, z: -585, y: 0, yaw: -2.4 }); });
    if (d === "bank") toReal(() => { GS.tod = 14; leaveVehicleQuiet(); PL.down = 0; enterVenue(WORLD.venues.find(v => v.kind === "bank")); setTimeout(() => { Object.assign(PL, { x: 2, z: 6, yaw: 0 }); G.view = 1; CAMS.pos = null; }, 900); });
    if (d === "six") toReal(() => { GS.tod = 19.5; leaveVehicleQuiet(); PL.down = 0; Object.assign(PL, { x: 150, z: LN(10) + 11, y: 0, yaw: Math.PI / 2 }); G.view = 1; setWanted(6);
      let u; for (let k = 0; k < 6 && !(u && u.shield); k++) u = newUnit("swat", 166, LN(10) + 10); u.yaw = -Math.PI / 2; u.aimT = 9;
      const t = newVeh("tank", 185, LN(10) + 2.4, -Math.PI / 2, { siren: true, unit: true }); t.ai = { mode: "chase", dir: 2, k: 9, l: 10, next: -1, cruise: 0, wreck: 99, stuck: 0 };
      const b = WORLD.lots[10][10].boxes[0]; if (b) { const s2 = newUnit("sniper", b.x, b.z); s2.y = b.h; } });
    if (d === "mapbase") toReal(() => { G.map = true; GS.tod = 14; });
    if (d === "swim") toReal(() => { GS.tod = 15; leaveVehicleQuiet(); PL.down = 0; Object.assign(PL, { x: 150, z: 905, y: 0, yaw: 0 }); G.view = 0; });
    if (d === "villas") toReal(() => { GS.tod = 16; const v = WORLD.villas[2]; leaveVehicleQuiet(); PL.down = 0; Object.assign(PL, { x: v.x - 6, z: v.lot.z0 + (v.nz > 0 ? 95 : 5), y: 0, yaw: v.nz > 0 ? 0 : Math.PI }); G.view = 1; });
    if (d === "indus") toReal(() => { GS.tod = 15; const l = WORLD.indus[0]; Object.assign(PL.veh, { x: l.x0 - 2, y: 0, z: l.z0 + 50, yaw: Math.PI / 2, vx: 0, vz: 0 }); G.view = 2; });
    if (d === "gas") toReal(() => { GS.tod = 18.5; const v = WORLD.venues.find(v => v.kind === "gas"); Object.assign(PL.veh, { x: v.face[0] + v.nx * 34, y: 0, z: v.face[1] + v.nz * 34, yaw: v.yaw + Math.PI, vx: 0, vz: 0 }); G.view = 1; });
    if (d === "copshop") toReal(() => { GS.tod = 14; leaveVehicleQuiet(); PL.down = 0; enterVenue(WORLD.venues.find(v => v.kind === "police")); setTimeout(() => { Object.assign(PL, { x: 0, z: 5, yaw: 0 }); G.view = 1; CAMS.pos = null; }, 900); });
    if (d === "villain") toReal(() => { GS.tod = 14; leaveVehicleQuiet(); PL.down = 0; enterVenue(HOMES.find(h => h.rich)); setTimeout(() => { Object.assign(PL, { x: 0, z: 6, yaw: 0 }); G.view = 1; CAMS.pos = null; }, 900); });
    if (d === "mapnew") toReal(() => { G.map = true; GS.tod = 14; });
    if (d === "phone3") toReal(() => { G.view = 1; GS.tod = 16; phone(); });
    if (d === "face") toReal(() => { exitVehicle(); PL.down = 0; GS.tod = 15.5; const ns = NPCS.filter(n => n.mode === "plaza").slice(0, 3);
      ns.forEach((n, k) => { n.x = -1.2 + k * 1.2; n.z = 40; n.mode = "talk"; n.timer = 99; n.yaw = Math.PI; }); Object.assign(PL, { x: 0, z: 44, y: 0, yaw: Math.PI }); G.view = 0; CAMS.pos = [0, 1.75, 42.4]; G.faceCam = true; });
    if (d === "people" || d === "shoot") toReal(() => { exitVehicle(); PL.down = 0; GS.tod = 15.5; const ns = NPCS.filter(n => n.mode === "plaza").slice(0, 6);
      ns.forEach((n, k) => { n.x = -3 + k * 1.3; n.z = 30 + (k % 2) * 1.5; n.mode = "talk"; n.timer = 99; });
      Object.assign(PL, { x: 0, z: 34.5, y: 0, yaw: 0 }); G.view = 0; CAMS.pos = null;
      if (d === "shoot") { GS.arms = { fist: 1, pistol: 48, rifle: 90 }; GS.cur = "rifle"; W8.aimT = 2; } });
    if (d === "rain") toReal(() => { Object.assign(WX, { kind: "storm", cloud: 1, rain: 1, wet: 1, left: 9 }); GS.tod = 17; G.view = 1; Object.assign(PL.veh, { x: LN(10) + 2.4, y: 0, z: 330, yaw: 0, vx: 0, vz: 0 }); });
    if (d === "heli") toReal(() => { const h = VEHS.find(v => v.T.heli); exitVehicle(); PL.down = 0; GS.items.heli = 1; enterVehicle(h, true); Object.assign(h, { y: 60, x: 150, z: 100, yaw: .5 }); h.rotor = 1; G.view = 1; });
    if (d === "boat") toReal(() => { const b = VEHS.find(v => v.T.boat); exitVehicle(); PL.down = 0; enterVehicle(b, true); b.vz = 15; b.yaw = Math.PI * .9; G.view = 1; GS.tod = 18.8; });
    if (d === "houses") toReal(() => { exitVehicle(); PL.down = 0; GS.tod = 15; const lot = WORLD.lots[14][3], h = lot.houses[0]; Object.assign(PL, { x: h.x + h.nx * 16 + h.tx * 6, z: h.z + h.nz * 16 + h.tz * 6, y: 0, yaw: yawTo(-h.nx - h.tx * .3, -h.nz - h.tz * .3) }); G.view = 1; });
    if (d === "street") toReal(() => { exitVehicle(); PL.down = 0; GS.tod = 16; Object.assign(PL, { x: LN(10) + 11.5, z: LN(11) + 30, y: 0, yaw: Math.PI }); G.view = 0; });
    if (["shop", "club", "dealer", "apt", "lobby", "clothes", "burger", "pent", "villa", "guns"].includes(d)) toReal(() => { exitVehicle(); PL.down = 0; const ven = WORLD.venues.find(v => v.kind === (d === "lobby" ? "tower" : d) || v.id === "p_" + d); INT = buildInterior(ven); G.world = "inside"; Object.assign(PL, { x: 0, y: 0, z: INT.d / 2 - 2.5, yaw: 0 }); if (d === "club") GS.tod = 23; });
    if (d === "race") toReal(() => { startRace(0); });
    if (d === "map") toReal(() => { G.map = true; });
    if (d === "police") toReal(() => { G.view = 1; Object.assign(PL.veh, { x: LN(10) + 2.4, z: 300, yaw: 0 }); setWanted(3); for (let i = 0; i < 3; i++) { const c = newVeh("police", LN(10) + 2.4 + (i - 1) * 4, 318 + i * 6, 0, { siren: true }); c.ai = { mode: "chase", dir: 3, k: 10, l: 10, next: -1, cruise: 14, wreck: 0, stuck: 0 }; } });
  }, 600);
})();
