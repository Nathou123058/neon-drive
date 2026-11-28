"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · le chaos
   Explosions, véhicules spéciaux (char d'assaut, avion de chasse, jeep),
   tireurs d'élite avec pointeur laser (6 étoiles), civils qui se
   défendent, braquages de supérettes et de la Banque Centrale.
   ===================================================================== */

/* ---------- explosions ---------- */
const BOOM = [];
function explode(pt, r, byPlayer) {
  sfx("explode"); noise(.9, 1, "lowpass", 700, 40); G.shake = Math.max(G.shake, 1.4 * clamp(1 - Math.hypot(pt[0] - PL.x, pt[2] - PL.z) / 120, .2, 1));
  BOOM.push({ x: pt[0], y: Math.max(.5, pt[1]), z: pt[2], t: 0 });
  for (let k = 0; k < 14; k++) SMOKE.push({ x: pt[0] + rnd(-2, 2), y: Math.max(.5, pt[1]) + rnd(0, 2), z: pt[2] + rnd(-2, 2), s: 1 + Math.random(), life: 3 + Math.random() * 2, dark: true });
  for (const v of VEHS) {
    if (v.world !== G.world) continue; const d = Math.hypot(v.x - pt[0], v.z - pt[2], (v.y - pt[1]) * .5); if (d > r) continue;
    const k = 1 - d / r; v.dmg = Math.min(1, v.dmg + k * (v.T.tank ? .3 : 1.4)); v.vy += 6 * k; v.vx += (v.x - pt[0]) / (d + .1) * 10 * k; v.vz += (v.z - pt[2]) / (d + .1) * 10 * k;
    if (v.dmg >= 1) { v.burn = 25; if (v.ai) { v.ai.wreck = 999; v.siren = false; } }
    if (byPlayer && v.type === "police") setWanted(Math.max(GS.wanted, 4));
    if (v === PL.veh && !v.T.tank) hurt(40 * k, "explosion");
  }
  if (G.world === "real") for (const n of NPCS) { const d = Math.hypot(n.x - pt[0], n.z - pt[2]); if (d < r && n.mode !== "ride" && n.mode !== "gone") npcShot(n, 300, pt); else if (d < r * 4 && n.mode === "walk") { n.mode = "flee"; n.timer = 6; const e = d || 1; n.vx = (n.x - pt[0]) / e; n.vz = (n.z - pt[2]) / e; } }
  for (const u of UNITS) if ((u.world || "real") === G.world && Math.hypot(u.x - pt[0], u.z - pt[2]) < r && u.mode !== "down") { if (u.boss) unitShot(u, 260 * (1 - Math.hypot(u.x - pt[0], u.z - pt[2]) / r)); else unitDown(u, byPlayer); }
  if (PL.mode === "foot" && Math.hypot(PL.x - pt[0], PL.z - pt[2]) < r) { hurt(70 * (1 - Math.hypot(PL.x - pt[0], PL.z - pt[2]) / r), "explosion"); PL.down = 2; PL.vy = 6; }
  if (byPlayer && G.world === "real") { if (inBase(pt[0], pt[2], 20)) G.chaos = (G.chaos || 0) + 2; addHeat(2, true); }
}
function boomDraw(dt) {
  for (let i = BOOM.length - 1; i >= 0; i--) {
    const b = BOOM[i]; b.t += dt; if (b.t > 1.2) { BOOM.splice(i, 1); continue; }
    const s = 3 + b.t * 14, a = 1 - b.t / 1.2;
    pSph(b.x, b.y + b.t * 3, b.z, 0, s, s * .8, s, [1, .55 + .3 * a, .15], 2.5 * a);
    pSph(b.x, b.y + b.t * 4, b.z, 1, s * .6, s * .6, s * .6, [1, .95, .6], 3 * a);
  }
  for (const v of VEHS) if (v.burn > 0 && v.world === G.world) {                       // épaves en feu
    v.burn -= dt; const f = .8 + Math.sin(G.t * 17 + v.id) * .3;
    pSph(v.x, v.y + v.T.h + .3, v.z, G.t, 1.6 * f, 1.8 * f, 1.6 * f, [1, .5, .1], 2.2); pSph(v.x, v.y + v.T.h + 1, v.z, G.t, .9 * f, 1.4 * f, .9 * f, [1, .9, .4], 2.6);
  }
}

/* ---------- char d'assaut ---------- */
function tankAim(v) {
  let best = null, bs = 1e9; const fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw);
  const cand = (x, y, z, w) => { const dx = x - v.x, dz = z - v.z, d = Math.hypot(dx, dz); if (d < 6 || d > 220) return; const a = Math.abs(angDiff(yawTo(dx, dz), v.yaw)); if (a > .6) return; const s = a * 80 + d * w; if (s < bs) { bs = s; best = [x, y, z]; } };
  for (const o of VEHS) if (o !== v && o.world === G.world) cand(o.x, o.y + 1, o.z, o.siren ? .3 : 1);
  for (const u of UNITS) if ((u.world || "real") === G.world && u.mode !== "down") cand(u.x, (u.y || 0) + 1, u.z, .5);
  return best || [v.x + fx * 120, v.y + 1.5, v.z + fz * 120];
}
function tankFire(v, aimAt) {
  if ((v.gunT || 0) > 0) return; v.gunT = v === PL.veh ? 1.6 : 4.5;
  const tgt = aimAt || tankAim(v), o = [v.x, v.y + 2.5, v.z], d = V3.norm(V3.sub(tgt, o)), h = rayHit(V3.add(o, V3.mul(d, 5)), d, 300);
  const e = V3.add(V3.add(o, V3.mul(d, 5)), V3.mul(d, h.t));
  shootFx(V3.add(o, V3.mul(d, 4.5)), e, true); tone("sine", 70, 30, .6, 1); v.turret = yawTo(d[0], d[2]);
  explode(e, 10, v === PL.veh);
}
function drawTank(v, F, pc) {
  const c = pc, dk = [c[0] * .65, c[1] * .65, c[2] * .65], ty = (v.turret == null ? v.yaw : v.turret) - v.yaw;
  pL(F, 0, .95, 0, 3.4, 1.0, 7.2, c[0], c[1], c[2]); pLX(F, 0, 1.15, -3.55, 0, -.7, 3.3, .1, 1.3, c[0], c[1], c[2]);
  for (const s of [-1, 1]) { pL(F, s * 1.55, .55, 0, .7, 1.1, 7.4, .1, .1, .09); for (let k = -3; k <= 3; k++) pCyl(fPt(F, s * 1.2, .5, k * 1.05), fPt(F, s * 1.9, .5, k * 1.05), .8, [.2, .2, .18]); }
  const T = mkF(v.x, v.y + v.susp + 1.75, v.z, v.yaw + ty, 0, 0);
  pL(T, 0, 0, .4, 2.5, .8, 3.2, dk[0], dk[1], dk[2]); pCyl(fPt(T, 0, .05, -1), fPt(T, 0, .1, -5.8), .26, [.18, .2, .15]); pCyl(fPt(T, .6, .5, .6), fPt(T, .6, .7, .6), .5, dk);
  if (v.siren) pL(F, 1.2, 1.6, 2.8, .14, .14, .14, 1, .2, .1, Math.floor(G.t * 4) % 2 ? 2 : .1);
}

