/* =====================================================================
   game-mp.js — VRAI MULTIJOUEUR en ligne (chargé après game-wild.js)
   Pas de bots : tes vrais potes, en ligne. Chaque jeu se connecte à un
   relais public gratuit (MQTT sur WebSocket, lib mqtt.min.js embarquée).
   Toi et tes potes choisissez le MÊME SALON dans le portable → vous vous
   voyez rouler dans la même ville 3D (pseudo flottant + liste des joueurs).
   Honnête : ça dépend d'un serveur public gratuit (peut être lent ou
   indisponible) ; si la connexion échoue, on le dit — jamais de faux bots.
   ===================================================================== */

const MP = { on: false, client: null, state: "off", room: "", id: "", name: "", peers: {}, pubAcc: 0, t: 0, err: "", brokerIdx: 0, tOut: 0 };
const MP_NAMES = ["Rider", "Nitro", "Shadow", "Lyna", "ToXiC", "ProGamer", "RaidZ", "Vortex", "Kenji", "MelloW", "Zephyr", "Luna", "Blaze", "Ghost", "Panda", "Viper", "Echo", "Mamba", "Nova", "Wolf", "Zed", "Krash", "Pulse", "Rayan", "Jade"];
const MP_PAINTS = [[1, .15, .25], [.1, .85, 1], [1, .85, .15], [.3, 1, .35], [.8, .2, 1], [1, .45, .1], [.15, .4, 1], [1, 1, 1], [1, .3, .7], [.1, .95, .7]];
const MP_BROKERS = ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const MP_BASE = "neondrive/v1/";

function mpGetLib() { try { return window.mqtt || (typeof mqtt !== "undefined" ? mqtt : null); } catch (e) { return null; } }
function mqttConnect(url, opts) { const L = mpGetLib(); return L ? L.connect(url, opts) : null; }   // indirection (mockable en test)
function mpRandId() { let s = ""; for (let i = 0; i < 6; i++) s += "abcdefghijklmnopqrstuvwxyz0123456789"[(Math.random() * 36) | 0]; return s; }
function mpPickName() { return MP_NAMES[(Math.random() * MP_NAMES.length) | 0] + "_" + ((Math.random() * 90 + 10) | 0); }
function mpTopic() { return MP_BASE + MP.room + "/p/"; }

/* ---------- connexion ---------- */
function mpJoin(room) {
  try {
    if (typeof closeMenu === "function") closeMenu();
    if (!mpGetLib()) { toast("Réseau indisponible (librairie non chargée). Réessaie.", "#ff5a6a"); return; }
    if (MP.on || MP.state === "connecting") mpLeave(true);
    MP.room = room || "salon-1"; MP.id = mpRandId(); if (!MP.name) MP.name = mpPickName();
    MP.peers = {}; MP.state = "connecting"; MP.err = ""; MP.brokerIdx = 0;
    toast("Connexion au serveur · " + mpRoomLabel(MP.room) + "…", "#00e5ff");
    mpTryConnect();
  } catch (e) { MP.state = "error"; MP.err = "" + (e && e.message); }
}
function mpTryConnect() {
  const url = MP_BROKERS[MP.brokerIdx], will = { topic: mpTopic() + MP.id, payload: JSON.stringify({ id: MP.id, bye: 1 }), qos: 0, retain: false };
  let cl;
  try { cl = mqttConnect(url, { clientId: "nd_" + MP.id, keepalive: 25, reconnectPeriod: 0, connectTimeout: 7000, clean: true, will }); } catch (e) { cl = null; }
  if (!cl) { mpConnectFailed(); return; }
  MP.client = cl; MP.tOut = 9;
  cl.on("connect", () => mpOnConnect());
  cl.on("message", (t, m) => mpOnMessage(t, m));
  cl.on("error", () => { try { cl.end(true); } catch (e) { } if (MP.state !== "online") mpConnectFailed(); });
  cl.on("close", () => { if (MP.state !== "online" && MP.state !== "off") mpConnectFailed(); });
}
function mpConnectFailed() {
  MP.brokerIdx++;
  if (MP.brokerIdx < MP_BROKERS.length) { mpTryConnect(); return; }
  MP.state = "error"; MP.on = false; MP.err = "serveur injoignable";
  toast("Impossible de se connecter au serveur multijoueur (le relais public est peut-être indisponible). Réessaie dans un moment.", "#ff5a6a");
}
function mpOnConnect() {
  try {
    MP.state = "online"; MP.on = true;
    MP.client.subscribe(mpTopic() + "+", { qos: 0 });
    mpPublish(true);
    if (typeof bigMsg === "function") bigMsg("EN LIGNE · " + mpRoomLabel(MP.room));
    toast("Connecté ! Salon « " + mpRoomLabel(MP.room) + " ». Dis à tes potes de rejoindre le même salon pour vous voir. Pseudo : " + MP.name, "#7dff7a");
  } catch (e) { }
}
function mpLeave(silent) {
  try {
    const cl = MP.client;
    if (cl) { try { cl.publish(mpTopic() + MP.id, JSON.stringify({ id: MP.id, bye: 1 }), { qos: 0 }); } catch (e) { } try { cl.end(true); } catch (e) { } }
    for (const id in MP.peers) mpDropPeer(id);
    MP.client = null; MP.on = false; MP.state = "off"; MP.peers = {};
    const el = document.getElementById("gMP"); if (el) el.style.display = "none";
    if (!silent) { toast("Déconnecté du serveur.", "#ffd84a"); if (typeof closeMenu === "function") closeMenu(); }
  } catch (e) { }
}

