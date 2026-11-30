"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · véhicules
   Modèle « vélo » (empattement, adhérence, dérapage), vol, collisions,
   circulation avec feux rouges, police, pilotes de course.
   ===================================================================== */
const VT = {
  interceptor: { name: "Interceptor NEON", len: 4.5, w: 1.9, h: 1.38, maxV: 60, acc: 10.5, grip: 10.5, mass: 1, price: 0 },
  sport: { name: "Stinger GT", len: 4.4, w: 1.9, h: 1.22, maxV: 64, acc: 11.5, grip: 11, mass: 1, price: 9000 },
  super: { name: "Vortex R", len: 4.6, w: 2.0, h: 1.12, maxV: 82, acc: 14, grip: 12.5, mass: 1, price: 25000 },
  luxe: { name: "Limousine Regal", len: 5.3, w: 1.95, h: 1.48, maxV: 54, acc: 8.5, grip: 9.5, mass: 1.4, price: 14000 },
  berline: { name: "Berline Civa", len: 4.7, w: 1.85, h: 1.5, maxV: 45, acc: 6.8, grip: 9, mass: 1.1, price: 2500 },
  suv: { name: "SUV Atlas", len: 4.9, w: 2.0, h: 1.85, maxV: 43, acc: 6.2, grip: 8.5, mass: 1.4, price: 4500 },
  van: { name: "Camionnette", len: 5.6, w: 2.1, h: 2.5, maxV: 33, acc: 4.2, grip: 7.5, mass: 1.8, price: 2000 },
  bus: { name: "Bus", len: 11, w: 2.55, h: 3.2, maxV: 24, acc: 2.6, grip: 6.5, mass: 4, price: 0 },
  taxi: { name: "Taxi", len: 4.7, w: 1.85, h: 1.5, maxV: 46, acc: 7, grip: 9, mass: 1.1, price: 0 },
  police: { name: "Police", len: 4.8, w: 1.9, h: 1.5, maxV: 56, acc: 9.5, grip: 10, mass: 1.2, price: 0 },
  policeSUV: { name: "SUV d'intervention", len: 5.0, w: 2.05, h: 1.85, maxV: 60, acc: 9, grip: 10, mass: 1.8, price: 0 },
  swat: { name: "Fourgon SWAT", len: 6.2, w: 2.3, h: 2.7, maxV: 50, acc: 7, grip: 9, mass: 4, price: 0 },
  army: { name: "Blindé militaire", len: 7.2, w: 2.7, h: 2.6, maxV: 34, acc: 5, grip: 9, mass: 9, price: 0, noCock: true },
  ambulance: { name: "Ambulance", len: 5.8, w: 2.15, h: 2.6, maxV: 44, acc: 7, grip: 8, mass: 1.8, price: 0 },
  boat: { name: "Bateau Marlin", len: 6.5, w: 2.3, h: 1.8, maxV: 32, acc: 7, grip: 2.2, mass: 1.6, price: 12000, boat: true, noCock: true },
  heli: { name: "Hélicoptère Condor", len: 9.5, w: 2.6, h: 3.2, maxV: 62, acc: 12, grip: 2, mass: 2.2, price: 250000, heli: true, noCock: true },
  moto: { name: "Moto Raptor", len: 2.1, w: .8, h: 1.2, maxV: 66, acc: 12.5, grip: 10, mass: .4, price: 3500, bike: true, noCock: true },
  tank: { name: "Char d'assaut Bastion", len: 7.4, w: 3.6, h: 2.4, maxV: 19, acc: 3, grip: 14, mass: 40, price: 0, noCock: true, tank: true },
  jet: { name: "Chasseur Faucon", len: 15, w: 11, h: 3, maxV: 240, acc: 26, grip: 2, mass: 12, price: 0, noCock: true, jet: true },
  jeep: { name: "Jeep Commando", len: 4.3, w: 1.95, h: 1.9, maxV: 45, acc: 8, grip: 9.5, mass: 1.6, price: 0 },
  milJeep: { name: "Jeep à mitrailleuse", len: 4.3, w: 1.95, h: 1.9, maxV: 45, acc: 8, grip: 9.5, mass: 1.7, price: 0, noCock: true },
  policeMoto: { name: "Moto de police", len: 2.2, w: .85, h: 1.2, maxV: 60, acc: 12, grip: 10, mass: .45, price: 0, bike: true, noCock: true },
  flameJeep: { name: "Jeep lance-flammes", len: 4.3, w: 1.95, h: 1.9, maxV: 45, acc: 8, grip: 9.5, mass: 1.7, price: 0, noCock: true },
  swatRam: { name: "SWAT bélier", len: 5.2, w: 2.1, h: 1.9, maxV: 55, acc: 9, grip: 10, mass: 2.6, price: 0, noCock: true },
  policeQuad: { name: "Quad de police", len: 2.1, w: 1.25, h: 1.2, maxV: 40, acc: 9, grip: 10, mass: .5, price: 0, noCock: true },
  gunboat: { name: "Vedette de police", len: 11, w: 3.4, h: 2.6, maxV: 30, acc: 6, grip: 2, mass: 8, price: 0, boat: true, noCock: true },
  sub: { name: "Sous-marin de chasse", len: 13, w: 3.3, h: 2.4, maxV: 22, acc: 4.5, grip: 2, mass: 14, price: 0, boat: true, noCock: true },
  kart: { name: "Kart", len: 2.3, w: 1.35, h: .8, maxV: 48, acc: 9, grip: 11, mass: .25, price: 4000, noCock: true },
  scooter: { name: "Trottinette électrique", len: 1.2, w: .5, h: 1.15, maxV: 24, acc: 7, grip: 9, mass: .09, price: 900, bike: true, noCock: true },
  skate: { name: "Skateboard", len: .9, w: .35, h: .35, maxV: 17, acc: 6, grip: 8.5, mass: .08, price: 300, bike: true, noCock: true }
};
const PAINTS = [[.85, .85, .86], [.07, .07, .08], [.55, .57, .6], [.62, .07, .07], [.1, .2, .5], [.8, .66, .18], [.2, .35, .25], [.45, .3, .2], [.9, .9, .92]];
const DIRX = [1, 0, -1, 0], DIRZ = [0, 1, 0, -1], LANE = 2.4;
const VEHS = [];
let vehId = 0;
function newVeh(type, x, z, yaw, o = {}) {
  const v = Object.assign({ id: ++vehId, type, T: VT[type], world: "real", x, y: 0, z, yaw, vx: 0, vz: 0, vy: 0, steer: 0, yawRate: 0, pitch: 0, roll: 0, susp: 0, suspV: 0,
    onGround: true, speed: 0, paint: type === "taxi" ? [.95, .78, .1] : type === "police" || type === "policeSUV" || type === "policeMoto" || type === "policeQuad" ? [.92, .92, .94] : type === "swat" || type === "swatRam" ? [.08, .08, .09] : type === "army" || type === "tank" || type === "jeep" || type === "milJeep" || type === "flameJeep" ? [.3, .34, .22] : type === "jet" ? [.42, .45, .5] : type === "ambulance" ? [.95, .95, .95] : type === "interceptor" ? [.05, .02, .1] : pickR(PAINTS),
    neon: type === "interceptor" ? [0, .9, 1] : null, fly: type === "interceptor", tune: 1, ai: null, driver: null, wreck: 0, dmg: 0, siren: false, brake: false, hitT: 0, mine: false }, o);
  VEHS.push(v); return v;
}

