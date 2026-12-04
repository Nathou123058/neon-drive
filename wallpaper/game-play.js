"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · le gameplay
   Argent, sauvegarde, police (étoiles), lieux à visiter (supérette,
   concession, appartement, club, tour, garage), missions (livraisons,
   taxi, courses), puces à collectionner, cascades, radars, radio.
   ===================================================================== */
const GS = {
  money: 500, tod: 9.5, look: { skin: SKINS[1], shirt: [.1, .55, .6], pants: [.08, .08, .1], hair: HAIRS[0], shoes: [.92, .92, .92], top: "tee", jacket: null, hairStyle: "short", fem: false, beard: false, hat: null, h: 1, wide: 1, long: false, glasses: false, cowboy: false, crown: false },
  items: {}, owned: {}, resume: null, xp: 0, day: 0, hp: 100, wp: null, prices: null, hist: null, port: null, myCar: null, chips: [], stunts: [], radarBest: {}, raceBest: {}, rewards: {}, mapBought: false, tips: [],
  stats: { dist: 0, maxKmh: 0, arrests: 0, deliveries: 0, fares: 0, races: 0, wins: 0, knocked: 0, stunts: 0, play: 0 },
  energy: 0, wanted: 0, heat: 0, evade: 0, bustT: 0, robbed: {}, swimTip: 0, homes: {}, burgled: {}, pills: {}, mods: {}, story: 0, medkit: 0, jail: null, simCores: 0, pet: null, navy: {}, wetsuit: false
};
const SAVE_KEY = "neondrive.game.v1";
let SLOTS = null;   // plusieurs sauvegardes : { v:2, slots:[{name,data,stamp}], active:0 }
window.__saveReady = false; window.__cloudSave = null; window.__saveConfirmed = false;
setTimeout(function () { window.__saveReady = true; }, 12000);     // au pire on démarre après 12 s (sans sauvegarde durable, mais jamais d'écrasement)
(function fetchCloudSave(tries) {                                  // la caisse garde la sauvegarde dans un vrai fichier ; on insiste jusqu'à ce qu'elle réponde
  try {
    fetch("http://127.0.0.1:47321/save", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw 0; return r.text(); })
      .then(function (t) { window.__cloudSave = (t && t.length > 2 && t.charAt(0) === "{") ? t : null; window.__saveConfirmed = true; window.__saveReady = true; })
      .catch(function () { if (tries > 0) setTimeout(function () { fetchCloudSave(tries - 1); }, 600); });
  } catch (e) { if (tries > 0) setTimeout(function () { fetchCloudSave(tries - 1); }, 600); }
})(30);
function saveToCrate(json) { try { fetch("http://127.0.0.1:47321/save", { method: "POST", body: json, headers: { "Content-Type": "text/plain" }, cache: "no-store" }).catch(() => { }); } catch (e) { } }
function saveGame() {
  if (G.noSave || !G.saveOK) return;
  try { if (typeof resumeSnapshot === "function") resumeSnapshot(); const o = {}; for (const k of ["money", "tod", "look", "items", "owned", "xp", "day", "hp", "wp", "prices", "hist", "port", "arms", "cur", "armor", "resume", "myCar", "chips", "stunts", "radarBest", "raceBest", "rewards", "mapBought", "tips", "stats", "robbed", "swimTip", "homes", "burgled", "pills", "mods", "story", "medkit", "jail", "simCores", "pet", "navy", "wetsuit"]) o[k] = GS[k];
    if (!SLOTS) SLOTS = defaultSlots(); const sl = SLOTS.slots[SLOTS.active] || SLOTS.slots[0]; if (sl) { sl.data = o; sl.stamp = Date.now(); } serializeSlots(); } catch (e) { }
}
/* ---------- plusieurs sauvegardes (slots) ---------- */
function defaultSlots() { return { v: 2, slots: [{ name: "Partie 1", data: {}, stamp: Date.now() }], active: 0 }; }
function slotsFromBlob(txt) {
  let b = null; try { b = JSON.parse(txt); } catch (e) { }
  if (b && Array.isArray(b.slots) && b.slots.length) return b;                                            // déjà au format slots
  if (b && typeof b === "object" && "money" in b) return { v: 2, slots: [{ name: "Partie 1", data: b, stamp: Date.now() }], active: 0 };   // ancienne sauvegarde plate -> slot 0
  return null;
}
function activeData() { if (!SLOTS) return null; const s = SLOTS.slots[SLOTS.active] || SLOTS.slots[0]; return s ? s.data : null; }
function slotScore(d) { if (!d) return 0; const own = d.owned ? Object.keys(d.owned).length : 0, homes = d.homes ? Object.keys(d.homes).length : 0; return (d.money || 0) + own * 25000 + homes * 40000 + (d.xp || 0) * 10; }
function slotsSorted() { return SLOTS.slots.map((s, i) => ({ s, i })).sort((a, b) => slotScore(b.s.data) - slotScore(a.s.data)); }
function serializeSlots() { if (!SLOTS) return; const j = JSON.stringify(SLOTS); try { localStorage.setItem(SAVE_KEY, j); } catch (e) { } if (G.cloudChecked) saveToCrate(j); }
function loadGame() {
  SLOTS = null;
  try { if (window.__cloudSave) SLOTS = slotsFromBlob(window.__cloudSave); } catch (e) { }                  // fichier durable (survit aux redémarrages / mises à jour)
  if (!SLOTS && !window.__saveConfirmed) { try { SLOTS = slotsFromBlob(localStorage.getItem(SAVE_KEY) || ""); } catch (e) { } }   // secours local UNIQUEMENT si la caisse n'a pas répondu
  if (!SLOTS) SLOTS = defaultSlots();
  if (!(SLOTS.active >= 0 && SLOTS.active < SLOTS.slots.length)) SLOTS.active = 0;
  const s = activeData();
  if (s) for (const k in s) if (k in GS) GS[k] = s[k];                                                       // charge la sauvegarde active
  // on n'écrit dans la caisse QUE si elle a vraiment répondu : sinon on pourrait écraser une vraie sauvegarde qu'on n'a pas pu lire (cause des pertes au redémarrage)
  G.cloudChecked = !!window.__saveConfirmed;
  G.saveOK = true;
}
function money(n) { GS.money = Math.max(0, Math.round(GS.money + n)); }
function reward(text, amount, key) {
  if (key) { if (GS.rewards[key]) return; GS.rewards[key] = 1; }
  money(amount); toast(text + (amount ? "  +" + amount.toLocaleString("fr-FR") + " $" : ""), "#7dff7a"); sfx("win"); addXP(Math.max(5, Math.round(amount / 8))); saveGame();
}
function buy(price, fn) {
  if (GS.money < price) { toast("Pas assez d'argent (" + price.toLocaleString("fr-FR") + " $)", "#ff5a6a"); sfx("boo"); return false; }
  money(-price); fn(); sfx("chime"); saveGame(); return true;
}

/* ---------- police ---------- */
function copNear(r) { const p = playerPos(); return VEHS.some(v => v.type === "police" && v.world === "real" && Math.hypot(v.x - p[0], v.z - p[2]) < r); }
function addHeat(n, witnessed) {
  if (G.world !== "real") return;
  GS.heat += n;
  if (witnessed || copNear(110) || GS.heat >= 3) { setWanted(GS.wanted >= 5 ? GS.wanted : GS.wanted + 1); GS.heat = 0; }
}
function placeNear(v, p, dmin, dmax, mode) {
  for (let t = 0; t < 60; t++) {
    const k = (Math.random() * 17) | 0, l = (Math.random() * 17) | 0, d = Math.hypot(LN(k) - p[0], LN(l) - p[2]);
    if (d < dmin || d > dmax) continue;
    const dir = (Math.random() * 4) | 0; if (!validNext(k, l, dir)) continue;
    const rx = -DIRZ[dir], rz = DIRX[dir];
    Object.assign(v, { x: LN(k) + rx * LANE + DIRX[dir] * 14, z: LN(l) + rz * LANE + DIRZ[dir] * 14, y: 0, vx: 0, vz: 0, vy: 0, yaw: yawTo(DIRX[dir], DIRZ[dir]), world: "real" });
    v.ai = { mode, dir, k: k + DIRX[dir], l: l + DIRZ[dir], next: -1, cruise: 14, wreck: 0, stuck: 0 }; return true;
  }
  return false;
}
function busted() {
  GS.bustT = 0;
  if (typeof arrestStart === "function" && G.world === "real" && !G.arrest && !GS.jail) { arrestStart(GS.wanted >= 2 ? "jail" : "fine"); return; }   // animation d'arrestation
  doBust(GS.wanted);
}
function doBust(wanted) {
  if (typeof questFail === "function") questFail("tu as été arrêté");
  if ((wanted == null ? GS.wanted : wanted) >= 2 && typeof jail === "function" && !GS.jail) { jail(wanted == null ? GS.wanted : wanted); return; }   // 2 étoiles et plus : la prison
  GS.bustT = 0; const fine = Math.max(50, Math.min(2000, Math.round(GS.money * .1))); money(-fine); GS.stats.arrests++; setWanted(0); endMission(null);
  fadeTo("ARRÊTÉ !", () => {
    if (INT) { INT = null; MENU = null; G.world = "real"; } ROB = null; clearInsideUnits();
    const pv = WORLD.venues.find(v => v.kind === "police");
    if (PL.mode === "car") leaveVehicleQuiet();
    Object.assign(PL, { x: pv.door[0] + pv.nx * 2, z: pv.door[1] + pv.nz * 2, y: 0, vx: 0, vz: 0, vy: 0, yaw: pv.yaw, down: 0 });
    toast("Amende : " + fine + " $", "#ff5a6a"); saveGame();
  });
}