/* ---------- avion de chasse ---------- */
function jetPhysics(v, inp, dt) {
  const mine = v === PL.veh, gi = groundInfo(v.x, v.z, v.y), onG = v.y <= gi.h + .3;
  v.throttle = clamp((v.throttle || 0) + (inp.thr > 0 ? .5 : inp.thr < 0 ? -.6 : 0) * dt, 0, 1);
  if (!mine) v.throttle = 0;
  let s = v.speed || 0;
  s += (v.throttle * 26 - (onG && inp.thr < 0 ? 18 : 0) - (onG && v.throttle < .05 ? 4 : 0) - .00045 * s * s * (onG ? 2 : 1)) * dt; s = clamp(s, 0, 260);
  if (onG && v.throttle < .05 && s < 2) s = 0;
  if (onG) {
    v.yaw += inp.steer * .5 * dt * clamp(s / 20, 0, 1); v.bank = (v.bank || 0) * .9; v.roll = -v.bank;
    v.pitch = s > 58 && inp.fly ? Math.min(.25, v.pitch + dt * .5) : Math.max(0, v.pitch - dt);
  } else {
    const up = (inp.fly ? 1 : 0) - (inp.turbo ? 1 : 0);                      // commandes faciles : l'avion se remet à plat tout seul
    v.pitch += (up * .5 - v.pitch) * Math.min(1, dt * 1.8);
    v.bank = (v.bank || 0) + (inp.steer * .85 - (v.bank || 0)) * Math.min(1, dt * 3); v.roll = -v.bank;
    v.yaw += inp.steer * .8 * dt * clamp(s / 70, .35, 1);
    if (s < 50) v.pitch = Math.max(-.35, v.pitch - (50 - s) * .03 * dt);         // trop lent : le nez s'abaisse doucement
  }
  const cp = Math.cos(v.pitch), fx = Math.sin(v.yaw) * cp, fz = -Math.cos(v.yaw) * cp, fy = Math.sin(v.pitch);
  v.vx = fx * s; v.vz = fz * s; v.vy = fy * s - (onG ? 0 : Math.max(0, 45 - s) * .3);
  const px = v.x, pz = v.z; v.x += v.vx * dt; v.z += v.vz * dt; v.y += v.vy * dt;
  const g2 = groundInfo(v.x, v.z, v.y);
  if (v.y <= g2.h) {
    if (!onG && (v.vy < -16 || v.pitch < -.42 || Math.abs(v.bank || 0) > 1.05)) { jetCrash(v); return; }
    v.y = g2.h; if (v.pitch < 0) v.pitch = 0;
  }
  if (g2.water && v.y < .5) { jetCrash(v); return; }
  if (v.y > 1400) v.y = 1400;
  const oldH = Math.hypot(v.vx, v.vz); collideVehWorld(v, px, pz); const newH = Math.hypot(v.vx, v.vz);
  if (oldH > 5 && newH < oldH * .6) { if (oldH > 25) { jetCrash(v); return; } s = newH; }
  v.speed = s; v.onGround = v.y <= groundInfo(v.x, v.z, v.y).h + .3; v.susp = 0; v.rotAng = 0;
  if (mine) engineSound(true, 500 + v.throttle * 900 + s * 2);
}
function jetCrash(v) {
  explode([v.x, v.y, v.z], 14, v === PL.veh); v.dmg = 1; v.bank = 0; v.roll = 0; v.pitch = 0; v.throttle = 0; v.burn = 30; v.speed = 0; v.vx = v.vz = v.vy = 0; v.y = Math.max(0, groundInfo(v.x, v.z, v.y).h);
  if (v === PL.veh) { exitVehicle(); PL.down = 2.5; hurt(55, "crash d'avion"); }
}
function jetFire(v) {
  if ((v.gunT || 0) > 0) return; v.gunT = .09;
  const cp = Math.cos(v.pitch), d = [Math.sin(v.yaw) * cp, Math.sin(v.pitch), -Math.cos(v.yaw) * cp];
  for (const s of [-1.5, 1.5]) {
    const o = [v.x + Math.cos(v.yaw) * s + d[0] * 8, v.y + 1.2 + d[1] * 8, v.z + Math.sin(v.yaw) * s + d[2] * 8], h = rayHit(o, d, 400), e = V3.add(o, V3.mul(d, h.t));
    shootFx(o, e, false);
    if (h.kind === "npc") npcShot(h.o, 60, o); else if (h.kind === "unit") unitShot(h.o, 60); else if (h.kind === "veh") { h.o.dmg = Math.min(1, h.o.dmg + .12); if (h.o.dmg >= 1) h.o.burn = 20; }
  }
  gunSound({ vol: .45 });
}
function drawJet(v, F, pc) {
  const c = pc, g = [.06, .07, .09];
  pCyl(fPt(F, 0, 1.4, -7.5), fPt(F, 0, 1.4, 6.5), 1.6, c);
  pLS(F, 0, 1.4, -7.4, 1.1, 1.1, 3.2, c); pLS(F, 0, 2.05, -3.6, .9, .7, 3.2, g, -1);
  pLX(F, 0, 1.25, .8, 0, 0, 11, .18, 4.2, c[0], c[1], c[2]); pLX(F, 0, 1.4, 6, 0, 0, 5, .14, 1.8, c[0], c[1], c[2]);
  for (const s of [-.8, .8]) pLX(F, s, 2.8, 5.6, 0, 0, .14, 2.6, 2, c[0] * .9, c[1] * .9, c[2] * .9);
  pCyl(fPt(F, 0, 1.4, 6.5), fPt(F, 0, 1.4, 7.1), 1.2, [.15, .15, .17]);
  if ((v.throttle || 0) > .05) pCyl(fPt(F, 0, 1.4, 7.1), fPt(F, 0, 1.4, 7.1 + v.throttle * 4), 1.1 * (.7 + Math.random() * .3), [1, .55, .2], 2.5);
  if (v.onGround) for (const [x, z] of [[0, -5], [-2, 1.5], [2, 1.5]]) { pCyl(fPt(F, x, .9, z), fPt(F, x, .2, z), .14, [.6, .6, .6]); pCyl(fPt(F, x - .15, .3, z), fPt(F, x + .15, .3, z), .55, [.05, .05, .05]); }
  for (const s of [-1, 1]) pL(F, s * 5.4, 1.25, 1.2, .2, .12, .2, s < 0 ? 1 : .1, s < 0 ? .1 : 1, .1, 1.5);
  if (v === PL.veh || v.driver) pLS(F, 0, 2.15, -3.9, .3, .34, .32, [.15, .15, .17]);
}