/* ---------- physique (joueur et IA) ---------- */
// kW, kg, rapports de boîte, pont, régime max, surface aéro (SCx), freinage (m/s²), 4 roues motrices, rayon de roue
const ENG = {
  interceptor: [400, 1400, [3.2, 2.2, 1.6, 1.25, 1.0, .82], 3.6, 7800, .62, 11, true, .35],
  sport: [280, 1450, [3.3, 2.2, 1.6, 1.25, 1.0, .8], 3.4, 7200, .68, 10.5, false, .34],
  super: [520, 1500, [3.1, 2.1, 1.6, 1.3, 1.08, .9, .76], 3.3, 8500, .62, 11.5, true, .35],
  luxe: [300, 2100, [4.7, 3.1, 2.1, 1.7, 1.3, 1.0, .84, .67], 2.8, 6500, .74, 9.5, true, .36],
  berline: [100, 1300, [3.6, 2.1, 1.4, 1.03, .82], 4.1, 6500, .66, 9, false, .34],
  taxi: [120, 1400, [3.6, 2.1, 1.4, 1.03, .82], 4.1, 6300, .68, 9, false, .34],
  police: [250, 1800, [4.2, 2.6, 1.7, 1.25, 1.0, .8], 3.2, 6800, .7, 10, false, .35],
  policeSUV: [330, 2300, [4.2, 2.6, 1.7, 1.25, 1.0, .8], 3.3, 6500, .9, 10, true, .41],
  suv: [180, 2200, [4.2, 2.6, 1.7, 1.25, 1.0, .8], 3.6, 6200, .95, 8.5, true, .41],
  van: [110, 2600, [4.1, 2.4, 1.5, 1.0, .78], 4.3, 5200, 1.3, 8, false, .38],
  ambulance: [170, 3500, [4.1, 2.4, 1.5, 1.0, .78], 4.1, 5200, 1.5, 8, false, .38],
  bus: [220, 12000, [5.0, 3.0, 2.0, 1.4, 1.0, .75], 5.2, 2600, 6, 6.5, false, .5],
  swat: [300, 5500, [4.5, 2.7, 1.8, 1.3, 1.0, .8], 4.3, 4800, 2, 8, true, .42],
  army: [420, 12000, [5.0, 3.1, 2.1, 1.5, 1.1, .85], 5.5, 3000, 3.5, 6.5, true, .55],
  moto: [150, 300, [2.6, 1.9, 1.5, 1.25, 1.08, .96], 3.2, 11500, .45, 10, false, .33],
  tank: [1100, 52000, [7.0, 4.2, 2.6, 1.6], 6.5, 3000, 6, 6, true, .55],
  jeep: [200, 2100, [4.0, 2.4, 1.6, 1.2, 1.0], 4.0, 5800, .95, 9, true, .42],
  milJeep: [200, 2300, [4.0, 2.4, 1.6, 1.2, 1.0], 4.0, 5800, .95, 9, true, .42],
  flameJeep: [200, 2300, [4.0, 2.4, 1.6, 1.2, 1.0], 4.0, 5800, .95, 9, true, .42],
  swatRam: [360, 3200, [4.2, 2.6, 1.7, 1.25, 1.0, .8], 3.3, 6500, .95, 10, true, .41],
  policeQuad: [60, 380, [3.0, 2.1, 1.6, 1.3, 1.1], 4.0, 8500, .6, 9, true, .3],
  policeMoto: [140, 330, [2.6, 1.9, 1.5, 1.25, 1.08, .96], 3.2, 11000, .45, 10, false, .33],
  kart: [45, 180, [3.2, 2.2, 1.6, 1.2], 4.2, 9000, .35, 10, false, .22],
  scooter: [6, 95, [2.6, 1.9], 4.0, 6000, .3, 7, false, .18],
  skate: [3, 85, [2.2], 4.0, 4000, .3, 6, false, .13]
};
const engOf = v => ENG[v.type] || ENG.berline;
// vitesse max réelle (puissance contre l'air et le roulement, ou régime max sur le dernier rapport)
function topSpeed(type) {
  const E = ENG[type]; if (!E) return null;
  const [kw, kg, gr, fd, red, cda, , , r] = E; let v = 10;
  for (let k = 0; k < 60; k++) { const need = .6 * cda * v * v * v + .013 * kg * 9.81 * v; v *= Math.cbrt(kw * 850 / need); }
  return Math.min(v, red / 60 * 2 * Math.PI * r / (gr[gr.length - 1] * fd));
}
for (const t in ENG) if (VT[t]) { VT[t].maxV = topSpeed(t); VT[t].mass = ENG[t][1] / 1300; }
function powerShape(x) { return clamp(.35 + 1.1 * x - .45 * x * x, .3, 1); }
function vehPhysics(v, inp, dt) {
  if (v.type === "sub" && typeof subPhysics === "function") return subPhysics(v, inp, dt);
  if (v.T.boat) return boatPhysics(v, inp, dt);
  if (v.T.heli) return heliPhysics(v, inp, dt);
  if (v.T.jet) return jetPhysics(v, inp, dt);
  if (v.dmg >= 1) inp = { thr: 0, steer: inp.steer, fly: false, turbo: false };          // moteur HS
  const T = v.T, tune = v.tune || 1, fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw), canFly = v.world === "sim";            // dans la simulation, TOUTES les voitures volent — on ne vole que dans la simulation
  let vf = v.vx * fx + v.vz * fz;
  const E = engOf(v), [kw, kg, gears, fd, red, cda, brk, awd, wr] = E, mu = (T.grip / 10) * (v.grip || 1) * (v.world === "real" ? 1 - WX.wet * .25 : 1), g = 9.81;
  const tb = inp.turbo && v.onGround, hb = !!inp.hand && v.onGround;
  // boîte automatique : passe les rapports selon le régime, coupure pendant le passage
  if (!v.gear) v.gear = 1; v.shiftT = Math.max(0, (v.shiftT || 0) - dt);
  const rpmOf = gi => Math.abs(vf) / (2 * Math.PI * wr) * 60 * gears[gi - 1] * fd;
  let rpm = rpmOf(v.gear);
  if (v.shiftT <= 0 && vf > 0) { if (rpm > red * .93 && v.gear < gears.length && inp.thr > 0) { v.gear++; v.shiftT = .22; } else if (rpm < red * .4 && v.gear > 1) { v.gear--; v.shiftT = .15; } }
  rpm = Math.max(900, Math.min(red * 1.02, rpmOf(v.gear))); if (inp.thr > 0 && vf < 6) rpm = Math.max(rpm, 2200 + Math.abs(vf) * 400);
  v.rpm = rpm;
  let F = 0; v.brake = false;
  const grip = mu * kg * g, trac = grip * (awd ? 1 : .55);
  if (inp.thr > 0 && v.shiftT <= 0) {
    const P = kw * 850 * tune * (tb ? (v.world === "sim" ? 1.6 : 1.25) : 1) * powerShape(rpm / red);
    F = Math.min(P / Math.max(Math.abs(vf), 2.5), trac) * inp.thr;
    if (v.gear === gears.length && rpm >= red && !tb) F = 0;                             // rupteur
  } else if (inp.thr < 0) {
    if (vf > .5) { F = -Math.min(brk, mu * g) * kg * -inp.thr; v.brake = true; }
    else if (vf > -12) F = -Math.min(kw * 850 * .35 / 3, trac) * -inp.thr;              // marche arrière
  }
  if (hb) { F -= Math.sign(vf) * Math.min(Math.abs(vf) / dt * kg, mu * g * kg * .45); v.brake = true; }
  F -= .6 * cda * vf * Math.abs(vf) + Math.sign(vf) * .013 * kg * g * (v.onGround ? 1 : 0);
  let dv = v.onGround || canFly ? F / kg : -.6 * cda * vf * Math.abs(vf) / kg;
  if (!inp.thr && !hb && Math.abs(vf) < .4 && v.onGround) dv = -vf / dt;
  v.vx += fx * dv * dt; v.vz += fz * dv * dt; vf += dv * dt;
  // direction
  const target = clamp(inp.steer, -1, 1) * .6 / (1 + Math.abs(vf) / 16);
  v.steer += clamp(target - v.steer, -2.6 * dt, 2.6 * dt);
  if (v.onGround) {
    const want = vf * Math.tan(v.steer) / (T.len * .6), lim = mu * g * (hb ? 2.2 : tb ? 1.8 : 1.3) / Math.max(4, Math.abs(vf));
    v.yawRate += (clamp(want, -lim, lim) - v.yawRate) * Math.min(1, dt * 12);
  } else v.yawRate += (clamp(inp.steer, -1, 1) * (canFly ? 1.1 : .3) - v.yawRate) * Math.min(1, dt * 3);
  v.yaw += v.yawRate * dt;
  const nfx = Math.sin(v.yaw), nfz = -Math.cos(v.yaw), nrx = Math.cos(v.yaw), nrz = Math.sin(v.yaw);
  vf = v.vx * nfx + v.vz * nfz; let vl = v.vx * nrx + v.vz * nrz;
  vl *= Math.exp(-(v.onGround ? (hb ? 1.2 : tb && v.world === "sim" ? 2.2 : mu * 10 * Math.min(1.4, 1600 / kg + .4)) : .9) * dt);
  v.drift = v.onGround && Math.abs(vl) > 4;
  v.vx = nfx * vf + nrx * vl; v.vz = nfz * vf + nrz * vl;
  // vol (réacteurs) et gravité
  v.vy += ((inp.fly && canFly) ? 21 : 0) * dt - 9.8 * dt; if (v.vy > 22) v.vy = 22;
  const px = v.x, pz = v.z;
  v.x += v.vx * dt; v.z += v.vz * dt; v.y += v.vy * dt;
  if (v.y > 650) { v.y = 650; v.vy = 0; }
  const gi = groundInfo(v.x, v.z, v.y);
  if (v.y <= gi.h) {
    if (v.vy < -9 && v === PL.veh) { v.suspV -= v.vy * .06; G.shake = Math.min(1.2, -v.vy / 25); sfx("land"); }
    v.y = gi.h;
    if (gi.ramp) { const rx = Math.sin(gi.ramp.yaw), rz = -Math.cos(gi.ramp.yaw), va = v.vx * rx + v.vz * rz; v.vy = Math.max(0, va * gi.ramp.h / gi.ramp.len); v.onRamp = gi.ramp; }
    else { v.vy = Math.max(0, v.vy); v.onRamp = null; }
    v.onGround = true;
  } else { v.onGround = v.y < gi.h + .05; if (!v.onGround && v.onRamp) { v.leftRamp = v.onRamp; v.onRamp = null; } }
  v.inWater = gi.water && v.y < .4;
  collideVehWorld(v, px, pz);
  // suspension, assiette, roulis
  v.suspV += (-v.susp * 60 - v.suspV * 9) * dt; v.susp += v.suspV * dt;
  const accF = inp.thr > 0 ? 1 : inp.thr < 0 ? -1.2 : 0;
  v.pitch += ((v.onGround ? (gi.ramp ? -Math.atan2(gi.ramp.h, gi.ramp.len) * Math.cos(angDiff(v.yaw, gi.ramp.yaw)) : -accF * .025) : clamp(v.vy * .012, -.3, .3)) - v.pitch) * Math.min(1, dt * 6);
  const rollT = T.bike ? -v.yawRate * vf * .045 : v.onGround ? -vl * .015 - v.yawRate * vf * .002 : -v.yawRate * .35;
  v.roll += (clamp(rollT, -.7, .7) - v.roll) * Math.min(1, dt * 5);
  v.speed = vf;
  v.wheel = ((v.wheel || 0) - vf * dt / ((SHAPE[v.type] || {}).r || .38)) % 6.2832;
}
function vehRadius(v) { return v.T.jet ? 3.2 : (v.T.w * .5 + v.T.len * .5) / 2 + .1; }
function collideVehWorld(v, px, pz) {
  const r = vehRadius(v);
  forBoxes(v.x, v.z, (bx, bz, bw, bd, bh) => {
    const hx = bw / 2, hz = bd / 2;
    if (v.y >= bh - .05) return;
    const inX = Math.abs(v.x - bx) < hx + .3, inZ = Math.abs(v.z - bz) < hz + .3;
    if (inX && inZ && v.y > bh - 2.6 && v.vy <= .5) { v.y = bh; v.vy = 0; v.onGround = true; return; }          // on se pose sur le toit
    const cx = clamp(v.x, bx - hx, bx + hx), cz = clamp(v.z, bz - hz, bz + hz);
    let dx = v.x - cx, dz = v.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) return;
    if (d < 1e-4) { const px2 = hx - Math.abs(v.x - bx), pz2 = hz - Math.abs(v.z - bz); if (px2 < pz2) { dx = Math.sign(v.x - bx) || 1; dz = 0; d = 0; v.x = bx + dx * (hx + r); } else { dz = Math.sign(v.z - bz) || 1; dx = 0; v.z = bz + dz * (hz + r); } }
    else { dx /= d; dz /= d; v.x += dx * (r - d); v.z += dz * (r - d); }
    const vn = v.vx * dx + v.vz * dz;
    if (vn < 0) { v.vx -= dx * vn * 1.3; v.vz -= dz * vn * 1.3; impact(v, -vn); }
  });
}
function impact(v, sp) {
  if (sp < 4) return;
  v.dmg = Math.min(1, v.dmg + sp / 120);
  if (v === PL.veh) { G.shake = Math.min(1.6, sp / 22); if (v.hitT <= 0) { sfx("bump"); v.hitT = .25; } onPlayerCrash(sp); }
}
// chocs entre véhicules (deux cercles par voiture)
function circles(v) {
  if (v.T.bike) return [[v.x, v.z, .7]];
  if (v.T.jet) { const fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw); return [[v.x + fx * 5, v.z + fz * 5, 1.8], [v.x, v.z, 2.4], [v.x - fx * 5, v.z - fz * 5, 1.8]]; }
  const fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw), o = v.T.len * .27, r = v.T.w * .55 + .12;
  return [[v.x + fx * o, v.z + fz * o, r], [v.x - fx * o, v.z - fz * o, r]];
}
function vehVsVeh(a, b) {
  if (Math.abs(a.x - b.x) > 14 || Math.abs(a.z - b.z) > 14 || Math.abs(a.y - b.y) > 2.2) return;
  const ca = circles(a), cb = circles(b);
  for (const p of ca) for (const q of cb) {
    let dx = p[0] - q[0], dz = p[1] - q[1]; const d = Math.hypot(dx, dz), rr = p[2] + q[2];
    if (d >= rr || d < 1e-4) continue;
    dx /= d; dz /= d; const pen = rr - d, ma = a.T.mass, mb = b.T.mass, ka = mb / (ma + mb), kb = ma / (ma + mb);
    a.x += dx * pen * ka; a.z += dz * pen * ka; b.x -= dx * pen * kb; b.z -= dz * pen * kb;
    const rv = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz;
    if (rv < 0) {
      const j = -1.35 * rv / (1 / ma + 1 / mb);
      a.vx += dx * j / ma; a.vz += dz * j / ma; b.vx -= dx * j / mb; b.vz -= dz * j / mb;
      const sp = -rv;
      if (sp > 3) {
        for (const v of [a, b]) if (v.ai) { v.ai.wreck = Math.max(v.ai.wreck || 0, 1.5 + sp * .08); v.honk = 1.5; }
        if (a !== PL.veh && b !== PL.veh && sp > 6) { a.dmg = Math.min(1, a.dmg + sp / 150); b.dmg = Math.min(1, b.dmg + sp / 150); }   // les deux voitures s'abîment
        if (a === PL.veh || b === PL.veh) { const o = a === PL.veh ? b : a; impact(PL.veh, sp); o.dmg = Math.min(1, o.dmg + sp / 80); if (o.type === "swatRam" && sp > 4) { PL.veh.dmg = Math.min(1, PL.veh.dmg + .12); G.shake = 1.4; PL.veh.yawRate += (Math.random() - .5) * 3; } if (o.type === "police" && sp > 6) addHeat(1, true); }
      }
    }
    return;
  }
}

