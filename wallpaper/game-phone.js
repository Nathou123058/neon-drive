"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · le smartphone (touche P)
   Écran d'accueil en grille d'applis (flèches pour se déplacer, E pour
   ouvrir, P pour ranger le téléphone). Carte, GPS, Contacts, Bourse,
   AutoNet, ImmoNet, Météo, Messages, Finances, Radio, Sauvegarde.
   ===================================================================== */
const APPS = [
  { id: "map", n: "Carte", i: "🗺", c: "#2f9e5b", act: () => { closeMenu(); G.map = true; } },
  { id: "gps", n: "GPS", i: "📍", c: "#e0533d", act: () => gpsMenu() },
  { id: "contacts", n: "Contacts", i: "📞", c: "#3c8be0", act: () => contactsApp() },
  { id: "bourse", n: "Bourse", i: "📈", c: "#1f7a4d", act: () => stockMenu() },
  { id: "auto", n: "AutoNet", i: "🚗", c: "#d9831f", act: () => autoApp() },
  { id: "immo", n: "ImmoNet", i: "🏠", c: "#b04fd6", act: () => immoApp() },
  { id: "meteo", n: "Météo", i: "⛅", c: "#4fb3e8", act: () => meteoApp() },
  { id: "msg", n: "Messages", i: "💬", c: "#36b34a", act: () => msgApp() },
  { id: "fin", n: "Finances", i: "💼", c: "#5d6b7a", act: () => { statsMenu(); phonify(); } },
  { id: "radio", n: "Radio", i: "📻", c: "#c43a6a", act: () => radioApp() },
  { id: "mp", n: "Multijoueur", i: "🎮", c: "#00a3c4", act: () => { if (typeof mpApp === "function") mpApp(); } },
  { id: "save", n: "Sauvegarde", i: "💾", c: "#444c58", act: () => { saveGame(); toast("Partie sauvegardée"); sfx("chime"); } },
  { id: "close", n: "Ranger", i: "⏻", c: "#2b2f36", act: () => closeMenu() }
];
// le téléphone : écran d'accueil
function phone() {
  openMenu("ACCUEIL", APPS.map(a => ({ label: a.n, icon: a.i, col: a.c, act: a.act, keep: true })));
  MENU.mobile = true; MENU.grid = 3; MENU.sel = G.phoneSel || 0; sfx("click");
}
// les écrans d'applis : liste + retour à l'accueil
function phonify() { if (!MENU) return; MENU.mobile = true; if (!MENU.items.some(i => i.home)) { MENU.items.unshift({ label: "‹ Accueil", act: phone, home: true, keep: true }); MENU.sel = Math.min(MENU.sel + 1, MENU.items.length - 1); } if (MENU.sel === 0 && MENU.items.length > 1) { const i = MENU.items.findIndex((it, k) => k > 0 && it.act); MENU.sel = i > 0 ? i : 0; } }
function phoneMenu(title, items) { openMenu(title, items); phonify(); }
function phoneGridInput() {
  const n = MENU.items.length, c = MENU.grid;
  let s = MENU.sel;
  if (kp("L")) s = (s - 1 + n) % n; if (kp("R")) s = (s + 1) % n; if (kp("U")) s = (s - c + n) % n; if (kp("D")) s = (s + c) % n;
  if (s !== MENU.sel) { MENU.sel = s; G.phoneSel = s; sfx("click"); }
}
/* ---------- applis ---------- */
function contactsApp() {
  const it = [];
  if (PL.mode === "car" && PL.veh.dmg > .02) it.push({ label: "🔧 Mécanicien — répare ta voiture ici (300 $)", act: () => buy(300, () => { PL.veh.dmg = 0; toast("Le mécano a réparé ta voiture"); }) });
  else it.push({ label: "🔧 Mécanicien (rien à réparer)" });
  const mine = VEHS.find(v => v.mine && v.world === "real");
  if (mine && mine !== PL.veh) it.push({ label: "🚚 Livraison de ma voiture (" + mine.T.name + ") — 200 $", act: () => buy(200, () => deliverCar(mine)) });
  if (GS.wp && G.world === "real") { const p = playerPos(), d = Math.hypot(GS.wp.x - p[0], GS.wp.z - p[2]), c = Math.round(20 + d * .4);
    it.push({ label: "🚖 Chauffeur : m'emmener à « " + GS.wp.name + " » — " + fmt(c), act: () => { if (GS.wanted) { toast("Aucun chauffeur ne veut te prendre avec la police aux trousses !", "#ff5a6a"); return; } buy(c, () => rideTo(GS.wp)); } }); }
  else it.push({ label: "🚖 Chauffeur (choisis d'abord une destination dans le GPS)" });
  it.push({ label: "🏥 Hôpital : ambulance (soins sur place) — 150 $", act: () => buy(150, () => { GS.hp = 100; toast("Les secours t'ont soigné"); }) });
  if (GS.wanted) it.push({ label: "👮 Avocat : négocier avec la police — " + fmt(GS.wanted * 1500), act: () => { if (GS.wanted >= 4) { toast("Trop tard : à ce niveau, plus personne ne négocie !", "#ff5a6a"); return; } buy(GS.wanted * 1500, () => { setWanted(0); toast("Ton avocat a arrangé les choses…", "#7dff7a"); }); } });
  phoneMenu("CONTACTS", it);
}
function deliverCar(v) {
  const p = playerPos(), k = Math.round((p[0] + 800) / 100), l = Math.round((p[2] + 800) / 100), ex = Math.abs(p[0] - LN(k)), ez = Math.abs(p[2] - LN(l));
  const x = ex < ez ? LN(k) + 6.5 : p[0] + 6, z = ex < ez ? p[2] + 6 : LN(l) + 6.5;
  Object.assign(v, { x, z, y: 0, vx: 0, vz: 0, vy: 0, yaw: ex < ez ? 0 : Math.PI / 2, world: "real" });
  toast("Ta voiture t'attend juste à côté", "#7dff7a"); GS.wp = { name: "Ma voiture", x, z };
}
function rideTo(wp) {
  fadeTo("EN ROUTE…", () => {
    if (PL.mode === "car") leaveVehicleQuiet();
    Object.assign(PL, { x: wp.x + 3, z: wp.z + 3, y: 0, vx: 0, vz: 0, vy: 0, down: 0, swim: false, para: false }); GS.tod = (GS.tod + .4) % 24; GS.wp = null;
    toast("Tu es arrivé à destination");
  }, 1);
}
function autoApp() {
  const it = [];
  for (const t of ["berline", "suv", "luxe", "sport", "super", "moto", "kart", "scooter", "skate"]) {
    const E = ENG[t], T = VT[t];
    it.push({ label: T.name + " — " + fmt(T.price) + " · " + Math.round(E[0] * 1.36) + " ch · " + Math.round(T.maxV * 3.6) + " km/h" + (GS.myCar && GS.myCar.type === t ? " (à toi)" : ""),
      act: () => { if (GS.myCar && GS.myCar.type === t) { toast("Tu as déjà ce modèle"); return; } buy(T.price + 250, () => { GS.myCar = { type: t, paint: pickR(PAINTS).slice(), neon: null, tune: 1, fly: false }; const v = spawnMyCar(WORLD.venues.find(v => v.kind === "apt")); if (v && G.world === "real") deliverCar(v); toast(T.name + " achetée en ligne (+250 $ de livraison)", "#7dff7a"); }); } });
  }
  it.push({ label: "Livraison incluse · 250 $" });
  phoneMenu("AUTONET · VOITURES", it);
}
function immoApp() {
  const it = [];
  for (const v of WORLD.venues) {
    const price = v.kind === "prop" ? v.price : bizPrice(v); if (!price) continue;
    const own = GS.owned[v.id], inc = bizIncome(v);
    it.push({ label: (own ? "✔ " : "") + v.name + " · " + (own ? "à toi" : fmt(price)) + " · +" + fmt(inc) + "/jour",
      act: () => { if (own) { GS.wp = { name: v.name, x: v.door[0], z: v.door[1] }; toast("GPS : " + v.name); return; }
        if (v.kind === "prop") buy(price, () => { GS.owned[v.id] = 1; addXP(300); toast(v.name + " achetée en ligne !", "#7dff7a"); });
        else { GS.wp = { name: v.name, x: v.door[0], z: v.door[1] }; toast("Pour racheter un commerce, va signer sur place (GPS activé)"); } } });
  }
  it.push({ label: "Revenus actuels : " + fmt(dailyIncome()) + " par jour" });
  phoneMenu("IMMONET", it);
}
function meteoApp() {
  const it = [{ label: "Maintenant : " + WX_KINDS[WX.kind].n + " · " + clockStr() }, { label: "Changement prévu dans ~" + Math.ceil(WX.left) + " h" },
    { label: "Routes " + (WX.wet > .3 ? "mouillées : freinage plus long !" : "sèches") }, { label: "Lever du soleil 6 h 30 · coucher 20 h 30" }];
  phoneMenu("MÉTÉO", it);
}
function msgApp() {
  const log = (G.msgLog || []).slice(-12).reverse();
  phoneMenu("MESSAGES", log.length ? log.map(m => ({ label: m })) : [{ label: "Aucun message" }]);
}
function radioApp() {
  phoneMenu("RADIO", RADIO.names.map((n, i) => ({ label: (RADIO.st === i ? "▶ " : "") + n, act: () => { RADIO.st = i; toast("Radio : " + n); radioApp(); }, keep: true })));
}
/* ---------- rendu du téléphone ---------- */
function phoneHTML() {
  const bat = Math.max(8, 100 - Math.floor(GS.stats.play / 120) % 92), head = `<div class="pS"><b>${clockStr()}</b><span>▂▄▆█ 5G · ${bat} %</span></div>`;
  if (MENU.grid) {
    return head + `<div class="pW">${new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</div><div class="pG">` +
      MENU.items.map((it, i) => `<div class="pA${i === MENU.sel ? " s" : ""}"><i style="background:${it.col}">${it.icon}</i><span>${it.label}</span></div>`).join("") + `</div><div class="pH">↑↓←→ choisir · E ouvrir · P ranger</div>`;
  }
  return head + `<div class="pT">${MENU.title}</div><div class="pL">` + MENU.items.map((it, i) => `<div class="pI${it.act ? " a" : ""}${i === MENU.sel ? " s" : ""}${it.home ? " h" : ""}">${it.label}</div>`).join("") + `</div><div class="pH">↑↓ choisir · E valider · P ranger</div>`;
}
const PHONE_CSS = `
  #gPhone { position:absolute; width:330px; height:640px; border-radius:42px; padding:14px; box-sizing:border-box; display:none;
    background:#0b0c10; box-shadow:0 0 0 3px #2a2d34, 0 20px 60px rgba(0,0,0,.7); }
  #gPhone .pIn { width:100%; height:100%; border-radius:30px; overflow:hidden; position:relative; background:linear-gradient(160deg,#3a2a6a,#152a4a 55%,#0d1b2a); color:#fff; }
  #gPhone .pS { display:flex; justify-content:space-between; padding:12px 22px 4px; font-size:14px; } #gPhone .pS span { opacity:.85; font-size:12px; }
  #gPhone .pW { text-align:center; font-size:13px; opacity:.8; margin:6px 0 10px; text-transform:capitalize; }
  #gPhone .pG { display:grid; grid-template-columns:repeat(3,1fr); gap:14px 6px; padding:6px 16px; }
  #gPhone .pA { text-align:center; font-size:12.5px; } #gPhone .pA i { display:flex; align-items:center; justify-content:center; width:62px; height:62px; margin:0 auto 5px; border-radius:17px; font-size:30px; font-style:normal; box-shadow:0 3px 8px rgba(0,0,0,.4); }
  #gPhone .pA.s i { outline:3px solid #fff; outline-offset:2px; transform:scale(1.08); } #gPhone .pA.s span { font-weight:700; }
  #gPhone .pT { padding:8px 18px 10px; font-size:20px; font-weight:700; letter-spacing:1px; background:rgba(255,255,255,.06); }
  #gPhone .pL { padding:6px 10px; max-height:470px; overflow:hidden; }
  #gPhone .pI { padding:9px 12px; margin:3px 0; border-radius:12px; font-size:14.5px; color:#c9c9d6; background:rgba(255,255,255,.04); }
  #gPhone .pI.a { color:#fff; } #gPhone .pI.h { color:#9ad1ff; background:none; } #gPhone .pI.s { background:rgba(255,255,255,.2); color:#fff; box-shadow:inset 3px 0 0 #ffd84a; }
  #gPhone .pH { position:absolute; bottom:10px; left:0; right:0; text-align:center; font-size:11.5px; opacity:.7; }
`;
