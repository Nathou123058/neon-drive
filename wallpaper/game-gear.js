"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · équipement, menu Échap, renforts
   Grenades, pilules (dégâts ×2, vie ×2, vitesse ×2), améliorations
   d'armes (lunette, silencieux, chargeur), armure lourde, trousses de
   soin, boutique en ligne du PC de la maison, menu Échap (volume,
   options, commandes, réinitialiser), motos de police avec passager
   armé, jeeps à mitrailleuse, vedettes de police armées, chasseurs
   ennemis avec missiles, barrages routiers.
   ===================================================================== */

/* ---------- réglages (gardés même si on réinitialise la partie) ---------- */
const SET_KEY = "neondrive.settings.v1";
const SET = { vol: 1, shake: true, invFly: false, hints: true };
try { Object.assign(SET, JSON.parse(localStorage.getItem(SET_KEY) || "{}")); } catch (e) { }
window.GVOL = SET.vol;
function saveSet() { window.GVOL = SET.vol; try { localStorage.setItem(SET_KEY, JSON.stringify(SET)); } catch (e) { } }

/* ---------- objets ---------- */
const PILLS = { dmg: { name: "Rage", info: "dégâts ×2", col: "#ff5a5a", price: 400 }, hp: { name: "Titan", info: "vie ×2", col: "#5aff8a", price: 400 }, spd: { name: "Éclair", info: "vitesse ×2", col: "#5ac8ff", price: 300 } };
const BUFF = { dmg: 0, hp: 0, spd: 0 };
const buffOn = k => BUFF[k] > 0;
function usePill(k) {
  GS.pills = GS.pills || {}; if (!GS.pills[k]) { toast("Tu n'as pas de pilule " + PILLS[k].name); return; }
  GS.pills[k]--; BUFF[k] = 60; sfx("chime"); toast("Pilule " + PILLS[k].name + " : " + PILLS[k].info + " pendant 60 s", PILLS[k].col);
}
function useMedkit() { if (!GS.medkit) { toast("Pas de trousse de soin"); return; } if (GS.hp >= 100) { toast("Tu es déjà en pleine forme"); return; } GS.medkit--; GS.hp = 100; sfx("chime"); toast("Soigné !", "#7dff7a"); }
const MODS = { scope: { name: "Lunette de précision", info: "tir plus précis et plus loin", price: 800 }, sil: { name: "Silencieux", info: "les coups de feu s'entendent moins", price: 1200 }, mag: { name: "Chargeur grande capacité", info: "+50 % de balles par chargeur", price: 1000 } };
const modOn = (id, m) => !!(GS.mods && GS.mods[id] && GS.mods[id][m]);
const magOf = id => { const w = WEAPONS[id]; return w && w.mag ? Math.round(w.mag * (modOn(id, "mag") ? 1.5 : 1)) : 0; };
// l'arme réellement utilisée (améliorations + pilule de rage)
function effW(id) {
  const w0 = WEAPONS[id] || WEAPONS.fist, w = Object.assign({}, w0);
  if (buffOn("dmg")) w.dmg = w0.dmg * 2;
  if (modOn(id, "scope")) { w.spread = (w0.spread || 0) * .4; w.range = w0.range * 1.5; }
  if (modOn(id, "sil")) w.vol = (w0.vol || .6) * .35;
  w.mag = magOf(id) || w0.mag; return w;
}
function gearItems(shopName) {
  armsInit(); GS.mods = GS.mods || {}; GS.pills = GS.pills || {};
  const it = [];
  it.push({ label: "Trousse de soin (tu en as " + (GS.medkit || 0) + ") — " + fmt(150), act: () => buy(150, () => { GS.medkit = (GS.medkit || 0) + 1; }), keep: true });
  for (const k in PILLS) it.push({ label: "Pilule " + PILLS[k].name + " (" + PILLS[k].info + ", 60 s) · tu en as " + (GS.pills[k] || 0) + " — " + fmt(PILLS[k].price), act: () => buy(PILLS[k].price, () => { GS.pills[k] = (GS.pills[k] || 0) + 1; }), keep: true });
  it.push({ label: "Grenades ×3 (touche 7) · tu en as " + (GS.arms.grenade || 0) + " — " + fmt(300), act: () => buy(300, () => { GS.arms.grenade = (GS.arms.grenade || 0) + 3; }), keep: true });
  it.push({ label: "Gilet pare-balles (" + Math.round(GS.armor) + ") — " + fmt(500), act: () => buy(500, () => { GS.armor = Math.max(GS.armor, 100); }), keep: true });
  it.push({ label: "Armure lourde (200 de protection) — " + fmt(2500), act: () => buy(2500, () => { GS.armor = 200; toast("Armure lourde équipée", "#7dff7a"); }), keep: true });
  for (const id of ["pistol", "smg", "shotgun", "rifle"]) if (GS.arms[id] != null) for (const m in MODS) if (!modOn(id, m))
    it.push({ label: MODS[m].name + " pour " + WEAPONS[id].name + " (" + MODS[m].info + ") — " + fmt(MODS[m].price), act: () => buy(MODS[m].price, () => { GS.mods[id] = GS.mods[id] || {}; GS.mods[id][m] = 1; toast(MODS[m].name + " installé(e) sur " + WEAPONS[id].name, "#7dff7a"); }), keep: true });
  void shopName; return it;
}
function pcShop() {
  armsInit(); const it = [{ label: "— Livré à domicile en 1 minute… ou tout de suite ! —" }];
  for (const id of WORDER.slice(1)) { const w = WEAPONS[id]; if (w.throw) continue;
    if (GS.arms[id] == null) it.push({ label: w.name + " — " + fmt(Math.round(w.price * 1.1)), act: () => buy(Math.round(w.price * 1.1), () => { GS.arms[id] = w.melee ? 1 : w.ammoPack; toast(w.name + " livrée !", "#7dff7a"); }), keep: true });
    else if (!w.melee) it.push({ label: "Munitions " + w.name + " (+" + w.ammoPack + ") — " + fmt(Math.round(w.ammoPrice * 1.1)) + " · tu as " + ammoOf(id), act: () => buy(Math.round(w.ammoPrice * 1.1), () => { GS.arms[id] += w.ammoPack; }), keep: true }); }
  it.push(...gearItems("pc")); it.push({ label: "Fermer", act: closeMenu });
  openMenu("PC · BOUTIQUE EN LIGNE", it);
}
function bagApp() {
  GS.pills = GS.pills || {}; armsInit();
  const it = [{ label: "Argent : " + fmt(GS.money) + " · Vie " + Math.round(GS.hp) + " · Armure " + Math.round(GS.armor || 0) }];
  it.push({ label: "Trousse de soin ×" + (GS.medkit || 0) + (GS.medkit ? " → utiliser" : ""), act: GS.medkit ? () => { useMedkit(); bagApp(); } : null, keep: true });
  for (const k in PILLS) it.push({ label: "Pilule " + PILLS[k].name + " (" + PILLS[k].info + ") ×" + (GS.pills[k] || 0) + (BUFF[k] > 0 ? " · active " + Math.ceil(BUFF[k]) + " s" : GS.pills[k] ? " → avaler" : ""), act: GS.pills[k] ? () => { usePill(k); bagApp(); } : null, keep: true });
  it.push({ label: "Grenades ×" + (GS.arms.grenade || 0) + " (touche 7, puis clic / Ctrl pour lancer)" });
  for (const id of ["pistol", "smg", "shotgun", "rifle"]) if (GS.arms[id] != null) { const m = Object.keys(MODS).filter(k => modOn(id, k)).map(k => MODS[k].name); it.push({ label: WEAPONS[id].name + " : " + ammoOf(id) + " balles" + (m.length ? " · " + m.join(", ") : "") }); }
  it.push({ label: "‹ Accueil", act: phone, keep: true });
  phoneMenu("SAC", it);
}

