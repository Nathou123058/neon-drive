/* =====================================================================
   game-wild.js — vie sauvage, décors, ambiance & zone militaire navale
   (chargé après game-sim.js, avant game-main.js)
   - animaux qui se promènent : chiens, chats, pigeons, mouettes, papillons
   - un chien errant à adopter : il te suit partout (sauvegardé)
   - sons d'ambiance : oiseaux le jour, criquets/chouette la nuit, mouettes/ressac au bord de l'eau
   - beaucoup plus de décors : jardinières, stands de marché, terrasses, abribus, etc.
   - un NAVIRE DE GUERRE abordable au large + une BASE SOUS-MARINE à explorer
   Tout est défensif (try/catch dans les boucles) pour ne jamais casser le jeu.
   ===================================================================== */

/* ---------- constantes de la zone navale (au large, au-delà de la plage) ---------- */
const NAVY = { x: 250, z: 1180, deckY: 3.0, hullW: 26, hullL: 120, bridgeZ: 1162 };
const SUBB = { x: -190, z: 1110 };
const CARR = { x: -40, z: 1250, deckY: 4.0, hullW: 38, hullL: 150, islandZ: 1240 };     // porte-bombe nucléaire
const NZONE = { x0: -345, x1: 430, z0: 1080, z1: 1335 };                                 // zone militaire navale interdite
function inNavyZone(x, z) { return x > NZONE.x0 && x < NZONE.x1 && z > NZONE.z0 && z < NZONE.z1; }
let WILDSHIPUNITS = [], WILDNAVY = { snipers: [], subs: [], spawned: false };
// tourelles automatiques : sur le navire, le porte-avions, la base sous-marine ET la base militaire terrestre
const TURRETS = [
  { x: NAVY.x, y: NAVY.deckY + 1.1, z: NAVY.z + 42 }, { x: NAVY.x, y: NAVY.deckY + 1.1, z: NAVY.z - 32 },
  { x: CARR.x + CARR.hullW / 2 - 4, y: CARR.deckY + 1.1, z: CARR.z - 34 }, { x: CARR.x - 9, y: CARR.deckY + 1.1, z: CARR.z + 52 },
  { x: SUBB.x, y: 11.6, z: SUBB.z - 4 },
  { x: -650, y: 5, z: -650, land: true }, { x: -540, y: 5, z: -770, land: true }, { x: -760, y: 5, z: -540, land: true }
];
// Vague A — nouvelles unités de police, branchées sur le vrai système (chasse + on peut les combattre)
let WILDDOGS = [], WILDROCK = [], WILDSPIKES = [], WILDT2 = { spawn: 2, spike: 4 };
if (typeof UNIFORM !== "undefined") {
  UNIFORM.dogcop = { shirt: [.1, .2, .5], pants: [.08, .08, .12], jacket: [.12, .22, .55], beanie: [.1, .1, .14], shoes: [.05, .05, .06], top: "jacket", gun: "pistol" };
  UNIFORM.rocket = { shirt: [.3, .34, .22], pants: [.25, .28, .18], jacket: [.3, .34, .22], beanie: [.22, .25, .16], shoes: [.1, .1, .08], top: "jacket", gun: "rifle" };
  UNIFORM.minigun = { shirt: [.09, .09, .11], pants: [.07, .07, .08], jacket: [.13, .13, .15], beanie: [.1, .1, .12], shoes: [.05, .05, .06], top: "jacket", gun: "rifle" };
  UNIFORM.jetpack = { shirt: [.12, .22, .55], pants: [.1, .1, .14], jacket: [.14, .24, .6], beanie: [.92, .92, .96], shoes: [.05, .05, .06], top: "jacket", gun: "smg" };
  UNIFORM.drone = { shirt: [.2, .2, .22], pants: [.2, .2, .22], jacket: [.2, .2, .22], beanie: [.2, .2, .22], shoes: [.2, .2, .22], top: "tee", gun: "rifle" };
}
if (typeof UNIT_STATS !== "undefined") {
  UNIT_STATS.dogcop = { hp: 100, rate: 1.3, hit: .26, dmg: 8, range: 30 };
  UNIT_STATS.rocket = { hp: 150, rate: 3.5, hit: .3, dmg: 6, range: 95 };
  UNIT_STATS.minigun = { hp: 700, rate: .1, hit: .2, dmg: 5, range: 46 };
  UNIT_STATS.jetpack = { hp: 120, rate: .7, hit: .3, dmg: 9, range: 55 };
  UNIT_STATS.drone = { hp: 70, rate: .5, hit: .28, dmg: 6, range: 60 };
}
const WILDGUN = { dogcop: "pistol", rocket: "rifle", minigun: "rifle", jetpack: "smg", drone: "rifle" };
// Vague B — plongée sous-marine
const DIVESHOP = { x: 360, z: 902 };
let AQUA = [], POOLS = [], PDIVE = { d: 0, tip: false, buyTip: false };
// Vague C — aéroport + île + intérieur du navire
const AIRPORT = { x: -320, z: 858 };                 // terminal sur la promenade de la plage
const ISLAND = { x: -2600, z: 200 };                 // Île Paradis, au large
// Vague D — feuilles des buissons
let WILDLEAVES = [];
// polish — traces de drift + nouveaux véhicules
let SKIDS = [], WILDRIDE = { spawned: false };

/* ---------- petits utilitaires ---------- */
function wR(a, b) { return a + Math.random() * (b - a); }
function wChance(p, dt) { return Math.random() < p * dt; }
function wNearWater(x, z) { return Math.max(Math.abs(x), Math.abs(z)) > 760; }

/* =====================================================================
   1) DÉCORS STATIQUES (appelés une fois à la construction du monde)
   ===================================================================== */
function decorateWild(r) {
  try {
    wildReset();
    const inPlaza = (x, z) => Math.abs(x) < 100 && Math.abs(z) < 100;
    // jardinières fleuries le long de quelques avenues
    for (let l = 0; l <= 16; l += 2) for (let k = 0; k < 16; k++) {
      const along = -800 + 50 + k * 100 + 40, line = (l - 8) * 100;
      for (const s of [-1, 1]) {
        const x = line + s * 9.4, z = along;
        if (inPlaza(x, z) || Math.abs(x) > 790 || Math.abs(z) > 790 || Math.hypot(x, z) < 150) continue;
        if (r() < .5) planter(x, z, r);
      }
    }
    // terrasses de café près de la place (tables + parasols)
    for (const [cx, cz] of [[-120, 40], [120, 40], [-40, 130], [60, 130], [-130, -60], [130, -60]]) {
      cafe(cx, cz, r);
    }
    // marché sur la place : stands colorés avec bâches rayées
    const stallCols = [[.85, .2, .2], [.2, .5, .85], [.95, .7, .2], [.3, .7, .35], [.7, .3, .75]];
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * 6.28, d = 74;
      stall(Math.cos(a) * d, 45 + Math.sin(a) * d, a + Math.PI / 2, stallCols[k % stallCols.length]);
    }
    // bancs & bornes & bacs supplémentaires autour de la place
    for (let k = 0; k < 10; k++) { const a = k / 10 * 6.28; try { bench(Math.cos(a) * 88, 45 + Math.sin(a) * 88, a); } catch (e) { } }
    // abribus le long des grandes avenues
    for (const line of [-400, 400]) for (let k = -3; k <= 3; k++) {
      if (!k) continue; busStop(line + 9.5, k * 110, 0); busStop(line - 9.5, k * 110 + 40, Math.PI);
    }
    // bornes anti-voitures devant la place
    for (let k = 0; k < 24; k++) { const a = k / 24 * 6.28; bollard(Math.cos(a) * 98, 45 + Math.sin(a) * 98); }
    // plage : parasols, serviettes, poste de secours, barques
    for (let k = 0; k < 18; k++) {
      const bx = 300 + wR(-220, 220), bz = 905 + wR(0, 55);
      if (r() < .6) beachUmbrella(bx, bz, r); else towel(bx, bz, r);
    }
    lifeguard(170, 912); lifeguard(430, 912);
    // cabane de plongée + piscines des villas + récifs de corail
    diveHut(DIVESHOP.x, DIVESHOP.z);
    POOLS = []; if (WORLD && WORLD.villas) for (const v of WORLD.villas) if (v.pool) POOLS.push([v.pool[0], v.pool[1], 4.5]);
    for (let k = 0; k < 70; k++) { const a = wR(0, 6.28), d = 915 + wR(0, 200), cx = Math.cos(a) * d, cz = Math.sin(a) * d; if (Math.max(Math.abs(cx), Math.abs(cz)) < 905) continue; coral(cx, -8.6, cz); }
    // ---- AÉROPORT (promenade) + ÎLE PARADIS au large ----
    buildAirport(); buildIsland();
    if (WORLD && WORLD.venues && !WORLD.venues.some(v => v.kind === "warship")) {
      WORLD.venues.push({ kind: "warship", name: "Navire de guerre", icon: "🚢", door: [NAVY.x, NAVY.z + 10], nx: 0, nz: 1, yaw: Math.PI, col: [.6, .66, .72], id: "warship", lot: { i: 1, j: 1 } });
    }
    for (let k = 0; k < 20; k++) { const gx = 300 + wR(-260, 260), gz = 900 + wR(-4, 10); pBox(gx, .25, gz, wR(0, 6), wR(.3, .7), .25, wR(.3, .7), .92, .88, .72); } // galets/rochers

    // ---- NAVIRE DE GUERRE au large ----
    buildWarship();
    // ---- PORTE-BOMBE NUCLÉAIRE ----
    buildCarrier();
    // ---- BASE SOUS-MARINE : bouée/sas + sous-marin émergé ----
    buildSubStation();
    // ---- FOND MARIN (visible quand on plonge en sous-marin) ----
    pBox(0, -9, 0, 0, 1700, .3, 1700, .06, .14, .18);
    for (let k = 0; k < 40; k++) { const sx = wR(-1500, 1500), sz = wR(950, 1500); if (Math.max(Math.abs(sx), Math.abs(sz)) < 920) continue; pBox(sx, -8.5 + wR(0, .8), sz, wR(0, 6), wR(2, 9), wR(.4, 1.6), wR(2, 9), .08, .18, .2); } // rochers/relief du fond
    for (let k = 0; k < 24; k++) { const a = k / 24 * 6.28; pBox(NZONE.x0 + (NZONE.x1 - NZONE.x0) * (k / 24), -7, NZONE.z0 + wR(-4, 4), 0, 8, 4, .3, .9, .7, .1, .12); void a; } // ligne de bouées/barrage immergé de la zone
    // enregistrer la base sous-marine comme lieu visitable
    if (WORLD && WORLD.venues && !WORLD.venues.some(v => v.kind === "subbase")) {
      WORLD.venues.push({ kind: "subbase", name: "Base sous-marine", icon: "🌊", door: [SUBB.x, SUBB.z + 3], nx: 0, nz: 1, yaw: Math.PI, col: [.3, .7, 1], id: "subbase", lot: { i: 0, j: 0 } });
    }
  } catch (e) { }
}

/* --- éléments de décor --- */
function planter(x, z, r) {
  pBox(x, .35, z, 0, 1.2, .35, 1.2, .5, .42, .34); pBox(x, .58, z, 0, 1.05, .12, 1.05, .22, .15, .1);
  for (let k = 0; k < 7; k++) { const a = r() * 6.28, d = r() * .9; const fc = [[1, .3, .4], [1, .8, .2], [.9, .4, .9], [1, 1, 1], [.4, .6, 1]][(r() * 5) | 0];
    pBox(x + Math.cos(a) * d, .78 + r() * .25, z + Math.sin(a) * d, 0, .14, .18, .14, .15, .4, .15); pSph(x + Math.cos(a) * d, .95 + r() * .25, z + Math.sin(a) * d, 0, .12, .12, .12, fc, .3); }
}
function cafe(x, z, r) {
  for (let k = 0; k < 3; k++) { const tx = x + wR(-4, 4), tz = z + wR(-4, 4), col = [[.9, .3, .25], [.25, .55, .85], [.95, .8, .3]][k % 3];
    pBox(tx, .72, tz, 0, .5, .05, .5, .8, .8, .82); pBox(tx, .36, tz, 0, .07, .72, .07, .5, .5, .52);          // table
    pBox(tx, 2.1, tz, 0, .07, 1.5, .07, .4, .3, .2); pBox(tx, 2.75, tz, 0, 1.6, .08, 1.6, col[0], col[1], col[2], .15); // parasol
    for (const a of [0, 1.57, 3.14, 4.71]) { const sx = tx + Math.cos(a) * .85, sz = tz + Math.sin(a) * .85; pBox(sx, .42, sz, 0, .22, .05, .22, .3, .3, .32); pBox(sx, .24, sz, 0, .18, .42, .18, .25, .25, .27); } }
}
function stall(x, z, yaw, col) {
  const F = mkF(x, 0, z, yaw, 0, 0);
  pL(F, 0, 1.1, 0, 1.8, .08, 1.1, .55, .4, .28);                     // plateau
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pL(F, sx * 1.7, .55, sz * 1, .08, .55, .08, .35, .25, .18);
  pL(F, 0, 2.4, -.2, 2.1, .08, 1.4, col[0], col[1], col[2], .1);     // bâche
  pL(F, 0, 1.75, -1.15, 2.1, 1.4, .06, col[0] * .9, col[1] * .9, col[2] * .9, .05);
  for (const sx of [-1.6, -.5, .6, 1.5]) pL(F, sx, 2.3, -1.1, .18, .18, .06, col[0] * .6, col[1] * .6, col[2] * .6); // rayures
  for (let k = 0; k < 6; k++) { const gx = wR(-1.4, 1.4), gc = [[1, .4, .2], [1, .85, .2], [.3, .7, .3], [.9, .2, .5]][(Math.random() * 4) | 0];
    pL(F, gx, 1.28, wR(-.7, .7), .16, .14, .16, gc[0], gc[1], gc[2], .15); }
}
function busStop(x, z, yaw) {
  const F = mkF(x, 0, z, yaw, 0, 0);
  pL(F, 0, 1.3, -.7, 1.7, 2.6, .08, .2, .22, .26, -3);              // paroi arrière
  pL(F, 0, 2.65, 0, 1.8, .08, 1.5, .3, .32, .36, -2);               // toit
  for (const sx of [-1.6, 1.6]) pL(F, sx, 1.3, 0, .08, 2.6, .08, .4, .42, .45);
  pL(F, -1.5, 1, .55, .35, 1.1, .35, .15, .15, .17); pL(F, -1.5, 1.95, .55, .45, .7, .05, .3, .7, 1, 1.4); // panneau lumineux
  pL(F, .8, .55, .5, 1.3, .22, .3, .3, .25, .2);                    // banc
}
function bollard(x, z) { pBox(x, .45, z, 0, .16, .45, .16, .1, .1, .12); pBox(x, .9, z, 0, .14, .06, .14, 1, .75, .1, 1.2); }
function beachUmbrella(x, z, r) {
  const col = [[1, .4, .3], [.3, .7, 1], [1, .85, .2], [.95, .95, .95]][(r() * 4) | 0], lean = wR(-.2, .2);
  pBox(x, 1.1, z, 0, .05, 1.1, .05, .5, .4, .3);
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; pBox(x + Math.cos(a) * .9, 2.25 - .15, z + Math.sin(a) * .9, a, .95, .05, .5, col[0], col[1], col[2], .1); }
  pBox(x, 2.3, z, 0, .2, .12, .2, col[0] * .8, col[1] * .8, col[2] * .8);
  void lean;
}
function towel(x, z, r) { const col = [[1, .3, .5], [.3, .6, 1], [1, .9, .3], [.4, .8, .5]][(r() * 4) | 0]; pBox(x, .06, z, r() * 3, 1, .04, .6, col[0], col[1], col[2], -2); }
function lifeguard(x, z) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pBox(x + sx * .9, 1.1, z + sz * .9, 0, .1, 1.1, .1, .6, .45, .3);
  pBox(x, 2.3, z, 0, 1.2, .1, 1.2, .55, .4, .28); pBox(x, 2.9, z, 0, 1.3, 1.1, 1.3, .9, .3, .25, -2);
  pBox(x, 3.6, z, 0, 1.4, .1, 1.4, .95, .95, .95); pBox(x + 1, 3.5, z, 0, .05, 1, .05, .9, .9, .9); pBox(x + 1, 4, z, 0, .4, .3, .05, 1, .2, .2, .3);
}