/* ---------- tireurs d'élite (6 étoiles) ---------- */
function sniperUpdate(dt) {
  if (G.world !== "real") return;
  const p = playerPos(), snipers = UNITS.filter(u => u.kind === "sniper" && !u.home && u.mode !== "down");
  if (GS.wanted >= 6 && snipers.length < 3 && (G.snipT = (G.snipT || 0) - dt) <= 0) {
    G.snipT = 4;
    const lots = []; for (const col of WORLD.lots) for (const lot of col) for (const b of lot.boxes) { const d = Math.hypot(b.x - p[0], b.z - p[2]); if (d > 50 && d < 150 && b.h > 12 && b.h < 70) lots.push(b); }
    if (lots.length) { const b = pickR(lots), u = newUnit("sniper", b.x + rnd(-b.w / 3, b.w / 3), b.z + rnd(-b.d / 3, b.d / 3)); u.y = b.h; u.mode = "chase"; }
  }
}

/* ---------- les civils se défendent ---------- */
function provoke(n) {
  if (n.mode === "down" || n.mode === "ride" || n.mode === "gone" || n.mode === "hurt") return false;
  if (n.armed || n.tough || n.taser || n.gas) { n.mode = "fight"; n.timer = 18; say(n, n.armed ? pickR(["Tu l'auras voulu !", "Recule !", "Je suis armé !"]) : pickR(["Tu me cherches ?!", "Viens là !", "Tu vas voir !"]), 2); return true; }
  return false;
}
function fightUpdate(n, dt, p) {
  const dx = p[0] - n.x, dz = p[2] - n.z, d = Math.hypot(dx, dz);
  n.timer -= dt; n.yaw += angDiff(yawTo(dx, dz), n.yaw) * Math.min(1, dt * 8); n.hitT = Math.max(0, (n.hitT || 0) - dt);
  if (n.timer <= 0 || d > 60 || G.world !== "real") { n.mode = n.i === undefined ? "plaza" : "back"; return; }
  if ((n.taser || n.gas) && !n.armed && civSpecial(n, dt, p, d, dx, dz)) return;
  if (n.armed) {
    const want = d > 22 ? 4 : d < 7 ? -2 : 0; n.x += Math.sin(n.yaw) * want * dt; n.z -= Math.cos(n.yaw) * want * dt; n.ph += dt * Math.abs(want) * 2;
    if (d < 30 && n.hitT <= 0) { n.hitT = 1.3 + Math.random() * .6; n.aimT = 1;
      const o = [n.x, 1.4, n.z], e = [p[0] + rnd(-1, 1), p[1] + 1.2, p[2] + rnd(-1, 1)]; shootFx(o, e, true); gunSound(WEAPONS.pistol);
      if (Math.random() < .25 * (1 - d / 40)) hurt(8, "touché par un passant"); }
  } else {
    if (d > 1.2) { n.x += Math.sin(n.yaw) * 4.2 * dt; n.z -= Math.cos(n.yaw) * 4.2 * dt; n.ph += dt * 9; }
    else if (n.hitT <= 0) { n.hitT = .9; n.punchT = .25; tone("sine", 160, 60, .1, .7); if (PL.mode === "foot") { hurt(6, "bagarre"); G.shake = Math.max(G.shake, .3); } }
  }
  n.punchT = Math.max(0, (n.punchT || 0) - dt); n.aimT = Math.max(0, (n.aimT || 0) - dt);
  npcPush(n);
}