/* ---------- grenades ---------- */
const GREN = [];
function throwGrenade(dir) {
  const o = [PL.x + Math.sin(PL.yaw) * .5, PL.y + 1.6, PL.z - Math.cos(PL.yaw) * .5];
  GREN.push({ x: o[0], y: o[1], z: o[2], vx: dir[0] * 15, vy: 5 + dir[1] * 10, vz: dir[2] * 15, t: 2.3 }); W8.swing = .3; noise(.15, .4, "bandpass", 700, 300);
}
function grenUpdate(dt) {
  for (let i = GREN.length - 1; i >= 0; i--) {
    const g = GREN[i]; g.t -= dt; g.vy -= 9.8 * dt;
    const nx = g.x + g.vx * dt, nz = g.z + g.vz * dt; let hitW = false;
    if (G.world === "inside" && INT) { if (Math.abs(nx) > INT.w / 2 - .2) { g.vx *= -.5; hitW = true; } if (Math.abs(nz) > INT.d / 2 - .2) { g.vz *= -.5; hitW = true; } }
    else forBoxes(nx, nz, (bx, bz, bw, bd, bh) => { if (!hitW && g.y < bh && Math.abs(nx - bx) < bw / 2 && Math.abs(nz - bz) < bd / 2) { hitW = true; if (Math.abs(g.x - bx) >= bw / 2) g.vx *= -.4; else g.vz *= -.4; } });
    if (!hitW) { g.x = nx; g.z = nz; }
    g.y += g.vy * dt; const gh = G.world === "inside" ? 0 : groundInfo(g.x, g.z, g.y).h;
    if (g.y < gh + .1) { g.y = gh + .1; g.vy = Math.abs(g.vy) > 2 ? -g.vy * .35 : 0; g.vx *= .6; g.vz *= .6; }
    if (g.t <= 0) { GREN.splice(i, 1); if (G.world === "inside") { insideBoom([g.x, g.y, g.z]); } else explode([g.x, g.y, g.z], 9, true); }
  }
}
function insideBoom(pt) {
  sfx("explode"); G.shake = Math.max(G.shake, 1.2); BOOM.push({ x: pt[0], y: Math.max(.5, pt[1]), z: pt[2], t: 0 });
  for (const u of UNITS) if (u.world === "inside" && u.mode !== "down" && Math.hypot(u.x - pt[0], u.z - pt[2]) < 7) unitDown(u, true);
  const d = Math.hypot(PL.x - pt[0], PL.z - pt[2]); if (d < 7) { hurt(60 * (1 - d / 7), "grenade"); PL.down = 1.5; }
  if (INT && (INT.kind === "bank" || INT.kind === "shop" || INT.kind === "police")) setWanted(Math.max(GS.wanted, 3));
}
function grenDraw() { for (const g of GREN) pSph(g.x, g.y, g.z, G.t * 8, .14, .16, .14, [.25, .3, .2], g.t < .6 && Math.floor(G.t * 10) % 2 ? 1.5 : 0); }