/* =====================================================================
   2) LE NAVIRE DE GUERRE (statique + collisions) et la station sous-marine
   ===================================================================== */
function buildWarship() {
  const X = NAVY.x, Z = NAVY.z, L = NAVY.hullL, W = NAVY.hullW, D = NAVY.deckY, hull = [.3, .34, .38], grey = [.5, .54, .58], dk = [.22, .24, .27];
  // collisions : coque (pont marchable) + superstructure (pont + passerelle)
  if (WORLD && WORLD.specials) {
    WORLD.specials.push({ x: X, z: Z, w: W, d: L, h: D });                         // pont marchable
    WORLD.specials.push({ x: X, z: NAVY.bridgeZ, w: W - 8, d: 20, h: D + 7 });     // îlot / passerelle
    WORLD.specials.push({ x: X, z: Z + L / 2 - 14, w: 8, d: 10, h: D + 4 });       // tourelle avant
  }
  // coque : flancs qui remontent, proue en biseau
  for (const s of [-1, 1]) {
    pBox(X + s * W / 2, D / 2 - .3, Z, 0, .5, D + 1.2, L, hull[0], hull[1], hull[2]);
    pBox(X + s * W / 2, D - .1, Z, 0, .35, .4, L, grey[0], grey[1], grey[2]);      // liston
  }
  pBox(X, D / 2 - .3, Z - L / 2, 0, W, D + 1.2, .5, hull[0], hull[1], hull[2]);     // poupe
  // proue (biseau)
  const BF = mkF(X, D / 2 - .3, Z + L / 2, 0, 0, 0);
  for (let k = 0; k < 5; k++) { const t = k / 5; pBox(X, D / 2 - .3, Z + L / 2 + k * 2, 0, W / 2 * (1 - t) + .3, D + 1.2, 1.2, hull[0], hull[1], hull[2]); }
  void BF;
  // pont
  pBox(X, D + .02, Z, 0, W - 1, .08, L - 2, .34, .36, .33, -2);
  for (let k = -5; k <= 5; k++) pBox(X, D + .06, Z + k * 9, 0, W - 1.2, .02, .25, .7, .6, .15, .3);  // lignes de pont
  // bastingages
  for (const s of [-1, 1]) for (let k = -6; k <= 6; k++) pBox(X + s * (W / 2 - .4), D + .5, Z + k * 9, 0, .05, .5, .05, .7, .7, .72);
  for (const s of [-1, 1]) pBox(X + s * (W / 2 - .4), D + .9, Z, 0, .05, .05, L - 4, .7, .7, .72);
  // îlot / passerelle (plusieurs étages) + fenêtres
  for (let f = 0; f < 4; f++) pBox(X, D + .9 + f * 1.7, NAVY.bridgeZ, 0, (W - 8) / 2 - f * .6, .85, 9 - f * 1.2, grey[0], grey[1], grey[2]);
  pBox(X, D + 5.4, NAVY.bridgeZ + 4, 0, (W - 9) / 2, .7, .4, .25, .6, .8, .8);     // vitres passerelle
  // mât radar
  pBox(X, D + 9, NAVY.bridgeZ, 0, .15, 3, .15, dk[0], dk[1], dk[2]);
  for (let k = 0; k < 3; k++) pBox(X, D + 8 + k, NAVY.bridgeZ, G.t * 0, 1.4 - k * .3, .05, .2, .4, .45, .5);
  pBox(X, D + 12, NAVY.bridgeZ, 0, .9, .5, .18, .55, .6, .65);                     // antenne tournante (statique)
  // tourelle + canon avant
  const tz = Z + L / 2 - 14;
  pBox(X, D + .9, tz, 0, 3, .9, 4, grey[0], grey[1], grey[2]); pBox(X, D + 1.7, tz, 0, 2.4, .8, 2.6, grey[0] * .9, grey[1] * .9, grey[2] * .9);
  pBox(X, D + 1.9, tz + 4.5, 0, .22, .22, 4, dk[0], dk[1], dk[2]);                 // canon
  // lance-missiles arrière (cases)
  for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) pBox(X - 3 + a * 2, D + .5, Z - L / 2 + 8 + b * 2, 0, .8, .5, .8, .2, .22, .25, b % 2 ? .1 : 0);
  // canots de sauvetage orange
  for (const s of [-1, 1]) for (const zz of [Z - 20, Z + 10]) pBox(X + s * (W / 2 - 1.4), D + .8, zz, 0, .8, .4, 2.2, 1, .45, .1);
  // pavillon
  pBox(X, D + 1.6, Z - L / 2 + 1, 0, .05, 2.4, .05, .8, .8, .8); pBox(X + 1, D + 2.4, Z - L / 2 + 1, 0, 1, .55, .04, .9, .2, .2, .2);
  // plateforme d'abordage (tribord, au ras de l'eau) — repère visuel
  pBox(X + W / 2 + 1.2, .2, Z, 0, 1.4, .25, 6, .45, .45, .48);
  pBox(X + W / 2 + 1.2, .5, Z - 3, 0, .05, .6, .05, .9, .8, .1, .8);
}
function buildCarrier() {
  const X = CARR.x, Z = CARR.z, L = CARR.hullL, W = CARR.hullW, D = CARR.deckY, hull = [.26, .29, .32], grey = [.5, .54, .58], dk = [.2, .22, .25], deck = [.28, .3, .29];
  if (WORLD && WORLD.specials) {
    WORLD.specials.push({ x: X, z: Z, w: W, d: L, h: D });                               // pont d'envol marchable
    WORLD.specials.push({ x: X + W / 2 - 3, z: CARR.islandZ, w: 6, d: 26, h: D + 9 });    // îlot tribord
  }
  // coque
  for (const s of [-1, 1]) pBox(X + s * W / 2, D / 2 - .4, Z, 0, .6, D + 1.6, L, hull[0], hull[1], hull[2]);
  pBox(X, D / 2 - .4, Z - L / 2, 0, W, D + 1.6, .6, hull[0], hull[1], hull[2]);
  for (let k = 0; k < 6; k++) { const t = k / 6; pBox(X, D / 2 - .4, Z + L / 2 + k * 2.2, 0, W / 2 * (1 - t) + .4, D + 1.6, 1.4, hull[0], hull[1], hull[2]); } // proue
  // pont d'envol
  pBox(X, D + .04, Z, 0, W - 1, .1, L - 2, deck[0], deck[1], deck[2], -2);
  for (let k = -7; k <= 7; k++) pBox(X - 2, D + .08, Z + k * 8, 0, .4, .02, 3, .95, .9, .2, .4);      // ligne centrale pointillée
  pBox(X, D + .09, Z + L / 2 - 20, 0, 7, .02, 7, .9, .85, .2, .3);                                    // cercle d'appontage
  // îlot tribord (passerelle, mât, radar)
  const ix = X + W / 2 - 3;
  for (let f = 0; f < 4; f++) pBox(ix, D + .9 + f * 1.9, CARR.islandZ, 0, 2.6 - f * .3, .95, 12 - f * 1.5, grey[0], grey[1], grey[2]);
  pBox(ix, D + 6, CARR.islandZ + 4, 0, 2, .7, .3, .25, .6, .8, .8);
  pBox(ix, D + 10, CARR.islandZ, 0, .18, 4, .18, dk[0], dk[1], dk[2]); pBox(ix, D + 13, CARR.islandZ, 0, 1.6, .5, .2, .55, .6, .65);
  pSph(ix, D + 9, CARR.islandZ, 0, .4, .4, .4, [1, .3, .2], 2);
  // avions de chasse parqués sur le pont
  for (const [ax, az] of [[-6, -40], [6, -40], [-9, -10], [9, -10], [-5, 25]]) {
    pBox(X + ax, D + .6, Z + az, az > 0 ? .3 : 0, 1.1, .5, 3.2, grey[0], grey[1], grey[2]);           // fuselage
    pBox(X + ax, D + .55, Z + az, az > 0 ? .3 : 0, 4, .1, 1.1, grey[0] * .9, grey[1] * .9, grey[2] * .9); // ailes
    pBox(X + ax, D + .9, Z + az - 1.1, 0, .1, .6, .5, dk[0], dk[1], dk[2]);                            // dérive
  }
  // LA BOMBE NUCLÉAIRE sur un chariot (avant du pont) — non armable (décor + objectif)
  const nz = Z + L / 2 - 36;
  pBox(X, D + .5, nz, 0, 2, .5, 6, .3, .3, .32);                                                      // chariot
  for (let k = -2; k <= 2; k++) pSph(X, D + 1.6, nz + k * 1.4, 0, 1.1, 1.1, 1.4, [.85, .82, .3]);     // ogive (corps jaune)
  pSph(X, D + 1.6, nz + 3.4, 0, .7, .7, 1, [.8, .2, .15]);                                            // pointe rouge
  for (const s of [-1, 1]) pBox(X + s * .9, D + 1.6, nz - 3, 0, .06, .9, .9, .2, .2, .22);            // ailerons
  pBox(X, D + 2.9, nz, 0, 1.3, .12, 1.3, .1, .9, .2, .6); pBox(X, D + 3.1, nz, 0, .5, .14, .5, .9, .85, .1, 1); // symbole radioactif stylisé
  // bastingages
  for (const s of [-1, 1]) for (let k = -7; k <= 7; k++) pBox(X + s * (W / 2 - .4), D + .5, Z + k * 9, 0, .05, .5, .05, .7, .7, .72);
}
function buildSubStation() {
  const X = SUBB.x, Z = SUBB.z, sub = [.18, .22, .2], grey = [.45, .5, .52], dk = [.22, .25, .28];
  // collisions : on ne traverse plus la base (plateforme, tour-balise, sous-marins amarrés)
  if (WORLD && WORLD.specials) {
    WORLD.specials.push({ x: X, z: Z, w: 26, d: 26, h: .9 });                                 // plateforme (on peut monter dessus)
    WORLD.specials.push({ x: X, z: Z - 4, w: 4.6, d: 4.6, h: 11 });                            // tour-balise (mur solide)
    for (let n = 0; n < 3; n++) { const sx = X + 9 + n * 0.5, szz = Z + 6 + n * 7 - 7; WORLD.specials.push({ x: sx + 1, z: szz, w: 30, d: 5.6, h: 3 }); } // coques des sous-marins amarrés
  }
  // GRANDE plateforme navale flottante
  pBox(X, .25, Z, 0, 13, .35, 13, grey[0], grey[1], grey[2]);
  pBox(X, .46, Z, 0, 12, .1, 12, .3, .34, .38, -2);
  for (let k = -2; k <= 2; k++) { pBox(X, .5, Z + k * 2.6, 0, 11, .03, .3, .85, .7, .12, .25); }    // bandes jaunes/noires
  for (let k = 0; k < 24; k++) { const a = k / 24 * 6.28; pBox(X + Math.cos(a) * 12, .7, Z + Math.sin(a) * 12, 0, .1, .7, .1, .75, .75, .78); } // garde-corps
  // trappe/sas central lumineux + anneau
  pBox(X, .7, Z, 0, 2.2, .4, 2.2, .18, .2, .24); pBox(X, 1, Z, 0, 1.7, .14, 1.7, .1, .55, .75, .7);
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.28; pBox(X + Math.cos(a) * 3.4, .75, Z + Math.sin(a) * 3.4, 0, .14, .6, .14, .95, .75, .1, .6); }
  // TOUR BALISE, bien visible de loin
  const tz = Z - 4;
  for (const s of [-1, 1]) for (const s2 of [-1, 1]) pBox(X + s * 1.6, 5, tz + s2 * 1.6, 0, .22, 10, .22, dk[0], dk[1], dk[2]);
  for (let k = 1; k < 5; k++) pBox(X, k * 2.2, tz, 0, 3.4, .12, 3.4, dk[0], dk[1], dk[2]);            // entretoises
  pBox(X, 10.4, tz, 0, 2.4, 1.6, 2.4, grey[0], grey[1], grey[2]);                                    // cabine de contrôle au sommet
  pBox(X, 10.6, tz + 1.3, 0, 1.8, .9, .08, .3, .7, .95, .8);                                         // vitre
  pBox(X, 12.4, tz, 0, .12, 2.2, .12, dk[0], dk[1], dk[2]);
  pSph(X, 13.7, tz, 0, .5, .5, .5, [1, .3, .2], 2);                                                  // feu rouge clignotant (statique, lumineux)
  // radar tournant (statique)
  pBox(X + 3, 11, tz, 0, .1, 2, .1, dk[0], dk[1], dk[2]); pBox(X + 3, 12.6, tz, .5, 1.6, .9, .12, .6, .65, .7);
  // trois gros sous-marins émergés amarrés
  for (let n = 0; n < 3; n++) {
    const sx = X + 9 + n * 0.5, szz = Z + 6 + n * 7 - 7;
    for (let k = -1; k <= 1; k++) pSph(sx + k * 9, .5, szz, 0, 5.2, 2.4, 2.4, sub);
    pSph(sx + 13, .5, szz, 0, 3, 1.6, 1.8, sub);                                                     // proue
    pBox(sx, 2.7, szz, 0, 1.6, 1.8, 2.8, sub[0] * 1.15, sub[1] * 1.15, sub[2] * 1.15);               // kiosque
    pBox(sx, 4.1, szz, 0, .12, 1.4, .12, .3, .3, .32); pBox(sx + .5, 4.7, szz, 0, .6, .08, .35, .3, .3, .32);
    pBox(sx, 3, szz + 1.5, 0, .7, .35, .05, .3, .7, .9, .8);
    pSph(sx, 2.9, szz, 0, .18, .18, .18, [.3, 1, .7], 1.2);
  }
  // gros fanal de la plateforme
  pSph(X, 1.4, Z, 0, .22, .22, .22, [.3, 1, .7], 1.6);
}