/* ---------- lieux et intérieurs ---------- */
let INT = null, MENU = null;
function enterVenue(v) {
  fadeTo(v.name, () => {
    INT = buildInterior(v); G.world = "inside"; Object.assign(PL, { x: 0, y: 0, z: INT.d / 2 - 1.6, yaw: 0, vx: 0, vz: 0, vy: 0, para: false, dance: false }); CAMS.pos = null;
  }, .35);
}
function exitInterior(silent) {
  const v = INT.venue; robUpdate(0); INT = null; MENU = null; G.world = "real"; PL.dance = false; CAMS.pos = null; clearInsideUnits();
  Object.assign(PL, { x: v.door[0] + v.nx * 1.2, z: v.door[1] + v.nz * 1.2, y: 0, yaw: v.yaw, vx: 0, vz: 0, vy: 0 });
  if (!silent) sfx("click");
}
function insideClamp() {
  if (!INT) return;
  const hx = INT.w / 2 - .4, hz = INT.d / 2 - .4;
  PL.x = clamp(PL.x, -hx, hx); PL.z = clamp(PL.z, -hz, hz);
  for (const b of INT.boxes) { const ex = PL.x - b.x, ez = PL.z - b.z, bx = b.w / 2 + .35, bz = b.d / 2 + .35;
    if (Math.abs(ex) < bx && Math.abs(ez) < bz) { if (bx - Math.abs(ex) < bz - Math.abs(ez)) PL.x = b.x + Math.sign(ex || 1) * bx; else PL.z = b.z + Math.sign(ez || 1) * bz; } }
  if (INT.kind !== "prison" && PL.z > INT.d / 2 - .55 && Math.abs(PL.x) < 1.3 && key("U") && Math.cos(PL.yaw) < -.5) exitInterior();
}
function buildInterior(v) {
  clearInsideUnits(); if (ROB) ROB = null;
  const r = mulberry32(v.lot.i * 31 + v.lot.j), I = { venue: v, kind: v.kind, boxes: [], stations: [], npcs: [], items: [] };
  const room = (w, d, h, floor, wall, ceil, fe = 0, we = 0) => {
    Object.assign(I, { w, d, h });
    I.items.push(() => {
      pBox(0, -.05, 0, 0, w, .1, d, floor[0], floor[1], floor[2], fe); pBoxC(0, h + .05, 0, 0, w, .1, d, ceil);
      const W2 = (x, y, z, sx, sy, sz) => pBox(x, y, z, 0, sx, sy, sz, wall[0], wall[1], wall[2], we);
      W2(0, h / 2, -d / 2 - .15, w, h, .3); W2(-w / 2 - .15, h / 2, 0, .3, h, d); W2(w / 2 + .15, h / 2, 0, .3, h, d);
      W2(-(w / 4 + .75), h / 2, d / 2 + .15, w / 2 - 1.5, h, .3); W2(w / 4 + .75, h / 2, d / 2 + .15, w / 2 - 1.5, h, .3);
      W2(0, h - .6, d / 2 + .15, 3, 1.2, .3); pBox(0, 1.2, d / 2 + .2, 0, 3, 2.4, .1, .6, .8, 1, .25);
      pBox(0, .03, d / 2 - .8, 0, 2.4, .02, 1.2, .1, .5, .2, .2);
      const vg = [wall[0] * .5, wall[1] * .5, wall[2] * .55];                         // sas derrière la porte (pour ne pas voir le vide dehors)
      pBox(0, -.05, d / 2 + 1.2, 0, 4.4, .1, 3, floor[0] * .8, floor[1] * .8, floor[2] * .8, fe);
      pBoxC(0, h + .05, d / 2 + 1.2, 0, 4.4, .1, 3, ceil);
      pBox(0, h / 2, d / 2 + 2.7, 0, 5, h, .3, vg[0], vg[1], vg[2], we);
      pBox(-2.3, h / 2, d / 2 + 1.2, 0, .3, h, 3, vg[0], vg[1], vg[2], we); pBox(2.3, h / 2, d / 2 + 1.2, 0, .3, h, 3, vg[0], vg[1], vg[2], we);
    });
  };
  const box = (x, z, w, d, h, col, e = 0, solid = true, y0 = 0) => { I.items.push(() => pBox(x, y0 + h / 2, z, 0, w, h, d, col[0], col[1], col[2], e)); if (solid) I.boxes.push({ x, z, w, d }); };
  const deco = f => I.items.push(f);
  const npc = (x, z, yaw, pose = "idle", ph = 0, y = 0) => I.npcs.push({ look: randLook(r), x, z, yaw, pose, ph, y });
  const bizStation = (x, z) => { if (!bizPrice(v)) return; I.stations.push({ x, z, label: () => GS.owned[v.id] ? "Ton commerce · rapporte " + fmt(bizIncome(v)) + " par jour" : "Racheter le commerce — " + fmt(bizPrice(v)), act: () => bizMenu(v) }); };
  const sofa = (x, z, yaw, col, len = 3) => { const c = Math.cos(yaw), s = Math.sin(yaw); deco(() => { pBox(x, .25, z, yaw, len, .5, 1, col[0], col[1], col[2], -4); pBox(x - s * -.42, .75, z + c * .42, yaw, len, .7, .22, col[0], col[1], col[2], -4); for (const sd of [-1, 1]) pBox(x + c * sd * (len / 2 - .12), .5, z + s * sd * (len / 2 - .12), yaw, .24, .55, 1, col[0] * .9, col[1] * .9, col[2] * .9, -4); }); I.boxes.push({ x, z, w: Math.abs(c) * len + Math.abs(s), d: Math.abs(s) * len + Math.abs(c) }); };
  const plant = (x, z, s = 1) => { box(x, z, .5 * s, .5 * s, .5 * s, [.45, .32, .22]); deco(() => { pBox(x, .9 * s, z, .3, .7 * s, .7 * s, .7 * s, .15, .45, .18); pBox(x, 1.25 * s, z, 1.1, .5 * s, .5 * s, .5 * s, .2, .55, .22); }); };
  const lamps = (xs, zs, h) => deco(() => { for (const x of xs) for (const z of zs) pBox(x, h - .03, z, 0, 1.1, .05, 1.1, 1, .97, .9, 1.2); });
  const bed = (x, z, big) => { const w = big ? 2.4 : 2; box(x, z, w + .2, 3, .5, [.3, .2, .15]); deco(() => { pBox(x, .62, z, 0, w, .25, 2.8, .95, .95, .95); pBox(x, .78, z + .5, 0, w + .05, .1, 2, .2, .3, .6, -4); pBox(x, .8, z - 1.1, 0, w - .4, .15, .5, .98, .98, .98); pBox(x, 1.1, z - 1.45, 0, w + .2, 1.2, .12, .3, .2, .15); }); };
  const tv = (x, z, wd) => deco(() => { pBox(x, 1.6, z, 0, wd + .2, wd * .58, .08, .02, .02, .02); const c = Math.sin(G.t * .7) * .5 + .5; pBox(x, 1.6, z + .05, 0, wd, wd * .54, .02, .4 + c * .5, .1, .7 - c * .3, 1); });
  if (v.kind === "shop" || v.kind === "gas") {
    room(16, 12, 4.2, [.86, .86, .83], [.92, .9, .84], [.95, .95, .95], -3);
    lamps([-4, 0, 4], [-3, 0, 3], 4.2);
    for (const sx of [-4.6, -1.6, 1.4]) {
      box(sx, -1, .9, 6, 1.9, [.72, .72, .74]);
      const cols = []; for (let k = 0; k < 36; k++) cols.push(SHIRTS[(r() * SHIRTS.length) | 0]);
      deco(() => { let c = 0; for (const y of [.5, 1.0, 1.5]) for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { const col = cols[c++ % 36]; pBox(sx + s * .5, y + .12, -3.6 + k * 1.05, 0, .16, .26, .7, col[0], col[1], col[2]); } });
    }
    box(-7.5, -1, .8, 7, 2.3, [.3, .32, .35]); deco(() => pBox(-7.08, 1.15, -1, 0, .04, 2, 6.8, .55, .85, 1, .35));
    box(5, -4, 4, 1.2, 1.1, [.5, .32, .2]); deco(() => pBox(5.8, 1.25, -4, 0, .5, .3, .4, .1, .1, .1));
    npc(5, -5.2, Math.PI);
    I.stations.push({ x: 5, z: -2.7, label: "Acheter (comptoir)", act: shopMenu });
    I.stations.push({ x: 2.6, z: -2.9, label: () => ROB ? "Braquage en cours…" : GS.robbed && GS.robbed[v.id] === GS.day ? "Caisse déjà vidée aujourd'hui" : "Braquer la caisse (arme à feu en main)", act: () => { if (!ROB) robShop(v); } });
    bizStation(6.5, 1);
  } else if (v.kind === "home") { buildHome(I, v, room, box, deco, npc, lamps, sofa, bed, tv, plant, r);
  } else if (v.kind === "police") { buildPolice(I, v, room, box, deco, npc, lamps);
  } else if (v.kind === "prison") { buildPrison(I, v, room, box, deco, npc, lamps);
  } else if (v.kind === "subbase") { if (typeof buildSubBase === "function") buildSubBase(I, v, room, box, deco, npc, lamps);
  } else if (v.kind === "warship") { if (typeof buildWarshipInterior === "function") buildWarshipInterior(I, v, room, box, deco, npc, lamps);
  } else if (v.kind === "bank") {
    buildBank(I, room, box, deco, npc, lamps);
    for (const x of [-12, -4, 4, 12]) I.boxes.push({ x, z: -2, w: 1, d: 1 });
    I.stations.push({ x: 0, z: -9.2, label: () => ROB && ROB.kind === "bank" ? (ROB.got ? "Coffre vidé !" : "Reste ici pour percer le coffre") : "Coffre-fort · sous surveillance", act: () => toast(ROB && ROB.kind === "bank" ? "Reste près du coffre pendant le perçage" : "Il faut d'abord lancer le braquage au guichet") });
  } else if (v.kind === "dealer") {
    room(32, 22, 7, [.13, .13, .15], [.93, .93, .95], [.97, .97, .97], -5);
    lamps([-10, 0, 10], [-4, 4], 7);
    deco(() => pBox(0, 3.5, 10.9, 0, 32, 7, .1, .5, .7, .9, -1));
    [["berline", -12, -4], ["suv", -6, -7], ["luxe", 0, -7.5], ["sport", 6, -7], ["super", 12, -4], ["moto", 0, 3]].forEach(([type, x, z], k) => {
      const car = { type, T: VT[type], x, y: .3, z, yaw: k * 1.3, pitch: 0, roll: 0, susp: 0, paint: [[.62, .07, .07], [.1, .2, .5], [.08, .08, .1], [.95, .75, .15], [.92, .92, .94], [.1, .7, .4]][k], neon: null, dmg: 0, brake: false, driver: null, speed: 0, steer: 0, wheel: 0 };
      box(x, z, 5.4, 5.4, .3, [.2, .2, .22]); deco(() => { for (const sd of [-1, 1]) { pBox(x + sd * 2.75, .32, z, 0, .1, .04, 5.6, .3, .75, 1, 1.2); pBox(x, .32, z + sd * 2.75, 0, 5.6, .04, .1, .3, .75, 1, 1.2); } car.yaw += G.dt * .35; drawVehicle(car); });
      const E = ENG[type]; I.stations.push({ x, z: z + 3.8, label: VT[type].name + " · " + Math.round(E[0] * 1.36) + " ch · " + E[1].toLocaleString("fr-FR") + " kg · " + Math.round(VT[type].maxV * 3.6) + " km/h — " + fmt(VT[type].price), act: () => buyCar(type, car.paint) });
    });
    box(12, 6, 3, 1.2, 1.1, [.9, .9, .92]); npc(12, 7.2, Math.PI); plant(-14, 9); plant(14, 9);
  } else if (v.kind === "apt" || (v.kind === "prop" && v.tier === 0)) {
    room(14, 10, 3.2, [.55, .38, .24], [.86, .83, .78], [.95, .95, .95], -2);
    lamps([0], [0], 3.2);
    bed(-4.6, -3, false); box(-6.6, 1.5, .8, 2, 2.4, [.45, .3, .2]);
    sofa(2.5, .6, 0, [.3, .3, .36]); box(2.5, -1.2, 1.6, .8, .45, [.4, .3, .2]); tv(2.5, -4.85, 2.4);
    box(6.4, 0, 1.2, 6, 1, [.9, .9, .9]); box(6.4, 3.8, 1.2, 1, 2, [.85, .85, .88]);
    deco(() => { const day = 1 - ENV_REAL_NIGHT(); pBox(-2, 1.8, -4.97, 0, 3, 1.4, .05, .3 + day * .3, .4 + day * .4, .6 + day * .3, .5); });
    plant(-6.4, -4.2); box(-2.6, 4.3, 1.6, .7, .75, [.35, .25, .18]); deco(() => pBox(-2.6, 1.05, 4.45, 0, .7, .45, .05, .2, .6, 1, .8));
    homeStations(I, -4.6, -1.05, -5.65, 1.5, -2.6, 3.4);
  } else if (v.kind === "prop") {
    const T = v.tier, W = [0, 18, 26, 28][T], D = [0, 13, 18, 20][T], Hh = [0, 3.4, 4.6, 4.2][T];
    room(W, D, Hh, T === 2 ? [.45, .3, .2] : [.92, .9, .86], [.9, .88, .84], [.97, .97, .97], T === 2 ? -2 : -5);
    lamps([-W / 4, W / 4], [-D / 4, D / 4], Hh);
    // grande baie vitrée avec la ville
    deco(() => { const day = 1 - ENV_REAL_NIGHT(); pBox(0, Hh / 2, -D / 2 + .02, 0, W - 2, Hh - .8, .05, .35 + day * .35, .45 + day * .4, .6 + day * .3, .6);
      for (let k = 0; k < 18; k++) { const h = 1 + h1(k + T * 7) * (Hh - 1.6), x = -W / 2 + 1.5 + k * (W - 3) / 17; pBox(x, .5 + h / 2, -D / 2 + .05, 0, (W - 3) / 20, h, .02, .12 + day * .2, .14 + day * .2, .18 + day * .2, .3);
        if (ENV_REAL_NIGHT() > .5) for (let j = 0; j < 3; j++) pBox(x + (j - 1) * .15, .8 + j * h * .25, -D / 2 + .07, 0, .06, .08, .01, 1, .8, .4, 1.2); } });
    sofa(-W / 4, -D / 4 + 2, 0, [.85, .82, .76]); sofa(-W / 4 - 2.2, -D / 4 + 4, Math.PI / 2, [.85, .82, .76]); box(-W / 4, -D / 4 + 4, 1.8, 1, .4, [.15, .15, .16], -5);
    tv(-W / 4, D / 2 - .1, 3);
    bed(W / 4 + 1, D / 4 - .5, true); box(W / 2 - .6, D / 4 - 3, .8, 2, 2.4, [.35, .25, .18]);
    box(W / 4 - 2, -D / 4 + 1, 4, 1.2, 1, [.95, .95, .95], -5); deco(() => { for (let k = 0; k < 3; k++) pBox(W / 4 - 3.2 + k * 1.2, 1.8 + k * 0, -D / 4 + 1, 0, .12, .5, .12, 1, .9, .6, 1); });
    plant(-W / 2 + 1, D / 2 - 1.5, 1.4); plant(W / 2 - 1, -D / 2 + 1.5, 1.4);
    if (T >= 2) { deco(() => { pBox(W / 4, .02, 0, 0, 6, .04, 4, .2, .6, .9, .7 + Math.sin(G.t * 2) * .1); for (const sd of [-1, 1]) { pBox(W / 4 + sd * 3.1, .2, 0, 0, .2, .4, 4.4, .95, .95, .95); pBox(W / 4, .2, sd * 2.1, 0, 6.4, .4, .2, .95, .95, .95); } }); I.boxes.push({ x: W / 4, z: 0, w: 6, d: 4 }); }
    if (T === 2) { box(-W / 2 + 2, 0, 1.6, 2.2, 1.1, [.03, .03, .03], -10); deco(() => pBox(-W / 2 + 2, 1.15, -.8, 0, 1.5, .08, .4, .95, .95, .95)); }
    if (T === 3) { deco(() => { pBox(0, 1, -D / 2 + .4, 0, 3, 2, .6, .55, .5, .45, -5); pBox(0, .6, -D / 2 + .75, 0, 2, .8, .1, 1, .45, .1, 1.5 + Math.sin(G.t * 9) * .3); }); I.boxes.push({ x: 0, z: -D / 2 + .4, w: 3, d: .6 }); }
    homeStations(I, W / 4 + 1, D / 4 + 1.4, W / 2 - 1.3, D / 4 - 3, -W / 2 + 1.5, -D / 4 + 1);
  } else if (v.kind === "club") {
    room(26, 20, 6, [.03, .03, .04], [.06, .02, .09], [.02, .01, .03]);
    const pal = [[1, .2, .85], [0, .9, 1], [.6, .2, 1], [1, .85, .2], [.2, 1, .5]];
    deco(() => {
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const c = pal[(i + j + Math.floor(G.t * 2.2)) % 5]; pBox(-4 + i * 2, .02, -5 + j * 2, 0, 1.9, .04, 1.9, c[0], c[1], c[2], .7); }
      for (let k = 0; k < 6; k++) { const a = G.t * .8 + k * 1.05, c = pal[k % 5]; pSeg([0, 5.8, -8], [Math.cos(a) * 11, .2, Math.sin(a) * 7], .04, c[0], c[1], c[2], 2); }
      pBox(0, 3.2, -9.85, 0, 12, 2, .1, .9, .2, .8, .6 + Math.sin(G.t * 8) * .4);
    });
    box(0, -8.4, 5, 1.4, 1.2, [.08, .08, .1]); deco(() => pBox(0, .9, -7.68, 0, 5, .1, .05, 0, .9, 1, 1.5));
    box(11.6, 0, 1.2, 10, 1.1, [.1, .06, .12]); deco(() => { pBox(11, .1, 0, 0, .05, .1, 10, 1, .2, .85, 1.5); for (let k = 0; k < 12; k++) pBox(12.7, 1.6 + (k % 3) * .5, -4 + k * .7, 0, .12, .35, .12, pal[k % 5][0], pal[k % 5][1], pal[k % 5][2], .5); });
    for (const [x, z] of [[-10, -6], [-10, 0], [-10, 6]]) { sofa(x, z, Math.PI / 2, [.35, .05, .2]); }
    npc(0, -9.3, Math.PI, "dance"); npc(12.4, 2, -Math.PI / 2);
    for (let k = 0; k < 14; k++) npc(-4 + r() * 8, -5 + r() * 8, r() * 6.28, "dance", r() * 6);
    for (let k = 0; k < 4; k++) npc(-7.5, -6 + k * 4, Math.PI / 2, "idle");
    I.stations.push({ x: 0, z: -1, label: "Danser", act: () => { PL.dance = !PL.dance; if (PL.dance) { toast("Tu mets le feu à la piste !"); reward("Premier pas de danse au NEBULA", 100, "dance"); } } });
    I.stations.push({ x: 10.3, z: 0, label: "Cocktail sans alcool — 15 $", act: () => buy(15, () => { GS.energy = 60; toast("Cocktail énergisant : tu cours plus vite pendant 60 s"); }) });
    bizStation(-11, -8.5);
    // la scène : deux podiums, des danseurs en tenue de spectacle, poursuites et confettis pendant le show
    const showOn = () => (G.t % 40) > 28 || (I.showT || 0) > G.t;
    for (const sx of [-6.5, 6.5]) {
      box(sx, -7.4, 2.4, 2.4, .6, [.12, .1, .14]);
      const look = Object.assign(randLook(r), { shirt: pickR([[1, .85, .2], [.9, .9, .95], [1, .2, .7], [0, .9, 1]]), pants: [.08, .08, .1], top: "tee", shoes: [.95, .95, .95] });
      I.npcs.push({ look, x: sx, z: -7.4, yaw: 0, pose: "dance", ph: sx, y: .6 });
    }
    deco(() => {
      const on = showOn();
      for (const sx of [-6.5, 6.5]) {
        pCyl([sx, 0, -7.4], [sx, .62, -7.4], 2.6, [.15, .12, .18]); pCyl([sx, .6, -7.4], [sx, .64, -7.4], 2.7, pal[Math.floor(G.t * 2 + sx) & 3], on ? 2 : .8);
        pCyl([sx, .6, -7.4], [sx, 5.9, -7.4], .08, [.85, .85, .9], -11);
        const c = pal[Math.floor(G.t * 3) % 5]; pSeg([sx * .4, 5.8, -2], [sx + Math.sin(G.t * 2) * .4, .7, -7.4], .25, c[0], c[1], c[2], on ? 1.6 : .5);
      }
      if (on) {
        if (Math.floor(G.t * 12) % 4 === 0) pBox(0, 5.9, 0, 0, 26, .05, 20, 1, 1, 1, 1.2);
        for (let k = 0; k < 40; k++) { const x = h1(k) * 20 - 10, z = h1(k + 50) * 14 - 9, y = 6 - ((G.t * (.8 + h1(k + 9)) + h1(k + 3) * 6) % 6), c = pal[k % 5]; pBox(x + Math.sin(G.t + k) * .3, y, z, G.t * 3 + k, .12, .02, .08, c[0], c[1], c[2], 1); }
      }
      for (const x of [-11.5, -8.6]) { pCyl([x, 0, -9.5], [x, 1, -9.5], .1, [.8, .65, .2], -11); }        // cordons du carré VIP
      for (const z of [-9.5, 9.5]) pSeg([-8.6, .9, z * .3], [-8.6, .9, z], .05, .7, .05, .15);
    });
    I.stations.push({ x: 0, z: -5.6, label: () => showOn() ? "Le spectacle est en cours !" : "Lancer le spectacle (25 $)", act: () => { if (showOn()) return; buy(25, () => { I.showT = G.t + 14; sfx("win"); toast("Place au show !"); }); } });
    I.stations.push({ x: 2, z: -7.9, label: "Demander un morceau au DJ (20 $)", act: () => buy(20, () => { RADIO.st = 1 + (RADIO.st % 3); toast("Le DJ passe : " + RADIO.names[RADIO.st]); sfx("chime"); }) });
    I.stations.push({ x: -8.4, z: 3, label: "Carré VIP — 200 $", act: () => buy(200, () => { addXP(60); reward("Soirée VIP au NEBULA", 0, "vip"); toast("Bienvenue au carré VIP ! (+réputation)", "#ffd84a"); }) });
  } else if (v.kind === "tower") {
    room(14, 12, 5, [.85, .84, .8], [.75, .78, .8], [.95, .95, .95], -5);
    deco(() => { pBox(0, 4.97, 0, 0, 6, .05, 1, 1, 1, 1, 1); pBox(0, 1.4, -5.95, 0, 2.4, 2.8, .1, .6, .62, .66, -11); pBox(0, 3.2, -5.9, 0, .6, .3, .05, .3, .9, 1, 1.4); });
    box(4, -2, 3, 1, 1.1, [.3, .3, .32]); npc(4, -3, Math.PI); plant(-6, -5); plant(6, -5);
    I.stations.push({ x: 0, z: -4.6, label: "Ascenseur : monter au sommet (252 m)", act: () => {
      const vv = INT.venue; fadeTo("SOMMET", () => { exitInterior(true); Object.assign(PL, { x: vv.bx, z: vv.bz, y: vv.h, vx: 0, vz: 0, vy: 0, yaw: vv.yaw }); toast("Saute du toit et ouvre ton parachute avec ESPACE !"); reward("Sommet de la Tour Panorama", 150, "tower"); }, .4);
    } });
  } else if (v.kind === "clothes") {
    room(20, 14, 4.5, [.75, .55, .38], [.95, .93, .9], [.98, .98, .98], -2);
    lamps([-6, 0, 6], [-3, 3], 4.5);
    for (const [x, z] of [[-6, -3], [-6, 2], [2, -3], [2, 2]]) {
      box(x, z, 4, .5, .05, [.6, .6, .62], 0, true, 1.6); deco(() => { pBox(x, 1.65, z, 0, 4, .05, .05, .7, .7, .72, -11); for (const sd of [-1, 1]) pBox(x + sd * 1.9, .82, z, 0, .06, 1.65, .06, .7, .7, .72, -11); });
      const cols = []; for (let k = 0; k < 10; k++) cols.push(SHIRTS[(r() * SHIRTS.length) | 0]);
      deco(() => { for (let k = 0; k < 10; k++) { const c = cols[k]; pBox(x - 1.7 + k * .38, 1.2, z, 0, .32, .75, .05, c[0], c[1], c[2], -4); } });
    }
    for (let k = 0; k < 3; k++) I.npcs.push({ look: Object.assign(randLook(r), { skin: [.95, .95, .95], hair: [.95, .95, .95], hairStyle: "bald" }), z: -5 + k * 3.5, yaw: Math.PI / 2, pose: "stand", x: -8.5 });
    deco(() => pBox(9.9, 1.6, -3, 0, .05, 2.6, 1.6, .7, .8, .9, -1));
    box(7, 5, 3, 1, 1.1, [.95, .95, .95], -5); npc(7, 6.1, Math.PI);
    I.stations.push({ x: -3, z: -5.5, label: "Hauts (t-shirts, sweats, vestes, costume)", act: () => clothesMenu("tops") });
    I.stations.push({ x: 5, z: -5.5, label: "Pantalons", act: () => clothesMenu("legs") });
    I.stations.push({ x: 9, z: -1, label: "Chaussures", act: () => clothesMenu("shoes") });
    I.stations.push({ x: 7, z: 3.6, label: "Accessoires (bijoux, montre, bonnet)", act: () => clothesMenu("acc") });
    I.stations.push({ x: -8, z: 5, label: "Salon de coiffure", act: hairMenu });
    deco(() => { pBox(-9.9, 1.6, 5, 0, .05, 1.8, 1.4, .7, .8, .9, -1); });
    bizStation(-5, 5.5);
  } else if (v.kind === "guns") {
    room(16, 12, 4, [.35, .35, .36], [.62, .56, .5], [.9, .9, .9], -3, -6);
    lamps([-4, 0, 4], [-2, 2], 4);
    box(0, -3.5, 8, 1.1, 1.1, [.15, .15, .17]); deco(() => pBox(0, 1.13, -3.5, 0, 8, .06, 1.15, .6, .7, .8, -1));
    deco(() => { pBox(0, 2.2, -5.92, 0, 12, 2.4, .08, .25, .2, .15, -2); for (let k = 0; k < 9; k++) { const x = -5 + k * 1.25; pBox(x, 2.6 - (k % 2) * .6, -5.85, 0, k % 3 ? .9 : .5, .14, .06, .06, .06, .07); pBox(x - .2, 2.5 - (k % 2) * .6, -5.85, 0, .1, .2, .06, .06, .06, .07); } });
    for (const x of [-6.5, 6.5]) { box(x, 1, .8, 5, 1, [.2, .2, .22]); deco(() => { for (let k = 0; k < 4; k++) pBox(x, 1.05, -.6 + k * 1.1, 0, .4, .08, .7, .1, .1, .11); }); }
    npc(0, -4.6, Math.PI); plant(-7.2, 5);
    I.stations.push({ x: 0, z: -2.4, label: "Armes, munitions, gilet pare-balles", act: gunMenu });
  } else if (v.kind === "hospital") {
    room(18, 14, 4, [.92, .93, .94], [.9, .93, .95], [.98, .98, .98], -3);
    lamps([-5, 0, 5], [-3, 3], 4);
    box(0, -4.5, 6, 1.2, 1.1, [.95, .95, .97]); deco(() => { pBox(0, 3, -6.92, 0, 1.4, .4, .05, 1, .15, .2, 1.2); pBox(0, 3, -6.92, 0, .4, 1.4, .05, 1, .15, .2, 1.2); });
    for (const x of [-6, 6]) for (const z of [-1, 2]) { box(x, z, 1, 2, .55, [.85, .85, .9]); }
    npc(0, -5.6, Math.PI); npc(-6, -1, Math.PI / 2, "sit"); npc(6, 2, -Math.PI / 2, "sit");
    I.stations.push({ x: 0, z: -3.3, label: () => "Soins (" + Math.round(GS.hp == null ? 100 : GS.hp) + " %) — 50 $", act: () => buy(50, () => { GS.hp = 100; toast("Te voilà en pleine forme !"); }) });
  } else if (v.kind === "burger") {
    room(18, 12, 4, [.92, .9, .88], [.95, .45, .2], [.98, .96, .92], -3);
    lamps([-5, 0, 5], [-2, 2], 4);
    box(0, -4.5, 10, 1.2, 1.1, [.85, .2, .15]); deco(() => { pBox(0, 1.13, -4.5, 0, 10, .06, 1.25, .9, .9, .9, -5); pBox(0, 2.8, -5.92, 0, 8, 1.4, .05, .1, .1, .1); for (let k = 0; k < 4; k++) pBox(-3 + k * 2, 2.8, -5.88, 0, 1.6, 1, .02, [1, .85, .2][0], [.6, .85, .4][k % 2], .2, 1); });
    npc(-2, -5.5, Math.PI); npc(2, -5.5, Math.PI);
    for (const [x, z] of [[-6, 0], [-6, 3.5], [6, 0], [6, 3.5]]) {
      box(x, z, 1.4, 1, .75, [.95, .95, .95], -5);
      for (const sd of [-1, 1]) { box(x, z + sd * 1.05, 1.6, .55, .5, [.8, .12, .12], -4); }
      npc(x, z - 1.05, 0, "sit", 0, 0); if (r() < .6) npc(x, z + 1.05, Math.PI, "sit", 0, 0);
    }
    I.stations.push({ x: 0, z: -3.2, label: "Commander au comptoir", act: burgerMenu });
    bizStation(-7.5, -4);
  }
  return I;
}
const h1 = k => { const v = Math.sin(k * 127.1) * 43758.5453; return v - Math.floor(v); };
function homeStations(I, bx, bz, wx, wz, px, pz) {
  I.stations.push({ x: bx, z: bz, label: "Dormir (et sauvegarder)", act: sleep });
  I.stations.push({ x: wx, z: wz, label: "Garde-robe et coiffure", act: wardrobeMenu });
  I.stations.push({ x: px, z: pz, label: "Ordinateur : finances et statistiques", act: statsMenu });
}
function ENV_REAL_NIGHT() { const e = Math.sin(sunAngle(GS.tod)); return 1 - smooth(-.12, .1, e); }
function drawInterior() {
  if (!INT) return;
  for (const f of INT.items) f();
  for (const n of INT.npcs) { n.ph = (n.ph || 0) + G.dt * 4; drawHuman(n.x, n.y || 0, n.z, n.yaw, n.look, n.ph, n.pose === "dance" ? 1 : 0, n.pose === "dance" ? "dance" : n.pose === "sit" ? "sit" : "walk"); }
  for (const s of INT.stations) drawMarker(s.x, 0, s.z, [1, .85, .2], .8);
}