/* ---------- le menu Échap ---------- */
function pauseMenu(sel) {
  const pct = Math.round(SET.vol * 100), bar = "█".repeat(Math.round(SET.vol * 10)) + "░".repeat(10 - Math.round(SET.vol * 10));
  const it = [
    { label: "▶ Reprendre la partie", act: () => closeMenu() },
    { label: "Volume du jeu : " + bar + " " + pct + " %  (← →)", act: () => { }, adj: d => { SET.vol = clamp(Math.round((SET.vol + d * .1) * 10) / 10, 0, 1); saveSet(); sfx("click"); }, keep: true },
    { label: "Secousses de l'écran : " + (SET.shake ? "oui" : "non"), act: () => { SET.shake = !SET.shake; saveSet(); pauseMenu(2); }, keep: true },
    { label: "Avion / hélico — ESPACE descend, MAJ monte : " + (SET.invFly ? "oui" : "non"), act: () => { SET.invFly = !SET.invFly; saveSet(); pauseMenu(3); }, keep: true },
    { label: "Aides à l'écran (commandes en bas à droite) : " + (SET.hints ? "oui" : "non"), act: () => { SET.hints = !SET.hints; saveSet(); pauseMenu(4); }, keep: true },
    { label: "Commandes du clavier", act: () => keysMenu(), keep: true },
    { label: "L'histoire : " + storyTitle(), act: () => storyRecap(), keep: true },
    { label: "Sauvegarder maintenant", act: () => { saveGame(); toast("Partie sauvegardée"); sfx("chime"); }, keep: true },
    { label: "Sauvegardes : changer / nouvelle partie", act: () => savesMenu(), keep: true },
    { label: "Réinitialiser la partie…", act: () => resetConfirm(), keep: true },
    { label: "Quitter le jeu (retour au bureau)", act: () => { closeMenu(); exitCockpit(); } }
  ];
  openMenu("PAUSE", it); MENU.pause = true; if (sel != null) MENU.sel = sel;
}
function keysMenu() {
  const L = ["← → ↑ ↓ ou Z Q S D (ou W A S D) : se déplacer / conduire", "MAJ : courir, turbo · ESPACE : sauter, frein à main, monter (avion)", "E ou F : entrer, sortir, parler, acheter, voler une voiture",
    "Clic ou Ctrl : tirer · 1 à 6 : armes · 7 : grenades", "C : changer de vue · G : regarder derrière · H : klaxon · R : radio", "M : carte · P : téléphone (GPS, sac, quêtes, histoire…)", "Échap : ce menu · X : quitter le jeu"];
  const it = L.map(l => ({ label: l })); it.push({ label: "‹ Retour", act: () => pauseMenu(5), keep: true });
  openMenu("COMMANDES", it); MENU.pause = true;
}
function resetConfirm() {
  openMenu("TOUT RECOMMENCER ?", [{ label: "Argent, maisons, voitures, armes et histoire seront effacés." }, { label: "✔ Confirmer : effacer ma partie", act: () => resetGame() }, { label: "✖ Annuler", act: () => pauseMenu(9), keep: true }]);
  MENU.pause = true; MENU.sel = 2;
}
/* ---------- plusieurs sauvegardes ---------- */
function savesMenu() {
  if (typeof SLOTS === "undefined" || !SLOTS) { toast("Sauvegardes indisponibles"); return; }
  const it = [{ label: "Choisis ta partie (triées : la plus avancée en haut) :" }];
  for (const { s, i } of slotsSorted()) {
    const d = s.data || {}, own = d.owned ? Object.keys(d.owned).length : 0, homes = d.homes ? Object.keys(d.homes).length : 0, money = Math.round(d.money == null ? 500 : d.money), cur = i === SLOTS.active;
    it.push({ label: (cur ? "▶ " : "") + (s.name || ("Partie " + (i + 1))) + " — " + money.toLocaleString("fr-FR") + " $ · " + own + " commerces · " + homes + " maisons" + (cur ? "  (en cours)" : ""), act: () => cur ? closeMenu() : slotLoad(i), keep: !cur });
  }
  it.push({ label: "➕ Nouvelle partie", act: () => slotNew(), keep: true });
  if (SLOTS.slots.length > 1) it.push({ label: "🗑 Supprimer la partie en cours", act: () => savesDeleteConfirm(), keep: true });
  it.push({ label: "‹ Retour", act: () => pauseMenu(8), keep: true });
  openMenu("SAUVEGARDES", it); MENU.pause = true; MENU.sel = 1;
}
function savesDeleteConfirm() {
  openMenu("SUPPRIMER CETTE PARTIE ?", [{ label: "Cette sauvegarde sera définitivement effacée." }, { label: "✔ Confirmer", act: () => slotDelete(SLOTS.active) }, { label: "✖ Annuler", act: () => savesMenu(), keep: true }]);
  MENU.pause = true; MENU.sel = 2;
}
function slotLoad(i) {
  if (!SLOTS || i === SLOTS.active) { closeMenu(); return; }
  saveGame();                               // garde la partie en cours
  SLOTS.active = i; serializeSlots();
  G.noSave = true; toast("Chargement de la partie…"); closeMenu();
  setTimeout(() => location.reload(), 800);
}
function slotNew() {
  if (!SLOTS) return;
  saveGame();
  SLOTS.slots.push({ name: "Partie " + (SLOTS.slots.length + 1), data: {}, stamp: Date.now() }); SLOTS.active = SLOTS.slots.length - 1; serializeSlots();
  G.noSave = true; toast("Nouvelle partie…"); closeMenu();
  setTimeout(() => location.reload(), 800);
}
function slotDelete(i) {
  if (!SLOTS || SLOTS.slots.length <= 1) { toast("Il faut au moins une partie."); return; }
  const wasActive = i === SLOTS.active;
  SLOTS.slots.splice(i, 1);
  if (SLOTS.active >= SLOTS.slots.length) SLOTS.active = SLOTS.slots.length - 1; else if (i < SLOTS.active) SLOTS.active--;
  serializeSlots();
  if (wasActive) { G.noSave = true; toast("Partie supprimée…"); closeMenu(); setTimeout(() => location.reload(), 800); } else savesMenu();
}
function resetGame() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { }
  G.noSave = true; toast("Partie effacée"); closeMenu();
  setTimeout(() => location.reload(), 300);
}
function pauseInput() {
  const it = MENU.items[MENU.sel];
  if (it && it.adj && (kp("L") || kp("R"))) { it.adj(kp("R") ? 1 : -1); pauseMenu(MENU.sel); return; }
  menuInput();
}

