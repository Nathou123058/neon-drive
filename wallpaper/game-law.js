"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · les forces de l'ordre, la base militaire,
   les stands de réparation et la mémoire de la partie.
   ★     : 2 voitures de patrouille, des agents à pied qui arrêtent
   ★★    : 4 voitures, les agents tirent
   ★★★   : 6 unités, SWAT à pied (boucliers anti-émeute, armes lourdes)
   ★★★★  : 8 unités, fourgons SWAT, hélicoptère de police
   ★★★★★ : 10 unités, armée (blindés, soldats), hélicoptère militaire
   ★★★★★★: la totale — chars, deux hélicos armés, SWAT, police, armée,
           tireurs d'élite sur les toits avec pointeur laser
   ===================================================================== */
const TIER = [null,
  { n: 2, types: ["police"], tune: 1.0, foot: "cop", fire: false },
  { n: 4, types: ["police", "police", "policeMoto", "policeQuad"], tune: 1.04, foot: "cop", fire: true },
  { n: 6, types: ["police", "policeSUV", "swat", "policeMoto"], tune: 1.08, foot: "swat", fire: true },
  { n: 8, types: ["policeSUV", "swat", "policeSUV", "swatRam"], tune: 1.12, foot: "swat", fire: true, heli: "police" },
  { n: 10, types: ["army", "swat", "policeSUV", "milJeep", "flameJeep"], tune: 1.15, foot: "soldier", fire: true, heli: "army" },
  { n: 14, types: ["tank", "army", "swat", "policeSUV", "police", "tank", "milJeep", "flameJeep", "swatRam"], tune: 1.2, foot: "soldier", fire: true, heli: "army", heli2: "police" }];
const UNITS = [];
const BASE = { x0: -787, x1: -513, z0: -787, z1: -513 };
const inBase = (x, z, m = 0) => x > BASE.x0 - m && x < BASE.x1 + m && z > BASE.z0 - m && z < BASE.z1 + m;
const UNIFORM = {
  cop: { shirt: [.14, .2, .4], pants: [.08, .1, .2], hat: [.08, .1, .2], shoes: [.04, .04, .04], top: "shirt", gun: "pistol" },
  swat: { shirt: [.08, .08, .09], pants: [.08, .08, .09], jacket: [.16, .16, .17], beanie: [.06, .06, .07], shoes: [.04, .04, .04], top: "jacket", gun: "smg" },
  soldier: { shirt: [.3, .34, .22], pants: [.28, .31, .2], jacket: [.24, .28, .17], beanie: [.26, .3, .18], shoes: [.15, .12, .08], top: "jacket", gun: "rifle" },
  sniper: { shirt: [.22, .25, .17], pants: [.22, .25, .17], jacket: [.18, .21, .14], beanie: [.12, .14, .1], shoes: [.1, .09, .07], top: "jacket", gun: "rifle" },
  guard: { shirt: [.55, .57, .6], pants: [.1, .1, .12], hat: [.1, .1, .12], shoes: [.04, .04, .04], top: "shirt", gun: "pistol" }
};
const UNIT_STATS = { cop: { hp: 100, rate: 1.4, hit: .25, dmg: 9, range: 32 }, swat: { hp: 170, rate: .9, hit: .33, dmg: 14, range: 42 }, soldier: { hp: 200, rate: .7, hit: .38, dmg: 15, range: 50 },
  sniper: { hp: 120, rate: 2.8, hit: .45, dmg: 30, range: 170 }, guard: { hp: 130, rate: 1.1, hit: .3, dmg: 10, range: 30 } };
const unitGun = u => u.gun || UNIFORM[u.kind].gun;
function newUnit(kind, x, z, mode = "chase") {
  const lk = Object.assign(randLook(), UNIFORM[kind], { hairStyle: "short", fem: Math.random() < .2, beard: false, long: false });
  const u = { kind, look: lk, x, y: 0, z, yaw: 0, vx: 0, vz: 0, hp: UNIT_STATS[kind].hp, mode, ph: Math.random() * 6, shootT: 1 + Math.random(), aimT: 0, timer: 0, wp: null, world: "real" };
  if (kind === "swat") { if (Math.random() < .5) { u.shield = true; u.gun = "pistol"; } else u.gun = Math.random() < .5 ? "shotgun" : "rifle"; }    // bouclier anti-émeute ou arme lourde
  u.post = [x, z]; UNITS.push(u); return u;
}

