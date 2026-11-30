"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · la ville vivante
   Quartier chic (villas de luxe gardées), zone industrielle (entrepôts,
   usines), stations-service, maisons où l'on peut entrer (cambrioler ou
   acheter), commissariats avec des agents qui font leur ronde,
   événements au hasard (bagarres, accidents, braquages, arrestations,
   courses), racket des passants.
   ===================================================================== */

/* ---------- les quartiers (appelé pendant la génération de l'île) ---------- */
const RICH = (i, j) => i >= 12 && j <= 2;                 // « Les Hauts de Corail » au nord-est
const INDUS = (i, j) => i >= 13 && j >= 6 && j <= 9;        // le port industriel à l'est
function lifeLot(lot, addB, r, venue) {
  if (venue) return 0;
  const { i, j } = lot, x0 = lot.x0, z0 = lot.z0;
  if (RICH(i, j)) {
    lot.type = 7; lot.villas = [];
    const nz = j % 2 ? 1 : -1;                                // la façade regarde une rue
    for (let a = 0; a < 2; a++) {
      const cx = x0 + 31.5 + a * 37, cz = z0 + 50 - nz * 6, w = 21 + r() * 4, d = 13 + r() * 3, h = 7.2;
      addB(lot.boxes, cx, cz, w, d, h, r() < .5 ? 0 : 3);
      const wx = cx + (a ? -1 : 1) * (w / 2 - 4), wz = cz - nz * (d / 2 + 4);
      addB(lot.boxes, wx, wz, 8, 8, 3.6, 3);
      const v = { x: cx, z: cz, w, d, h, nx: 0, nz, lot, a, pool: [cx + (a ? 4 : -4), cz - nz * (d / 2 + 12)] };
      v.door = [cx, cz + nz * (d / 2 + 1.6)]; v.id = "v" + i + "_" + j + "_" + a; v.price = 450000 + Math.round(r() * 8) * 50000; v.sale = r() < .5;
      lot.villas.push(v); WORLD.villas.push(v);
    }
    return 4;
  }
  if (INDUS(i, j)) {
    lot.type = 8; lot.indus = [];
    if ((i + j) % 2) {                                         // deux grands entrepôts
      for (const b of [-1, 1]) { const z = z0 + 50 + b * 19; addB(lot.boxes, x0 + 50, z, 62, 26, 10, 2, 2); lot.indus.push({ kind: "ware", x: x0 + 50, z, w: 62, d: 26 }); }
    } else {                                                   // une usine avec cheminées et cuves
      addB(lot.boxes, x0 + 42, z0 + 46, 46, 34, 15, 2, 2); addB(lot.boxes, x0 + 74, z0 + 30, 14, 20, 22, 1);
      lot.indus.push({ kind: "factory", x: x0 + 42, z: z0 + 46 });
      for (const k of [0, 1]) WORLD.chimneys.push([x0 + 30 + k * 12, 34, z0 + 70]);
    }
    WORLD.indus.push(lot);
    return 2;
  }
  return 0;
}
function decorateLife(r) {
  const glass = [.35, .5, .6];
  for (const v of WORLD.villas) {
    const { x, z, w, d, h, nz } = v, top = [.93, .92, .9];
    pBox(x, h + .15, z, 0, w + 1.2, .3, d + 1.2, top[0], top[1], top[2]);                      // toit-terrasse
    pBox(x, h + .7, z, 0, w + 1, .9, .08, .5, .65, .75, -1);                                    // garde-corps vitré
    for (let k = -2; k <= 2; k++) for (const fl of [0, 1]) pBox(x + k * w / 5.6, 1.7 + fl * 3.4, z + nz * (d / 2 + .04), 0, w / 6.4, 2.3, .06, glass[0], glass[1], glass[2], -1);
    pBox(x, 3.45, z + nz * (d / 2 + 1.2), 0, w * .55, .18, 2.6, top[0], top[1], top[2]);       // auvent
    for (const s of [-1, 1]) pCyl([x + s * w * .25, 0, z + nz * (d / 2 + 2.3)], [x + s * w * .25, 3.4, z + nz * (d / 2 + 2.3)], .25, [.9, .9, .88]);
    pBox(x, 1.15, z + nz * (d / 2 + .06), 0, 1.6, 2.3, .1, .3, .2, .12, -2);                   // porte
    const [px, pz] = v.pool;                                                                  // piscine
    pBox(px, .05, pz, 0, 11, .12, 5.4, .92, .92, .9); pBox(px, .1, pz, 0, 10, .06, 4.4, .15, .65, .85, .5);
    for (const s of [-1, 1]) { pBox(px + s * 3, .35, pz + nz * 4, 0, .8, .25, 2, .95, .95, .95, -4); }
    const lx0 = v.lot.x0 + 13 + v.a * 37, lx1 = lx0 + 37, lz0 = v.lot.z0 + 13, lz1 = v.lot.z0 + 87, fz = nz > 0 ? lz1 : lz0, bz = nz > 0 ? lz0 : lz1;
    const wall = (wx, wz, ww, wd) => { pBox(wx, .9, wz, 0, ww, 1.8, wd, .88, .85, .78); pBox(wx, 1.85, wz, 0, ww + .1, .12, wd + .1, .6, .58, .55); WORLD.specials.push({ x: wx, z: wz, w: ww, d: wd, h: 1.9 }); };
    wall((lx0 + lx1) / 2, bz, 37, .4); wall(lx0, (lz0 + lz1) / 2, .4, 74); wall(lx1, (lz0 + lz1) / 2, .4, 74);
    wall(lx0 + 8, fz, 16, .4); wall(lx1 - 8, fz, 16, .4);                                       // portail au milieu
    for (const s of [-1, 1]) { pBox(x + s * 2.8, 1.3, fz, 0, .7, 2.6, .7, .8, .78, .72); pBox(x + s * 2.8, 2.7, fz, 0, .3, .3, .3, 1, .9, .6, 6); }
    for (const s of [-1, 1]) palm(x + s * 13, fz - nz * 4, r, true);
    palm(px + 7, pz, r, false); tree(x - 9, z - nz * (d / 2 + 18), .8, r() * 6);
    WORLD.richCars.push([x + (v.a ? 9 : -9), fz - nz * 7, Math.PI / 2]);
  }
  for (const lot of WORLD.indus) {
    const x0 = lot.x0, z0 = lot.z0;
    for (const b of lot.indus) if (b.kind === "ware") {
      for (let k = -2; k <= 2; k++) pBox(b.x + k * 11, 2.6, b.z + (b.z > z0 + 50 ? -1 : 1) * 13.05, 0, 6, 5, .12, .62, .64, .66);   // portes roulantes
      pBox(b.x, 10.3, b.z, 0, b.w + .6, .6, b.d + .6, .5, .52, .55);
    } else {
      for (const c of WORLD.chimneys) if (Math.abs(c[0] - x0 - 36) < 20 && Math.abs(c[2] - z0 - 70) < 4) { pCyl([c[0], 0, c[2]], [c[0], c[1], c[2]], 3, [.55, .3, .25]); pCyl([c[0], c[1] - 3, c[2]], [c[0], c[1] - 2.4, c[2]], 3.3, [.9, .9, .9]); WORLD.specials.push({ x: c[0], z: c[2], w: 3, d: 3, h: c[1] }); }
      for (const k of [0, 1]) { const tx = x0 + 80, tz = z0 + 58 + k * 12; pCyl([tx, 0, tz], [tx, 9, tz], 9, [.8, .8, .78]); WORLD.specials.push({ x: tx, z: tz, w: 9, d: 9, h: 9 }); }
    }
    if (lot.indus[0].kind === "factory") for (let k = 0; k < 6; k++) {          // conteneurs empilés
      const cx = x0 + 16 + (k % 3) * 7, cz = z0 + (k < 3 ? 16 : 80), col = pickR([[.7, .2, .15], [.15, .35, .6], [.2, .5, .3], [.8, .55, .15]]), hgt = 1 + ((r() * 2) | 0);
      for (let s = 0; s < hgt; s++) pBox(cx, 1.3 + s * 2.6, cz, Math.PI / 2, 12, 2.6, 2.4, col[0] * (s ? .9 : 1), col[1], col[2]);
      WORLD.specials.push({ x: cx, z: cz, w: 2.4, d: 12, h: 2.6 * hgt });
    }
    for (const [ax, az, bx, bz] of [[x0 + 12, z0 + 12.5, x0 + 88, z0 + 12.5], [x0 + 12, z0 + 87.5, x0 + 88, z0 + 87.5]])
      for (let t = 0; t <= 16; t++) pCyl([ax + (bx - ax) * t / 16, 0, az], [ax + (bx - ax) * t / 16, 2.4, az], .08, [.5, .5, .5]);
  }
  for (const v of WORLD.venues) if (v.kind === "gas") {          // stations-service : auvent, pompes, totem des prix
    const n = [v.nx, v.nz], t = [-v.nz, v.nx], P = (a, b) => [v.face[0] + n[0] * a + t[0] * b, v.face[1] + n[1] * a + t[1] * b];
    let q = P(13, 0); pBox(q[0], 5.3, q[1], v.yaw, 18, .5, 11, .95, .95, .95); pBox(q[0], 5.05, q[1], v.yaw, 18.2, .12, 11.2, .1, .55, .3, 1.2);
    for (const a of [9, 17]) for (const b of [-7, 7]) { q = P(a, b); pCyl([q[0], 0, q[1]], [q[0], 5.1, q[1]], .4, [.85, .85, .85]); }
    for (const b of [-4, 4]) { q = P(13, b); pBox(q[0], .15, q[1], v.yaw, 1.4, .3, 6, .7, .7, .7); for (const a of [11, 15]) { const p2 = P(a, b); pBox(p2[0], 1, p2[1], v.yaw, .8, 1.7, .5, .1, .45, .25); pBox(p2[0], 1.35, p2[1], v.yaw + Math.PI / 2, .3, .35, .82, .9, .95, .9, .8); WORLD.specials.push({ x: p2[0], z: p2[1], w: 1, d: 1, h: 1.8 }); } }
    q = P(24, 10); pBox(q[0], 3.5, q[1], v.yaw, .4, 7, .4, .3, .3, .3); pBox(q[0], 6.2, q[1], v.yaw, 2.6, 2.8, .3, .1, .45, .25); pBox(q[0], 6.2, q[1], v.yaw, 2.2, 2.2, .34, 1, .85, .2, 1.4);
  }
}