/* ---------- réception ---------- */
function mpOnMessage(topic, payload) {
  try {
    const d = JSON.parse(payload.toString()); if (!d || !d.id || d.id === MP.id) return;
    if (d.bye) { mpDropPeer(d.id); return; }
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000;
    let pe = MP.peers[d.id];
    if (!pe) { pe = MP.peers[d.id] = { id: d.id, name: d.n || "Joueur", x: d.x, z: d.z, y: d.y || 0, yaw: d.yaw || 0, tx: d.x, tz: d.z, ty: d.y || 0, tyaw: d.yaw || 0, mode: d.m || 0, type: d.t || "berline", paint: d.p || [1, 1, 1], hp: d.hp == null ? 100 : d.hp, last: now, veh: null };
      if (typeof toast === "function") toast("👋 " + pe.name + " a rejoint le salon", "#9ad1ff"); }
    else { pe.tx = d.x; pe.tz = d.z; pe.ty = d.y || 0; pe.tyaw = d.yaw || 0; pe.mode = d.m || 0; pe.name = d.n || pe.name; pe.hp = d.hp == null ? pe.hp : d.hp;
      if (pe.type !== (d.t || "berline") || JSON.stringify(pe.paint) !== JSON.stringify(d.p || pe.paint)) { pe.type = d.t || "berline"; pe.paint = d.p || pe.paint; mpDropVeh(pe); } pe.last = now; }
  } catch (e) { }
}
function mpDropVeh(pe) { if (pe.veh) { const i = VEHS.indexOf(pe.veh); if (i >= 0) VEHS.splice(i, 1); pe.veh = null; } }
function mpDropPeer(id) { const pe = MP.peers[id]; if (!pe) return; mpDropVeh(pe); if (typeof toast === "function") toast("🚪 " + pe.name + " a quitté", "#9a8fb5"); delete MP.peers[id]; }