/* =====================================================================
   3) INTÉRIEUR DE LA BASE SOUS-MARINE (appelé par buildInterior, kind "subbase")
   ===================================================================== */
function buildSubBase(I, v, room, box, deco, npc, lamps) {
  const metal = [.32, .36, .4], wall = [.26, .3, .34], ceil = [.4, .45, .5], water = [.1, .35, .55];
  room(64, 44, 8, metal, wall, ceil, -3, -2);
  lamps([-22, -11, 0, 11, 22], [-13, 0, 13], 8);
  // bassin d'eau central (le sous-marin y est amarré)
  deco(() => {
    pBox(0, .02, 6, 0, 30, .04, 14, water[0], water[1], water[2], .3);
    for (let k = 0; k < 10; k++) { const t = (G.t * .5 + k) % 1; pBox(-14 + k * 3, .06, 6 + Math.sin(G.t + k) * 4, 0, 1.2, .01, .6, .3, .6, .8, .2 + t * .2); } // reflets
  });
  // sous-marin amarré dans le bassin
  deco(() => {
    const sub = [.18, .22, .2];
    for (let k = -1; k <= 1; k++) pSph(k * 7, 1, 8, 0, 4, 1.8, 1.8, sub);
    pBox(0, 2.6, 8, 0, 1.2, 1.3, 2, sub[0] * 1.2, sub[1] * 1.2, sub[2] * 1.2);
    pBox(0, 2.9, 9.1, 0, .5, .3, .05, .3, .7, .9, .7);
  });
  // hublots donnant sur l'océan (bleus, lumineux)
  for (const x of [-26, -13, 13, 26]) deco(() => { pBox(x, 4, -21.7, 0, 3, 2.6, .1, water[0], water[1], water[2] + .1, .5);
    for (let k = 0; k < 3; k++) pBox(x + Math.sin(G.t + k) * .7, 4 + Math.cos(G.t * .7 + k) * .9, -21.5, 0, .14, .14, .05, .6, .9, 1, .8); });
  // consoles de contrôle
  for (const [cx, cz] of [[-16, -9], [-8, -9], [16, -9]]) { box(cx, cz, 2.4, 1, 1.1, [.2, .22, .26]); deco(() => { for (let k = 0; k < 4; k++) pBox(cx - .9 + k * .6, 1.3, cz, -.5, .22, .14, .3, k % 2 ? .2 : .9, .9, .3, .6); }); }
  // casiers & caisses
  for (const x of [-21, 21]) box(x, 4, 1, 6, 2, [.3, .34, .4]);
  for (let k = 0; k < 4; k++) box(-18 + k * 3, 12, 1.4, 1.4, 1.4, [.35, .3, .2]);
  // membres d'équipage (non hostiles)
  npc(-16, -7.5, 0, "idle"); npc(16, -7.5, 0, "idle"); npc(-6, 11, Math.PI, "idle");
  // gardes armés à bouclier (hostiles si on les attaque) — monde "inside"
  try {
    if (typeof newUnit === "function") {
      for (const [gx, gz] of [[0, -13], [-10, 2], [10, 2]]) {
        const u = newUnit("guard", gx, gz, "idle");
        Object.assign(u, { world: "inside", home: true, homeMode: "idle", gun: "bat", shield: true, yaw: Math.random() * 6 });
        if (u.look) u.look.shirt = [.2, .26, .34];
      }
    }
  } catch (e) { }
  // documents secrets à voler
  I.stations.push({
    x: 0, z: -13, label: () => (GS.navy && GS.navy.subDay === GS.day) ? "Documents déjà dérobés aujourd'hui" : "Voler les documents secrets de la marine",
    act: () => {
      if (!GS.navy) GS.navy = {};
      if (GS.navy.subDay === GS.day) { toast("Tu as déjà pris les documents aujourd'hui."); return; }
      GS.navy.subDay = GS.day; GS.navy.pendingWanted = 6;
      money(8000); if (typeof addXP === "function") addXP(800);
      bigMsg("DOCUMENTS SECRETS VOLÉS"); toast("La marine entière est à tes trousses ! Sors d'ici et fuis. +8 000 $", "#ff5a5a");
      try { alarmSound(); } catch (e) { }
      // les gardes deviennent hostiles
      for (const u of UNITS) if (u.world === "inside") { u.hostile = true; u.mode = "chase"; }
    }
  });
  I.stations.push({ x: 10, z: 8, label: "Poste de plongée (sortie)", act: () => { try { exitInterior(); } catch (e) { } } });
}

/* =====================================================================
   4) ANIMAUX, OISEAUX, PAPILLONS + CHIEN À ADOPTER
   ===================================================================== */
let ANIMALS = [], PET = null, WILDT = { bird: 0, gull: 0, cricket: 0, dog: 0, maintain: 0 };

function wildReset() { ANIMALS = []; PET = null; }

function spawnAnimal(kind, x, z) {
  const cols = {
    dog: [[.55, .4, .25], [.2, .2, .22], [.85, .82, .75], [.5, .3, .18], [.75, .65, .5]],
    cat: [[.2, .2, .22], [.85, .55, .2], [.9, .9, .92], [.45, .4, .38]]
  };
  const col = kind === "dog" ? cols.dog[(Math.random() * cols.dog.length) | 0] : kind === "cat" ? cols.cat[(Math.random() * cols.cat.length) | 0] : kind === "gull" ? [.95, .95, .97] : kind === "pigeon" ? [.55, .58, .62] : [1, .5, .7];
  const a = { k: kind, x, z, y: 0, yaw: wR(0, 6.28), vx: 0, vz: 0, ph: wR(0, 6), t: 0, state: "wander", col, flap: 0, tt: wR(1, 4) };
  if (kind === "gull") { a.y = wR(7, 14); a.cx = x; a.cz = z; a.cr = wR(14, 34); a.ca = wR(0, 6.28); }
  if (kind === "butterfly") a.y = wR(.6, 1.8);
  if (kind === "pigeon") a.state = Math.random() < .6 ? "peck" : "wander";
  ANIMALS.push(a); return a;
}

function wildMaintain(p) {
  // retirer les animaux trop loin
  for (let i = ANIMALS.length - 1; i >= 0; i--) { const a = ANIMALS[i]; if (Math.hypot(a.x - p[0], a.z - p[2]) > 155) ANIMALS.splice(i, 1); }
  const day = GS.tod > 6.5 && GS.tod < 20.5, nearW = wNearWater(p[0], p[2]);
  const count = k => ANIMALS.reduce((n, a) => n + (a.k === k ? 1 : 0), 0);
  const ring = () => { const a = wR(0, 6.28), d = wR(45, 95); return [p[0] + Math.cos(a) * d, p[2] + Math.sin(a) * d]; };
  // objectifs selon le contexte
  if (nearW && count("gull") < 7) { const [x, z] = ring(); spawnAnimal("gull", x, z); }
  if (day && count("pigeon") < 7) { const [x, z] = ring(); spawnAnimal("pigeon", x, z); }
  if (count("dog") < 3 && !nearW) { const [x, z] = ring(); spawnAnimal("dog", x, z); }
  if (count("cat") < 2 && !nearW) { const [x, z] = ring(); spawnAnimal("cat", x, z); }
  const inPark = WORLD && WORLD.parks && WORLD.parks.some(l => Math.abs(l.x0 + 50 - p[0]) < 90 && Math.abs(l.z0 + 50 - p[2]) < 90);
  if (day && inPark && count("butterfly") < 6) { const [x, z] = ring(); spawnAnimal("butterfly", x, z); }
}