/* ---------- les maisons où l'on peut entrer ---------- */
const HOMES = [];
function homesInit() {
  HOMES.length = 0;
  for (const col of WORLD.lots) for (const lot of col) (lot.houses || []).forEach((h, k) => {
    const px = h.x + h.nx * (h.w / 2), pz = h.z + h.nz * (h.d / 2), id = "h" + lot.i + "_" + lot.j + "_" + k, hh = (lot.i * 7 + lot.j * 13 + k * 5) % 10;
    HOMES.push({ id, kind: "home", rich: false, name: "Maison", lot, nx: h.nx, nz: h.nz, door: [px + h.nx * 1.5, pz + h.nz * 1.5], yaw: yawTo(h.nx, h.nz), col: [1, .85, .4], sale: hh === 3, price: 60000 + hh * 9000 });
  });
  for (const v of WORLD.villas) {                              // un garde au portail de chaque villa
    const fz = v.nz > 0 ? v.lot.z0 + 87 : v.lot.z0 + 13, u = newUnit("guard", v.x + 4, fz - v.nz * 2.5, "idle"); u.home = true; u.homeMode = "idle"; u.yaw = yawTo(0, v.nz);
  }
  for (const v of WORLD.villas) HOMES.push({ id: v.id, kind: "home", rich: true, name: "Villa des Hauts de Corail", lot: v.lot, nx: 0, nz: v.nz, door: v.door, yaw: yawTo(0, v.nz), col: [1, .8, .3], sale: v.sale, price: v.price });
}
function homeLabel(h) { return GS.homes && GS.homes[h.id] ? "Entrer chez toi" : h.sale ? "Entrer : " + h.name + " à vendre (" + fmt(h.price) + ") — ou la cambrioler" : "Entrer dans la " + (h.rich ? "villa (gardée, alarme)" : "maison") + " (cambrioler)"; }
function buildHome(I, v, room, box, deco, npc, lamps, sofa, bed, tv, plant, r) {
  const own = GS.homes && GS.homes[v.id], rich = v.rich;
  if (rich) {
    room(26, 18, 4.4, [.9, .88, .84], [.95, .94, .9], [.97, .97, .97], -5);
    lamps([-8, 0, 8], [-4, 4], 4.4);
    sofa(-6, 1, 0, [.85, .85, .82], 4); sofa(-6, -3.2, Math.PI, [.85, .85, .82], 4); box(-6, -1.1, 2, 1, .4, [.3, .22, .15]); tv(-6, -8.85, 3.2);
    bed(7.5, -5.5, true); box(10.5, 3, 1, 4, 2.2, [.35, .25, .18]); plant(-12, -8); plant(12, -8); plant(-12, 8);
    box(4, 4, 6, 1.2, 1, [.95, .95, .95]); deco(() => { pBox(0, 2.2, -8.95, 0, 10, 3, .05, .5, .7, .9, .6); pBox(-12.9, 2.2, 0, 0, .05, 2.6, 3, .7, .55, .2, 1.1); });
  } else {
    room(14, 11, 2.9, [.55, .38, .24], [.9, .87, .8], [.96, .96, .96], -2);
    lamps([-3, 3], [0], 2.9);
    sofa(-3, 1.4, 0, pickR([[.35, .3, .45], [.5, .25, .2], [.3, .4, .35]])); tv(-3, -5.35, 2); bed(4.4, -3, false);
    box(5.8, 3.2, 1.2, 3.4, .95, [.9, .9, .9]); plant(-6.2, -4.6); box(-6.2, 2.5, .8, 2, 2.1, [.45, .3, .2]);
  }
  // ---- déco supplémentaire : intérieurs plus beaux ----
  if (rich) {
    deco(() => {
      pBox(-6, .03, -1, 0, 8, .02, 6, .55, .14, .16, -3);                                   // grand tapis
      for (const [ax, acol] of [[-6, [.2, .4, .6]], [0, [.6, .2, .25]], [6, [.85, .7, .3]]]) pBox(ax, 2.6, -8.9, 0, 2.2, 1.5, .06, acol[0], acol[1], acol[2], .3); // tableaux (mur du fond)
      pBox(0, 4.3, 0, 0, 1.1, .12, 1.1, .95, .9, .6, 1.4); for (const [dx2, dz2] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]]) pBox(dx2, 4, dz2, 0, .06, .4, .06, .95, .85, .5, .9); // lustre
    });
    box(12, -2, .7, 5, 2.4, [.4, .3, .2]); deco(() => { for (let k = 0; k < 12; k++) { const c = [[.7, .2, .2], [.2, .4, .7], [.3, .6, .3], [.75, .6, .2]][k % 4]; pBox(11.7, .7 + (k % 4) * .5, -3.8 + ((k / 4) | 0) * 1.6, 0, .16, .42, .9, c[0], c[1], c[2]); } }); // bibliothèque
    box(-11.5, 5.5, 4.5, 1.3, .95, [.75, .72, .68]); deco(() => { pBox(-11.5, 1.45, 5.5, 0, 4, .1, .9, .85, .82, .78); for (let k = -1; k <= 1; k++) pBox(-11.5 + k * 1.3, 1.1, 4.4, 0, .3, .5, .3, .9, .3, .2); }); // comptoir cuisine + tabourets
    plant(11, 7, 1.2);
  } else {
    deco(() => {
      pBox(-3, .03, 0, 0, 4.5, .02, 3.2, .3, .22, .45, -3);                                  // tapis
      pBox(2, 2, -5.3, 0, 1.6, 1.1, .06, .65, .55, .3, .3); pBox(-5, 2.2, -5.3, 0, 1.2, .9, .06, .2, .45, .55, .3); // tableaux
    });
    box(6.2, -1, .6, 3, 2.1, [.4, .3, .2]); deco(() => { for (let k = 0; k < 8; k++) { const c = [[.7, .2, .2], [.2, .4, .7], [.3, .6, .3]][k % 3]; pBox(5.95, .7 + (k % 4) * .5, -2.2 + ((k / 4) | 0) * 1.4, 0, .14, .42, .7, c[0], c[1], c[2]); } }); // bibliothèque
    box(-5.7, 4.3, 3, 1, .95, [.8, .78, .74]); deco(() => pBox(-5.7, 1.45, 4.3, 0, 2.6, .1, .8, .85, .82, .78)); // comptoir cuisine
    plant(6, 4.4, 1);
  }
  if (own) {
    homeStations(I, rich ? 7.5 : 4.4, rich ? -3.6 : -1.1, rich ? 10 : -5.4, rich ? 1 : 2.5, rich ? 4 : 5.8, rich ? 2.8 : 1.6);
    I.stations.push({ x: rich ? -1 : -.5, z: rich ? -6 : -4, label: "PC : boutique en ligne (livré à domicile)", act: pcShop });
    return;
  }
  if (!rich && (v.lot.i + v.lot.j) % 2) npc(-3, 1.4, Math.PI, "sit");
  if (rich) for (const [x, z] of [[-9, 6], [9, 6], [0, -6]]) { const u = newUnit("guard", x, z, "idle"); u.world = "inside"; u.home = true; u.homeMode = "idle"; }
  const loot = rich ? [[-10.5, 3, "Coffre-fort mural"], [10, -1, "Bijoux de la chambre"], [4, 2.6, "Tiroirs de la cuisine"], [-2, -7, "Collection de montres"]]
    : [[-6.2, 1.2, "Fouiller l'armoire"], [4.4, -1.2, "Fouiller la table de nuit"], [5, 1.6, "Fouiller la cuisine"]];
  loot.forEach(([x, z, name], k) => I.stations.push({ x, z, label: () => burgledEmpty(v.id + k) ? name + " (déjà vidé — se remplira dans " + (2 - (GS.day - GS.burgled[v.id + k])) + " j)" : name + " (cambrioler)", act: () => burgleStart(v, k, name) }));
  if (v.sale) I.stations.push({ x: 0, z: I.d / 2 - 3, label: "Acheter cette " + (rich ? "villa" : "maison") + " — " + fmt(v.price), act: () => buy(v.price, () => { GS.homes = GS.homes || {}; GS.homes[v.id] = 1; addXP(rich ? 3000 : 800); bigMsg("CHEZ TOI !"); toast("Elle est à toi : lit pour sauvegarder, garde-robe, et un PC pour commander à domicile", "#7dff7a"); exitInterior(); }) });
}
function burgledEmpty(key) { return !!(GS.burgled && GS.burgled[key] != null && GS.day - GS.burgled[key] < 2); }   // les maisons cambriolées se regarnissent au bout de 2 jours
function burgleStart(v, k, name) {
  GS.burgled = GS.burgled || {};
  if (burgledEmpty(v.id + k)) { toast("Déjà vidé : reviens dans quelques jours, ça se regarnit tout seul."); return; }
  if (ROB && ROB.kind === "house" && ROB.k != null) return;
  if (!ROB || ROB.kind !== "house") ROB = { kind: "house", v, t: 0, alarm: false, alarmT: 0, got: 0 };
  Object.assign(ROB, { k, name, kt: 0 }); sfx("click");
  if (v.rich && !ROB.alarm) { ROB.alarm = true; ROB.alarmT = 0; alarmSound(); toast("ALARME ! Les gardes arrivent, la police est prévenue", "#ff5a6a"); for (const u of UNITS) if (u.world === "inside" && u.mode === "idle") u.mode = "chase"; }
}
function houseRobUpdate(dt, R) {
  if (G.world !== "inside" || !INT || INT.venue !== R.v) {
    if (R.got) { toast("Cambriolage : " + fmt(R.got) + " empochés", "#7dff7a"); addXP(Math.round(R.got / 25)); GS.stats.burgle = (GS.stats.burgle || 0) + 1; }
    ROB = null; return;
  }
  R.t += dt;
  if (R.alarm) { R.alarmT += dt; if (R.alarmT > 10 && GS.wanted < 2) setWanted(2); }
  else if (R.got && !R.v.rich && INT.npcs.length) { R.alarmT += dt; if (R.alarmT > 7 && GS.wanted < 1) { setWanted(1); toast("L'habitant a appelé la police !", "#ff5a6a"); } }
  if (R.k == null) return;
  const s = INT.stations.find(st => typeof st.label === "function" && st.label().startsWith(R.name));
  if (!s || Math.hypot(PL.x - s.x, PL.z - s.z) > 2.6) { R.k = null; G.missionText = "Fouille interrompue"; return; }
  R.kt += dt; G.missionText = R.name + "… " + Math.min(100, Math.round(R.kt / 2.5 * 100)) + " %";
  if (R.kt >= 2.5) {
    const cash = Math.round((R.v.rich ? rnd(900, 6000) : rnd(60, 450)) / 10) * 10; R.got += cash; money(cash); GS.burgled[R.v.id + R.k] = GS.day; sfx("chime");
    let extra = ""; if (Math.random() < (R.v.rich ? .5 : .2)) { const it = pickR(["dmg", "hp", "spd"]); GS.pills = GS.pills || {}; GS.pills[it] = (GS.pills[it] || 0) + 1; extra = " + une pilule " + PILLS[it].name; }
    if (Math.random() < .15) { armsInit(); GS.arms.pistol = (GS.arms.pistol || 0) + 24; extra += " + des balles de pistolet"; }
    toast("+" + fmt(cash) + extra, "#7dff7a"); if (!R.v.rich && INT.npcs.length) { INT.npcs[0].pose = "idle"; } R.k = null;
  }
}