/* ---------- conduite automatique ---------- */
function validNext(k, l, d) {
  const nk = k + DIRX[d], nl = l + DIRZ[d];
  if ((k >= 1 && k <= 2 && l >= 1 && l <= 2) || (nk >= 1 && nk <= 2 && nl >= 1 && nl <= 2)) return false;   // pas de circulation dans la base militaire
  if (nk < 0 || nk > 16 || nl < 0 || nl > 16) return false;
  if (d % 2 === 0 && l === 8 && Math.min(k, nk) >= 7 && Math.max(k, nk) <= 9) return false;   // pas de voitures sur la place
  if (d % 2 === 1 && k === 8 && Math.min(l, nl) >= 7 && Math.max(l, nl) <= 9) return false;
  return true;
}
function chooseDir(k, l, d, toward) {
  const opts = [d, (d + 1) % 4, (d + 3) % 4].filter(nd => validNext(k, l, nd));
  if (!opts.length) return (d + 2) % 4;
  if (toward) {                                          // la police choisit la rue qui la rapproche du joueur
    let best = opts[0], bd = 1e9;
    for (const nd of opts) { const dd = Math.hypot(LN(k + DIRX[nd]) - toward[0], LN(l + DIRZ[nd]) - toward[2]); if (dd < bd) { bd = dd; best = nd; } }
    return best;
  }
  const r = Math.random(); return opts[0] === d && r < .55 ? d : opts[(Math.random() * opts.length) | 0];
}
function aiPlaceOnRoad(v, mode) {
  // sur une rue au hasard, loin du joueur
  for (let tries = 0; tries < 40; tries++) {
    const k = (Math.random() * 17) | 0, l = (Math.random() * 17) | 0, d = (Math.random() * 4) | 0;
    if (!validNext(k, l, d)) continue;
    const s = rnd(18, 82), rx = -DIRZ[d], rz = DIRX[d];
    const x = LN(k) + DIRX[d] * s + rx * LANE, z = LN(l) + DIRZ[d] * s + rz * LANE;
    const p = playerPos(); if (G.on && Math.hypot(x - p[0], z - p[2]) < 160) continue;
    Object.assign(v, { x, z, y: 0, vx: 0, vz: 0, vy: 0, yaw: yawTo(DIRX[d], DIRZ[d]), steer: 0, yawRate: 0 });
    v.ai = { mode: mode || "traffic", dir: d, k: k + DIRX[d], l: l + DIRZ[d], next: -1, cruise: rnd(10, 14.5) * (v.type === "bus" ? .7 : v.type === "sport" || v.type === "moto" ? 1.2 : 1), wreck: 0, stuck: 0 };
    return true;
  }
  return false;
}
function aiRoad(v, dt, toward, fast) {
  const ai = v.ai; let d = ai.dir;
  let ix = LN(ai.k), iz = LN(ai.l), s = (ix - v.x) * DIRX[d] + (iz - v.z) * DIRZ[d];
  if (ai.next < 0 && s < 32) ai.next = chooseDir(ai.k, ai.l, d, toward);
  if (s < (ai.next === d ? 0 : 5.5)) { d = ai.dir = ai.next; ai.k += DIRX[d]; ai.l += DIRZ[d]; ai.next = -1; ix = LN(ai.k); iz = LN(ai.l); s = (ix - v.x) * DIRX[d] + (iz - v.z) * DIRZ[d]; }
  const dx = DIRX[d], dz = DIRZ[d], rx = -dz, rz = dx, p0x = LN(ai.k) + rx * LANE, p0z = LN(ai.l) + rz * LANE;
  const sp = Math.hypot(v.vx, v.vz), a = (v.x - p0x) * dx + (v.z - p0z) * dz, look = 7 + sp * .45;
  const cx = p0x + dx * (a + look), cz = p0z + dz * (a + look);
  const steer = clamp(angDiff(yawTo(cx - v.x, cz - v.z), v.yaw) * 2.4, -1, 1);
  let tgt = fast ? v.T.maxV * .9 : ai.cruise;
  if (!fast) {
    if (s > 9 && s < 34) { const st = lightState(ai.k, ai.l, d % 2 === 0 ? 0 : 1, G.t); if (st === 2 || (st === 1 && s > 20)) tgt = Math.min(tgt, Math.max(0, (s - 13.5) * .7)); }
    if (ai.next >= 0 && ai.next !== d && s < 26) tgt = Math.min(tgt, 6.5);
  } else if (ai.next >= 0 && ai.next !== d && s < 30) tgt = Math.min(tgt, 13);
  return { steer, tgt, sp };
}
// obstacle devant : voitures (on ignore celles qui croisent après une attente, et celles d'en face sauf si très proches), passants, joueur
function obstacleAhead(v, tgt, range = 24) {
  const fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw), cs = Math.cos(v.yaw), sn = Math.sin(v.yaw), creep = (v.ai.blocked || 0) > 3.5;
  let blocked = false;
  const test = (x, z, w, oyaw) => {
    const rx = x - v.x, rz = z - v.z, ah = rx * fx + rz * fz; if (ah <= 0 || ah > range) return;
    if (Math.abs(rx * cs + rz * sn) >= w) return;
    if (oyaw !== undefined) { const dh = Math.abs(angDiff(oyaw, v.yaw)); if (dh > 2.3 && ah > 7.5) return; if (dh > .7 && dh <= 2.3 && creep) return; }
    tgt = Math.min(tgt, Math.max(0, (ah - 7) * .75)); blocked = true;
  };
  for (const o of VEHS) if (o !== v && o.world === "real" && Math.abs(o.x - v.x) < range && Math.abs(o.z - v.z) < range) test(o.x, o.z, 2.4, o.yaw);
  const p = playerPos(); if (PL.mode === "foot" && G.world === "real") test(p[0], p[2], 2);
  for (const n of NPCS) if ((n.mode === "cross" || n.mode === "flee") && Math.abs(n.x - v.x) < range && Math.abs(n.z - v.z) < range) test(n.x, n.z, 2.2);
  return { tgt, blocked };
}
// remet une voiture sur la bonne file après un choc
function aiResnap(v) {
  const ai = v.ai, fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw);
  let d = 0, best = -2; for (let k = 0; k < 4; k++) { const dd = DIRX[k] * fx + DIRZ[k] * fz; if (dd > best) { best = dd; d = k; } }
  const gx = (v.x + 800) / 100, gz = (v.z + 800) / 100;
  let k = Math.round(gx), l = Math.round(gz);
  if (d === 0) k = Math.floor(gx) + 1; else if (d === 2) k = Math.ceil(gx) - 1; else if (d === 1) l = Math.floor(gz) + 1; else l = Math.ceil(gz) - 1;
  if (k < 0 || k > 16 || l < 0 || l > 16 || !validNext(k - DIRX[d], l - DIRZ[d], d)) { if (!nearCam(v, 140)) aiPlaceOnRoad(v, ai.mode); return; }
  Object.assign(ai, { dir: d, k, l, next: -1 });
}
function nearCam(v, r) { const e = G.cam ? G.cam.eye : playerPos(); return Math.hypot(v.x - e[0], v.z - e[2]) < r; }
function aiControl(v, dt) {
  const ai = v.ai, p = ai.mode === "hunt" && ai.hunt ? [ai.hunt.x, 0, ai.hunt.z] : playerPos();       // « hunt » : la police chasse un braqueur
  if (ai.wreck > 0) { ai.wreck -= dt; if (ai.wreck <= 0 && ai.mode === "traffic") aiResnap(v); return { thr: 0, steer: 0 }; }
  if (ai.back > 0) { ai.back -= dt; return { thr: -.8, steer: ai.backSteer || 0 }; }   // manœuvre pour se dégager
  let steer, tgt, sp, blocked = false;
  if (ai.mode === "chase" || ai.mode === "hunt") {
    const dist = Math.hypot(p[0] - v.x, p[2] - v.z);
    v.siren = true;
    // point de la rue la plus proche du joueur (pour ne pas foncer dans les immeubles)
    const kx = Math.round((p[0] + 800) / 100), lz = Math.round((p[2] + 800) / 100), ex = Math.abs(p[0] - LN(kx)), ez = Math.abs(p[2] - LN(lz));
    const rp = ex < ez ? [LN(kx), p[2]] : [p[0], LN(lz)], same = ex < ez ? Math.abs(v.x - rp[0]) < 9 : Math.abs(v.z - rp[1]) < 9;
    if ((dist < (v.type === "swatRam" ? 70 : 28) || (same && Math.hypot(rp[0] - v.x, rp[1] - v.z) < 170)) && clearLine(v.x, v.z, p[0], p[2])) {   // fonce sur le joueur (sans viser à travers un immeuble)
      const pv = PL.mode === "car" && PL.veh ? [PL.veh.vx, PL.veh.vz] : [0, 0], dd = dist < 28 ? [p[0], p[2]] : rp, lead = v.id % 3 === 0 && GS.wanted >= 2 ? 1.7 : .6, tx = dd[0] + pv[0] * lead, tz = dd[1] + pv[1] * lead;
      steer = clamp(angDiff(yawTo(tx - v.x, tz - v.z), v.yaw) * 2.6, -1, 1);
      sp = Math.hypot(v.vx, v.vz); tgt = v.type === "swatRam" ? v.T.maxV : dist < 9 ? 0 : dist < 30 ? dist * .9 : v.T.maxV;
    } else ({ steer, tgt, sp } = aiRoad(v, dt, [rp[0], 0, rp[1]], true));
  } else if (ai.mode === "race") return raceControl(v, dt);
  else { ({ steer, tgt, sp } = aiRoad(v, dt, null, false)); const ob = obstacleAhead(v, tgt); tgt = ob.tgt; blocked = ob.blocked; }
  const vf = v.vx * Math.sin(v.yaw) - v.vz * Math.cos(v.yaw);
  // coincé contre un mur ou une autre voiture : on recule en braquant, puis on repart
  if (tgt > 3 && sp < .6) ai.stuck = (ai.stuck || 0) + dt; else ai.stuck = Math.max(0, (ai.stuck || 0) - dt);
  if (blocked && sp < .5) ai.blocked = (ai.blocked || 0) + dt; else ai.blocked = Math.max(0, (ai.blocked || 0) - dt * 2);
  if (ai.stuck > (ai.mode === "chase" ? 1.2 : 2.5) || ai.blocked > 11) {
    if (ai.mode === "traffic" && !nearCam(v, 150)) { aiPlaceOnRoad(v); ai.stuck = ai.blocked = 0; }
    else { ai.back = 1.3; ai.backSteer = -Math.sign(steer || 1); ai.stuck = 0; ai.blocked = 4; if (ai.mode === "traffic") ai.next = -1; }
  }
  return { thr: clamp((tgt - vf) * .45, -1, 1), steer, turbo: false };
}

