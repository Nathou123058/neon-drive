"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · les gens
   Le joueur à pied (marcher, courir, sauter, nager, parachute), les
   passants (trottoirs, passages piétons, fuite, chute, discussion) et les
   combattants de la simulation.
   ===================================================================== */
const SKINS = [[.96, .8, .67], [.88, .68, .52], [.72, .52, .38], [.53, .37, .25], [.37, .26, .18]];
const SHIRTS = [[.85, .15, .15], [.15, .35, .8], [.95, .95, .95], [.1, .1, .12], [.2, .6, .3], [.95, .75, .15], [.55, .2, .6], [.95, .45, .6], [.4, .45, .5], [.1, .55, .6]];
const PANTS = [[.12, .15, .3], [.08, .08, .1], [.4, .35, .3], [.25, .25, .28], [.55, .5, .4], [.2, .3, .5]];
const HAIRS = [[.08, .06, .05], [.35, .22, .12], [.8, .65, .35], [.15, .15, .15], [.6, .3, .15], [.75, .75, .75]];
const SHOES = [[.92, .92, .92], [.06, .06, .06], [.4, .25, .15], [.8, .15, .15], [.2, .3, .6]];
const JACKETS = [[.12, .12, .14], [.35, .25, .15], [.2, .25, .35], [.45, .45, .42], [.5, .1, .1]];
function randLook(r = Math.random) {
  const pk = a => a[(r() * a.length) | 0], fem = r() < .45, tops = ["tee", "tee", "shirt", "jacket", "hoodie"];
  const top = fem && r() < .28 ? "dress" : pk(tops);
  return { fem, skin: pk(SKINS), shirt: pk(SHIRTS), pants: pk(PANTS), hair: pk(HAIRS), shoes: pk(SHOES), top, jacket: top === "jacket" ? pk(JACKETS) : null,
    hairStyle: fem ? pk(["long", "long", "bun", "short", "curly"]) : pk(["short", "short", "short", "bald", "curly"]), beard: !fem && r() < .25,
    hat: r() < .12 ? pk(SHIRTS) : null, h: (fem ? .9 : .96) + r() * .12, wide: (fem ? .88 : .95) + r() * .2, long: false };
}