/* ---------- la police de quartier ---------- */
function beatInit() {
  for (const v of WORLD.venues) if (v.kind === "police") { v.beatT = 0; for (let k = 0; k < 2; k++) spawnBeat(v); }
}
function spawnBeat(v) {
  const u = newUnit("cop", v.door[0] + rnd(-2, 2), v.door[1] + rnd(-1, 1), "beat"); u.home = true; u.homeMode = "beat"; u.station = v;
  u.li = v.lot.i; u.lj = v.lot.j; u.bt = perimT(u.li, u.lj, u.x, u.z); u.hopT = 40 + Math.random() * 40; return u;
}
function beatStep(u, dt, d) {
  u.hopT -= dt;
  if (u.hopT <= 0) {                                          // on change de pâté de maisons
    u.hopT = 50 + Math.random() * 50; const ni = clamp(u.li + pickR([-1, 0, 1]), 0, 15), nj = clamp(u.lj + pickR([-1, 0, 1]), 0, 15);
    if (!(ni <= 2 && nj <= 2)) { u.li = ni; u.lj = nj; u.bt = perimT(u.li, u.lj, u.x, u.z); }
  }
  let q = perim(u.li, u.lj, u.bt), ex = q[0] - u.x, ez = q[1] - u.z;
  if (Math.hypot(ex, ez) < 1.2) { u.bt += 2; q = perim(u.li, u.lj, u.bt); ex = q[0] - u.x; ez = q[1] - u.z; }
  if (GS.wanted >= 1 && d < 55) u.mode = "chase";
  return { ty: yawTo(ex, ez), sp: 1.45 };
}