/* ---------- économie : niveau, propriétés, commerces ---------- */
function level() { return 1 + Math.floor(Math.sqrt(GS.xp / 120)); }
function payMul() { return 1 + (level() - 1) * .06; }
function addXP(n) {
  const l0 = level(); GS.xp += n;
  if (level() > l0) { bigMsg("NIVEAU " + level() + " !"); toast("Niveau " + level() + " : tes missions paient " + Math.round((payMul() - 1) * 100) + " % de plus", "#ffd84a"); sfx("win"); }
}
function bizPrice(v) { return v.biz || (BIZ[v.id] || [])[0] || 0; }
function bizIncome(v) { return v.income || (BIZ[v.id] || [])[1] || 0; }
function dailyIncome() { let s = 0; for (const v of WORLD.venues) if (GS.owned[v.id]) s += bizIncome(v); return s; }
function ownedCount() { return WORLD.venues.filter(v => GS.owned[v.id]).length; }
function payday() {
  GS.day = (GS.day || 0) + 1; const s = dailyIncome();
  if (s > 0) { money(s); toast("Revenus du jour (" + ownedCount() + " biens) : +" + fmt(s), "#7dff7a"); sfx("chime"); }
  saveGame();
}
function bizMenu(v) {
  if (GS.owned[v.id]) { openMenu(v.name.toUpperCase(), [{ label: "Ce commerce t'appartient." }, { label: "Il rapporte " + fmt(bizIncome(v)) + " chaque jour à 8 h." }, { label: "Fermer", act: closeMenu }]); return; }
  openMenu("RACHETER · " + v.name.toUpperCase(), [
    { label: "Acheter pour " + fmt(bizPrice(v)) }, { label: "Revenus : " + fmt(bizIncome(v)) + " par jour (à 8 h)" },
    { label: "Confirmer l'achat", act: () => buy(bizPrice(v), () => { GS.owned[v.id] = 1; addXP(200); bigMsg("PATRON !"); toast(v.name + " t'appartient maintenant", "#7dff7a"); }) },
    { label: "Fermer", act: closeMenu }]);
}
function propMenu(v) {
  openMenu(v.name.toUpperCase() + " · À VENDRE", [
    { label: "Prix : " + fmt(v.price) }, { label: "Loyer touché : " + fmt(v.income) + " par jour (à 8 h)" },
    { label: "Acheter", act: () => buy(v.price, () => { GS.owned[v.id] = 1; addXP(300); bigMsg("PROPRIÉTAIRE !"); toast(v.name + " t'appartient : tu peux y dormir et sauvegarder", "#7dff7a"); }) },
    { label: "Visiter", act: () => { closeMenu(); enterVenue(v); } },
    { label: "Fermer", act: closeMenu }]);
}

