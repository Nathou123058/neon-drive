"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · les deux mondes
   • la simulation : ville néon infinie + la tour des combattants
   • le monde réel : une île de 1,6 km (16 x 16 pâtés), plage, jetée, place
     centrale avec l'écran géant, quartiers (tours, immeubles, maisons),
     parcs, parkings, skateparks, lieux à visiter.
   ===================================================================== */
const SIM = { TS: 1440, P: 90, lotMin: 15, lotSize: 60 };
const TOWER = { x: 60, z: -240, w: 46, d: 46, h: 120 };
const MON = { w: 120, h: 67.5, y0: 1, d: 3 };
const ISL = { N: 16, P: 100, H: 800 };
const LN = k => -800 + k * 100;                            // coordonnée de la k-ième rue
const WORLD = { simLots: [], lots: [], venues: [], ramps: [], chips: [], radars: [], races: [], specials: [], parks: [], parkings: [], parkSpots: [] };

/* ---------- la simulation ---------- */
function genSim() {
  const r = mulberry32(2077), inst = [], n = SIM.TS / SIM.P;
  WORLD.simLots = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const list = []; WORLD.simLots.push(list);
    const x0 = i * SIM.P + SIM.lotMin, z0 = j * SIM.P + SIM.lotMin, L = SIM.lotSize, cx = i - n / 2 + .5, cz = j - n / 2 + .5, center = Math.exp(-(cx * cx + cz * cz) / 30);
    if (r() < .07) continue;
    const split = r() < .45 ? 2 : 1, sub = L / split;
    for (let a = 0; a < split; a++) for (let b = 0; b < split; b++) {
      const w = sub * (.72 + r() * .24), d = sub * (.72 + r() * .24), x = x0 + sub * (a + .5), z = z0 + sub * (b + .5);
      const style = r(), h = 14 + Math.pow(r(), 2.2) * 150 + center * 190 * r();
      list.push({ x, z, w, d, h });
      inst.push(x, z, w, d, h, r() * 100, style * .8, r() < .25 ? 1 : 0);
    }
  }
  return { inst: new Float32Array(inst), tower: new Float32Array([TOWER.x, TOWER.z, TOWER.w, TOWER.d, TOWER.h, 42, .2, 1]) };
}

