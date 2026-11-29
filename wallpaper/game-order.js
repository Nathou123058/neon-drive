"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · la prison, les renforts spéciaux, la rue
   - À partir de 3 étoiles, une arrestation = la prison (pas d'amende).
     Quatre façons de s'évader, différentes à chaque fois, toutes
     difficiles : gardes en ronde, caméras, portes de cellules, peine
     qui s'allonge si on se fait prendre.
   - Renforts : quads de police armés (2★), plongeurs armés (3★, dans
     l'eau), SWAT qui sautent en parachute des toits, hélicos qui
     déposent 5 agents, SWAT bélier à barbelés (4★), jeeps lance-flammes,
     blindés à mitrailleuse (5★), hélicos de combat contre les avions
     volés.
   - La rue : gangs qui frappent si on les embête, voyous racketteurs,
     boss braqueur blindé (récompense), civils avec taser ou lacrymo,
     police qui entre dans les bâtiments, lampadaires / feux / bouches
     d'incendie qui tombent quand on les percute.
   ===================================================================== */
UNIFORM.diver = { shirt: [.05, .05, .06], pants: [.05, .05, .06], jacket: [.05, .06, .08], beanie: [.04, .04, .05], shoes: [.05, .05, .06], top: "jacket", gun: "pistol" };
UNIFORM.boss = { shirt: [.15, .15, .16], pants: [.12, .12, .13], jacket: [.25, .26, .28], beanie: [.2, .2, .22], shoes: [.06, .06, .06], top: "jacket", gun: "rifle" };
UNIFORM.gang = { shirt: [.9, .9, .9], pants: [.12, .14, .3], jacket: [.15, .3, .7], beanie: [.15, .3, .7], shoes: [.9, .9, .9], top: "hoodie", gun: "fist" };
UNIT_STATS.diver = { hp: 90, rate: 1.6, hit: .28, dmg: 10, range: 30 };
UNIT_STATS.boss = { hp: 1100, rate: .22, hit: .3, dmg: 11, range: 48 };
UNIT_STATS.gang = { hp: 100, rate: 1, hit: .3, dmg: 8, range: 30 };

/* ---------- petites aides ---------- */
// la ligne droite entre deux points traverse-t-elle un bâtiment ?
function clearLine(x0, z0, x1, z1) {
  for (let k = 1; k < 5; k++) { const x = x0 + (x1 - x0) * k / 5, z = z0 + (z1 - z0) * k / 5; let hit = false;
    forBoxes(x, z, (bx, bz, bw, bd, bh) => { if (!hit && bh > 1.5 && Math.abs(x - bx) < bw / 2 + 1 && Math.abs(z - bz) < bd / 2 + 1) hit = true; }); if (hit) return false; }
  return true;
}
// une unité à pied contourne les murs au lieu de foncer dedans
function unitAvoid(u, ty, sp, dt, ins) {
  if (sp <= 0 || u.y) return ty;
  const px = u.x + Math.sin(ty) * 1.5, pz = u.z - Math.cos(ty) * 1.5; let blk = false;
  if (ins) { if (INT) { if (Math.abs(px) > INT.w / 2 - .5 || Math.abs(pz) > INT.d / 2 - .5) blk = true; for (const b of INT.boxes) if (!blk && Math.abs(px - b.x) < b.w / 2 + .35 && Math.abs(pz - b.z) < b.d / 2 + .35) blk = true; } }
  else forBoxes(px, pz, (bx, bz, bw, bd, bh) => { if (!blk && bh > .8 && Math.abs(px - bx) < bw / 2 + .4 && Math.abs(pz - bz) < bd / 2 + .4) blk = true; });
  if (blk) { if (!u.detour) u.detour = Math.random() < .5 ? 1 : -1; u.detT = 1.1; return ty + u.detour * 1.45; }
  if ((u.detT = (u.detT || 0) - dt) > 0) return ty + u.detour * .6;
  u.detour = 0; return ty;
}
// coup de matraque / de poing d'une unité au corps à corps
function meleeHit(u) {
  u.aimT = .3; tone("sine", 160, 60, .1, .6);
  const d = Math.hypot(PL.x - u.x, PL.z - u.z);
  if (PL.mode === "foot" && d < 1.9) { hurt(u.kind === "guard" ? 6 : u.kind === "gang" ? 5 : 8, u.kind === "guard" ? "coup de matraque" : "bagarre"); G.shake = Math.max(G.shake, .35); if (Math.random() < .2) { PL.down = 1; PL.rot = 0; } }
  else if (PL.mode === "car" && PL.veh) PL.veh.dmg = Math.min(1, PL.veh.dmg + .01);
}

/* =====================================================================
   LA PRISON
   ===================================================================== */
const JAIL_WAYS = ["vent", "card", "laundry", "tunnel"];
const JAIL_TXT = {
  vent: ["Vole un tournevis à l'atelier (zone interdite, à l'ouest)", "Dévisse la grille d'aération de ta cellule (ne te fais pas voir)", "Rampe dans le conduit"],
  card: ["Assomme le gardien du bureau (à l'est) — à mains nues", "Prends sa carte magnétique", "Ouvre la porte de sécurité (au bout du couloir est)"],
  laundry: ["Vole une tenue de la blanchisserie (sud-est)", "Attends le camion de la blanchisserie (toutes les 45 s)", "Cache-toi dans un chariot pendant que le camion est là"],
  tunnel: ["Vole une cuillère à la cantine (pendant la promenade)", "Creuse derrière l'affiche de ta cellule (3 fois, cellules fermées)", "Rampe dans ton tunnel"]
};
function jail(w) {
  GS.bustT = 0; setWanted(0); endMission(null); GS.stats.jail = (GS.stats.jail || 0) + 1;
  armsInit();
  GS.jail = { way: JAIL_WAYS[(GS.stats.jail - 1) % JAIL_WAYS.length], step: 0, left: 120 + w * 60, caught: 0, prog: 0, items: {}, arms: GS.arms, cur: GS.cur };
  GS.arms = { fist: 1 }; GS.cur = "fist";
  fadeTo("EN PRISON !", () => { jailEnter(); toast("Arrêté avec " + w + " étoiles : direction le pénitencier. Tes armes sont confisquées.", "#ff5a6a"); }, 1.2);
}
function jailVenue() { const pv = WORLD.venues.find(v => v.id === "police3") || WORLD.venues.find(v => v.kind === "police"); return { id: "prison", kind: "prison", name: "Pénitencier de Port-Corail", lot: pv.lot, door: pv.door, nx: pv.nx, nz: pv.nz, yaw: pv.yaw, col: [1, .3, .3] }; }
function jailEnter() {
  if (PL.mode === "car") leaveVehicleQuiet();
  if (QUEST && typeof questFail === "function") questFail("tu es en prison");
  INT = buildInterior(jailVenue()); G.world = "inside"; MENU = null; ROB = null;
  Object.assign(PL, { x: -16, y: 0, z: -11.5, yaw: Math.PI, vx: 0, vz: 0, vy: 0, down: 0, para: false, dance: false, swim: false, mode: "foot", veh: null }); CAMS.pos = null;
  const J = GS.jail; bigMsg("ÉVASION : " + { vent: "LE CONDUIT", card: "LA CARTE MAGNÉTIQUE", laundry: "LA BLANCHISSERIE", tunnel: "LE TUNNEL" }[J.way]);
}
function jailCaught(why) {
  const J = GS.jail; if (!J || !INT || INT.kind !== "prison") return;
  J.caught++; J.left += 60; J.step = 0; J.prog = 0; J.items = {}; G.jailAct = 0; sfx("angry");
  for (const u of UNITS) if (u.world === "inside") { u.mode = u.homeMode || "route"; if (u.post) { u.x = u.post[0]; u.z = u.post[1]; } }
  Object.assign(PL, { x: -16, z: -11.5, yaw: Math.PI, vx: 0, vz: 0, down: 1 }); GS.hp = Math.max(GS.hp, 40);
  bigMsg("PRIS !"); toast((why || "Un gardien t'a vu") + " : retour en cellule, +60 s de peine, et tout est à refaire.", "#ff5a6a");
}
function jailFree(escaped) {
  const J = GS.jail; if (!J) return;
  GS.arms = J.arms || { fist: 1 }; GS.cur = J.cur || "fist"; GS.jail = null; clearInsideUnits();
  const v = INT ? INT.venue : jailVenue(); INT = null; MENU = null; G.world = "real"; CAMS.pos = null;
  Object.assign(PL, { x: v.door[0] + v.nx * 4, z: v.door[1] + v.nz * 4, y: 0, yaw: v.yaw, vx: 0, vz: 0, vy: 0, down: 0 });
  if (escaped) { setWanted(2); bigMsg("ÉVADÉ !"); toast("Tu t'es évadé ! Sème la police. Tes armes t'attendaient dans une cachette.", "#7dff7a"); addXP(400); GS.stats.escapes = (GS.stats.escapes || 0) + 1; }
  else { bigMsg("LIBÉRÉ"); toast("Tu as purgé ta peine. Sois sage…"); }
  saveGame();
}
const jailPhase = () => (G.t % 60) < 40 ? "closed" : "yard";            // 40 s cellules fermées, 20 s de promenade
function buildPrison(I, v, room, box, deco, npc, lamps) {
  room(40, 28, 5, [.42, .43, .44], [.62, .63, .62], [.55, .56, .57], 0);
  lamps([-12, 0, 12], [-6, 6], 5);
  // les cellules (mur nord) : barreaux, et une porte qui ne s'ouvre qu'à la promenade
  for (let c = 0; c < 6; c++) { const cx = -16 + c * 4.4;
    box(cx - 2.2, -11.5, .3, 5, 5, [.5, .5, .52]); box(cx - .9, -9, 1.4, .25, 5, [.25, .25, .27], 0, true);
    box(cx + 1.5, -9, .8, .25, 5, [.25, .25, .27], 0, true); box(cx, -13.4, 1.6, .7, .5, [.4, .32, .25]);
    deco(() => { for (let k = 0; k < 6; k++) pCyl([cx - .4 + k * .25 - .5, 0, -9], [cx - .4 + k * .25 - .5, 5, -9], .06, [.3, .3, .32]); pBox(cx, 1.2, -13.6, 0, 1, .7, .05, .95, .95, .9); });
  }
  box(-16 + 6 * 4.4 - 2.2, -11.5, .3, 5, 5, [.5, .5, .52]);
  I.jailDoor = { x: -16 + .3, z: -9, w: 1, d: .3 }; I.boxes.push(I.jailDoor);
  deco(() => { const open = jailPhase() === "yard"; I.jailDoor.x = open ? 999 : -15.7; if (!open) for (let k = 0; k < 4; k++) pCyl([-16.1 + k * .25, 0, -9], [-16.1 + k * .25, 5, -9], .06, [.35, .2, .2]); pBox(-16, 4.6, -8.8, 0, .4, .2, .1, open ? .2 : 1, open ? 1 : .2, .2, 2); });
  // zones : atelier (ouest), bureau des gardiens (nord-est), blanchisserie (sud-est), cantine (centre-sud)
  box(-17, 6, 5, 1.2, 1, [.45, .35, .25]); box(-12, 10, 1.2, 4, 1, [.45, .35, .25]);
  box(16, -8, 4, 1.2, 1, [.3, .3, .34]); box(19.5, -11, .6, 5, 2.2, [.25, .28, .3]);
  for (const [x, z] of [[14, 8], [17, 8], [14, 11]]) box(x, z, 1.4, 1.4, 1, [.85, .85, .88]);
  for (const x of [-4, 0, 4]) for (const z of [6, 10]) box(x, z, 2.6, 1, .8, [.6, .6, .6]);
  deco(() => {
    pBox(-14.5, 2.6, 13.9, 0, 5, .6, .05, .9, .3, .2, .3); pBox(15.5, 2.6, -13.9, 0, 6, .6, .05, .2, .5, .9, .3); pBox(15.5, 2.6, 13.9, 0, 6, .6, .05, .9, .9, .9, .3);
    pBox(19.9, 1.3, 0, 0, .1, 2.6, 2.2, .3, .32, .35); pBox(19.85, 1.6, -1.4, 0, .05, .3, .2, .2, .9, .3, 1);       // porte de sécurité
    pBox(0, .02, 0, 0, 40, .02, 2.6, .9, .85, .2, .2);                                                     // ligne jaune : zone interdite au-delà
    const truck = jailTruck(); if (truck) { pBox(19.6, 1.3, 9.5, 0, .2, 2.6, 3, .9, .9, .92, .4); pBox(19.4, 2.4, 9.5, 0, .05, .4, 2, 1, .6, .1, 1.6); }
    for (const c of JAIL_CAMS) { const a = c.a + Math.sin(G.t * .6 + c.x) * c.sweep; pBox(c.x, 4.4, c.z, a, .35, .25, .5, .15, .15, .17); pBox(c.x + Math.sin(a) * .26, 4.38, c.z - Math.cos(a) * .26, a, .08, .08, .05, 1, .1, .1, Math.floor(G.t * 2) % 2 ? 3 : .3);
      pSph(c.x + Math.sin(a) * 5, .03, c.z - Math.cos(a) * 5, 0, 2.2, .02, 2.2, [1, .3, .3], .25); }
  });
  for (let k = 0; k < 6; k++) npc(-4 + (k % 3) * 4, 6 + (k > 2 ? 4 : 0) - .9, 0, "sit");
  // les gardiens : rondes, un au bureau
  const routes = [[[-18, -6], [10, -6], [10, -2], [-18, -2]], [[-18, 3], [8, 3], [8, 12], [-18, 12]], [[12, -2], [18, -2], [18, 12], [12, 12]], [[-6, -6], [-6, 12], [6, 12], [6, -6]], [[-19, -5], [-19, 12], [-9, 12], [-9, -5]]];
  for (const rt of routes) { const u = newUnit("guard", rt[0][0], rt[0][1], "route"); Object.assign(u, { world: "inside", home: true, homeMode: "route", route: rt, ri: 1, gun: "bat" }); u.look.shirt = [.25, .32, .45]; }
  const boss = newUnit("guard", 16, -9.5, "idle"); Object.assign(boss, { world: "inside", home: true, homeMode: "idle", gun: "bat", office: true, hp: 160 }); boss.look.shirt = [.25, .32, .45];
  const J = GS.jail || { way: "vent", step: 0 }, st = (x, z, label, act) => I.stations.push({ x, z, label, act });
  st(-16, -12.6, () => "Peine restante : " + Math.ceil((GS.jail || { left: 0 }).left) + " s · purger tout de suite (−15 % de ton argent)", () => openMenu("PURGER TA PEINE ?", [{ label: "Sortir tout de suite contre 15 % de ton argent (" + fmt(Math.round(GS.money * .15)) + ")", act: () => { money(-Math.round(GS.money * .15)); jailFree(false); } }, { label: "Non, je m'évade !", act: closeMenu }]));
  if (J.way === "vent") { st(-17, 7, () => GS.jail && GS.jail.items.tool ? "Tournevis volé" : "Voler le tournevis", () => jailTake("tool", 0, "Tournevis en poche ! Retourne dans ta cellule.")); st(-15, -13.2, () => jailHoldLabel("Dévisser la grille d'aération", 1), () => jailHold(1)); st(-17.5, -12.8, () => GS.jail && GS.jail.step >= 2 ? "Ramper dans le conduit" : "Grille d'aération", () => jailExit(2)); }
  if (J.way === "card") { st(18, 1.2, () => GS.jail && GS.jail.items.card ? "Ouvrir la porte de sécurité" : "Porte de sécurité (carte nécessaire)", () => { if (GS.jail.items.card) jailExit(2); else toast("Il te faut la carte du gardien du bureau"); }); }
  if (J.way === "laundry") { st(15.5, 8, () => GS.jail && GS.jail.items.suit ? "Tenue de blanchisserie (tu la portes)" : "Voler une tenue", () => { if (jailTake("suit", 0, "Tu portes la tenue : de loin, les gardiens te prennent pour un employé.")) GS.jail.step = 1; }); st(18.5, 9.5, () => jailTruck() ? "Se cacher dans un chariot !" : "Quai du camion (il revient toutes les 45 s)", () => { if (!GS.jail.items.suit) toast("Sans la tenue, on te repère tout de suite"); else if (!jailTruck()) toast("Le camion n'est pas là"); else jailExit(1); }); }
  if (J.way === "tunnel") { st(0, 7.5, () => GS.jail && GS.jail.items.spoon ? "Cuillère volée" : "Voler une cuillère", () => { if (jailPhase() !== "yard") { toast("La cantine est fermée hors promenade"); return; } jailTake("spoon", 0, "Cuillère en poche ! Creuse quand les cellules sont fermées."); }); st(-16, -13.2, () => jailHoldLabel("Creuser derrière l'affiche (" + Math.min(3, Math.floor((GS.jail ? GS.jail.prog : 0))) + "/3)", 1), () => jailHold(1)); st(-14.5, -13.2, () => GS.jail && GS.jail.step >= 2 ? "Ramper dans le tunnel" : "Affiche", () => jailExit(2)); }
  void v;
}
const JAIL_CAMS = [{ x: -19, z: 3, a: 2.2, sweep: .6 }, { x: 19, z: -4, a: -2.4, sweep: .5 }, { x: 19, z: 4, a: -.9, sweep: .6 }];
const jailTruck = () => (G.t % 45) > 37;
function jailTake(item, step, msg) { const J = GS.jail; if (!J) return false; if (J.step !== step) { toast("Pas maintenant : " + JAIL_TXT[J.way][J.step]); return false; } if (J.items[item]) return false; J.items[item] = 1; J.step = step + 1; G.jailAct = 1.5; sfx("click"); toast(msg); return true; }
function jailHoldLabel(t, step) { const J = GS.jail; return !J || J.step < step ? t + " (pas encore)" : J.step > step ? "Fait !" : t + " — reste dessus (E)"; }
function jailHold(step) { const J = GS.jail; if (!J) return; if (J.step !== step) { toast(J.step < step ? "Il te manque quelque chose : " + JAIL_TXT[J.way][J.step] : "Déjà fait"); return; } if (J.way === "tunnel" && jailPhase() !== "closed") { toast("Trop risqué pendant la promenade : attends que les cellules ferment"); return; } J.holding = true; toast("Reste sur place… surveille les gardiens !"); }
function jailExit(step) { const J = GS.jail; if (!J) return; if (J.step < step) { toast("Pas encore : " + JAIL_TXT[J.way][J.step]); return; } fadeTo("ÉVASION !", () => jailFree(true), 1); }
// un gardien voit-il le joueur ?
function jailSeen(range) {
  for (const u of UNITS) { if (u.world !== "inside" || u.mode === "down") continue; const dx = PL.x - u.x, dz = PL.z - u.z, d = Math.hypot(dx, dz); if (d > range) continue;
    if (Math.abs(angDiff(yawTo(dx, dz), u.yaw)) < 1.05 || d < 2.2) return u; }
  return null;
}
function jailCamSeen() { for (const c of JAIL_CAMS) { const a = c.a + Math.sin(G.t * .6 + c.x) * c.sweep, dx = PL.x - c.x, dz = PL.z - c.z, d = Math.hypot(dx, dz); if (d < 9 && Math.abs(angDiff(yawTo(dx, dz), a)) < .45) return true; } return false; }
function jailUpdate(dt) {
  const J = GS.jail;
  if (!J) return;
  if (G.world !== "inside" || !INT || INT.kind !== "prison") { if (!G.fading && G.on !== false) jailEnter(); return; }
  J.left -= dt; G.jailAct = Math.max(0, (G.jailAct || 0) - dt);
  if (J.left <= 0) { jailFree(false); return; }
  const forbidden = (PL.z > 1.3 && (PL.x > 11 || PL.x < -9)) || (PL.x > 11 && PL.z < -3) || (PL.z > 1.3 && jailPhase() === "closed" && PL.x > -9 && PL.x < 11);
  const disguised = J.way === "laundry" && J.items.suit;
  const seen = jailSeen(disguised ? 3 : forbidden || G.jailAct > 0 || J.holding ? 9 : 0) || (forbidden && !disguised && jailCamSeen());
  if (seen) { for (const u of UNITS) if (u.world === "inside" && u.mode !== "down" && Math.hypot(u.x - PL.x, u.z - PL.z) < 22) u.mode = "chase"; if (!G.alarmT || G.alarmT < G.t) { G.alarmT = G.t + 4; alarmSound(); toast("Repéré ! Les gardiens arrivent", "#ff5a6a"); } J.holding = false; }
  for (const u of UNITS) if (u.world === "inside" && u.mode === "chase" && Math.hypot(u.x - PL.x, u.z - PL.z) < 1.5 && !(J.way === "card" && u.office)) { jailCaught(); return; }
  if (J.holding) {
    const s = INT.stations.find(s => typeof s.label === "function" && s.label().indexOf("reste dessus") >= 0);
    if (!s || Math.hypot(PL.x - s.x, PL.z - s.z) > 2) { J.holding = false; toast("Tu t'es éloigné"); }
    else { J.prog += dt / (J.way === "tunnel" ? 6 : 8); G.jailAct = .5; G.missionText = "En cours… " + Math.round((J.prog % 1) * 100) + " %";
      if (J.way === "vent" && J.prog >= 1) { J.step = 2; J.holding = false; sfx("chime"); toast("La grille est dévissée !"); }
      if (J.way === "tunnel") { if (Math.floor(J.prog) > Math.floor(J.prog - dt / 6)) { J.holding = false; sfx("chime"); toast("Bien creusé (" + Math.floor(J.prog) + "/3). Cache tout et attends la prochaine fermeture."); } if (J.prog >= 3) { J.step = 2; toast("Le tunnel est fini !"); } } }
  }
  if (J.way === "card" && J.step === 0) { const g = UNITS.find(u => u.office && u.world === "inside"); if (g && g.mode === "down") { J.step = 1; I_dropCard(g); } }
  G.missionText = (G.missionText ? G.missionText + " · " : "") + "PRISON · " + JAIL_TXT[J.way][Math.min(J.step, 2)] + " · " + (jailPhase() === "closed" ? "cellules fermées" : "promenade") + " · peine " + Math.ceil(J.left) + " s";
}
function I_dropCard(g) { INT.stations.push({ x: g.x, z: g.z, label: () => GS.jail && GS.jail.items.card ? "Carte prise" : "Prendre la carte magnétique", act: () => { if (jailTake("card", 1, "Carte en poche ! Vite, à la porte de sécurité.")) { } } }); toast("Le gardien est K.O. : prends sa carte avant que les autres arrivent !"); for (const u of UNITS) if (u.world === "inside" && u.mode !== "down" && Math.hypot(u.x - g.x, u.z - g.z) < 16) u.mode = "chase"; }

/* =====================================================================
   LES RENFORTS SPÉCIAUX
   ===================================================================== */
// SWAT parachutés depuis les toits (4★)
function paraTroops(dt) {
  if (GS.wanted < 4 || (G.paraT = (G.paraT == null ? 15 : G.paraT) - dt) > 0) return; G.paraT = 22;
  if (UNITS.filter(u => u.para).length >= 3) return;
  const p = playerPos(), list = [];
  for (const col of WORLD.lots) for (const lot of col) for (const b of lot.boxes) { const d = Math.hypot(b.x - p[0], b.z - p[2]); if (d > 35 && d < 120 && b.h > 14 && b.h < 140) list.push(b); }
  if (!list.length) return; const b = pickR(list);
  for (let k = 0; k < 3; k++) { const u = newUnit("swat", b.x + rnd(-b.w / 4, b.w / 4), b.z + rnd(-b.d / 4, b.d / 4)); u.y = b.h; u.para = true; u.paraOpen = false; }
  toast("Des agents sautent en parachute des toits !", "#ff5a6a");
}
function paraStep(u, dt, p) {
  const dx = p[0] - u.x, dz = p[2] - u.z, d = Math.hypot(dx, dz) || 1;
  if (!u.paraOpen && u.y > 0) { u.y -= 9 * dt; if (u.y < (u.y0 = u.y0 || u.y) - 4) u.paraOpen = true; }
  else u.y -= 3.2 * dt;
  u.x += dx / d * 3 * dt; u.z += dz / d * 3 * dt; u.yaw = yawTo(dx, dz);
  const gh = groundInfo(u.x, u.z, u.y).h;
  if (u.y <= gh) { u.y = 0; u.para = false; u.mode = "chase"; if (gh > .5) { const fs = freeSpot(u.x, u.z); u.x = fs[0]; u.z = fs[1]; } }
}
// hélicoptère qui dépose 5 agents n'importe où (4★)
function heliDrops(dt) {
  if (GS.wanted < 4 || (G.dropT = (G.dropT == null ? 25 : G.dropT) - dt) > 0) return; G.dropT = 50;
  if (VEHS.some(v => v.ai && v.ai.mode === "drop")) return;
  const p = playerPos(); let spot = null;
  for (let t = 0; t < 20 && !spot; t++) { const a = Math.random() * 6.28, d = 40 + Math.random() * 50, s = freeSpot(p[0] + Math.cos(a) * d, p[2] + Math.sin(a) * d); if (!groundInfo(s[0], s[1], 0).water && !inBase(s[0], s[1], 20)) spot = s; }
  if (!spot) return;
  const h = newVeh("heli", p[0] + 400, p[2] + 400, 0, { unit: true, paint: [.08, .08, .1], rotor: 1 }); h.y = 90; h.ai = { mode: "drop", spot, t: 0, phase: 0 };
  toast("Un hélicoptère du SWAT arrive pour déposer une équipe !", "#ff5a6a");
}
function dropUpdate(v, dt) {
  const ai = v.ai, [sx, sz] = ai.spot; ai.t += dt; v.rotAng = (v.rotAng || 0) + dt * 28; v.rotor = 1;
  if (ai.phase === 0) { const dx = sx - v.x, dz = sz - v.z, d = Math.hypot(dx, dz), sp = Math.min(45, d * .8 + 5); v.x += dx / (d || 1) * sp * dt; v.z += dz / (d || 1) * sp * dt; v.yaw += angDiff(yawTo(dx, dz), v.yaw) * Math.min(1, dt * 2); v.y += (Math.max(22, groundInfo(v.x, v.z, 0).h + 22) - v.y) * Math.min(1, dt * .8); v.pitch = -.15;
    if (d < 4) { ai.phase = 1; ai.t = 0; v.pitch = 0; } }
  else if (ai.phase === 1) { v.y += (14 - v.y) * Math.min(1, dt * 1.5);
    if (ai.t > 1.5 && !ai.dropped) { ai.dropped = true; for (let k = 0; k < 5; k++) { const u = newUnit("swat", sx + rnd(-2, 2), sz + rnd(-2, 2)); u.y = 13; u.rope = true; u.mode = "chase"; } toast("5 agents du SWAT descendent en rappel !", "#ff5a6a"); }
    if (ai.t > 5) ai.phase = 2; }
  else { v.y += dt * 12; v.x += Math.sin(v.yaw) * 40 * dt; v.z -= Math.cos(v.yaw) * 40 * dt; if (ai.t > 25 || !nearCam(v, 600)) { const i = VEHS.indexOf(v); if (i >= 0) VEHS.splice(i, 1); } }
}
// plongeurs armés quand on est dans l'eau (3★)
function divers(dt) {
  const p = playerPos(), wet = (PL.mode === "foot" && PL.swim) || (PL.mode === "car" && PL.veh.T.boat);
  const list = UNITS.filter(u => u.kind === "diver" && u.mode !== "down");
  if (!wet || GS.wanted < 3) { for (const u of list) u.mode = "leave"; return; }
  if (list.length < 3 && (G.diveT = (G.diveT || 0) - dt) <= 0) {
    G.diveT = 9;
    for (let t = 0; t < 20; t++) { const a = Math.random() * 6.28, d = 35 + Math.random() * 25, x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d; if (groundInfo(x, z, 0).water) { const u = newUnit("diver", x, z, "dive"); u.y = 0; break; } }
  }
}
function diveStep(u, dt, d, dx, dz) {
  const ty = yawTo(dx, dz), sp = d > 6 ? 2.6 : 0, nx = u.x + Math.sin(ty) * sp * dt, nz = u.z - Math.cos(ty) * sp * dt;
  if (!groundInfo(nx, nz, 0).water) return { ty, sp: 0 };
  if (GS.wanted >= 3 && d < 28 && (u.shootT -= dt) <= 0) { u.shootT = 1.4 + Math.random() * .6; u.aimT = .8; const p = playerPos(); shootFx([u.x, .2, u.z], [p[0] + rnd(-1, 1), p[1] + .5, p[2] + rnd(-1, 1)], false); tone("sine", 900, 300, .08, .2);
    if (Math.random() < .25 * (1 - d / 35)) gotShot(10, "touché par un plongeur"); }
  return { ty, sp };
}
// jeeps lance-flammes (5★)
const FLAMES = [];
function flameJeeps(dt) {
  const p = playerPos();
  for (const v of VEHS) if (v.type === "flameJeep" && v.ai && v.ai.mode === "chase" && v.world === "real" && v.dmg < 1) {
    const want = yawTo(p[0] - v.x, p[2] - v.z), cur = v.aimYaw == null ? v.yaw : v.aimYaw; v.aimYaw = cur + angDiff(want, cur) * Math.min(1, dt * 3);
    const d = Math.hypot(p[0] - v.x, p[2] - v.z);
    if (GS.wanted >= 5 && d < 16) { v.flameT = .2;
      if (Math.random() < dt * 30) { const a = v.aimYaw + rnd(-.12, .12); FLAMES.push({ x: v.x - Math.sin(v.yaw) * 1.2, y: v.y + 2.2, z: v.z + Math.cos(v.yaw) * 1.2, vx: Math.sin(a) * 18, vz: -Math.cos(a) * 18, t: .8 }); }
      if ((v.burnHitT = (v.burnHitT || 0) - dt) <= 0) { v.burnHitT = .35; if (PL.mode === "car" && PL.veh && !PL.veh.T.tank) { PL.veh.dmg = Math.min(1, PL.veh.dmg + .05); if (PL.veh.dmg >= 1) PL.veh.burn = 20; } else if (PL.mode === "foot") hurt(7, "brûlé par le lance-flammes"); }
    } else v.flameT = Math.max(0, (v.flameT || 0) - dt);
  }
  for (let i = FLAMES.length - 1; i >= 0; i--) { const f = FLAMES[i]; f.t -= dt; if (f.t <= 0) { FLAMES.splice(i, 1); continue; } f.x += f.vx * dt; f.z += f.vz * dt; f.y -= dt * .8; }
}
function flameDraw() { for (const f of FLAMES) { const s = .4 + (.8 - f.t) * 2.2; pSph(f.x, f.y, f.z, f.t * 9, s, s * .8, s, [1, .45 + f.t * .4, .1], 2.6); } }
// blindés : la tourelle tire à la mitrailleuse (5★)
function armyGunners(dt) {
  const p = playerPos();
  for (const v of VEHS) if (v.type === "army" && v.ai && v.ai.mode === "chase" && v.world === "real" && v.dmg < 1) {
    const want = yawTo(p[0] - v.x, p[2] - v.z), cur = v.aimYaw == null ? v.yaw : v.aimYaw; v.aimYaw = cur + angDiff(want, cur) * Math.min(1, dt * 2);
    const d = Math.hypot(p[0] - v.x, p[2] - v.z);
    if (GS.wanted >= 5 && d < 85 && Math.abs(angDiff(want, v.aimYaw)) < .3 && (v.shootT = (v.shootT || 0) - dt) <= 0) { v.shootT = .16;
      const o = [v.x + Math.sin(v.aimYaw) * 3, v.y + 2.5, v.z - Math.cos(v.aimYaw) * 3]; shootFx(o, [p[0] + rnd(-2, 2), p[1] + 1, p[2] + rnd(-2, 2)], Math.random() < .3);
      if (Math.random() < .3) gunSound({ vol: .5 }); if (Math.random() < .06 * (1 - d / 110)) gotShot(9, "mitraillé par un blindé"); }
  }
}
// hélicoptères de combat contre les avions de chasse volés (4★)
function gunships(dt) {
  const me = PL.mode === "car" && PL.veh.T.jet && !PL.veh.onGround ? PL.veh : null, list = VEHS.filter(v => v.ai && v.ai.mode === "gunship");
  if (me && GS.wanted >= 4 && list.length < 2 && (G.gsT = (G.gsT || 5) - dt) <= 0) {
    G.gsT = 15; const a = Math.random() * 6.28, h = newVeh("heli", me.x + Math.cos(a) * 700, me.z + Math.sin(a) * 700, 0, { unit: true, paint: [.12, .14, .1], rotor: 1 });
    h.y = Math.max(80, me.y); h.ai = { mode: "gunship", t: 0 }; toast("Des hélicoptères de combat te prennent en chasse !", "#ff5a6a");
  }
  for (const v of list) {
    v.ai.t += dt; v.rotAng = (v.rotAng || 0) + dt * 30; v.rotor = 1;
    if (v.dmg >= 1) { v.ai = null; continue; }
    const tgt = me && GS.wanted >= 4 ? [me.x, me.y, me.z] : [v.x + Math.sin(v.yaw) * 300, 300, v.z - Math.cos(v.yaw) * 300];
    const dx = tgt[0] - v.x, dz = tgt[2] - v.z, d = Math.hypot(dx, dz), sp = Math.min(95, d * .5 + 30);
    v.yaw += angDiff(yawTo(dx, dz), v.yaw) * Math.min(1, dt * 1.6); v.x += Math.sin(v.yaw) * sp * dt; v.z -= Math.cos(v.yaw) * sp * dt; v.y += (Math.max(40, tgt[1]) - v.y) * Math.min(1, dt * .9); v.pitch = -.25; v.roll = 0; v.vx = Math.sin(v.yaw) * sp; v.vz = -Math.cos(v.yaw) * sp;
    if (me && GS.wanted >= 4 && Math.hypot(dx, dz, tgt[1] - v.y) < 320 && (v.shootT = (v.shootT || 0) - dt) <= 0) { v.shootT = .2;
      shootFx([v.x, v.y - 1, v.z], [me.x + rnd(-3, 3), me.y + rnd(-2, 2), me.z + rnd(-3, 3)], Math.random() < .3); if (Math.random() < .25) gunSound({ vol: .45 });
      if (Math.random() < .05) { me.dmg = Math.min(1, me.dmg + .05); if (me.dmg >= 1) jetCrash(me); } }
    if ((!me || GS.wanted < 4) && v.ai.t > 20 && !nearCam(v, 700)) { const i = VEHS.indexOf(v); if (i >= 0) VEHS.splice(i, 1); }
  }
}
// SWAT bélier à barbelés : dessin
function drawRam(v, F, pc, lod) {
  const t = v.type; v.type = "policeSUV"; v.T = VT.policeSUV; drawVehicle(v, lod); v.type = t; v.T = VT[t];
  if (lod >= 2) return; const L = v.T.len, Wd = v.T.w;
  pL(F, 0, .7, -L / 2 - .35, Wd * 1.05, .5, .25, .55, .55, .58, -11);
  for (let k = 0; k < 9; k++) pLX(F, -Wd / 2 + k * Wd / 8, .7, -L / 2 - .55, 0, 1.57, .06, .45, .06, .7, .7, .72, -11);
  for (const y of [.55, .85]) pL(F, 0, y, -L / 2 - .5, Wd * 1.05, .04, .04, .4, .4, .42);
}
// quads de police (2★) : dessin
function drawQuad(v, F, pc, hl) {
  pL(F, 0, .75, 0, 1.0, .35, 1.6, pc[0], pc[1], pc[2], -10); pL(F, 0, .95, .2, .5, .2, .7, .08, .08, .09);
  pL(F, 0, .8, -.85, .9, .15, .2, .15, .3, .9); pL(F, 0, .85, -1.0, .5, .1, .05, 1, .97, .9, hl);
  for (const z of [-.6, .6]) for (const s of [-1, 1]) wheel(F, s * .55, z, .33, z < 0 ? v.steer : 0, v.wheel || 0, .28);
  pSegC(fPt(F, 0, .9, -.4), fPt(F, 0, 1.2, -.55), .06, [.2, .2, .22]); pL(F, 0, 1.22, -.55, .7, .04, .04, .15, .15, .16);
  if (v.driver || v === PL.veh) drawRider(v, F);
  pL(F, -.3, 1.5, .4, .14, .12, .12, 1, .1, .1, Math.floor(G.t * 4) % 2 ? 2 : .1); pL(F, .3, 1.5, .4, .14, .12, .12, .15, .3, 1, Math.floor(G.t * 4) % 2 ? .1 : 2);
}
function quadCops(dt) {
  const p = playerPos();
  for (const v of VEHS) if (v.type === "policeQuad" && v.ai && v.ai.mode === "chase" && v.world === "real") {
    const d = Math.hypot(p[0] - v.x, p[2] - v.z);
    if (GS.wanted >= 2 && d < 30 && (v.shootT = (v.shootT || 1.5) - dt) <= 0) { v.shootT = 1.3 + Math.random() * .6;
      shootFx([v.x, v.y + 1.4, v.z], [p[0] + rnd(-1, 1), p[1] + 1.2, p[2] + rnd(-1, 1)], true); gunSound(WEAPONS.pistol); if (Math.random() < .22 * (1 - d / 45)) gotShot(8, "touché par la police en quad"); }
  }
}

/* =====================================================================
   LA RUE : gangs, racketteurs, boss braqueur, civils armés, descentes
   ===================================================================== */
const GANGS = [];
function gangsInit() {
  GANGS.length = 0;
  const spots = [...WORLD.parks.slice(0, 3).map(l => [l.x0 + 50, l.z0 + 50]), ...(WORLD.indus[4] ? [[WORLD.indus[4].x0 + 50, WORLD.indus[4].z0 + 8]] : [])];
  spots.forEach((s, g) => { const gang = { id: g, x: s[0], z: s[1], members: [], hostile: false, calmT: 0, deadT: 0 }; GANGS.push(gang); gangSpawn(gang); });
  for (const n of NPCS) { const r = Math.random(); if (r < .04) n.armed = true; else if (r < .13) n.tough = true; else if (r < .17) n.taser = true; else if (r < .20) n.gas = true; }
}
function gangSpawn(gang) {
  gang.members = []; gang.hostile = false;
  for (let k = 0; k < 3 + (gang.id % 2); k++) { const a = k * 1.9, [x, z] = freeSpot(gang.x + Math.cos(a) * 3, gang.z + Math.sin(a) * 3), u = newUnit("gang", x, z, "idle");
    Object.assign(u, { gang, home: true, homeMode: "idle", gun: k === 0 ? "bat" : "fist", yaw: yawTo(gang.x - x, gang.z - z) + Math.PI }); u.look.jacket = [[.15, .3, .7], [.7, .15, .15], [.2, .55, .2], [.6, .1, .6]][gang.id % 4]; u.look.beanie = u.look.jacket; gang.members.push(u); }
}
function gangProvoke(gang, why) { if (gang.hostile) return; gang.hostile = true; gang.calmT = 0; for (const u of gang.members) if (u.mode !== "down") { u.hostile = true; u.mode = "chase"; } toast(why || "Le gang te tombe dessus !", "#ff5a6a"); }
function gangsUpdate(dt) {
  if (G.world !== "real") return;
  const p = playerPos();
  for (const gang of GANGS) {
    const alive = gang.members.filter(u => u.mode !== "down" && UNITS.includes(u));
    if (!alive.length) { if ((gang.deadT += dt) > 180 && Math.hypot(gang.x - p[0], gang.z - p[2]) > 250) { gang.deadT = 0; gangSpawn(gang); } continue; }
    const d = Math.hypot(gang.x - p[0], gang.z - p[2]);
    if (!gang.hostile) {
      for (const u of alive) { const du = Math.hypot(u.x - p[0], u.z - p[2]);
        if (PL.mode === "foot" && du < 1.5) { u.annoy = (u.annoy || 0) + dt; if (u.annoy > 1.4) gangProvoke(gang, "« Tu nous bouscules ?! » Le gang te tombe dessus !"); }
        if (W8.aimT > 0 && du < 14) gangProvoke(gang, "Tu les menaces : le gang attaque !");
        if (u.hp < UNIT_STATS.gang.hp) gangProvoke(gang); }
    } else if (d > 70) { if ((gang.calmT += dt) > 15) { gang.hostile = false; for (const u of alive) { u.hostile = false; u.mode = "idle"; u.annoy = 0; } } }
    else gang.calmT = 0;
  }
}
// le voyou racketteur : il vient prendre ton argent si tu ne te défends pas
function racketeers(dt) {
  if (G.world !== "real" || PL.mode !== "foot" || GS.wanted || QUEST || MIS) return;
  if ((G.racketT = (G.racketT == null ? 90 : G.racketT) - dt) > 0 || UNITS.some(u => u.mugger)) return;
  G.racketT = 120 + Math.random() * 120; const p = playerPos(), a = Math.random() * 6.28, [x, z] = freeSpot(p[0] + Math.cos(a) * 25, p[2] + Math.sin(a) * 25);
  const u = newUnit("gang", x, z, "mugger"); Object.assign(u, { mugger: { t: 0, warned: false }, gun: "pistol" }); u.look.jacket = [.3, .3, .32];
}
function muggerStep(u, dt, d, dx, dz) {
  const m = u.mugger; m.t += dt;
  if (u.hp < UNIT_STATS.gang.hp) { u.mugger = null; u.hostile = true; u.mode = "chase"; return { ty: u.yaw, sp: 0 }; }
  if (d > 2.2 && !m.warned) { if (m.t > 40) u.mode = "leave"; return { ty: yawTo(dx, dz), sp: 3.2 }; }
  if (!m.warned) { m.warned = true; m.t = 0; u.aimT = 6; toast("« Ton fric, et vite ! » Défends-toi (frappe-le ou tire) sinon il te vole", "#ff5a6a"); }
  u.aimT = 1; G.prompt = G.prompt || "Un voyou te braque : défends-toi ! (" + Math.ceil(6 - m.t) + " s)";
  if (m.t > 6) { const take = Math.min(800, Math.round(GS.money * .1)); money(-take); toast("Le voyou t'a pris " + fmt(take) + " !", "#ff5a6a"); u.mugger = null; u.mode = "leave"; }
  return { ty: yawTo(dx, dz), sp: 0 };
}
// le boss braqueur blindé (événement rare, visible sur la carte)
let BOSS = null;
function bossFight(r) { return !!(BOSS && BOSS.mode !== "down" && UNITS.indexOf(BOSS) >= 0 && Math.hypot(BOSS.x - PL.x, BOSS.z - PL.z) < (r || 90)); }
function evBoss() {
  if (BOSS && BOSS.mode !== "down" && UNITS.includes(BOSS)) return false;
  const p = playerPos(), list = WORLD.venues.filter(v => (v.kind === "bank" || v.kind === "shop" || v.kind === "gas") && Math.hypot(v.door[0] - p[0], v.door[1] - p[2]) > 120 && Math.hypot(v.door[0] - p[0], v.door[1] - p[2]) < 500);
  if (!list.length) return false;
  const v = pickR(list), u = newUnit("boss", v.door[0] + v.nx * 4, v.door[1] + v.nz * 4, "idle");
  Object.assign(u, { hostile: true, boss: true, gun: "rifle", t: 0 }); u.look.h = 2.15; u.look.wide = 1.75; BOSS = u;
  for (let k = 0; k < 2; k++) { const c = newVeh("police", u.x + rnd(-25, 25), u.z + rnd(-25, 25), Math.random() * 6, { unit: true, siren: true }); c.ai = { mode: "traffic", dir: 0, k: 8, l: 8, next: -1, cruise: 0, wreck: 120, stuck: 0 }; c.bossCar = true; }
  alarmSound(); bigMsg("BOSS BRAQUEUR"); toast("Un braqueur en armure lourde attaque " + v.name + " ! Neutralise-le : la police paie 5 000 $ (☠ sur la carte)", "#ffd84a");
  return true;
}
function bossDown(u) {
  if (u !== BOSS || u.rewarded) return; u.rewarded = true;
  money(5000); addXP(600); bigMsg("BOSS NEUTRALISÉ · +5 000 $"); toast("La police te remercie : 5 000 $ de récompense !", "#7dff7a");
  for (const v of VEHS) if (v.bossCar && v.ai) v.ai.wreck = 2;
}
function bossUpdate(dt) {
  if (!BOSS) return;
  if (!UNITS.includes(BOSS) || BOSS.mode === "down") { if (BOSS.mode === "down" && !BOSS.rewarded && BOSS.killedByPlayer) bossDown(BOSS); if (!UNITS.includes(BOSS)) BOSS = null; return; }
  BOSS.t += dt; BOSS.ramT = Math.max(0, (BOSS.ramT || 0) - dt); if (BOSS.t > 240 && !nearCamU(BOSS, 120)) { const i = UNITS.indexOf(BOSS); if (i >= 0) UNITS.splice(i, 1); BOSS = null; }
}
// civils avec taser ou gaz lacrymogène
const GAS = [];
function civSpecial(n, dt, p, d, dx, dz) {
  n.yaw += angDiff(yawTo(dx, dz), n.yaw) * Math.min(1, dt * 8); n.hitT = Math.max(0, (n.hitT || 0) - dt); n.aimT = Math.max(0, (n.aimT || 0) - dt);
  const reach = n.taser ? 3.2 : 9;
  if (d > reach - .5) { n.x += Math.sin(n.yaw) * 4 * dt; n.z -= Math.cos(n.yaw) * 4 * dt; n.ph += dt * 9; npcPush(n); }
  if (d < reach && n.hitT <= 0) {
    n.hitT = n.taser ? 3.5 : 7; n.aimT = .5;
    if (n.taser) { shootFx([n.x, 1.3, n.z], [p[0], p[1] + 1.1, p[2]], false); tone("square", 2600, 1800, .25, .2); if (PL.mode === "foot") { PL.down = 1.8; PL.rot = 0; hurt(5, "taser"); toast("Électrocuté par un taser !", "#5ac8ff"); } }
    else { GAS.push({ x: p[0], z: p[2], t: 7 }); noise(.5, .5, "highpass", 2000, 800); toast("Gaz lacrymogène ! Sors du nuage", "#b5ff5a"); }
  }
  return true;
}
function gasUpdate(dt) {
  let inGas = false;
  for (let i = GAS.length - 1; i >= 0; i--) { const g = GAS[i]; g.t -= dt; if (g.t <= 0 || G.world !== "real") { GAS.splice(i, 1); continue; }
    if (Math.random() < dt * 14) SMOKE.push({ x: g.x + rnd(-3, 3), y: rnd(.3, 2), z: g.z + rnd(-3, 3), s: .9, life: 1.6, gas: true });
    if (PL.mode === "foot" && Math.hypot(PL.x - g.x, PL.z - g.z) < 4.5) inGas = true; }
  if (inGas) { hurt(dt * 3, "gaz lacrymogène"); PL.vx *= Math.exp(-2 * dt); PL.vz *= Math.exp(-2 * dt); G.gasFx = Math.min(1, (G.gasFx || 0) + dt * 2); } else G.gasFx = Math.max(0, (G.gasFx || 0) - dt * .5);
  let el = document.getElementById("gGas");
  if (!el && G.gasFx > 0) { el = document.createElement("div"); el.id = "gGas"; el.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:21;background:radial-gradient(ellipse at center, rgba(170,255,120,.15), rgba(120,200,60,.55));"; document.body.appendChild(el); }
  if (el) el.style.opacity = G.gasFx || 0;
}
// la police entre dans les bâtiments : descente si elle t'a vu entrer, rondes sinon
function raidCheck(dt) {
  if (G.world !== "inside" || !INT || INT.kind === "prison") { G.raidT = null; return; }
  if (G.newInside !== INT) {
    G.newInside = INT;
    const p = [INT.venue.door[0], 0, INT.venue.door[1]];
    const seen = GS.wanted > 0 && (VEHS.some(v => v.ai && v.ai.mode === "chase" && Math.hypot(v.x - p[0], v.z - p[2]) < 160) || UNITS.some(u => u.mode === "chase" && !u.target && !u.hostile && (u.world || "real") === "real" && Math.hypot(u.x - p[0], u.z - p[2]) < 130));
    G.raidT = seen ? 9 + Math.random() * 6 : null;
    if (!GS.wanted && ["shop", "gas", "burger", "clothes", "bank", "club", "dealer"].includes(INT.kind) && Math.random() < .25) {
      const u = newUnit("cop", rnd(-INT.w / 4, INT.w / 4), rnd(-INT.d / 4, INT.d / 4), "idle"); Object.assign(u, { world: "inside", home: true, homeMode: "idle", yaw: Math.random() * 6 });
    }
  }
  if (G.raidT != null && GS.wanted > 0) {
    G.raidT -= dt;
    if (G.raidT <= 0) { G.raidT = null; const n = 2 + Math.min(4, GS.wanted), kind = GS.wanted >= 3 ? "swat" : "cop";
      for (let k = 0; k < n; k++) { const u = newUnit(kind, rnd(-1.2, 1.2), INT.d / 2 - .8 - k * .3, "chase"); u.world = "inside"; }
      alarmSound(); bigMsg("DESCENTE DE POLICE"); toast("La police t'a vu entrer : elle débarque dans le bâtiment !", "#ff5a6a"); }
  }
  for (let i = UNITS.length - 1; i >= 0; i--) { const u = UNITS[i]; if (u.world === "inside" && u.mode === "leave") UNITS.splice(i, 1); }
}

/* =====================================================================
   LAMPADAIRES, FEUX, BOUCHES D'INCENDIE QUI TOMBENT
   ===================================================================== */
const PROPS = [], PGRID = {};
const pkey = (x, z) => Math.floor(x / 25) + "," + Math.floor(z / 25);
function addProp(o) { o.ang = 0; o.fall = 0; PROPS.push(o); const k = pkey(o.x, o.z); (PGRID[k] = PGRID[k] || []).push(o); if (o.pole) WORLD.poleProps[o.pole] = o; }
function propsHit(v) {
  const sp = Math.hypot(v.vx, v.vz); if (sp < 5 || v.T.heli || v.T.jet || v.T.boat || v.y > 2) return;
  const r = v.T.bike ? .9 : (v.T.w * .5 + .5), cx = Math.floor(v.x / 25), cz = Math.floor(v.z / 25);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = PGRID[(cx + a) + "," + (cz + b)]; if (!L) continue;
    for (const o of L) { if (o.fall) continue; const dx = o.x - v.x, dz = o.z - v.z, fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw), along = dx * fx + dz * fz, lat = Math.abs(dx * fz - dz * fx);
      if (Math.abs(along) < v.T.len / 2 + .3 && lat < r) { o.fall = 1; o.dir = yawTo(v.vx, v.vz); o.t = 0; v.vx *= o.t2 === "lamp" ? .8 : .9; v.vz *= o.t2 === "lamp" ? .8 : .9; v.dmg = Math.min(1, v.dmg + (o.heavy ? .04 : .015));
        if (v === PL.veh) { sfx("bump"); noise(.25, .6, "bandpass", 1800, 600); G.shake = Math.max(G.shake, .4); }
        if (o.hydrant) for (let k = 0; k < 12; k++) SMOKE.push({ x: o.x + rnd(-.3, .3), y: .5 + k * .4, z: o.z + rnd(-.3, .3), s: .3, life: 1.2, foam: false }); } } }
}
function propsUpdate(dt) {
  if (G.world !== "real") return;
  if (PL.mode === "car" && PL.veh) propsHit(PL.veh);
  const p = playerPos();
  for (const v of VEHS) if (v !== PL.veh && v.ai && v.world === "real" && Math.abs(v.x - p[0]) < 150 && Math.abs(v.z - p[2]) < 150) propsHit(v);
  if ((G.propT = (G.propT || 0) - dt) <= 0) { G.propT = 5; for (const o of PROPS) if (o.fall && (o.t += 5) > 90 && Math.hypot(o.x - p[0], o.z - p[2]) > 220) { o.fall = 0; o.ang = 0; } }
}
function drawProps(cam) {
  const e = cam.eye, F = cam.F, cx = Math.floor(e[0] / 25), cz = Math.floor(e[2] / 25), dark = [.16, .16, .18], dt = G.dt;
  for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) { const L = PGRID[(cx + a) + "," + (cz + b)]; if (!L) continue;
    for (const o of L) {
      const dx = o.x - e[0], dz = o.z - e[2]; if (dx * F[0] + dz * F[2] < -12) continue;
      if (o.fall && o.ang < 1.5) o.ang = Math.min(1.5, o.ang + dt * (1 + o.ang * 3));
      if (!o.ang) {                                                    // debout : exactement comme avant
        if (o.t2 === "lamp") { pCyl([o.x, 0, o.z], [o.x, 7.2, o.z], .18, dark); pBox(o.x + o.ox, 7.1, o.z + o.oz, o.ax ? 0 : Math.PI / 2, 1.7, .12, .14, dark[0], dark[1], dark[2]); pBox(o.x + o.ox * 1.8, 6.95, o.z + o.oz * 1.8, 0, .45, .16, .45, 1, .86, .62, 6.6); }
        else if (o.t2 === "pole") pCyl([o.x, 0, o.z], [o.x, 5.2, o.z], .16, dark);
        else if (o.t2 === "hydrant") { pBox(o.x, .35, o.z, 0, .3, .7, .3, .75, .12, .1); pBox(o.x, .72, o.z, 0, .22, .12, .22, .75, .12, .1); }
        else { pBox(o.x, .5, o.z, 0, .55, 1, .55, .2, .3, .22); pBox(o.x, 1.02, o.z, 0, .6, .06, .6, .15, .2, .16); }
        continue;
      }
      const Fr = mkF(o.x, 0, o.z, o.dir, -o.ang, 0);
      if (o.t2 === "lamp") { pCyl(fPt(Fr, 0, 0, 0), fPt(Fr, 0, 7.2, 0), .18, dark); pLC(Fr, 0, 7, -.3, .45, .16, .45, [1, .86, .62], o.ang < .2 ? 6.6 : 0); }
      else if (o.t2 === "pole") { pCyl(fPt(Fr, 0, 0, 0), fPt(Fr, 0, 5.2, 0), .16, dark); pLC(Fr, 0, 5.4, 0, .4, .9, .4, [.12, .12, .13]); }
      else if (o.t2 === "hydrant") { pLC(Fr, 0, .35, 0, .3, .7, .3, [.75, .12, .1]); if (o.t < 20 && Math.random() < .4) pSph(o.x, .3 + Math.random() * 2.5, o.z, 0, .25, .5, .25, [.8, .9, 1], .3); }
      else pLC(Fr, 0, .5, 0, .55, 1, .55, [.2, .3, .22]);
    } }
}
const poleDown = (k, l, sx, sz) => { const o = WORLD.poleProps && WORLD.poleProps[k + "," + l + "," + sx + "," + sz]; return !!(o && o.fall); };