/* ---------- menus ---------- */
function openMenu(title, items, at) { MENU = { title, items, sel: Math.max(0, items.findIndex(i => i.act)), at: at || [playerPos()[0], playerPos()[2]] }; sfx("click"); }
function closeMenu() { MENU = null; }
function menuInput() {
  if (!MENU) return;
  const n = MENU.items.length, step = d => { let s = MENU.sel; for (let k = 0; k < n; k++) { s = (s + d + n) % n; if (MENU.items[s].act) break; } MENU.sel = s; sfx("click"); };
  if (MENU.grid) phoneGridInput(); else { if (kp("U")) step(-1); if (kp("D")) step(1); }
  if (kp("E")) { KP.E = false; const it = MENU.items[MENU.sel], m0 = MENU; if (it && it.act) { it.act(); if (!it.keep && MENU === m0 && !MENU.mobile) closeMenu(); } }
  const p = playerPos(); if (MENU && !MENU.mobile && Math.hypot(p[0] - MENU.at[0], p[2] - MENU.at[1]) > 6) closeMenu();
}
const fmt = n => Math.round(n).toLocaleString("fr-FR") + " $";
function shopMenu() {
  const it = [];
  it.push({ label: "Boisson énergisante (cours plus vite 90 s)", price: 10, act: () => buy(10, () => { GS.energy = 90; toast("Énergie à fond !"); }) });
  for (const [key, name, price, apply] of [["cap", "Casquette", 60, on => GS.look.hat = on ? [.85, .15, .15] : null], ["cowboy", "Chapeau de cowboy", 90, on => GS.look.cowboy = on],
    ["glasses", "Lunettes de soleil", 40, on => GS.look.glasses = on], ["crown", "Couronne dorée", 600, on => GS.look.crown = on]]) {
    if (GS.items[key]) it.push({ label: name + " (à toi) : mettre / enlever", act: () => { const on = !isOn(key); apply(on); saveGame(); }, keep: true });
    else it.push({ label: name, price, act: () => buy(price, () => { GS.items[key] = 1; apply(true); toast(name + " achetée !"); }) });
  }
  it.push({ label: "Feux d'artifice", price: 50, act: () => buy(50, () => { const p = playerPos(); G.fwQueue = 7; G.fwAt = [p[0], p[2]]; toast("Regarde le ciel en sortant !"); }) });
  if (!GS.mapBought) it.push({ label: "Plan secret des puces néon", price: 300, act: () => buy(300, () => { GS.mapBought = true; toast("Toutes les puces apparaissent sur ta carte (M)"); }) });
  it.push({ label: "Fermer", act: closeMenu });
  for (const i of it) if (i.price) i.label += " — " + fmt(i.price);
  openMenu("SUPÉRETTE 24/7", it);
}
function isOn(k) { const l = GS.look; return k === "cap" ? !!l.hat : !!l[k]; }
const CLOTHES = {
  tops: [["tee_w", "T-shirt blanc", 40, { top: "tee", shirt: [.95, .95, .95], jacket: null }], ["tee_k", "T-shirt noir", 40, { top: "tee", shirt: [.08, .08, .1], jacket: null }], ["tee_r", "T-shirt rouge", 40, { top: "tee", shirt: [.8, .12, .12], jacket: null }],
    ["shirt_b", "Chemise bleue", 80, { top: "shirt", shirt: [.35, .5, .8], jacket: null }], ["hood_g", "Sweat à capuche gris", 90, { top: "hoodie", shirt: [.5, .5, .52], jacket: null }], ["hood_k", "Sweat à capuche noir", 90, { top: "hoodie", shirt: [.1, .1, .11], jacket: null }],
    ["leather", "Veste en cuir", 350, { top: "jacket", shirt: [.9, .9, .9], jacket: [.08, .07, .07] }], ["denim", "Veste en jean", 200, { top: "jacket", shirt: [.95, .95, .95], jacket: [.25, .35, .55] }],
    ["suit", "Costume trois pièces", 1200, { top: "jacket", shirt: [.95, .95, .97], jacket: [.1, .1, .14], pants: [.1, .1, .14] }], ["dress", "Robe de soirée", 900, { top: "dress", shirt: [.6, .05, .15], jacket: null }]],
  legs: [["jean", "Jean bleu", 60, { pants: [.2, .3, .5] }], ["black", "Pantalon noir", 70, { pants: [.07, .07, .08] }], ["chino", "Chino beige", 80, { pants: [.7, .62, .48] }], ["white", "Pantalon blanc", 90, { pants: [.92, .92, .9] }], ["cargo", "Cargo kaki", 75, { pants: [.35, .38, .25] }]],
  shoes: [["sn_w", "Baskets blanches", 90, { shoes: [.95, .95, .95] }], ["sn_k", "Baskets noires", 90, { shoes: [.06, .06, .06] }], ["sn_r", "Baskets rouges", 120, { shoes: [.8, .1, .1] }], ["derby", "Chaussures de ville", 250, { shoes: [.25, .15, .08] }], ["gold", "Baskets dorées", 1500, { shoes: [1, .78, .25] }]],
  acc: [["beanie", "Bonnet", 30, { beanie: [.2, .2, .25] }, "beanie"], ["chain", "Chaîne en or", 2500, { chain: true }, "chain"], ["watch", "Montre de luxe", 5000, { watch: true }, "watch"], ["cap2", "Casquette noire", 60, { hat: [.08, .08, .1] }, "hat"]]
};
function clothesMenu(cat) {
  const names = { tops: "HAUTS", legs: "PANTALONS", shoes: "CHAUSSURES", acc: "ACCESSOIRES" }, it = [];
  for (const [id, name, price, apply, tog] of CLOTHES[cat]) {
    const key = "c_" + id, own = GS.items[key];
    const wear = () => { if (tog && GS.look[tog]) { GS.look[tog] = tog === "hat" || tog === "beanie" ? null : false; toast(name + " enlevé"); } else { Object.assign(GS.look, apply); toast("Tu portes : " + name); } saveGame(); };
    it.push({ label: own ? name + " (à toi) — " + (tog ? "mettre / enlever" : "porter") : name + " — " + fmt(price), act: () => { if (own) wear(); else buy(price, () => { GS.items[key] = 1; wear(); }); clothesMenu(cat); MENU.sel = it.findIndex(i => i.label.startsWith(name)); } });
  }
  it.push({ label: "Fermer", act: closeMenu });
  openMenu("MODE & STYLE · " + names[cat], it);
}
function hairMenu() {
  const it = [];
  for (const [st, name] of [["short", "Coupe courte"], ["long", "Cheveux longs"], ["bun", "Chignon"], ["curly", "Bouclés"], ["bald", "Rasé"]]) it.push({ label: name + " — 25 $", act: () => buy(25, () => { GS.look.hairStyle = st; GS.look.long = st === "long"; }), keep: true });
  it.push({ label: "Couleur de cheveux suivante — 25 $", act: () => buy(25, () => { GS.look.hair = HAIRS[(HAIRS.findIndex(c => JSON.stringify(c) === JSON.stringify(GS.look.hair)) + 1) % HAIRS.length]; }), keep: true });
  it.push({ label: "Barbe : mettre / enlever — 15 $", act: () => buy(15, () => { GS.look.beard = !GS.look.beard; }), keep: true });
  it.push({ label: "Fermer", act: closeMenu });
  openMenu("SALON DE COIFFURE", it);
}
function burgerMenu() {
  openMenu("NEON BURGER", [
    { label: "Burger classique — 8 $", act: () => buy(8, () => { GS.energy = Math.max(GS.energy, 30); toast("Miam ! (+30 s d'énergie)"); }) },
    { label: "Menu XL — 15 $", act: () => buy(15, () => { GS.energy = Math.max(GS.energy, 120); toast("Menu XL : tu cours plus vite pendant 2 minutes"); }) },
    { label: "Milkshake — 5 $", act: () => buy(5, () => { GS.energy = Math.max(GS.energy, 20); toast("Slurp !"); }) },
    { label: "Fermer", act: closeMenu }]);
}
function wardrobeMenu() {
  const cyc = (arr, cur) => arr[(arr.findIndex(c => JSON.stringify(c) === JSON.stringify(cur)) + 1) % arr.length];
  openMenu("GARDE-ROBE", [
    { label: "Couleur du haut suivante", act: () => { GS.look.shirt = cyc(SHIRTS, GS.look.shirt); saveGame(); }, keep: true },
    { label: "Pantalon suivant", act: () => { GS.look.pants = cyc(PANTS, GS.look.pants); saveGame(); }, keep: true },
    { label: "Coiffure suivante", act: () => { const L = ["short", "long", "bun", "curly", "bald"]; GS.look.hairStyle = L[(L.indexOf(GS.look.hairStyle || "short") + 1) % L.length]; saveGame(); }, keep: true },
    { label: "Couleur de cheveux suivante", act: () => { GS.look.hair = cyc(HAIRS, GS.look.hair); saveGame(); }, keep: true },
    { label: "Barbe : oui / non", act: () => { GS.look.beard = !GS.look.beard; saveGame(); }, keep: true },
    { label: "Silhouette homme / femme", act: () => { GS.look.fem = !GS.look.fem; saveGame(); }, keep: true },
    { label: "Peau suivante", act: () => { GS.look.skin = cyc(SKINS, GS.look.skin); saveGame(); }, keep: true },
    { label: "Enlever les accessoires", act: () => { Object.assign(GS.look, { hat: null, beanie: null, cowboy: false, crown: false, glasses: false, chain: false, watch: false }); saveGame(); }, keep: true },
    { label: "Fermer", act: closeMenu }
  ]);
}
function statsMenu() {
  const s = GS.stats, km = (s.dist / 1000).toFixed(1), inc = dailyIncome();
  openMenu("FINANCES & STATISTIQUES", [
    { label: "Argent : " + fmt(GS.money) + "   ·   Niveau " + level() + " (" + GS.xp + " XP)" },
    { label: "Biens : " + ownedCount() + "   ·   Revenus : " + fmt(inc) + " par jour (8 h)" },
    ...WORLD.venues.filter(v => GS.owned[v.id]).map(v => ({ label: "   • " + v.name + " : +" + fmt(bizIncome(v)) + "/jour" })),
    { label: "Distance parcourue : " + km + " km   ·   Vitesse max : " + Math.round(s.maxKmh) + " km/h" },
    { label: "Puces néon : " + GS.chips.length + " / " + WORLD.chips.length + "   ·   Cascades : " + GS.stunts.length + " / " + WORLD.stuntsTotal },
    { label: "Livraisons : " + s.deliveries + "   ·   Clients taxi : " + s.fares + "   ·   Courses : " + s.races + " (" + s.wins + " victoires)" },
    { label: "Arrestations : " + s.arrests + "   ·   Passants renversés : " + s.knocked }, { label: "Fermer", act: closeMenu }
  ]);
}
function sleep() {
  fadeTo("ZZZ…", () => { const t0 = GS.tod; GS.tod = (GS.tod + 8) % 24; if ((t0 < 8 && t0 + 8 >= 8) || (t0 >= 8 && t0 + 8 >= 32)) payday(); GS.energy = 0; saveGame(); toast("Partie sauvegardée · il est " + clockStr()); }, 1.2);
}
function buyCar(type, paint) {
  if (GS.myCar && GS.myCar.type === type) { toast("Tu as déjà ce modèle"); return; }
  buy(VT[type].price, () => {
    GS.myCar = { type, paint: paint.slice(), neon: null, tune: 1, fly: false };
    spawnMyCar(WORLD.venues.find(v => v.kind === "dealer")); addXP(Math.round(VT[type].price / 50));
    toast(VT[type].name + " achetée ! Elle t'attend devant la concession.", "#7dff7a");
  });
}
function spawnMyCar(venue) {
  for (let i = VEHS.length - 1; i >= 0; i--) if (VEHS[i].mine && VEHS[i] !== PL.veh) VEHS.splice(i, 1);
  if (!GS.myCar) return;
  const c = GS.myCar, v = newVeh(c.type, venue.drivePt[0], venue.drivePt[1], venue.yaw + Math.PI / 2, { paint: c.paint, neon: c.neon, tune: c.tune, fly: c.fly, grip: c.grip || 1, mine: true });
  return v;
}
function carValue(v) { const base = v.T.price || (v.type === "bus" ? 6000 : v.type === "police" ? 5000 : 2500); return Math.round(v.mine ? base * .6 : base * .12); }
function sellCar(venue) {
  const v = PL.veh, val = carValue(v), stolen = !v.mine && v.type !== "interceptor";
  if (v.type === "interceptor") { toast("L'Interceptor NEON ne se vend pas !"); return; }
  leaveVehicleQuiet(); const i = VEHS.indexOf(v); if (i >= 0) VEHS.splice(i, 1);
  if (v.mine) GS.myCar = null;
  money(val); toast("Véhicule revendu : +" + fmt(val), "#7dff7a"); sfx("chime"); addXP(Math.round(val / 40));
  if (stolen && copNear(120)) addHeat(1, true);
  Object.assign(PL, { x: venue.drivePt[0], z: venue.drivePt[1] }); saveGame();
}
function garageMenu(venue) {
  const v = PL.veh, own = () => { GS.myCar = { type: v.type, paint: v.paint.slice(), neon: v.neon, tune: v.tune, fly: v.fly, grip: v.grip || 1 }; for (const o of VEHS) if (o.mine && o !== v) o.mine = false; v.mine = true; saveGame(); };
  const colors = [["Rouge", [.7, .05, .05]], ["Bleu nuit", [.06, .12, .4]], ["Noir mat", [.04, .04, .045]], ["Blanc perle", [.92, .92, .94]], ["Violet néon", [.45, .1, .75]], ["Jaune", [.95, .75, .1]], ["Vert", [.1, .5, .25]], ["Orange", [.95, .4, .05]]];
  const it = [{ label: "Réparer (" + (v.dmg > .05 ? Math.round(v.dmg * 400) + " $" : "gratuit") + ")", act: () => buy(Math.round(v.dmg > .05 ? v.dmg * 400 : 0), () => { v.dmg = 0; toast("Comme neuve !"); }), keep: true }];
  for (const [n, c] of colors) it.push({ label: "Peinture : " + n + " — 150 $", act: () => buy(150, () => { v.paint = c.slice(); own(); }), keep: true });
  it.push({ label: "Néons sous la caisse — 300 $", act: () => buy(300, () => { const opts = [[0, .9, 1], [1, .2, .85], [.2, 1, .4], [1, .7, .1]]; v.neon = opts[(opts.findIndex(o => v.neon && o[0] === v.neon[0] && o[1] === v.neon[1]) + 1) % 4]; own(); }), keep: true });
  if ((v.tune || 1) < 1.3) { const st = (v.tune || 1) < 1.15 ? 1 : 2, pr = st === 1 ? 800 : 2000; it.push({ label: "Moteur niveau " + st + " (+15 %) — " + fmt(pr), act: () => buy(pr, () => { v.tune = st === 1 ? 1.15 : 1.3; own(); toast("Moteur amélioré !"); }) }); }
  if (!v.grip || v.grip < 1.2) it.push({ label: "Suspension sport (meilleure tenue de route) — 1 500 $", act: () => buy(1500, () => { v.grip = 1.25; own(); toast("Ta voiture colle à la route !", "#7dff7a"); }) });
  if (v.type !== "interceptor") it.push({ label: "Revendre ce véhicule — " + fmt(carValue(v)) + (v.mine ? "" : " (volé : prix cassé)"), act: () => sellCar(venue) });
  if (venue && bizPrice(venue)) it.push({ label: GS.owned[venue.id] ? "Ce garage t'appartient (+" + fmt(bizIncome(venue)) + "/jour)" : "Racheter le garage — " + fmt(bizPrice(venue)), act: GS.owned[venue.id] ? null : () => bizMenu(venue) });
  it.push({ label: "Fermer", act: closeMenu });
  openMenu("GARAGE NEON · " + v.T.name, it);
}
function washMenu(venue) {
  const v = PL.veh;
  openMenu("LAVAGE EXPRESS", [
    { label: "Lavage complet — 25 $", act: () => buy(25, () => { v.dmg = Math.max(0, v.dmg - .15); G.flash = .4; toast("Ta voiture brille !"); }) },
    { label: GS.owned[venue.id] ? "Ce lavage t'appartient (+" + fmt(bizIncome(venue)) + "/jour)" : "Racheter le lavage — " + fmt(bizPrice(venue)), act: GS.owned[venue.id] ? null : () => bizMenu(venue) },
    { label: "Fermer", act: closeMenu }]);
}