/* ---------- les passants : bagarres, courses, racket ---------- */
function lifeNPC(n, dt, p) {
  const P = (x, z, sp) => { const ex = x - n.x, ez = z - n.z, e = Math.hypot(ex, ez); if (e > .2) { n.x += ex / e * sp * dt; n.z += ez / e * sp * dt; n.yaw = yawTo(ex, ez); n.ph += dt * (2 + sp * 1.6); } return e; };
  const done = () => { n.life = false; n.bag = n.bag || false; if (n.car) { n.car.driver = n.carLook; n.mode = "gone"; return; } if (n.temp) { n.mode = "gone"; return; } n.mode = n.i === undefined ? "plaza" : "back"; n.timer = 0; };
  n.punchT = Math.max(0, (n.punchT || 0) - dt);
  switch (n.mode) {
    case "brawl": {
      const f = n.foe; n.timer -= dt; if (n.car && n.car.ai) n.car.ai.wreck = Math.max(n.car.ai.wreck, 1.5);
      if (!f || f.mode !== "brawl" || n.timer <= 0) { say(n, pickR(["Et ne reviens pas !", "Pfff…", "La prochaine fois…"]), 2); done(); break; }
      const e = P(f.x, f.z, 3.2); if (e < 1.3) { n.yaw = yawTo(f.x - n.x, f.z - n.z); if ((n.hitT = (n.hitT || 0) - dt) <= 0) { n.hitT = .7 + Math.random() * .6; n.punchT = .25; f.hp = (f.hp == null ? 100 : f.hp) - rnd(6, 16);
        if (Math.hypot(n.x - p[0], n.z - p[2]) < 40) tone("sine", 170, 70, .1, .5);
        if (f.hp <= 0) { f.hp = 100; f.mode = "down"; f.timer = 8; f.rot = 0; f.vx = f.vz = 0; f.vy = 1; f.life = false; say(n, pickR(["Ça t'apprendra !", "K.O. !"]), 2.5); } } }
      npcPush(n); break;
    }
    case "stand": n.timer -= dt; if (n.car && n.car.ai) n.car.ai.wreck = Math.max(n.car.ai.wreck, 1.5); if (n.timer <= 0) done(); break;
    case "shopping": { const v = n.shop; if (P(v.door[0], v.door[1], n.spd || 1.2) < .6) { n.mode = "inshop"; n.timer = 8 + Math.random() * 14; } break; }
    case "inshop": n.timer -= dt; if (n.timer <= 0) { n.bag = true; n.x = n.shop.door[0]; n.z = n.shop.door[1]; done(); } break;
    case "mugged": n.timer -= dt; n.yaw += angDiff(yawTo(p[0] - n.x, p[2] - n.z), n.yaw) * Math.min(1, dt * 6);
      if (n.timer <= 0) { n.life = false; n.mode = "flee"; n.timer = 6; const e = Math.hypot(n.x - p[0], n.z - p[2]) || 1; n.vx = (n.x - p[0]) / e; n.vz = (n.z - p[2]) / e; say(n, pickR(["Au secours ! On m'a volé !", "Police !!", "Espèce de voyou !"]), 2.5); } break;
    case "robber": {
      n.timer -= dt; n.aimT = Math.max(0, (n.aimT || 0) - dt); const e = P(n.dest[0], n.dest[1], 5.6); npcPush(n);
      if ((n.shootT = (n.shootT || 2) - dt) <= 0) { n.shootT = 1.4 + Math.random(); const c = UNITS.find(u => u.target === n && u.mode === "chase" && Math.hypot(u.x - n.x, u.z - n.z) < 30);
        if (c) { n.aimT = .5; shootFx([n.x, 1.4, n.z], [c.x, 1.2, c.z], true); if (Math.hypot(n.x - p[0], n.z - p[2]) < 90) gunSound(WEAPONS.pistol); if (Math.random() < .2) unitDownNoStar(c); } }
      if (e < 2 || n.timer <= 0) { if (!nearCamNPC(n)) { n.mode = "gone"; n.life = false; } else n.dest = [n.x + rnd(-80, 80), n.z + rnd(-80, 80)]; }
      break;
    }
  }
}
const nearCamNPC = n => { const e = G.cam ? G.cam.eye : playerPos(); return Math.hypot(n.x - e[0], n.z - e[2]) < 90; };
function unitDownNoStar(u) { u.mode = "down"; u.timer = 18; u.rot = 0; }
function lifeDrawNPC(n, far) {
  if (n.mode === "inshop") return true;
  if (n.mode === "brawl") { drawHuman(n.x, n.y, n.z, n.yaw, n.look, n.ph, .7, n.punchT > 0 ? "punch" : "walk", 0, 0, far); return true; }
  if (n.mode === "mugged") { drawHuman(n.x, n.y, n.z, n.yaw, n.look, 0, 0, "hands", 0, 0, far); return true; }
  if (n.mode === "robber") { drawHuman(n.x, n.y, n.z, n.yaw, n.look, n.ph, 1, n.aimT > 0 ? "aim" : "walk", 0, 0, far, far ? null : { weapon: "pistol" });
    if (far < 2) { const s = Math.sin(n.yaw), c = Math.cos(n.yaw); pSph(n.x - s * .35 + c * .3, 1.05, n.z + c * .35 + s * .3, n.yaw, .45, .5, .4, [.85, .8, .7]); } return true; }
  return false;
}
function drawBag(n, far) {
  if (far >= 2) return; const c = Math.cos(n.yaw), s = Math.sin(n.yaw);
  pBox(n.x + c * .36, .62, n.z + s * .36, n.yaw, .1, .38, .3, .92, .88, .78); pBox(n.x + c * .36, .86, n.z + s * .36, n.yaw, .04, .1, .2, .3, .2, .1);
}
// racket : arme à feu en main près d'un passant
function lifeOffers(offer, p) {
  if (PL.mode === "foot" && G.world === "real") {
    const armed = !curW().melee;
    for (const n of NPCS) {
      if (Math.abs(n.x - p[0]) > 3 || Math.abs(n.z - p[2]) > 3) continue;
      const d = Math.hypot(n.x - p[0], n.z - p[2]); if (d > 2.2) continue;
      if (armed && !n.mugged && (n.mode === "walk" || n.mode === "plaza" || n.mode === "talk" || n.mode === "wait" || n.mode === "cross" || n.mode === "back" || n.mode === "shopping")) offer("Racketter (prendre son argent)", () => mug(n), d + .4);
      else if ((n.mode === "down" || n.mode === "hurt") && !n.looted) offer("Fouiller ses poches", () => { n.looted = true; const c = Math.round(rnd(5, 120)); money(c); toast("+" + fmt(c)); addHeat(.5, copNear(50)); }, d + .3);
    }
    for (const h of HOMES) { const d = Math.hypot(h.door[0] - p[0], h.door[1] - p[2]); if (d < 2.2) offer(homeLabel(h), () => enterVenue(h), d); }
  }
}
function mug(n) {
  if (n.mugged || n.mode === "mugged") return;                 // un passant ne se fait racketter qu'une seule fois
  n.mugged = true;
  if (provoke(n)) { toast("Il ne se laisse pas faire !", "#ff5a6a"); return; }
  n.life = true; n.mode = "mugged"; n.timer = 2.2; W8.aimT = 2.2; say(n, pickR(["D'accord, d'accord ! Ne tirez pas !", "Prenez tout !", "Pitié…"]), 2.2);
  const c = Math.round(rnd(20, n.bag ? 320 : 220)); money(c); toast("Racket : +" + fmt(c)); addHeat(1, copNear(70) || UNITS.some(u => u.kind === "cop" && u.mode !== "down" && Math.hypot(u.x - PL.x, u.z - PL.z) < 40)); panic([PL.x, 0, PL.z], 12);
  GS.stats.mugs = (GS.stats.mugs || 0) + 1;
}

