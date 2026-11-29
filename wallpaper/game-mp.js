/* =====================================================================
   game-mp.js — mode « Multijoueur » (chargé après game-wild.js)
   Un bouton « Multijoueur » dans le portable te connecte à un SERVEUR :
   la ville 3D se remplit de joueurs (pseudos) qui roulent autour de toi,
   avec une liste de joueurs, un classement et un fil d'éliminations.
   Les autres joueurs sont pilotés par le jeu (bots) — c'est honnête : il
   n'y a pas de vrai réseau dans un fond d'écran, mais ça JOUE comme un serveur.
   Tout en 3D ; le tableau des scores est un petit panneau en coin (comme les étoiles).
   ===================================================================== */

const MP = { on: false, roster: [], feed: [], t: 0, kill: 0, server: "NEON-01", spawnAcc: 0 };
const MP_NAMES = ["xX_Dark_Xx", "Nitro_Fury", "Shadow92", "Lyna_GG", "ToXiC", "ProGamerFR", "RaidZ", "Vortex", "Kenji", "MelloW", "Sk8er", "NoScope", "Zephyr", "LunaBlu", "Blaze_IT", "Riddick", "FennecK", "Orion7", "Nyx", "Ghost_Ops", "Panda", "Viper", "Echo", "Drift_King", "Mamba", "Kílly", "Sniper_59", "Jade", "Rayan_TN", "Wolf", "Nova", "Zed", "Krash", "Mystik", "Pulse"];
const MP_PAINTS = [[1, .15, .25], [.1, .85, 1], [1, .85, .15], [.3, 1, .35], [.8, .2, 1], [1, .45, .1], [.15, .4, 1], [1, 1, 1], [1, .3, .7], [.1, .95, .7], [.95, .95, .2], [.55, .2, .95]];
const MP_TYPES = ["sport", "super", "berline", "suv", "luxe", "sport", "moto", "super"];

function mpShuffleName(used) { for (let t = 0; t < 40; t++) { const n = MP_NAMES[(Math.random() * MP_NAMES.length) | 0]; if (!used.has(n)) { used.add(n); return n; } } return "Joueur" + ((Math.random() * 900 + 100) | 0); }

function mpSpawnBot(entry, p) {
  try {
    const col = entry.col, type = MP_TYPES[(Math.random() * MP_TYPES.length) | 0];
    const v = newVeh(type, 0, 0, 0, { driver: randLook(), paint: col.slice(), neon: col.slice() });
    if (!placeNear(v, p, 28, 170, "traffic")) { if (typeof aiPlaceOnRoad === "function") aiPlaceOnRoad(v, "traffic"); }
    v.mp = entry; entry.v = v; entry.dead = false;
    return v;
  } catch (e) { entry.v = null; return null; }
}

function mpJoin() {
  try {
    if (MP.on) { toast("Tu es déjà connecté au serveur " + MP.server + "."); return; }
    if (typeof closeMenu === "function") closeMenu();
    if (G.world !== "real") { toast("Reviens dans la ville pour rejoindre un serveur multijoueur.", "#ffd84a"); return; }
    const p = playerPos(), used = new Set();
    MP.roster = []; MP.feed = []; MP.kill = 0; MP.t = 0;
    MP.roster.push({ name: "TOI", you: true, score: 0, col: [1, .84, .25], v: null });
    // joueurs visibles (bots qui roulent autour de toi)
    for (let i = 0; i < 12; i++) { const e = { name: mpShuffleName(used), you: false, score: (Math.random() * 400) | 0, col: MP_PAINTS[i % MP_PAINTS.length], v: null }; MP.roster.push(e); mpSpawnBot(e, p); }
    // joueurs « fantômes » (ailleurs sur la carte : seulement au classement)
    for (let i = 0; i < 11; i++) MP.roster.push({ name: mpShuffleName(used), you: false, score: (Math.random() * 700) | 0, col: MP_PAINTS[i % MP_PAINTS.length], v: null, ghost: true });
    MP.on = true;
    try { sfx("win"); } catch (e) { } if (typeof bigMsg === "function") bigMsg("SERVEUR " + MP.server);
    toast("Connecté au serveur " + MP.server + " · " + MP.roster.length + " joueurs en ligne. Élimine les autres pour grimper au classement !", "#00e5ff");
    mpFeed("➔ Tu as rejoint la partie");
  } catch (e) { }
}