/* ---------- dessin d'une personne : formes arrondies, visage, cheveux (3 niveaux de détail) ---------- */
const IRIS = [[.25, .16, .08], [.18, .3, .45], [.2, .35, .2], [.1, .07, .05]];
function drawHuman(x, y, z, yaw, lk, ph, amp, pose, pitch = 0, roll = 0, far = 0, extra = null) {
  if (far === true) far = 2;
  const s = lk.h || 1, wd = lk.wide || 1, top = lk.top || "tee", fem = !!lk.fem, dress = top === "dress";
  const shirt = lk.shirt, pants = lk.pants, shoes = lk.shoes || [.15, .15, .15], hair = lk.hair, skin = lk.skin;
  const sleeve = lk.jacket || (top === "hoodie" || top === "shirt" ? shirt : null);
  let bob = pose === "walk" ? Math.abs(Math.sin(ph)) * amp * .045 : pose === "dance" ? Math.abs(Math.sin(ph * 2)) * .09 : 0;
  if (pose === "dance") roll += Math.sin(ph) * .08;
  const F = mkF(x, y + bob, z, yaw, pitch, roll);
  const hipY = (pose === "sit" ? .5 : .93) * s, twist = pose === "walk" ? Math.sin(ph) * amp * .12 : 0;
  const T = mkF(x, y + bob, z, yaw + twist, pitch, roll), hy = hipY + .84 * s;
  if (far >= 2) {
    pLS(F, 0, hipY * .55, 0, .3 * wd, hipY * 1.1, .22, dress ? shirt : pants);
    pLS(F, 0, hipY + .32 * s, 0, .44 * wd, .62 * s, .26, lk.jacket || shirt); pLS(F, 0, hy, 0, .22, .26, .23, hair || skin); return;
  }
  const fwd = [-F.c[0], -F.c[1], -F.c[2]];
  // jambes, genoux, chaussures
  for (const side of [-1, 1]) {
    const phi = ph + (side < 0 ? Math.PI : 0);
    let a = Math.sin(phi) * amp * .75, bend = Math.max(0, -Math.cos(phi)) * amp * 1.1;
    if (pose === "sit") { a = 1.45; bend = 1.5; }
    else if (pose === "para") { a = .3 + Math.sin(G.t * 2 + side) * .15; bend = .4; }
    else if (pose === "swim") { a = Math.sin(G.t * 6 + side * 1.6) * .4; bend = .2; }
    else if (pose === "dance") { a = Math.sin(ph * 2 + side) * .25; bend = Math.max(0, Math.sin(ph * 2)) * .5; }
    else if (pose === "limp") { a = side * .25; bend = .1; }
    else if (pose === "aim" || pose === "aim2") { a = side * .12; bend = .15; }
    const hx = side * .1 * wd, hip = fPt(F, hx, hipY, 0);
    const knee = fPt(F, hx, hipY - .45 * s * Math.cos(a), -.45 * s * Math.sin(a)), kb = a - bend;
    const ank = fPt(F, hx, hipY - .45 * s * Math.cos(a) - .43 * s * Math.cos(kb), -.45 * s * Math.sin(a) - .43 * s * Math.sin(kb));
    if (far === 1) { pCyl(hip, ank, .16, dress ? skin : pants); continue; }
    pCyl(hip, knee, fem ? .17 : .18, dress ? skin : pants); pSph(knee[0], knee[1], knee[2], yaw, .14, .14, .14, dress ? skin : pants);
    const mid = [(knee[0] * .6 + ank[0] * .4), (knee[1] * .6 + ank[1] * .4), (knee[2] * .6 + ank[2] * .4)];
    pCyl(knee, ank, .115, dress ? skin : pants); pSph(mid[0], mid[1], mid[2], yaw, .13, .22, .13, dress ? skin : pants);
    pSph(ank[0] + fwd[0] * .07, ank[1] - .035, ank[2] + fwd[2] * .07, yaw, .12, .1, .28, shoes);
  }
  // bassin / jupe, ceinture
  if (dress) { pLS(F, 0, hipY - .12, 0, .48 * wd, .52, .36, shirt); }
  else { pLS(F, 0, hipY + .03, 0, .37 * wd, .27, .24, pants); if (far === 0) pLS(F, 0, hipY + .12, 0, .355 * wd, .05, .232, [.12, .09, .07]); }
  // torse arrondi : ventre, poitrine, épaules
  if (far === 1) pLS(T, 0, hipY + .4 * s, 0, .44 * wd, .62 * s, .25, lk.jacket || shirt);
  else {
    pLS(T, 0, hipY + .3 * s, 0, (fem ? .34 : .37) * wd, .42 * s, .225, shirt);
    pLS(T, 0, hipY + .46 * s, .005, (fem ? .39 : .44) * wd, .4 * s, (fem ? .255 : .245), shirt);
    pLS(T, 0, hipY + .575 * s, .015, (fem ? .41 : .47) * wd, .16, .2, shirt);
    if (lk.jacket) for (const sd of [-1, 1]) pLS(T, sd * .12 * wd, hipY + .42 * s, .012, .2 * wd, .58 * s, .265, lk.jacket);
    if (top === "hoodie") pLS(T, 0, hipY + .67 * s, .12, .3, .17, .14, shirt);
    if (top === "shirt") pL(T, 0, hipY + .62 * s, -.1, .1, .05, .02, Math.min(1, shirt[0] * 1.2), Math.min(1, shirt[1] * 1.2), Math.min(1, shirt[2] * 1.2));
    if (lk.chain) pLS(T, 0, hipY + .6 * s, -.105, .17, .045, .05, [1, .8, .25], .3);
  }
  // cou et tête
  pCyl(fPt(T, 0, hipY + .62 * s, .005), fPt(T, 0, hipY + .75 * s, .005), .11, skin);
  pLS(T, 0, hy, .005, .2, .245, .225, skin);
  if (far === 0) {
    pLS(T, 0, hy - .075, -.02, .16, .12, .17, skin);
    pLS(T, 0, hy - .005, -.108, .036, .062, .05, [skin[0] * .95, skin[1] * .92, skin[2] * .9]);
    const ir = IRIS[Math.floor((skin[0] * 97 + hair[1] * 31) % IRIS.length)];
    for (const sd of [-1, 1]) {
      pLS(T, sd * .045, hy + .025, -.094, .044, .03, .03, [.96, .96, .95]); pLS(T, sd * .045, hy + .025, -.107, .022, .024, .012, ir);
      pLS(T, sd * .047, hy + .062, -.1, .052, .013, .02, [hair[0] * .8, hair[1] * .8, hair[2] * .8]);
      pLS(T, sd * .101, hy, .005, .03, .065, .05, skin);
    }
    pLS(T, 0, hy - .066, -.094, .056, .014, .02, fem ? [.7, .25, .28] : [.5, .27, .25]);
    if (lk.beard) pLS(T, 0, hy - .085, -.045, .17, .12, .16, hair);
  }
  const hs = lk.hairStyle || (lk.long ? "long" : "short");
  if (hs === "curly") pLS(T, 0, hy + .075, .015, .26, .2, .27, hair);
  else if (hs !== "bald") pLS(T, 0, hy + .07, .022, .215, .17, .24, hair);
  if (hs === "long") pLS(T, 0, hy - .08, .07, .21, .36, .12, hair);
  if (hs === "bun") pLS(T, 0, hy + .1, .115, .1, .1, .1, hair);
  if (lk.hat) { pLS(T, 0, hy + .11, .012, .232, .12, .248, lk.hat); pL(T, 0, hy + .085, -.14, .2, .025, .12, lk.hat[0], lk.hat[1], lk.hat[2]); }
  if (lk.beanie) pLS(T, 0, hy + .1, .012, .232, .17, .252, lk.beanie);
  if (lk.cowboy) { pCyl(fPt(T, 0, hy + .12, 0), fPt(T, 0, hy + .14, 0), .52, [.4, .25, .12]); pCyl(fPt(T, 0, hy + .12, 0), fPt(T, 0, hy + .27, 0), .25, [.4, .25, .12]); }
  if (lk.crown) for (let k = 0; k < 5; k++) pL(T, Math.cos(k * 1.26) * .1, hy + .19, Math.sin(k * 1.26) * .1, .06, .12, .06, 1, .8, .2, .4);
  if (lk.glasses) pL(T, 0, hy + .025, -.118, .2, .055, .02, .02, .02, .02, -1);
  // bras, coudes, mains (et l'arme tenue)
  const wep = extra && extra.weapon;
  for (const side of [-1, 1]) {
    const phi = ph + (side < 0 ? 0 : Math.PI);
    let a = Math.sin(phi) * amp * .7, fore = .25 + amp * .55, out = .06;
    if (pose === "dance") { a = 2.5 + Math.sin(ph * 2 + side) * .5; fore = .4; out = .3; }
    else if (pose === "wave" && side > 0) { a = 2.8; fore = .3 + Math.sin(G.t * 9) * .4; out = .2; }
    else if (pose === "hands") { a = 2.9; fore = .1; out = .25; }
    else if (pose === "para") { a = 2.7; fore = .2; out = .35; }
    else if (pose === "swim") { a = G.t * 4 + side * Math.PI; fore = .1; }
    else if (pose === "sit") { a = .9; fore = .6; }
    else if (pose === "limp") { a = 1.4; fore = .2; out = .8; }
    else if (pose === "phone" && side > 0) { a = .4; fore = 2.2; }
    else if ((pose === "aim" && side > 0) || pose === "aim2") { a = 1.45; fore = side > 0 ? .05 : .35; out = side > 0 ? .05 : -.45; }
    else if (pose === "punch" && side > 0) { a = 1.5; fore = 0; out = 0; }
    const sx = side * (fem ? .19 : .215) * wd, sy = hipY + .585 * s, sh = fPt(T, sx, sy, 0);
    const el = fPt(T, sx + side * Math.sin(out) * .28, sy - .28 * Math.cos(a) * Math.cos(out), -.28 * Math.sin(a));
    const af = a + fore, dir = [T.b[0] * -Math.cos(af) + T.c[0] * -Math.sin(af), T.b[1] * -Math.cos(af) + T.c[1] * -Math.sin(af), T.b[2] * -Math.cos(af) + T.c[2] * -Math.sin(af)];
    const wr = [el[0] + dir[0] * .25 + T.a[0] * side * Math.sin(out) * .08, el[1] + dir[1] * .25, el[2] + dir[2] * .25 + T.a[2] * side * Math.sin(out) * .08];
    const hand = [wr[0] + dir[0] * .06, wr[1] + dir[1] * .06, wr[2] + dir[2] * .06];
    if (far === 1) { pCyl(sh, el, .11, sleeve || shirt); pCyl(el, hand, .09, sleeve || skin); continue; }
    pSph(sh[0], sh[1], sh[2], yaw, .125, .125, .125, sleeve || shirt);
    pCyl(sh, el, fem ? .1 : .115, sleeve || shirt); pSph(el[0], el[1], el[2], yaw, .1, .1, .1, sleeve || skin);
    pCyl(el, wr, fem ? .08 : .092, sleeve || skin); pSph(hand[0], hand[1], hand[2], yaw, .085, .11, .085, skin);
    if (lk.watch && side < 0) pCyl(wr, [wr[0] - dir[0] * .03, wr[1] - dir[1] * .03, wr[2] - dir[2] * .03], .095, [.85, .75, .3]);
    if (side > 0 && wep) drawGunInHand(wep, hand, dir, yaw);
    if (extra && side > 0 && extra.item) pSeg(hand, [hand[0], hand[1] + .12, hand[2]], .06, .9, .9, .95, extra.item);
  }
}