/* ---------- missions ---------- */
let MIS = null;
const MARKERS = [];
function setupMarkers() {
  MARKERS.length = 0;
  const dep = WORLD.venues.find(v => v.kind === "depot"), tx = WORLD.venues.find(v => v.kind === "taxi");
  MARKERS.push({ kind: "delivery", x: dep.drivePt[0], z: dep.drivePt[1], label: "Livraisons", col: [1, .85, .2] });
  MARKERS.push({ kind: "taxi", x: tx.drivePt[0], z: tx.drivePt[1], label: "Taxi", col: [1, .85, .1] });
  const hv = WORLD.venues.find(v => v.kind === "hospital"); MARKERS.push({ kind: "ambu", x: hv.drivePt[0], z: hv.drivePt[1], label: "Ambulancier", col: [1, .25, .3] });
  WORLD.races.forEach((r, i) => MARKERS.push({ kind: "race", race: i, x: r.start[0], z: r.start[1], label: "Course : " + r.name, col: [.3, 1, .5] }));
}
function endMission(text, col) { if (MIS && MIS.racers) for (const r of MIS.racers) { r.ai = null; const i = VEHS.indexOf(r); if (i >= 0) VEHS.splice(i, 1); } if (MIS && MIS.fare && MIS.fare.mode !== "walk") { MIS.fare.mode = "back"; } if (MIS && MIS.patient && (MIS.patient.mode === "hurt" || MIS.patient.mode === "ride")) { MIS.patient.mode = "back"; MIS.patient.rot = 0; } if (MIS && MIS.veh) MIS.veh.siren = false; MIS = null; if (text) toast(text, col); }
function curbTarget(minD, maxD) {
  const p = playerPos();
  for (let t = 0; t < 200; t++) {
    const lot = WORLD.lots[(Math.random() * 16) | 0][(Math.random() * 16) | 0]; if (lot.type === 3) continue;
    const side = (Math.random() * 4) | 0, x = side === 0 ? lot.x0 + 50 : side === 1 ? lot.x0 + 94 : side === 2 ? lot.x0 + 50 : lot.x0 + 6, z = side === 0 ? lot.z0 + 6 : side === 1 ? lot.z0 + 50 : side === 2 ? lot.z0 + 94 : lot.z0 + 50;
    const d = Math.hypot(x - p[0], z - p[2]); if (d >= minD && d <= maxD && Math.abs(x) < 795 && Math.abs(z) < 795) return [x, z, d];
  }
  return [100, 300, 300];
}
function needVehicle(type, at) {
  if (PL.mode === "car" && (!type || PL.veh.type === type)) return PL.veh;
  if (PL.mode === "car") leaveVehicleQuiet();
  const v = newVeh(type, at[0], at[1], at[2] || 0); enterVehicle(v, true); return v;
}
function startMission(m) {
  if (MIS) { toast("Termine d'abord ta mission en cours"); return; }
  const venue = WORLD.venues.find(v => v.kind === (m.kind === "delivery" ? "depot" : "taxi"));
  if (m.kind === "delivery") { const v = needVehicle("van", [venue.drivePt[0], venue.drivePt[1], venue.yaw]); MIS = { kind: "delivery", veh: v, n: 0, hits: 0, off: 0 }; nextDelivery(); }
  else if (m.kind === "taxi") { const v = needVehicle("taxi", [venue.drivePt[0], venue.drivePt[1], venue.yaw]); MIS = { kind: "taxi", veh: v, fare: null, dest: null, hits: 0, off: 0 }; nextFare(); }
  else if (m.kind === "race") startRace(m.race);
  else if (m.kind === "ambu") startAmbulance();
  sfx("chime");
}
function nextDelivery() { const [x, z, d] = curbTarget(350, 1100); Object.assign(MIS, { tx: x, tz: z, timer: d / 11 + 25, hits: 0 }); bigMsg("LIVRAISON " + (MIS.n + 1)); }
function nextFare() {
  const p = playerPos(), c = NPCS.filter(n => n.mode === "walk" && Math.hypot(n.x - p[0], n.z - p[2]) > 120 && Math.hypot(n.x - p[0], n.z - p[2]) < 480);
  const n = c.length ? pickR(c) : NPCS.find(n => n.mode === "walk"); n.mode = "wait"; say(n, "Taxi !!", 4);
  Object.assign(MIS, { fare: n, dest: null, tx: n.x, tz: n.z, timer: 0, hits: 0 });
}
function onPlayerCrash(sp) { if (sp > 20 && !(PL.veh && PL.veh.T.tank)) hurt(Math.min(30, (sp - 20) * 1.1), "accident"); if (MIS && sp > 7) { MIS.hits++; if (MIS.kind === "taxi" && MIS.dest && Math.random() < .6) say(MIS.fare, pickR(["Doucement !!", "On va mourir !", "Je vais vomir…", "C'est un taxi ou des autos tamponneuses ?"]), 2.5); } }
function updateMission(dt) {
  if (!MIS) return;
  const p = playerPos(), sp = playerSpeed();
  if (MIS.kind !== "race") {
    if (PL.mode !== "car" || PL.veh !== MIS.veh) { MIS.off += dt; G.missionText = "Remonte dans ton véhicule (" + Math.ceil(15 - MIS.off) + " s)"; if (MIS.off > 15) endMission("Mission abandonnée", "#ff5a6a"); return; }
    MIS.off = 0;
  }
  const dist = Math.hypot((MIS.tx || 0) - p[0], (MIS.tz || 0) - p[2]);
  if (MIS.kind === "delivery") {
    MIS.timer -= dt;
    G.missionText = "Livre le colis au point jaune · " + Math.round(dist) + " m · " + Math.max(0, Math.ceil(MIS.timer)) + " s" + (MIS.hits ? " · colis abîmé ×" + MIS.hits : "");
    if (MIS.timer <= 0) { endMission("Trop tard ! Le client a annulé.", "#ff5a6a"); return; }
    if (dist < 8 && sp < 6) {
      const pay = Math.max(30, Math.round((120 + MIS.timer * 3) * Math.pow(.85, MIS.hits))) + MIS.n * 20;
      MIS.n++; GS.stats.deliveries++; reward("Livraison réussie !", Math.round(pay * payMul())); nextDelivery();
    }
  } else if (MIS.kind === "taxi") {
    const f = MIS.fare;
    if (!MIS.dest) {
      G.missionText = "Va chercher le client (point bleu) · " + Math.round(dist) + " m";
      if (dist < 9 && sp < 3) { f.mode = "ride"; const [x, z, d] = curbTarget(300, 1200); Object.assign(MIS, { dest: [x, z], tx: x, tz: z, d0: d, timer: d / 12 + 30, hits: 0 }); say(f, "", 0);
        toast(pickR(["Bonjour ! À l'adresse indiquée s'il vous plaît.", "Vite, je suis en retard !", "Salut ! Tranquille, j'ai le temps.", "Suivez cette… non je rigole. Allez-y !"])); sfx("click"); }
    } else {
      MIS.timer -= dt;
      G.missionText = "Dépose le client · " + Math.round(dist) + " m · " + (MIS.timer > 0 ? "pourboire si < " + Math.ceil(MIS.timer) + " s" : "pas de pourboire");
      if (dist < 9 && sp < 4) {
        const tip = MIS.timer > 0 ? Math.round(20 + MIS.timer) : 0, pay = Math.max(10, Math.round(25 + MIS.d0 * .06 + tip - MIS.hits * 6));
        const lot = lotOf(MIS.tx, MIS.tz); if (lot) { f.i = lot.i; f.j = lot.j; } f.x = MIS.tx; f.z = MIS.tz; f.mode = "back";
        GS.stats.fares++; reward("Course de taxi terminée" + (tip ? " (pourboire " + tip + " $)" : ""), Math.round(pay * payMul())); nextFare();
      }
    }
  } else if (MIS.kind === "ambu") updateAmbulance(dt, dist, sp);
  else if (MIS.kind === "race") updateRace(dt);
}