/* ---------- l'île ---------- */
const VENUE_DEFS = [
  { id: "apt", name: "Appartement", kind: "apt", lot: [8, 9], h: 34, style: 0, col: [.25, 1, .45], icon: "⌂" },
  { id: "garage1", name: "Garage NEON", kind: "garage", lot: [6, 9], h: 9, style: 2, col: [1, .6, .1], icon: "G", drive: true },
  { id: "garage2", name: "Garage NEON", kind: "garage", lot: [12, 4], h: 9, style: 2, col: [1, .6, .1], icon: "G", drive: true },
  { id: "dealer", name: "Concession AUTO PRIME", kind: "dealer", lot: [9, 10], h: 12, style: 4, col: [.3, .75, 1], icon: "$" },
  { id: "shop1", name: "Supérette 24/7", kind: "shop", lot: [7, 10], h: 7, style: 3, col: [1, .3, .3], icon: "S" },
  { id: "shop2", name: "Supérette 24/7", kind: "shop", lot: [11, 12], h: 7, style: 3, col: [1, .3, .3], icon: "S" },
  { id: "shop3", name: "Supérette 24/7", kind: "shop", lot: [3, 6], h: 7, style: 3, col: [1, .3, .3], icon: "S" },
  { id: "club", name: "Club NEBULA", kind: "club", lot: [10, 7], h: 15, style: 5, col: [1, .2, .85], icon: "♪" },
  { id: "tower", name: "Tour Panorama", kind: "tower", lot: [9, 6], h: 252, style: 4, col: [.5, .85, 1], icon: "▲" },
  { id: "police", name: "Commissariat", kind: "police", lot: [5, 8], h: 16, style: 2, col: [.25, .45, 1], icon: "P" },
  { id: "depot", name: "Dépôt de livraisons", kind: "depot", lot: [11, 9], h: 10, style: 2, col: [1, .85, .2], icon: "L", drive: true },
  { id: "taxi", name: "Station de taxis", kind: "taxi", lot: [6, 7], h: 7, style: 3, col: [1, .85, .1], icon: "T", drive: true },
  { id: "clothes", name: "Mode & Style", kind: "clothes", lot: [10, 10], h: 9, style: 3, col: [1, .45, .8], icon: "V", biz: 50000, income: 1000 },
  { id: "burger", name: "Neon Burger", kind: "burger", lot: [6, 10], h: 7, style: 3, col: [1, .55, .1], icon: "B", biz: 40000, income: 900 },
  { id: "wash", name: "Lavage Express", kind: "wash", lot: [9, 11], h: 6, style: 2, col: [.3, .8, 1], icon: "W", drive: true, biz: 15000, income: 400 },
  { id: "hospital", name: "Hôpital Sainte-Claire", kind: "hospital", lot: [4, 8], h: 28, style: 0, col: [1, .25, .3], icon: "+", drive: true },
  { id: "heliport", name: "Héliport", kind: "heliport", lot: [11, 6], h: 6, style: 2, col: [.4, 1, .9], icon: "H" },
  { id: "repair1", name: "Réparation express", kind: "repair", lot: [3, 12], h: 6, style: 2, col: [.3, 1, .6], icon: "R", drive: true },
  { id: "repair2", name: "Réparation express", kind: "repair", lot: [13, 3], h: 6, style: 2, col: [.3, 1, .6], icon: "R", drive: true },
  { id: "repair3", name: "Réparation express", kind: "repair", lot: [8, 13], h: 6, style: 2, col: [.3, 1, .6], icon: "R", drive: true },
  { id: "guns", name: "Armurerie Calibre", kind: "guns", lot: [12, 9], h: 7, style: 1, col: [1, .4, .15], icon: "A" },
  { id: "gas1", name: "Station-service Corail", kind: "gas", lot: [5, 4], h: 5, style: 3, col: [.2, .9, .4], icon: "⛽" },
  { id: "gas2", name: "Station-service Corail", kind: "gas", lot: [10, 12], h: 5, style: 3, col: [.2, .9, .4], icon: "⛽" },
  { id: "gas3", name: "Station-service Corail", kind: "gas", lot: [3, 10], h: 5, style: 3, col: [.2, .9, .4], icon: "⛽" },
  { id: "police2", name: "Commissariat Est", kind: "police", lot: [12, 11], h: 16, style: 2, col: [.25, .45, 1], icon: "P" },
  { id: "police3", name: "Commissariat Nord", kind: "police", lot: [4, 4], h: 16, style: 2, col: [.25, .45, 1], icon: "P" },
  { id: "bank", name: "Banque Centrale", kind: "bank", lot: [8, 6], h: 26, style: 4, col: [1, .85, .3], icon: "€" },
  { id: "p_studio", name: "Studio du Port", kind: "prop", lot: [5, 10], h: 22, style: 1, col: [1, .8, .2], icon: "⌂", price: 8000, income: 150, tier: 0 },
  { id: "p_vue", name: "Appartement Vue Mer", kind: "prop", lot: [12, 14], h: 30, style: 3, col: [1, .8, .2], icon: "⌂", price: 25000, income: 450, tier: 1 },
  { id: "p_pent", name: "Penthouse Azur", kind: "prop", lot: [10, 5], h: 160, style: 4, col: [1, .8, .2], icon: "⌂", price: 90000, income: 1500, tier: 2 },
  { id: "p_villa", name: "Villa des Dunes", kind: "prop", lot: [14, 13], h: 9, style: 3, col: [1, .8, .2], icon: "⌂", price: 150000, income: 2500, tier: 3 }
];
// commerces qu'on peut racheter (ils rapportent de l'argent chaque jour à 8 h)
const BIZ = { shop1: [30000, 700], club: [120000, 2500], garage1: [60000, 1200] };
function genIsland() {
  const r = mulberry32(1986), inst = [], lotTypes = new Uint8Array(256);
  const stat = { d: new Float32Array(52000 * 20), n: 0, max: 52000 }; PRI.n = 0; WORLD.driveways = [];
  WORLD.villas = []; WORLD.indus = []; WORLD.chimneys = []; WORLD.richCars = []; WORLD.poleProps = {};
  if (typeof PROPS !== "undefined") { PROPS.length = 0; for (const k in PGRID) delete PGRID[k]; }
  WORLD.lots = []; WORLD.venues = []; WORLD.parks = []; WORLD.parkings = []; WORLD.specials = []; WORLD.parkSpots = []; WORLD.hedges = [];
  const venueAt = {}; for (const v of VENUE_DEFS) venueAt[v.lot[0] + "," + v.lot[1]] = v;
  const special = { "13,13": 5, "2,11": 5 };                 // deux skateparks
  const addB = (list, x, z, w, d, h, style, band = 0) => { list.push({ x, z, w, d, h }); inst.push(x, z, w, d, h, r() * 100, (style + .5) / 6, band); };
  for (let i = 0; i < 16; i++) {
    WORLD.lots.push([]);
    for (let j = 0; j < 16; j++) {
      const lot = { i, j, x0: LN(i), z0: LN(j), boxes: [], type: 0 }; WORLD.lots[i].push(lot);
      const cx = lot.x0 + 50, cz = lot.z0 + 50, dist = Math.hypot(cx, cz), key = i + "," + j;
      if ((i === 7 || i === 8) && (j === 7 || j === 8)) { lot.type = 3; lotTypes[j * 16 + i] = 3; continue; }   // la place
      if (i <= 2 && j <= 2) { lot.type = 6; lotTypes[j * 16 + i] = 6; continue; }                                  // base militaire
      if (special[key]) { lot.type = 5; lotTypes[j * 16 + i] = 5; continue; }
      { const lt = typeof lifeLot === "function" ? lifeLot(lot, addB, r, venueAt[key]) : 0; if (lt) { lotTypes[j * 16 + i] = lt; continue; } }   // villas, port industriel
      const v = venueAt[key];
      if (v) { makeVenue(v, lot, addB); continue; }
      const roll = r();
      if (roll < .1 && dist > 160) { lot.type = 1; lotTypes[j * 16 + i] = 1; WORLD.parks.push(lot); continue; }
      if (roll < .16 && dist > 160) { lot.type = 2; lotTypes[j * 16 + i] = 2; WORLD.parkings.push(lot); continue; }
      const x0 = lot.x0 + 13, z0 = lot.z0 + 13, L = 74;
      if (dist > 600) {                                  // maisons
        lot.type = 4; lotTypes[j * 16 + i] = 4; lot.houses = [];
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
          if (a === 1 && b === 1) continue;
          const sub = L / 3, cx = x0 + sub * (a + .5), cz = z0 + sub * (b + .5);
          let nx = 0, nz = 0; if (a === 0) nx = -1; else if (a === 2) nx = 1; else nz = b === 0 ? -1 : 1;     // la façade regarde la rue
          const fw = 9 + r() * 3.5, fd = 7.5 + r() * 2.2, floors = r() < .5 ? 2 : 1, h = floors * 3.1 + .35, w = nx ? fd : fw, d = nx ? fw : fd;
          const hx = cx - nx * 2.4, hz = cz - nz * 2.4, st = [3, 0, 1, 3, 3][(r() * 5) | 0], tx = -nz, tz = nx;
          addB(lot.boxes, hx, hz, w, d, h, st);
          let gar = null;
          if (r() < .45) { const gw = 3.8, gd = 6.5, off = (fw / 2 + gw / 2 + .05) * (r() < .5 ? -1 : 1), gx = hx + tx * off + nx * (fd / 2 - gd / 2), gz = hz + tz * off + nz * (fd / 2 - gd / 2);
            addB(lot.boxes, gx, gz, nx ? gd : gw, nx ? gw : gd, 3.1, st, 2); gar = { x: gx, z: gz, gw, gd }; }
          lot.houses.push({ x: hx, z: hz, w, d, h, nx, nz, fw, fd, cx, cz, st, gar, tx, tz, sub });
        }
        continue;
      }
      const down = dist < 350, split = down ? (r() < .35 ? 2 : 1) : (r() < .55 ? 2 : 1), sub = L / split;
      for (let a = 0; a < split; a++) for (let b = 0; b < split; b++) {
        const w = sub * (.74 + r() * .2), d = sub * (.74 + r() * .2), x = x0 + sub * (a + .5), z = z0 + sub * (b + .5);
        const glass = down && r() < .6;
        const h = down ? 40 + Math.pow(r(), 1.5) * 150 * (1 - dist / 420) + (glass ? 20 : 0) : 12 + Math.pow(r(), 1.6) * 38;
        addB(lot.boxes, x, z, w, d, h, glass ? 4 : (r() * 4) | 0);
      }
    }
  }
  makeBase(WORLD.lots, addB);
  PT = stat; STS.n = 0; STC.n = 0; SPT = STS; CPT = STC;
  decorate(r);
  PT = DYN; SPT = DYNS; CPT = DYNC;
  return { inst: new Float32Array(inst), stat, lotTypes };
}
// un lieu à visiter : bâtiment, porte, enseigne
function makeVenue(v, lot, addB) {
  const cx = lot.x0 + 50, cz = lot.z0 + 50, big = v.kind === "gas" ? 20 : v.kind === "tower" || v.kind === "heliport" ? 40 : v.kind === "shop" || v.kind === "taxi" ? 44 : 56;
  const w = big, d = big;
  addB(lot.boxes, cx, cz, w, d, v.h, v.style, v.kind === "garage" || v.kind === "depot" || v.kind === "wash" ? 2 : 0);
  let nx = 0, nz = 0; if (Math.abs(cz) >= Math.abs(cx)) nz = -Math.sign(cz) || 1; else nx = -Math.sign(cx) || 1;   // la porte regarde vers le centre
  const fx = cx + nx * w / 2, fz = cz + nz * d / 2;
  const ve = Object.assign({}, v, { lot, bx: cx, bz: cz, bw: w, bd: d, nx, nz, door: [fx + nx * 2.6, fz + nz * 2.6], drivePt: [fx + nx * 7, fz + nz * 7], face: [fx, fz], yaw: yawTo(nx, nz) });
  WORLD.venues.push(ve);
}
// décor fixe : lampadaires, feux, arbres, palmiers, plage, jetée, place, rampes…
function decorate(r) {
  if (typeof decorateLife === "function") decorateLife(r);
  const dark = [.16, .16, .18], inPlaza = (x, z) => Math.abs(x) < 100 && Math.abs(z) < 100;
  // lampadaires des deux côtés de chaque rue, tous les 50 m
  for (let l = 0; l <= 16; l++) for (let k = 0; k < 32; k++) {
    const along = -800 + 25 + k * 50, line = LN(l);
    for (const s of [-1, 1]) for (const ax of [0, 1]) {
      const x = ax ? line + s * 10.6 : along, z = ax ? along : line + s * 10.6;
      if (inPlaza(x, z) || Math.abs(x) > 812 || Math.abs(z) > 812 || inBase(x, z, 6)) continue;
      const ox = ax ? -s * .8 : 0, oz = ax ? 0 : -s * .8;
      addProp({ t2: "lamp", x, z, ax, ox, oz, heavy: true });                 // dessiné en dynamique : il peut tomber
    }
  }
  // poteaux des feux tricolores (les feux eux-mêmes changent de couleur : voir buildScene)
  for (let k = 0; k <= 16; k++) for (let l = 0; l <= 16; l++) {
    const x = LN(k), z = LN(l); if (inPlaza(x, z) || inBase(x, z, 6)) continue;
    for (const [sx, sz] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) addProp({ t2: "pole", x: x + sx * 10.8, z: z + sz * 10.8, heavy: true, pole: k + "," + l + "," + sx + "," + sz });
  }
  // arbres le long des trottoirs (quartiers moyens et maisons)
  for (let l = 0; l <= 16; l++) for (let k = 0; k < 16; k++) {
    const along = -800 + 50 + k * 100, line = LN(l);
    for (const s of [-1, 1]) for (const ax of [0, 1]) {
      const x = ax ? line + s * 11.5 : along, z = ax ? along : line + s * 11.5;
      if (inPlaza(x, z) || Math.abs(x) > 812 || Math.abs(z) > 812 || Math.hypot(x, z) < 330 || inBase(x, z, 6)) continue;
      tree(x, z, .8 + r() * .35, r() * 3);
    }
  }
  // toits : climatiseurs, châteaux d'eau, antennes ; maisons : toits en pente et cheminées
  for (const col of WORLD.lots) for (const lot of col) for (const h of (lot.houses || [])) house(h, lot, r);
  for (const col of WORLD.lots) for (const lot of col) for (const b of lot.boxes) {
    if (lot.type === 4) continue;
    if (b.h > 160) continue;
    const n = 1 + ((r() * 3) | 0);
    for (let k = 0; k < n; k++) { const x = b.x + (r() - .5) * (b.w - 5), z = b.z + (r() - .5) * (b.d - 5); pBox(x, b.h + .45, z, 0, 1.3, .9, 1.8, .72, .73, .74); pBox(x, b.h + .92, z - .3, 0, .8, .05, .8, .25, .25, .27); }
    if (b.h > 14 && b.h < 70 && r() < .28) { const x = b.x + (r() - .5) * (b.w - 8), z = b.z + (r() - .5) * (b.d - 8);
      for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pBox(x + a * 1.1, b.h + 1.5, z + c * 1.1, 0, .2, 3, .2, .3, .22, .16);
      for (const yw of [0, .785]) pBox(x, b.h + 4.6, z, yw, 2.9, 3.2, 2.9, .45, .33, .22); pBox(x, b.h + 6.5, z, .4, 2, .6, 2, .35, .26, .18); }
    if (b.h > 80 && r() < .6) { pBox(b.x, b.h + 5, b.z, 0, .25, 10, .25, .6, .6, .62); pBox(b.x, b.h + 10.2, b.z, 0, .35, .35, .35, 1, .1, .1, 7); }
  }
  // bouches d'incendie, poubelles
  for (let l = 0; l <= 16; l++) for (let k = 0; k < 16; k++) {
    const along = -800 + 50 + k * 100 + 9, line = LN(l);
    for (const s2 of [-1, 1]) for (const ax of [0, 1]) {
      const x = ax ? line + s2 * 10.2 : along, z = ax ? along : line + s2 * 10.2;
      if (inPlaza(x, z) || Math.abs(x) > 812 || Math.abs(z) > 812 || inBase(x, z, 6)) continue;
      addProp({ t2: (k + l) % 2 ? "hydrant" : "bin", x, z, hydrant: (k + l) % 2 === 1 });
    }
  }
  decorateBase(r);
  // grandes avenues bordées de palmiers
  for (const line of [LN(4), LN(12)]) for (let k = 0; k < 54; k++) {
    const along = -800 + 15 + k * 30, m = ((along % 100) + 100) % 100; if (m < 16 || m > 84 || Math.abs(m - 50) < 4) continue;
    for (const s2 of [-1, 1]) for (const ax of [0, 1]) { const x = ax ? line + s2 * 12 : along, z = ax ? along : line + s2 * 12; if (inPlaza(x, z) || Math.abs(x) > 812 || Math.abs(z) > 812 || inBase(x, z, 6)) continue; palm(x, z, r, true); }
  }
  // parcs : arbres, bancs, petit lampadaire
  for (const lot of WORLD.parks) {
    for (let k = 0; k < 14; k++) { const a = r() * 6.28, d = r() < .5 ? 8 + r() * 10 : 29 + r() * 7; tree(lot.x0 + 50 + Math.cos(a) * d, lot.z0 + 50 + Math.sin(a) * d, .9 + r() * .5, r() * 3); }
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + .4, x = lot.x0 + 50 + Math.cos(a) * 21, z = lot.z0 + 50 + Math.sin(a) * 21; bench(x, z, a + Math.PI / 2); }
  }
  // parkings : places pour les voitures garées
  for (const lot of WORLD.parkings) for (let k = 0; k < 6; k++) WORLD.parkSpots.push([lot.x0 + 20 + k * 12 + 1.5, lot.z0 + (k % 2 ? 30 : 70), k % 2 ? 0 : Math.PI]);
  // la place : fontaine, bancs, bacs à fleurs, cadre de l'écran géant
  const fz = 45;
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; pBox(Math.cos(a) * 7, .45, fz + Math.sin(a) * 7, a + Math.PI / 2, 14.6, .9, .8, .7, .68, .64); }
  pBox(0, .3, fz, 0, 13.4, .3, 13.4, .25, .45, .6, 0); pBox(0, 1.6, fz, 0, 1.4, 3.2, 1.4, .72, .7, .66); pBox(0, 3.4, fz, 0, 3, .4, 3, .72, .7, .66);
  WORLD.specials.push({ x: 0, z: fz, w: 15, d: 15, h: 1 });
  for (const [x, z, a] of [[-30, 30, 0], [30, 30, 0], [-30, 62, 0], [30, 62, 0], [-55, -40, 1.57], [55, -40, 1.57]]) bench(x, z, a);
  for (const [x, z] of [[-70, 70], [70, 70], [-70, -70], [70, -70], [-70, 20], [70, 20]]) { pBox(x, .5, z, 0, 4, 1, 4, .55, .5, .45); tree(x, z, .7, 1); }
  const k6 = [.06, .06, .07], hw = MON.w / 2, y1 = MON.y0 + MON.h;
  pBoxC(-hw - 1.5, y1 / 2 + .75, 0, 0, 3, y1 + 3, MON.d, k6); pBoxC(hw + 1.5, y1 / 2 + .75, 0, 0, 3, y1 + 3, MON.d, k6);
  pBoxC(0, y1 + 1.5, 0, 0, MON.w + 6, 3, MON.d, k6); pBoxC(0, MON.y0 / 2, 0, 0, MON.w + 6, MON.y0, MON.d, k6);
  pBoxC(0, y1 / 2, -2, 0, MON.w + 6, y1, 1.2, [.1, .1, .12]);
  pBox(0, y1 + 3.2, .2, 0, MON.w * .3, .5, .2, 0, .9, 1, 1.5);
  WORLD.specials.push({ x: -hw - 1.5, z: 0, w: 3, d: MON.d, h: y1 + 3 }, { x: hw + 1.5, z: 0, w: 3, d: MON.d, h: y1 + 3 }, { x: 0, z: -2.2, w: MON.w + 6, d: 1.5, h: y1 + 3, back: true });
  // palmiers sur la promenade, parasols et cabanes de plage
  for (let side = 0; side < 4; side++) for (let k = 0; k < 40; k++) {
    const t = -780 + k * 40 + r() * 10, off = 824 + r() * 4;
    const [x, z] = side === 0 ? [t, -off] : side === 1 ? [off, t] : side === 2 ? [-t, off] : [-off, -t];
    palm(x, z, r);
  }
  const cols = [[1, .25, .25], [1, .85, .2], [.2, .6, 1], [1, 1, 1], [.3, .9, .4]];
  for (let k = 0; k < 60; k++) {
    const side = k % 4, t = -760 + r() * 1520, off = 845 + r() * 40, [x, z] = side === 0 ? [t, -off] : side === 1 ? [off, t] : side === 2 ? [t, off] : [-off, t];
    if (Math.abs(x - 300) < 12 && z > 0) continue;
    const c = cols[(r() * cols.length) | 0];
    pBox(x, 1.2, z, 0, .07, 2.4, .07, .9, .9, .9); pBox(x, 2.4, z, r() * 3, 2.6, .12, 2.6, c[0], c[1], c[2]);
    pBox(x + 1.2, .03, z + .5, r() * 3, 1, .04, 1.9, c[1], c[2], c[0]);
  }
  for (const [x, z] of [[-500, 870], [500, -870], [870, 500], [-870, -500]]) {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pBox(x + a * 1.2, 1.6, z + b * 1.2, 0, .14, 3.2, .14, .9, .9, .9);
    pBox(x, 3.4, z, 0, 3, .3, 3, .85, .82, .75); pBox(x, 4.5, z, 0, 2.6, 2, 2.6, 1, .3, .25); pBox(x, 5.7, z, 0, 3.2, .3, 3.2, .95, .95, .95);
  }
  // la jetée
  for (let z = 885; z < 1060; z += 12) for (const s of [-1, 1]) { pBox(300 + s * 4.6, -.6, z, 0, .4, 3.6, .4, .3, .22, .16); pBox(300 + s * 4.8, 1.7, z, 0, .12, 1, .12, .4, .3, .2); }
  for (const s of [-1, 1]) pBox(300 + s * 4.8, 2.2, 970, 0, .1, .1, 180, .45, .35, .25);
  pBox(300, 1.1, 970, 0, 10, .2, 180, .45, .33, .22);
  // rampes de cascade
  const R = (x, z, yaw, len = 14, w = 6, h = 3.4, deck = 0) => { WORLD.ramps.push({ x, z, yaw, len, w, h, base: deck }); rampMesh(WORLD.ramps[WORLD.ramps.length - 1]); };
  R(300, 874, Math.PI, 12, 9, 1.2);                    // accès à la jetée
  R(300, 1046, Math.PI, 12, 7, 3, 1.2);                // saut au bout de la jetée
  R(-400, 860, Math.PI / 2); R(400, -860, -Math.PI / 2); R(860, 200, Math.PI); R(-860, -300, 0);
  for (const key of ["13,13", "2,11"]) {
    const [i, j] = key.split(",").map(Number), x0 = LN(i), z0 = LN(j);
    R(x0 + 30, z0 + 50, Math.PI / 2, 14, 7, 4.2); R(x0 + 72, z0 + 50, -Math.PI / 2, 10, 7, 2.2); R(x0 + 50, z0 + 25, Math.PI, 12, 6, 3);
    for (let k = 0; k < 6; k++) pBox(x0 + 18 + k * 13, .25, z0 + 82, 0, 4, .5, 1.2, .6, .6, .62);
  }
  WORLD.stuntsTotal = WORLD.ramps.length - 1;
  // les lieux : portes, enseignes
  for (const v of WORLD.venues) {
    const sy = Math.min(v.h - 1.5, v.kind === "tower" ? 8 : v.h * .5 + 2.5);
    if (v.kind === "heliport") {                      // l'aire d'atterrissage devant le bâtiment
      const hx = v.face[0] + v.nx * 8.5, hz = v.face[1] + v.nz * 8.5; WORLD.helipad = [hx, hz, v.yaw];
      pBox(hx, .03, hz, 0, 16, .06, 16, .3, .3, .32); pBox(hx, .07, hz, 0, 13, .02, 13, .95, .8, .15);
      pBox(hx, .08, hz, 0, 12.4, .02, 12.4, .3, .3, .32); pBox(hx - 2, .09, hz, 0, .9, .02, 6, .95, .95, .95); pBox(hx + 2, .09, hz, 0, .9, .02, 6, .95, .95, .95); pBox(hx, .09, hz, 0, 4, .02, .9, .95, .95, .95);
      for (let k = 0; k < 8; k++) { const a = k * .785; pBox(hx + Math.cos(a) * 7.6, .15, hz + Math.sin(a) * 7.6, 0, .3, .3, .3, .3, 1, .5, 6); }
    }
    if (v.kind === "hospital") { pBox(v.face[0] + v.nx * .6, v.h - 4, v.face[1] + v.nz * .6, v.yaw, 4.4, 1.3, .3, 1, .15, .2, 1.3); pBox(v.face[0] + v.nx * .6, v.h - 4, v.face[1] + v.nz * .6, v.yaw, 1.3, 4.4, .3, 1, .15, .2, 1.3); }
    if (v.kind === "garage" || v.kind === "depot" || v.kind === "taxi" || v.kind === "wash" || v.kind === "hospital" || v.kind === "repair") {
      pBox(v.face[0] + v.nx * .3, 2.8, v.face[1] + v.nz * .3, v.yaw, 9, 5.6, .5, .18, .18, .2);
      for (let k = -4; k <= 4; k += 2) pBox(v.face[0] + v.nx * .6 + Math.cos(v.yaw) * k, 5.7, v.face[1] + v.nz * .6 + Math.sin(v.yaw) * k, v.yaw, 1, .25, .15, 1, .8, .1, .8);
    } else {
      pBox(v.face[0] + v.nx * .3, 1.6, v.face[1] + v.nz * .3, v.yaw, 2.6, 3.2, .4, .1, .12, .14, -1);
      pBox(v.face[0] + v.nx * .5, 3.4, v.face[1] + v.nz * .5, v.yaw, 3.2, .2, .4, v.col[0], v.col[1], v.col[2], 1);
    }
    pBox(v.face[0] + v.nx * .5, sy, v.face[1] + v.nz * .5, v.yaw, Math.min(v.bw * .7, 22), 1.8, .5, v.col[0], v.col[1], v.col[2], 1.3);
  }
  // radars de vitesse
  WORLD.radars = [[500, LN(5) + 11, "Avenue du Port"], [LN(2) + 11, 0, "Boulevard Ouest"], [-300, LN(14) - 11, "Rue du Sud"], [LN(15) - 11, -500, "Corniche Est"]].map(([x, z, name]) => ({ x, z, name }));
  for (const rd of WORLD.radars) { pBox(rd.x, 2.5, rd.z, 0, .2, 5, .2, .3, .3, .32); pBox(rd.x, 5.2, rd.z, 0, .8, .6, .8, .9, .85, .2); }
  // courses
  WORLD.races = [
    { name: "Sprint du centre", prize: [600, 300, 150], cps: [[11, 10], [12, 10], [12, 12], [12, 13], [10, 13], [8, 13], [6, 13], [5, 13], [5, 11], [5, 10], [7, 10], [9, 10]], start: [LN(9) - 34, LN(10) - 2.4, Math.PI / 2] },
    { name: "Tour de l'île", prize: [1500, 700, 300], cps: [[4, 0], [8, 0], [12, 0], [16, 0], [16, 4], [16, 8], [16, 12], [16, 16], [12, 16], [8, 16], [4, 16], [0, 16], [0, 12], [0, 8], [0, 4], [0, 0], [2, 0]], start: [LN(2) - 34, LN(0) - 2.4, Math.PI / 2] }
  ];
  // puces néon à collectionner
  const chips = WORLD.chips = [];
  WORLD.parks.slice(0, 6).forEach(l => chips.push({ w: "real", x: l.x0 + 50, y: 1.2, z: l.z0 + 50 }));
  const roofs = []; for (const col of WORLD.lots) for (const lot of col) for (const b of lot.boxes) if (b.h > 20 && b.h < 140 && Math.hypot(b.x - 150, b.z + 150) < 450) roofs.push(b);   // atteignables en parachute depuis la Tour Panorama
  for (let k = 0; k < 9 && roofs.length; k++) { const b = roofs.splice((r() * roofs.length) | 0, 1)[0]; chips.push({ w: "real", x: b.x, y: b.h + 1.2, z: b.z }); }
  const tw = WORLD.venues.find(v => v.kind === "tower"); chips.push({ w: "real", x: tw.bx, y: tw.h + 1.2, z: tw.bz });
  chips.push({ w: "real", x: 300, y: 2.6, z: 1055 }, { w: "real", x: 0, y: 4.6, z: 45 }, { w: "real", x: 0, y: 1.2, z: -12 });
  for (const [x, z] of [[-870, -870], [870, -870], [870, 870], [-870, 870], [0, -870], [0, 870], [-870, 0], [870, 0]]) chips.push({ w: "real", x, y: 1.2, z });
  for (const key of ["13,13", "2,11"]) { const [i, j] = key.split(",").map(Number); chips.push({ w: "real", x: LN(i) + 50, y: 10, z: LN(j) + 50 }); }
  chips.push({ w: "real", x: 0, y: MON.y0 + MON.h + 5, z: 0 }, { w: "real", x: 560, y: 1.2, z: 820 });
  for (const p of [[TOWER.x, TOWER.h + 1.2, TOWER.z], [0, 220, -700], [-300, 1.2, -400], [400, 1.2, -900], [-700, 80, -300], [0, 1.2, -1500]]) chips.push({ w: "sim", x: p[0], y: p[1], z: p[2] });
  if (typeof decorateWild === "function") decorateWild(r);   // vie sauvage, décors, zone militaire navale
}
// une maison : toit à deux pans (pignons pleins, débord, gouttières, faîtage, cheminée), porte, perron, allée, boîte aux lettres, haie, garage
function house(h, lot, r) {
  const WC = h.st === 1 ? [.58, .3, .22] : h.st === 0 ? [.76, .72, .66] : [.86, .8, .68], RC = pickR([[.55, .24, .17], [.32, .32, .35], [.42, .3, .22], [.26, .28, .32]]);
  const yaw = h.nx === 0 ? 0 : Math.PI / 2, wl = h.fw, dep = h.fd, half = dep / 2, rise = dep * .36, ov = .45, th = Math.atan2(rise, half), Ls = Math.hypot(half + ov, rise * (half + ov) / half);
  const F = mkF(h.x, h.h, h.z, yaw);
  pPri(F, 0, 0, 0, wl, rise, dep, WC[0], WC[1], WC[2]);
  for (const sd of [-1, 1]) {
    pLX(F, 0, (rise - rise * ov / half) / 2 + .09, sd * (half + ov) / 2, 0, sd < 0 ? -th : th, wl + 2 * ov, .16, Ls, RC[0], RC[1], RC[2], -7);
    pL(F, 0, -rise * ov / half - .02, sd * (half + ov - .05), wl + 2 * ov, .1, .13, .92, .92, .9);
  }
  pL(F, 0, rise + .1, 0, wl + 2 * ov, .14, .34, RC[0] * .8, RC[1] * .8, RC[2] * .8, -7);
  if (r() < .5) pL(F, wl * .28 * (r() < .5 ? -1 : 1), rise * .7 + .5, -dep * .14, .75, 2.1, .75, .5, .28, .2, -6);
  // porte et perron
  const n = [h.nx, h.nz], t = [h.tx, h.tz], dy = yawTo(h.nx, h.nz), px = h.x + h.nx * (h.w / 2), pz = h.z + h.nz * (h.d / 2);
  const P = (a, b) => [px + n[0] * a + t[0] * b, pz + n[1] * a + t[1] * b];
  const dc = pickR([[.35, .22, .14], [.15, .25, .45], [.55, .1, .1], [.15, .3, .2]]);
  let q = P(.07, 0); pBox(q[0], 1.1, q[1], dy, 1.05, 2.15, .1, dc[0], dc[1], dc[2], -2);
  q = P(.03, 0); pBox(q[0], 1.2, q[1], dy, 1.35, 2.4, .08, .95, .95, .93);
  q = P(.6, 0); pBox(q[0], .12, q[1], dy, 1.9, .24, 1.1, .7, .7, .68);
  q = P(.75, 0); pBox(q[0], 2.6, q[1], dy, 2.3, .12, 1.5, RC[0], RC[1], RC[2], -7);
  q = P(.12, .95); pBox(q[0], 2.05, q[1], dy, .18, .28, .18, 1, .85, .55, 6.5);
  // allée jusqu'au trottoir, boîte aux lettres, haie
  const bnd = h.nx < 0 ? lot.x0 + 13 : h.nx > 0 ? lot.x0 + 87 : h.nz < 0 ? lot.z0 + 13 : lot.z0 + 87;
  const dist = h.nx ? (bnd - px) * h.nx : (bnd - pz) * h.nz;
  if (dist > 1.3) { q = P(1.15 + (dist - 1.15) / 2, 0); pBox(q[0], .02, q[1], dy, 1.3, .04, dist - 1.15, .72, .7, .66, -3); }
  q = P(dist - .4, 1.2); pBox(q[0], .6, q[1], 0, .08, 1.2, .08, .15, .15, .16); pBox(q[0], 1.25, q[1], dy, .3, .26, .46, .2, .25, .55);
  const ctr = h.nx ? h.cz : h.cx, mine = h.nx ? pz : px, span = h.sub / 2 - .3;
  let gap2 = null;
  if (h.gar) { const gp = [h.gar.x + h.nx * (h.gar.gd / 2), h.gar.z + h.nz * (h.gar.gd / 2)], gt = h.nx ? gp[1] : gp[0];
    q = [gp[0] + h.nx * .05, gp[1] + h.nz * .05]; pBox(q[0], 1.3, q[1], dy, 3.2, 2.6, .08, .93, .93, .92);
    for (const yy of [.7, 1.3, 1.9]) pBox(q[0] + h.nx * .02, yy, q[1] + h.nz * .02, dy, 3.2, .03, .06, .7, .7, .7);
    const dd = h.nx ? (bnd - gp[0]) * h.nx : (bnd - gp[1]) * h.nz;
    if (dd > .5) { const m = [gp[0] + h.nx * dd / 2, gp[1] + h.nz * dd / 2]; pBox(m[0], .02, m[1], dy, 3.4, .04, dd, .48, .48, .48); }
    if (r() < .38) WORLD.driveways.push([gp[0] + h.nx * Math.min(dd, 4.5) * .55, gp[1] + h.nz * Math.min(dd, 4.5) * .55, dy]);
    gap2 = gt - ctr; }
  const along = mine - ctr, segs = [[-span, along - 1], [along + 1, span]];
  for (const [a0, a1] of segs) {
    let parts = [[a0, a1]]; if (gap2 !== null) parts = parts.flatMap(([u0, u1]) => gap2 - 2 > u0 && gap2 + 2 < u1 ? [[u0, gap2 - 2], [gap2 + 2, u1]] : gap2 - 2 <= u0 && gap2 + 2 >= u1 ? [] : gap2 - 2 <= u0 && gap2 + 2 > u0 ? [[gap2 + 2, u1]] : gap2 + 2 >= u1 && gap2 - 2 < u1 ? [[u0, gap2 - 2]] : [[u0, u1]]);
    for (const [u0, u1] of parts) { if (u1 - u0 < .5) continue; const c = (u0 + u1) / 2, x = h.nx ? bnd - h.nx * .4 : h.cx + c, z = h.nx ? h.cz + c : bnd - h.nz * .4;
      pBox(x, .45, z, dy, u1 - u0, .9, .7, .18, .36, .14, -4); if (WORLD.hedges) WORLD.hedges.push({ x, z, r: Math.max(u1 - u0, .7) / 2 + .6 }); }
  }
  if (r() < .5) tree(h.x - h.nx * (h.fd / 2 + 4.5) + h.tx * 3, h.z - h.nz * (h.fd / 2 + 4.5) + h.tz * 3, .9, r() * 3);
}
function tree(x, z, s, rot) {
  const c = Math.cos(rot), n = Math.sin(rot);
  pCyl([x, 0, z], [x, 3.4 * s, z], .34 * s, [.33, .23, .15]);
  pCyl([x, 2.6 * s, z], [x + c * 1.1 * s, 3.8 * s, z + n * 1.1 * s], .16 * s, [.33, .23, .15]);
  pSph(x, 4.9 * s, z, rot, 3.9 * s, 3.2 * s, 3.9 * s, [.2, .38, .14]);
  pSph(x + c * 1.3 * s, 5.4 * s, z + n * 1.3 * s, rot, 2.6 * s, 2.3 * s, 2.6 * s, [.24, .44, .16]);
  pSph(x - n * 1.2 * s, 5.7 * s, z + c * 1.2 * s, rot, 2.3 * s, 2.1 * s, 2.3 * s, [.22, .42, .15]);
}
function palm(x, z, r, tall) {
  const lean = (r() - .5) * (tall ? .15 : .5), la = r() * 6.28, h = (tall ? 11 : 7) + r() * 3, tx = x + Math.cos(la) * lean * h, tz = z + Math.sin(la) * lean * h;
  for (let k = 0; k < 4; k++) { const a = k / 4, b = (k + 1) / 4, c = [.5, .38, .25].map(v => v * (.85 + .15 * (k % 2)));
    pCyl([x + (tx - x) * a * a, h * a, z + (tz - z) * a * a], [x + (tx - x) * b * b, h * b, z + (tz - z) * b * b], .42 - .08 * a, c); }
  pSph(tx, h, tz, 0, .7, .6, .7, [.4, .3, .18]);
  for (let k = 0; k < 8; k++) { const a = k / 8 * 6.28 + r(), ca = Math.cos(a), sa = Math.sin(a), m = [tx + ca * 2.2, h + .5, tz + sa * 2.2], e2 = [tx + ca * 4.2, h - 1.4, tz + sa * 4.2];
    pSeg([tx, h, tz], m, .62, .2, .5, .16, 0, .07); pSeg(m, e2, .5, .18, .46, .15, 0, .06); }
}
function bench(x, z, a) {
  pBox(x, .45, z, a, 1.9, .1, .55, .45, .3, .18); pBox(x - Math.sin(a) * .25, .75, z + Math.cos(a) * .25, a, 1.9, .5, .08, .45, .3, .18);
  pBox(x, .22, z, a, 1.7, .44, .4, .2, .2, .22);
}
function rampMesh(rp) {
  const ang = Math.atan2(rp.h, rp.len), L = Math.hypot(rp.len, rp.h), F = mkF(rp.x, rp.base + rp.h / 2, rp.z, rp.yaw, ang, 0);
  pL(F, 0, 0, 0, rp.w, .3, L, .62, .6, .58);
  for (const s of [-1, 1]) pL(F, s * (rp.w / 2 + .1), 0, 0, .2, .5, L, 1, .55, .1, .6);
  const Fb = mkF(rp.x, 0, rp.z, rp.yaw, 0, 0); pL(Fb, 0, (rp.base + rp.h) / 2, -rp.len / 2 + .3, rp.w, rp.base + rp.h, .4, .35, .35, .36);
}