/* ---------- le joueur ---------- */
const PL = { mode: "car", veh: null, x: 0, y: 0, z: 0, yaw: 0, vx: 0, vy: 0, vz: 0, ph: 0, amp: 0, onGround: true, para: false, down: 0, swim: false, rot: 0, pitchF: 0 };
function playerPos() { return PL.mode === "car" && PL.veh ? [PL.veh.x, PL.veh.y, PL.veh.z] : [PL.x, PL.y, PL.z]; }
function playerSpeed() { return PL.mode === "car" && PL.veh ? Math.hypot(PL.veh.vx, PL.veh.vz) : Math.hypot(PL.vx, PL.vz); }
function footPhysics(dt) {
  const Lk = key("L"), Rk = key("R"), U = key("U"), D = key("D"), run = key("T");
  const fx = Math.sin(PL.yaw), fz = -Math.cos(PL.yaw);
  if (PL.down > 0) {                                   // renversé : on glisse, on se relève
    PL.down -= dt; PL.vx *= Math.exp(-3 * dt); PL.vz *= Math.exp(-3 * dt); PL.rot = Math.min(1.5, PL.rot + dt * 6);
  } else if (PL.para) {
    PL.yaw += (Rk - Lk) * 1.3 * dt; const g = 8 + U * 4 - D * 4;
    PL.vx += (fx * g - PL.vx) * Math.min(1, dt * 2); PL.vz += (fz * g - PL.vz) * Math.min(1, dt * 2); PL.vy += (-4.2 - PL.vy) * Math.min(1, dt * 3);
  } else {
    PL.rot = Math.max(0, PL.rot - dt * 4);
    PL.yaw += (Rk - Lk) * (U && run ? 2.2 : 2.9) * dt;
    let sp = U ? (run ? (GS.energy > 0 ? 8.8 : 6.6) : 2.4) : D ? -1.7 : 0;
    if (buffOn("spd")) sp *= 1.8;
    if (PL.swim) { sp = U ? (run ? (GS.energy > 0 ? 5.4 : 4.2) : 2.2) : D ? -1 : 0; if (U && Math.random() < dt * 14) SMOKE.push({ x: PL.x - fx * .6 + rnd(-.3, .3), y: .06, z: PL.z - fz * .6 + rnd(-.3, .3), s: .2, life: 1.1, foam: true }); }
    const k = Math.min(1, dt * (PL.onGround || PL.swim ? 12 : 1.5));
    PL.vx += (fx * sp - PL.vx) * k; PL.vz += (fz * sp - PL.vz) * k;
    if (kp("B") && PL.onGround && !PL.swim) { PL.vy = 5.2; PL.onGround = false; }
    if (!PL.onGround && !PL.swim && PL.vy < -6 && PL.y - groundBelow() > 14) { G.prompt = "ESPACE : ouvrir le parachute"; if (kp("B")) { PL.para = true; sfx("whoosh"); toast("Parachute ouvert !"); } }
  }
  if (!PL.swim && !PL.para) PL.vy -= 9.8 * dt;
  const px = PL.x, pz = PL.z;
  PL.x += PL.vx * dt; PL.z += PL.vz * dt; PL.y += PL.vy * dt;
  if (G.world === "inside") { insideClamp(); PL.y = Math.max(0, PL.y); if (PL.y <= 0) { PL.y = 0; PL.vy = 0; PL.onGround = true; } }
  else {
    const gi = groundInfo(PL.x, PL.z, PL.y);
    if (PL.y <= gi.h) {
      if (PL.vy < -15 && !PL.para && PL.down <= 0) { PL.down = 2.4; PL.rot = 0; sfx("land"); G.shake = .8; toast("Aïe !"); hurt((-PL.vy - 13) * 5, "chute"); }
      else if (PL.vy < -6) sfx("land");
      if (PL.para) { PL.para = false; toast("Atterrissage réussi"); }
      PL.y = gi.h; PL.vy = 0; PL.onGround = true;
    } else PL.onGround = PL.y < gi.h + .05;
    const wasSwim = PL.swim; PL.swim = gi.water && PL.y < .3;
    if (PL.swim) { if (!wasSwim) { noise(.5, .7, "lowpass", 1200, 150); for (let k = 0; k < 10; k++) SMOKE.push({ x: PL.x + rnd(-1, 1), y: .06, z: PL.z + rnd(-1, 1), s: .15, life: 1, foam: true }); if (!GS.swimTip) { GS.swimTip = 1; toast("Tu nages ! ↑ nager · MAJ crawl rapide · ← → tourner · E monter dans un bateau proche"); } }
      PL.y = -.42 + Math.sin(G.t * 2.4) * .05; PL.vy = 0; PL.onGround = false; PL.para = false; }
    collideFoot();
  }
  const sp = Math.hypot(PL.vx, PL.vz) * (PL.vx * fx + PL.vz * fz < 0 ? -1 : 1);
  PL.ph += dt * (2.5 + Math.abs(sp) * 1.5); PL.amp += (clamp(Math.abs(sp) / 6, 0, 1) - PL.amp) * Math.min(1, dt * 8);
  if (sp > 3 && PL.onGround) GS.stats.dist += Math.abs(sp) * dt;
  void px; void pz;
}
function groundBelow() { let h = 0; forBoxes(PL.x, PL.z, (bx, bz, bw, bd, bh) => { if (Math.abs(PL.x - bx) < bw / 2 && Math.abs(PL.z - bz) < bd / 2 && bh <= PL.y + .1) h = Math.max(h, bh); }); return Math.max(h, groundInfo(PL.x, PL.z, PL.y).h); }
function collideFoot() {
  const r = .35;
  forBoxes(PL.x, PL.z, (bx, bz, bw, bd, bh) => {
    const hx = bw / 2, hz = bd / 2; if (PL.y >= bh - .05) return;
    if (Math.abs(PL.x - bx) < hx && Math.abs(PL.z - bz) < hz && PL.y > bh - 1.2 && PL.vy <= 0) { PL.y = bh; PL.vy = 0; PL.onGround = true; if (PL.para) { PL.para = false; toast("Atterrissage sur le toit !"); } return; }
    const cx = clamp(PL.x, bx - hx, bx + hx), cz = clamp(PL.z, bz - hz, bz + hz); let dx = PL.x - cx, dz = PL.z - cz; const d = Math.hypot(dx, dz);
    if (d >= r) return;
    if (d < 1e-4) { if (hx - Math.abs(PL.x - bx) < hz - Math.abs(PL.z - bz)) PL.x = bx + (Math.sign(PL.x - bx) || 1) * (hx + r); else PL.z = bz + (Math.sign(PL.z - bz) || 1) * (hz + r); return; }
    PL.x += dx / d * (r - d); PL.z += dz / d * (r - d);
  });
  for (const v of VEHS) {                              // on ne traverse pas les voitures
    if (v.world !== G.world || Math.abs(v.x - PL.x) > 8 || Math.abs(v.z - PL.z) > 8 || PL.y > v.y + v.T.h + .2) continue;
    for (const c of circles(v)) { const dx = PL.x - c[0], dz = PL.z - c[1], d = Math.hypot(dx, dz), rr = c[2] + .3;
      if (d < rr && d > 1e-4) { if (PL.y > v.y + v.T.h - .6) { PL.y = v.y + v.T.h; PL.vy = Math.max(0, PL.vy); PL.onGround = true; continue; } PL.x += dx / d * (rr - d); PL.z += dz / d * (rr - d);
        const sp = Math.hypot(v.vx, v.vz); if (sp > 4 && PL.down <= 0) { knockPlayer(v.vx, v.vz, sp); } } }
  }
}
function knockPlayer(vx, vz, sp) { hurt(12 + sp * 2.2, "renversé"); PL.down = 2.2; PL.vx = vx * .7; PL.vz = vz * .7; PL.vy = 3 + sp * .15; PL.onGround = false; PL.rot = 0; sfx("bump"); G.shake = 1; toast("Tu t'es fait renverser !"); }
function drawPlayerFoot() {
  const lk = GS.look, sp = Math.hypot(PL.vx, PL.vz);
  if (PL.down > 0) { drawHuman(PL.x, PL.y + .25, PL.z, PL.yaw, lk, 0, 0, "limp", -PL.rot, 0); return; }
  const w = curW(), aiming = (G.world !== "inside" || armedInside()) && (W8.aimT > 0 || W8.fire) && !PL.swim && !PL.para;
  const pose = PL.swim ? "swim" : PL.para ? "para" : PL.dance ? "dance" : aiming ? (w.melee ? (W8.swing > 0 ? "punch" : "walk") : w.two ? "aim2" : "aim") : "walk";
  drawHuman(PL.x, PL.y, PL.z, PL.yaw, lk, PL.dance ? G.t * 4 : PL.ph, PL.dance ? 1 : PL.amp, pose, PL.swim ? -1.25 : 0, 0, 0, (G.world !== "inside" || armedInside()) && !PL.swim ? { weapon: GS.cur } : null);
  if (PL.para) {                                       // la voile
    const F = mkF(PL.x, PL.y + 4.6, PL.z, PL.yaw, -.1, 0);
    for (let k = -3; k <= 3; k++) pL(F, k * .9, -Math.abs(k) * .12, 0, .92, .12, 2.2, k % 2 ? 1 : .1, k % 2 ? .3 : .8, k % 2 ? .3 : 1, 0);
    for (const s of [-1, 1]) pSeg(fPt(F, s * 2.8, -.3, 0), [PL.x, PL.y + 1.6, PL.z], .03, .9, .9, .9);
  }
  void sp;
}