/* ---------- courses ---------- */
function startRace(idx) {
  if (PL.mode !== "car" || PL.veh.T.mass > 2) { toast("Il te faut une voiture pour la course"); return; }
  const R = WORLD.races[idx], v = PL.veh, [sx, sz, syaw] = R.start, fx = Math.sin(syaw), fz = -Math.cos(syaw), rx = Math.cos(syaw), rz = Math.sin(syaw);
  Object.assign(v, { x: sx, z: sz, y: 0, yaw: syaw, vx: 0, vz: 0, vy: 0, yawRate: 0, steer: 0 });
  MIS = { kind: "race", idx, R, cps: R.cps.map(([k, l]) => [LN(k), LN(l)]), pcp: 0, t: -3.5, racers: [], done: [], last: 4, time: 0 };
  ["sport", "super", "sport"].forEach((type, i) => {
    const off = [4.8, -2.4, 4.8][i], back = [0, 9, 9][i], r = newVeh(type, sx + rx * off - fx * back, sz + rz * off - fz * back, syaw, { driver: randLook() });
    r.ai = { mode: "race", cp: 0, skill: [.86, .93, .8][i], off: (i - 1) * 3, wreck: 0, stuck: 0 }; MIS.racers.push(r);
  });
  bigMsg(R.name.toUpperCase());
}
function raceControl(v, dt) {
  const ai = v.ai;
  if (!MIS || MIS.kind !== "race" || MIS.t < 0 || ai.cp >= MIS.cps.length) { const vf = v.vx * Math.sin(v.yaw) - v.vz * Math.cos(v.yaw); return { thr: vf > .5 ? -1 : 0, steer: 0 }; }
  const pp = playerPos();
  if (ai.cp < MIS.pcp - 1 && Math.hypot(v.x - pp[0], v.z - pp[2]) > 160 && ai.cp > 0) {   // pilote coincé loin derrière : il « rattrape » hors de vue
    const a0 = MIS.cps[ai.cp - 1], a1 = MIS.cps[ai.cp]; Object.assign(v, { x: a1[0], z: a1[1], y: 0, vx: 0, vz: 0, yaw: yawTo(a1[0] - a0[0], a1[1] - a0[1]) }); ai.cp++;
  }
  const c = MIS.cps[ai.cp], prev = ai.cp ? MIS.cps[ai.cp - 1] : [v.x, v.z], dx = c[0] - prev[0], dz = c[1] - prev[1], dl = Math.hypot(dx, dz) || 1;
  const tx = c[0] + (-dz / dl) * ai.off, tz = c[1] + (dx / dl) * ai.off, dist = Math.hypot(tx - v.x, tz - v.z);
  if (dist < 16) { ai.cp++; if (ai.cp >= MIS.cps.length) MIS.done.push(v); }
  const steer = clamp(angDiff(yawTo(tx - v.x, tz - v.z), v.yaw) * 2.4, -1, 1);
  let tgt = v.T.maxV * ai.skill * (ai.cp < MIS.pcp ? 1.18 : 1);
  const nx = MIS.cps[ai.cp + 1]; if (nx) { const ax = c[0] - prev[0], az = c[1] - prev[1], bx = nx[0] - c[0], bz = nx[1] - c[1]; if ((ax * bx + az * bz) / ((Math.hypot(ax, az) || 1) * (Math.hypot(bx, bz) || 1)) < .5 && dist < 70) tgt = Math.min(tgt, 10.5); }
  const vf = v.vx * Math.sin(v.yaw) - v.vz * Math.cos(v.yaw);
  if (ai.wreck > 0) { ai.wreck -= dt; return { thr: 0, steer: 0 }; }
  if (ai.cp >= MIS.cps.length) return { thr: 0, steer: 0 };
  if (Math.abs(vf) < 1) ai.stuck += dt; else ai.stuck = Math.max(0, ai.stuck - dt);
  if (ai.stuck > 1.5) { ai.back = 1.1; ai.stuck = 0; }
  if (ai.back > 0) { ai.back -= dt; return { thr: -1, steer: -steer }; }
  return { thr: clamp((tgt - vf) * .5, -1, 1), steer };
}
function updateRace(dt) {
  MIS.t += dt;
  if (MIS.t < 0) { const s = Math.ceil(-MIS.t); if (s !== MIS.last && s <= 3) { MIS.last = s; bigMsg(String(s)); sfx("click"); } G.missionText = "Prépare-toi…"; return; }
  if (MIS.last > 0) { MIS.last = 0; bigMsg("GO !"); sfx("turbo"); }
  MIS.time += dt;
  if (PL.mode !== "car") { endMission("Course abandonnée", "#ff5a6a"); return; }
  const p = playerPos(), c = MIS.cps[MIS.pcp], d = Math.hypot(c[0] - p[0], c[1] - p[2]);
  if (d < 16) { MIS.pcp++; sfx("pop"); if (MIS.pcp >= MIS.cps.length) { finishRace(); return; } }
  if (d > 700) { endMission("Course abandonnée (trop loin du parcours)", "#ff5a6a"); return; }
  let pos = 1 + MIS.done.length; const pd = d;
  for (const r of MIS.racers) if (MIS.done.indexOf(r) < 0 && (r.ai.cp > MIS.pcp || (r.ai.cp === MIS.pcp && Math.hypot(c[0] - r.x, c[1] - r.z) < pd))) pos++;
  MIS.pos = pos;
  G.missionText = MIS.R.name + " · position " + pos + "/4 · point " + (MIS.pcp + 1) + "/" + MIS.cps.length + " · " + timeStr(MIS.time);
}
function finishRace() {
  const pos = 1 + MIS.done.length, R = MIS.R, prize = R.prize[pos - 1] || 0, best = GS.raceBest[R.name];
  GS.stats.races++; if (pos === 1) GS.stats.wins++;
  if (!best || MIS.time < best) GS.raceBest[R.name] = MIS.time;
  bigMsg(pos === 1 ? "VICTOIRE !" : pos + (pos === 1 ? "er" : "e")); if (pos === 1) { const p = playerPos(); G.fwQueue = 5; G.fwAt = [p[0], p[2]]; }
  reward(R.name + " : " + pos + (pos === 1 ? "er" : "e") + " en " + timeStr(MIS.time), Math.round(prize * payMul()));
  endMission(null);
}
const timeStr = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0") + "." + Math.floor((t % 1) * 10);