/* ---------- la recherche (étoiles) ---------- */
function copVehicle(v) { return !!(v && v.type && ["police", "policeSUV", "policeMoto", "policeQuad"].indexOf(v.type) >= 0); }
function updateWanted(dt) {
  GS.heat = Math.max(0, GS.heat - dt * .04);
  const p = playerPos();
  // base militaire : une étoile en entrant, puis une de plus par minute passée dedans ; trop de chaos = 6 étoiles
  const inside = G.world === "real" && inBase(p[0], p[2]);
  if (inside && !G.inBase) { G.baseT = 0; setWanted(Math.max(GS.wanted, 1)); bigMsg("ZONE MILITAIRE INTERDITE"); sfx("zap"); toast("Chaque minute dans la base = une étoile de plus. Trop de dégâts = 6 étoiles !", "#ff5a6a"); for (const u of UNITS) if (u.mode === "patrol" || u.mode === "post") u.mode = "chase"; }
  if (inside) { G.baseT = (G.baseT || 0) + dt; if (G.baseT >= 60) { G.baseT -= 60; if (GS.wanted < 5) setWanted(GS.wanted + 1); } }
  if ((G.chaos || 0) >= 8 && GS.wanted < 6 && G.world === "real" && inBase(p[0], p[2], 150)) { setWanted(6); bigMsg("★★★★★★ LA TOTALE"); }
  G.inBase = inside;
  if (!GS.wanted) { GS.bustT = 0; unitsCalm(dt); return; }
  const T = TIER[Math.min(6, GS.wanted)], chasers = VEHS.filter(v => v.ai && v.ai.mode === "chase" && v.world === "real");
  // déguisement : au volant d'une voiture de police, on passe inaperçu (sauf si on te repère de près, ou à 6 étoiles)
  if ((G.copBlownT || 0) > 0) G.copBlownT -= dt;
  const inCop = PL.mode === "car" && copVehicle(PL.veh) && !inside;
  const disg = inCop && GS.wanted <= 5 && (G.copBlownT || 0) <= 0;
  G.policeT = (G.policeT || 0) - dt;
  if (chasers.length < (disg ? 0 : T.n) && G.policeT <= 0) {
    G.policeT = 1.6;
    const type = pickR(T.types);
    let cop = type === "police" ? VEHS.find(v => v.type === "police" && v.ai && v.ai.mode === "traffic" && Math.hypot(v.x - p[0], v.z - p[2]) < 500 && !nearCam(v, 60)) : null;
    if (!cop) cop = newVeh(type, 0, 0, 0, { driver: Object.assign(randLook(), UNIFORM[type === "army" || type === "tank" || type === "milJeep" || type === "flameJeep" ? "soldier" : type === "swat" || type === "swatRam" ? "swat" : "cop"]), unit: true });
    if (Math.hypot(cop.x - p[0], cop.z - p[2]) < 500 && cop.ai && cop.ai.mode === "traffic") cop.ai.mode = "chase"; else placeNear(cop, p, 120, 240, "chase");
    cop.siren = true; cop.tune = T.tune; cop.deployed = false;
    if (type === "policeMoto" && !cop.passenger) cop.passenger = Object.assign(randLook(), UNIFORM.cop);
    if ((type === "milJeep" || type === "flameJeep") && !cop.gunner) cop.gunner = Object.assign(randLook(), UNIFORM.soldier);
  }
  // hélicoptères (4 étoiles et plus ; deux à 6 étoiles)
  const airs = VEHS.filter(v => v.ai && v.ai.mode === "air"), air = airs[0];
  const wantAir = disg ? 0 : (T.heli2 ? 2 : T.heli ? 1 : 0);
  if (airs.length < wantAir && (G.airT = (G.airT || 0) - dt) <= 0) { G.airT = 3; const kind = airs.length === 0 ? T.heli : "army", s = airs.length ? -1 : 1;
    const h = newVeh("heli", p[0] + 220 * s, p[2] + 220, 0, { paint: kind === "army" ? [.28, .32, .2] : [.12, .18, .4], unit: true, rotor: 1 }); h.y = 70; h.ai = { mode: "air", kind, t: airs.length * 3 }; }
  // vu par la police ?
  let seen = false, close = false;
  for (const c of chasers) { const d = Math.hypot(c.x - p[0], c.z - p[2]); if (d < 240) seen = true; if (d < (PL.mode === "car" ? 8 : 11) && Math.abs(c.y - p[1]) < 4) close = true; }
  for (const a of airs) if (Math.hypot(a.x - p[0], a.z - p[2]) < 320) seen = true;
  for (const u of UNITS) { if ((u.world || "real") !== "real") continue; const d = Math.hypot(u.x - p[0], u.z - p[2]); if (u.mode === "chase" && !u.target && !u.hostile && d < (u.kind === "sniper" ? 170 : 120)) seen = true; if (u.mode === "chase" && !u.target && !u.hostile && d < 1.8 && PL.mode === "foot") close = true; }
  if (inside) seen = true;
  // déguisement en voiture de police : ils te perdent, sauf si une patrouille s'approche trop (elle te reconnaît), et ça ne marche pas à 6 étoiles
  if (inCop && GS.wanted <= 5) {
    const rad = 11 + GS.wanted * 3; let blown = false;
    for (const c of chasers) if (Math.hypot(c.x - p[0], c.z - p[2]) < rad && Math.abs((c.y || 0) - p[1]) < 5) { blown = true; break; }
    if (!blown) for (const u of UNITS) if ((u.world || "real") === "real" && u.mode === "chase" && !u.target && !u.hostile && Math.hypot(u.x - p[0], u.z - p[2]) < rad) { blown = true; break; }
    if (blown) { if ((G.copBlownT || 0) <= 0) toast("Repéré ! Une patrouille t'a reconnu malgré ta couverture.", "#ff5a6a"); G.copBlownT = 6; G.disgT = 0; }
    else { seen = false; G.disgT = (G.disgT || 0) + dt; if (G.disgT > 9) { G.disgT = 0; setWanted(Math.max(0, GS.wanted - 1)); if (GS.wanted) toast("Tu passes inaperçu dans ta voiture de police…", "#9ad1ff"); } }
  } else G.disgT = 0;
  if (!seen && (chasers.length || air)) { GS.evade += dt; if (GS.evade > 8 + GS.wanted * 6) { toast("Tu as semé la police !", "#7dff7a"); setWanted(0); } } else GS.evade = 0;
  if (close && playerSpeed() < 2.2) GS.bustT += dt; else GS.bustT = Math.max(0, GS.bustT - dt * 2);
  if (GS.bustT > 2.4) busted();
  // les agents descendent de voiture quand on est à pied ou arrêté
  const onFootN = UNITS.filter(u => u.mode === "chase" && u.kind !== "sniper").length;
  for (const c of chasers) {
    if (c.deployed || onFootN >= 2 + GS.wanted * 2) continue;
    const d = Math.hypot(c.x - p[0], c.z - p[2]); if (c.type === "swat" ? (d > 45 || Math.hypot(c.vx, c.vz) > 9) : (d > 26 || Math.hypot(c.vx, c.vz) > 6 || (PL.mode === "car" && playerSpeed() > 6))) continue;
    c.deployed = true; c.ai.wreck = 1e6; c.siren = true;
    if (c.type === "tank") continue;
    if (c.type === "tank") continue;
    const kind = c.type === "army" ? "soldier" : c.type === "swat" ? "swat" : T.foot === "cop" ? "cop" : T.foot;
    for (const s of [-1, 1]) for (let q = 0; q < (c.type === "swat" ? 3 : 1); q++) newUnit(kind, c.x + Math.cos(c.yaw) * s * 2 - Math.sin(c.yaw) * (q - 1) * 1.6, c.z + Math.sin(c.yaw) * s * 2 + Math.cos(c.yaw) * (q - 1) * 1.6);   // le fourgon SWAT libère six agents
  }
}
function setWanted(s) {
  s = Math.max(0, Math.min(6, Math.round(s) || 0));
  if (s > GS.wanted) { sfx("zap"); toast(s === 1 ? "La police te recherche !" : s === 6 ? "★★★★★★ — LA TOTALE : chars, hélicos armés, SWAT, armée et snipers !" : s === 5 ? "Recherché : ★★★★★ — l'armée est sur ta piste !" : s === 4 ? "Recherché : ★★★★ — le SWAT arrive !" : s === 3 ? "Recherché : ★★★ — SWAT avec boucliers et armes lourdes !" : "Recherché : " + "★".repeat(s), "#ff5a6a"); }
  GS.wanted = s; GS.evade = 0;
  if (s === 0) {
    if (typeof simWanted0 === "function") simWanted0();
    for (let i = VEHS.length - 1; i >= 0; i--) { const v = VEHS[i]; if (!v.ai || (v.ai.mode !== "chase" && v.ai.mode !== "air")) continue;
      v.siren = false; v.deployed = false;
      if (v.unit && v !== PL.veh) { VEHS.splice(i, 1); continue; }
      aiPlaceOnRoad(v, "traffic"); }
    for (let i = UNITS.length - 1; i >= 0; i--) { const u = UNITS[i]; if (u.kind === "sniper" && !u.home) { UNITS.splice(i, 1); continue; } if (u.mode === "chase" && !u.target && !u.hostile) u.mode = u.home ? (u.homeMode || (u.kind === "sniper" ? "post" : u.kind === "guard" ? "idle" : "patrol")) : "leave"; }
    G.chaos = 0;
  }
}
function unitsCalm(dt) { for (let i = UNITS.length - 1; i >= 0; i--) if (UNITS[i].mode === "leave" && !nearCamU(UNITS[i], 90)) UNITS.splice(i, 1); }
const nearCamU = (u, r) => { const e = G.cam ? G.cam.eye : playerPos(); return Math.hypot(u.x - e[0], u.z - e[2]) < r; };