/* ---------- braquages ---------- */
let ROB = null;
function robShop(v) {
  if (GS.cur === "fist" || GS.cur === "bat") { toast("Il te faut une arme à feu pour braquer (touches 3 à 6)"); return; }
  if (!GS.robbed || typeof GS.robbed !== "object") GS.robbed = {};
  if (GS.robbed[v.id] === GS.day) { toast("La caisse est vide… reviens demain"); return; }
  ROB = { kind: "shop", v, t: 0, total: Math.round(300 + Math.random() * 700), got: 0, alarm: false };
  sfx("zap"); toast("« Ne tirez pas ! Je vous donne tout ! »"); W8.aimT = 9;
}
function robBank(v) {
  if (GS.cur === "fist" || GS.cur === "bat") { toast("Il te faut une arme à feu pour braquer la banque"); return; }
  if (ROB) return;
  if (!GS.robbed || typeof GS.robbed !== "object") GS.robbed = {};
  if (GS.robbed.bank === GS.day) { toast("Le coffre a déjà été vidé aujourd'hui : la banque ne se braque qu'une fois par jour"); return; }
  ROB = { kind: "bank", v, t: 0, total: Math.round(25000 + Math.random() * 35000), got: 0, alarm: true, drill: 0 };
  setWanted(Math.max(GS.wanted, 3)); alarmSound(); bigMsg("BRAQUAGE !"); toast("Les caméras t'ont filmé : la police arrive ! Va percer le coffre au fond.", "#ff5a6a");
  for (const u of UNITS) if (u.world === "inside" && u.kind === "guard") u.mode = "chase";
}
function alarmSound() { for (let k = 0; k < 6; k++) tone("square", 880, 880, .18, .25, k * .4), tone("square", 660, 660, .18, .25, k * .4 + .2); }
function robUpdate(dt) {
  if (!ROB) return;
  const R = ROB;
  if (R.kind === "house") { houseRobUpdate(dt, R); return; }
  if (R.kind === "shop") {
    if (G.world !== "inside" || !INT || INT.venue !== R.v) { endRob(false); return; }
    const d = Math.hypot(PL.x - 5, PL.z + 2.7); R.t += dt;
    if (d > 4.5) { G.missionText = "Reste devant la caisse !"; R.t = Math.max(0, R.t - dt * 2); return; }
    R.got = Math.min(R.total, Math.round(R.total * R.t / 6)); G.missionText = "Braquage : la caissière remplit le sac… " + fmt(R.got);
    if (R.t > 2.5 && !R.alarm) { R.alarm = true; setWanted(Math.max(GS.wanted, 2)); alarmSound(); toast("L'alarme silencieuse a été déclenchée !", "#ff5a6a"); }
    if (R.t >= 6) { money(R.total); GS.robbed[R.v.id] = GS.day; GS.stats.robs = (GS.stats.robs || 0) + 1; toast("Braquage réussi : +" + fmt(R.total), "#7dff7a"); addXP(80); ROB = null; }
  } else {
    if (G.world !== "inside" || !INT || INT.venue !== R.v) {
      if (R.got) { money(R.got); toast("Tu t'enfuis avec " + fmt(R.got) + " !", "#7dff7a"); addXP(Math.round(R.got / 40)); setWanted(Math.max(GS.wanted, 4)); GS.stats.robs = (GS.stats.robs || 0) + 1; }
      ROB = null; return;
    }
    if (!R.got) {
      const d = Math.hypot(PL.x - 0, PL.z + 8.6);
      if (d < 2.6) { R.drill += dt; G.missionText = "Perçage du coffre : " + Math.min(100, Math.round(R.drill / 25 * 100)) + " % (reste près du coffre)"; if (Math.random() < dt * 8) tone("sawtooth", 180 + Math.random() * 60, 150, .12, .12); }
      else G.missionText = "Va percer le coffre au fond de la banque";
      if (R.drill >= 25) { R.got = R.total; GS.robbed = GS.robbed || {}; GS.robbed.bank = GS.day; sfx("win"); bigMsg(fmt(R.total)); toast("Le coffre est ouvert ! Sors et sème la police !", "#ffd84a"); setWanted(Math.max(GS.wanted, 4)); }
    } else G.missionText = "Sors de la banque avec le magot (" + fmt(R.got) + ") !";
  }
}
function endRob(ok) { if (ROB && ROB.kind === "shop" && !ok && ROB.t > 0) toast("Braquage interrompu"); ROB = null; }

