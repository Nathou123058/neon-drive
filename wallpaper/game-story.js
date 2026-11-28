"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · l'histoire et les quêtes
   « Les Néons de Port-Corail » : tu es la première personne à être
   sortie de la simulation NEON. Lina Varga, une hackeuse, t'aide à
   comprendre qui l'a construite : Viktor Solano, dit « le Baron », qui
   tient l'île avec son gang, les Requins, et l'argent de la Banque
   Centrale. Huit chapitres, puis le mode libre.
   Quêtes annexes : des passants marqués d'un « ! » te demandent de
   l'aide (objet volé à récupérer, gang à chasser, voiture à ramener,
   colis urgent). Plus c'est dur, plus ça paie.
   ===================================================================== */
UNIFORM.thug = { shirt: [.12, .12, .14], pants: [.15, .2, .35], jacket: [.55, .08, .1], beanie: [.6, .06, .08], shoes: [.9, .9, .9], top: "jacket", gun: "pistol" };
UNIT_STATS.thug = { hp: 110, rate: 1.25, hit: .27, dmg: 9, range: 34 };
let QUEST = null;
const QGIVERS = [];
const LOC = () => ({ club: WORLD.venues.find(v => v.kind === "club"), garage: WORLD.venues.find(v => v.kind === "garage"), indus: WORLD.indus[1] || WORLD.indus[0], villa: WORLD.villas.find((v, k) => k >= 3 && !(GS.homes && GS.homes[v.id])) || WORLD.villas[0], bank: WORLD.venues.find(v => v.kind === "bank"), apt: WORLD.venues.find(v => v.kind === "apt") });
const at = v => [v.door[0], v.door[1]];
const lotC = (lot, ox = 0, oz = 0) => [lot.x0 + 50 + ox, lot.z0 + 50 + oz];
// l'histoire : chaque chapitre est une suite d'étapes
const STORY = [
  { t: "Le réveil", who: "Lina", reward: 600, at: () => at(LOC().apt), intro: ["Lina : Hé, toi ! Tu viens de traverser l'écran géant…", "Lina : Personne n'était jamais sorti de la simulation NEON. Viens me voir au club, vite."],
    steps: L => [{ type: "goto", p: at(L.club), text: "Rejoins Lina au Club NEBULA", r: 5 },
      { type: "talk", text: "Parle à Lina", lines: ["Lina : NEON n'est pas un jeu. C'est une prison pour les esprits, construite par Viktor Solano.", "Lina : On l'appelle le Baron. Il tient l'île, la police… et la Banque Centrale.", "Lina : Si on veut le faire tomber, il me faut un pilote. Toi."] }] },
  { t: "Des roues", who: "Lina", reward: 1500, at: () => at(LOC().club), intro: ["Lina : Il nous faut une voiture rapide et propre. Un Stinger GT est garé près de la plage."],
    steps: L => [{ type: "steal", car: "sport", p: [180, 760], text: "Vole le Stinger GT garé près de la plage" },
      { type: "drive", p: L.garage.drivePt, text: "Amène-le au Garage NEON", r: 8 },
      { type: "talk", text: "Parle à Lina", lines: ["Lina : Parfait. Oncle Ray, au garage, va le préparer.", "Lina : Prochaine étape : un disque dur à livrer au port. Les Requins rôdent…"] }] },
  { t: "Le coursier", who: "Oncle Ray", reward: 2500, ammo: ["pistol", 60], at: () => at(LOC().garage), intro: ["Ray : Ce disque contient la carte des entrepôts du Baron. Porte-le au port industriel."],
    steps: L => [{ type: "goto", p: lotC(L.indus, -46, 0), text: "Livre le disque au port industriel (est de l'île)", r: 8, thugs: 3, ambush: true },
      { type: "kill", text: "Les Requins t'attendaient ! Élimine-les" },
      { type: "lose", text: "Sème la police (plus aucune étoile)" },
      { type: "talk", text: "Remets le disque au contact de Ray", lines: ["Contact : Bien joué. Le Baron va enrager…", "Contact : Ray t'a viré ta paie. Et prends ces balles, tu en auras besoin."] }] },
  { t: "Ce qui a été volé", who: "Oncle Ray", reward: 4000, at: () => at(LOC().garage), intro: ["Ray : Les Requins m'ont volé ma caisse à outils, avec les plans du garage dedans !", "Ray : Leur voiture vient de partir. Rattrape-la et ramène ma caisse."],
    steps: L => [{ type: "chase", car: "suv", text: "Rattrape la voiture des voleurs et arrête-la (abîme-la)" },
      { type: "pickup", text: "Récupère la caisse à outils" },
      { type: "drive", p: L.garage.drivePt, text: "Rapporte la caisse au Garage NEON", r: 8, noWanted: true },
      { type: "talk", text: "Parle à Ray", lines: ["Ray : Ma caisse ! Tu es un frère, toi.", "Ray : Les Requins se cachent dans un entrepôt du port. Lina a un plan."] }] },
  { t: "Les Requins", who: "Lina", reward: 6000, weapon: "smg", at: () => at(LOC().club), intro: ["Lina : Le repaire des Requins est dans un entrepôt du port. Nettoie-le."],
    steps: L => [{ type: "goto", p: lotC(WORLD.indus[2] || L.indus, 0, -2), text: "Va au repaire des Requins (port industriel)", r: 30, thugs: 6 },
      { type: "kill", text: "Élimine tous les Requins" },
      { type: "lose", text: "Sème la police" },
      { type: "talk", text: "Appelle Lina", lines: ["Lina : Les Requins sont finis. Le Baron va devoir sortir de sa villa.", "Lina : Prends cette mitraillette, cadeau."] }] },
  { t: "La villa du Baron", who: "Lina", reward: 10000, at: () => at(LOC().club), intro: ["Lina : Le Baron garde les codes de la banque dans le coffre de sa villa, aux Hauts de Corail.", "Lina : Il y a des gardes et une alarme. Entre, vide le coffre, ressors."],
    steps: L => [{ type: "goto", p: L.villa.door, text: "Va à la villa du Baron (Hauts de Corail, nord-est)", r: 4 },
      { type: "loot", villa: L.villa, text: "Entre dans la villa et vide le coffre-fort" },
      { type: "lose", text: "Sors et sème la police" },
      { type: "talk", text: "Appelle Lina", lines: ["Lina : Les codes ! Il ne manque qu'une chose : une diversion.", "Lina : La base militaire… et un avion de chasse. Tu sais piloter ?"] }] },
  { t: "Le ciel est à nous", who: "Lina", reward: 20000, at: () => at(LOC().club), intro: ["Lina : Vole un chasseur à la base militaire et passe au-dessus de la Tour Panorama.", "Lina : Toute la police regardera le ciel pendant qu'on prépare le casse."],
    steps: L => [{ type: "jet", text: "Vole un avion de chasse à la base militaire (nord-ouest)" },
      { type: "fly", p: [WORLD.venues.find(v => v.kind === "tower").bx, WORLD.venues.find(v => v.kind === "tower").bz], text: "Survole la Tour Panorama (au moins 120 m d'altitude)", alt: 120 },
      { type: "lose", text: "Pose-toi ou saute en parachute, et sème la police" },
      { type: "talk", text: "Appelle Lina", lines: ["Lina : Incroyable ! Tout le monde ne parle que de toi.", "Lina : C'est le moment. La Banque Centrale. Le grand coup."] }] },
  { t: "Le grand coup", who: "Lina", reward: 25000, at: () => at(LOC().club), intro: ["Lina : Entre dans la Banque Centrale, perce le coffre et ressors avec l'argent du Baron.", "Lina : Ensuite, sème tout le monde et rentre à ton appartement."],
    steps: L => [{ type: "bank", text: "Braque la Banque Centrale (au nord de la place)" },
      { type: "lose", text: "Sème la police avec le magot" },
      { type: "goto", p: at(L.apt), text: "Rentre à ton appartement", r: 4 },
      { type: "talk", text: "Lina t'appelle", lines: ["Lina : Le Baron est ruiné. Sans son argent, plus de simulation, plus de prison.", "Lina : Tu es libre… et riche. Port-Corail t'appartient.", "FIN DE L'HISTOIRE · Le mode libre continue : quêtes, maisons, braquages…"] }] }
];
function storyTitle() { const i = GS.story || 0; return i >= STORY.length ? "terminée (mode libre)" : "chapitre " + (i + 1) + " — " + STORY[i].t; }
function storyRecap() {
  const i = GS.story || 0, it = [{ label: "Les Néons de Port-Corail · " + storyTitle() }];
  for (let k = 0; k < STORY.length; k++) it.push({ label: (k < i ? "✔ " : k === i ? "▶ " : "· ") + (k + 1) + ". " + STORY[k].t + (k <= i ? " — avec " + STORY[k].who : "") });
  it.push({ label: i < STORY.length ? "Le marqueur ★ sur la carte montre où commencer le chapitre." : "Bravo, l'histoire est finie !" });
  it.push({ label: MENU && MENU.pause ? "‹ Retour" : "Fermer", act: () => MENU && MENU.pause ? pauseMenu(6) : closeMenu(), keep: true });
  const pause = MENU && MENU.pause; openMenu("L'HISTOIRE", it); if (pause) MENU.pause = true;
}