/* ---------- puces, cascades, radars ---------- */
function updateCollect(dt) {
  const p = playerPos();
  WORLD.chips.forEach((c, i) => {
    if (c.w !== G.world || GS.chips.indexOf(i) >= 0) return;
    if (Math.abs(c.x - p[0]) < 3.2 && Math.abs(c.z - p[2]) < 3.2 && Math.abs(c.y - (p[1] + 1)) < 3.2) {
      GS.chips.push(i); sfx("pop"); sfx("chime");
      reward("Puce néon " + GS.chips.length + "/" + WORLD.chips.length, 50);
      if (GS.chips.length === WORLD.chips.length) reward("TOUTES les puces néon trouvées !", 5000, "allchips");
    }
  });
  if (PL.mode !== "car" || G.world !== "real") return;
  const v = PL.veh;
  if (v.leftRamp && !v.onGround && !G.stunt) { G.stunt = { ramp: v.leftRamp, x: v.x, z: v.z, t: 0 }; v.leftRamp = null; }
  if (G.stunt) {
    G.stunt.t += dt;
    if (v.onGround || v.inWater) {
      const s = G.stunt, d = Math.round(Math.hypot(v.x - s.x, v.z - s.z)), idx = WORLD.ramps.indexOf(s.ramp); G.stunt = null;
      if (s.t > .7 && d > 12 && idx > 0) {
        GS.stats.stunts++; const pay = d * 2;
        if (GS.stunts.indexOf(idx) < 0) { GS.stunts.push(idx); reward("CASCADE " + GS.stunts.length + "/" + WORLD.stuntsTotal + " · " + d + " m", pay + 200); }
        else { money(pay); toast("Cascade · " + d + " m  +" + pay + " $", "#7dff7a"); }
        bigMsg(d + " m");
      }
    }
  }
  const sp = playerSpeed();
  for (const rd of WORLD.radars) {
    if (Math.hypot(rd.x - v.x, rd.z - v.z) > 12) { rd.armed = true; continue; }
    if (!rd.armed) continue; rd.armed = false;
    const kmh = Math.round(sp * 3.6); G.flash = .6;
    if (kmh < 100) { toast("Radar " + rd.name + " : " + kmh + " km/h (trop lent !)"); continue; }
    const best = GS.radarBest[rd.name] || 0;
    if (kmh > best) { GS.radarBest[rd.name] = kmh; reward("Radar " + rd.name + " : " + kmh + " km/h · nouveau record !", 50 + Math.round((kmh - best) / 2)); }
    else toast("Radar " + rd.name + " : " + kmh + " km/h (record " + best + ")");
  }
}