/* ---------- la Banque Centrale ---------- */
function buildBank(I, room, box, deco, npc, lamps) {
  room(30, 22, 7, [.92, .9, .86], [.86, .82, .74], [.95, .95, .95], -5);
  lamps([-9, 0, 9], [-5, 3], 7);
  for (const x of [-12, -4, 4, 12]) deco(() => { pCyl([x, 0, -2], [x, 7, -2], .9, [.9, .88, .82]); });
  box(0, -4, 22, 1.4, 1.2, [.45, .3, .2], -2); deco(() => { pBox(0, 1.9, -4, 0, 22, 1.4, .06, .7, .85, .95, -1); });
  for (const x of [-8, -3, 3, 8]) npc(x, -5.2, Math.PI);
  deco(() => { pCyl([0, 3.5, -10.9], [0, 3.5, -10.7], 6, [.55, .57, .6], -11); pCyl([0, 3.5, -10.65], [0, 3.5, -10.55], 1.2, [.75, .7, .4], -11); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28 + (ROB && ROB.kind === "bank" && ROB.got ? 1.2 : 0); pSeg([Math.cos(a) * .5, 3.5 + Math.sin(a) * .5, -10.5], [Math.cos(a) * 1.6, 3.5 + Math.sin(a) * 1.6, -10.5], .15, .5, .5, .52, -11); } });
  for (const [x, z] of [[-14, -10], [14, -10], [-14, 10], [14, 10], [0, -10.5]]) deco(() => { pBox(x, 6.6, z, 0, .4, .25, .5, .15, .15, .17); pBox(x, 6.55, z + (z > 0 ? -.27 : .27), 0, .1, .1, .05, 1, .1, .1, Math.floor(G.t * 2) % 2 ? 2.5 : .2); });
  box(-12, 6, 3, 1, .5, [.3, .3, .32]); box(12, 6, 3, 1, .5, [.3, .3, .32]);
  I.stations.push({ x: 0, z: -2.4, label: () => ROB && ROB.kind === "bank" ? "Le braquage est en cours…" : GS.robbed && GS.robbed.bank === GS.day ? "Banque déjà braquée aujourd'hui (reviens demain)" : "Braquer la banque (arme en main) · caméras, gardes armés", act: () => robBank(I.venue) });
  for (const [x, z] of [[-6, 6], [6, 6]]) { const u = newUnit("guard", x, z, "idle"); u.world = "inside"; u.home = true; }
}
// carte : la base militaire bien visible
function drawBaseOnMap(c) {
  c.fillStyle = "#4a5236"; c.fillRect(BASE.x0, BASE.z0, BASE.x1 - BASE.x0, BASE.z1 - BASE.z0);
  c.strokeStyle = "#d8c24a"; c.lineWidth = 3; c.strokeRect(BASE.x0, BASE.z0, BASE.x1 - BASE.x0, BASE.z1 - BASE.z0);
  c.fillStyle = "#2a2d30"; c.fillRect(-720, -575, 195, 30);
  c.fillStyle = "#7a8064"; for (const b of WORLD.lots[1][1].boxes) c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d);
  c.save(); c.fillStyle = "#ffd84a"; c.strokeStyle = "#000"; c.lineWidth = 6; c.font = "700 30px Bahnschrift, 'Segoe UI', sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
  c.strokeText("BASE MILITAIRE", -650, -690); c.fillText("BASE MILITAIRE", -650, -690); c.restore();
}