/* ---------- agents, SWAT, soldiers à pied ---------- */
function unitsUpdate(dt) {
  if (G.world === "sim") return;
  const p = playerPos(), pv = PL.mode === "car" ? PL.veh : null;
  for (let i = UNITS.length - 1; i >= 0; i--) {
    const u = UNITS[i]; if ((u.world || "real") !== G.world) continue;
    if (u.target && (u.target.mode === "down" || u.target.mode === "gone" || u.target.mode === "inshop" || !NPCS.includes(u.target))) { u.target = null; u.arrest = false; if (u.mode === "chase") u.mode = u.home ? (u.homeMode || "patrol") : "leave"; }
    if (u.para) { paraStep(u, dt, p); continue; }
    if (u.rope) { u.y -= 6 * dt; if (u.y <= 0) { u.y = 0; u.rope = false; } continue; }
    const TG = u.mode === "chase" && u.target ? u.target : null, P0 = TG ? [TG.x, 0, TG.z] : p;
    if (u.frozen) continue;
    const S = UNIT_STATS[u.kind], dx = P0[0] - u.x, dz = P0[2] - u.z, d = Math.hypot(dx, dz), uy = u.y || 0, ins = u.world === "inside";
    if (TG && u.arrest && d < 1.6 && arrestNPC(u, TG)) continue;
    u.aimT = Math.max(0, u.aimT - dt);
    if (u.mode === "down") { u.timer -= dt; if (u.timer <= 0 && !nearCamU(u, 60)) UNITS.splice(i, 1); else if (u.timer <= -20) UNITS.splice(i, 1); continue; }
    // écrasé par une voiture
    if (!ins) for (const v of VEHS) { if (v.world !== "real" || Math.hypot(v.vx, v.vz) < 5 || Math.abs(v.x - u.x) > 4 || Math.abs(v.z - u.z) > 4 || Math.abs(v.y - uy) > 2.5) continue;
      const fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw), rx = u.x - v.x, rz = u.z - v.z;
      if (Math.abs(rx * fx + rz * fz) < v.T.len / 2 + .3 && Math.abs(rx * Math.cos(v.yaw) + rz * Math.sin(v.yaw)) < v.T.w / 2 + .3) { if (u.boss) bossRammed(u, v); else unitDown(u, v === PL.veh); break; } }
    if (u.mode === "down") continue;
    let sp = 0, ty = u.yaw;
    if (u.mode === "patrol") {
      if (!u.wp || Math.hypot(u.wp[0] - u.x, u.wp[1] - u.z) < 1) u.wp = [rnd(BASE.x0 + 20, BASE.x1 - 20), rnd(BASE.z0 + 20, BASE.z1 - 20)];
      const ex = u.wp[0] - u.x, ez = u.wp[1] - u.z; ty = yawTo(ex, ez); sp = 1.4;
      if (GS.wanted && d < 140 && inBase(p[0], p[2], 90)) u.mode = "chase";
    } else if (u.mode === "leave") { ty = yawTo(-dx, -dz); sp = u.kind === "sniper" ? 0 : 2; }
    else if (u.mode === "beat") { const b = beatStep(u, dt, d); ty = b.ty; sp = b.sp; }
    else if (u.mode === "route") { const q = u.route[u.ri % u.route.length], ex = q[0] - u.x, ez = q[1] - u.z; if (Math.hypot(ex, ez) < .8) u.ri++; ty = yawTo(ex, ez); sp = 1.35; }
    else if (u.mode === "dive") { const r2 = diveStep(u, dt, d, dx, dz); ty = r2.ty; sp = r2.sp; }
    else if (u.mode === "mugger") { if (!u.mugger) u.mode = "leave"; else { const r2 = muggerStep(u, dt, d, dx, dz); ty = r2.ty; sp = r2.sp; } }
    else if (u.mode === "post" || u.mode === "idle") {      // en faction (miradors, gardes de la banque)
      sp = 0; ty = u.mode === "idle" && d < 8 ? yawTo(dx, dz) : u.yaw + Math.sin(G.t * .3 + u.ph) * dt * .5;
      if (u.mode === "idle" && u.post && !uy && d >= 8) { const ex = u.post[0] - u.x, ez = u.post[1] - u.z; if (Math.hypot(ex, ez) > 1.5) { ty = yawTo(ex, ez); sp = 1.6; } }
      if ((u.mode === "post" && GS.wanted >= 1 && d < S.range && inBase(p[0], p[2], 120)) || (u.mode === "idle" && d < 70 && (GS.wanted >= 2 || (ROB && (ROB.kind === "bank" || ROB.alarm)) || (u.hostile && d < (u.boss ? 45 : 24)) || (u.kind === "cop" && GS.wanted >= 1)))) u.mode = "chase";
    } else {                                               // poursuite
      ty = yawTo(dx, dz);
      if (!TG && !u.hostile) {
        const far = d > (u.kind === "sniper" ? 190 : u.home ? 110 : 150) || (u.home && u.kind === "soldier" && !inBase(p[0], p[2], 150)) || (u.home && u.station && GS.wanted === 0) || (ins && GS.wanted === 0 && !(ROB && ROB.alarm));
        u.lostT = far || (!GS.wanted && !ins && u.kind !== "guard") ? (u.lostT || 0) + dt : 0;
        if (u.lostT > 5) { u.lostT = 0; u.mode = u.home ? (u.homeMode || (u.kind === "sniper" ? "post" : u.kind === "guard" ? "idle" : "patrol")) : "leave"; u.aimT = 0; continue; }
      }
      const mel = !TG && WEAPONS[unitGun(u)] && WEAPONS[unitGun(u)].melee;
      const canFire = !mel && (TG ? !u.arrest : (GS.wanted >= 2 || u.hostile)) && d < S.range;
      if (mel) { sp = d > 1.2 ? 4.8 : 0; if (d < 1.7 && (u.shootT -= dt) <= 0) { u.shootT = 1.1 + Math.random() * .7; meleeHit(u); } }
      else if (u.kind === "sniper") sp = 0; else if (canFire && d < S.range * (u.shield ? .35 : .7)) sp = 0; else sp = d > 1.4 ? (GS.wanted >= 2 ? (u.shield ? 3.4 : 4.6) : 5.4) : 0;
      if (canFire && (u.shootT -= dt) <= 0) {
        u.shootT = S.rate * (.8 + Math.random() * .5); u.aimT = 1.2; u.yaw = ty;
        const gun = unitGun(u), o = [u.x + Math.sin(ty) * .5, uy + 1.4, u.z - Math.cos(ty) * .5], e = [P0[0] + rnd(-1.2, 1.2), P0[1] + 1.1, P0[2] + rnd(-1.2, 1.2)];
        const h = rayHit(o, V3.norm(V3.sub(e, o)), d + 2, u);
        shootFx(o, h.kind === "wall" ? V3.add(o, V3.mul(V3.norm(V3.sub(e, o)), h.t)) : e, true); gunSound(WEAPONS[gun]);
        const dmg = S.dmg * (gun === "shotgun" ? (d < 15 ? 1.6 : .6) : gun === "rifle" && u.kind === "swat" ? 1.2 : 1);
        if (TG) { if (h.kind !== "wall" && Math.random() < .35) npcShot(TG, 45, o); } else if (h.kind !== "wall" && Math.random() < S.hit * (1 - d / (S.range * 1.4)) * (pv ? .7 : 1)) { if (pv && pv.T.tank) pv.dmg = Math.min(1, pv.dmg + .004); else { hurt(dmg, u.kind === "sniper" ? "abattu par un sniper" : u.kind === "soldier" ? "abattu par l'armée" : u.kind === "guard" ? "touché par un garde" : "touché par la police"); if (pv) pv.dmg = Math.min(1, pv.dmg + .03); } }
      }
    }
    ty = unitAvoid(u, ty, sp, dt, ins);
    u.yaw += angDiff(ty, u.yaw) * Math.min(1, dt * 8);
    u.x += Math.sin(u.yaw) * sp * dt; u.z -= Math.cos(u.yaw) * sp * dt; if (ins) insidePush(u); else if (!uy) npcPush(u);
    u.ph += dt * (2.5 + sp * 1.6); u.amp = clamp(sp / 5, 0, 1);
    if (u.mode === "leave" && (d > 160 || (u.kind === "sniper" && !nearCamU(u, 120)))) UNITS.splice(i, 1);
  }
}
function unitDown(u, byPlayer) {
  u.mode = "down"; u.timer = 18; u.rot = 0;
  if (u.kind === "thug" || u.kind === "gang" || u.kind === "boss") { if (byPlayer) { addHeat(.6, copNear(80)); if (u.boss) { u.killedByPlayer = true; bossDown(u); } } return; }
  if (u.world === "inside" && INT && INT.kind === "prison") return;
  if (byPlayer) { if ((u.world || "real") === "real" && inBase(u.x, u.z, 30)) G.chaos = (G.chaos || 0) + 1.5; setWanted(Math.max(GS.wanted, u.kind === "soldier" || u.kind === "sniper" ? 5 : u.kind === "swat" ? 4 : 3)); }
}
function unitShot(u, dmg) { if (u.kind === "thug" || u.kind === "gang" || u.kind === "boss" || (u.world === "inside" && INT && INT.kind === "prison")) { u.hp -= dmg; u.mode = "chase"; u.mugger = null; if (u.kind === "gang") u.hostile = true; if (u.gang) gangProvoke(u.gang); if (u.hp <= 0) unitDown(u, true); return; } u.hp -= dmg; if (u.mode === "patrol" || u.mode === "post" || u.mode === "idle" || u.mode === "beat") u.mode = "chase"; if ((u.world || "real") === "real" && inBase(u.x, u.z, 30)) G.chaos = (G.chaos || 0) + .4; if (u.hp <= 0) unitDown(u, true); else setWanted(Math.max(GS.wanted, u.kind === "soldier" || u.kind === "sniper" ? 5 : 3)); }
function drawUnits(cam) {
  const e = cam.eye;
  for (const u of UNITS) {
    if ((u.world || "real") !== G.world) continue;
    if (u.kind === "drone") continue;                      // dessiné en 3D par game-wild.js (drawWildExtras)
    if (u.para || u.rope) { drawHuman(u.x, u.y, u.z, u.yaw, u.look, 0, 0, u.para ? "para" : "hands", 0, 0, 0); if (u.para && u.paraOpen) pSph(u.x, u.y + 4.2, u.z, 0, 3.4, 1.1, 3.4, [.15, .2, .45]); if (u.rope) pSeg([u.x, u.y + 1.8, u.z], [u.x, u.y + 14, u.z], .03, .2, .2, .2); continue; }
    if (u.kind === "diver" && u.mode !== "down") { drawHuman(u.x, -.42, u.z, u.yaw, u.look, G.t * 4, 1, "swim", -1.25, 0, 0); continue; }
    const dx = u.x - e[0], dz = u.z - e[2], d2 = dx * dx + dz * dz; if (d2 > (u.kind === "sniper" ? 260 : 160) ** 2) continue;
    const far = d2 > 85 * 85 ? 2 : d2 > 26 * 26 ? 1 : 0, gun = unitGun(u), uy = u.y || 0;
    if (u.mode === "down") { drawHuman(u.x, uy + .25, u.z, u.yaw, u.look, 0, 0, "limp", -1.5, 0, far); continue; }
    const aim = u.aimT > 0 || (u.kind === "sniper" && u.mode === "chase");
    drawHuman(u.x, uy, u.z, u.yaw, u.look, u.ph, aim ? 0 : u.amp || 0, aim ? (WEAPONS[gun].melee ? "punch" : WEAPONS[gun].two ? "aim2" : "aim") : "walk", 0, 0, far, far ? null : { weapon: gun });
    if (u.shield && far < 2) drawShield(u);
  }
}