/* ---------- événements au hasard ---------- */
const EVENTS = [], LIFE_MODES = ["brawl", "shopping", "inshop", "mugged", "robber", "stand"];
function lifeUpdate(dt) {
  if (G.world !== "real") return;
  for (const v of WORLD.venues) if (v.kind === "police") {           // les agents sortent du commissariat
    v.beatT = (v.beatT || 0) - dt;
    if (v.beatT <= 0) { v.beatT = 45; if (UNITS.filter(u => u.station === v && u.mode !== "down").length < 2 && !nearCamU({ x: v.door[0], z: v.door[1] }, 25)) spawnBeat(v); }
  }
  for (let i = UNITS.length - 1; i >= 0; i--) { const u = UNITS[i]; if (u.station && u.mode === "down" && u.timer < -5) UNITS.splice(i, 1); }
  for (let i = EVENTS.length - 1; i >= 0; i--) if ((EVENTS[i].t -= dt) <= 0) EVENTS.splice(i, 1);
  if ((G.tmpT = (G.tmpT || 0) - dt) <= 0) {                        // on range les passants temporaires partis loin
    G.tmpT = 2;
    for (const n of NPCS) { if (n.spd == null) n.spd = 1.2; if (n.life && !LIFE_MODES.includes(n.mode)) n.life = false; }   // repasse en passant normal
    for (let i = NPCS.length - 1; i >= 0; i--) { const n = NPCS[i]; if (!n.temp) continue;
      if (n.car && n.mode !== "gone" && n.car.ai) n.car.ai.wreck = Math.max(n.car.ai.wreck, 2);
      if (!n.life && n.mode !== "down" && n.mode !== "gone" && !nearCamNPC(n)) n.mode = "gone";
      if (n.mode === "gone") { if (n.car && !n.car.driver) n.car.driver = n.carLook; if (!EVENTS.some(e => e.n === n) && !(QUEST && QUEST.steps.some(s => s.n === n))) NPCS.splice(i, 1); } }
  }
  // des passants vont faire leurs courses
  if ((G.shopT = (G.shopT || 0) - dt) <= 0) {
    G.shopT = 3; const p = playerPos();
    for (const v of WORLD.venues) if ((v.kind === "shop" || v.kind === "gas" || v.kind === "clothes" || v.kind === "burger") && Math.hypot(v.door[0] - p[0], v.door[1] - p[2]) < 180) {
      const n = NPCS.find(n => n.mode === "walk" && !n.life && Math.hypot(n.x - v.door[0], n.z - v.door[1]) < 30);
      if (n && Math.random() < .5) { n.mode = "shopping"; n.shop = v; n.life = true; break; }
    }
  }
  if ((G.evT = (G.evT == null ? 25 : G.evT) - dt) > 0 || MENU) return;
  G.evT = 14 + Math.random() * 18;
  const k = Math.random(); let ok = false;
  if (k < .07) ok = evBoss(); else if (k < .32) ok = evFight(); else if (k < .55) ok = evCrash(); else if (k < .78) ok = evRobbery(); else ok = evArrest();
  if (!ok) G.evT = 4;
}
function pickNPCAround(dmin, dmax, f) {
  const p = playerPos(), list = NPCS.filter(n => !n.life && (n.mode === "walk" || n.mode === "plaza") && (!f || f(n)) && Math.hypot(n.x - p[0], n.z - p[2]) > dmin && Math.hypot(n.x - p[0], n.z - p[2]) < dmax);
  return list.length ? pickR(list) : null;
}
function evFight() {
  const a = pickNPCAround(25, 140); if (!a) return false;
  let b = NPCS.find(n => n !== a && !n.life && (n.mode === "walk" || n.mode === "plaza") && Math.hypot(n.x - a.x, n.z - a.z) < 18);
  if (!b) return false;
  for (const [n, o] of [[a, b], [b, a]]) Object.assign(n, { mode: "brawl", foe: o, life: true, timer: 14 + Math.random() * 6, hp: 100, hitT: Math.random() });
  say(a, pickR(["Tu m'as bousculé !", "Répète un peu ?!", "C'était ma place !"]), 3); say(b, pickR(["Viens si t'es un homme !", "Tu vas voir !"]), 3);
  EVENTS.push({ x: a.x, z: a.z, t: 18, kind: "Bagarre" });
  const cop = UNITS.find(u => u.mode === "beat" && Math.hypot(u.x - a.x, u.z - a.z) < 90); if (cop) { cop.mode = "chase"; cop.target = a; cop.arrest = true; }
  return true;
}
function evCrash() {
  const p = playerPos(), cand = VEHS.filter(v => v.ai && v.ai.mode === "traffic" && v.world === "real" && v.driver && !v.ai.wreck && v.type !== "police" && v.type !== "bus" && Math.hypot(v.x - p[0], v.z - p[2]) > 50 && Math.hypot(v.x - p[0], v.z - p[2]) < 200);
  if (!cand.length) return false;
  const a = pickR(cand), b = VEHS.find(o => o !== a && o.ai && o.ai.mode === "traffic" && o.driver && !o.ai.wreck && o.type !== "police" && o.type !== "bus" && Math.hypot(o.x - a.x, o.z - a.z) < 30);
  const cars = b ? [a, b] : [a]; sfx("bump"); if (Math.hypot(a.x - p[0], a.z - p[2]) < 90) noise(.4, .8, "lowpass", 900, 120);
  const people = [];
  for (const v of cars) {
    v.dmg = Math.min(1, v.dmg + rnd(.45, .7)); v.ai.wreck = 26; v.honk = 3; v.vx = v.vz = 0;
    const side = v.T.bike ? 1.2 : v.T.w / 2 + .9, n = { look: v.driver, mode: v.T.bike ? "down" : "stand", x: v.x - Math.cos(v.yaw) * side, y: 0, z: v.z - Math.sin(v.yaw) * side, yaw: v.yaw + Math.PI / 2, ph: 0, timer: v.T.bike ? 9 : 20, vx: 0, vy: 1, vz: 0, rot: 0, say: "", sayT: 0, temp: true, car: v, carLook: v.driver, life: true, spd: 1.2 };
    v.driver = null; NPCS.push(n); people.push(n);
  }
  if (people.length === 2 && Math.random() < .55) { for (const [n, o] of [[people[0], people[1]], [people[1], people[0]]]) Object.assign(n, { mode: "brawl", foe: o, timer: 12, hp: 100 }); say(people[0], "Tu regardes pas où tu vas ?!", 3); }
  else for (const n of people) if (n.mode === "stand") say(n, pickR(["Ma voiture !!", "Oh non… le constat…", "Quelqu'un a vu ça ?"]), 3);
  EVENTS.push({ x: a.x, z: a.z, t: 22, kind: "Accident" });
  return true;
}
function evRobbery() {
  const p = playerPos(), list = WORLD.venues.filter(v => (v.kind === "shop" || v.kind === "gas" || v.kind === "bank") && Math.hypot(v.door[0] - p[0], v.door[1] - p[2]) > 50 && Math.hypot(v.door[0] - p[0], v.door[1] - p[2]) < 260);
  if (!list.length) return false;
  const v = pickR(list), lk = Object.assign(randLook(), { jacket: [.08, .08, .09], pants: [.1, .1, .12], beanie: [.05, .05, .06], top: "hoodie", hairStyle: "short" });
  const a = Math.random() * 6.28, n = { look: lk, mode: "robber", x: v.door[0], y: 0, z: v.door[1], yaw: 0, ph: 0, timer: 70, vx: 0, vy: 0, vz: 0, rot: 0, say: "", sayT: 0, temp: true, life: true, armed: true, robber: true, hp: 100, dest: [v.door[0] + Math.cos(a) * 170, v.door[1] + Math.sin(a) * 170], loot: v.kind === "bank" ? 2500 : 600, spd: 1.3 };
  NPCS.push(n); say(n, v.kind === "bank" ? "Personne ne bouge !!" : "Le fric, vite !!", 3);
  if (Math.hypot(v.door[0] - p[0], v.door[1] - p[2]) < 140) { alarmSound(); toast("Braquage en cours : " + v.name + " ! Arrête le voleur pour une récompense", "#ffd84a"); }
  for (let k = 0; k < 2; k++) { const u = newUnit("cop", n.x + rnd(-40, 40), n.z + rnd(-40, 40)); u.target = n; u.temp = true; }
  for (const u of UNITS) if (u.mode === "beat" && Math.hypot(u.x - n.x, u.z - n.z) < 150) { u.mode = "chase"; u.target = n; }
  const pc = VEHS.find(c => c.type === "police" && c.ai && c.ai.mode === "traffic" && Math.hypot(c.x - n.x, c.z - n.z) < 450 && !nearCam(c, 40));   // une voiture de police le prend en chasse
  if (pc) { pc.ai.mode = "hunt"; pc.ai.hunt = n; pc.siren = true; }
  EVENTS.push({ x: v.door[0], z: v.door[1], t: 40, kind: "Braquage", n });
  return true;
}
function evArrest() {
  const cop = UNITS.find(u => u.mode === "beat" && nearCamU(u, 200)); if (!cop) return false;
  const n = NPCS.find(n => !n.life && n.mode === "walk" && Math.hypot(n.x - cop.x, n.z - cop.z) < 40); if (!n) return false;
  n.life = true; n.mode = "stand"; n.timer = 25; say(n, pickR(["C'est pas moi !", "J'ai rien fait !"]), 3); cop.mode = "chase"; cop.target = n; cop.arrest = true; say(n, "Je suis innocent !", 2);
  EVENTS.push({ x: n.x, z: n.z, t: 15, kind: "Arrestation" });
  return true;
}
// un agent arrive au contact de sa cible
function arrestNPC(u, n) {
  if (u.arrest) { n.mode = "gone"; n.life = false; say(n, "Ok, ok…", 2); u.target = null; u.arrest = false; u.mode = u.home ? u.homeMode : "leave"; return true; }
  return false;
}
// le joueur neutralise un braqueur : récompense
function robberDown(n) {
  if (!n.robber || n.rewarded) return; n.rewarded = true;
  const r = n.loot; money(r); addXP(150); toast("Tu as arrêté un braqueur : " + fmt(r) + " de récompense !", "#7dff7a"); bigMsg("HÉROS DU QUARTIER");
  for (const u of UNITS) if (u.target === n) { u.target = null; u.mode = u.home ? u.homeMode : "leave"; }
}
function lifeBlips(out) {
  for (const e of EVENTS) out.push({ x: e.n ? e.n.x : e.x, z: e.n ? e.n.z : e.z, dot: e.kind === "Braquage" ? "#ffb000" : "#ff8a30", edge: e.kind === "Braquage", big: e.kind === "Braquage" });
  for (const v of WORLD.villas) if (v.sale && !(GS.homes && GS.homes[v.id])) out.push({ x: v.door[0], z: v.door[1], dot: "#ffd84a", small: true });
  for (const h of HOMES) if (GS.homes && GS.homes[h.id]) out.push({ x: h.door[0], z: h.door[1], t: "⌂", col: [.3, 1, .5], name: "Ta maison" });
}
function lifeDraw(cam) {
  const p = playerPos();
  for (const h of HOMES) if (Math.abs(h.door[0] - p[0]) < 40 && Math.abs(h.door[1] - p[2]) < 40 && PL.mode === "foot") drawMarker(h.door[0], 0, h.door[1], GS.homes && GS.homes[h.id] ? [.3, 1, .5] : h.sale ? [1, .85, .2] : h.rich ? [1, .45, .3] : [.8, .8, .8], .5);
  if ((G.chimT = (G.chimT || 0) - G.dt) <= 0) { G.chimT = .25; for (const c of WORLD.chimneys) if (Math.abs(c[0] - p[0]) < 400 && Math.abs(c[2] - p[2]) < 400) SMOKE.push({ x: c[0] + rnd(-.6, .6), y: c[1] + .5, z: c[2] + rnd(-.6, .6), s: 1.4, life: 4, dark: false }); }
  void cam;
}