/* ---------- liaisons avec le reste du jeu ---------- */
SHAPE.jeep = SHAPE.suv;
const armedInside = () => G.world === "inside" && INT && ["bank", "shop", "gas", "police", "home", "prison"].includes(INT.kind);
function clearInsideUnits() { for (let i = UNITS.length - 1; i >= 0; i--) if (UNITS[i].world === "inside") UNITS.splice(i, 1); }
function insidePush(u) {
  if (!INT) return; const hx = INT.w / 2 - .4, hz = INT.d / 2 - .4; u.x = clamp(u.x, -hx, hx); u.z = clamp(u.z, -hz, hz);
  for (const b of INT.boxes) { const ex = u.x - b.x, ez = u.z - b.z, bx = b.w / 2 + .35, bz = b.d / 2 + .35;
    if (Math.abs(ex) < bx && Math.abs(ez) < bz) { if (bx - Math.abs(ex) < bz - Math.abs(ez)) u.x = b.x + Math.sign(ex || 1) * bx; else u.z = b.z + Math.sign(ez || 1) * bz; } }
}
// un point libre (pas dans un bâtiment) : sinon on se met sur la rue la plus proche
function freeSpot(x, z) {
  let inside = false; forBoxes(x, z, (bx, bz, bw, bd) => { if (Math.abs(x - bx) < bw / 2 + .5 && Math.abs(z - bz) < bd / 2 + .5) inside = true; });
  if (!inside) return [x, z];
  const kx = clamp(Math.round((x + 800) / 100), 0, 16), kz = clamp(Math.round((z + 800) / 100), 0, 16);
  return Math.abs(LN(kx) - x) < Math.abs(LN(kz) - z) ? [LN(kx) + 5, z] : [x, LN(kz) + 5];
}
// boucle : chars de l'IA, armes des véhicules, snipers
function chaosUpdate(dt) {
  G.chaos = Math.max(0, (G.chaos || 0) - dt * .01);
  for (const v of VEHS) if (v.gunT > 0) v.gunT -= dt;
  const pv = PL.mode === "car" ? PL.veh : null, trig = W8.fire || key("K");
  if (pv && !MENU && G.world === "real") {
    if (pv.T.tank) {
      const t = tankAim(pv), cur = pv.turret == null ? pv.yaw : pv.turret; pv.turret = cur + angDiff(yawTo(t[0] - pv.x, t[2] - pv.z), cur) * Math.min(1, dt * 4);
      if (trig && (W8.click || kp("K"))) { tankFire(pv); W8.click = false; }
      if (Math.abs(pv.speed) > 2.5) for (const o of VEHS) if (o !== pv && o.world === "real" && !o.T.tank && !o.T.heli && !o.T.jet && Math.abs(o.y - pv.y) < 2 && Math.hypot(o.x - pv.x, o.z - pv.z) < 4.6) { o.dmg = Math.min(1, o.dmg + dt * 1.5); if (o.dmg >= 1 && !o.burn) { o.burn = 20; if (o.ai) o.ai.wreck = 999; } }
    } else if (pv.T.jet && trig) jetFire(pv);
  }
  if (!trig) W8.click = false;
  if (G.world !== "real") return;
  const p = playerPos();
  for (const v of VEHS) if (v.T.tank && v.ai && v.ai.mode === "chase" && v.dmg < 1) {        // les chars de l'armée tirent (6 étoiles)
    const d = Math.hypot(p[0] - v.x, p[2] - v.z), cur = v.turret == null ? v.yaw : v.turret, want = yawTo(p[0] - v.x, p[2] - v.z);
    v.turret = cur + angDiff(want, cur) * Math.min(1, dt * 2);
    if (GS.wanted >= 6 && d < 130 && d > 14 && Math.abs(angDiff(want, v.turret)) < .15) tankFire(v, [p[0] + rnd(-7, 7), p[1] + 1, p[2] + rnd(-7, 7)]);
  }
  sniperUpdate(dt);
}
function drawLasers() {
  const p = playerPos(); if (GS.wanted < 2) return;
  for (const u of UNITS) if (u.kind === "sniper" && u.mode === "chase" && (u.world || "real") === G.world) {
    const d = Math.hypot(p[0] - u.x, p[2] - u.z); if (d > UNIT_STATS.sniper.range) continue;
    const o = [u.x + Math.sin(u.yaw) * .6, (u.y || 0) + 1.45, u.z - Math.cos(u.yaw) * .6], w = Math.sin(G.t * 1.7 + u.ph) * .25, e = [p[0] + w, p[1] + 1.15 + w * .4, p[2] - w];
    pSeg(o, e, .025, 1, .05, .05, 3.5); pSph(e[0], e[1], e[2], 0, .09, .09, .09, [1, .1, .1], 4);
  }
}
function drawShield(u) {
  const f = [Math.sin(u.yaw), -Math.cos(u.yaw)], x = u.x + f[0] * .55, z = u.z + f[1] * .55, y = (u.y || 0);
  pBox(x, y + 1.0, z, u.yaw, .9, 1.55, .07, .12, .12, .14); pBox(x + f[0] * .045, y + 1.45, z + f[1] * .045, u.yaw, .55, .2, .02, .5, .65, .8, -1);
  pBox(x + f[0] * .045, y + .75, z + f[1] * .045, u.yaw, .7, .1, .02, .95, .95, .95, .3);
}