/* ---------- requêtes : bâtiments proches, sol, feux ---------- */
function lotOf(x, z) { const i = Math.floor((x + 800) / 100), j = Math.floor((z + 800) / 100); return i >= 0 && i < 16 && j >= 0 && j < 16 ? WORLD.lots[i][j] : null; }
function forBoxes(x, z, cb) {
  if (G.world === "sim") {
    const TS = SIM.TS, n = TS / SIM.P, lx = ((x % TS) + TS) % TS, lz = ((z % TS) + TS) % TS, ox = x - lx, oz = z - lz;
    const list = WORLD.simLots[(Math.floor(lx / SIM.P) % n) * n + (Math.floor(lz / SIM.P) % n)];
    if (list) for (const b of list) { const bz = b.z + oz; if (bz > -50) continue; cb(b.x + ox, bz, b.w, b.d, b.h); }
    cb(TOWER.x, TOWER.z, TOWER.w, TOWER.d, TOWER.h); return;
  }
  if (G.world !== "real") return;
  const lot = lotOf(x, z); if (lot) for (const b of lot.boxes) cb(b.x, b.z, b.w, b.d, b.h);
  for (const b of WORLD.specials) if (Math.abs(x - b.x) < b.w / 2 + 6 && Math.abs(z - b.z) < b.d / 2 + 6) { if (b.back && z > -1.4) continue; cb(b.x, b.z, b.w, b.d, b.h); }
}
// hauteur du sol (rampes, jetée) et eau
const GI = { h: 0, water: false, ramp: null };
function groundInfo(x, z, y) {
  GI.h = 0; GI.water = false; GI.ramp = null;
  if (G.world !== "real") return GI;
  const isl = Math.max(Math.abs(x), Math.abs(z));
  const pier = Math.abs(x - 300) < 5 && z > 880 && z < 1060;
  if (pier && y > .4) GI.h = 1.2;
  for (const rp of WORLD.ramps) {
    if (Math.abs(x - rp.x) > rp.len && Math.abs(z - rp.z) > rp.len) continue;
    const fx = Math.sin(rp.yaw), fz = -Math.cos(rp.yaw), dx = x - rp.x, dz = z - rp.z;
    const along = dx * fx + dz * fz + rp.len / 2, lat = dx * Math.cos(rp.yaw) + dz * Math.sin(rp.yaw);
    if (along >= 0 && along <= rp.len && Math.abs(lat) < rp.w / 2) {
      const h = rp.base + rp.h * along / rp.len;
      if (y > h - 1.6 && h >= GI.h) { GI.h = h; GI.ramp = rp; }
    }
  }
  GI.water = isl > 900 && !pier && GI.h < .1;
  return GI;
}
// feux tricolores : cycle de 20 s, décalé par carrefour. axis 0 = on roule le long de x
function lightState(k, l, axis, t) {
  const ph = (t + ((k * 7 + l * 13) % 20)) % 20;
  if (axis === 0) return ph < 8.5 ? 0 : ph < 10 ? 1 : 2;   // 0 vert, 1 orange, 2 rouge
  return ph >= 10 && ph < 18.5 ? 0 : ph >= 18.5 ? 1 : 2;
}