/* ---------- les passants ---------- */
const NPCS = [];
const SIDE = 78, PER = 312;
function perim(i, j, t) {
  const x0 = LN(i) + 11, z0 = LN(j) + 11; t = ((t % PER) + PER) % PER;
  const s = Math.floor(t / SIDE), f = t - s * SIDE;
  if (s === 0) return [x0 + f, z0, 1, 0]; if (s === 1) return [x0 + SIDE, z0 + f, 0, 1];
  if (s === 2) return [x0 + SIDE - f, z0 + SIDE, -1, 0]; return [x0, z0 + SIDE - f, 0, -1];
}
function perimT(i, j, x, z) {
  const x0 = LN(i) + 11, z0 = LN(j) + 11, cx = clamp(x, x0, x0 + SIDE), cz = clamp(z, z0, z0 + SIDE);
  const d = [Math.abs(cz - z0), Math.abs(cx - (x0 + SIDE)), Math.abs(cz - (z0 + SIDE)), Math.abs(cx - x0)], s = d.indexOf(Math.min(...d));
  return s === 0 ? cx - x0 : s === 1 ? SIDE + cz - z0 : s === 2 ? 2 * SIDE + (x0 + SIDE - cx) : 3 * SIDE + (z0 + SIDE - cz);
}
function spawnNPCs() {
  NPCS.length = 0; const r = mulberry32(31337);
  for (const col of WORLD.lots) for (const lot of col) {
    if (lot.type === 3 || lot.type === 6) continue;
    const n = lot.type === 1 ? 3 : lot.type === 4 ? 1 : lot.type === 2 ? 1 : Math.hypot(lot.x0 + 50, lot.z0 + 50) < 400 ? 3 : 2;
    for (let k = 0; k < n; k++) { const jog = r() < .09; NPCS.push({ look: jog ? Object.assign(randLook(r), { top: "tee", shoes: [.95, .95, .95] }) : randLook(r), jog, i: lot.i, j: lot.j, t: r() * PER, dir: r() < .5 ? 1 : -1, spd: jog ? 3 + r() * .8 : 1.1 + r() * .6, mode: "walk", x: 0, y: 0, z: 0, yaw: 0, ph: r() * 6, timer: 0, vx: 0, vy: 0, vz: 0, rot: 0, say: "", sayT: 0, phone: r() < .12 }); }
  }
  for (let k = 0; k < 26; k++) { const a = r() * 6.28, d = 20 + r() * 55; NPCS.push({ look: randLook(r), mode: "plaza", x: Math.cos(a) * d, y: 0, z: Math.abs(Math.sin(a) * d) + 8, yaw: 0, ph: r() * 6, timer: r() * 5, tx: 0, tz: 30, spd: 1.1, vx: 0, vy: 0, vz: 0, rot: 0, say: "", sayT: 0 }); }
  for (const n of NPCS) if (n.mode === "walk") { const p = perim(n.i, n.j, n.t); n.x = p[0]; n.z = p[1]; }
}
function say(n, text, t = 3.5) { n.say = text; n.sayT = t; }
function updateNPCs(dt) {
  const p = playerPos(), pv = PL.mode === "car" && PL.veh ? PL.veh : null, psp = playerSpeed();
  for (const n of NPCS) {
    const dx = n.x - p[0], dz = n.z - p[2], d2 = dx * dx + dz * dz, near = d2 < 350 * 350;
    if (n.sayT > 0) n.sayT -= dt;
    switch (n.mode) {
      case "walk": {
        const old = n.t; n.t += n.spd * dt * n.dir;
        const pp = perim(n.i, n.j, n.t); n.x = pp[0]; n.z = pp[1]; n.yaw = yawTo(pp[2] * n.dir, pp[3] * n.dir); n.ph += dt * (2.5 + n.spd * 1.5);
        if (near && Math.floor(((old % PER) + PER) % PER / SIDE) !== Math.floor(((n.t % PER) + PER) % PER / SIDE) && Math.random() < .14) startCross(n);
        break;
      }
      case "cross": {
        const ex = n.tx - n.x, ez = n.tz - n.z, e = Math.hypot(ex, ez);
        if (e < .3) { n.i = n.ni; n.j = n.nj; n.t = perimT(n.i, n.j, n.x, n.z); n.mode = "walk"; break; }
        n.x += ex / e * n.spd * 1.25 * dt; n.z += ez / e * n.spd * 1.25 * dt; n.yaw = yawTo(ex, ez); n.ph += dt * 5; break;
      }
      case "plaza": {
        if (n.timer > 0) { n.timer -= dt; n.yaw += angDiff(yawTo(-n.x, -n.z + 0), n.yaw) * 0; if (n.timer <= 0) { const a = Math.random() * 6.28, dd = 15 + Math.random() * 65; n.tx = Math.cos(a) * dd; n.tz = clamp(Math.sin(a) * dd, 6, 80); } break; }
        const ex = n.tx - n.x, ez = n.tz - n.z, e = Math.hypot(ex, ez);
        if (e < .5) { n.timer = 3 + Math.random() * 8; n.yaw = yawTo(-n.x * 0, -1); break; }
        n.x += ex / e * n.spd * dt; n.z += ez / e * n.spd * dt; n.yaw = yawTo(ex, ez); n.ph += dt * 4.2; break;
      }
      case "flee": case "back": {
        n.timer -= dt; const sp = n.mode === "flee" ? 5.2 : n.spd;
        if (n.mode === "flee") { n.x += n.vx * sp * dt; n.z += n.vz * sp * dt; n.yaw = yawTo(n.vx, n.vz); n.ph += dt * 10; npcPush(n); if (n.timer <= 0) { n.mode = n.i === undefined ? "plaza" : "back"; n.timer = 0; } }
        else { const t = perimT(n.i, n.j, n.x, n.z), q = perim(n.i, n.j, t), ex = q[0] - n.x, ez = q[1] - n.z, e = Math.hypot(ex, ez);
          if (e < .4) { n.t = t; n.mode = "walk"; } else { n.x += ex / e * n.spd * dt; n.z += ez / e * n.spd * dt; n.yaw = yawTo(ex, ez); n.ph += dt * 4; } }
        break;
      }
      case "down": {
        n.vy -= 9.8 * dt; n.x += n.vx * dt; n.y += n.vy * dt; n.z += n.vz * dt; n.rot = Math.min(1.5, n.rot + dt * 5);
        if (n.y <= 0) { n.y = 0; n.vy = 0; n.vx *= Math.exp(-4 * dt); n.vz *= Math.exp(-4 * dt); n.timer -= dt; }
        if (n.timer <= 0) { n.rot = 0; n.mode = "flee"; n.timer = 4; const e = Math.hypot(dx, dz) || 1; n.vx = dx / e; n.vz = dz / e; say(n, pickR(["Hé !!", "Mais t'es fou ?!", "Aïe aïe aïe…", "Je vais appeler la police !"])); }
        break;
      }
      case "fight": fightUpdate(n, dt, p); break;
      case "brawl": case "shopping": case "inshop": case "mugged": case "robber": case "stand": lifeNPC(n, dt, p); break;
      case "talk": n.timer -= dt; n.yaw += angDiff(yawTo(p[0] - n.x, p[2] - n.z), n.yaw) * Math.min(1, dt * 6); if (n.timer <= 0) n.mode = n.i === undefined ? "plaza" : "back"; break;
      case "wait": n.yaw += angDiff(yawTo(p[0] - n.x, p[2] - n.z), n.yaw) * Math.min(1, dt * 3); break;
      case "hurt": n.rot = 1.5; break;
      case "ride": case "gone": break;
    }
    if (!near || n.mode === "down" || n.mode === "ride" || n.mode === "gone" || n.mode === "hurt") continue;
    // une voiture fonce vers lui : il se sauve
    if (pv && psp > 7 && d2 < 14 * 14 && n.mode !== "flee" && n.mode !== "wait") {
      const fx = Math.sin(pv.yaw), fz = -Math.cos(pv.yaw), ah = -dx * fx - dz * fz;
      if (ah < 0) { n.mode = "flee"; n.timer = 2.5; const lx = Math.cos(pv.yaw), lz = Math.sin(pv.yaw), side = (dx * lx + dz * lz) > 0 ? 1 : -1; n.vx = lx * side; n.vz = lz * side; if (Math.random() < .3) say(n, pickR(["Attention !", "Wouah !", "Doucement !"]), 1.6); }
    }
  }
  // chocs avec les voitures rapides
  for (const v of VEHS) {
    if (v.world !== "real") continue; const sp = Math.hypot(v.vx, v.vz); if (sp < 3 || (v.ai && v.ai.mode === "traffic" && !v.ai.wreck)) continue;
    const fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw), hl = v.T.len / 2 + .3, hw = v.T.w / 2 + .35;
    for (const n of NPCS) {
      if (n.mode === "down" || n.mode === "ride" || n.mode === "gone" || n.mode === "hurt" || Math.abs(n.x - v.x) > 7 || Math.abs(n.z - v.z) > 7 || Math.abs(n.y - v.y) > 2) continue;
      const rx = n.x - v.x, rz = n.z - v.z, al = rx * fx + rz * fz, lat = rx * Math.cos(v.yaw) + rz * Math.sin(v.yaw);
      if (Math.abs(al) < hl && Math.abs(lat) < hw) knockNPC(n, v, sp);
    }
  }
  // le joueur à pied bouscule les passants
  if (PL.mode === "foot") for (const n of NPCS) { const ex = n.x - PL.x, ez = n.z - PL.z, e = Math.hypot(ex, ez); if (e < .7 && e > 1e-3 && n.mode !== "down") { n.x += ex / e * (.7 - e); n.z += ez / e * (.7 - e); } }
}
function npcPush(n) { forBoxes(n.x, n.z, (bx, bz, bw, bd) => { const hx = bw / 2 + .3, hz = bd / 2 + .3, ex = n.x - bx, ez = n.z - bz; if (Math.abs(ex) < hx && Math.abs(ez) < hz) { if (hx - Math.abs(ex) < hz - Math.abs(ez)) n.x = bx + Math.sign(ex) * hx; else n.z = bz + Math.sign(ez) * hz; } }); }
function startCross(n) {
  const t = ((n.t % PER) + PER) % PER, c = Math.round(t / SIDE) % 4, out = c === 0 ? [[-1, 0, 1], [0, -1, 3]] : c === 1 ? [[1, 0, 0], [0, -1, 2]] : c === 2 ? [[1, 0, 3], [0, 1, 1]] : [[-1, 0, 2], [0, 1, 0]];
  const [di, dj, nc] = pickR(out), ni = n.i + di, nj = n.j + dj;
  if (ni < 0 || ni > 15 || nj < 0 || nj > 15) return;
  const q = perim(ni, nj, nc * SIDE); n.mode = "cross"; n.ni = ni; n.nj = nj; n.tx = q[0]; n.tz = q[1];
}
function knockNPC(n, v, sp) {
  n.mode = "down"; n.timer = 3 + Math.random() * 2.5; n.rot = 0;
  n.vx = v.vx * .75 + rnd(-2, 2); n.vz = v.vz * .75 + rnd(-2, 2); n.vy = 3 + sp * .18; n.y = Math.max(n.y, .1);
  if (v === PL.veh) { sfx("bump"); G.shake = Math.max(G.shake, .5); GS.stats.knocked++; addHeat(1, false); onPlayerCrash(sp * .6); }
}
function drawNPCs(cam) {
  const e = cam.eye, F = cam.F;
  for (const n of NPCS) {
    if (n.mode === "ride" || n.mode === "gone") continue;
    const dx = n.x - e[0], dz = n.z - e[2], d2 = dx * dx + dz * dz; if (d2 > 170 * 170) continue;
    if (dx * F[0] + dz * F[2] < -6 && d2 > 64) continue;
    const far = d2 > 85 * 85 ? 2 : d2 > 26 * 26 ? 1 : 0;
    if (n.mode === "down" || n.mode === "hurt") { drawHuman(n.x, n.y + .25, n.z, n.yaw, n.look, 0, 0, "limp", -n.rot, 0, far);
      if (n.mode === "hurt") { pBox(n.x, 2.6 + Math.sin(G.t * 3) * .2, n.z, G.t, 1, .3, .3, 1, .15, .2, 1.4); pBox(n.x, 2.6 + Math.sin(G.t * 3) * .2, n.z, G.t, .3, 1, .3, 1, .15, .2, 1.4); } continue; }
    if (n.life && lifeDrawNPC(n, far)) continue;
    if (n.mode === "fight") { drawHuman(n.x, n.y, n.z, n.yaw, n.look, n.ph, n.armed ? (n.aimT > 0 ? 0 : .6) : .9, (n.armed || n.taser || n.gas) ? (n.aimT > 0 ? "aim" : "walk") : n.punchT > 0 ? "punch" : "walk", 0, 0, far, n.armed && !far ? { weapon: "pistol" } : null); continue; }
    const moving = n.mode === "walk" || n.mode === "cross" || n.mode === "flee" || n.mode === "back" || (n.mode === "plaza" && n.timer <= 0);
    const pose = n.mode === "wait" ? "wave" : n.mode === "talk" ? "walk" : n.phone && moving ? "phone" : "walk";
    drawHuman(n.x, n.y, n.z, n.yaw, n.look, n.ph, moving ? (n.mode === "flee" || n.jog ? 1 : .55) : 0, pose, 0, 0, far); if (n.bag) drawBag(n, far);
  }
}