/* ---------- les quêtes : moteur commun ---------- */
function questStart(q) {
  if (QUEST || MIS) { toast("Termine d'abord ta mission en cours"); return; }
  QUEST = Object.assign({ i: 0, time: 0, units: [], tag: Math.random() }, q); QUEST.steps = q.steps(LOC()); stepBegin();
  bigMsg(q.story ? "CHAPITRE " + (q.n + 1) + " · " + q.t.toUpperCase() : q.t.toUpperCase()); sfx("win");
  if (q.intro) G.dlg = q.intro.slice();
}
function stepBegin() {
  const s = QUEST.steps[QUEST.i]; if (!s) return;
  s.t = 0;
  if (s.type === "steal") { const [x, z] = freeSpot(s.p[0], s.p[1]), v = newVeh(s.car, x, z, Math.PI / 2, { paint: [.85, .1, .1] }); s.veh = v; QUEST.veh = v; }
  if (s.type === "chase") { const p = playerPos(), v = newVeh(s.car, 0, 0, 0, { driver: Object.assign(randLook(), UNIFORM.thug), paint: [.1, .1, .12] }); placeNear(v, p, 120, 220, "traffic"); v.ai.cruise = 21; v.qChase = true; s.veh = v; }
  if (s.type === "talk" && s.lines) { G.dlg = s.lines.slice(); s.t = 0; }
}
function spawnThugs(p, n, tag) {
  const out = [];
  for (let k = 0; k < n; k++) { const a = k / n * 6.28, [x, z] = freeSpot(p[0] + Math.cos(a) * (6 + k % 3 * 3), p[1] + Math.sin(a) * (6 + k % 3 * 3)), u = newUnit("thug", x, z, "idle");
    u.hostile = true; u.qtag = tag; u.gun = n > 4 && k % 3 === 0 ? "smg" : k % 4 === 3 ? "shotgun" : "pistol"; u.yaw = Math.random() * 6.28; out.push(u); }
  return out;
}
function questFail(why) {
  if (!QUEST) return;
  for (const u of QUEST.units) if (u.mode !== "down") u.mode = "leave";
  if (QUEST.veh && QUEST.veh !== PL.veh && !QUEST.veh.mine) { const i = VEHS.indexOf(QUEST.veh); if (i >= 0 && !nearCam(QUEST.veh, 80)) VEHS.splice(i, 1); }
  if (QUEST.giver) { QUEST.giver.mode = QUEST.giver.i === undefined ? "plaza" : "back"; QUEST.giver.timer = 0; }
  toast("Mission échouée" + (why ? " : " + why : "") + ". Tu peux la recommencer.", "#ff5a6a"); QUEST = null;
}
function questDone() {
  const q = QUEST; QUEST = null; if (q.giver) { q.giver.mode = q.giver.i === undefined ? "plaza" : "back"; q.giver.timer = 0; }
  money(q.reward); addXP(Math.round(q.reward / 6)); sfx("win");
  if (q.ammo) { armsInit(); GS.arms[q.ammo[0]] = (GS.arms[q.ammo[0]] || 0) + q.ammo[1]; }
  if (q.weapon) { armsInit(); GS.arms[q.weapon] = (GS.arms[q.weapon] || 0) + (WEAPONS[q.weapon].ammoPack || 1); }
  if (q.story) { GS.story = q.n + 1; bigMsg("CHAPITRE RÉUSSI · +" + fmt(q.reward)); } else { bigMsg("QUÊTE RÉUSSIE · +" + fmt(q.reward)); GS.stats.quests = (GS.stats.quests || 0) + 1; }
  toast("Récompense : " + fmt(q.reward) + (q.weapon ? " + " + WEAPONS[q.weapon].name : "") + (q.ammo ? " + munitions" : ""), "#7dff7a"); saveGame();
}
function questUpdate(dt) {
  if (G.dlg && G.dlg.length && (G.dlgT = (G.dlgT || 0) - dt) <= 0) { G.dlgT = 3.6; toast(G.dlg.shift(), "#ffd84a"); }
  givers(dt);
  if (!QUEST) return;
  const s = QUEST.steps[QUEST.i], p = playerPos(); if (!s) { questDone(); return; }
  s.t += dt; QUEST.time += dt;
  const next = () => { QUEST.i++; sfx("chime"); if (QUEST.i >= QUEST.steps.length) questDone(); else stepBegin(); };
  let text = s.text;
  switch (s.type) {
    case "goto": case "drive": {
      if (s.noWanted && GS.wanted) { text = "Sème d'abord la police !"; break; }
      if (s.type === "drive" && QUEST.veh && PL.veh !== QUEST.veh) { text = "Remonte dans le véhicule"; if (QUEST.veh.dmg >= 1) questFail("le véhicule est détruit"); break; }
      if (G.world !== "real") break;
      const d = Math.hypot(s.p[0] - p[0], s.p[1] - p[2]);
      if (s.thugs && !s.spawned && d < 160) { s.spawned = true; QUEST.units = spawnThugs(s.ambush ? [p[0] + 25, p[2] + 25] : s.p, s.thugs, QUEST.tag); if (s.ambush) { for (const u of QUEST.units) u.mode = "chase"; next(); break; } }
      if (d < (s.r || 5) && playerSpeed() < 8) next(); else text += " · " + Math.round(d) + " m";
      break;
    }
    case "talk": if (!G.dlg || !G.dlg.length) { if (s.t > 3.8) next(); } break;
    case "steal": if (PL.mode === "car" && PL.veh === s.veh) next(); else if (s.veh.dmg >= 1) questFail("la voiture est détruite"); break;
    case "kill": { const left = QUEST.units.filter(u => u.mode !== "down" && UNITS.includes(u)).length; text += " (" + (QUEST.units.length - left) + "/" + QUEST.units.length + ")"; if (!left) next(); break; }
    case "lose": if (!GS.wanted) next(); break;
    case "chase": { const v = s.veh, d = Math.hypot(v.x - p[0], v.z - p[2]); text += " · " + Math.round(d) + " m";
      if (v.dmg >= .55 || (d < 7 && Math.hypot(v.vx, v.vz) < 2)) { if (v.ai) v.ai.wreck = 999; v.vx = v.vz = 0; if (v.driver) { const n = { look: v.driver, mode: "flee", x: v.x - Math.cos(v.yaw) * 2, y: 0, z: v.z - Math.sin(v.yaw) * 2, yaw: 0, ph: 0, timer: 8, vx: -Math.cos(v.yaw), vz: -Math.sin(v.yaw), vy: 0, rot: 0, say: "", sayT: 0, spd: 1.3, temp: true }; say(n, "Prends-la, ta caisse !", 3); NPCS.push(n); v.driver = null; }
        QUEST.item = [v.x + Math.cos(v.yaw) * 2.4, v.z + Math.sin(v.yaw) * 2.4]; next(); }
      else if (d > 650) questFail("les voleurs se sont enfuis");
      break; }
    case "pickup": { const d = Math.hypot(QUEST.item[0] - p[0], QUEST.item[1] - p[2]); if (d < 3 && PL.mode === "foot") { toast("Objet récupéré !"); QUEST.item = null; next(); } else text += PL.mode === "car" ? " (descends du véhicule)" : ""; break; }
    case "loot": if (GS.burgled && Object.keys(GS.burgled).some(k => k.startsWith(s.villa.id) && GS.burgled[k] === GS.day) && G.world === "real") next(); break;
    case "jet": if (PL.mode === "car" && PL.veh.T.jet) next(); break;
    case "fly": { if (!(PL.mode === "car" && PL.veh.T.jet)) { text = "Remonte dans un avion de chasse"; break; } const d = Math.hypot(s.p[0] - p[0], s.p[1] - p[2]); text += " · " + Math.round(d) + " m · altitude " + Math.round(p[1]) + " m"; if (d < 160 && p[1] > (s.alt || 100)) next(); break; }
    case "bank": if (G.world === "real" && GS.stats.robs > (QUEST.robs0 == null ? (QUEST.robs0 = GS.stats.robs || 0) : QUEST.robs0) && GS.wanted >= 3) next(); break;
  }
  if (QUEST) G.missionText = (QUEST.story ? "★ " : "! ") + text;
}
function questPoint() {
  if (!QUEST) return null; const s = QUEST.steps[QUEST.i]; if (!s) return null;
  if ((s.type === "goto" || s.type === "drive" || s.type === "fly") && s.p) return s.p;
  if (s.type === "steal" && s.veh) return [s.veh.x, s.veh.z];
  if (s.type === "chase" && s.veh) return [s.veh.x, s.veh.z];
  if (s.type === "pickup" && QUEST.item) return QUEST.item;
  if (s.type === "loot") return s.villa.door;
  if (s.type === "kill") { const u = QUEST.units.find(u => u.mode !== "down"); return u ? [u.x, u.z] : null; }
  if (s.type === "jet") return [-706, -560];
  if (s.type === "bank") { const b = LOC().bank; return b ? at(b) : null; }
  if (s.type === "talk" && QUEST.giver) return [QUEST.giver.x, QUEST.giver.z];
  return null;
}
// marqueur de chapitre (★) à l'endroit où il commence
function storyMarker() { const i = GS.story || 0; if (i >= STORY.length || QUEST) return null; const p = STORY[i].at(); return p ? { x: p[0] + 3, z: p[1] + 3, i } : null; }