/* ---------- hélicoptères de police / de l'armée ---------- */
function airUpdate(v, dt) {
  const p = playerPos(), ai = v.ai; ai.t += dt;
  const tx = p[0] + Math.cos(ai.t * .35) * 45, tz = p[2] + Math.sin(ai.t * .35) * 45, ty = Math.max(p[1] + 45, 55);
  const dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz), sp = Math.min(38, d * .8);
  v.vx += ((d > 1 ? dx / d * sp : 0) - v.vx) * Math.min(1, dt * 1.2); v.vz += ((d > 1 ? dz / d * sp : 0) - v.vz) * Math.min(1, dt * 1.2);
  v.x += v.vx * dt; v.z += v.vz * dt; v.y += (ty - v.y) * Math.min(1, dt * .8);
  v.yaw += angDiff(yawTo(p[0] - v.x, p[2] - v.z), v.yaw) * Math.min(1, dt * 1.5);
  v.pitch = -clamp(Math.hypot(v.vx, v.vz) / 120, 0, .25); v.roll = 0; v.rotor = 1; v.rotAng = (v.rotAng || 0) + dt * 28;
  if (ai.kind === "army" && GS.wanted >= 5 && Math.hypot(p[0] - v.x, p[2] - v.z) < 90 && (ai.shootT = (ai.shootT || 0) - dt) <= 0) {
    ai.shootT = GS.wanted >= 6 ? .35 : .9; const o = [v.x, v.y - 1, v.z], e = [p[0] + rnd(-2, 2), p[1] + 1, p[2] + rnd(-2, 2)]; shootFx(o, e, true); gunSound(WEAPONS.rifle);
    if (Math.random() < (GS.wanted >= 6 ? .18 : .3)) { if (PL.mode === "car" && PL.veh.T.tank) PL.veh.dmg = Math.min(1, PL.veh.dmg + .01); else hurt(12, "abattu par l'hélicoptère"); }
  }
}
function drawSearchlight(v) {
  if (!(v.ai && v.ai.mode === "air") || ENV.night < .3) return;
  const p = playerPos(); pSph(p[0] + Math.sin(G.t) * 3, .04, p[2] + Math.cos(G.t * .8) * 3, 0, 9, .04, 9, [1, .97, .85], .5);
}