/* ---------- dessin ---------- */
const DARK = [.05, .05, .055], TRIM = [.07, .07, .08], CHROME = [.8, .8, .82];
// silhouette de chaque modèle : ligne de caisse (yb), toit (H), et positions (en fraction de la longueur) du pare-brise et de la lunette
const SHAPE = {
  berline: { yb: .84, pb: -.19, rf: -.03, rr: .2, lu: .32, r: .34 }, taxi: { yb: .84, pb: -.19, rf: -.03, rr: .2, lu: .32, r: .34 },
  police: { yb: .84, pb: -.19, rf: -.03, rr: .2, lu: .32, r: .35 }, policeSUV: { yb: .98, pb: -.23, rf: -.12, rr: .4, lu: .46, r: .41 }, luxe: { yb: .86, pb: -.16, rf: 0, rr: .25, lu: .35, r: .36 },
  sport: { yb: .74, pb: -.13, rf: .05, rr: .2, lu: .38, r: .34 }, interceptor: { yb: .76, pb: -.14, rf: .04, rr: .2, lu: .37, r: .35 },
  super: { yb: .66, pb: -.07, rf: .08, rr: .2, lu: .42, r: .35 }, suv: { yb: .98, pb: -.23, rf: -.12, rr: .4, lu: .46, r: .41 }
};
// roue ronde : pneu, jante chromée, rayons qui tournent, roues avant qui braquent
function wheel(F, x, z, r, yaw, spin, wide) {
  const A = [Math.cos(yaw), 0, Math.sin(yaw)], ax = [F.a[0] * A[0] + F.c[0] * A[2], F.a[1] * A[0] + F.c[1] * A[2], F.a[2] * A[0] + F.c[2] * A[2]], c = fPt(F, x, r, z);
  const P = k => [c[0] + ax[0] * k, c[1] + ax[1] * k, c[2] + ax[2] * k];
  pCyl(P(-wide / 2), P(wide / 2), r * 2, [.035, .035, .04]);
  pCyl(P(-wide / 2 - .012), P(wide / 2 + .012), r * 1.25, [.72, .72, .75], -11);
  const o = x > 0 ? .02 : -.02;
  for (const k of [0, 1.047, 2.094]) pLX(F, x + o, r, z, yaw, spin + k, wide + .03, r * 1.15, .07, .45, .45, .48, -11);
}
function drawVehicle(v, lod = 0) {
  if (lod === true) lod = 2;
  const T = v.T, F = mkF(v.x, v.y + v.susp, v.z, v.yaw, v.pitch, v.roll), L = T.len, Wd = T.w, Hh = T.h;
  const hl = .35 + ENV.night * 1.6, d = 1 - v.dmg * .3, pc = [v.paint[0] * d, v.paint[1] * d, v.paint[2] * d], PE = -10;
  const rev = v.speed < -.5;
  if (lod >= 2) { pL(F, 0, .55, 0, Wd, .62, L, pc[0], pc[1], pc[2], PE); pL(F, 0, Hh * .8, L * .05, Wd * .86, Hh * .35, L * .45, .06, .07, .08); return; }
  if ((v.type === "scooter" || v.type === "skate") && typeof drawRideable === "function") { drawRideable(v, F, pc); return; }
  if (v.type === "kart" && typeof drawKart === "function") { drawKart(v, F, pc); return; }
  if (T.bike) { drawBike(v, F, pc, hl, lod); return; }
  if (v.type === "sub" && typeof drawSub === "function") { drawSub(v, F, pc); return; }
  if (T.boat) { drawBoat(v, F, pc); return; }
  if (v.type === "milJeep" || v.type === "flameJeep") { drawMilJeep(v, F, pc, lod); return; }
  if (v.type === "swatRam") { drawRam(v, F, pc, lod); return; }
  if (v.type === "policeQuad") { drawQuad(v, F, pc, hl); return; }
  if (v.type === "gunboat") { drawGunboat(v, F, pc); return; }
  if (T.tank) { drawTank(v, F, pc); return; }
  if (T.jet) { drawJet(v, F, pc); return; }
  if (v.type === "army") { drawArmy(v, F, pc); return; }
  if (v.type === "swat") { drawSwat(v, F, pc, hl, lod); return; }
  if (T.heli) { drawHeli(v, F, pc); return; }
  if (v.type === "ambulance") { drawVan(v, F, pc, hl, lod); const b = Math.floor(G.t * 6) % 2 === 0, on = v.siren;
    for (const s of [-1, 1]) pL(F, s * (Wd / 2 + .02), 1.35, L * .12, .01, .25, L * .6, .85, .1, .1); pL(F, -.4, 2.62, -L * .3, .5, .14, .25, 1, .1, .1, on && b ? 2.5 : .1); pL(F, .4, 2.62, -L * .3, .5, .14, .25, .15, .3, 1, on && !b ? 2.5 : .1);
    for (const s of [-1, 1]) { pL(F, s * (Wd / 2 + .02), 1.9, L * .15, .01, .8, .25, .85, .1, .1); pL(F, s * (Wd / 2 + .02), 1.9, L * .15, .01, .25, .8, .85, .1, .1); } return; }
  if (v.type === "bus") { drawBus(v, F, pc, hl, lod); return; }
  if (v.type === "van") { drawVan(v, F, pc, hl, lod); return; }
  const sh = SHAPE[v.type] || SHAPE.berline, r = sh.r, yb = sh.yb, y0 = .26, zf = -L * .31, zr = L * .31, gap = r * 1.05;
  const pb = L * sh.pb, rf = L * sh.rf, rr = L * sh.rr, lu = L * sh.lu, cabZ = (rf + rr) / 2;
  if (lod === 1) {
    pL(F, 0, (y0 + yb) / 2, 0, Wd, yb - y0, L, pc[0], pc[1], pc[2], PE);
    pL(F, 0, (yb + Hh) / 2, cabZ, Wd * .86, Hh - yb, rr - rf + .5, .06, .07, .08, -1); pL(F, 0, Hh - .03, cabZ, Wd * .85, .07, rr - rf, pc[0], pc[1], pc[2], PE);
    for (const z of [zf, zr]) for (const s of [-1, 1]) pLC(F, s * (Wd / 2 - .12), r, z, .26, r * 2, r * 2, DARK);
    for (const s of [-1, 1]) { pL(F, s * Wd * .34, .66, -L / 2 - .01, Wd * .2, .11, .04, 1, .97, .9, hl); pL(F, s * Wd * .36, .7, L / 2 + .01, Wd * .2, .1, .04, 1, .05, .07, v.brake ? 2.4 : .6); }
    return;
  }
  // caisse avec passages de roues
  const seg = (z0, z1) => pL(F, 0, (y0 + yb) / 2, (z0 + z1) / 2, Wd, yb - y0, z1 - z0, pc[0], pc[1], pc[2], PE);
  seg(-L / 2 + .12, zf - gap); seg(zf + gap, zr - gap); seg(zr + gap, L / 2 - .12);
  if (yb > r * 2 + .1) pL(F, 0, (r * 2 + .06 + yb) / 2, 0, Wd, yb - r * 2 - .06, L - .24, pc[0], pc[1], pc[2], PE);
  pLC(F, 0, (y0 + r * 2) / 2 + .02, 0, Wd * .9, r * 2 - y0, L - .5, DARK);                       // intérieur des passages de roues
  // capot, coffre, toit
  const hoodRun = pb - (-L / 2 + .12), hoodDrop = v.type === "super" ? .1 : .05;
  pLX(F, 0, yb + .01 - hoodDrop / 2, (-L / 2 + .12 + pb) / 2, 0, -Math.atan2(hoodDrop, hoodRun), Wd * .97, .05, hoodRun, pc[0], pc[1], pc[2], PE);
  pL(F, 0, yb + .01, (lu + L / 2 - .12) / 2, Wd * .97, .05, L / 2 - .12 - lu, pc[0], pc[1], pc[2], PE);
  pL(F, 0, Hh - .03, cabZ, Wd * .85, .07, rr - rf + .06, pc[0], pc[1], pc[2], PE);
  // vitres : côtés, pare-brise, lunette, montants
  pL(F, 0, (yb + Hh) / 2 - .03, cabZ, Wd * .86, Hh - yb - .08, rr - rf + .25, .06, .07, .09, -1);
  const slant = (za, ya, zb, yb2, sx, col, e) => { const dz = zb - za, dy = yb2 - ya; pLX(F, sx.x || 0, (ya + yb2) / 2, (za + zb) / 2, 0, -Math.atan2(dy, dz), sx.w, .05, Math.hypot(dz, dy), col[0], col[1], col[2], e); };
  slant(pb, yb, rf, Hh - .04, { w: Wd * .84 }, [.06, .07, .09], -1);
  slant(rr, Hh - .04, lu, yb, { w: Wd * .84 }, [.06, .07, .09], -1);
  for (const s of [-1, 1]) {
    slant(pb, yb, rf, Hh - .04, { x: s * Wd * .43, w: .08 }, pc, PE); slant(rr, Hh - .04, lu, yb, { x: s * Wd * .43, w: .08 }, pc, PE);
    pL(F, s * Wd * .435, (yb + Hh) / 2, cabZ - (rr - rf) * .12, .08, Hh - yb, .12, TRIM[0], TRIM[1], TRIM[2]);
  }
  // avant / arrière
  for (const e of [-1, 1]) pLC(F, 0, .36, e * (L / 2 - .07), Wd * 1.02, .26, .16, TRIM);
  pLC(F, 0, .6, -L / 2 - .005, Wd * .46, .17, .03, [.02, .02, .02]); pL(F, 0, .64, -L / 2 - .02, Wd * .46, .025, .02, CHROME[0], CHROME[1], CHROME[2], -11);
  pL(F, 0, .42, -L / 2 - .03, .52, .12, .02, .95, .95, .92); pL(F, 0, .56, L / 2 + .02, .52, .12, .02, .95, .95, .92);
  for (const s of [-1, 1]) {
    pL(F, s * Wd * .34, .67, -L / 2 - .01, Wd * .21, .11, .04, 1, .97, .9, hl);
    pL(F, s * Wd * .36, .7, L / 2 + .01, Wd * .21, .1, .04, 1, .05, .07, v.brake ? 2.4 : .6);
    if (rev) pL(F, s * Wd * .2, .7, L / 2 + .015, .1, .06, .03, 1, 1, 1, 1.6);
    pL(F, s * (Wd / 2 + .09), yb + .1, pb + .28, .14, .1, .2, pc[0], pc[1], pc[2], PE);
    pL(F, s * (Wd / 2 + .004), (y0 + yb) / 2 + .03, pb + .1, .012, yb - y0 - .12, .02, .02, .02, .02);
    pL(F, s * (Wd / 2 + .004), (y0 + yb) / 2 + .03, cabZ, .012, yb - y0 - .12, .02, .02, .02, .02);
    pL(F, s * (Wd / 2 + .012), yb - .1, cabZ - .45, .02, .04, .16, CHROME[0], CHROME[1], CHROME[2], -11);
    pL(F, s * (Wd / 2 + .012), yb - .1, cabZ + .45, .02, .04, .16, CHROME[0], CHROME[1], CHROME[2], -11);
  }
  pL(F, Wd * .3, .27, L / 2 + .03, .1, .1, .12, .3, .3, .32, -11);
  // roues (les roues avant braquent, toutes tournent)
  const spin = v.wheel || 0;
  for (const s of [-1, 1]) { wheel(F, s * (Wd / 2 - .13), zf, r, v.steer * 1.2, spin, .26); wheel(F, s * (Wd / 2 - .13), zr, r, 0, spin, .26); }
  // détails selon le modèle
  if (v.type === "police" || v.type === "policeSUV") { const b = Math.floor(G.t * 6) % 2 === 0, on = v.siren;
    pL(F, 0, (y0 + yb) / 2 + .02, cabZ, Wd + .012, yb - y0 - .1, rr - rf + .7, .03, .03, .035, PE);
    pLC(F, 0, Hh + .03, cabZ, 1.2, .05, .3, TRIM); pL(F, -.32, Hh + .1, cabZ, .55, .12, .24, 1, .1, .12, on && b ? 2.5 : .1); pL(F, .32, Hh + .1, cabZ, .55, .12, .24, .15, .3, 1, on && !b ? 2.5 : .1);
    pLC(F, 0, .48, -L / 2 - .12, Wd * .7, .3, .08, TRIM); }
  if (v.type === "taxi") { pL(F, 0, Hh + .12, cabZ, .7, .2, .3, 1, .85, .2, .9); for (let k = 0; k < 8; k++) for (const s of [-1, 1]) pL(F, s * (Wd / 2 + .006), yb - .14, cabZ - .9 + k * .25, .01, .08, .12, k % 2 ? 1 : .05, k % 2 ? 1 : .05, k % 2 ? 1 : .05); }
  if (v.type === "super" || v.type === "sport" || v.type === "interceptor") {
    for (const s of [-1, 1]) pLC(F, s * (Wd / 2 - .02), y0 + .04, 0, .05, .1, L * .5, TRIM);
    if (v.type !== "sport") { pLC(F, 0, yb + .28, L / 2 - .22, Wd * .92, .05, .38, TRIM); for (const s of [-1, 1]) pLC(F, s * .6, yb + .14, L / 2 - .22, .06, .26, .1, TRIM); }
  }
  if (v.type === "suv") for (const s of [-1, 1]) pL(F, s * Wd * .38, Hh + .04, cabZ, .05, .05, rr - rf, CHROME[0], CHROME[1], CHROME[2], -11);
  if (v.type === "luxe") { pL(F, 0, .66, -L / 2 - .025, Wd * .5, .2, .02, CHROME[0], CHROME[1], CHROME[2], -11); for (const s of [-1, 1]) pL(F, s * (Wd / 2 + .006), yb - .02, 0, .012, .03, L * .8, CHROME[0], CHROME[1], CHROME[2], -11); }
  if (v.type === "interceptor") pL(F, 0, yb - .04, 0, Wd + .03, .04, L * .9, 0, .9, 1, .8);
  if (v.neon) pL(F, 0, .1, 0, Wd * .92, .03, L * .86, v.neon[0], v.neon[1], v.neon[2], 1.6);
  const drv = v.driver || (v === PL.veh && G.view !== 0 ? GS.look : null);
  if (drv) { pLC(F, -Wd * .22, Hh - .42, cabZ + .1, .22, .25, .22, drv.skin); pLC(F, -Wd * .22, Hh - .29, cabZ + .12, .23, .06, .24, drv.hair || DARK); pLC(F, -Wd * .22, Hh - .75, cabZ + .15, .42, .35, .25, drv.shirt || DARK); }
}
function drawVan(v, F, pc, hl, lod) {
  const L = v.T.len, Wd = v.T.w, r = .38, zf = -L * .32, zr = L * .3, PE = -10;
  pL(F, 0, .66, -L * .38, Wd, .72, L * .24, pc[0], pc[1], pc[2], PE);
  pLC(F, 0, 1.5, L * .12, Wd, 2.0, L * .76, [.93, .93, .94]);
  pL(F, 0, 1.4, -L * .3, Wd * .98, .7, L * .14, .06, .07, .09, -1); pLC(F, 0, 1.9, -L * .29, Wd * .98, .3, L * .16, pc);
  pL(F, 0, 1.45, -L * .38 + .02, Wd * .9, .55, .04, .06, .07, .09, -1);
  if (lod === 1) { for (const z of [zf, zr]) for (const s of [-1, 1]) pLC(F, s * (Wd / 2 - .12), r, z, .26, r * 2, r * 2, DARK); return; }
  for (const s of [-1, 1]) { wheel(F, s * (Wd / 2 - .13), zf, r, v.steer * 1.2, v.wheel || 0, .28); wheel(F, s * (Wd / 2 - .13), zr, r, 0, v.wheel || 0, .28);
    pL(F, s * Wd * .36, .78, -L / 2 - .01, Wd * .2, .14, .04, 1, .97, .9, hl); pL(F, s * Wd * .42, 1.0, L / 2 + .01, .14, .3, .04, 1, .05, .07, v.brake ? 2.4 : .6);
    pL(F, s * (Wd / 2 + .1), 1.55, -L * .36, .1, .25, .14, .05, .05, .05); pL(F, s * (Wd / 2 + .01), 1.35, L * .12, .01, .5, L * .6, pc[0], pc[1], pc[2], PE); }
  for (const e of [-1, 1]) pLC(F, 0, .38, e * (L / 2 - .06), Wd * 1.02, .26, .14, TRIM);
  pL(F, 0, .42, -L / 2 - .03, .52, .12, .02, .95, .95, .92);
}
function drawBus(v, F, pc, hl, lod) {
  const L = v.T.len, Wd = v.T.w, PE = -10;
  pL(F, 0, 1.0, 0, Wd, 1.3, L, pc[0], pc[1], pc[2], PE); pL(F, 0, 3.0, 0, Wd, .35, L, pc[0], pc[1], pc[2], PE);
  pL(F, 0, 2.15, 0, Wd + .01, 1.3, L - .3, .06, .08, .1, -1);
  if (lod === 0) for (let k = 0; k < 8; k++) for (const s of [-1, 1]) pL(F, s * (Wd / 2 + .02), 2.15, -L / 2 + 1 + k * (L - 2) / 7, .02, 1.3, .1, pc[0], pc[1], pc[2], PE);
  pL(F, 0, 2.0, -L / 2 - .01, Wd * .92, 1.7, .05, .06, .08, .1, -1); pL(F, 0, 2.95, -L / 2 - .03, 1.6, .25, .05, 1, .6, .1, 1);
  pLC(F, 0, .45, 0, Wd * 1.01, .3, L, [.9, .9, .9]);
  for (const z of [-L * .32, L * .28]) for (const s of [-1, 1]) lod === 0 ? wheel(F, s * (Wd / 2 - .16), z, .5, z < 0 ? v.steer : 0, v.wheel || 0, .32) : pLC(F, s * (Wd / 2 - .16), .5, z, .32, 1, 1, DARK);
  for (const s of [-1, 1]) { pL(F, s * Wd * .35, .9, -L / 2 - .02, .3, .2, .05, 1, .97, .9, hl); pL(F, s * Wd * .35, .9, L / 2 + .02, .25, .25, .05, 1, .1, .1, v.brake ? 2 : .6); }
  pL(F, Wd / 2 + .02, 1.6, -L * .38, .02, 2.2, 1.2, .06, .08, .1, -1);
}
function drawBike(v, F, pc, hl, lod) {
  const sp = v.wheel || 0;
  if (lod === 0) { for (const z of [-.75, .75]) { for (const k of [0, .785]) pLX(F, 0, .33, z, z < 0 ? v.steer : 0, sp + k, .14, .66, .66, .035, .035, .04); pLX(F, 0, .33, z, z < 0 ? v.steer : 0, sp, .15, .36, .36, .7, .7, .72, -11); } }
  else for (const z of [-.75, .75]) pLC(F, 0, .33, z, .14, .66, .66, DARK);
  pL(F, 0, .78, -.15, .34, .3, .75, pc[0], pc[1], pc[2], -10); pLC(F, 0, .9, .35, .3, .1, .7, DARK); pLC(F, 0, .55, .05, .26, .3, .6, [.2, .2, .22]);
  pL(F, .18, .42, .55, .1, .1, .7, .7, .7, .72, -11); pL(F, 0, .8, -.92, .22, .14, .1, 1, .97, .9, hl); pL(F, 0, .86, 1.08, .16, .08, .05, 1, .05, .07, v.brake ? 2.4 : .6);
  pSegC(fPt(F, 0, .42, -.75), fPt(F, 0, 1.0, -.5), .07, CHROME); pL(F, 0, 1.06, -.48, .72, .05, .05, .1, .1, .1);
  if (v.driver || v === PL.veh) drawRider(v, F);
  if (v.passenger && lod === 0) drawPassenger(v, F);
}
function drawRider(v, F) {
  const lk = v.driver || GS.look, top = lk.jacket || lk.shirt;
  pSegC(fPt(F, 0, .98, .25), fPt(F, 0, 1.45, -.02), .4, top);
  pLC(F, 0, 1.64, -.1, .28, .3, .3, lk.hat || [.1, .1, .12]); pL(F, 0, 1.62, -.25, .22, .1, .02, .05, .05, .06, -1);
  for (const s of [-1, 1]) { pSegC(fPt(F, s * .2, 1.38, -.02), fPt(F, s * .34, 1.06, -.45), .11, top); pSegC(fPt(F, s * .16, .92, .25), fPt(F, s * .22, .8, -.2), .15, lk.pants); pSegC(fPt(F, s * .22, .8, -.2), fPt(F, s * .22, .38, -.05), .13, lk.pants); }
}