/* ---------- la boucle ---------- */
function orderUpdate(dt) {
  if (G.arrest) { arrestUpdate(dt); return; }
  jailUpdate(dt); raidCheck(dt); gasUpdate(dt);
  if (G.world !== "real") return;
  paraTroops(dt); heliDrops(dt); divers(dt); flameJeeps(dt); armyGunners(dt); gunships(dt); quadCops(dt);
  gangsUpdate(dt); racketeers(dt); bossUpdate(dt); propsUpdate(dt);
  for (const v of VEHS) if (v.ai && v.ai.mode === "hunt" && (!v.ai.hunt || v.ai.hunt.mode === "down" || v.ai.hunt.mode === "gone" || !NPCS.includes(v.ai.hunt))) { v.ai.mode = "traffic"; v.ai.hunt = null; v.siren = false; aiResnap(v); }
}
function orderDraw(cam) { flameDraw(); if (G.world === "real") drawProps(cam); }
function orderBlips(out) {
  if (BOSS && BOSS.mode !== "down" && UNITS.includes(BOSS)) out.push({ x: BOSS.x, z: BOSS.z, t: "☠", col: [1, .25, .2], name: "BOSS BRAQUEUR (récompense 5 000 $)", edge: true });
  for (const g of GANGS) if (g.members.some(u => u.mode !== "down" && UNITS.includes(u))) out.push({ x: g.x, z: g.z, dot: g.hostile ? "#ff3040" : "#8a5cff", small: !g.hostile });
}
// de l'eau tout près (plage, port) : les vedettes peuvent venir tirer depuis la mer
function coastNear(p) { for (const r of [45, 90]) for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; if (groundInfo(p[0] + Math.cos(a) * r, p[2] + Math.sin(a) * r, 0).water) return true; } return false; }