/* ---------- véhicules des forces de l'ordre ---------- */
function drawArmy(v, F, pc) {
  const L = v.T.len, Wd = v.T.w, c = pc, dk = [c[0] * .7, c[1] * .7, c[2] * .7];
  pL(F, 0, 1.1, 0, Wd, 1.3, L, c[0], c[1], c[2]); pLX(F, 0, 1.45, -L / 2 + .6, 0, -.6, Wd * .98, .1, 1.4, c[0], c[1], c[2]);
  pL(F, 0, 2.0, .3, Wd * .8, .6, L * .5, dk[0], dk[1], dk[2]);
  { const T2 = mkF(F.x, F.y, F.z, v.aimYaw == null ? v.yaw : v.aimYaw, 0, 0); pL(T2, 0, 2.45, .4, 1.6, .5, 1.8, c[0], c[1], c[2]); pCyl(fPt(T2, 0, 2.45, -.4), fPt(T2, 0, 2.5, -3.2), .14, [.15, .15, .14]); }
  pL(F, 0, 1.55, -L / 2 + .05, Wd * .6, .25, .05, .05, .06, .07, -1);
  for (const z of [-L * .33, 0, L * .33]) for (const s of [-1, 1]) wheel(F, s * (Wd / 2 - .05), z, .55, z < 0 ? v.steer : 0, v.wheel || 0, .42);
  for (const s of [-1, 1]) pL(F, s * Wd * .35, 1.25, -L / 2 - .02, .2, .14, .04, 1, .95, .8, .35 + ENV.night * 1.5);
  if (v.siren) pL(F, .6, 2.75, .4, .12, .12, .12, 1, .6, .1, Math.floor(G.t * 4) % 2 ? 2 : .1);
}
function drawSwat(v, F, pc, hl, lod) {
  drawVan(v, F, pc, hl, lod); const L = v.T.len, Wd = v.T.w, b = Math.floor(G.t * 6) % 2 === 0, on = v.siren;
  for (const s of [-1, 1]) pL(F, s * (Wd / 2 + .02), 1.3, L * .12, .01, .3, L * .62, .85, .85, .9);
  pL(F, -.4, 2.62, -L * .3, .5, .14, .25, 1, .1, .12, on && b ? 2.5 : .1); pL(F, .4, 2.62, -L * .3, .5, .14, .25, .15, .3, 1, on && !b ? 2.5 : .1);
  pL(F, 0, .55, -L / 2 - .15, Wd * .9, .35, .12, .06, .06, .07);
}