/* ---------- la circulation néon de la simulation (décor volant) ---------- */
const SIMTRAF = [];
function initSimTraffic() {
  SIMTRAF.length = 0; const r = mulberry32(5);
  for (let i = 0; i < 90; i++) SIMTRAF.push({ axis: r() < .5 ? 0 : 1, line: (r() * 16) | 0, off: (r() - .5) * 18, alt: 12 + Math.pow(r(), 1.6) * 150, s: r() * SIM.TS, v: (22 + r() * 40) * (r() < .5 ? 1 : -1),
    col: [[0, .9, 1], [1, .2, .85], [1, .85, .3], [.5, .3, 1]][(r() * 4) | 0], bump: 0 });
}
function simTraffic(dt, draw) {
  const p = playerPos(), wrap = d => d - SIM.TS * Math.round(d / SIM.TS);
  for (const c of SIMTRAF) {
    c.s = (c.s + c.v * dt) % SIM.TS; if (c.s < 0) c.s += SIM.TS;
    const lx = c.axis ? c.line * SIM.P + c.off : c.s, lz = c.axis ? c.s : c.line * SIM.P + c.off;
    const x = p[0] + wrap(lx - p[0]), z = p[2] + wrap(lz - p[2]);
    if (Math.abs(x - p[0]) > 700 || Math.abs(z - p[2]) > 700 || z > -50) continue;
    const yaw = c.axis ? (c.v > 0 ? Math.PI : 0) : (c.v > 0 ? Math.PI / 2 : -Math.PI / 2);
    c.bump = Math.max(0, c.bump - dt);
    if (PL.mode === "car" && Math.abs(x - p[0]) < 2.6 && Math.abs(z - p[2]) < 3.4 && Math.abs(c.alt - p[1]) < 2 && c.bump <= 0) {
      c.bump = 1; const v = PL.veh, sp = Math.hypot(v.vx, v.vz); v.vx *= -.3; v.vz *= -.3; G.shake = Math.min(1.4, sp / 20); sfx("bump");
    }
    if (!draw) continue;
    const F = mkF(x, c.alt + Math.sin(G.t * 2 + c.s) * .4 + c.bump * .3, z, yaw, 0, c.bump * .2);
    pLC(F, 0, .5, 0, 1.9, .56, 4.5, [.05, .02, .1]); pL(F, 0, 1.05, .2, 1.6, .5, 2.2, .07, .09, .11, -1);
    pL(F, 0, .76, 0, 1.93, .05, 4.2, c.col[0], c.col[1], c.col[2], .8); pL(F, 0, .17, 0, 1.6, .04, 3.8, c.col[0], c.col[1], c.col[2], 1.2);
    for (const s of [-1, 1]) { pL(F, s * .62, .62, -2.27, .42, .14, .05, 1, .97, .9, 1.6); pL(F, s * .62, .66, 2.27, .46, .12, .05, 1, .08, .12, 1.3); }
  }
}