/* ---------- quêtes annexes : des passants marqués d'un « ! » ---------- */
const QTYPES = ["vol", "gang", "auto", "colis"];
function makeGiverQuest(n, diff) {
  const type = pickR(QTYPES), R = { vol: [400, 1000, 2200], gang: [700, 1800, 3600], auto: [900, 2000, 4200], colis: [300, 700, 1400] }[type][diff - 1];
  const stars = "★".repeat(diff) + "☆".repeat(3 - diff);
  if (type === "vol") return { t: "Objet volé", reward: R, label: stars + " « On m'a volé mon sac ! Retrouve le voleur » — " + fmt(R), intro: [pickR(["Passante", "Passant"]) + " : Il est parti par là ! Ramène-moi mon sac, s'il te plaît !"],
    steps: () => [{ type: diff === 3 ? "chase" : "thief", car: "berline", armed: diff >= 2, text: diff === 3 ? "Le voleur s'enfuit en voiture : rattrape-le !" : "Rattrape le voleur" }, { type: "pickup", text: "Ramasse le sac" },
      { type: "goto", p: [n.x, n.z], text: "Rapporte le sac sans te faire arrêter", r: 3, noWanted: true }, { type: "talk", text: "Rends le sac", lines: ["Merci, merci ! Tiens, c'est pour toi."] }] };
  if (type === "gang") { const lot = pickR(WORLD.lots.flat().filter(l => l.type === 1 || l.type === 2 || l.type === 8)), c = lotC(lot);
    return { t: "Règlement de comptes", reward: R, weapon: diff === 3 && !(GS.arms && GS.arms.shotgun) ? "shotgun" : null, label: stars + " « Des voyous terrorisent le quartier » — " + fmt(R), intro: ["Commerçant : Ils rackettent tout le monde. Fais-les déguerpir… pour de bon."],
      steps: () => [{ type: "goto", p: c, text: "Va au repaire des voyous", r: 35, thugs: diff * 2 }, { type: "kill", text: "Élimine les voyous" }, { type: "lose", text: "Sème la police" }, { type: "talk", text: "Reviens voir le commerçant", lines: ["Commerçant : Le quartier est calme grâce à toi. Voilà ta paie."] }] }; }
  if (type === "auto") { const spot = pickR(WORLD.parkSpots.length ? WORLD.parkSpots : [[300, 300, 0]]), car = diff === 3 ? "super" : diff === 2 ? "luxe" : "sport";
    return { t: "Voiture à récupérer", reward: R, label: stars + " « Récupère ma " + VT[car].name + " » — " + fmt(R), intro: ["Collectionneur : On m'a pris ma " + VT[car].name + ". Elle est garée, gardée par des voyous. Ramène-la ici, sans une égratignure."],
      steps: () => [{ type: "goto", p: [spot[0], spot[1]], text: "Va à la voiture", r: 30, thugs: diff > 1 ? diff : 0 }, { type: "steal", car, p: [spot[0] + 4, spot[1]], text: "Prends la " + VT[car].name },
        { type: "drive", p: [n.x, n.z], text: "Ramène-la au collectionneur", r: 9, noWanted: true }, { type: "talk", text: "Rends la voiture", lines: ["Collectionneur : Magnifique ! Voici ton argent."] }] }; }
  const dest = pickR(WORLD.venues.filter(v => v.door && Math.hypot(v.door[0] - n.x, v.door[1] - n.z) > 400)), lim = [150, 110, 80][diff - 1];
  return { t: "Colis urgent", reward: R, limit: lim, label: stars + " « Un colis urgent à livrer en " + lim + " s » — " + fmt(R), intro: ["Coursier : Livre ça à " + dest.name + ". Vite !"],
    steps: () => [{ type: "goto", p: at(dest), text: "Livre le colis à " + dest.name, r: 6 }] };
}
function givers(dt) {
  if (G.world !== "real") return;
  if ((G.giverT = (G.giverT || 0) - dt) > 0) return; G.giverT = 5;
  for (let i = QGIVERS.length - 1; i >= 0; i--) { const n = QGIVERS[i]; if (!NPCS.includes(n) || n.mode === "down" || n.mode === "gone" || n.mode === "flee") { n.giver = null; QGIVERS.splice(i, 1); } }
  while (QGIVERS.length < 5) {
    const n = pickR(NPCS.filter(n => n.mode === "walk" && !n.life && !n.giver && !n.temp)); if (!n) break;
    const diff = 1 + ((Math.random() * 3) | 0); n.giver = makeGiverQuest(n, diff); n.giver.diff = diff; QGIVERS.push(n);
  }
}
function questOffers(offer, p) {
  if (G.world !== "real" || PL.mode !== "foot") return;
  if (!QUEST && !MIS) for (const n of QGIVERS) { const d = Math.hypot(n.x - p[0], n.z - p[2]); if (d < 2.6) offer("Quête : " + n.giver.label, () => giverStart(n), d - .5); }
  const m = storyMarker(); if (m && !MIS && Math.hypot(m.x - p[0], m.z - p[2]) < 3.5) { const c = STORY[m.i]; offer("★ Histoire · chapitre " + (m.i + 1) + " : " + c.t + " (avec " + c.who + ")", () => questStart(Object.assign({ story: true, n: m.i }, c)), 0); }
}
function giverStart(n) {
  const q = n.giver; n.giver = null; QGIVERS.splice(QGIVERS.indexOf(n), 1); n.mode = "talk"; n.timer = 9999; n.questFix = true;
  questStart(Object.assign({ giver: n }, q));
  if (QUEST && q.limit) QUEST.limit = q.limit;
}
// le voleur à pied (quêtes « objet volé »)
function thiefStep(s, p) {
  if (!s.n) { const a = Math.random() * 6.28, n = { look: Object.assign(randLook(), { jacket: [.2, .2, .22], top: "hoodie" }), mode: "robber", x: p[0] + Math.cos(a) * 45, y: 0, z: p[2] + Math.sin(a) * 45, yaw: 0, ph: 0, timer: 999, vx: 0, vy: 0, vz: 0, rot: 0, say: "", sayT: 0, spd: 1.3, temp: true, life: true, armed: s.armed, hp: 100, dest: [p[0] + Math.cos(a) * 400, p[2] + Math.sin(a) * 400], loot: 0, qThief: true };
    [n.x, n.z] = freeSpot(n.x, n.z); NPCS.push(n); s.n = n; say(n, "Hahaha !", 2); }
  const n = s.n; if (n.mode === "gone") { questFail("le voleur s'est échappé"); return false; }
  if (n.mode === "down" || n.mode === "hurt" || (n.mode === "fight" && n.hp < 60)) { QUEST.item = [n.x + 1, n.z]; return true; }
  if (Math.hypot(n.x - p[0], n.z - p[2]) > 500) { questFail("le voleur s'est échappé"); return false; }
  return false;
}
function questTick2(dt) {          // étapes qui ont besoin d'un suivi à part
  if (!QUEST) return;
  const s = QUEST.steps[QUEST.i]; if (!s) return;
  if (s.type === "thief") { G.missionText = "! " + s.text + " · " + (s.n ? Math.round(Math.hypot(s.n.x - PL.x, s.n.z - PL.z)) + " m" : ""); if (thiefStep(s, playerPos())) { QUEST.i++; sfx("chime"); stepBegin(); } }
  if (QUEST && QUEST.limit) { QUEST.limit -= dt; G.missionText += " · " + Math.max(0, Math.ceil(QUEST.limit)) + " s"; if (QUEST.limit <= 0) questFail("trop tard"); }
}
function questBlips(out) {
  for (const n of QGIVERS) out.push({ x: n.x, z: n.z, t: "!", col: [1, .85, .2], name: "Quête : " + n.giver.t });
  const m = storyMarker(); if (m) out.push({ x: m.x, z: m.z, t: "★", col: [1, .45, .9], name: "Histoire : chapitre " + (m.i + 1) + " — " + STORY[m.i].t, edge: true });
  const q = questPoint(); if (q) out.push({ x: q[0], z: q[1], dot: QUEST.story ? "#ff6ad5" : "#ffd84a", edge: true, big: true, name: QUEST.t });
}
function questDraw() {
  if (G.world !== "real") return;
  const p = playerPos();
  for (const n of QGIVERS) if (Math.abs(n.x - p[0]) < 70 && Math.abs(n.z - p[2]) < 70) { pBox(n.x, 2.55 + Math.sin(G.t * 3) * .12, n.z, G.t * 2, .16, .5, .16, 1, .85, .2, 2); pBox(n.x, 2.15 + Math.sin(G.t * 3) * .12, n.z, G.t * 2, .16, .16, .16, 1, .85, .2, 2); }
  const m = storyMarker(); if (m && Math.abs(m.x - p[0]) < 150 && Math.abs(m.z - p[2]) < 150) drawMarker(m.x, 0, m.z, [1, .45, .9], 1.3);
  const q = questPoint(); if (q && Math.hypot(q[0] - p[0], q[1] - p[2]) > 6) drawBeam(q[0], q[1], QUEST.story ? [1, .45, .9] : [1, .85, .2]);
  if (QUEST && QUEST.item) { const [x, z] = QUEST.item; pBox(x, .3 + Math.sin(G.t * 3) * .1, z, G.t, .6, .4, .4, .85, .55, .15); }
}
function questApp() {
  const it = [{ label: QUEST ? "En cours : " + QUEST.t + " — " + (G.missionText || "") : "Aucune quête en cours" }];
  if (QUEST) it.push({ label: "Abandonner la quête", act: () => { questFail("abandonnée"); questApp(); }, keep: true });
  for (const n of QGIVERS) it.push({ label: n.giver.label + " · " + Math.round(Math.hypot(n.x - PL.x, n.z - PL.z)) + " m", act: () => { GS.wp = { x: n.x, z: n.z, name: "Quête : " + n.giver.t }; toast("GPS : quête marquée"); }, keep: true });
  it.push({ label: "‹ Accueil", act: phone, keep: true });
  phoneMenu("QUÊTES", it);
}

APPS.splice(APPS.length - 1, 0, { id: "bag", n: "Sac", i: "🎒", c: "#8a5a2b", act: () => bagApp() }, { id: "quest", n: "Quêtes", i: "❗", c: "#d4a017", act: () => questApp() },
  { id: "story", n: "Histoire", i: "📖", c: "#a0459c", act: () => { storyRecap(); phonify(); } });