// le boss encaisse les voitures : il recule, perd un peu de vie, et c'est la voiture qui prend
function bossRammed(u, v) {
  if (u.ramT > 0) return; u.ramT = 1.2;
  const sp = Math.hypot(v.vx, v.vz), nx = (u.x - v.x) / (Math.hypot(u.x - v.x, u.z - v.z) || 1), nz = (u.z - v.z) / (Math.hypot(u.x - v.x, u.z - v.z) || 1);
  u.x += nx * 2.2; u.z += nz * 2.2; u.hp -= Math.min(70, sp * 2); u.mode = "chase"; u.aimT = 1;
  v.vx *= -.25; v.vz *= -.25; v.dmg = Math.min(1, v.dmg + .2); if (v.dmg >= 1) v.burn = 20;
  if (v === PL.veh) { sfx("bump"); noise(.3, .8, "lowpass", 600, 80); G.shake = 1.3; toast("Le boss encaisse le choc ! Il faut le descendre à l'arme lourde ou aux explosifs.", "#ff5a6a"); }
  if (u.hp <= 0) unitDown(u, v === PL.veh);
}

/* =====================================================================
   L'ARRESTATION : au lieu de mourir sous les balles, on se rend.
   Mains en l'air, un policier vient par-derrière te passer les menottes,
   puis direction la prison (2 étoiles ou plus) ou le commissariat.
   ===================================================================== */
