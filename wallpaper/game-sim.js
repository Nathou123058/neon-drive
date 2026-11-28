"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · LA SIMULATION (le 2e monde)
   Exclusivités qui n'existent PAS dans le monde réel :
   - toutes les voitures volent (pas seulement l'Interceptor)
   - un parcours d'anneaux néon à franchir en vol (chrono + combos)
   - des « cœurs de données » flottants à récupérer (argent)
   - une police qui VOLE et qui te suit même si tu changes de monde
     (les étoiles ne se remettent plus à zéro en passant la vitre)
   - les combattants au sommet de la tour (déjà là)
   Le monde réel garde ses exclusivités : commerces, à-pied, maisons,
   prison, missions, gangs… (rien de tout ça dans la simulation).
   ===================================================================== */
function simInit() {
  WORLD.rings = []; WORLD.cores = [];
  // un grand circuit d'anneaux autour du centre et de la tour
  const N = 14, cz = -200;
  for (let k = 0; k < N; k++) {
    const a = k / N * 6.2832, rad = 360 + Math.sin(k * 1.7) * 140, x = Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
    const y = 34 + (Math.sin(k * .9) * .5 + .5) * 150, tan = a + Math.PI / 2;
    WORLD.rings.push({ x, y, z, yaw: Math.atan2(Math.cos(tan), -Math.sin(tan)), r: 9, nx: Math.sin(yawRingN(tan)), nz: -Math.cos(yawRingN(tan)) });
  }
  // deux anneaux qui montent vers le sommet de la tour (récompense là-haut)
  WORLD.rings.push({ x: TOWER.x + 40, y: 90, z: TOWER.z, yaw: Math.PI / 2, r: 10 });
  WORLD.rings.push({ x: TOWER.x, y: TOWER.h + 18, z: TOWER.z, yaw: 0, r: 11 });
  for (const rg of WORLD.rings) { const t = rg.yaw; rg.nx = Math.sin(t); rg.nz = -Math.cos(t); }
  // cœurs de données un peu partout dans le ciel
  const rr = mulberry32(909);
  for (let k = 0; k < 24; k++) { const a = rr() * 6.2832, d = 120 + rr() * 650; WORLD.cores.push({ x: Math.cos(a) * d, y: 18 + rr() * 150, z: cz + Math.sin(a) * d, got: 0, ph: rr() * 6.28 }); }
  G.simRing = 0; G.simRingT = 0; G.simCombo = 0; G.simLap = 0;
}
function yawRingN(t) { return t; }

/* ---------- la boucle de la simulation ---------- */
function simUpdate(dt) {
  const p = playerPos();
  ringsUpdate(dt, p); coresUpdate(dt, p); simPolice(dt, p);
}
// franchir les anneaux dans l'ordre : vitesse bonus + combo + argent
function ringsUpdate(dt, p) {
  if (!WORLD.rings || !WORLD.rings.length) return;
  const rg = WORLD.rings[G.simRing % WORLD.rings.length];
  G.simRingT += dt; if (G.simCombo > 0) { G.simComboT = (G.simComboT || 0) - dt; if (G.simComboT <= 0) G.simCombo = 0; }
  if (Math.hypot(p[0] - rg.x, (p[1] - rg.y) * 1.1, p[2] - rg.z) < rg.r + (PL.mode === "car" ? 2.5 : 1)) {
    G.simRing++; G.simCombo++; G.simComboT = 6; sfx("pop"); tone("sine", 700 + G.simCombo * 40, 1200, .12, .3);
    const o = PL.mode === "car" ? PL.veh : PL, fx = Math.sin(o.yaw), fz = -Math.cos(o.yaw);
    if (PL.mode === "car") { o.vx += fx * 10; o.vz += fz * 10; o.vy += 3; }                 // coup de boost
    money(25 * G.simCombo); G.flash = Math.min(.4, .15 + G.simCombo * .03);
    if (G.simRing % WORLD.rings.length === 0) { G.simLap++; reward("Tour de circuit terminé ! (combo ×" + G.simCombo + ")", 500 + G.simCombo * 100, null); G.simRingT = 0; }
    else toast("Anneau " + (G.simRing % WORLD.rings.length) + "/" + WORLD.rings.length + " · combo ×" + G.simCombo + " · +" + fmt(25 * G.simCombo), "#00e5ff");
  }
}
function coresUpdate(dt, p) {
  if (!WORLD.cores) return;
  for (const c of WORLD.cores) {
    if (c.got > 0) { c.got -= dt; continue; }
    if (Math.hypot(p[0] - c.x, (p[1] + 1 - c.y), p[2] - c.z) < 4.2) { c.got = 25; money(60); GS.simCores = (GS.simCores || 0) + 1; sfx("chime"); if (GS.simCores % 10 === 0) reward("10 cœurs de données !", 400, null); else toast("Cœur de données · +" + fmt(60), "#9b7bff"); }
  }
}

/* ---------- la police volante (elle te suit de monde en monde) ---------- */
function simPolice(dt, p) {
  let chasers = VEHS.filter(v => v.ai && v.ai.mode === "simcop" && v.world === "sim");
  if (!GS.wanted) { for (const v of chasers) { v.ai = null; const i = VEHS.indexOf(v); if (i >= 0) VEHS.splice(i, 1); } return; }
  const want = Math.min(8, 1 + GS.wanted * 2);
  if (chasers.length < want && (G.simCopT = (G.simCopT || 0) - dt) <= 0) {
    G.simCopT = 1.4; const a = Math.random() * 6.2832, d = 140 + Math.random() * 60;
    const type = GS.wanted >= 4 ? "interceptor" : "police";
    const v = newVeh(type, p[0] + Math.cos(a) * d, p[2] + Math.sin(a) * d, 0, { world: "sim", unit: true, siren: true, paint: type === "interceptor" ? [.05, .02, .1] : [.92, .92, .94], neon: [1, .1, .1] });
    v.y = clamp(p[1] + rnd(-20, 30), 20, 300); v.ai = { mode: "simcop", t: 0 }; v.vy = 0;
  }
  let seen = false, near = 1e9;
  for (const v of chasers) {
    const ai = v.ai; ai.t += dt;
    const dx = p[0] - v.x, dy = (p[1] + 2) - v.y, dz = p[2] - v.z, d = Math.hypot(dx, dy, dz); near = Math.min(near, d);
    if (d < 260) seen = true;
    const tx = p[0] - Math.sin(PL.mode === "car" ? PL.veh.yaw : PL.yaw) * 14, tz = p[2] + Math.cos(PL.mode === "car" ? PL.veh.yaw : PL.yaw) * 14;    // vise derrière le joueur
    const ddx = tx - v.x, ddz = tz - v.z, hd = Math.hypot(ddx, ddz), sp = clamp(hd * .6 + 14, 14, 78);
    v.yaw += angDiff(yawTo(ddx, ddz), v.yaw) * Math.min(1, dt * 2.4);
    const fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw);
    v.vx += (fx * sp - v.vx) * Math.min(1, dt * 1.8); v.vz += (fz * sp - v.vz) * Math.min(1, dt * 1.8);
    const tgtY = clamp(p[1] + 2 + clamp(dy, -8, 8) * 0, 14, 320); v.vy += ((p[1] + 3 - v.y) * 1.2 - v.vy) * Math.min(1, dt * 1.6);
    v.x += v.vx * dt; v.y = clamp(v.y + v.vy * dt, 12, 340); v.z += v.vz * dt;
    v.pitch = -clamp(v.vy / 40, -.3, .3); v.roll = clamp(angDiff(yawTo(ddx, ddz), v.yaw), -.5, .5); v.speed = Math.hypot(v.vx, v.vz); v.onGround = false; v.susp = 0; v.wheel = (v.wheel || 0) + dt * 6;
    if (GS.wanted >= 2 && d < 60 && (v.shootT = (v.shootT || 1) - dt) <= 0) { v.shootT = .9 + Math.random() * .5;
      shootFx([v.x, v.y, v.z], [p[0] + rnd(-2, 2), p[1] + 1 + rnd(-1, 1), p[2] + rnd(-2, 2)], true); gunSound({ vol: .5 });
      if (PL.mode === "car" && Math.random() < .3 * (1 - d / 70)) { PL.veh.dmg = Math.min(1, PL.veh.dmg + .03); G.shake = Math.max(G.shake, .3); } }
    void tgtY;
  }
  // on les sème par la distance (comme dans le monde réel)
  if (chasers.length && !seen) { G.simEvade = (G.simEvade || 0) + dt; if (G.simEvade > 8 + GS.wanted * 5) { toast("Tu as semé la police dans la simulation !", "#7dff7a"); setWanted(0); G.simEvade = 0; } }
  else G.simEvade = 0;
}
function simWanted0() { for (let i = VEHS.length - 1; i >= 0; i--) { const v = VEHS[i]; if (v.ai && v.ai.mode === "simcop") VEHS.splice(i, 1); } }