/* ---------- l'intérieur d'un commissariat ---------- */
function buildPolice(I, v, room, box, deco, npc, lamps) {
  room(24, 16, 4, [.6, .62, .66], [.85, .87, .9], [.95, .95, .95], -3);
  lamps([-6, 6], [-3, 3], 4);
  box(0, -3, 10, 1.2, 1.1, [.25, .3, .45]); box(-8, 3, 3, 1.4, .8, [.4, .35, .3]); box(8, 3, 3, 1.4, .8, [.4, .35, .3]);
  deco(() => { for (let k = 0; k < 8; k++) pBox(-9 + k * .5, 1.6, -6.2, 0, .06, 3.2, .06, .3, .3, .32); pBox(0, 3.1, -7.95, 0, 7, 1, .05, .15, .25, .6, .6); pBox(0, 3.1, -7.9, 0, 3, .3, .05, .95, .95, .95, .9); });
  for (const [x, z] of [[0, -4.6], [-8, 4.6], [8, 4.6]]) { const u = newUnit("cop", x, z, "idle"); u.world = "inside"; u.home = true; u.homeMode = "idle"; u.yaw = Math.PI; }
  I.stations.push({ x: 0, z: -1.6, label: () => GS.wanted ? "Se rendre : amende " + fmt(300 * GS.wanted) + ", étoiles effacées" : "Accueil du commissariat",
    act: () => { if (!GS.wanted) { toast("Agent : Bonjour ! Pas de bêtises dehors, d'accord ?"); return; } buy(300 * GS.wanted, () => { setWanted(0); for (const u of UNITS) if (u.world === "inside") u.mode = "idle"; toast("Amende payée : ton casier est propre.", "#7dff7a"); }); } });
  void v; void npc;
}
function drawDistrictsOnMap(c) {
  c.save(); c.font = "700 26px Bahnschrift, 'Segoe UI', sans-serif"; c.textAlign = "center"; c.lineWidth = 5; c.strokeStyle = "#000";
  if (WORLD.villas.length) { const x = WORLD.villas.reduce((a, v) => a + v.x, 0) / WORLD.villas.length, z = WORLD.villas.reduce((a, v) => a + v.z, 0) / WORLD.villas.length; c.fillStyle = "#ffd84a"; c.strokeText("HAUTS DE CORAIL", x, z); c.fillText("HAUTS DE CORAIL", x, z); }
  if (WORLD.indus.length) { const x = WORLD.indus.reduce((a, l) => a + l.x0 + 50, 0) / WORLD.indus.length, z = WORLD.indus.reduce((a, l) => a + l.z0 + 50, 0) / WORLD.indus.length; c.fillStyle = "#c8c8c8"; c.strokeText("PORT INDUSTRIEL", x, z); c.fillText("PORT INDUSTRIEL", x, z); }
  c.restore();
}