function arrestStart(dest) {
  if (G.arrest || G.fading || G.world !== "real") return;
  if (PL.mode === "car") leaveVehicleQuiet();
  PL.down = 0; PL.para = false; PL.vx = PL.vz = PL.vy = 0; PL.dance = false; W8.fire = false; W8.aimT = 0; MENU = null;
  if (GS.hp < 15) GS.hp = 15;
  const near = UNITS.filter(u => (u.world || "real") === "real" && u.mode !== "down" && (u.kind === "cop" || u.kind === "swat" || u.kind === "soldier" || u.kind === "guard"))
    .sort((a, b) => Math.hypot(a.x - PL.x, a.z - PL.z) - Math.hypot(b.x - PL.x, b.z - PL.z))[0];
  G.arrest = { t: 0, dest: dest || (GS.wanted >= 2 ? "jail" : "fine"), by: near, wanted: GS.wanted, cuffed: false };
  for (const v of VEHS) if (v.ai && v.ai.mode === "chase" && v.world === "real") { v.siren = true; if (v.ai) v.ai.wreck = Math.max(v.ai.wreck || 0, 3); }
  sfx("arrest"); bigMsg("LES MAINS EN L'AIR !"); toast("Tu es en état d'arrestation…", "#ff5a6a");
}
function arrestUpdate(dt) {
  const A = G.arrest; if (!A) return;
  A.t += dt; PL.vx = PL.vz = PL.vy = 0; PL.y = Math.max(0, PL.y);
  if (A.by && UNITS.includes(A.by) && A.by.mode !== "down") {                  // le policier se place derrière toi
    const bx = PL.x - Math.sin(PL.yaw) * 1.05, bz = PL.z + Math.cos(PL.yaw) * 1.05;
    A.by.x += (bx - A.by.x) * Math.min(1, dt * 7); A.by.z += (bz - A.by.z) * Math.min(1, dt * 7);
    A.by.yaw = yawTo(PL.x - A.by.x, PL.z - A.by.z); A.by.aimT = .5; A.by.amp = 0; A.by.frozen = true;
  }
  if (A.t > 1.05 && !A.cuffed) { A.cuffed = true; sfx("cuff"); tone("square", 600, 400, .2, .15); }   // menottes
  if (A.t >= 2.4) { const d = A.dest, w = A.wanted; G.arrest = null; if (A.by) A.by.frozen = false;
    if (d === "jail" && typeof jail === "function") jail(w); else doBust(w); }
}
// pose du joueur pendant l'arrestation (mains en l'air puis à genoux, menotté)
function drawArrest() {
  const A = G.arrest, lk = GS.look;
  if (A.t < 1.1) drawHuman(PL.x, PL.y, PL.z, PL.yaw, lk, 0, 0, "hands", 0, 0, 0);
  else drawHuman(PL.x, PL.y, PL.z, PL.yaw, lk, 0, 0, "sit", 0, 0, 0);
}