/* ---------- la boucle « équipement » ---------- */
function gearUpdate(dt) {
  for (const k in BUFF) if (BUFF[k] > 0) { BUFF[k] -= dt; if (BUFF[k] <= 0) { BUFF[k] = 0; toast("Effet de la pilule " + PILLS[k].name + " terminé"); } }
  if (!SET.shake) G.shake = 0;
  grenUpdate(dt);
  if (G.world === "inside" && GS.wanted > 0 && GS.wanted <= 3 && !ROB && !UNITS.some(u => u.world === "inside" && u.mode === "chase")) {   // se cacher dans un bâtiment
    GS.evade = (GS.evade || 0) + dt; const need = 12 + GS.wanted * 8; G.missionText = G.missionText || "Caché : la police perd ta trace… " + Math.max(0, Math.ceil(need - GS.evade)) + " s";
    if (GS.evade > need) { setWanted(0); toast("Tu t'es caché : la police a perdu ta trace", "#7dff7a"); }
  }
  if (G.world !== "real") return;
  copBikes(dt); jeepGunners(dt); seaPolice(dt); jetHunters(dt); missiles(dt); roadblocks(dt); baseRestock(dt);
}
function gearDraw() { grenDraw(); missileDraw(); }
function gearHud() {
  let el = document.getElementById("gBuff");
  if (!el) { el = document.createElement("div"); el.id = "gBuff"; el.style.cssText = "font-size:16px;margin-top:4px;text-shadow:0 2px 0 #000"; const t = document.getElementById("gTop"); if (!t) return; t.appendChild(el); }
  const s = Object.keys(BUFF).filter(k => BUFF[k] > 0).map(k => `<span style="color:${PILLS[k].col}">● ${PILLS[k].name} ${Math.ceil(BUFF[k])} s</span>`).join(" ") + (GS.arms && GS.cur === "grenade" ? " · grenades " + (GS.arms.grenade || 0) : "");
  if (el._s !== s) { el._s = s; el.innerHTML = s; }
}