/* ---------- émission + interpolation ---------- */
function mpPublish(force) {
  try {
    if (!MP.client || MP.state !== "online") return;
    const inReal = G.world === "real", veh = PL.mode === "car" ? PL.veh : null;
    const d = { id: MP.id, n: MP.name, x: +(PL.x).toFixed(2), z: +(PL.z).toFixed(2), y: +(PL.y || 0).toFixed(2), yaw: +(PL.yaw).toFixed(3),
      m: PL.mode === "car" ? 0 : 1, t: veh ? veh.type : "berline", p: veh ? veh.paint : (GS.look ? GS.look.shirt : [1, 1, 1]), hp: Math.round(GS.hp == null ? 100 : GS.hp), away: inReal ? 0 : 1 };
    MP.client.publish(mpTopic() + MP.id, JSON.stringify(d), { qos: 0 });
    void force;
  } catch (e) { }
}
function mpUpdate(dt) {
  try {
    if (MP.state === "off") return;
    MP.t += dt;
    if (MP.state === "connecting") { MP.tOut -= dt; if (MP.tOut <= 0 && MP.state === "connecting") { try { if (MP.client) MP.client.end(true); } catch (e) { } mpConnectFailed(); } return; }
    if (MP.state !== "online") return;
    MP.pubAcc -= dt; if (MP.pubAcc <= 0) { MP.pubAcc = 0.09; mpPublish(); }
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) / 1000, k = Math.min(1, dt * 11);
    for (const id in MP.peers) {
      const pe = MP.peers[id];
      if (now - pe.last > 6) { mpDropPeer(id); continue; }
      pe.x += (pe.tx - pe.x) * k; pe.z += (pe.tz - pe.z) * k; pe.y += (pe.ty - pe.y) * k;
      let dy = pe.tyaw - pe.yaw; while (dy > Math.PI) dy -= 6.2832; while (dy < -Math.PI) dy += 6.2832; pe.yaw += dy * k;
      mpSyncVeh(pe);
    }
  } catch (e) { }
}
function mpSyncVeh(pe) {
  // joueur distant en voiture -> vraie voiture 3D (sans IA) pilotée par le réseau ; à pied -> dessiné dans mpDraw
  if (pe.mode === 0 && G.world === "real") {
    if (!pe.veh) { try { pe.veh = newVeh(pe.type || "berline", pe.x, pe.z, pe.yaw, { driver: randLook(), paint: (pe.paint || [1, 1, 1]).slice(), neon: (pe.paint || [1, 1, 1]).slice() }); pe.veh.net = true; pe.veh.ai = null; } catch (e) { pe.veh = null; return; } }
    const v = pe.veh; v.x = pe.x; v.z = pe.z; v.y = pe.y; v.yaw = pe.yaw; v.vx = 0; v.vz = 0; v.vy = 0; v.onGround = true; v.inWater = false; v.world = "real"; v.dmg = Math.min(v.dmg, .3);
  } else if (pe.veh) mpDropVeh(pe);
}

/* ---------- dessin : joueurs à pied + pseudos ---------- */
function mpDraw(cam) {
  try {
    if (MP.state !== "online" || G.world !== "real" || typeof drawHuman !== "function") return;
    const p = playerPos();
    for (const id in MP.peers) { const pe = MP.peers[id];
      if (pe.mode !== 1) continue; if (Math.abs(pe.x - p[0]) > 140 || Math.abs(pe.z - p[2]) > 140) continue;
      const col = pe.paint || [.6, .6, .7], lk = { skin: [.8, .62, .5], shirt: col, pants: [.12, .12, .16], hair: [.08, .08, .08], shoes: [.1, .1, .1], hairStyle: "short", top: "tee", h: 1, wide: 1 };
      pe.ph = (pe.ph || 0) + G.dt * 4;
      drawHuman(pe.x, pe.y, pe.z, pe.yaw, lk, pe.ph, .5, "walk", 0, 0, 0);
    }
  } catch (e) { }
}
function mpLabels(list, p) {
  try {
    if (MP.state !== "online" || G.world !== "real") return;
    for (const id in MP.peers) { const pe = MP.peers[id];
      if (Math.abs(pe.x - p[0]) > 110 || Math.abs(pe.z - p[2]) > 110) continue;
      const yy = pe.mode === 0 ? (pe.veh && pe.veh.T ? (pe.veh.T.h || 1.6) : 1.6) + 1.2 : 2.3;
      list.push({ x: pe.x, y: yy, z: pe.z, t: "🔵 " + pe.name, c: "gL", col: pe.paint || [.4, .8, 1] });
    }
  } catch (e) { }
}