/* ---------- base militaire : murs, portail, miradors, hangars, blindés ---------- */
function makeBase(lots, addB) {
  const list = lots[1][1].boxes;               // collisions : on range tout dans un pâté central
  addB(list, -715, -735, 40, 26, 12, 2, 2); addB(list, -660, -735, 40, 26, 12, 2, 2);          // hangars
  addB(list, -735, -640, 14, 34, 6, 0, 0); addB(list, -735, -585, 14, 34, 6, 0, 0);            // casernes
  addB(list, -560, -760, 10, 10, 24, 4, 0);                                                    // tour de contrôle
}
function decorateBase(r) {
  const W = [.55, .55, .52], wall = (x, z, w, d) => { pBox(x, 1.6, z, 0, w, 3.2, d, W[0], W[1], W[2]); pBox(x, 3.35, z, 0, w, .3, d, .2, .2, .2); WORLD.specials.push({ x, z, w, d, h: 3.4 }); };
  const mx = (BASE.x0 + BASE.x1) / 2, mz = (BASE.z0 + BASE.z1) / 2, sx = BASE.x1 - BASE.x0, sz = BASE.z1 - BASE.z0;
  wall(mx, BASE.z0, sx, .5); wall(mx, BASE.z1, sx, .5); wall(BASE.x0, mz, .5, sz);
  const gz = -650, gw = 14;                         // portail à l'est
  wall(BASE.x1, (BASE.z0 + gz - gw / 2) / 2, .5, gz - gw / 2 - BASE.z0); wall(BASE.x1, (gz + gw / 2 + BASE.z1) / 2, .5, BASE.z1 - gz - gw / 2);
  pBox(BASE.x1 + 3, 1.3, gz - gw / 2 - 2, 0, 3, 2.6, 3, .85, .85, .8); pBox(BASE.x1 + 1, 1.1, gz, 0, .2, .2, gw, .9, .2, .15);
  for (let k = 0; k < 7; k++) pBox(BASE.x1 + 1, 1.1, gz - gw / 2 + 1 + k * 2, 0, .22, .22, .9, .95, .95, .95);
  pBox(BASE.x1 + 6, 4, gz + gw / 2 + 3, 0, 5, 1.2, .3, .3, .35, .22); pBox(BASE.x1 + 6, 4, gz + gw / 2 + 3.2, 0, 4.4, .7, .05, .95, .85, .2, 1);
  for (const [x, z] of [[BASE.x0 + 4, BASE.z0 + 4], [BASE.x1 - 4, BASE.z0 + 4], [BASE.x0 + 4, BASE.z1 - 4], [BASE.x1 - 4, BASE.z1 - 4]]) {   // miradors
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pCyl([x + a * 1.4, 0, z + b * 1.4], [x + a * 1.4, 8, z + b * 1.4], .2, [.4, .32, .22]);
    pBox(x, 8.2, z, 0, 3.6, .3, 3.6, .4, .32, .22); pBox(x, 9.4, z, 0, 3.4, 2, 3.4, .3, .35, .22); pBox(x, 10.6, z, 0, 4, .3, 4, .25, .28, .18); pBox(x, 9.6, z, 0, .4, .4, .4, 1, .95, .7, 6);
  }
  WORLD.baseTanks = [[-700, -660, 0], [-676, -660, 0], [-652, -660, 0]];                 // chars d'assaut (pilotables)
  WORLD.baseJets = [[-706, -567, Math.PI / 2], [-706, -553, Math.PI / 2]];                // avions de chasse en bout de piste
  WORLD.baseJeeps = [[-640, -625, Math.PI / 2], [-640, -615, Math.PI / 2]];
  for (const x of [-720, -526]) pBox(x, .05, -560, 0, .5, .04, 30, .95, .95, .9, .4);
  for (let k = 0; k < 12; k++) pBox(-705 + k * 15, .045, -560, 0, 7, .03, .5, .95, .95, .92, .3);       // marquage de la piste
  pBox(-735, 4, -560, 0, .4, 8, .4, .6, .6, .6); pBox(-735, 8.2, -560, 0, .3, .3, 2.2, 1, .45, .1, 1);     // manche à air
  for (let k = 0; k < 14; k++) for (const z of [-576, -544]) pBox(-718 + k * 14.5, .25, z, 0, .3, .3, .3, k % 2 ? .2 : 1, .9, .3, 3);
  for (const [x, z] of [[-600, -760], [-585, -760]]) { pCyl([x, 0, z], [x, 7, z], 9, [.82, .82, .8]); pCyl([x, 7, z], [x, 7.4, z], 7, [.7, .7, .68]); WORLD.specials.push({ x, z, w: 9, d: 9, h: 7.4 }); }
  pBox(-560, 30, -760, 0, .3, 12, .3, .6, .6, .6); pBox(-560, 36.4, -760, 0, .5, .5, .5, 1, .1, .1, 7);
  WORLD.baseHeli = [-580, -600, Math.PI / 2]; WORLD.baseTrucks = [[-620, -700, 0], [-605, -700, 0]];
  WORLD.baseSnipers = [[BASE.x0 + 4, BASE.z0 + 4], [BASE.x1 - 4, BASE.z0 + 4], [BASE.x0 + 4, BASE.z1 - 4], [BASE.x1 - 4, BASE.z1 - 4]];
}