/* ---------- motos de police : le passager tire ---------- */
function drawPassenger(v, F) {
  const lk = v.passenger, top = lk.jacket || lk.shirt;
  pSegC(fPt(F, 0, 1.02, .62), fPt(F, 0, 1.5, .4), .4, top);
  pLC(F, 0, 1.69, .32, .28, .3, .3, lk.hat || [.1, .1, .12]);
  for (const s of [-1, 1]) pSegC(fPt(F, s * .16, .95, .62), fPt(F, s * .24, .45, .45), .14, lk.pants);
  const a = (v.aimYaw == null ? 0 : v.aimYaw) - v.yaw, hx = Math.sin(a) * .7, hz = -Math.cos(a) * .7;
  pSegC(fPt(F, .2, 1.42, .4), fPt(F, .2 + hx, 1.4, .4 + hz), .1, top); pSegC(fPt(F, .2 + hx, 1.43, .4 + hz), fPt(F, .2 + hx * 1.35, 1.45, .4 + hz * 1.35), .06, [.08, .08, .09]);
}
function copBikes(dt) {
  const p = playerPos();
  for (const v of VEHS) if (v.type === "policeMoto" && v.passenger && v.ai && v.ai.mode === "chase" && v.world === "real") {
    v.aimYaw = yawTo(p[0] - v.x, p[2] - v.z); const d = Math.hypot(p[0] - v.x, p[2] - v.z);
    if (GS.wanted >= 2 && d < 35 && (v.shootT = (v.shootT || 1) - dt) <= 0) { v.shootT = 1.1 + Math.random() * .5;
      const o = [v.x, v.y + 1.5, v.z]; shootFx(o, [p[0] + rnd(-1, 1), p[1] + 1.2, p[2] + rnd(-1, 1)], true); gunSound(WEAPONS.pistol);
      if (Math.random() < .25 * (1 - d / 50)) gotShot(9, "touché par la police à moto"); }
  }
}
function gotShot(dmg, why) { const pv = PL.mode === "car" ? PL.veh : null; if (pv && pv.T.tank) { pv.dmg = Math.min(1, pv.dmg + .005); return; } if (pv && pv.T.jet && !pv.onGround) { pv.dmg = Math.min(1, pv.dmg + .03); if (pv.dmg >= 1) jetCrash(pv); return; } hurt(pv ? dmg * .7 : dmg, why); if (pv) pv.dmg = Math.min(1, pv.dmg + .02); }

/* ---------- jeeps militaires à mitrailleuse ---------- */
function drawMilJeep(v, F, pc, lod) {
  const t = v.type; v.type = "jeep"; v.T = VT.jeep; drawVehicle(v, lod); v.type = t; v.T = VT[t];
  if (lod >= 2) return;
  const a = (v.aimYaw == null ? v.yaw : v.aimYaw) - v.yaw, G2 = mkF(F.x, F.y, F.z, v.yaw + a, 0, 0);
  pCyl(fPt(F, 0, 1.2, 1.2), fPt(F, 0, 2.05, 1.2), .14, [.15, .15, .14]);
  const gp = [v.x + Math.sin(v.yaw) * -1.2, v.y + 2.15, v.z - Math.cos(v.yaw) * -1.2];
  pCyl(gp, [gp[0] + Math.sin(v.yaw + a) * 1.5, gp[1] + .05, gp[2] - Math.cos(v.yaw + a) * 1.5], .12, [.1, .1, .1]);
  if (v.gunner) drawHuman(gp[0] - Math.sin(v.yaw + a) * .55, v.y + .75, gp[2] + Math.cos(v.yaw + a) * .55, v.yaw + a, v.gunner, 0, 0, "aim2", 0, 0, lod ? 1 : 0, null);
  void G2;
}
function jeepGunners(dt) {
  const p = playerPos();
  for (const v of VEHS) if (v.type === "milJeep" && v.ai && v.ai.mode === "chase" && v.world === "real" && v.dmg < 1) {
    const want = yawTo(p[0] - v.x, p[2] - v.z); v.aimYaw = (v.aimYaw == null ? v.yaw : v.aimYaw) + angDiff(want, v.aimYaw == null ? v.yaw : v.aimYaw) * Math.min(1, dt * 3);
    const d = Math.hypot(p[0] - v.x, p[2] - v.z);
    if (GS.wanted >= 5 && d < 75 && (v.shootT = (v.shootT || 0) - dt) <= 0) { v.shootT = .14;
      const o = [v.x + Math.sin(v.aimYaw) * 1.5, v.y + 2.2, v.z - Math.cos(v.aimYaw) * 1.5]; shootFx(o, [p[0] + rnd(-2, 2), p[1] + 1.1, p[2] + rnd(-2, 2)], Math.random() < .3);
      if (Math.random() < .3) gunSound({ vol: .45 }); if (Math.random() < .07 * (1 - d / 100)) gotShot(7, "mitraillé par l'armée"); }
  }
}