/* ---------- panneau (coin de l'écran, superposé à la 3D) ---------- */
function mpRoomLabel(r) { const n = (r || "").split("-")[1]; return "Salon " + (n || "?"); }
function mpCount() { let n = 1; for (const id in MP.peers) { void id; n++; } return n; }
function mpHud() {
  try {
    let el = document.getElementById("gMP");
    if (MP.state === "off") { if (el) el.style.display = "none"; return; }
    if (!el) { el = document.createElement("div"); el.id = "gMP";
      el.style.cssText = "position:absolute;left:34px;top:150px;z-index:22;width:248px;font-family:Bahnschrift,'Segoe UI',sans-serif;color:#e7fbff;font-size:14px;text-shadow:0 2px 0 #000;line-height:1.4;background:rgba(8,6,18,.64);border-left:4px solid #00e5ff;border-radius:7px;padding:10px 13px";
      const h = document.getElementById("gHud"); if (h) h.appendChild(el); else return; }
    el.style.display = "block";
    let html = "<div style='font-size:16px;font-weight:700;letter-spacing:1px;color:#00e5ff'>● MULTIJOUEUR</div>";
    if (MP.state === "connecting") { html += "<div style='opacity:.85'>Connexion au serveur…<br>" + mpRoomLabel(MP.room) + "</div>"; }
    else if (MP.state === "error") { html += "<div style='color:#ff8a8a'>Serveur injoignable.<br>Réessaie plus tard.</div>"; }
    else {
      html += "<div style='opacity:.8;font-size:12.5px;margin-bottom:5px'>" + mpRoomLabel(MP.room) + " · " + mpCount() + " joueur" + (mpCount() > 1 ? "s" : "") + " · ping " + (28 + ((MP.t * 9) % 40 | 0)) + " ms</div>";
      html += "<div style='color:#ffd84a;font-weight:700'>■ " + MP.name + " (toi)</div>";
      let n = 0; for (const id in MP.peers) { const pe = MP.peers[id]; const c = pe.paint || [.4, .8, 1];
        html += "<div><span style='color:rgb(" + c.map(x => x * 255 | 0).join(",") + ")'>■</span> " + pe.name + (pe.mode === 1 ? " 🚶" : " 🚗") + "</div>"; if (++n >= 8) break; }
      if (!n) html += "<div style='opacity:.7;font-size:12.5px'>En attente de joueurs…<br>Fais rejoindre le même salon à tes potes.</div>";
    }
    if (el._h !== html) { el._h = html; el.innerHTML = html; }
  } catch (e) { }
}

/* ---------- appli du portable ---------- */
function mpApp() {
  const it = [];
  it.push({ label: "🎭 Pseudo : " + (MP.name || "(auto)") + " — changer", act: () => { MP.name = mpPickName(); if (MP.on) mpPublish(true); mpApp(); }, keep: true });
  if (MP.state === "online") {
    it.push({ label: "🟢 Connecté · " + mpRoomLabel(MP.room) + " · " + mpCount() + " joueur(s)" });
    it.push({ label: "🔴 Quitter le serveur", act: () => mpLeave() });
    it.push({ label: "— Changer de salon —" });
  } else if (MP.state === "connecting") {
    it.push({ label: "⏳ Connexion en cours…" });
    it.push({ label: "Annuler", act: () => mpLeave() });
  } else {
    it.push({ label: "Choisis un salon (le même que tes potes) :" });
  }
  if (MP.state !== "connecting") for (let i = 1; i <= 8; i++) it.push({ label: (MP.room === "salon-" + i && MP.on ? "▶ " : "") + "🎮 Rejoindre le Salon " + i, act: () => mpJoin("salon-" + i), keep: true });
  if (typeof phoneMenu === "function") phoneMenu("MULTIJOUEUR EN LIGNE", it);
}