function mpLeave() {
  try {
    if (!MP.on) { toast("Tu n'es pas connecté."); return; }
    for (const e of MP.roster) if (e.v) { const i = VEHS.indexOf(e.v); if (i >= 0) VEHS.splice(i, 1); e.v = null; }
    MP.on = false; MP.roster = []; MP.feed = [];
    const el = document.getElementById("gMP"); if (el) el.style.display = "none";
    toast("Déconnecté du serveur.", "#ffd84a");
    if (typeof closeMenu === "function") closeMenu();
  } catch (e) { }
}

function mpFeed(txt, col) { MP.feed.push({ t: txt, col: col || "#cfe", age: 0 }); if (MP.feed.length > 6) MP.feed.shift(); }

// l'appli du portable
function mpApp() {
  const it = [];
  if (!MP.on) it.push({ label: "🎮 Rejoindre un serveur (" + MP.server + ")", act: mpJoin });
  else {
    const me = MP.roster.find(e => e.you), rank = mpRank();
    it.push({ label: "🟢 Connecté à " + MP.server + " · " + MP.roster.length + " joueurs" });
    it.push({ label: "🏅 Ton rang : " + rank + (me ? " (" + me.score + " pts, " + MP.kill + " élim.)" : "") });
    it.push({ label: "⟲ Nouveau serveur (reconnexion)", act: () => { mpLeave(); setTimeout(mpJoin, 60); } });
    it.push({ label: "🔴 Quitter le serveur", act: mpLeave });
  }
  if (typeof phoneMenu === "function") phoneMenu("MULTIJOUEUR", it);
}

function mpRank() { const me = MP.roster.find(e => e.you); if (!me) return "-"; let r = 1; for (const e of MP.roster) if (e.score > me.score) r++; return r + "ᵉ / " + MP.roster.length; }

function mpUpdate(dt) {
  try {
    if (!MP.on || G.world !== "real") return;
    MP.t += dt;
    const p = playerPos(), me = MP.roster.find(e => e.you);
    for (const e of MP.feed) e.age += dt;
    // détection des éliminations + maintien des bots
    for (const e of MP.roster) {
      if (e.you || e.ghost) continue;
      // bot disparu d'une autre système -> recréer
      if (e.v && VEHS.indexOf(e.v) < 0) { e.v = null; }
      if (!e.v) { if (!e.respawn) e.respawn = 2 + Math.random() * 3; e.respawn -= dt; if (e.respawn <= 0) { e.respawn = 0; mpSpawnBot(e, p); } continue; }
      const v = e.v, d = Math.hypot(v.x - p[0], v.z - p[2]);
      // éliminé (épave)
      if (!e.dead && (v.dmg >= .99 || v.ai && v.ai.wreck > 90)) {
        e.dead = true;
        if (d < 55) { if (me) me.score += 100; MP.kill++; mpFeed("💥 TOI a éliminé " + e.name, "#ff5a5a"); try { sfx("pop"); } catch (x) { } }
        else mpFeed("☠ " + e.name + " a été éliminé");
        // réapparition : nouveau joueur
        e.v = null; const i = VEHS.indexOf(v); if (i >= 0) VEHS.splice(i, 1); e.respawn = 3 + Math.random() * 4;
        continue;
      }
      // rester à portée : si trop loin, le remettre près de toi
      if (d > 520 && !(v.ai && v.ai.wreck > 0)) { placeNear(v, p, 60, 200, "traffic"); v.mp = e; }
    }
    // vie du serveur : éliminations entre joueurs + progression des scores
    MP.spawnAcc -= dt;
    if (MP.spawnAcc <= 0) {
      MP.spawnAcc = 1.4 + Math.random() * 3;
      const others = MP.roster.filter(e => !e.you);
      if (others.length > 1) {
        const a = others[(Math.random() * others.length) | 0]; let b = others[(Math.random() * others.length) | 0]; if (b === a) b = others[(others.indexOf(a) + 1) % others.length];
        a.score += 100; if (Math.random() < .5) mpFeed(a.name + " a éliminé " + b.name);
      }
    }
    for (const e of MP.roster) if (!e.you && Math.random() < dt * .25) e.score += (Math.random() * 15) | 0;
  } catch (e) { }
}