/* ---------- vedettes de police armées (3 étoiles et plus, quand on est sur l'eau) ---------- */
function drawGunboat(v, F, pc) {
  const L = v.T.len, Wd = v.T.w;
  pL(F, 0, .6, 0, Wd, 1.3, L * .8, pc[0], pc[1], pc[2], -10); pLX(F, 0, .7, -L * .45, 0, .5, Wd * .8, 1.1, L * .25, pc[0], pc[1], pc[2], -10);
  pL(F, 0, .85, 0, Wd + .06, .35, L * .8, .12, .25, .7); pL(F, 0, 1.6, .8, Wd * .7, 1.5, 3.4, .92, .92, .95); pL(F, 0, 1.85, -.95, Wd * .65, .7, .08, .1, .12, .15, -1);
  const b = Math.floor(G.t * 4) % 2; pL(F, -.4, 2.45, .8, .5, .15, .25, 1, .1, .1, b ? 2.5 : .1); pL(F, .4, 2.45, .8, .5, .15, .25, .15, .3, 1, b ? .1 : 2.5);
  pCyl(fPt(F, 0, 1.25, -L * .3), fPt(F, 0, 1.9, -L * .3), .2, [.2, .2, .2]); const a = (v.aimYaw == null ? v.yaw : v.aimYaw);
  const gp = fPt(F, 0, 1.95, -L * .3); pCyl(gp, [gp[0] + Math.sin(a) * 1.8, gp[1], gp[2] - Math.cos(a) * 1.8], .14, [.1, .1, .1]);
  for (const [x, z] of [[.6, 2.8], [-.6, -L * .3 + .8]]) { const q = fPt(F, x, .9, z); drawHuman(q[0], q[1], q[2], a, v.crew || GS.look, 0, 0, "aim2", 0, 0, 1, { weapon: "rifle" }); }
}
function seaPolice(dt) {
  const p = playerPos(), jetSea = PL.mode === "car" && PL.veh.T.jet && !PL.veh.onGround, wet = (PL.mode === "car" && PL.veh.T.boat) || (PL.mode === "foot" && PL.swim) || (jetSea && groundInfo(p[0], p[2], 0).water) || (!jetSea && p[1] < 5 && coastNear(p));
  const boats = VEHS.filter(v => v.type === "gunboat" && v.ai);
  if (wet && GS.wanted >= 3 && boats.length < 2 && (G.seaT = (G.seaT || 0) - dt) <= 0) {
    G.seaT = 6;
    for (let t = 0; t < 30; t++) { const a = Math.random() * 6.28, d = 220 + Math.random() * 120, x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d;
      if (groundInfo(x, z, 0).water) { const v = newVeh("gunboat", x, z, yawTo(p[0] - x, p[2] - z), { unit: true, siren: true, paint: [.95, .95, .97], crew: Object.assign(randLook(), UNIFORM.cop) }); v.ai = { mode: "sea", t: 0 }; break; } }
  }
  for (const v of boats) {
    if (v.world !== "real") continue;
    const leave = !wet || GS.wanted < 3 || v.dmg >= 1, dx = p[0] - v.x, dz = p[2] - v.z, d = Math.hypot(dx, dz);
    let want = leave ? yawTo(-dx, -dz) : d > 35 ? yawTo(dx, dz) : yawTo(dx, dz) + 1.3;
    const fx = Math.sin(v.yaw), fz = -Math.cos(v.yaw), sp = v.dmg >= 1 ? 0 : leave ? 18 : clamp(d * .5, 8, 26);
    if (!groundInfo(v.x + fx * 25, v.z + fz * 25, 0).water) want = v.yaw + 1.2;               // la côte : on tourne
    v.yaw += clamp(angDiff(want, v.yaw), -1, 1) * dt * .9;
    const nx = v.x + Math.sin(v.yaw) * sp * dt, nz = v.z - Math.cos(v.yaw) * sp * dt;
    if (groundInfo(nx, nz, 0).water) { v.x = nx; v.z = nz; }
    v.vx = Math.sin(v.yaw) * sp; v.vz = -Math.cos(v.yaw) * sp; v.speed = sp; v.y = Math.sin(G.t * 1.6 + v.id) * .1; v.pitch = -Math.min(.12, sp * .004); v.roll = Math.sin(G.t * 1.2 + v.id) * .03;
    if (sp > 6 && Math.random() < dt * 25) SMOKE.push({ x: v.x - Math.sin(v.yaw) * v.T.len * .5 + rnd(-1, 1), y: .06, z: v.z + Math.cos(v.yaw) * v.T.len * .5 + rnd(-1, 1), s: .35, life: 1.6, foam: true });
    v.aimYaw = yawTo(dx, dz);
    const d3 = Math.hypot(dx, dz, p[1] - v.y);
    if (!leave && d3 < (jetSea ? 280 : 80) && (v.shootT = (v.shootT || 1) - dt) <= 0) { v.shootT = .5 + Math.random() * .4;
      const o = [v.x, v.y + 2, v.z]; shootFx(o, [p[0] + rnd(-1.5, 1.5), p[1] + 1, p[2] + rnd(-1.5, 1.5)], true); gunSound(WEAPONS.rifle);
      if (Math.random() < .18 * (1 - d3 / (jetSea ? 320 : 95))) gotShot(9, "touché depuis la vedette"); }
    if (leave && d > 400 && !nearCam(v, 300)) { v.ai = null; VEHS.splice(VEHS.indexOf(v), 1); }
  }
}