/* ---------- l'affichage ---------- */
function simDraw(cam, dt) {
  const e = cam.eye;
  if (WORLD.rings) for (let i = 0; i < WORLD.rings.length; i++) {
    const rg = WORLD.rings[i]; if (Math.abs(rg.x - e[0]) > 650 || Math.abs(rg.z - e[2]) > 650) continue;
    const next = i === G.simRing % WORLD.rings.length, col = next ? [1, .85, .2] : [0, .9, 1], glow = next ? 2.6 : 1.4;
    const F = mkF(rg.x, rg.y, rg.z, rg.yaw, 0, 0), seg = 20;
    for (let k = 0; k < seg; k++) { const a0 = k / seg * 6.2832, a1 = (k + 1) / seg * 6.2832;
      pCyl(fPt(F, Math.cos(a0) * rg.r, Math.sin(a0) * rg.r, 0), fPt(F, Math.cos(a1) * rg.r, Math.sin(a1) * rg.r, 0), next ? .5 : .35, col, glow); }
    if (next) { const pulse = .7 + Math.sin(G.t * 4) * .3; pSph(rg.x, rg.y, rg.z, 0, rg.r * pulse, rg.r * pulse, .3, col, 1.2); }
  }
  if (WORLD.cores) for (const c of WORLD.cores) { if (c.got > 0 || Math.abs(c.x - e[0]) > 500 || Math.abs(c.z - e[2]) > 500) continue;
    const y = c.y + Math.sin(G.t * 2 + c.ph) * .6, F = mkF(c.x, y, c.z, G.t * 2 + c.ph, .6, 0);
    pL(F, 0, 0, 0, 1.1, 1.1, 1.1, .6, .4, 1, 2); pL(F, 0, 0, 0, .7, .7, .7, 1, 1, 1, 2.4);
    pSph(c.x, y, c.z, 0, 2.4, 2.4, 2.4, [.4, .3, .8], .3);
  }
  // halo-cible sur l'anneau à viser + rayon guide
  if (WORLD.rings && WORLD.rings.length) { const rg = WORLD.rings[G.simRing % WORLD.rings.length]; const F = mkF(rg.x, rg.y, rg.z, 0, 0, 0); pL(F, 0, 0, 0, .01, .01, .01, 1, 1, 1, 0);
    pBox(rg.x, rg.y + rg.r + 3, rg.z, G.t * 2, 1, 1.4, 1, 1, .85, .2, 2); }
  void dt;
}
function simBlips(out) {
  out.push({ x: TOWER.x, z: TOWER.z, t: "⚔", col: [1, .2, .85], name: "Tour des combattants" });
  if (WORLD.rings) { const rg = WORLD.rings[G.simRing % WORLD.rings.length]; out.push({ x: rg.x, z: rg.z, dot: "#ffd84a", edge: true, big: true, name: "Anneau à franchir" });
    for (let i = 0; i < WORLD.rings.length; i++) if (i !== G.simRing % WORLD.rings.length) out.push({ x: WORLD.rings[i].x, z: WORLD.rings[i].z, dot: "#1f8fff", small: true }); }
  if (WORLD.cores) for (const c of WORLD.cores) if (c.got <= 0) out.push({ x: c.x, z: c.z, dot: "#9b7bff", small: true });
  for (const v of VEHS) if (v.ai && v.ai.mode === "simcop" && v.world === "sim") out.push({ x: v.x, z: v.z, dot: Math.floor(G.t * 4) % 2 ? "#ff3040" : "#3070ff", edge: true });
  WORLD.chips.forEach((c, i) => { if (c.w === "sim" && GS.chips.indexOf(i) < 0 && GS.mapBought) out.push({ x: c.x, z: c.z, dot: "#00e5ff", small: true }); });
}
// petit panneau d'état dans la simulation (anneau, combo, cœurs)
function simHud() {
  if (G.world !== "sim") { const el = document.getElementById("gSim"); if (el) el.style.display = "none"; return; }
  let el = document.getElementById("gSim");
  if (!el) { el = document.createElement("div"); el.id = "gSim"; el.style.cssText = "position:absolute;left:34px;top:120px;z-index:22;font-family:Bahnschrift,'Segoe UI',sans-serif;color:#bfe9ff;font-size:17px;text-shadow:0 2px 0 #000,0 0 10px rgba(0,180,255,.6);line-height:1.5"; const h = document.getElementById("gHud"); if (h) h.appendChild(el); else return; }
  el.style.display = "block";
  const n = WORLD.rings ? WORLD.rings.length : 0;
  el.innerHTML = "◎ Anneau <b>" + ((G.simRing % n) + 1) + "/" + n + "</b>" + (G.simCombo > 1 ? " · combo <b style='color:#ffd84a'>×" + G.simCombo + "</b>" : "") +
    "<br>❤ Cœurs de données : <b>" + (GS.simCores || 0) + "</b>" + (GS.wanted ? "<br><b style='color:#ff6a6a'>La police vole et te poursuit !</b>" : "");
}
