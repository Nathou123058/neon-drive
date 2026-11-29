"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · les armes
   Poings, batte, pistolet, mitraillette, fusil à pompe, fusil d'assaut.
   Tir : clic gauche (ou Ctrl). Choix de l'arme : touches 1 à 6.
   Visée : vers la souris, sinon visée automatique sur la cible la plus
   proche devant soi. Les passants touchés tombent (pas de sang), la
   police réagit et peut tirer en retour. Armurerie : armes, munitions,
   gilet pare-balles.
   ===================================================================== */
const WEAPONS = {
  fist: { k: "1", name: "Poings", melee: true, dmg: 25, range: 1.7, rate: 2.6, price: 0 },
  bat: { k: "2", name: "Batte de baseball", melee: true, dmg: 60, range: 2.1, rate: 1.6, price: 150 },
  pistol: { k: "3", name: "Pistolet", dmg: 34, range: 75, rate: 3.2, mag: 12, price: 600, ammoPack: 48, ammoPrice: 100, spread: .012, vol: .7 },
  smg: { k: "4", name: "Mitraillette", dmg: 20, range: 60, rate: 11, mag: 30, price: 2500, ammoPack: 120, ammoPrice: 180, spread: .035, auto: true, two: true, vol: .55 },
  shotgun: { k: "5", name: "Fusil à pompe", dmg: 20, pellets: 7, range: 30, rate: 1.1, mag: 6, price: 3500, ammoPack: 24, ammoPrice: 120, spread: .09, two: true, vol: 1 },
  rifle: { k: "6", name: "Fusil d'assaut", dmg: 30, range: 120, rate: 7, mag: 30, price: 6000, ammoPack: 90, ammoPrice: 220, spread: .015, auto: true, two: true, vol: .8 },
  grenade: { k: "7", name: "Grenade", throw: true, dmg: 0, range: 28, rate: 1, mag: 0, price: 300, ammoPack: 3, ammoPrice: 300, spread: 0, vol: .3 }
};
const WORDER = ["fist", "bat", "pistol", "smg", "shotgun", "rifle", "grenade"];
const W8 = { cool: 0, clip: {}, reload: 0, fx: [], mouse: null, fire: false, aimT: 0, copT: 2 };
function armsInit() { if (!GS.arms) GS.arms = { fist: 1 }; if (!GS.cur || GS.arms[GS.cur] == null || (GS.cur === "grenade" && !GS.arms.grenade)) GS.cur = "fist"; if (GS.armor == null) GS.armor = 0; }
// la souris vient du fond d'écran (Lively transmet les clics)
window.gameMouse = (type, x, y) => {
  if (type === "move") { W8.mouse = { x, y, t: performance.now() }; return; }
  if (type === "down") { W8.mouse = { x, y, t: performance.now() }; W8.fire = true; W8.click = true; }
  if (type === "up") W8.fire = false;
};
function curW() { return WEAPONS[GS.cur] || WEAPONS.fist; }
function ammoOf(w) { return w === "fist" || w === "bat" ? Infinity : ((GS.arms || {})[w] || 0); }
function selectWeapon(id) {
  if (GS.arms[id] == null) { toast(WEAPONS[id].name + " : tu n'en as pas (Armurerie)"); return; }
  if (!WEAPONS[id].melee && !GS.arms[id]) toast(WEAPONS[id].name + " : plus de munitions — achète-en à l'Armurerie, au PC ou à la supérette");
  GS.cur = id; W8.reload = 0; if (W8.clip[id] != null && W8.clip[id] <= 0) W8.clip[id] = Math.min(WEAPONS[id].mag || 0, ammoOf(id)); sfx("click"); toast("Arme : " + WEAPONS[id].name + (WEAPONS[id].melee ? "" : " · " + ammoOf(id) + " balles"));
}
// direction de visée : vers la souris si elle a bougé récemment, sinon la cible la plus proche devant
function aimTarget(w) {
  const o = [PL.x, PL.y + 1.4, PL.z], cam = G.cam, fyaw = PL.yaw;
  const cands = [];
  if (G.world === "real") for (const n of NPCS) if (n.mode !== "ride" && n.mode !== "gone" && n.mode !== "inshop" && n.mode !== "down" && n.mode !== "hurt" && Math.abs(n.x - PL.x) < w.range && Math.abs(n.z - PL.z) < w.range) cands.push({ kind: "npc", o: n, p: [n.x, n.y + 1.1, n.z] });
  for (const v of VEHS) if (v.world === G.world && v !== PL.veh && Math.abs(v.x - PL.x) < w.range && Math.abs(v.z - PL.z) < w.range) cands.push({ kind: "veh", o: v, p: [v.x, v.y + v.T.h * .5, v.z] });
  if (G.world === "sim") for (const f of FIGH) if (!f.rag && f.hipNow) cands.push({ kind: "fig", o: f, p: f.hipNow });
  for (const u of UNITS) if (u.mode !== "down" && (u.world || "real") === G.world && Math.abs(u.x - PL.x) < w.range && Math.abs(u.z - PL.z) < w.range) cands.push({ kind: "unit", o: u, p: [u.x, (u.y || 0) + 1.1, u.z] });
  let best = null, bs = 1e9;
  const mouse = W8.mouse && performance.now() - W8.mouse.t < 4000 && cam;
  for (const c of cands) {
    const d = Math.hypot(c.p[0] - o[0], c.p[1] - o[1], c.p[2] - o[2]); if (d > w.range || d < .3) continue;
    let score;
    if (mouse) { const q = project(cam, c.p[0], c.p[1], c.p[2]); if (!q) continue; const px = Math.hypot(q[0] - W8.mouse.x, q[1] - W8.mouse.y); if (px > 140) continue; score = px + d * .5; }
    else { const da = Math.abs(angDiff(yawTo(c.p[0] - o[0], c.p[2] - o[2]), fyaw)); if (da > .55) continue; score = da * 60 + d; }
    if (c.kind === "veh" && c.o.type !== "police") score += 30;
    if (c.kind === "unit") score -= 25;
    if (score < bs) { bs = score; best = c; }
  }
  if (best) return { dir: V3.norm(V3.sub(best.p, o)), tgt: best };
  if (mouse) {                                          // pas de cible : on tire là où pointe la souris
    const fx = W8.mouse.x / W, fy = W8.mouse.y / H, xv = lerp(cam.fr[0], cam.fr[1], fx), yv = cam.fr[2] - 2 * cam.fr[2] * fy;
    const d = V3.norm(V3.add(cam.F, V3.add(V3.mul(cam.Rv, xv), V3.mul(cam.Uv, yv))));
    const far = V3.add(cam.eye, V3.mul(d, 60)); return { dir: V3.norm(V3.sub(far, o)), tgt: null };
  }
  return { dir: [Math.sin(fyaw), 0, -Math.cos(fyaw)], tgt: null };
}
// trajet de la balle jusqu'au premier obstacle (bâtiments, véhicules, passants)
function rayHit(o, d, range, self) {
  let best = { t: range, kind: null };
  const test = (c, r, kind, obj) => { const oc = V3.sub(c, o), t = V3.dot(oc, d); if (t < 0 || t > best.t) return; const cl = V3.sub(oc, V3.mul(d, t)); if (V3.len(cl) < r) best = { t, kind, o: obj }; };
  if (G.world === "real") for (const n of NPCS) if (n.mode !== "ride" && n.mode !== "gone" && n.mode !== "inshop" && Math.abs(n.x - o[0]) < range && Math.abs(n.z - o[2]) < range) { test([n.x, n.y + (n.mode === "down" || n.mode === "hurt" ? .3 : 1.1), n.z], .45, "npc", n); if (n.mode !== "down" && n.mode !== "hurt") test([n.x, n.y + .5, n.z], .35, "npc", n); }
  for (const v of VEHS) if (v.world === G.world && v !== PL.veh && Math.abs(v.x - o[0]) < range && Math.abs(v.z - o[2]) < range) for (const c of circles(v)) test([c[0], v.y + v.T.h * .5, c[1]], c[2] + .15, "veh", v);
  if (G.world === "sim") for (const f of FIGH) if (!f.rag && f.hipNow) test(f.hipNow, .8, "fig", f);
  for (const u of UNITS) if (u !== self && u.mode !== "down" && (u.world || "real") === G.world && Math.abs(u.x - o[0]) < range && Math.abs(u.z - o[2]) < range) { const uy = u.y || 0; test([u.x, uy + 1.1, u.z], .45, "unit", u); test([u.x, uy + .5, u.z], .35, "unit", u); if (u.shield) test([u.x + Math.sin(u.yaw) * .55, uy + 1, u.z - Math.cos(u.yaw) * .55], .55, "shield", u); }
  if (best.kind === "shield" && -(d[0] * Math.sin(best.o.yaw) - d[2] * Math.cos(best.o.yaw)) < .35) best.kind = "unit";      // tir de côté ou de dos : le bouclier ne protège pas
  for (let t = 1; t < best.t; t += 1.5) {                  // murs
    const p = V3.add(o, V3.mul(d, t)); let hit = false;
    if (G.world === "inside") { if (INT && (Math.abs(p[0]) > INT.w / 2 || Math.abs(p[2]) > INT.d / 2 || p[1] > INT.h)) hit = true; }
    else forBoxes(p[0], p[2], (bx, bz, bw, bd, bh) => { if (!hit && Math.abs(p[0] - bx) < bw / 2 && Math.abs(p[2] - bz) < bd / 2 && p[1] < bh) hit = true; });
    if (hit || p[1] < 0) { best = { t, kind: "wall" }; break; }
  }
  return best;
}
function gunSound(w) {
  const v = w.vol || .6;
  noise(.16 + v * .12, .9 * v, "lowpass", 3200, 180); tone("sine", 140, 45, .18, .7 * v); noise(.05, .5 * v, "highpass", 2500, 5000);
}
function shootFx(o, e, big) { W8.fx.push({ a: o, b: e, life: .07, flash: o, big }); }
function npcShot(n, dmg, from) {
  n.hp = (n.hp == null ? 100 : n.hp) - dmg;
  const dx = n.x - from[0], dz = n.z - from[2], dl = Math.hypot(dx, dz) || 1;
  if (n.hp <= 0) { n.mode = "down"; n.timer = 22 + Math.random() * 10; n.rot = 0; n.vx = dx / dl * 3; n.vz = dz / dl * 3; n.vy = 2; n.y = Math.max(n.y, .1); n.hp = 100; n.shot = true; GS.stats.downed = (GS.stats.downed || 0) + 1; }
  else if (!provoke(n)) { n.mode = "flee"; n.timer = 5; n.vx = dx / dl; n.vz = dz / dl; say(n, pickR(["Aïe !!", "Au secours !", "Il est fou !"]), 2); }
}
function panic(p, r) {
  if (G.world !== "real") return;
  for (const n of NPCS) { if (n.mode !== "walk" && n.mode !== "plaza" && n.mode !== "talk" && n.mode !== "cross" && n.mode !== "back" && n.mode !== "wait") continue;
    const dx = n.x - p[0], dz = n.z - p[2], d = Math.hypot(dx, dz); if (d > r || d < .01) continue;
    if (n.armed && d < 25 && Math.random() < .6 && provoke(n)) continue;          // certains passants sont armés et ripostent
    n.mode = "flee"; n.timer = 4 + Math.random() * 4; n.vx = dx / d; n.vz = dz / d; if (Math.random() < .15) say(n, pickR(["Au secours !!", "Courez !", "Il a une arme !"]), 2); }
}
function fireWeapon() {
  const id = GS.cur, w = effW(id);
  if (W8.cool > 0 || W8.reload > 0) return;
  if (w.throw) { if (ammoOf(id) <= 0) { toast("Plus de grenades (Armurerie ou PC)"); W8.click = false; return; } W8.cool = 1.1; W8.click = false; GS.arms[id]--; const ag = aimTarget(w); PL.yaw = yawTo(ag.dir[0], ag.dir[2]); throwGrenade(ag.dir); return; }
  if (!w.melee) {
    if (ammoOf(id) <= 0) { if (W8.click) { tone("square", 900, 900, .04, .2); toast("Plus de munitions (Armurerie)"); } W8.click = false; return; }
    if ((W8.clip[id] == null ? w.mag : W8.clip[id]) <= 0) { startReload(id); return; }
  }
  W8.cool = 1 / w.rate; W8.aimT = 1.2; W8.click = false;
  const aim = aimTarget(w); PL.yaw = yawTo(aim.dir[0], aim.dir[2]);
  const o = [PL.x + Math.sin(PL.yaw) * .55, PL.y + 1.42, PL.z - Math.cos(PL.yaw) * .55];
  if (w.melee) {                                       // coup de poing / batte
    W8.swing = .25; noise(.12, .4, "bandpass", 900, 300);
    const t = aim.tgt; if (!t || Math.hypot(t.p[0] - PL.x, t.p[2] - PL.z) > w.range + .5) return;
    if (t.kind === "npc") { tone("sine", 180, 70, .12, .8); npcShot(t.o, w.dmg * (id === "bat" ? 2 : 1 + Math.random() * 3), [PL.x, 0, PL.z]); if (t.o.mode === "down") robberDown(t.o); if (!t.o.robber) addHeat(1, copNear(60)); }
    else if (t.kind === "veh") { t.o.dmg = Math.min(1, t.o.dmg + .05); tone("sine", 220, 90, .1, .6); }
    else if (t.kind === "unit") unitShot(t.o, w.dmg * (id === "bat" ? 2 : 1.5));
    else if (t.kind === "fig") t.o.rag = { pos: t.o.hipNow.slice(), vel: [Math.sin(PL.yaw) * 6, 7, -Math.cos(PL.yaw) * 6], ang: 0, spin: 7, rest: 0 };
    return;
  }
  W8.clip[id] = (W8.clip[id] == null ? w.mag : W8.clip[id]) - 1; GS.arms[id] = ammoOf(id) - 1;
  if (W8.clip[id] <= 0 && GS.arms[id] > 0) startReload(id);
  gunSound(w); G.shake = Math.max(G.shake, w.two ? .25 : .15);
  for (let k = 0; k < (w.pellets || 1); k++) {
    const sp = w.spread * (W8.aimT > 1 ? 1.4 : 1), d = V3.norm([aim.dir[0] + rnd(-sp, sp), aim.dir[1] + rnd(-sp, sp) * .6, aim.dir[2] + rnd(-sp, sp)]);
    const h = rayHit(o, d, w.range), e = V3.add(o, V3.mul(d, h.t));
    shootFx(o, e, k === 0);
    if (h.kind === "npc") { npcShot(h.o, w.dmg, o); if (h.o.mode === "down") robberDown(h.o); }
    else if (h.kind === "unit") unitShot(h.o, w.dmg);
    else if (h.kind === "shield") { SMOKE.push({ x: e[0], y: e[1], z: e[2], s: .15, life: .3 }); tone("square", 2400, 1800, .05, .15); if (h.o.mode !== "chase") h.o.mode = "chase"; setWanted(Math.max(GS.wanted, 3)); }
    else if (h.kind === "veh") { const v = h.o; v.dmg = Math.min(1, v.dmg + (v.T.tank ? .004 : .06)); if (v.dmg >= 1 && !v.burn && v.T.tank) v.burn = 20; if (v.ai && v.ai.mode === "traffic") { v.ai.wreck = 3; v.honk = 2; } if (v.type === "police") setWanted(Math.max(GS.wanted, 3)); SMOKE.push({ x: e[0], y: e[1], z: e[2], s: .15, life: .4 }); }
    else if (h.kind === "fig") h.o.rag = { pos: h.o.hipNow.slice(), vel: [d[0] * 8, 6, d[2] * 8], ang: 0, spin: 9, rest: 0 };
    else SMOKE.push({ x: e[0], y: e[1], z: e[2], s: .12, life: .35 });
  }
  panic([PL.x, 0, PL.z], modOn(id, "sil") ? 12 : 45);
  if (G.world === "inside" && INT && ["bank", "shop", "gas", "police", "home"].includes(INT.kind)) setWanted(Math.max(GS.wanted, INT.kind === "bank" || INT.kind === "police" ? 3 : 2));
  if (G.world === "real" && inBase(PL.x, PL.z, 40)) G.chaos = (G.chaos || 0) + .15;
  if (G.world === "real" && !(typeof bossFight === "function" && bossFight(90))) { if (copNear(modOn(id, "sil") ? 25 : 70)) setWanted(GS.wanted >= 5 ? GS.wanted : Math.max(GS.wanted, 1) + (GS.wanted >= 1 && Math.random() < .12 ? 1 : 0)); else GS.heat += .25; if (GS.heat >= 3) addHeat(0, false); }
}
// rechargement (en temps de jeu) : le chargeur se remplit à la fin
function startReload(id) { if (W8.reload > 0) return; W8.reload = 1.3; W8.rid = id; tone("square", 300, 200, .1, .2); }
function weaponsUpdate(dt) {
  armsInit();
  W8.cool = Math.max(0, W8.cool - dt);
  if (W8.reload > 0) { W8.reload -= dt; if (W8.reload <= 0) { W8.reload = 0; const w = WEAPONS[W8.rid]; if (w && w.mag) { W8.clip[W8.rid] = Math.min(magOf(W8.rid), ammoOf(W8.rid)); tone("square", 500, 600, .08, .2); } } } W8.aimT = Math.max(0, W8.aimT - dt); W8.swing = Math.max(0, (W8.swing || 0) - dt);
  for (const id of WORDER) if (kp(WEAPONS[id].k)) selectWeapon(id);
  const onFoot = PL.mode === "foot" && (G.world !== "inside" || armedInside()) && !MENU && PL.down <= 0 && !PL.swim && !PL.para;
  const trig = W8.fire || key("K");
  if (onFoot && trig && (curW().auto || W8.click || kp("K"))) fireWeapon();
  if (!trig) W8.click = false;
  // la police tire quand on est très recherché
  if (G.world === "real" && GS.wanted >= 2 && (W8.copT -= dt) <= 0) {
    W8.copT = 1.1 + Math.random() * .6;
    const p = playerPos();
    for (const c of VEHS) {
      if (!(c.ai && c.ai.mode === "chase") || c.world !== "real") continue;
      const d = Math.hypot(c.x - p[0], c.z - p[2]); if (d > 38) continue;
      const o = [c.x, c.y + 1.4, c.z], e = [p[0] + rnd(-1, 1), p[1] + 1.2, p[2] + rnd(-1, 1)];
      shootFx(o, e, true); gunSound({ vol: .5 });
      if (Math.random() < (PL.mode === "car" ? .2 : .32) * (1 - d / 60)) { hurt(8 + GS.wanted * 2, "touché par la police"); if (PL.mode === "car") PL.veh.dmg = Math.min(1, PL.veh.dmg + .04); }
      break;
    }
  }
}
function weaponsDraw(dt) {
  for (let i = W8.fx.length - 1; i >= 0; i--) {
    const f = W8.fx[i]; f.life -= dt; if (f.life <= 0) { W8.fx.splice(i, 1); continue; }
    pSeg(f.a, f.b, .025, 1, .85, .45, 2.2);
    if (f.big) pSph(f.flash[0], f.flash[1], f.flash[2], G.t * 9, .28, .28, .28, [1, .8, .35], 3);
  }
}
function drawGunInHand(id, hand, dir, yaw) {
  if (id === "fist") return;
  if (id === "grenade") { pSph(hand[0], hand[1], hand[2], 0, .13, .15, .13, [.25, .3, .2]); return; }
  const w = WEAPONS[id], col = [.08, .08, .09], L = id === "bat" ? .85 : id === "pistol" ? .22 : id === "smg" ? .42 : .8;
  if (id === "bat") { pCyl(hand, [hand[0] + dir[0] * L, hand[1] + dir[1] * L, hand[2] + dir[2] * L], .06, [.55, .38, .2]); return; }
  const f = [Math.sin(yaw), 0, -Math.cos(yaw)], aiming = W8.aimT > 0 || W8.fire;
  const dd = aiming ? f : V3.norm([dir[0] * .6 + f[0] * .4, dir[1] * .6, dir[2] * .6 + f[2] * .4]);
  const b = [hand[0] + dd[0] * L, hand[1] + dd[1] * L + .03, hand[2] + dd[2] * L];
  pSeg([hand[0] - dd[0] * (w.two ? .2 : .03), hand[1] + .04, hand[2] - dd[2] * (w.two ? .2 : .03)], b, w.two ? .07 : .05, col[0], col[1], col[2], 0, .1);
  pSeg(hand, [hand[0], hand[1] - .1, hand[2]], .045, col[0], col[1], col[2]);
  if (id === "shotgun" || id === "rifle") pSeg([hand[0] + dd[0] * .1, hand[1] + .02, hand[2] + dd[2] * .1], [hand[0] + dd[0] * .35, hand[1] + .02, hand[2] + dd[2] * .35], .06, .35, .22, .12);
}
// armurerie
function gunMenu() {
  armsInit();
  const it = [], ammo = [], guns = [];
  for (const id of WORDER.slice(1)) {
    const w = WEAPONS[id]; if (w.throw) continue;                       // les grenades sont dans l'équipement
    if (GS.arms[id] == null) guns.push({ label: w.name + " — " + fmt(w.price), act: () => buy(w.price, () => { GS.arms[id] = w.melee ? 1 : w.ammoPack; GS.cur = id; toast(w.name + " achetée · touche " + w.k + " pour la prendre", "#7dff7a"); }) });
    else if (!w.melee) ammo.push({ label: "Balles pour " + w.name + " (+" + w.ammoPack + ") — " + fmt(w.ammoPrice) + " · tu en as " + ammoOf(id), act: () => buy(w.ammoPrice, () => { GS.arms[id] += w.ammoPack; toast("+" + w.ammoPack + " balles pour " + w.name, "#7dff7a"); }), keep: true });
  }
  if (ammo.length) it.push({ label: "— MUNITIONS —" }, ...ammo);
  if (guns.length) it.push({ label: "— ARMES —" }, ...guns);
  it.push({ label: "— ÉQUIPEMENT —" }, ...gearItems("guns"));
  it.push({ label: "Fermer", act: closeMenu });
  openMenu("ARMURERIE CALIBRE", it);
}