/* ---------- chasseurs ennemis et missiles (si on vole un avion) ---------- */
const MISS = [];
function jetHunters(dt) {
  const me = PL.mode === "car" && PL.veh.T.jet && !PL.veh.onGround ? PL.veh : null, list = VEHS.filter(v => v.ai && v.ai.mode === "dog");
  if (me && GS.wanted >= 4 && list.length < (GS.wanted >= 6 ? 4 : 3) && (G.dogT = (G.dogT || 3) - dt) <= 0) {
    G.dogT = GS.wanted >= 6 ? 6 : 9; const a = Math.random() * 6.28, v = newVeh("jet", me.x + Math.cos(a) * 1200, me.z + Math.sin(a) * 1200, 0, { unit: true, paint: [.3, .32, .35] });
    Object.assign(v, { y: Math.max(150, me.y + 50), speed: 170, onGround: false, throttle: 1 }); v.ai = { mode: "dog", t: 0, fireT: 6 }; v.yaw = yawTo(me.x - v.x, me.z - v.z);
    toast("Des chasseurs de l'armée décollent pour t'abattre !", "#ff5a6a");
  }
  for (const v of list) {
    const ai = v.ai; ai.t += dt;
    if (v.dmg >= 1) { v.ai = null; v.onGround = false; continue; }                       // abattu : il tombe (physique normale)
    const tgt = me && GS.wanted >= 4 ? [me.x - Math.sin(me.yaw) * 60, me.y + 5, me.z + Math.cos(me.yaw) * 60] : [v.x + Math.sin(v.yaw) * 500, 600, v.z - Math.cos(v.yaw) * 500];
    const dx = tgt[0] - v.x, dy = tgt[1] - v.y, dz = tgt[2] - v.z, hd = Math.hypot(dx, dz);
    const wy = yawTo(dx, dz), turn = clamp(angDiff(wy, v.yaw), -1, 1) * .8; v.yaw += turn * dt; v.bank = turn; v.roll = -turn * .9;
    v.pitch += (clamp(Math.atan2(dy, hd), -.5, .5) - v.pitch) * Math.min(1, dt * 1.5);
    const s = me ? clamp(Math.hypot(me.vx, me.vz, me.vy) + (hd > 200 ? 40 : 0), 120, 230) : 200, cp = Math.cos(v.pitch);
    v.vx = Math.sin(v.yaw) * cp * s; v.vz = -Math.cos(v.yaw) * cp * s; v.vy = Math.sin(v.pitch) * s; v.speed = s;
    v.x += v.vx * dt; v.z += v.vz * dt; v.y = Math.max(60, v.y + v.vy * dt); v.throttle = 1;
    if (me && GS.wanted >= 4) {
      const d = Math.hypot(me.x - v.x, me.y - v.y, me.z - v.z), face = Math.abs(angDiff(yawTo(me.x - v.x, me.z - v.z), v.yaw));
      if ((ai.fireT -= dt) <= 0 && d < 850 && face < .6) { ai.fireT = (GS.wanted >= 6 ? 3 : 5) + Math.random() * 2; MISS.push({ x: v.x, y: v.y - 1, z: v.z, yaw: v.yaw, pitch: v.pitch, s: 230, t: 12, lock: true }); toast("MISSILE ! Vire fort pour l'esquiver !", "#ff5a6a"); }
    } else if (ai.t > 25 && !nearCam(v, 900)) { VEHS.splice(VEHS.indexOf(v), 1); }
  }
}
function missiles(dt) {
  const me = PL.mode === "car" && PL.veh.T.jet && !PL.veh.onGround ? PL.veh : null;
  for (let i = MISS.length - 1; i >= 0; i--) {
    const m = MISS[i]; m.t -= dt; m.s = Math.min(360, m.s + dt * 70);
    if (me && m.lock) { const dx = me.x - m.x, dy = me.y - m.y, dz = me.z - m.z, hd = Math.hypot(dx, dz), wy = yawTo(dx, dz), da = angDiff(wy, m.yaw);
      if (Math.abs(da) > 1.3) m.lock = false;                                                 // trop serré : il décroche
      else { m.yaw += clamp(da, -1, 1) * 1.05 * dt; m.pitch += clamp(Math.atan2(dy, hd) - m.pitch, -.8, .8) * dt; }
      if (Math.floor(m.t * 6) !== Math.floor((m.t + dt) * 6)) tone("square", 1400, 1400, .04, .12);
      if (Math.hypot(dx, dy, dz) < 9) { MISS.splice(i, 1); explode([m.x, m.y, m.z], 6, false); me.dmg = Math.min(1, me.dmg + .55); G.shake = 1.5; if (me.dmg >= 1) jetCrash(me); continue; } }
    const cp = Math.cos(m.pitch); m.x += Math.sin(m.yaw) * cp * m.s * dt; m.z -= Math.cos(m.yaw) * cp * m.s * dt; m.y += Math.sin(m.pitch) * m.s * dt;
    if (Math.random() < dt * 30) SMOKE.push({ x: m.x, y: m.y, z: m.z, s: .5, life: 1.5, dark: false });
    if (m.t <= 0 || m.y < groundInfo(m.x, m.z, m.y).h) { MISS.splice(i, 1); if (m.t > 0) explode([m.x, Math.max(m.y, .5), m.z], 7, false); }
  }
}
function missileDraw() { for (const m of MISS) { const cp = Math.cos(m.pitch), d = [Math.sin(m.yaw) * cp, Math.sin(m.pitch), -Math.cos(m.yaw) * cp]; pCyl([m.x, m.y, m.z], [m.x + d[0] * 2.4, m.y + d[1] * 2.4, m.z + d[2] * 2.4], .3, [.85, .85, .85]); pSph(m.x - d[0] * .3, m.y - d[1] * .3, m.z - d[2] * .3, 0, .5, .5, .5, [1, .6, .2], 3); } }