/* ---------- feux d'artifice ---------- */
const FW = [];
function updateFireworks(dt) {
  if (G.fwQueue > 0 && G.world === "real") { G.fwT = (G.fwT || 0) - dt; if (G.fwT <= 0) { G.fwT = .45; G.fwQueue--; FW.push({ x: G.fwAt[0] + rnd(-30, 30), y: 2, z: G.fwAt[1] + rnd(-30, 30), vx: rnd(-3, 3), vy: rnd(38, 50), vz: rnd(-3, 3), life: rnd(1.4, 1.9), col: pickR([[1, .2, .85], [0, .9, 1], [1, .85, .2], [.3, 1, .4], [1, .3, .2]]), rocket: true }); tone("sine", 300, 900, .9, .12); } }
  for (let i = FW.length - 1; i >= 0; i--) {
    const f = FW[i]; f.life -= dt; f.vy -= (f.rocket ? 4 : 6) * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
    if (f.life <= 0) { if (f.rocket) { sfx("firework"); for (let k = 0; k < 40; k++) { const a = Math.random() * 6.28, b = Math.acos(rnd(-1, 1)), s = rnd(14, 22); FW.push({ x: f.x, y: f.y, z: f.z, vx: Math.sin(b) * Math.cos(a) * s, vy: Math.cos(b) * s, vz: Math.sin(b) * Math.sin(a) * s, life: rnd(1.2, 2), col: f.col }); } } FW.splice(i, 1); continue; }
    if (G.world === "real") pBox(f.x, f.y, f.z, 0, .5, .5, .5, f.col[0], f.col[1], f.col[2], 3 * Math.min(1, f.life));
  }
}

/* ---------- radio (musique générée) ---------- */
const RADIO = { st: 1, names: ["Radio coupée", "NEON FM · synthwave", "CHILL WAVE · détente", "CLUB 47 · house"], next: 0, step: 0, out: null, cur: 0 };
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function rNote(type, m, t, dur, vol, cut) {
  const a = AC, o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = mtof(m);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  if (cut) { const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cut; o.connect(f).connect(g); } else o.connect(g);
  g.connect(RADIO.out); o.start(t); o.stop(t + dur + .05);
}
function rDrum(kind, t, vol = 1) {
  const a = AC, g = a.createGain(); g.connect(RADIO.out);
  if (kind === "k") { const o = a.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + .18); g.gain.setValueAtTime(.9 * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .28); o.connect(g); o.start(t); o.stop(t + .3); return; }
  const s = a.createBufferSource(), f = a.createBiquadFilter(); s.buffer = noiseBuf; f.type = kind === "h" ? "highpass" : "bandpass"; f.frequency.value = kind === "h" ? 8000 : 1700;
  const dur = kind === "h" ? .045 : kind === "o" ? .18 : .16; g.gain.setValueAtTime((kind === "h" ? .18 : kind === "o" ? .14 : .4) * vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f).connect(g); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
const CHORDS = { 1: [[57, 0, 3, 7], [53, 0, 4, 7], [48, 0, 4, 7], [55, 0, 4, 7]], 2: [[53, 0, 4, 7, 11], [52, 0, 3, 7, 10], [50, 0, 3, 7, 10], [48, 0, 4, 7, 11]], 3: [[50, 0, 3, 7], [50, 0, 3, 7], [46, 0, 4, 7], [48, 0, 4, 7]] };
function radioStep(st, step, t, d) {
  const bar = Math.floor(step / 16) % 4, s = step % 16, ch = CHORDS[st][bar], root = ch[0];
  if (st === 1) {
    if (s % 2 === 0) rNote("sawtooth", root - 12, t, d * 1.8, .22, 700);
    rNote("square", root + 12 + ch[1 + (s % 3)] + (s % 8 >= 6 ? 12 : 0), t, d * .9, .06, 2400);
    if (s === 0) for (let k = 1; k < ch.length; k++) rNote("triangle", root + ch[k], t, d * 16, .05);
    if (s % 4 === 0) rDrum("k", t); if (s === 4 || s === 12) rDrum("s", t); if (s % 2 === 1) rDrum("h", t);
  } else if (st === 2) {
    if (s === 0) for (let k = 1; k < ch.length; k++) rNote("sine", root + ch[k], t, d * 16, .06);
    if (s % 4 === 2 && Math.random() < .55) rNote("sine", root + 12 + [0, 2, 4, 7, 9, 12][(Math.random() * 6) | 0], t, d * 3, .07);
    if (s === 0 || s === 10) rDrum("k", t, .6); if (s === 8) rDrum("s", t, .45); if (s % 4 === 2) rDrum("h", t, .6);
    if (s % 8 === 0) rNote("sine", root - 12, t, d * 6, .16);
  } else {
    if (s % 4 === 0) rDrum("k", t); if (s % 4 === 2) rDrum("o", t); if (s === 4 || s === 12) rDrum("s", t, .8); if (s % 2 === 1) rDrum("h", t, .7);
    if (s % 4 === 2) rNote("sawtooth", root - 12, t, d * 1.5, .2, 500);
    if (s === 6 || s === 14) for (let k = 1; k < ch.length; k++) rNote("square", root + 12 + ch[k], t, d * 1.2, .04, 1800);
  }
}
function radioTick() {
  const club = G.world === "inside" && INT && INT.kind === "club", want = club ? 3 : PL.mode === "car" && G.world !== "sim" ? RADIO.st : 0, vol = volume();
  const a = want && vol > 0 ? audioCtx() : AC; if (!a) return;
  if (!RADIO.out) { RADIO.out = a.createGain(); RADIO.out.gain.value = 0; RADIO.out.connect(a.destination); }
  RADIO.out.gain.setTargetAtTime(want ? vol * (club ? .9 : .55) : 0, a.currentTime, .3);
  if (!want) { RADIO.cur = 0; return; }
  if (want !== RADIO.cur) { RADIO.cur = want; RADIO.step = 0; RADIO.next = a.currentTime + .1; }
  const d = 60 / [0, 100, 78, 124][want] / 4;
  if (RADIO.next < a.currentTime) RADIO.next = a.currentTime + .05;
  while (RADIO.next < a.currentTime + .25) { radioStep(want, RADIO.step, RADIO.next, d); RADIO.next += d; RADIO.step++; }
}
// sirène de police
let SIREN = null;
function sirenTick() {
  const p = playerPos(); let dmin = 1e9; for (const v of VEHS) if (v.siren && v.world === G.world) dmin = Math.min(dmin, Math.hypot(v.x - p[0], v.z - p[2]));
  const vol = G.world === "real" && dmin < 250 ? volume() * .12 * (1 - dmin / 250) : 0;
  if (!SIREN && vol > 0) { const a = audioCtx(); if (!a) return; const o = a.createOscillator(), l = a.createOscillator(), lg = a.createGain(), g = a.createGain(); o.type = "square"; o.frequency.value = 760; l.frequency.value = .9; lg.gain.value = 180; l.connect(lg).connect(o.frequency); const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 1800; o.connect(f).connect(g).connect(a.destination); g.gain.value = 0; o.start(); l.start(); SIREN = { o, l, g }; }
  if (SIREN) SIREN.g.gain.setTargetAtTime(vol, AC.currentTime, .2);
}
function stopSounds() { if (RADIO.out) RADIO.out.gain.setTargetAtTime(0, AC.currentTime, .1); RADIO.cur = 0; if (SIREN) { const s = SIREN; SIREN = null; s.g.gain.setTargetAtTime(0, AC.currentTime, .1); setTimeout(() => { try { s.o.stop(); s.l.stop(); } catch (e) { } }, 400); } }