/* ---------- les combattants (simulation) ---------- */
const FIGH = [];
function setupFighters() {
  FIGH.length = 0;
  FIGH.push({ base: [TOWER.x - 2.6, TOWER.h, TOWER.z], face: 1, col: [0, .9, 1], ph: 0, rag: null, gone: 0 });
  FIGH.push({ base: [TOWER.x + 2.6, TOWER.h, TOWER.z], face: -1, col: [1, .2, .85], ph: Math.PI, rag: null, gone: 0 });
}
function fighterPose(f, t) {
  const k = (t * 1.6 + f.ph / Math.PI) % 4, attack = (Math.floor(t * .8 + (f.face > 0 ? 0 : 1)) % 2) === 0;
  const seq = attack ? ["guard", "windup", "slash", "guard"] : ["guard", "block", "block2", "guard"];
  const a = POSES[seq[Math.floor(k)]], b = POSES[seq[(Math.floor(k) + 1) % 4]], e = k % 1, s = e * e * (3 - 2 * e), o = {};
  for (const key in a) o[key] = a[key] + (b[key] - a[key]) * s;
  return o;
}
function fighterJoints(f, p, h) {
  const fc = f.face, L = (o, a, len) => [o[0] + Math.sin(a) * len * h * fc, o[1] - Math.cos(a) * len * h, o[2]];
  const legF = .25 * Math.cos(p.thF) + .25 * Math.cos(p.thF + p.shF), legB = .25 * Math.cos(p.thB) + .25 * Math.cos(p.thB + p.shB);
  const hip = [f.base[0], f.base[1] + Math.max(legF, legB, .12) * h, f.base[2]];
  const kF = L(hip, p.thF, .25), fF = L(kF, p.thF + p.shF, .25), kB = L(hip, p.thB, .25), fB = L(kB, p.thB + p.shB, .25);
  const sh = [hip[0] + Math.sin(p.tor) * .3 * h * fc, hip[1] + Math.cos(p.tor) * .3 * h, hip[2]];
  const head = [sh[0] + Math.sin(p.tor) * .1 * h * fc, sh[1] + Math.cos(p.tor) * .1 * h, sh[2]];
  const eF = L(sh, p.uaF, .16), wF = L(eF, p.uaF + p.laF, .15), tip = L(wF, p.uaF + p.laF + p.bl, .42), eB = L(sh, p.uaB, .16), wB = L(eB, p.uaB + p.laB, .15);
  return { hip, kF, fF, kB, fB, sh, head, eF, wF, tip, eB, wB };
}
function fighters(dt, draw) {
  const h = 2.4, t = G.t, p = playerPos();
  for (const f of FIGH) {
    if (f.gone > 0) { f.gone -= dt; if (f.gone <= 0) f.rag = null; continue; }
    const J = fighterJoints(f, fighterPose(f, t), h);
    if (f.rag) {
      const R = f.rag; R.vel[1] -= 9.8 * dt; R.pos = V3.add(R.pos, V3.mul(R.vel, dt)); R.ang += R.spin * dt;
      const onRoof = Math.abs(R.pos[0] - TOWER.x) < TOWER.w / 2 && Math.abs(R.pos[2] - TOWER.z) < TOWER.d / 2 && R.pos[1] > TOWER.h - 1, floor = (onRoof ? TOWER.h : 0) + .9;
      if (R.pos[1] <= floor) { R.pos[1] = floor; R.vel = [0, 0, 0]; R.spin = 0; R.ang += ((Math.PI / 2) - R.ang) * Math.min(1, dt * 6); R.rest += dt; if (R.rest > 8) f.gone = .5; }
      const c = Math.cos(R.ang), s = Math.sin(R.ang), hip = J.hip;
      for (const k in J) { const d = V3.sub(J[k], hip); J[k] = [R.pos[0] + d[0] * c - d[1] * s, R.pos[1] + d[0] * s + d[1] * c, R.pos[2] + d[2]]; }
    } else if (Math.hypot(p[0] - J.hip[0], p[2] - J.hip[2]) < (PL.mode === "car" ? 3.2 : 1.2) && Math.abs(p[1] + 1 - J.hip[1]) < 3) {
      const vx = PL.mode === "car" ? PL.veh.vx : PL.vx * 2, vz = PL.mode === "car" ? PL.veh.vz : PL.vz * 2;
      f.rag = { pos: J.hip.slice(), vel: [vx * .9 + rnd(-3, 3), 9 + Math.random() * 6, vz * .9], ang: 0, spin: (Math.random() < .5 ? -1 : 1) * (6 + Math.random() * 6), rest: 0 };
      sfx("bump"); sfx("angry"); G.shake = 1; bigMsg("STRIKE !"); if (FIGH.every(o => o.rag)) reward("Les deux combattants renversés !", 250, "fighters");
    }
    if (!draw) continue;
    const dark = [f.col[0] * .16 + .03, f.col[1] * .16 + .02, f.col[2] * .16 + .05, .3], rim = f.col;
    for (const [a, b, th, glow] of [[J.hip, J.sh, .36], [J.hip, J.kF, .2], [J.kF, J.fF, .18], [J.hip, J.kB, .2], [J.kB, J.fB, .18], [J.sh, J.eF, .16], [J.eF, J.wF, .14], [J.sh, J.eB, .16], [J.eB, J.wB, .14], [J.wF, J.tip, .07, 1]])
      glow ? pSeg(a, b, th, rim[0], rim[1], rim[2], 2.2) : pSeg(a, b, th, dark[0], dark[1], dark[2], .3);
    pBox(J.head[0], J.head[1], J.head[2], 0, .34, .38, .34, dark[0], dark[1], dark[2], .3);
    pBox(J.head[0] + f.face * .15, J.head[1], J.head[2], 0, .1, .05, .36, rim[0], rim[1], rim[2], .9);
  }
}