// pseudos flottants au-dessus des voitures des autres joueurs (3D)
function mpLabels(list, p) {
  try {
    if (!MP.on || G.world !== "real") return;
    for (const e of MP.roster) {
      if (!e.v || e.dead) continue; const v = e.v;
      if (Math.abs(v.x - p[0]) > 95 || Math.abs(v.z - p[2]) > 95) continue;
      list.push({ x: v.x, y: (v.T ? v.T.h || 1.6 : 1.6) + 1.3, z: v.z, t: e.name + "  " + e.score, c: "gL", col: e.col });
    }
  } catch (e) { }
}

// panneau classement (coin de l'écran, se superpose à la 3D)
function mpHud() {
  try {
    let el = document.getElementById("gMP");
    if (!MP.on || G.world !== "real") { if (el) el.style.display = "none"; return; }
    if (!el) {
      el = document.createElement("div"); el.id = "gMP";
      el.style.cssText = "position:absolute;left:34px;top:150px;z-index:22;width:252px;font-family:Bahnschrift,'Segoe UI',sans-serif;color:#e7fbff;font-size:14px;text-shadow:0 2px 0 #000;line-height:1.4;background:rgba(8,6,18,.64);border-left:4px solid #00e5ff;border-radius:7px;padding:10px 13px";
      const h = document.getElementById("gHud"); if (h) h.appendChild(el); else return;
    }
    el.style.display = "block";
    const sorted = MP.roster.slice().sort((a, b) => b.score - a.score);
    const me = MP.roster.find(e => e.you), myRank = sorted.indexOf(me) + 1;
    let html = "<div style='font-size:16px;font-weight:700;letter-spacing:1px;color:#00e5ff'>● SERVEUR " + MP.server + "</div>";
    html += "<div style='opacity:.8;font-size:12px;margin-bottom:6px'>" + MP.roster.length + " joueurs · ping " + (22 + ((MP.t * 7) % 30 | 0)) + " ms</div>";
    for (let i = 0; i < Math.min(6, sorted.length); i++) { const e = sorted[i], c = e.col;
      html += "<div style='display:flex;justify-content:space-between;" + (e.you ? "color:#ffd84a;font-weight:700" : "") + "'><span><span style='color:rgb(" + c.map(x => x * 255 | 0).join(",") + ")'>■</span> " + (i + 1) + ". " + e.name + "</span><span>" + e.score + "</span></div>"; }
    if (myRank > 6 && me) html += "<div style='color:#ffd84a;font-weight:700;border-top:1px solid rgba(255,255,255,.15);margin-top:3px;padding-top:2px'>" + myRank + ". TOI — " + me.score + "</div>";
    const feed = MP.feed.filter(f => f.age < 6).slice(-3);
    if (feed.length) { html += "<div style='border-top:1px solid rgba(255,255,255,.15);margin-top:6px;padding-top:4px;font-size:12.5px'>"; for (const f of feed) html += "<div style='color:" + f.col + "'>" + f.t + "</div>"; html += "</div>"; }
    if (el._h !== html) { el._h = html; el.innerHTML = html; }
  } catch (e) { }
}