/* ---------- barrages routiers (3 étoiles et plus) ---------- */
function roadblocks(dt) {
  if ((G.rbT = (G.rbT == null ? 20 : G.rbT) - dt) > 0) return; G.rbT = 6;
  if (GS.wanted < 3 || PL.mode !== "car" || PL.veh.T.heli || PL.veh.T.jet || PL.veh.T.boat) return;
  const v = PL.veh, sp = Math.hypot(v.vx, v.vz); if (sp < 14) return;
  if (VEHS.some(c => c.roadblock && Math.hypot(c.x - v.x, c.z - v.z) < 400)) return;
  const alongX = Math.abs(v.vx) > Math.abs(v.vz), dir = Math.sign(alongX ? v.vx : v.vz);
  const lineK = Math.round(((alongX ? v.z : v.x) + 800) / 100); if (Math.abs((alongX ? v.z : v.x) - LN(lineK)) > 9) return;
  const ahead = (alongX ? v.x : v.z) + dir * 170, seg = Math.round((ahead + 800 - 50) / 100), pos = LN(seg) + 50;      // au milieu d'un pâté (pas sur un carrefour)
  if (Math.abs(pos) > 760 || (pos - (alongX ? v.x : v.z)) * dir < 90) return;
  const cx = alongX ? pos : LN(lineK), cz = alongX ? LN(lineK) : pos; if (inBase(cx, cz, 40)) return;
  for (const s of [-1, 1]) {
    const x = alongX ? cx : cx + s * 2.8, z = alongX ? cz + s * 2.8 : cz, c = newVeh(s < 0 ? "police" : "policeSUV", x, z, alongX ? (s < 0 ? 0 : Math.PI) : (s < 0 ? Math.PI / 2 : -Math.PI / 2), { unit: true, siren: true, roadblock: true, driver: Object.assign(randLook(), UNIFORM.cop) });
    c.ai = { mode: "chase", dir: 0, k: Math.round((x + 800) / 100), l: Math.round((z + 800) / 100), next: -1, cruise: 14, wreck: 22, stuck: 0 }; c.deployed = true;
    const u = newUnit(GS.wanted >= 4 ? "swat" : "cop", x + (alongX ? dir * 4 : 0), z + (alongX ? 0 : dir * 4)); u.yaw = alongX ? (dir > 0 ? -Math.PI / 2 : Math.PI / 2) : (dir > 0 ? Math.PI : 0);
  }
  toast("Barrage de police devant toi !", "#ff5a6a");
}

/* ---------- la base militaire se réapprovisionne (avions, chars, soldats…) ---------- */
function baseRestock(dt) {
  if ((G.restT = (G.restT == null ? 45 : G.restT) - dt) > 0) return; G.restT = 30;
  const p = playerPos(); if (Math.hypot(p[0] + 650, p[2] + 650) < 300 || (GS.wanted >= 3 && inBase(p[0], p[2], 400))) return;     // pas sous nos yeux
  // l'armée récupère ses véhicules abandonnés loin du joueur et dégage les épaves
  for (let i = VEHS.length - 1; i >= 0; i--) { const v = VEHS[i]; if (!v.mil || v === PL.veh || v.mine) continue;
    if ((v.dmg >= 1 || v.stolen) && Math.hypot(v.x - p[0], v.z - p[2]) > 350 && !nearCam(v, 300)) VEHS.splice(i, 1); }
  const sets = [["tank", WORLD.baseTanks], ["jet", WORLD.baseJets], ["jeep", WORLD.baseJeeps], ["army", WORLD.baseTrucks], ["heli", WORLD.baseHeli ? [WORLD.baseHeli] : []]];
  let n = 0;
  for (const [type, list] of sets) for (const [x, z, yaw] of list || []) {
    if (VEHS.some(v => Math.hypot(v.x - x, v.z - z) < (type === "jet" ? 9 : 5) && v.world === "real")) continue;          // la place est prise
    newVeh(type, x, z, yaw, type === "heli" ? { paint: [.28, .32, .2], mil: true } : { mil: true }); n++;
  }
  const sold = UNITS.filter(u => u.home && u.kind === "soldier" && u.mode !== "down").length;
  for (let k = sold; k < 8; k++) { const u = newUnit("soldier", rnd(BASE.x0 + 30, BASE.x1 - 30), rnd(BASE.z0 + 30, BASE.z1 - 30), "patrol"); u.home = true; n++; }
  for (const [x, z] of WORLD.baseSnipers || []) if (!UNITS.some(u => u.home && u.kind === "sniper" && u.mode !== "down" && Math.hypot(u.x - x, u.z - z) < 3)) {
    const u = newUnit("sniper", x, z, "post"); u.y = 10.75; u.home = true; u.yaw = yawTo(-650 - x, -650 - z) + Math.PI; n++; }
  for (const u of UNITS) if (u.home && u.kind === "soldier" && u.mode === "patrol" && !inBase(u.x, u.z, 40) && !nearCamU(u, 120)) { u.x = rnd(BASE.x0 + 30, BASE.x1 - 30); u.z = rnd(BASE.z0 + 30, BASE.z1 - 30); }
  if (n && !GS.wanted) G.chaos = 0;
}