function wildUpdate(dt) {
  try {
    if (!GS.navy) GS.navy = {};
    // appliquer les étoiles en attente (vol des documents sous-marins) une fois revenu dehors
    if (G.world === "real" && GS.navy.pendingWanted) { if (typeof setWanted === "function") setWanted(Math.max(GS.wanted || 0, GS.navy.pendingWanted)); GS.navy.pendingWanted = 0; }
    if (G.world !== "real") { return; }
    const p = playerPos();
    // (ré)créer le chien adopté si besoin
    if (GS.pet && !PET) PET = { x: p[0] - 2, z: p[2] - 2, y: 0, yaw: 0, ph: 0, bark: wR(4, 10), col: GS.pet.col || [.55, .4, .25] };
    if (!GS.pet) PET = null;

    WILDT.maintain -= dt; if (WILDT.maintain <= 0) { WILDT.maintain = 1.2; wildMaintain(p); }

    for (const a of ANIMALS) updateAnimal(a, dt, p);
    if (PET) updatePet(dt, p);

    ambientSounds(dt, p);

    // zone navale : fait apparaître des matelots sur le pont quand on est à bord
    updateWarshipGuards(dt, p);
    // ---- ZONE MILITAIRE NAVALE INTERDITE (comme la base terrestre) ----
    const nz = inNavyZone(p[0], p[2]);
    if (nz && !G.inNavy) {
      G.navyT = 0;
      if (typeof setWanted === "function") setWanted(Math.max(GS.wanted || 0, 3));
      if (typeof bigMsg === "function") bigMsg("ZONE MILITAIRE NAVALE · INTERDITE");
      try { sfx("zap"); } catch (e) { }
      toast("Base navale militaire : snipers et vedettes ! Chaque minute dedans = +1 étoile. Repars vite… ou vole leurs secrets.", "#ff5a6a");
    }
    G.inNavy = nz;
    if (nz && GS.wanted < 6) { G.navyT = (G.navyT || 0) + dt; if (G.navyT >= 60) { G.navyT -= 60; if (typeof setWanted === "function") setWanted((GS.wanted || 0) + 1); } }
    navyDefense(dt, p, nz);
    // sous-marin : astuce de contrôle + voile bleue en plongée
    const inSub = PL.mode === "car" && PL.veh && PL.veh.type === "sub";
    if (inSub && !G.subTip) { G.subTip = 1; toast("Sous-marin : ESPACE pour plonger sous l'eau, T pour remonter.", "#8fe"); }
    subOverlay(inSub && !!PL.veh.submerged);
    wildTurrets(dt, p);
    wildReinforce(dt, p);
    playerDive(dt, p);
    hedgeHit(dt); updateLeaves(dt); wildSeaHunt(dt, p);
    driftFx(dt); updateSkids(dt); wildRideables(dt, p);
  } catch (e) { }
}
// tourelles automatiques : visent le joueur et tirent quand il est recherché à proximité d'une base
function wildTurrets(dt, p) {
  const docsStolen = GS.navy && (GS.navy.shipDay === GS.day || GS.navy.nukeDay === GS.day || GS.navy.subDay === GS.day);
  for (const T of TURRETS) {
    const dx = p[0] - T.x, dz = p[2] - T.z, d = Math.hypot(dx, dz);
    T.aim = Math.atan2(dx, -dz); T.flash = Math.max(0, (T.flash || 0) - dt);
    const active = G.world === "real" && d < 170 && ((GS.wanted || 0) >= 2 || docsStolen);
    if (!active) { T.t = 1; continue; }
    T.t = (T.t || 1) - dt;
    if (T.t <= 0) {
      T.t = 0.5 + Math.random() * 0.5; T.flash = .08;
      try { shootFx([T.x, T.y + .3, T.z], [p[0] + rnd(-1.5, 1.5), (p[1] || 0) + 1, p[2] + rnd(-1.5, 1.5)], true); if (typeof gunSound === "function" && typeof WEAPONS !== "undefined") gunSound(WEAPONS.rifle); } catch (e) { }
      if (Math.random() < .16 * (1 - d / 170) + .04 && typeof gotShot === "function") gotShot(7, "tourelle automatique");
    }
  }
}
function drawTurrets(p) {
  const base = [.22, .24, .27], steel = [.4, .43, .47];
  for (const T of TURRETS) {
    if (Math.abs(T.x - p[0]) > 180 || Math.abs(T.z - p[2]) > 180) continue;
    const yaw = T.aim || 0, fx = Math.sin(yaw), fz = -Math.cos(yaw), hot = (T.flash || 0) > 0;
    pBox(T.x, T.y - 1.1, T.z, 0, .55, 1.2, .55, base[0], base[1], base[2]);               // socle
    pSph(T.x, T.y, T.z, yaw, .85, .7, .85, steel);                                         // tête pivotante
    pBox(T.x + fx * 1.1, T.y + .25, T.z - fz * 1.1, yaw, .13, .13, 1.1, .12, .12, .14);     // canon
    if (hot) pSph(T.x + fx * 2.2, T.y + .25, T.z - fz * 2.2, 0, .3, .3, .3, [1, .8, .2], 2.5); // éclair de tir
    pSph(T.x, T.y + .55, T.z, 0, .12, .12, .12, hot ? [1, .3, .2] : [.9, .2, .15], hot ? 2 : .6); // voyant
  }
}
// --- renforts spéciaux selon le niveau de recherche ---
function spawnWildCop(kind, p) {
  try {
    if (typeof newUnit !== "function") return;
    const a = Math.random() * 6.28, d = 48 + Math.random() * 42, x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d;
    const u = newUnit(kind, x, z, "chase"); u.wild = true; u.gun = WILDGUN[kind]; u.yaw = Math.atan2(p[0] - x, -(p[2] - z));
    if (kind === "jetpack" || kind === "drone") u.y = 7;
    if (kind === "dogcop") WILDDOGS.push({ x: x + 2, z: z + 1, y: 0, yaw: 0, ph: 0, biteT: 0, owner: u, col: [.2, .2, .22] });
    if (kind === "minigun") { if (typeof bigMsg === "function") bigMsg("FLIC BLINDÉ · MINIGUN"); toast("Un flic blindé au minigun débarque — gros dégâts !", "#ff5a6a"); }
    if (kind === "rocket") toast("Un soldat lance-roquettes vise ta position !", "#ff8a4a");
  } catch (e) { }
}
function wildReinforce(dt, p) {
  try {
    if (G.world !== "real") return;
    const w = GS.wanted || 0;
    if (w === 0) { WILDDOGS.length = 0; WILDROCK.length = 0; WILDSPIKES.length = 0; }
    const mine = UNITS.filter(u => u.wild && u.mode !== "down");
    const want = w >= 6 ? 6 : w >= 5 ? 4 : w >= 4 ? 3 : w >= 3 ? 2 : 0;
    WILDT2.spawn -= dt;
    if (mine.length < want && WILDT2.spawn <= 0) {
      WILDT2.spawn = 2.4 + Math.random() * 2.2;
      if (w >= 6 && !mine.some(u => u.kind === "minigun")) spawnWildCop("minigun", p);   // le boss blindé apparaît toujours à 6★
      else {
        const roll = [];
        if (w >= 3) roll.push("dogcop");
        if (w >= 4) roll.push("rocket", "drone");
        if (w >= 5) roll.push("jetpack", "drone");
        if (roll.length) spawnWildCop(roll[(Math.random() * roll.length) | 0], p);
      }
    }
    for (const u of UNITS) {
      if (!u.wild || u.mode === "down") continue;
      if (u.kind === "jetpack" || u.kind === "drone") u.y = (u.kind === "drone" ? 8.5 : 6.5) + Math.sin(G.t * 2 + (u.id || 0)) * .5;   // vol stationnaire
      if (u.kind === "rocket" && u.mode === "chase") { u.rockT = (u.rockT == null ? 2.5 : u.rockT) - dt; if (u.rockT <= 0 && Math.hypot(u.x - p[0], u.z - p[2]) < 95) { u.rockT = 3.4 + Math.random() * 2; fireRocket(u, p); } }
    }
    updateWildDogs(dt, p); updateWildRockets(dt); updateSpikes(dt, p);
    if (PL.mode === "car" && PL.veh && (PL.veh.flat || 0) > 0) { PL.veh.flat -= dt; PL.veh.vx *= (1 - Math.min(.9, dt * 0.9)); PL.veh.vz *= (1 - Math.min(.9, dt * 0.9)); }
  } catch (e) { }
}
function fireRocket(u, p) {
  const dx = p[0] - u.x, dz = p[2] - u.z, d = Math.hypot(dx, dz) || 1, sp = 34;
  WILDROCK.push({ x: u.x, y: 1.5, z: u.z, vx: dx / d * sp, vy: 5 + d * .02, vz: dz / d * sp, life: 4 });
  try { sfx("whoosh"); } catch (e) { }
}
function updateWildRockets(dt) {
  for (let i = WILDROCK.length - 1; i >= 0; i--) { const r = WILDROCK[i]; r.life -= dt;
    r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; r.vy -= 4 * dt;
    if (typeof SMOKE !== "undefined" && Math.random() < .6) { try { SMOKE.push({ x: r.x, y: Math.max(.3, r.y), z: r.z, s: .3, life: .6, dark: true }); } catch (e) { } }
    const near = Math.hypot(r.x - PL.x, r.z - PL.z, (r.y - (PL.y || 0))) < 3;
    if (r.life <= 0 || r.y <= .3 || near) { try { if (typeof explode === "function") explode([r.x, Math.max(.5, r.y), r.z], 7, false); } catch (e) { } WILDROCK.splice(i, 1); }
  }
}
function updateWildDogs(dt, p) {
  for (let i = WILDDOGS.length - 1; i >= 0; i--) { const dg = WILDDOGS[i];
    if (!dg.owner || UNITS.indexOf(dg.owner) < 0 || dg.owner.mode === "down" || (GS.wanted || 0) === 0) { WILDDOGS.splice(i, 1); continue; }
    const dx = p[0] - dg.x, dz = p[2] - dg.z, d = Math.hypot(dx, dz) || 1, sp = d > 1.6 ? 6.5 : 0;
    dg.yaw = Math.atan2(dx, -dz); dg.x += dx / d * sp * dt; dg.z += dz / d * sp * dt; dg.ph += dt * (3 + sp); dg.moving = sp > .1;
    dg.biteT -= dt;
    if (d < 1.8 && dg.biteT <= 0 && PL.mode === "foot") { dg.biteT = 1.2; try { sfx("angry"); } catch (e) { } if (typeof hurt === "function") hurt(6, "morsure du chien policier"); }
  }
}
function updateSpikes(dt, p) {
  WILDT2.spike -= dt;
  if (PL.mode === "car" && (GS.wanted || 0) >= 3 && WILDSPIKES.length < 2 && WILDT2.spike <= 0 && typeof playerSpeed === "function" && playerSpeed() > 8) {
    WILDT2.spike = 7 + Math.random() * 4; const v = PL.veh, hx = v.x + Math.sin(v.yaw) * 46, hz = v.z - Math.cos(v.yaw) * 46;
    if (typeof groundInfo !== "function" || !groundInfo(hx, hz, 0).water) { WILDSPIKES.push({ x: hx, z: hz, yaw: v.yaw + Math.PI / 2, life: 14, hit: false }); toast("Herse déployée devant toi — évite-la !", "#ffd84a"); }
  }
  for (let i = WILDSPIKES.length - 1; i >= 0; i--) { const s = WILDSPIKES[i]; s.life -= dt;
    if (s.life <= 0) { WILDSPIKES.splice(i, 1); continue; }
    if (!s.hit && PL.mode === "car" && PL.veh.onGround && !(PL.veh.T && (PL.veh.T.jet || PL.veh.T.heli || PL.veh.T.boat))) {
      const dx = PL.veh.x - s.x, dz = PL.veh.z - s.z, c = Math.cos(s.yaw), sn = Math.sin(s.yaw), along = dx * c + dz * sn, perp = -dx * sn + dz * c;   // repère local de la herse
      if (Math.abs(along) < 4 && Math.abs(perp) < 1) {   // uniquement si on roule VRAIMENT dessus (pas à côté de ses extrémités)
        s.hit = true; const v = PL.veh; v.dmg = Math.min(1, v.dmg + .25); v.vx *= .35; v.vz *= .35; v.speed *= .35; v.flat = (v.flat || 0) + 6; try { sfx("zap"); } catch (e) { } toast("Pneus crevés ! Tu ralentis fortement.", "#ff5a6a");
      }
    }
  }
}
// dessins (drones, jetpacks, chiens, roquettes, herses)
function drawWildExtras(p) {
  try {
    for (const u of UNITS) { if ((u.world || "real") !== "real" || u.mode === "down") continue;
      if (u.kind === "drone") drawDrone3D(u); else if (u.kind === "jetpack") drawJetpack(u); }
    for (const dg of WILDDOGS) if (Math.abs(dg.x - p[0]) < 140 && Math.abs(dg.z - p[2]) < 140) drawDog(dg.x, dg.y, dg.z, dg.yaw, dg.col, dg.ph, dg.moving);
    for (const r of WILDROCK) { pSph(r.x, Math.max(.3, r.y), r.z, 0, .18, .18, .4, [.3, .3, .32]); pSph(r.x, Math.max(.3, r.y), r.z, 0, .2, .2, .2, [1, .6, .1], 2.2); }
    for (const s of WILDSPIKES) { const F = mkF(s.x, 0, s.z, s.yaw, 0, 0); pL(F, 0, .08, 0, 4, .12, .5, .15, .14, .13); for (let k = -7; k <= 7; k++) pL(F, k * .5, .3, 0, .05, .34, .05, .82, .82, .86); pL(F, 0, .34, .34, 4, .05, .05, 1, .85, .1, .5); }
  } catch (e) { }
}
function drawDrone3D(u) {
  const x = u.x, y = u.y || 8, z = u.z, yaw = u.yaw || 0, body = [.17, .18, .21], arm = [.1, .1, .12], fx = Math.sin(yaw), fz = -Math.cos(yaw), spin = (G.t * 40) % 6.2832;
  pBox(x, y, z, yaw, .36, .17, .36, body[0], body[1], body[2]);
  pBox(x, y - .08, z, yaw, .55, .05, .11, arm[0], arm[1], arm[2]); pBox(x, y - .08, z, yaw, .11, .05, .55, arm[0], arm[1], arm[2]);
  for (const [ox, oz] of [[.52, .52], [-.52, .52], [.52, -.52], [-.52, -.52]]) {
    const rx = x + (Math.cos(yaw) * ox - Math.sin(yaw) * oz), rz = z + (Math.sin(yaw) * ox + Math.cos(yaw) * oz);
    pBox(rx, y - .02, rz, 0, .07, .11, .07, arm[0], arm[1], arm[2]);
    pBox(rx, y + .06, rz, spin, .44, .02, .05, .55, .55, .6, -1); pBox(rx, y + .06, rz, spin + 1.57, .44, .02, .05, .55, .55, .6, -1);
  }
  pBox(x + fx * .32, y - .14, z - fz * .32, yaw, .09, .09, .32, .06, .06, .07);                 // mitrailleuse
  pSph(x, y - .17, z, 0, .11, .11, .11, [1, .25, .2], u.aimT > 0 ? 2.4 : .8);                   // objectif/voyant
}
function drawJetpack(u) {
  const x = u.x, y = u.y || 7, z = u.z, fl = .45 + Math.random() * .35, c = Math.cos(u.yaw), s = Math.sin(u.yaw);
  pBox(x - s * .0, y + .95, z + c * .0, u.yaw, .32, .5, .2, .22, .22, .25);                      // réacteur dorsal
  for (const sd of [-1, 1]) { const bx = x + c * sd * .26, bz = z + s * sd * .26; pBox(bx, y + .9, bz, u.yaw, .11, .4, .14, .3, .3, .34); pSph(bx, y + .4, bz, 0, .12, fl, .12, [1, .55, .12], 2.4); pSph(bx, y + .2, bz, 0, .08, fl * .6, .08, [1, .85, .3], 2.6); }
}
// --- plongée du joueur (mer + piscines) ---
function playerDive(dt, p) {
  try {
    const foot = PL.mode === "foot";
    let inPool = false;
    if (foot) for (const pl of POOLS) { if (Math.abs(PL.x - pl[0]) < pl[2] && Math.abs(PL.z - pl[1]) < pl[2]) { inPool = true; break; } }
    const canDive = foot && ((PL.swim && GS.wetsuit) || inPool);
    if (!canDive) {
      if (PDIVE.d > 0) { PDIVE.d = Math.max(0, PDIVE.d - dt * 5); if (foot && PL.swim) PL.y = -.42 - PDIVE.d; }
      if (PDIVE.d < .2) setDiveTint(false);
      if (foot && PL.swim && !GS.wetsuit && !PDIVE.buyTip) { PDIVE.buyTip = 1; toast("Pour plonger sous l'eau, achète une combinaison à la cabane de plongée (plage, près de la jetée).", "#7fe"); }
      return;
    }
    const abyss = !inPool && Math.max(Math.abs(PL.x), Math.abs(PL.z)) > 1250;
    const maxD = inPool ? 2.4 : abyss ? 38 : 9;
    const down = (typeof key === "function" && key("B")) ? 1 : -0.75;
    PDIVE.d = clamp((PDIVE.d || 0) + down * dt * 3, 0, maxD);
    PL.y = (PL.swim ? -.42 : 0) - PDIVE.d;
    if (PDIVE.d > .05) { PL.onGround = false; PL.vy = 0; }
    setDiveTint(PDIVE.d > .6, PDIVE.d > 12);
    if (PDIVE.d > .6 && !PDIVE.tip) { PDIVE.tip = 1; toast(inPool ? "Tu plonges dans la piscine ! (ESPACE pour descendre)" : "Plongée ! ESPACE descendre, relâche pour remonter. Va plus profond pour les abysses…", "#7fe"); }
    if (!inPool && PDIVE.d > 1) aquaUpdate(dt, p, PDIVE.d, abyss);
  } catch (e) { }
}
function spawnAqua(k, x, z, y) {
  const cols = { fish: [[1, .6, .1], [.2, .6, 1], [1, .85, .2], [.9, .3, .5], [.3, .9, .7]], shark: [[.42, .46, .5]], ray: [[.28, .28, .33]], jelly: [[1, .5, .85], [.6, .8, 1]], angler: [[.09, .11, .14]], squid: [[.6, .2, .5]] };
  const c = cols[k] || [[.5, .5, .5]]; AQUA.push({ k, x, z, y: y || -3, ty: y || -3, yaw: Math.random() * 6.28, t: 0, phase: Math.random() * 6, tt: 1, biteT: 0, col: c[(Math.random() * c.length) | 0] });
}
function aquaUpdate(dt, p, depth, abyss) {
  AQUA = AQUA.filter(a => Math.abs(a.x - p[0]) < 85 && Math.abs(a.z - p[2]) < 85);
  const cnt = k => AQUA.reduce((n, a) => n + (a.k === k ? 1 : 0), 0);
  const ring = (lo, hi) => { const an = Math.random() * 6.28, d = lo + Math.random() * (hi - lo); return [p[0] + Math.cos(an) * d, p[2] + Math.sin(an) * d]; };
  if (abyss && depth > 12) {
    if (cnt("angler") < 4) { const [x, z] = ring(12, 48); spawnAqua("angler", x, z, -(depth) + rnd(-6, 6)); }
    if (cnt("jelly") < 6) { const [x, z] = ring(8, 48); spawnAqua("jelly", x, z, -(depth) + rnd(-10, 10)); }
    if (cnt("squid") < 2) { const [x, z] = ring(18, 50); spawnAqua("squid", x, z, -(depth) + rnd(-4, 8)); }
  } else {
    if (cnt("fish") < 16) { const [x, z] = ring(6, 46); spawnAqua("fish", x, z, -rnd(1, Math.min(8, depth + 3))); }
    if (cnt("shark") < 2) { const [x, z] = ring(25, 55); spawnAqua("shark", x, z, -rnd(2, 7)); }
    if (cnt("ray") < 2) { const [x, z] = ring(14, 46); spawnAqua("ray", x, z, -rnd(6, 8.6)); }
  }
  for (const a of AQUA) {
    a.t += dt; a.phase += dt * (a.k === "fish" ? 10 : a.k === "jelly" ? 2 : 5);
    if (a.k === "jelly") { a.y += Math.sin(a.t * 1.5) * dt * .5; a.x += Math.cos(a.yaw) * dt * .4; a.z += Math.sin(a.yaw) * dt * .4; continue; }
    const pred = a.k === "shark" || a.k === "angler";
    if (pred && Math.random() < dt * .6) a.yaw = Math.atan2(p[0] - a.x, -(p[2] - a.z)) + rnd(-.5, .5);
    else { a.tt = (a.tt || 1) - dt; if (a.tt <= 0) { a.tt = 1 + Math.random() * 2; a.yaw += rnd(-1, 1); } }
    const sp = a.k === "shark" ? 6 : a.k === "angler" ? 3 : a.k === "ray" ? 2.5 : 4;
    a.x += Math.sin(a.yaw) * sp * dt; a.z += -Math.cos(a.yaw) * sp * dt;
    if (pred && Math.hypot(a.x - PL.x, a.z - PL.z) < 2 && (a.biteT = (a.biteT || 0) - dt) <= 0) { a.biteT = 1.6; try { sfx("angry"); } catch (e) { } if (typeof hurt === "function") hurt(a.k === "shark" ? 14 : 8, a.k === "shark" ? "morsure de requin" : "créature des abysses"); }
  }
}
function aquaDraw(p) {
  try {
    const subDive = PL.mode === "car" && PL.veh && PL.veh.type === "sub" && PL.veh.submerged;
    if (!(PDIVE.d > .6 || subDive)) return;
    for (const a of AQUA) { if (Math.abs(a.x - p[0]) > 78 || Math.abs(a.z - p[2]) > 78) continue; drawAqua(a); }
  } catch (e) { }
}
function drawAqua(a) {
  const F = mkF(a.x, a.y, a.z, a.yaw, 0, 0), c = a.col, sw = Math.sin(a.phase);
  if (a.k === "fish") { pL(F, 0, 0, 0, .12, .14, .3, c[0], c[1], c[2]); pL(F, 0, 0, -.33, .02, .13, .12 * (1 + sw * .4), c[0] * .8, c[1] * .8, c[2] * .8); }
  else if (a.k === "shark") { pL(F, 0, 0, 0, .4, .5, 1.6, c[0], c[1], c[2], -6); pL(F, 0, .55, 0, .05, .5, .5, c[0], c[1], c[2]); pL(F, 0, 0, -1.7, .05, .4, .4 * (1 + sw * .3), c[0], c[1], c[2]); for (const s of [-1, 1]) pL(F, s * .45, -.1, .2, .5, .05, .3, c[0], c[1], c[2]); }
  else if (a.k === "ray") { pL(F, 0, 0, 0, 1.4, .08, 1, c[0], c[1], c[2], -4); pL(F, 0, 0, -.95, .05, .05, .9, c[0], c[1], c[2]); }
  else if (a.k === "jelly") { pSph(a.x, a.y, a.z, 0, .45, .5 + sw * .1, .45, c, .4); for (let k = 0; k < 6; k++) { const an = k / 6 * 6.28; pL(mkF(a.x, a.y, a.z, an, 0, 0), 0, -.6, 0, .03, .6, .03, c[0], c[1], c[2], .3); } }
  else if (a.k === "angler") { pL(F, 0, 0, 0, .3, .34, .5, c[0], c[1], c[2]); pL(F, 0, .42, .3, .03, .42, .03, .1, .1, .12); const lp = fPt(F, 0, .68, .42); pSph(lp[0], lp[1], lp[2], 0, .1, .1, .1, [1, .9, .3], 2.8); for (let k = 0; k < 5; k++) pL(F, -.2 + k * .1, -.08, .28, .02, .1, .02, .9, .9, .9); }
  else if (a.k === "squid") { pSph(a.x, a.y, a.z, a.yaw, .3, .3, .7, c); for (let k = 0; k < 8; k++) { const an = k / 8 * 6.28; pL(mkF(a.x, a.y, a.z, an, 0, 0), 0, 0, -.7, .04, .04, .6, c[0], c[1], c[2]); } }
}
function coral(x, y, z) {
  const cols = [[1, .3, .4], [1, .6, .2], [.6, .3, .9], [.2, .8, .7], [1, .85, .3]];
  for (let b = 0; b < 4; b++) { const c = cols[(Math.random() * cols.length) | 0], a = Math.random() * 6.28, r = .3 + Math.random() * .5; pCyl([x, y, z], [x + Math.cos(a) * r, y + 1 + Math.random(), z + Math.sin(a) * r], .14, c); pSph(x + Math.cos(a) * r, y + 1.2, z + Math.sin(a) * r, 0, .35, .35, .35, c, .3); }
}
function diveHut(x, z) {
  pBox(x, 1.3, z, 0, 2.4, 1.3, 2.2, .35, .28, .2); pBox(x, 2.5, z, .2, 3, .25, 2.8, .7, .2, .2, .1);     // cabane + toit
  pBox(x, 1.2, z + 1.1, 0, 1.4, 1, .1, .2, .6, .8, .3);                                                   // vitrine
  pBox(x - 1.6, 1.4, z, 0, .1, 1.3, .1, .3, .25, .2); pBox(x - 1.6, 2.6, z, 0, .7, .45, .04, .1, .7, .9, .4); // panneau "PLONGÉE"
  for (let k = 0; k < 2; k++) { pBox(x + 1.4, 1.1 + k * .9, z, 0, .35, .4, .12, .1, .1, .12); pSph(x + 1.4, 1.5 + k * .9, z, 0, .2, .25, .2, [.1, .5, .7], .2); } // combinaisons exposées
}
/* ===== Polish : drift (traces + fumée) + nouveaux véhicules ===== */
function driftFx(dt) {
  if (PL.mode !== "car" || G.world !== "real") return;
  const v = PL.veh; if (!v || !v.onGround || !v.drift || typeof playerSpeed !== "function" || playerSpeed() < 6) return;
  const fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = Math.sin(v.yaw), L = (v.T.len || 4) * .3, Wd = (v.T.w || 1.8) * .4;
  for (const s of [-1, 1]) {
    const wx = v.x - fx * L + rx * s * Wd, wz = v.z - fz * L + rz * s * Wd;
    SKIDS.push({ x: wx, z: wz, yaw: v.yaw, life: 9 });
    if (typeof SMOKE !== "undefined" && Math.random() < dt * 22) { try { SMOKE.push({ x: wx, y: .12, z: wz, s: .35 + Math.random() * .2, life: 1.1 }); } catch (e) { } }
  }
  if (SKIDS.length > 600) SKIDS.splice(0, SKIDS.length - 600);
}
function updateSkids(dt) { for (let i = SKIDS.length - 1; i >= 0; i--) { SKIDS[i].life -= dt; if (SKIDS[i].life <= 0) SKIDS.splice(i, 1); } }
function drawSkids(p) { for (const k of SKIDS) { if (Math.abs(k.x - p[0]) > 70 || Math.abs(k.z - p[2]) > 70) continue; pBox(k.x, .04, k.z, k.yaw, .13, .004, .55, .04, .04, .05, -3); } }
function drawKart(v, F, pc) {
  const dk = [.1, .1, .12];
  pL(F, 0, .22, 0, (v.T.w || 1.35) * .42, .12, (v.T.len || 2.3) * .42, pc[0], pc[1], pc[2], -6);   // châssis plat
  pL(F, 0, .42, -.2, .3, .35, .45, pc[0] * .9, pc[1] * .9, pc[2] * .9, -5);                         // siège baquet
  pL(F, 0, .5, -.5, .35, .08, .1, dk[0], dk[1], dk[2]);                                             // dossier
  for (const [lx, lz] of [[-.55, .7], [.55, .7], [-.6, -.7], [.6, -.7]]) { pLC(F, lx, .18, lz, .16, .18, .18, dk); }  // 4 roues
  pL(F, 0, .4, .6, .04, .04, .35, dk[0], dk[1], dk[2]); pL(F, 0, .55, .78, .22, .05, .05, .2, .2, .22);              // colonne + volant
  pL(F, 0, .25, .78, .5, .06, .12, pc[0], pc[1], pc[2]);                                            // museau avant
  pL(F, 0, .55, -.75, .5, .35, .04, pc[0] * 1.1, pc[1] * 1.1, pc[2] * 1.1);                         // aileron arrière
  if (v === PL.veh || v.driver) { const lk = v.driver || GS.look; pLC(F, 0, .78, -.15, .22, .25, .22, lk.skin); pLC(F, 0, .55, -.2, .26, .3, .3, lk.jacket || lk.shirt); pLC(F, 0, 1.0, -.15, .2, .22, .22, lk.hat || [.8, .2, .2]); }
}
function drawRideable(v, F, pc) {
  const dk = [.12, .12, .14], skate = v.type === "skate";
  pL(F, 0, .14, 0, (v.T.w || .5) * .5, .05, (v.T.len || 1.1) * .5, pc[0], pc[1], pc[2], -4);          // plateau
  for (const lz of [-(v.T.len || 1) * .4, (v.T.len || 1) * .4]) pLC(F, 0, .07, lz, .08, .09, .08, dk); // roues
  if (skate) { for (const lx of [-.14, .14]) for (const lz of [-(v.T.len) * .4, (v.T.len) * .4]) pLC(F, lx, .06, lz, .06, .07, .06, dk); }
  else { pSegC(fPt(F, 0, .16, (v.T.len || 1.2) * .42), fPt(F, 0, 1.0, (v.T.len || 1.2) * .42), .05, [.7, .7, .74]);  // guidon vertical
    pL(F, 0, 1.0, (v.T.len || 1.2) * .42, .28, .05, .05, .15, .15, .17); pL(F, 0, .9, (v.T.len || 1.2) * .42, .1, .12, .05, .3, .7, .9, .4); }
  if (v === PL.veh || v.driver) { const lk = v.driver || GS.look, top = lk.jacket || lk.shirt;
    pSegC(fPt(F, 0, .2, 0), fPt(F, 0, .75, 0), .16, lk.pants); pSegC(fPt(F, 0, .7, -.05), fPt(F, 0, 1.25, .02), .22, top);   // jambes + torse debout
    pLC(F, 0, 1.42, .02, .22, .24, .22, lk.skin); pLC(F, 0, 1.55, 0, .24, .18, .24, lk.hat || [.1, .1, .12]); }
}
function wildRideables(dt, p) {
  if (WILDRIDE.spawned || typeof newVeh !== "function") return;
  WILDRIDE.spawned = true;
  try {
    // trottinettes électriques garées sur les trottoirs de la place, skates et un kart
    for (const [x, z] of [[40, 70], [-40, 70], [70, 30], [-70, -30], [30, -70]]) { const s = newVeh("scooter", x, z, Math.random() * 6, { paint: pickR([[.2, .7, .9], [.9, .3, .3], [.3, .8, .4], [.9, .8, .2]]) }); void s; }
    for (const [x, z] of [[20, 60], [-20, 60], [55, 55]]) newVeh("skate", x, z, Math.random() * 6, { paint: pickR([[1, .4, .6], [.4, .6, 1], [1, .8, .3]]) });
    for (const [x, z] of [[0, 85], [85, 0]]) newVeh("kart", x, z, Math.random() * 6, { paint: pickR([[1, .2, .2], [.2, .4, 1], [1, .8, .1], [.2, .8, .4]]) });
  } catch (e) { }
  void dt; void p;
}
/* ===== Vague C : aéroport, Île Paradis, intérieur du navire ===== */
function buildAirport() {
  const X = AIRPORT.x, Z = AIRPORT.z, wall = [.8, .82, .86], glass = [.3, .5, .7], dk = [.3, .32, .36];
  if (WORLD && WORLD.specials) { WORLD.specials.push({ x: X, z: Z, w: 30, d: 14, h: 7 }); WORLD.specials.push({ x: X + 18, z: Z - 3, w: 5, d: 5, h: 17 }); }
  pBox(X, 3.5, Z, 0, 15, 3.5, 7, wall[0], wall[1], wall[2]); pBox(X, 5.35, Z, 0, 15.4, .3, 7.4, dk[0], dk[1], dk[2]);
  for (let k = -3; k <= 3; k++) pBox(X + k * 2, 2.7, Z + 3.52, 0, 1.6, 2.2, .08, glass[0], glass[1], glass[2], .4);   // baies vitrées : SUR la façade, dans la largeur du bâtiment
  pBox(X, 4.7, Z + 3.56, 0, 8, .9, .08, .9, .2, .2, .2); pBox(X, 4.7, Z + 3.62, 0, 5, .5, .05, 1, 1, 1, .3);          // enseigne AÉROPORT collée à la façade
  pBox(X + 18, 8, Z - 3, 0, 2.5, 16, 2.5, wall[0], wall[1], wall[2]); pBox(X + 18, 16, Z - 3, 0, 3.2, 2.2, 3.2, dk[0], dk[1], dk[2]); pBox(X + 18, 16.3, Z - 3, 0, 3.4, 1.4, 3.4, glass[0], glass[1], glass[2], .4); pSph(X + 18, 17.6, Z - 3, 0, .3, .3, .3, [1, .3, .2], 1.6);
  const px = X - 4, pz = Z + 16; pBox(px, 2, pz, 0, 2, 1.6, 9, .92, .92, .95); pSph(px, 2, pz + 5, 0, 1.6, 1.4, 2.4, [.92, .92, .95]); pBox(px, 2.3, pz - 2, 0, 9, .3, 2.2, .9, .9, .93); pBox(px, 3.4, pz - 4, 0, .2, 2, 1.6, .9, .9, .93);
  pBox(X, .04, Z + 26, 0, 10, .02, 40, .2, .2, .22); for (let k = -4; k <= 4; k++) pBox(X, .06, Z + 12 + k * 4, 0, .8, .01, 1.4, .95, .9, .2, .3);
}
function hut(x, z) { pBox(x, 1.1, z, 0, 2.4, 1.1, 2.2, .55, .4, .25); pBox(x, 2.3, z, .3, 3, .25, 2.8, .7, .5, .25, .1); pBox(x, 1, z + 1.1, 0, .9, 1.4, .1, .25, .15, .1); }
function tikiBar(x, z) { pBox(x, .8, z, 0, 4, .9, 1.4, .5, .35, .2); pBox(x, 1.4, z, 0, 4.2, .15, 1.6, .4, .28, .16); for (let k = 0; k < 4; k++) pBox(x - 1.5 + k, 2.3, z, 0, .15, 1.8, .15, .4, .3, .18); pBox(x, 3.3, z, .2, 5, .2, 2.4, .6, .45, .2, .1); for (let k = 0; k < 5; k++) pSph(x - 1.6 + k * .8, 1.1, z - .4, 0, .12, .18, .12, [[1, .3, .3], [1, .8, .2], [.3, .7, 1]][k % 3], .3); }
function buildIsland() {
  const X = ISLAND.x, Z = ISLAND.z, sand = [.88, .82, .6], grass = [.3, .62, .3];
  if (WORLD && WORLD.specials) WORLD.specials.push({ x: X, z: Z, w: 210, d: 210, h: .6 });
  // côte ARRONDIE : taches de sable et d'herbe qui se chevauchent (plus de bord carré)
  for (const [ox, oz, rr] of [[0, 0, 72], [45, 25, 46], [-38, 28, 42], [22, -44, 44], [-32, -34, 40], [58, -12, 32], [-58, 8, 34], [5, 58, 34]]) pSph(X + ox, .3, Z + oz, 0, rr, .5, rr * .92, sand);
  for (const [ox, oz, rr] of [[0, 0, 50], [28, 16, 32], [-26, 20, 30], [16, -30, 32], [-24, -22, 26]]) pSph(X + ox, .4, Z + oz, 0, rr, .4, rr * .92, grass);
  for (const [ox, oz] of [[-8, -4], [12, 8]]) pSph(X + ox, .5, Z + oz, 0, 15, 5, 15, [.26, .54, .26]);   // petites collines
  for (let k = 0; k < 44; k++) { if (Math.random() < .12) continue; const a = wR(0, 6.28), d = wR(14, 92); palm(X + Math.cos(a) * d, Z + Math.sin(a) * d, Math.random, Math.random() < .5); }
  for (const [ox, oz] of [[-30, -20], [25, -30], [-10, 30], [40, 20]]) hut(X + ox, Z + oz);
  tikiBar(X - 5, Z - 5);
  pBox(X, .62, Z + 55, 0, 8, .04, 44, .2, .2, .22); const px = X, pz = Z + 52; pBox(px, 1.4, pz, 0, 1.6, 1.2, 7, .9, .9, .93); pSph(px, 1.4, pz + 4, 0, 1.3, 1.1, 2, [.9, .9, .93]); pBox(px, 1.6, pz - 1.5, 0, 7, .25, 1.8, .9, .9, .93);
  pBox(X + 55, 1, Z + 40, .4, 1.2, .8, .8, .5, .35, .15); pBox(X + 55, 1.6, Z + 40, .4, 1.2, .4, .8, .85, .68, .2, .6);
  pBox(X, 2.2, Z - 58, 0, .1, 2, .1, .3, .2, .1); pBox(X, 3.4, Z - 58, 0, 3, .6, .1, 1, .85, .4, .3);
  // petites îles voisines rondes (décor)
  for (const [ox, oz, rr] of [[-175, 95, 34], [160, -125, 42], [45, 185, 26]]) {
    if (WORLD && WORLD.specials) WORLD.specials.push({ x: X + ox, z: Z + oz, w: rr * 1.5, d: rr * 1.5, h: .5 });
    for (const [bx, bz, br] of [[0, 0, rr], [rr * .4, rr * .2, rr * .6], [-rr * .35, rr * .25, rr * .55]]) pSph(X + ox + bx, .3, Z + oz + bz, 0, br, .45, br * .9, sand);
    pSph(X + ox, .4, Z + oz, 0, rr * .5, .35, rr * .5, grass);
    for (let k = 0; k < 6; k++) { const a = wR(0, 6.28), d = wR(5, rr * .6); palm(X + ox + Math.cos(a) * d, Z + oz + Math.sin(a) * d, Math.random, Math.random() < .5); }
  }
}
function buildWarshipInterior(I, v, room, box, deco, npc, lamps) {
  const metal = [.3, .34, .38], wall = [.26, .3, .34], ceil = [.4, .44, .48], screen = [.15, .5, .7];
  room(50, 34, 6, metal, wall, ceil, -3, -2);
  lamps([-18, -6, 6, 18], [-10, 0, 10], 6);
  deco(() => { for (let k = -4; k <= 4; k++) pBox(k * 5, 5.6, 0, 0, .18, .18, 32, .5, .45, .3); for (const sx of [-24, 24]) pBox(sx, 2, 0, 0, .15, .15, 32, .55, .5, .35); });
  deco(() => { pBox(0, 3.4, -16.5, 0, 16, 4, .2, screen[0], screen[1], screen[2], .5); for (let k = 0; k < 8; k++) pBox(-7 + k * 2, 3.4, -16.3, 0, .9, 1.2, .1, Math.sin(G.t + k) > 0 ? .2 : .6, .8, .9, .6); });
  for (let k = -2; k <= 2; k++) { box(k * 4, -12, 3, 1.2, 1.2, [.2, .22, .26]); deco(() => { for (let j = 0; j < 4; j++) pBox(k * 4 - 1 + j * .6, 1.4, -12, -.5, .22, .14, .3, j % 2 ? .2 : .9, .9, .3, .6); }); }
  npc(-8, -13, 0, "idle"); npc(0, -13, 0, "idle"); npc(8, -13, 0, "idle");
  box(0, 2, 7, 3, 1, [.3, .22, .15]); deco(() => { pBox(0, 1.6, 2, 0, 6.6, .12, 2.6, .35, .26, .18); pBox(0, 2.5, 2, 0, 3, .05, 1.6, .2, .7, .9, .8); });
  for (const [cx, cz] of [[-2.6, 0], [0, 0], [2.6, 0], [-2.6, 4], [0, 4], [2.6, 4]]) box(cx, cz, .7, .7, 1, [.25, .25, .28]);
  npc(-2.6, 4, Math.PI, "idle"); npc(2.6, 0, 0, "idle");
  for (const sx of [-22, 22]) for (let k = 0; k < 3; k++) { box(sx, -8 + k * 5, 1, 4, 2, [.32, .34, .4]); deco(() => pBox(sx + (sx < 0 ? .6 : -.6), 1.2, -8 + k * 5, 0, .1, 2, 3.6, .4, .44, .5)); }
  deco(() => { pBox(14, 2, 12, 0, 3, 2, 3, .3, .32, .36); pBox(14, 2.5, 15, 0, .3, .3, 4, .2, .2, .22); });
  I.stations.push({ x: 0, z: -15, label: () => (GS.navy && GS.navy.shipDay === GS.day) ? "Documents déjà volés aujourd'hui" : "Voler les documents secrets (salle de contrôle)", act: () => { if (typeof stealWarshipDocs === "function") stealWarshipDocs(); } });
  I.stations.push({ x: 0, z: 15, label: "Remonter sur le pont", act: () => { try { exitInterior(); } catch (e) { } try { if (typeof boardWarship === "function") boardWarship(); } catch (e) { } } });
}
function travelTo(x, z, name) {
  const go = () => { try { if (PL.mode === "car" && typeof leaveVehicleQuiet === "function") leaveVehicleQuiet(); } catch (e) { } Object.assign(PL, { x, z, y: 1, vx: 0, vz: 0, vy: 0, down: 0, swim: false, para: false }); try { if (typeof CAMS !== "undefined") CAMS.pos = null; } catch (e) { } };
  if (typeof fadeTo === "function") fadeTo(name, go, 1); else go();
}
/* ===== Vague D : buissons (feuilles) + sous-marins de chasse à 6★ ===== */
function hedgeHit(dt) {
  if (PL.mode !== "car" || G.world !== "real" || !WORLD.hedges) return;
  const v = PL.veh;
  // UNIQUEMENT une vraie voiture au sol : jamais un avion, un hélico, un bateau, ni un véhicule en l'air (sinon l'avion calait en vol)
  if (!v || !v.onGround || (v.y || 0) > 1.4 || (v.T && (v.T.jet || v.T.heli || v.T.boat || v.T.tank))) return;
  if (typeof playerSpeed !== "function" || playerSpeed() < 10) return;
  const margin = 1.1;
  for (const h of WORLD.hedges) {
    const dx = v.x - h.x, dz = v.z - h.z;
    if (Math.abs(dx) > h.hw + 3 || Math.abs(dz) > h.hw + 3) continue;
    const c = Math.cos(h.yaw), s = Math.sin(h.yaw), along = dx * c + dz * s, perp = -dx * s + dz * c;   // repère local de la haie
    if (Math.abs(along) < h.hw + margin && Math.abs(perp) < h.hd + margin) {                             // on est vraiment DANS la haie (pas juste à côté sur la route)
      v.vx *= .9; v.vz *= .9;                                                                            // léger ralenti (plus un arrêt net)
      if (!v._hedgeT || G.t - v._hedgeT > .35) { v._hedgeT = G.t; try { sfx("whoosh"); } catch (e) { } for (let k = 0; k < 5; k++) WILDLEAVES.push({ x: v.x + rnd(-1.2, 1.2), y: .8 + rnd(0, 1.2), z: v.z + rnd(-1.2, 1.2), vx: rnd(-2.5, 2.5), vy: rnd(1.5, 3.5), vz: rnd(-2.5, 2.5), life: 1.5, col: [.2 + Math.random() * .2, .45 + Math.random() * .3, .14], rot: Math.random() * 6, rs: rnd(-6, 6) }); }
      break;
    }
  }
  void dt;
}
function updateLeaves(dt) {
  for (let i = WILDLEAVES.length - 1; i >= 0; i--) { const l = WILDLEAVES[i]; l.life -= dt; if (l.life <= 0) { WILDLEAVES.splice(i, 1); continue; }
    l.vy -= 5 * dt; l.vx *= .96; l.vz *= .96; l.x += l.vx * dt; l.y += l.vy * dt; l.z += l.vz * dt; l.rot += l.rs * dt; if (l.y < .06) { l.y = .06; l.vy = 0; } }
}
function drawLeaves(p) { for (const l of WILDLEAVES) { if (Math.abs(l.x - p[0]) > 60 || Math.abs(l.z - p[2]) > 60) continue; pBox(l.x, l.y, l.z, l.rot, .12, .02, .18, l.col[0], l.col[1], l.col[2], -2); } }
function wildSeaHunt(dt, p) {
  const jetSea = PL.mode === "car" && PL.veh && PL.veh.T.jet && !PL.veh.onGround;
  const nearWater = typeof groundInfo === "function" && groundInfo(p[0], p[2], 0).water;
  const onWater = (PL.mode === "car" && PL.veh && PL.veh.T.boat) || (PL.mode === "foot" && PL.swim) || jetSea || nearWater;
  const active = (GS.wanted || 0) >= 6 && G.world === "real" && onWater;
  WILDNAVY.hunt = WILDNAVY.hunt || []; const subs = WILDNAVY.hunt;
  if (active && subs.length < 2 && (G.subHuntT = (G.subHuntT || 0) - dt) <= 0 && typeof newVeh === "function") {
    G.subHuntT = 5;
    for (let t = 0; t < 30; t++) { const a = Math.random() * 6.28, d = 170 + Math.random() * 130, x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d; if (groundInfo(x, z, 0).water) { const s = newVeh("sub", x, z, 0, { paint: [.1, .13, .12] }); s.hunter = true; s.ai = { mode: "sea" }; subs.push(s); if (subs.length === 1) toast("Des sous-marins de chasse te traquent !", "#ff5a6a"); break; } }
  }
  for (let i = subs.length - 1; i >= 0; i--) { const s = subs[i];
    if (VEHS.indexOf(s) < 0) { subs.splice(i, 1); continue; }
    if (!active) { const k = VEHS.indexOf(s); if (k >= 0) VEHS.splice(k, 1); subs.splice(i, 1); continue; }
    const dx = p[0] - s.x, dz = p[2] - s.z, d = Math.hypot(dx, dz) || 1, want = Math.atan2(dx, -dz), sp = clamp(d * .4, 6, 20);
    let da = ((want - s.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; s.yaw += clamp(da, -1, 1) * dt * .8;
    const nx = s.x + Math.sin(s.yaw) * sp * dt, nz = s.z - Math.cos(s.yaw) * sp * dt; if (groundInfo(nx, nz, 0).water) { s.x = nx; s.z = nz; }
    s.y = Math.sin(G.t * 1.5 + (s.id || 0)) * .1; s.speed = sp; s.vx = Math.sin(s.yaw) * sp; s.vz = -Math.cos(s.yaw) * sp; s.onGround = true;
    s.fireT = (s.fireT || 1) - dt; if (s.fireT <= 0 && d < 130) { s.fireT = 1 + Math.random(); try { shootFx([s.x, s.y + 2, s.z], [p[0] + rnd(-2, 2), (p[1] || 0) + 1, p[2] + rnd(-2, 2)], true); if (typeof gunSound === "function") gunSound(WEAPONS.rifle); } catch (e) { } if (Math.random() < .14 && typeof gotShot === "function") gotShot(10, "tir de sous-marin de chasse"); }
  }
}
function navyDefense(dt, p, nz) {
  // sous-marins PILOTABLES amarrés près de la plateforme (spawn une seule fois quand on approche)
  if (!WILDNAVY.spawned && Math.abs(p[0] - SUBB.x) < 700 && Math.abs(p[2] - SUBB.z) < 700 && typeof newVeh === "function") {
    WILDNAVY.spawned = true;
    try { for (const [ox, oz] of [[-32, -14], [-32, -4], [-32, 6]]) { const v = newVeh("sub", SUBB.x + ox, SUBB.z + oz, Math.PI / 2, { paint: [.16, .2, .19] }); v.navy = true; WILDNAVY.subs.push(v); } } catch (e) { }
  }
  // SNIPERS stationnés : apparaissent à l'approche, disparaissent quand on s'éloigne
  const near = nz || Math.abs(p[0] - NAVY.x) < 300 || Math.abs(p[0] - CARR.x) < 300;
  const nearZ = Math.abs(p[2] - 1200) < 320;
  if (near && nearZ && !WILDNAVY.snipers.length && typeof newUnit === "function") {
    const posts = [[NAVY.x, NAVY.z + 34], [NAVY.x, NAVY.z - 22], [CARR.x - 12, CARR.z], [CARR.x + 14, CARR.z - 14], [CARR.x, CARR.z + 40], [SUBB.x, SUBB.z - 6], [SUBB.x + 6, SUBB.z + 4]];
    for (const [sx, sz] of posts) { try { const u = newUnit("sniper", sx, sz, "post"); Object.assign(u, { home: true, homeMode: "post", world: "real", navy: true }); WILDNAVY.snipers.push(u); } catch (e) { } }
  }
  if ((!near || !nearZ) && WILDNAVY.snipers.length) { for (const u of WILDNAVY.snipers) { const i = UNITS.indexOf(u); if (i >= 0) UNITS.splice(i, 1); } WILDNAVY.snipers = []; }
  void dt;
}

function updateAnimal(a, dt, p) {
  a.t += dt; a.ph += dt * (a.k === "butterfly" ? 18 : a.k === "pigeon" || a.k === "gull" ? 8 : 6) * (Math.hypot(a.vx, a.vz) > .2 || a.state === "fly" ? 1 : .15);
  const dpl = Math.hypot(a.x - p[0], a.z - p[2]);
  if (a.k === "gull") { // cercles au-dessus de l'eau
    a.ca += dt * .5; a.x = a.cx + Math.cos(a.ca) * a.cr; a.z = a.cz + Math.sin(a.ca) * a.cr; a.yaw = a.ca + Math.PI / 2;
    a.y += (wR(8, 13) - a.y) * dt * .3; a.cx += wR(-2, 2) * dt; a.cz += wR(-2, 2) * dt; a.flap = (Math.sin(a.ph) > .3) ? 1 : 0; return;
  }
  if (a.k === "butterfly") { a.yaw += wR(-4, 4) * dt; a.x += Math.cos(a.yaw) * dt * 1.4; a.z += Math.sin(a.yaw) * dt * 1.4; a.y += Math.sin(a.t * 3) * dt * .6; a.y = Math.max(.4, Math.min(2.2, a.y)); return; }
  if (a.k === "pigeon") {
    if (a.state === "fly") { a.y += dt * 5; a.x += Math.cos(a.yaw) * dt * 7; a.z += Math.sin(a.yaw) * dt * 7; a.flap = 1; if (a.y > 18) a.state = "gone"; return; }
    if (dpl < 7) { a.state = "fly"; a.yaw = Math.atan2(a.z - p[2], a.x - p[0]); try { sfx("flap"); } catch (e) { } return; }
    if (a.state === "peck") { a.pk = (a.pk || 0) + dt; if (a.pk > a.tt) { a.state = "wander"; a.tt = wR(2, 4); a.pk = 0; } a.vx = a.vz = 0; }
    else { a.tt -= dt; if (a.tt <= 0) { a.state = "peck"; a.tt = wR(1, 3); a.yaw = wR(0, 6.28); } const sp = 1.1; a.x += Math.cos(a.yaw) * sp * dt; a.z += Math.sin(a.yaw) * sp * dt; }
    return;
  }
  // chiens & chats : errance douce, évitent le joueur de peu
  a.tt -= dt; if (a.tt <= 0) { a.tt = wR(2, 5); a.yaw += wR(-1.4, 1.4); a.state = Math.random() < .3 ? "sit" : "walk"; }
  let sp = a.state === "sit" ? 0 : (a.k === "cat" ? 1.6 : 2.1);
  if (dpl < 4 && a.k !== "dog") { a.yaw = Math.atan2(a.z - p[2], a.x - p[0]); sp = a.k === "cat" ? 4 : 2.6; a.state = "walk"; }
  a.x += Math.cos(a.yaw) * sp * dt; a.z += Math.sin(a.yaw) * sp * dt;
  // éviter de finir dans un immeuble (rebond simple)
  if (typeof lotOf === "function") { const lot = lotOf(a.x, a.z); if (lot) for (const b of lot.boxes) if (Math.abs(a.x - b.x) < b.w / 2 + .5 && Math.abs(a.z - b.z) < b.d / 2 + .5) { a.yaw += Math.PI; a.x += Math.cos(a.yaw) * sp * dt * 2; a.z += Math.sin(a.yaw) * sp * dt * 2; break; } }
  a.moving = sp > .1;
}

function updatePet(dt, p) {
  const behind = PL.yaw + Math.PI, tx = p[0] + Math.cos(behind) * 2.4 + Math.cos(PET.ph * .5) * .6, tz = p[2] + Math.sin(behind) * 2.4;
  const dx = tx - PET.x, dz = tz - PET.z, d = Math.hypot(dx, dz);
  let sp = d > 7 ? 7 : d > 2 ? 3.4 : 0;
  if (d > .3) { PET.yaw = Math.atan2(dz, dx); PET.x += dx / d * sp * dt; PET.z += dz / d * sp * dt; }
  PET.moving = sp > .1; PET.ph += dt * (3 + sp);
  PET.bark -= dt; if (PET.bark <= 0) { PET.bark = wR(8, 20); try { sfx("dog"); } catch (e) { } }
}

function ambientSounds(dt, p) {
  const day = GS.tod > 6 && GS.tod < 20, dusk = GS.tod >= 20 || GS.tod < 6, nearW = wNearWater(p[0], p[2]);
  WILDT.bird -= dt; WILDT.gull -= dt; WILDT.cricket -= dt; WILDT.dog -= dt;
  if (day && WILDT.bird <= 0) { WILDT.bird = wR(1.6, 4.5); try { sfx(Math.random() < .5 ? "bird" : "bird2"); } catch (e) { } }
  if (nearW && WILDT.gull <= 0) { WILDT.gull = wR(2.5, 6); try { sfx("gull"); } catch (e) { } }
  if (dusk && WILDT.cricket <= 0) { WILDT.cricket = wR(1.2, 3); try { sfx(Math.random() < .15 ? "owl" : "cricket"); } catch (e) { } }
  if (WILDT.dog <= 0) { WILDT.dog = wR(12, 28); if (ANIMALS.some(a => a.k === "dog")) { try { sfx("dog"); } catch (e) { } } }
}

/* =====================================================================
   5) GARDES DU NAVIRE (matelots dessinés + repère pont)
   ===================================================================== */
function onDeck(p) { return Math.abs(p[0] - NAVY.x) < NAVY.hullW / 2 + 1 && Math.abs(p[2] - NAVY.z) < NAVY.hullL / 2 + 1 && PL.y > NAVY.deckY - 1; }
function updateWarshipGuards(dt, p) {
  const near = Math.abs(p[0] - NAVY.x) < 120 && Math.abs(p[2] - NAVY.z) < 160;
  if (!near) { WILDSHIPUNITS = []; return; }
  if (!WILDSHIPUNITS.length) {
    const pts = [[0, 30], [0, -30], [6, 0], [-6, 10], [0, NAVY.bridgeZ - NAVY.z]];
    for (const [ox, oz] of pts) WILDSHIPUNITS.push({ x: NAVY.x + ox, z: NAVY.z + oz, yaw: wR(0, 6.28), ph: wR(0, 6), tt: wR(2, 5) });
  }
  for (const g of WILDSHIPUNITS) { g.tt -= dt; if (g.tt <= 0) { g.tt = wR(2, 6); g.yaw += wR(-1, 1); } g.ph += dt * 2; }
}

/* =====================================================================
   6) OFFRES D'INTERACTION (abordage, documents, adoption, base sous-marine)
   ===================================================================== */
function wildOffers(offer, p) {
  try {
    if (G.world === "real") {   // aéroport / île : accessible à pied ou en voiture
      if (Math.hypot(p[0] - AIRPORT.x, p[2] - AIRPORT.z) < 8) offer("✈ Voyager vers l'Île Paradis — 5 000 $", () => { if (typeof buy === "function") buy(5000, () => { bigMsg("ÎLE PARADIS"); travelTo(ISLAND.x, ISLAND.z + 30, "EN VOL…"); }); }, 1.4);
      if (Math.hypot(p[0] - ISLAND.x, p[2] - (ISLAND.z + 55)) < 11) offer("✈ Rentrer à Port-Corail", () => travelTo(AIRPORT.x, AIRPORT.z + 8, "RETOUR…"), 1.4);
    }
    if (G.world !== "real" || PL.mode !== "foot") {
      // en bateau on peut quand même aborder par le flanc
      if (G.world === "real" && PL.mode === "car" && PL.veh && PL.veh.T && PL.veh.T.boat) {
        if (Math.hypot(p[0] - (NAVY.x + NAVY.hullW / 2 + 2), p[2] - NAVY.z) < 10) offer("⚓ Monter à bord du navire de guerre", boardWarship, 1.5);
        if (Math.hypot(p[0] - SUBB.x, p[2] - SUBB.z) < 8) offer("🌊 Plonger dans la base sous-marine", enterSubBase, 1.5);
      }
      return;
    }
    // abordage depuis l'eau / la plateforme tribord
    if (!onDeck(p) && Math.hypot(p[0] - (NAVY.x + NAVY.hullW / 2 + 2), p[2] - NAVY.z) < 9) offer("⚓ Monter à bord du navire de guerre", boardWarship, 1.2);
    if (onDeck(p)) {
      // voler les documents sur la passerelle
      if (Math.hypot(p[0] - NAVY.x, p[2] - NAVY.bridgeZ) < 6) offer("📄 Voler les documents secrets (passerelle)", stealWarshipDocs, .8);
      // redescendre
      if (p[0] > NAVY.x + NAVY.hullW / 2 - 4) offer("Descendre du navire (à l'eau)", leaveWarship, 1.5);
      if (Math.hypot(p[0] - NAVY.x, p[2] - (NAVY.z + 10)) < 5) { const wv = WORLD.venues && WORLD.venues.find(x => x.kind === "warship"); if (wv && typeof enterVenue === "function") offer("🚪 Entrer dans le navire (intérieur)", () => enterVenue(wv), .8); }
    }
    // porte-bombe nucléaire
    if (!onCarrier(p) && Math.hypot(p[0] - (CARR.x - CARR.hullW / 2 - 2), p[2] - CARR.z) < 9) offer("⚓ Monter sur le porte-bombe nucléaire", boardCarrier, 1.2);
    if (onCarrier(p)) {
      if (Math.hypot(p[0] - CARR.x, p[2] - (CARR.z + CARR.hullL / 2 - 36)) < 7) offer("☢ Voler les codes de la bombe nucléaire", stealNukeCodes, .8);
      if (p[0] < CARR.x - CARR.hullW / 2 + 4) offer("Descendre du porte-avions (à l'eau)", leaveCarrier, 1.5);
    }
    // base sous-marine
    if (Math.hypot(p[0] - SUBB.x, p[2] - SUBB.z) < 6) offer("🌊 Plonger dans la base sous-marine", enterSubBase, 1);
    // cabane de plongée : acheter une combinaison
    if (Math.hypot(p[0] - DIVESHOP.x, p[2] - DIVESHOP.z) < 4.5) {
      if (!GS.wetsuit) offer("🤿 Acheter une combinaison de plongée — 1 500 $", () => { if (typeof buy === "function") buy(1500, () => { GS.wetsuit = true; bigMsg("COMBINAISON DE PLONGÉE"); toast("Nage dans la mer et appuie sur ESPACE pour plonger ! Attention aux requins et aux abysses.", "#7fe"); }); }, 1);
      else offer("🤿 Tu as la combinaison (nage + ESPACE pour plonger)", () => toast("Va dans l'eau, puis maintiens ESPACE pour descendre."), 1);
    }
    // adopter un chien errant
    if (!GS.pet) { let best = null, bd = 2.4; for (const a of ANIMALS) if (a.k === "dog") { const d = Math.hypot(a.x - p[0], a.z - p[2]); if (d < bd) { bd = d; best = a; } }
      if (best) offer("🐶 Caresser et adopter le chien", () => adoptDog(best), bd); }
    else if (PET && Math.hypot(PET.x - p[0], PET.z - p[2]) < 2.4) offer("🐶 Caresser ton chien", () => { try { sfx("dog"); } catch (e) { } toast("Ton chien remue la queue !", "#ffd84a"); }, 1.8);
  } catch (e) { }
}

function boardWarship() { Object.assign(PL, { x: NAVY.x, y: NAVY.deckY + .15, z: NAVY.z, vx: 0, vy: 0, vz: 0, swim: false }); try { sfx("land"); } catch (e) { } toast("À bord du navire de guerre. La passerelle est à l'avant…", "#cfe"); }
function leaveWarship() { Object.assign(PL, { x: NAVY.x + NAVY.hullW / 2 + 4, y: 0, z: NAVY.z, vx: 0, vy: 0, vz: 0 }); toast("Tu plonges du bord."); }
function stealWarshipDocs() {
  if (!GS.navy) GS.navy = {};
  if (GS.navy.shipDay === GS.day) { toast("Documents déjà pris aujourd'hui."); return; }
  GS.navy.shipDay = GS.day; money(6000); if (typeof addXP === "function") addXP(600);
  bigMsg("DOCUMENTS VOLÉS · ALERTE MAXIMALE"); toast("La marine riposte ! Fuis le navire. +6 000 $", "#ff5a5a");
  try { alarmSound(); } catch (e) { } if (typeof setWanted === "function") setWanted(Math.max(GS.wanted || 0, 6));
}
function onCarrier(p) { return Math.abs(p[0] - CARR.x) < CARR.hullW / 2 + 1 && Math.abs(p[2] - CARR.z) < CARR.hullL / 2 + 1 && PL.y > CARR.deckY - 1; }
function boardCarrier() { Object.assign(PL, { x: CARR.x, y: CARR.deckY + .15, z: CARR.z, vx: 0, vy: 0, vz: 0, swim: false }); try { sfx("land"); } catch (e) { } toast("Sur le pont du porte-bombe nucléaire. La bombe est à l'avant…", "#cfe"); }
function leaveCarrier() { Object.assign(PL, { x: CARR.x - CARR.hullW / 2 - 4, y: 0, z: CARR.z, vx: 0, vy: 0, vz: 0 }); toast("Tu plonges du bord."); }
function stealNukeCodes() {
  if (!GS.navy) GS.navy = {};
  if (GS.navy.nukeDay === GS.day) { toast("Codes déjà copiés aujourd'hui."); return; }
  GS.navy.nukeDay = GS.day; money(12000); if (typeof addXP === "function") addXP(1200);
  bigMsg("CODES NUCLÉAIRES VOLÉS · ★★★★★★"); toast("Toute l'armée te traque ! Fuis le porte-avions. +12 000 $", "#ff3030");
  try { alarmSound(); } catch (e) { } if (typeof setWanted === "function") setWanted(6);
}
function enterSubBase() {
  const v = WORLD && WORLD.venues && WORLD.venues.find(x => x.kind === "subbase");
  if (v && typeof enterVenue === "function") enterVenue(v); else toast("Sas verrouillé.");
}
function adoptDog(a) {
  GS.pet = { col: a.col, name: "Rex" }; const i = ANIMALS.indexOf(a); if (i >= 0) ANIMALS.splice(i, 1);
  PET = { x: a.x, z: a.z, y: 0, yaw: a.yaw, ph: 0, bark: wR(4, 8), col: a.col };
  try { sfx("dog"); } catch (e) { } bigMsg("TU AS ADOPTÉ UN CHIEN !"); toast("Rex te suit maintenant partout. 🐶", "#ffd84a");
  try { saveGame(); } catch (e) { }
}

/* =====================================================================
   7) DESSIN (appelé depuis buildScene, monde réel)
   ===================================================================== */
function wildDraw(cam) {
  try {
    const p = playerPos();
    for (const a of ANIMALS) { if (a.state === "gone") continue; if (Math.hypot(a.x - p[0], a.z - p[2]) > 150) continue; drawAnimal(a); }
    if (PET) drawDog(PET.x, PET.y, PET.z, PET.yaw, PET.col, PET.ph, PET.moving);
    drawTurrets(p);
    drawWildExtras(p);
    aquaDraw(p);
    drawLeaves(p);
    drawSkids(p);
    // matelots sur le pont du navire
    if (WILDSHIPUNITS.length && typeof drawHuman === "function") {
      for (const g of WILDSHIPUNITS) { const lk = { skin: [.8, .62, .5], shirt: [.9, .9, .92], pants: [.15, .2, .35], hair: [.1, .1, .1], shoes: [.1, .1, .1], hairStyle: "short", hat: [.9, .9, .92], top: "tee", h: 1, wide: 1 };
        try { drawHuman(g.x, NAVY.deckY, g.z, g.yaw, lk, g.ph, .3, "walk", 0, 0, 1, { weapon: "rifle" }); } catch (e) { } }
    }
    // repères (phares) navire & base
    if (typeof drawMarker === "function") {
      if (Math.abs(p[0] - NAVY.x) < 260 && Math.abs(p[2] - NAVY.z) < 320) drawMarker(NAVY.x + NAVY.hullW / 2 + 2, 0, NAVY.z, [1, .3, .2], 1.1);
      if (Math.abs(p[0] - SUBB.x) < 260 && Math.abs(p[2] - SUBB.z) < 320) drawMarker(SUBB.x, 0, SUBB.z, [.3, .8, 1], 1);
    }
  } catch (e) { }
}

function drawAnimal(a) {
  if (a.k === "dog" || a.k === "cat") drawDog(a.x, a.y, a.z, a.yaw, a.col, a.ph, a.moving, a.k === "cat");
  else if (a.k === "pigeon") drawBird(a, false);
  else if (a.k === "gull") drawBird(a, true);
  else if (a.k === "butterfly") drawButterfly(a);
}

function drawDog(x, y, z, yaw, col, ph, moving, cat) {
  const s = cat ? .7 : 1, F = mkF(x, y, z, yaw, 0, 0), dk = [col[0] * .8, col[1] * .8, col[2] * .8];
  pL(F, 0, .42 * s, 0, .22 * s, .2 * s, .5 * s, col[0], col[1], col[2]);                 // torse
  pL(F, 0, .5 * s, .42 * s, .2 * s, .2 * s, .22 * s, col[0], col[1], col[2]);            // poitrail
  // tête
  const hF = mkF(fPt(F, 0, .6 * s, .62 * s)[0], fPt(F, 0, .6 * s, .62 * s)[1], fPt(F, 0, .6 * s, .62 * s)[2], yaw, 0, 0);
  pL(hF, 0, 0, .05, .16 * s, .16 * s, .2 * s, col[0], col[1], col[2]);
  pL(hF, 0, -.03 * s, .25 * s, .09 * s, .08 * s, .14 * s, dk[0], dk[1], dk[2]);           // museau
  pSph(fPt(hF, 0, -.02 * s, .36 * s)[0], fPt(hF, 0, -.02 * s, .36 * s)[1], fPt(hF, 0, -.02 * s, .36 * s)[2], 0, .04 * s, .04 * s, .04 * s, [.05, .05, .05], .2); // truffe
  for (const sd of [-1, 1]) pL(hF, sd * .12 * s, .15 * s, .02 * s, .05 * s, cat ? .14 * s : .1 * s, .04 * s, dk[0], dk[1], dk[2]); // oreilles
  // pattes animées
  const sw = moving ? Math.sin(ph) * .25 * s : 0, sw2 = moving ? Math.sin(ph + Math.PI) * .25 * s : 0;
  const legs = [[.12, .34, sw], [-.12, .34, sw2], [.11, -.38, sw2], [-.11, -.38, sw]];
  for (const [lx, lz, sg] of legs) { const top = fPt(F, lx * s, .34 * s, lz * s), foot = fPt(F, lx * s, .02 * s, lz * s + sg); pSeg(top, foot, .05 * s, dk[0], dk[1], dk[2]); }
  // queue
  const tb = fPt(F, 0, .5 * s, -.5 * s), tt = fPt(F, 0, (cat ? .9 : .66) * s + Math.sin(G.t * 9) * .08, -.72 * s);
  pSeg(tb, tt, .05 * s, col[0], col[1], col[2]);
}

function drawBird(a, gull) {
  const col = a.col, s = gull ? 1.3 : .8, F = mkF(a.x, a.y, a.z, a.yaw, 0, 0);
  pL(F, 0, 0, 0, .12 * s, .12 * s, .28 * s, col[0], col[1], col[2]);                       // corps
  pL(F, 0, .08 * s, .2 * s, .1 * s, .1 * s, .1 * s, col[0], col[1], col[2]);               // tête
  pL(F, 0, .06 * s, .32 * s, .03 * s, .03 * s, .08 * s, 1, .7, .2);                        // bec
  // ailes
  const flap = (a.state === "fly" || gull) ? Math.sin(a.ph) * .5 : (a.flap ? .3 : -.1);
  for (const sd of [-1, 1]) { const wF = mkF(a.x, a.y + .05 * s, a.z, a.yaw, 0, sd * (gull ? flap : flap * .6)); pL(wF, sd * .3 * s, 0, 0, .3 * s, .03 * s, .16 * s, col[0] * .9, col[1] * .9, col[2] * .95);
    if (gull) pL(wF, sd * .55 * s, 0, -.02 * s, .18 * s, .025 * s, .1 * s, .2, .2, .22); }
  pL(F, 0, 0, -.28 * s, .08 * s, .02 * s, .14 * s, col[0] * .9, col[1] * .9, col[2] * .9); // queue
}

function drawButterfly(a) {
  const F = mkF(a.x, a.y, a.z, a.yaw, 0, 0), c1 = a.col, c2 = [1, .85, .2], flap = Math.abs(Math.sin(a.ph)) * .9 + .1;
  pL(F, 0, 0, 0, .02, .02, .1, .1, .1, .1);
  for (const sd of [-1, 1]) { const wF = mkF(a.x, a.y, a.z, a.yaw, 0, sd * flap); pL(wF, sd * .12, 0, .04, .12, .01, .1, c1[0], c1[1], c1[2], .4); pL(wF, sd * .1, 0, -.08, .09, .01, .07, c2[0], c2[1], c2[2], .4); }
}

/* ---------- sous-marin pilotable (type "sub", dessiné dans le repère du véhicule) ---------- */
function drawSub(v, F, pc) {
  const L = v.T.len, Wd = v.T.w, hull = pc, dk = [pc[0] * .6, pc[1] * .6, pc[2] * .65];
  pL(F, 0, .5, 0, Wd, .95, L * .78, hull[0], hull[1], hull[2], -9);                 // corps
  pL(F, 0, .5, L * .42, Wd * .6, .7, L * .16, hull[0], hull[1], hull[2], -9);        // proue
  pL(F, 0, .5, -L * .42, Wd * .55, .65, L * .16, hull[0], hull[1], hull[2], -9);     // poupe
  pL(F, 0, 1.0, 0, Wd * .55, .08, L * .66, dk[0], dk[1], dk[2]);                     // pont
  pL(F, 0, 1.7, -.4, Wd * .5, 1.3, L * .14, hull[0] * 1.1, hull[1] * 1.1, hull[2] * 1.15); // kiosque
  pL(F, 0, 1.75, -.4 + L * .06, Wd * .4, .35, .05, .3, .7, .9);                      // vitres
  pL(F, 0, 2.7, -.4, .07, .9, .07, dk[0], dk[1], dk[2]);                             // périscope
  pL(F, .25, 2.5, -.4, .05, .6, .05, dk[0], dk[1], dk[2]);                           // antenne
  for (const s of [-1, 1]) pL(F, s * (Wd * .5 + .1), 1.0, .3, .5, .07, .5, dk[0], dk[1], dk[2]); // barres de plongée
  pL(F, 0, 1.1, -L * .46, .08, 1.1, .6, dk[0], dk[1], dk[2]);                        // dérive arrière
  pL(F, 0, .5, -L * .5, .5, .5, .1, .6, .6, .62, -2);                                // hélice
  if (v === PL.veh || v.driver) pLC(F, 0, 2.15, -.4, .22, .25, .22, (v.driver || GS.look).skin);
}

/* ---------- physique du sous-marin : avance comme un bateau + PLONGÉE (ESPACE plonger, T remonter) ---------- */
function subPhysics(v, inp, dt) {
  const gi = groundInfo(v.x, v.z, 0), water = gi.water;
  const fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = Math.sin(v.yaw);
  let vf = v.vx * fx + v.vz * fz, vl = v.vx * rx + v.vz * rz;
  if (water && v.dmg < 1) { const max = v.T.maxV; if (inp.thr > 0) vf += (vf < max ? v.T.acc * inp.thr : 0) * dt; else if (inp.thr < 0) vf -= (vf > 0 ? 7 : 3) * -inp.thr * dt; }
  vf -= Math.sign(vf) * (.35 + .005 * vf * vf) * dt * (water ? 1 : 30); if (!water) vf *= Math.exp(-6 * dt);
  v.yawRate += (inp.steer * .8 * clamp(Math.abs(vf) / 6, .2, 1) * Math.sign(vf || 1) - v.yawRate) * Math.min(1, dt * 3); v.yaw += v.yawRate * dt;
  vl *= Math.exp(-v.T.grip * dt);
  const nfx = Math.sin(v.yaw), nfz = -Math.cos(v.yaw), nrx = Math.cos(v.yaw), nrz = Math.sin(v.yaw);
  v.vx = nfx * vf + nrx * vl; v.vz = nfz * vf + nrz * vl;
  v.x += v.vx * dt; v.z += v.vz * dt;
  // profondeur : ESPACE (fly) plonge, T (turbo) remonte ; sinon on garde la profondeur (ballast)
  const dive = (inp.fly ? 1 : 0) - (inp.turbo ? 1 : 0);
  v.dive = clamp((v.dive || 0) + dive * dt * 3.5, 0, water ? 8 : 0);
  if (!water) v.dive = Math.max(0, v.dive - dt * 2);
  v.y = -v.dive + (water && v.dive < .25 ? Math.sin(G.t * 1.7 + v.id) * .07 : 0);
  v.pitch += ((v.dive < .05 ? -Math.min(.12, Math.abs(vf) * .005) : -dive * .22) - v.pitch) * Math.min(1, dt * 3);
  v.roll += (-v.yawRate * vf * .01 - v.roll) * Math.min(1, dt * 4);
  v.speed = vf; v.onGround = true; v.inWater = false; v.vy = 0; v.susp = 0;
  v.submerged = v.dive > .6;
  if (water && v.dive < .3 && Math.abs(vf) > 4 && Math.random() < dt * 22) { try { SMOKE.push({ x: v.x - nfx * v.T.len * .5 + rnd(-.6, .6), y: .06, z: v.z - nfz * v.T.len * .5 + rnd(-.6, .6), s: .22, life: 1.3, foam: true }); } catch (e) { } }
  else if (v.submerged && Math.random() < dt * 14) { try { SMOKE.push({ x: v.x + rnd(-.8, .8), y: v.y + 1 + rnd(0, .5), z: v.z + rnd(-.8, .8), s: .12, life: 1, foam: true }); } catch (e) { } } // bulles
}
// voile bleue sous l'eau (sous-marin ET plongée à pied) — plus sombre en profondeur / dans les abysses
function setDiveTint(on, deep) {
  try {
    let el = document.getElementById("gDive");
    if (!on) { if (el) el.style.display = "none"; return; }
    if (!el) { el = document.createElement("div"); el.id = "gDive";
      el.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:14";
      const h = document.getElementById("gHud"); if (h) h.insertBefore(el, h.firstChild); else return; }
    el.style.background = deep ? "radial-gradient(ellipse at center, rgba(2,10,22,.5) 8%, rgba(0,2,8,.93) 78%)" : "radial-gradient(ellipse at center, rgba(10,70,105,.22) 25%, rgba(3,26,52,.74) 100%)";
    el.style.display = "block";
  } catch (e) { }
}
function subOverlay(on) { setDiveTint(on, false); }

/* ---------- repères carte/radar : navire de guerre + base sous-marine ---------- */
function wildBlips(out) {
  try {
    out.push({ x: (NZONE.x0 + NZONE.x1) / 2, z: (NZONE.z0 + NZONE.z1) / 2, t: "✪", col: [1, .3, .2], name: "BASE NAVALE MILITAIRE (zone interdite)", edge: true });
    out.push({ x: NAVY.x, z: NAVY.z, t: "🚢", col: [.62, .68, .74], name: "Navire de guerre", edge: true });
    out.push({ x: CARR.x, z: CARR.z, t: "☢", col: [1, .85, .2], name: "Porte-bombe nucléaire", edge: true });
    out.push({ x: SUBB.x, z: SUBB.z, dot: "#3fd0ff", edge: true, big: true });
    out.push({ x: DIVESHOP.x, z: DIVESHOP.z, t: "🤿", col: [.1, .7, .9], name: "Cabane de plongée" });
  } catch (e) { }
}
function wildMap(c) {
  try {
    // navire de guerre (coque grise + proue pointue + îlot)
    c.fillStyle = "#565c62"; c.fillRect(NAVY.x - NAVY.hullW / 2, NAVY.z - NAVY.hullL / 2, NAVY.hullW, NAVY.hullL);
    c.beginPath(); c.moveTo(NAVY.x - NAVY.hullW / 2, NAVY.z + NAVY.hullL / 2); c.lineTo(NAVY.x, NAVY.z + NAVY.hullL / 2 + 16); c.lineTo(NAVY.x + NAVY.hullW / 2, NAVY.z + NAVY.hullL / 2); c.fill();
    c.fillStyle = "#8b9298"; c.fillRect(NAVY.x - 5, NAVY.bridgeZ - 10, 10, 20);
    // base sous-marine (grande plateforme + 3 sous-marins)
    c.fillStyle = "#35657d"; c.fillRect(SUBB.x - 13, SUBB.z - 13, 26, 26);
    c.fillStyle = "#1f2429"; for (let n = 0; n < 3; n++) c.fillRect(SUBB.x + 3, SUBB.z - 8 + n * 7 - 6, 24, 4.2);
    c.fillStyle = "#2ee6b0"; c.fillRect(SUBB.x - 1.4, SUBB.z - 1.4, 2.8, 2.8);
    // porte-bombe nucléaire (grand pont gris + proue)
    c.fillStyle = "#484d52"; c.fillRect(CARR.x - CARR.hullW / 2, CARR.z - CARR.hullL / 2, CARR.hullW, CARR.hullL);
    c.beginPath(); c.moveTo(CARR.x - CARR.hullW / 2, CARR.z + CARR.hullL / 2); c.lineTo(CARR.x, CARR.z + CARR.hullL / 2 + 18); c.lineTo(CARR.x + CARR.hullW / 2, CARR.z + CARR.hullL / 2); c.fill();
    // contour de la zone interdite
    c.strokeStyle = "rgba(255,60,40,.8)"; c.lineWidth = 5; c.strokeRect(NZONE.x0, NZONE.z0, NZONE.x1 - NZONE.x0, NZONE.z1 - NZONE.z0);
  } catch (e) { }
}