/* ---------- stands de réparation ---------- */
function repairMenu(venue) {
  const v = PL.veh, cost = Math.max(50, Math.round(v.dmg * 600)), copsNear = VEHS.some(c => c.ai && (c.ai.mode === "chase" || c.ai.mode === "air") && Math.hypot(c.x - v.x, c.z - v.z) < 140) || UNITS.some(u => u.mode === "chase" && Math.hypot(u.x - v.x, u.z - v.z) < 100);
  const it = [{ label: v.dmg > .02 ? "Réparer " + v.T.name + " (" + Math.round(v.dmg * 100) + " % de dégâts) — " + fmt(cost) : "Ta voiture est en parfait état", act: v.dmg > .02 ? () => buy(cost, () => { v.dmg = 0; G.flash = .4; toast("Réparée : moteur, carrosserie, pneus !", "#7dff7a"); }) : null }];
  if (GS.wanted > 0) it.push(copsNear ? { label: "Repeindre pour semer la police : impossible, elle te voit !" } : { label: "Repeindre et changer les plaques (efface les étoiles) — " + fmt(400 + GS.wanted * 300), act: () => buy(400 + GS.wanted * 300, () => { v.paint = pickR(PAINTS).slice(); v.dmg = 0; setWanted(0); toast("Nouvelle couleur, nouvelles plaques : la police a perdu ta trace", "#7dff7a"); }) });
  it.push({ label: "Fermer", act: closeMenu });
  openMenu("STAND DE RÉPARATION", it);
}

/* ---------- mémoire de la partie : on reprend là où on s'était arrêté ---------- */
function resumeSnapshot() {
  if (!G.on || G.fading) return;
  const inside = G.world === "inside" && INT ? INT.venue : null, v = PL.mode === "car" && !PL.veh.T.jet ? PL.veh : null;
  const pos = inside ? [inside.door[0] + inside.nx * 2, 0, inside.door[1] + inside.nz * 2] : playerPos();
  GS.resume = { world: inside ? "real" : G.world, mode: v ? "car" : "foot", x: pos[0], y: v || inside || PL.mode === "car" ? 0 : Math.max(0, pos[1]), z: pos[2], yaw: v ? v.yaw : PL.yaw,
    veh: v ? { type: v.type, paint: v.paint, neon: v.neon, tune: v.tune, fly: v.fly, grip: v.grip || 1, dmg: v.dmg, mine: !!v.mine } : null,
    wanted: GS.wanted, wx: WX.kind, wxLeft: WX.left };
}
function resumeLoad() {
  const r = GS.resume; if (!r || !Number.isFinite(r.x) || !Number.isFinite(r.z)) return false;
  WX.kind = WX_KINDS[r.wx] ? r.wx : "clear"; WX.left = r.wxLeft || 3; const K = WX_KINDS[WX.kind]; WX.cloud = K.c; WX.rain = K.r; WX.fog = K.f;
  if (r.world === "real") {
    G.world = "real"; G.snapReady = false; const fs = freeSpot(r.x, r.z); r.x = fs[0]; r.z = fs[1];
    if (r.mode === "car" && r.veh && VT[r.veh.type]) {
      let v = r.veh.type === "interceptor" ? G.icpt : r.veh.mine ? VEHS.find(o => o.mine && o.type === r.veh.type) : null;
      if (!v) v = newVeh(r.veh.type, r.x, r.z, r.yaw);
      Object.assign(v, { world: "real", x: r.x, y: 0, z: r.z, yaw: r.yaw, vx: 0, vz: 0, vy: 0, ai: null, driver: null, paint: r.veh.paint || v.paint, neon: r.veh.neon, tune: r.veh.tune || 1, fly: !!r.veh.fly, grip: r.veh.grip || 1, dmg: clamp(r.veh.dmg || 0, 0, 1), mine: !!r.veh.mine });
      PL.mode = "car"; PL.veh = v; G.view = 1;
    } else {
      if (PL.veh) { const icp = PL.veh; icp.world = "real"; icp.x = r.x + 4; icp.z = r.z; }
      PL.mode = "foot"; PL.veh = null; Object.assign(PL, { x: r.x, y: r.y || 0, z: r.z, yaw: r.yaw, vx: 0, vz: 0, vy: 0, down: 0 }); G.view = 0;
    }
    PL.x = r.x; PL.z = r.z;
    if (r.wanted > 0) { GS.wanted = 0; setWanted(r.wanted); }
  } else if (r.mode === "car" && PL.veh) Object.assign(PL.veh, { x: r.x, z: Math.min(-3, r.z), y: Math.max(0, r.y || 0), yaw: r.yaw, vx: 0, vz: 0 });
  CAMS.pos = null; return true;
}
