"use strict";
/* =====================================================================
   NEON DRIVE — LE JEU · moteur 3D (WebGL2)
   Tout est fait de boîtes instanciées : bâtiments, voitures, gens, décor.
   Lumière du soleil + ombres, cycle jour/nuit, brouillard, reflets.
   ===================================================================== */
const G = { on: false, world: "sim", view: 0, scale: 1, ema: 8, adapt: 0, last: 0, frame: 0, t: 0, dt: .016,
  shake: 0, slow: 0, flash: 0, px: 0, msgT: 0, snapReady: false, snapNext: false, pendingWorld: null, pendingT: 0 };
const gCan = $("gl"), gCock = $("cockpit"), gGa = $("gauges"), gYoke = $("yoke");

/* ---------- maths ---------- */
const V3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
};
function mMul(A, B) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += A[k * 4 + r] * B[c * 4 + k]; o[c * 4 + r] = s; } return o; }
function mLook(eye, tgt, up) {
  const f = V3.norm(V3.sub(tgt, eye)), s = V3.norm(V3.cross(f, up)), u = V3.cross(s, f);
  return new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -V3.dot(s, eye), -V3.dot(u, eye), V3.dot(f, eye), 1]);
}
function mFrustum(L, R, B, T, n, f) { return new Float32Array([2 * n / (R - L), 0, 0, 0, 0, 2 * n / (T - B), 0, 0, (R + L) / (R - L), (T + B) / (T - B), -(f + n) / (f - n), -1, 0, 0, -2 * f * n / (f - n), 0]); }
function mOrtho(l, r, b, t, n, f) { return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]); }
const angDiff = (a, b) => { let d = (a - b) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832; return d; };
const yawTo = (dx, dz) => Math.atan2(dx, -dz);            // cap pour aller dans la direction (dx, dz) — cap 0 = vers -z
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pickR = a => a[(Math.random() * a.length) | 0];

/* ---------- écriture des « pièces » (boîtes) : 20 flottants chacune (matrice 4x4 + couleur) ---------- */
const DYN_MAX = 20000;
const DYN = { d: new Float32Array(DYN_MAX * 20), n: 0, max: DYN_MAX };
let PT = DYN;                                             // tampon visé par les fonctions ci-dessous
function pPut(ax, ay, az, bx, by, bz, cx, cy, cz, px, py, pz, r, g, b, e) {
  if (PT.n >= PT.max) return; const d = PT.d, o = PT.n++ * 20;
  d[o] = ax; d[o + 1] = ay; d[o + 2] = az; d[o + 3] = 0; d[o + 4] = bx; d[o + 5] = by; d[o + 6] = bz; d[o + 7] = 0;
  d[o + 8] = cx; d[o + 9] = cy; d[o + 10] = cz; d[o + 11] = 0; d[o + 12] = px; d[o + 13] = py; d[o + 14] = pz; d[o + 15] = 1;
  d[o + 16] = r; d[o + 17] = g; d[o + 18] = b; d[o + 19] = e;
}
// boîte centrée en (x,y,z), tournée de « yaw » autour de la verticale
function pBox(x, y, z, yaw, sx, sy, sz, r, g, b, e = 0) { const c = Math.cos(yaw), s = Math.sin(yaw); pPut(c * sx, 0, s * sx, 0, sy, 0, -s * sz, 0, c * sz, x, y, z, r, g, b, e); }
function pBoxC(x, y, z, yaw, sx, sy, sz, col, e = 0) { pBox(x, y, z, yaw, sx, sy, sz, col[0], col[1], col[2], e); }
// repère local (voitures, gens) : cap, tangage, roulis
function mkF(x, y, z, yaw, pitch = 0, roll = 0) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const A0 = [cy, 0, sy], A1 = [-sy * sp, cp, cy * sp], A2 = [-sy * cp, -sp, cy * cp];
  return { a: [cr * A0[0] + sr * A1[0], cr * A0[1] + sr * A1[1], cr * A0[2] + sr * A1[2]], b: [-sr * A0[0] + cr * A1[0], -sr * A0[1] + cr * A1[1], -sr * A0[2] + cr * A1[2]], c: A2, x, y, z };
}
function fPt(F, lx, ly, lz) { const a = F.a, b = F.b, c = F.c; return [F.x + a[0] * lx + b[0] * ly + c[0] * lz, F.y + a[1] * lx + b[1] * ly + c[1] * lz, F.z + a[2] * lx + b[2] * ly + c[2] * lz]; }
function pL(F, lx, ly, lz, sx, sy, sz, r, g, b, e = 0) {
  const a = F.a, bb = F.b, c = F.c;
  pPut(a[0] * sx, a[1] * sx, a[2] * sx, bb[0] * sy, bb[1] * sy, bb[2] * sy, c[0] * sz, c[1] * sz, c[2] * sz,
    F.x + a[0] * lx + bb[0] * ly + c[0] * lz, F.y + a[1] * lx + bb[1] * ly + c[1] * lz, F.z + a[2] * lx + bb[2] * ly + c[2] * lz, r, g, b, e);
}
function pLC(F, lx, ly, lz, sx, sy, sz, col, e = 0) { pL(F, lx, ly, lz, sx, sy, sz, col[0], col[1], col[2], e); }
// boîte tournée (cap puis tangage) dans le repère local F
function pLX(F, lx, ly, lz, yaw, pitch, sx, sy, sz, r, g, b, e = 0) {
  const cy = Math.cos(yaw), sy2 = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const A0 = [cy, 0, sy2], A1 = [-sy2 * sp, cp, cy * sp], A2 = [-sy2 * cp, -sp, cy * cp];
  const W = A => [F.a[0] * A[0] + F.b[0] * A[1] + F.c[0] * A[2], F.a[1] * A[0] + F.b[1] * A[1] + F.c[1] * A[2], F.a[2] * A[0] + F.b[2] * A[1] + F.c[2] * A[2]];
  const X = W(A0), Y = W(A1), Z = W(A2), P = fPt(F, lx, ly, lz);
  pPut(X[0] * sx, X[1] * sx, X[2] * sx, Y[0] * sy, Y[1] * sy, Y[2] * sy, Z[0] * sz, Z[1] * sz, Z[2] * sz, P[0], P[1], P[2], r, g, b, e);
}
// boîte allongée entre deux points (bras, jambes, sabres)
function pSeg(a, b, t, r, g, bl, e = 0, t2) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz) || .001, y = [dx / L, dy / L, dz / L];
  let x = [y[1], -y[0], 0]; let xl = Math.hypot(x[0], x[1]); if (xl < .01) { x = [1, 0, 0]; xl = 1; } x = [x[0] / xl, x[1] / xl, 0];
  const z = [y[1] * x[2] - y[2] * x[1], y[2] * x[0] - y[0] * x[2], y[0] * x[1] - y[1] * x[0]], tz = t2 || t;
  pPut(x[0] * t, x[1] * t, x[2] * t, dx, dy, dz, z[0] * tz, z[1] * tz, z[2] * tz, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r, g, bl, e);
}
function pSegC(a, b, t, col, e = 0) { pSeg(a, b, t, col[0], col[1], col[2], e); }

/* ---------- shaders ---------- */
const GLSL_LIGHT = `
uniform vec3 uSunDir, uSunCol, uSkyAmb, uGndAmb, uCam, uFog, uSkyTop, uHeadP, uHeadD;
uniform float uFogK, uReal, uUseShadow, uTime, uNight, uHeadOn, uWet, uCloud;
uniform highp sampler2DShadow uShadow; uniform mat4 uLVP;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p *= 2.03; a *= .5; } return s; }
float fbm3(vec2 p){ return vn(p) * .55 + vn(p * 2.1) * .3 + vn(p * 4.3) * .15; }
float shadowAt(vec3 w, vec3 n){
  if (uUseShadow < .5) return 1.;
  vec4 l = uLVP * vec4(w + n * .3, 1.); vec3 p = l.xyz / l.w * .5 + .5;
  if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1. || p.z > 1.) return 1.;
  float s = 0.; vec2 ts = vec2(1. / 2048.);
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += texture(uShadow, vec3(p.xy + vec2(i, j) * ts * 1.4, p.z - .0011));
  return s / 9.;
}
float headL(vec3 w){
  if (uHeadOn < .5) return 0.; vec3 d = w - uHeadP; float al = dot(d, uHeadD); if (al < 0.) return 0.;
  float side = length(d - uHeadD * al); return smoothstep(75., 0., al) * smoothstep(al * .32 + 1.4, 0., side) * 1.8;
}
float SH = 1.;
vec3 lit(vec3 a, vec3 n, vec3 w){
  SH = shadowAt(w, n);
  float d = max(dot(n, uSunDir), 0.) * SH; vec3 amb = mix(uGndAmb, uSkyAmb, n.y * .5 + .5);
  return a * (amb + uSunCol * d + vec3(1., .93, .8) * headL(w) * uNight);
}
vec3 fogit(vec3 c, vec3 w){ return mix(c, uFog, 1. - exp(-length(w - uCam) * uFogK)); }
vec3 skyRefl(vec3 r){ return uReal > .5 ? mix(uFog, uSkyTop, clamp(r.y * 1.6, 0., 1.)) : vec3(.15,.04,.25); }
`;
const VS_BLD = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aA; layout(location=3) in vec4 aB;
uniform mat4 uVP; uniform vec2 uOff; uniform float uCullZ;
out vec3 vW; out vec3 vN; out vec3 vL; flat out vec4 vB; flat out vec3 vH;
void main(){
  vec2 c = aA.xy + uOff;
  if (c.y > uCullZ) { gl_Position = vec4(2., 2., 2., 1.); return; }
  vec3 p = vec3(c.x + aPos.x * aA.z, aPos.y * aB.x, c.y + aPos.z * aA.w); vW = p; vN = aNor; vB = aB;
  vL = vec3(aPos.x * aA.z, aPos.y * aB.x, aPos.z * aA.w); vH = vec3(aA.z * .5, aB.x, aA.w * .5);
  gl_Position = uVP * vec4(p, 1.);
}`;
const FS_BLD = `#version 300 es
precision highp float;
in vec3 vW; in vec3 vN; in vec3 vL; flat in vec4 vB; flat in vec3 vH; out vec4 o;` + GLSL_LIGHT + `
vec2 AAW = vec2(0.);                                  // largeur d'un pixel : bords lissés (pas d'escaliers ni de scintillement)
float box2(vec2 p, vec2 a, vec2 b){ vec2 w = AAW * .7 + 1e-5; vec2 s = smoothstep(a - w, a + w, p) - smoothstep(b - w, b + w, p); return clamp(s.x, 0., 1.) * clamp(s.y, 0., 1.); }
void main(){
  bool side = vN.y < .5; float u0 = abs(vN.x) > .5 ? vW.z : vW.x;
  if (uReal < .5) {                                   // la simulation néon
    vec3 col = vec3(.05,.016,.11) * (side ? (abs(vN.x) > .5 ? 1. : .78) : .7);
    vec3 neon = vB.z < .5 ? vec3(0.,.9,1.) : vec3(1.,.2,.85);
    if (side) {
      vec2 g = vec2(u0 / 3.0, vW.y / 3.6), cell = floor(g), f = fract(g);
      float win = step(.22, f.x) * step(f.x, .78) * step(.25, f.y) * step(f.y, .72), r = h21(cell + vB.y), on = step(r, .33) * step(2., vW.y);
      vec3 pal = r < .1 ? vec3(1.,.8,.45) : r < .18 ? vec3(0.,.9,1.) : r < .26 ? vec3(1.,.3,.85) : vec3(.75,.85,1.);
      col += win * (on * pal * 1.15 + (1. - on) * vec3(.02,.01,.05));
      col += smoothstep(vB.x - 1.3, vB.x - .3, vW.y) * neon * 1.5;
      if (vB.w > .5) col += (1. - smoothstep(.0, .3, abs(fract(u0 / 9.) - .5) * 9.)) * neon * .9 * step(4., vW.y);
    }
    o = vec4(fogit(col, vW), 1.); return;
  }
  int s = int(vB.z * 6.);
  vec3 base = s == 0 ? vec3(.76,.72,.66) : s == 1 ? vec3(.58,.3,.22) : s == 2 ? vec3(.55,.56,.57) : s == 3 ? vec3(.86,.8,.68) : s == 4 ? vec3(.24,.3,.34) : vec3(.12,.1,.14);
  vec3 n = normalize(vN), col;
  float seed = vB.y, H = vH.y;
  if (!side) {                                         // toit : gravier, acrotère, trappes
    AAW = fwidth(abs(vL.xz)); float ed = min(vH.x - abs(vL.x), vH.z - abs(vL.z));
    vec3 a = vec3(.4,.4,.41) * (.82 + .3 * fbm3(vW.xz * .9)) + (h21(floor(vW.xz * 9.)) - .5) * .05;
    a = mix(a, vec3(.33,.34,.36), box2(abs(vL.xz), vec2(0.), vec2(1.2, 1.2)) * step(10., H));
    if (ed < .45) a = base * 1.08; else if (ed < 1.) a *= .72;
    col = lit(a, n, vW);
    o = vec4(fogit(col, vW), 1.); return;
  }
  bool xf = abs(vN.x) > .5;
  float u = xf ? -vL.z * sign(vN.x) : vL.x * sign(vN.z), fh = xf ? vH.z : vH.x, y = vL.y;
  float cw = s == 4 ? 1.55 : s == 2 ? 3.4 : 2.9, margin = s == 4 ? .35 : 1.3;
  float nC = max(1., floor((2. * fh - 2. * margin) / cw)), span = nC * cw, uu = u + span * .5;
  float inC = step(0., uu) * step(uu, span), cx = fract(uu / cw), ci = floor(uu / cw);
  float gf = 4.4, fl = (y - gf) / 3.3, fi = floor(fl), fy = fract(fl);
  float house = step(H, 11.);
  float wU = fwidth(uu / cw), wF = fwidth(fl), wG = fwidth(uu / (cw * 2.)), wY = fwidth(y), fadeK = 1. - smoothstep(.22, .55, max(wU, wF));                         // maisons : un seul étage, fenêtres simples
  float rr = h21(vec2(ci, fi) + seed * 1.7), rr2 = h21(vec2(ci * 3.1, fi * 1.3) + seed);
  // matière du mur
  vec3 wall = base * (.92 + .16 * fbm3(vec2(u * .35, y * .12) + seed));
  if (s == 1) {                                        // briques
    vec2 bp = vec2(u / .25 + step(.5, fract(y / .15)) * .5, y / .075);
    float mortar = max(step(.86, fract(bp.x)), step(.82, fract(bp.y)));
    wall = mix(mix(base * (.85 + .3 * h21(floor(bp) + seed)), vec3(.62,.58,.52), mortar * .8), base * .95 + .04, smoothstep(.25, .7, fwidth(bp.y)));
  } else if (s == 2) {                                 // panneaux de béton
    float j = max(step(.985, fract(uu / cw)), step(.97, fy)); wall = mix(wall, wall * .7, j);
  }
  wall *= 1. - .18 * smoothstep(.4, .8, vn(vec2(u * 1.3, y * .05) + seed)) * smoothstep(gf + 2., H, y) * .6;   // traînées
  float win = 0., frame = 0., lit2 = 0.; vec3 extra = vec3(0.); float extraK = 0.;
  if (y < gf && house < .5) {                          // rez-de-chaussée : vitrines, auvents
    AAW = vec2(wG, wY);
    float sc = fract(uu / (cw * 2.)), door = step(mod(floor(uu / (cw * 2.)), 3.), .5);
    win = inC * box2(vec2(sc, y), vec2(.06, .35), vec2(.94, 3.3));
    frame = inC * box2(vec2(sc, y), vec2(.03, .25), vec2(.97, 3.4)) * (1. - win);
    if (door > .5) win *= 1. - box2(vec2(sc, y), vec2(.4, 0.), vec2(.6, 2.6)) * .6;
    float aw = step(.45, h21(vec2(seed, 3.)));
    if (aw > .5 && y > 3.45 && y < 4.15 && inC > .5) { vec3 ac = vec3(h21(vec2(seed, 1.)), h21(vec2(seed, 2.)), h21(vec2(seed, 4.))) * .6 + .2;
      extra = mix(ac, vec3(.95), step(.5, fract(uu * 1.2))); extraK = 1.; }
    lit2 = step(.25, h21(vec2(floor(uu / (cw * 2.)), seed)));
  } else if (y > gf - (house > .5 ? 3.6 : 0.) && y < H - 1.) {
    float fy2 = house > .5 ? fract(y / 3.3) : fy;
    vec2 q = vec2(cx, fy2); AAW = vec2(wU, wF);
    if (s == 0) { win = box2(q, vec2(.2, .24), vec2(.8, .8)); frame = box2(q, vec2(.16, .2), vec2(.84, .84)) * (1. - win); if (q.y > .12 && q.y < .2 && q.x > .14 && q.x < .86) { extra = base * 1.25; extraK = 1.; }
      if (mod(ci, 4.) < .5 && cx < .1) { extra = base * 1.12; extraK = 1.; } }
    else if (s == 1) { win = box2(q, vec2(.27, .25), vec2(.73, .78)); frame = box2(q, vec2(.24, .22), vec2(.76, .8)) * (1. - win); if (q.y > .8 && q.y < .88 && q.x > .22 && q.x < .78) { extra = vec3(.8,.76,.68); extraK = 1.; } }
    else if (s == 2) { win = box2(q, vec2(.03, .3), vec2(.97, .76)); frame = box2(q, vec2(.0, .27), vec2(1., .79)) * (1. - win); }
    else if (s == 3) { win = box2(q, vec2(.3, .24), vec2(.7, .82)); frame = box2(q, vec2(.27, .21), vec2(.73, .85)) * (1. - win);
      if (rr2 > .45 && house < .5) { if (q.y < .06) { extra = vec3(.7,.7,.68); extraK = 1.; } else if (q.y < .33 && q.x > .12 && q.x < .88) { float bar = step(.6, fract(uu * 5.)); extra = vec3(.2,.2,.22); extraK = max(bar, step(.28, q.y)) * .9; } } }
    else if (s == 4) { win = 1. - max(step(cx, .05), step(.86, fy)); frame = 1. - win; if (fy > .86) { extra = vec3(.12,.15,.18); extraK = 1.; frame = 0.; } }
    else { win = box2(q, vec2(.3, .3), vec2(.7, .6)) * step(.7, rr); }
    if (house > .5 && s != 4) {                       // maisons : fenêtres à volets
      win = box2(q, vec2(.37, .26), vec2(.63, .8)); frame = box2(q, vec2(.34, .23), vec2(.66, .83)) * (1. - win);
      float sh = box2(q, vec2(.2, .26), vec2(.335, .8)) + box2(q, vec2(.665, .26), vec2(.8, .8)), hs = h21(vec2(seed, 9.));
      vec3 sc = hs < .25 ? vec3(.2,.38,.25) : hs < .5 ? vec3(.25,.35,.55) : hs < .75 ? vec3(.9,.9,.87) : vec3(.45,.3,.2);
      extra = sc * (.85 + .15 * step(.5, fract(fy2 * 28.))); extraK = sh;
    }
    win *= inC; frame *= inC;
    lit2 = step(rr, s == 4 ? .22 : .32);
  }
  if (vB.w > 1.5) { win = 0.; frame = 0.; extraK = 0.; }
  win *= fadeK; frame *= fadeK; extraK *= fadeK;
  // vitrage : reflet du ciel, pièce derrière, stores, lumière la nuit
  vec3 v = normalize(vW - uCam), r = reflect(v, n);
  float fres = .18 + .82 * pow(1. - max(dot(-v, n), 0.), 3.);
  vec3 room = vec3(.05,.05,.055) + rr * vec3(.06,.05,.035);
  float fy3 = y < gf ? y / gf : fy;
  if (rr2 > .62 && y >= gf) room = mix(room, vec3(.55,.52,.47), step(.62, fy3) * step(.5, fract(fy3 * 22.)));
  vec3 tint = s == 4 ? vec3(.05,.1,.12) : vec3(0.);
  vec3 gl = mix(room + tint, skyRefl(r) * (s == 4 ? 1.05 : .9), fres) * (.55 + .45 * max(dot(n, uSunDir), 0.) * uSunCol.g);
  gl += uSunCol * pow(max(dot(r, uSunDir), 0.), 120.) * 1.5;
  gl += lit2 * uNight * mix(vec3(1.,.72,.4), vec3(.7,.8,1.), step(.22, rr)) * (y < gf ? .9 : .6) * (.55 + .45 * rr2);
  vec3 wl = lit(wall, n, vW);
  vec3 fr = lit(s == 1 || s == 3 ? vec3(.88,.87,.84) : s == 4 ? vec3(.1,.11,.12) : vec3(.18,.18,.2), n, vW);
  col = mix(wl, fr, frame);
  col = mix(col, lit(extra, n, vW), extraK * (1. - win));
  col = mix(col, gl, win);
  col = mix(col, mix(wl, gl, s == 4 ? .75 : .3), (1. - fadeK) * (y > gf ? 1. : 0.));   // au loin : teinte moyenne, sans moiré
  // ombre de contact au sol, arêtes, corniche
  col *= (.72 + .28 * smoothstep(0., 2.2, y)) * (.82 + .18 * smoothstep(0., 1.4, fh - abs(u)));
  col = mix(col, lit(base * 1.18, n, vW), step(H - .7, y) * (1. - step(H, y + .0)));
  o = vec4(fogit(col, vW), 1.);
}`;
const VS_GND = `#version 300 es
layout(location=0) in vec2 aP; uniform mat4 uVP; uniform vec3 uCam; out vec3 vW;
void main(){ vec3 p = vec3(uCam.x + aP.x * 4200., 0., uCam.z + aP.y * 4200.); vW = p; gl_Position = uVP * vec4(p, 1.); }`;
const FS_GND = `#version 300 es
precision highp float;
in vec3 vW; out vec4 o; uniform sampler2D uLots;` + GLSL_LIGHT + `
float lampGlow(vec2 p){
  vec2 m = mod(p, 100.), sd = min(m, 100. - m);
  float lx = mod(p.x - 25., 50.) - 25., lz = mod(p.y - 25., 50.) - 25.;
  return exp(-(lx * lx + (sd.y - 10.6) * (sd.y - 10.6)) / 70.) + exp(-(lz * lz + (sd.x - 10.6) * (sd.x - 10.6)) / 70.);
}
vec3 asphalt(vec2 p, float lat){
  float g = h21(floor(p * 14.)) * .05 + h21(floor(p * 3.)) * .03;
  float tone = fbm3(p * .04) * .08 + fbm3(p * .35) * .04;
  vec3 a = vec3(.15,.15,.16) + g + tone;
  float pch = step(.72, vn(p * .07 + 9.)); a = mix(a, a * .78, pch * step(.5, vn(p * .5)));
  float wear = exp(-pow(abs(lat) - 1.6, 2.) / .12) + exp(-pow(abs(lat) - 3.2, 2.) / .12) + exp(-pow(abs(lat) - 5.8, 2.) / .12) + exp(-pow(abs(lat) - 7.4, 2.) / .12);
  a *= 1. - wear * .12;
  float crack = 1. - smoothstep(.0, .006, abs(vn(p * 1.7) - .5)); a = mix(a, a * .55, crack * step(.72, vn(p * .06 + 3.)) * .7);
  return a;
}
void main(){
  if (uReal < .5) {
    vec2 m = mod(vW.xz, 90.), sd = min(m, 90. - m); bool road = sd.x < 15. || sd.y < 15.;
    vec3 col = road ? vec3(.025,.008,.06) : vec3(.055,.018,.11);
    vec2 g = abs(fract(vW.xz / 10.) - .5) * 10.;
    col += max(smoothstep(4.82, 5., g.x), smoothstep(4.82, 5., g.y)) * vec3(.6,.12,1.) * (road ? .3 : .85);
    col += ((1. - smoothstep(.15, .3, sd.x)) * step(.5, fract(vW.z / 12.)) * step(15., sd.y) + (1. - smoothstep(.15, .3, sd.y)) * step(.5, fract(vW.x / 12.)) * step(15., sd.x))
      * vec3(0.,.9,1.) * mix(.35, 1., smoothstep(4., 40., length(vW - uCam)));
    o = vec4(fogit(col, vW), 1.); return;
  }
  float isl = max(abs(vW.x), abs(vW.z)), t = uTime;
  bool pier = abs(vW.x - 300.) < 5. && vW.z > 880. && vW.z < 1060.;
  float nz = h21(floor(vW.xz * 2.)) * .04, shiny = 0.;
  vec3 a;
  if (pier) { a = vec3(.45,.33,.22) * (.8 + .2 * h21(vec2(floor(vW.z * 2.), 1.))) * (.8 + .2 * step(.08, fract(vW.z * 2.))); }
  else if (isl > 900.) {                              // la mer
    vec2 p = vW.xz * .06;
    vec3 wn = normalize(vec3(sin(p.x * 2.1 + t * 1.3) * .06 + sin(p.y * 3.7 + t * .8) * .04 + (vn(vW.xz * .5 + t * .3) - .5) * .05, 1., cos(p.y * 1.9 - t * 1.1) * .06 + sin((p.x + p.y) * 4.3 + t * 1.7) * .03));
    vec3 v = normalize(vW - uCam), r = reflect(v, wn);
    float fres = .03 + .97 * pow(1. - max(dot(-v, wn), 0.), 5.);
    vec3 deep = mix(vec3(.02,.14,.22), vec3(.05,.3,.33), 1. - smoothstep(900., 960., isl)) * (.2 + .8 * uSunCol.g);
    vec3 col = mix(deep, skyRefl(r), fres) + uSunCol * pow(max(dot(r, uSunDir), 0.), 300.) * 3.;
    col = mix(col, vec3(.85,.9,.9) * (.3 + .7 * uSunCol.g), (1. - smoothstep(0., 7., isl - 900.)) * (.5 + .5 * sin(isl * 1.3 - t * 2.)) * .55);
    o = vec4(fogit(col, vW), 1.); return;
  }
  else if (isl > 830.) { a = mix(vec3(.84,.76,.57), vec3(.6,.52,.38), smoothstep(885., 900., isl)) * (.94 + .06 * sin(isl * 3. + vn(vW.xz * .3) * 6.)) + nz; }
  else if (isl > 813.) { a = vec3(.33,.48,.22) * (.8 + .35 * fbm3(vW.xz * .3)) + nz; if (abs(isl - 821.) < 2.5) a = vec3(.72,.68,.6) * (.9 + .1 * h21(floor(vW.xz / .6))); }
  else {
    vec2 m = mod(vW.xz, 100.), sd = min(m, 100. - m); float dr = min(sd.x, sd.y);
    ivec2 cell = clamp(ivec2(floor(vW.xz / 100.)) + 8, 0, 15); float typ = floor(texelFetch(uLots, cell, 0).r * 255. + .5);
    if (vW.x > -787. && vW.x < -513. && vW.z > -787. && vW.z < -513.) {   // base militaire
      vec2 tt = abs(fract(vW.xz / 6.) - .5); a = vec3(.5, .5, .47) * (.9 + .12 * fbm3(vW.xz * .2)) - step(.485, max(tt.x, tt.y)) * .06;
      a = mix(a, vec3(.85, .7, .15), (1. - smoothstep(.15, .25, abs(vW.z + 650.))) * step(-620., vW.x));
      float hp = length(vW.xz - vec2(-580., -600.)); a = mix(a, vec3(.85, .7, .15), step(abs(hp - 9.), .35)); a = mix(a, vec3(.25, .3, .2), step(-560., vW.x) * step(vW.x, -520.) * step(-760., vW.z) * step(vW.z, -680.) * .0);
      if (vW.x > -722. && vW.x < -524. && vW.z > -577. && vW.z < -543.) { a = vec3(.17, .17, .18) * (.92 + .1 * fbm3(vW.xz * .3)); a = mix(a, vec3(.95), step(abs(vW.z + 560.), .25) * step(.5, fract(vW.x / 15.))); a = mix(a, vec3(.95), step(14.4, abs(vW.z + 560.)) * step(abs(vW.z + 560.), 14.8)); }
      shiny = .5;
    }
    else if (max(abs(vW.x), abs(vW.z)) < 87.) {           // la grande place : pavés en chevrons
      shiny = 1.;
      vec2 q = vW.xz / vec2(1., .5); float row = floor(q.y); vec2 b = vec2(q.x + mod(row, 2.) * .5, q.y);
      a = vec3(.66,.63,.58) * (.88 + .2 * h21(floor(b) + 3.)) - step(.93, fract(b.x)) * .1 - step(.9, fract(b.y)) * .1;
      float rr = length(vW.xz - vec2(0., 45.)); a = mix(a, vec3(.52,.5,.48), step(abs(rr - 14.), .8));
      a = mix(a, vec3(.75,.72,.66), step(abs(length(vW.xz) - 60.), .6));
    }
    else if (dr < 9.) {                               // routes
      shiny = 1.;
      bool alongZ = sd.x < 9. && sd.y >= 9.5, alongX = sd.y < 9. && sd.x >= 9.5;
      float lat = alongZ ? (m.x < 50. ? m.x : m.x - 100.) : (m.y < 50. ? m.y : m.y - 100.);
      a = asphalt(vW.xz, (alongZ || alongX) ? lat : 99.);
      float paintW = .8 + .2 * vn(vW.xz * 2.);
      if (alongZ) { a = mix(a, vec3(.85,.75,.2) * paintW, 1. - smoothstep(.1, .16, abs(sd.x - .25))); a = mix(a, vec3(.9) * paintW, (1. - smoothstep(.06, .12, abs(sd.x - 4.6))) * step(.5, fract(vW.z / 9.))); a = mix(a, vec3(.9) * paintW, 1. - smoothstep(.08, .14, abs(sd.x - 8.6))); }
      if (alongX) { a = mix(a, vec3(.85,.75,.2) * paintW, 1. - smoothstep(.1, .16, abs(sd.y - .25))); a = mix(a, vec3(.9) * paintW, (1. - smoothstep(.06, .12, abs(sd.y - 4.6))) * step(.5, fract(vW.x / 9.))); a = mix(a, vec3(.9) * paintW, 1. - smoothstep(.08, .14, abs(sd.y - 8.6))); }
      if (sd.x < 9. && sd.y >= 9.5 && sd.y < 12.5) a = mix(a, vec3(.92) * paintW, step(.5, fract(vW.x / 1.2)));
      if (sd.y < 9. && sd.x >= 9.5 && sd.x < 12.5) a = mix(a, vec3(.92) * paintW, step(.5, fract(vW.z / 1.2)));
      if (alongZ || alongX) { float along = alongZ ? vW.z : vW.x; float mh = length(vec2(abs(lat) - 2.4, mod(along, 50.) - 25.)); a = mix(a, vec3(.12,.12,.13) * (.8 + .4 * step(.5, fract(along * 8.))), step(mh, .38)); a = mix(a, vec3(.25), step(abs(mh - .38), .03)); }
    }
    else if (dr < 13.) {                              // trottoirs : dalles, bordure
      shiny = .8;
      vec2 tl = floor(vW.xz / 1.5), tt = abs(fract(vW.xz / 1.5) - .5);
      a = vec3(.64,.62,.59) * (.9 + .14 * h21(tl)) - step(.465, max(tt.x, tt.y)) * .08 + nz;
      if (dr < 9.45) a = vec3(.7,.69,.66) * (.9 + .1 * h21(floor(vW.xz * 2.)));
      if (dr < 9.1) a = vec3(.3);
    }
    else {
      vec2 lm = mod(vW.xz, 100.);
      if (typ > .5 && typ < 1.5) { a = vec3(.24,.42,.16) * (.75 + .4 * fbm3(vW.xz * .25)) + (h21(floor(vW.xz * 6.)) - .5) * .05;
        a = mix(a, vec3(.95,.9,.4), step(.995, h21(floor(vW.xz * 4.)))); float rr = length(lm - 50.); a = mix(a, vec3(.58,.5,.38) * (.9 + .1 * h21(floor(vW.xz * 3.))), step(abs(rr - 24.), 1.6)); }
      else if (typ > 1.5 && typ < 2.5) { a = asphalt(vW.xz, 99.) * .95; float st = step(.95, fract(vW.x / 3.)) * (step(abs(lm.y - 30.), 6.) + step(abs(lm.y - 70.), 6.)); a = mix(a, vec3(.85), st); }
      else if (typ > 4.5) { vec2 tt = abs(fract(vW.xz / 4.) - .5); a = vec3(.62,.61,.6) * (.92 + .1 * h21(floor(vW.xz / 4.))) - step(.48, max(tt.x, tt.y)) * .05 + nz; }
      else if (typ > 3.5) { a = vec3(.3,.46,.2) * (.8 + .35 * fbm3(vW.xz * .3)) + nz * 2.; }
      else { a = vec3(.55,.54,.51) * (.88 + .18 * fbm3(vW.xz * .15)) + nz; vec2 tt = abs(fract(vW.xz / 3.) - .5); a -= step(.48, max(tt.x, tt.y)) * .04; }
    }
  }
  float pud = smoothstep(.58, .7, vn(vW.xz * .12)) * uWet * shiny;
  a *= 1. - .3 * uWet * (.4 + .6 * shiny) - .2 * pud;
  float lg = lampGlow(vW.xz) * step(isl, 815.) * step(87., max(abs(vW.x), abs(vW.z)));
  vec3 col = lit(a, vec3(0., 1., 0.), vW) + lg * vec3(1., .75, .45) * .45 * uNight;
  if (uWet * shiny > .01) {                         // chaussée mouillée : reflets du ciel, des lampadaires et du soleil
    vec3 v = normalize(vW - uCam), nn = normalize(vec3((vn(vW.xz * 3. + uTime * .5) - .5) * .06 * (1. - pud), 1., (vn(vW.xz * 3.1 - uTime * .4) - .5) * .06 * (1. - pud)));
    vec3 r = reflect(v, nn); float fr = .04 + .96 * pow(1. - max(dot(-v, nn), 0.), 5.);
    col = mix(col, skyRefl(r) + uSunCol * pow(max(dot(r, uSunDir), 0.), 200.) * 2. + lg * vec3(1., .75, .45) * .8 * uNight, clamp(fr * (uWet * shiny * .6 + pud * .5) + pud * .25, 0., .85));
  }
  o = vec4(fogit(col, vW), 1.);
}`;
const VS_SKY = `#version 300 es
layout(location=0) in vec2 aP; uniform vec3 uF, uR, uU, uFr; out vec3 vR;
void main(){ float xv = mix(uFr.x, uFr.y, (aP.x + 1.) * .5); vR = uF + uR * xv + uU * (aP.y * uFr.z); gl_Position = vec4(aP, .9999, 1.); }`;
const FS_SKY = `#version 300 es
precision highp float;
in vec3 vR; out vec4 o; uniform float uSunVis, uDusk;` + GLSL_LIGHT + `
void main(){
  vec3 d = normalize(vR); float y = d.y;
  if (uReal < .5) {
    vec3 col = mix(uFog, vec3(.12,.02,.25), smoothstep(0., .25, y)); col = mix(col, vec3(.01,0.,.04), smoothstep(.25, .9, y));
    vec3 sd = normalize(vec3(0., .1, -1.)); float a = acos(clamp(dot(d, sd), -1., 1.)), R = .19;
    if (a < R) { float k = (d.y - (sd.y - R)) / (2. * R); vec3 sc = mix(vec3(.75,.15,1.), mix(vec3(1.,.35,.8), vec3(1.,.9,.42), smoothstep(.4, 1., k)), smoothstep(0., .5, k));
      float stripe = step(.55, fract((sd.y - d.y) * 55.)) * step(d.y, sd.y); col = mix(col, sc, 1. - stripe * .95); }
    col += vec3(1.,.3,.8) * .4 * exp(-a * 5.);
    if (y > .03) { vec2 st = floor(d.xz / (d.y + .35) * 420.); col += step(.9975, h21(st)) * vec3(.9) * smoothstep(.03, .3, y); }
    o = vec4(col, 1.); return;
  }
  vec3 col = mix(uFog, uSkyTop, pow(clamp(y, 0., 1.), .5));
  float sd = max(dot(d, uSunDir), 0.);
  if (uSunVis > .5) col += (1. - uCloud * .9) * vec3(1.,.92,.75) * pow(sd, 1500.) * 14. + uSunCol * pow(sd, 8.) * .25 + vec3(1.,.45,.2) * pow(sd, 3.) * uDusk * .6;
  else col += vec3(.9,.92,1.) * smoothstep(.9993, .9996, sd) + vec3(.3,.35,.5) * pow(sd, 40.) * .2;
  if (y > 0.) { vec2 st = floor(d.xz / (d.y + .3) * 500.); col += step(.998, h21(st)) * uNight * .8 * smoothstep(0., .2, y); }
  if (y > .01) {
    vec2 p = d.xz / d.y * 900. + vec2(uTime * 6., uTime * 2.);
    float c = smoothstep(.52 - uCloud * .4, .78 - uCloud * .3, fbm(p * .0016)) * smoothstep(.01, .2, y);
    vec3 cc = mix(vec3(.78,.8,.85), vec3(1.), smoothstep(.55, .9, fbm(p * .0016 + 3.))) * (.12 + .88 * (1. - uNight)) * (.85 + .25 * sd) * (1. - uCloud * .45) + vec3(1.,.5,.3) * uDusk * .35 * (1. - uCloud);
    col = mix(col, cc, c * .9);
  }
  if (y < 0.) col = mix(uFog, uFog * .7, clamp(-y * 6., 0., 1.));
  o = vec4(col, 1.);
}`;
const VS_PART = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor;
layout(location=2) in vec4 m0; layout(location=3) in vec4 m1; layout(location=4) in vec4 m2; layout(location=5) in vec4 m3; layout(location=6) in vec4 aCol;
uniform mat4 uVP;
out vec3 vW; out vec3 vN; flat out vec4 vCol;
void main(){
  mat4 M = mat4(m0, m1, m2, m3);
  vec4 w = M * vec4(aPos, 1.); vW = w.xyz; vN = normalize(mat3(M) * aNor); vCol = aCol; gl_Position = uVP * w;
}`;
// matières des pièces (canal « e ») : >0 lumineux · -1 vitre · -2 parquet · -3 carrelage · -4 moquette · -5 marbre · -6 briques · -10 peinture métallisée · -11 chrome · ≥4.5 lumière de nuit
const FS_PART = `#version 300 es
precision highp float;
in vec3 vW; in vec3 vN; flat in vec4 vCol; out vec4 o;` + GLSL_LIGHT + `
void main(){
  vec3 n = normalize(vN), col, c = vCol.rgb; float a = vCol.a;
  vec3 v = normalize(vW - uCam), r = reflect(v, n);
  float f = pow(1. - max(dot(-v, n), 0.), 4.), real = step(.5, uReal);
  if (a > 0. && a < 4.5) { o = vec4(fogit(c * (1. + a), vW), 1.); return; }
  vec2 fp = abs(n.y) > .5 ? vW.xz : abs(n.x) > .5 ? vW.zy : vW.xy;
  if (a < -1.5 && a > -2.5) { vec2 q = vec2(fp.x / .2, fp.y / 1.4 + floor(fp.x / .2) * .37); c *= .8 + .25 * h21(floor(q)) + .05 * sin(fp.y * 40. + h21(floor(q)) * 9.); c *= 1. - step(.94, fract(q.x)) * .3; }
  else if (a < -2.5 && a > -3.5) { vec2 q = floor(fp / .6); c *= .9 + .1 * mod(q.x + q.y, 2.); vec2 g = abs(fract(fp / .6) - .5); c *= 1. - step(.47, max(g.x, g.y)) * .25; }
  else if (a < -3.5 && a > -4.5) { c *= .85 + .3 * fbm3(fp * 6.); }
  else if (a < -4.5 && a > -5.5) { float vein = smoothstep(.02, .0, abs(fbm(fp * .7) - .5)); c = mix(c, c * .6, vein); c *= .95 + .05 * vn(fp * 3.); }
  else if (a < -5.5 && a > -6.5) { vec2 bp = vec2(fp.x / .25 + step(.5, fract(fp.y / .15)) * .5, fp.y / .075); c = mix(c * (.85 + .3 * h21(floor(bp))), vec3(.62,.58,.52), max(step(.86, fract(bp.x)), step(.82, fract(bp.y))) * .8); }
  else if (a < -6.5 && a > -7.5) { vec2 q = vec2(fp.x / .42, fp.y / .3); q.x += step(.5, fract(q.y * .5)) * .5; c *= .82 + .2 * h21(floor(q)) - step(.85, fract(q.y)) * .18; }
  col = lit(c, n, vW);
  if (a > -1.5 && a < -.5) col = col * .45 + skyRefl(r) * (.25 + .6 * f) * real + uSunCol * pow(max(dot(r, uSunDir), 0.), 200.) * 2. * SH;   // vitres
  else if (a < -9.5 && a > -10.5) col += (skyRefl(r) * (.1 + .6 * f) + uSunCol * pow(max(dot(r, uSunDir), 0.), 90.) * 1.6 * SH) * real + c * .08;   // peinture métallisée
  else if (a < -10.5) col = lit(vec3(.25), n, vW) + skyRefl(r) * .7 * real + uSunCol * pow(max(dot(r, uSunDir), 0.), 60.) * 2. * SH;           // chrome
  else if (a < -1.5) col += skyRefl(r) * f * (a < -4.5 ? .35 : .15) * real;
  else col += skyRefl(r) * f * .25 * real * step(uReal, 1.5);
  if (a >= 4.5) col += c * (a - 5.) * uNight;
  o = vec4(fogit(col, vW), 1.);
}`;
const VS_DEPTH = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=2) in vec4 aA; layout(location=3) in vec4 aB; uniform mat4 uVP;
void main(){ gl_Position = uVP * vec4(aA.x + aPos.x * aA.z, aPos.y * aB.x, aA.y + aPos.z * aA.w, 1.); }`;
const VS_DEPTHP = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=2) in vec4 m0; layout(location=3) in vec4 m1; layout(location=4) in vec4 m2; layout(location=5) in vec4 m3; layout(location=6) in vec4 aCol;
uniform mat4 uVP;
void main(){ if (aCol.a > 0. && aCol.a < 4.5) { gl_Position = vec4(2.,2.,2.,1.); return; } gl_Position = uVP * (mat4(m0, m1, m2, m3) * vec4(aPos, 1.)); }`;
const FS_DEPTH = `#version 300 es
precision mediump float; out vec4 o; void main(){ o = vec4(1.); }`;
const VS_QUAD = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec2 aUV; uniform mat4 uVP; out vec2 vUV; out vec3 vW;
void main(){ vUV = aUV; vW = aP; gl_Position = uVP * vec4(aP, 1.); }`;
const FS_GLASS = `#version 300 es
precision highp float;
in vec2 vUV; in vec3 vW; uniform vec3 uCam; out vec4 o;
void main(){
  float d = length(vW - uCam), near = 1. - smoothstep(20., 160., d);
  float scan = step(.5, fract(vW.y * 1.5)) * .25;
  vec3 col = vec3(.4,.9,1.) * (.08 + scan * .1) + vec3(.6,.95,1.) * near * .12;
  float edge = 1. - smoothstep(0., .02, abs(fract(vW.x / 40.) - .5) - .48);
  o = vec4(col + edge * vec3(0.,.6,.8) * .1 * near, .1 + near * .18);
}`;
const FS_SCREEN = `#version 300 es
precision highp float;
in vec2 vUV; in vec3 vW; uniform sampler2D uTex; uniform float uHas; uniform vec2 uUVx; out vec4 o;
void main(){
  vec3 c = uHas > .5 ? texture(uTex, vec2(uUVx.x + vUV.x * uUVx.y, vUV.y)).rgb : mix(vec3(.12,.02,.25), vec3(1.,.3,.8), smoothstep(.3, .0, abs(vUV.y - .45)));
  c *= .9 + .1 * step(.5, fract(vUV.y * 270.)); c *= 1.25;
  o = vec4(c, 1.);
}`;

const VS_POST = `#version 300 es
layout(location=0) in vec2 aP; out vec2 vUV; void main(){ vUV = aP * .5 + .5; gl_Position = vec4(aP, 0., 1.); }`;
const FS_POST = `#version 300 es
precision highp float;
in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform float uMode, uNight, uWet;
void main(){
  vec3 c = texture(uTex, vUV).rgb;
  vec3 b1 = textureLod(uTex, vUV, 3.).rgb, b2 = textureLod(uTex, vUV, 5.).rgb;
  vec3 bloom = max(b1 - .7, 0.) * .55 + max(b2 - .58, 0.) * .75;
  if (uMode < .5) c += bloom * 1.7;
  else if (uMode < 1.5) {
    c += bloom * (.7 + uNight * .9);
    float l = dot(c, vec3(.2126, .7152, .0722));
    c = mix(vec3(l), c, 1.16 - uWet * .25);
    c = mix(c, c * c * (3. - 2. * c), .3);
    c *= mix(vec3(1.06, 1.0, .9), vec3(.88, .96, 1.08), uNight);
    c = mix(c, c * vec3(.95, 1., 1.04), uWet * .5);
  } else c += bloom * .6;
  vec2 q = (vUV - .5) * vec2(1.25, 1.);
  c *= 1. - .28 * smoothstep(.35, .95, length(q));
  o = vec4(max(c, 0.), 1.);
}`;

/* ---------- géométrie : un cube (posé au sol ou centré) ---------- */
function cubeData(centered) {
  const F = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]], v = [], idx = [], oy = centered ? 0 : .5;
  F.forEach((n, f) => {
    const [nx, ny, nz] = n, u = ny ? [1, 0, 0] : [nz, 0, -nx], w = ny ? [0, 0, -ny] : [0, 1, 0];
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => v.push(nx * .5 + u[0] * a * .5 + w[0] * b * .5, oy + ny * .5 + u[1] * a * .5 + w[1] * b * .5, nz * .5 + u[2] * a * .5 + w[2] * b * .5, nx, ny, nz));
    const o = f * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  return { v: new Float32Array(v), i: new Uint16Array(idx) };
}

// prisme (toit à deux pans) : arête le long de x, base 1 x 1 en y = 0, sommet en y = 1
function prismData() {
  const v = [], idx = [], add = (pts, n) => { const o = v.length / 6; for (const p of pts) v.push(p[0], p[1], p[2], n[0], n[1], n[2]); for (let k = 1; k < pts.length - 1; k++) idx.push(o, o + k, o + k + 1); };
  const A = x => [x, 0, -.5], B = x => [x, 0, .5], C = x => [x, 1, 0], s1 = V3.norm([0, .5, -1]), s2 = V3.norm([0, .5, 1]);
  add([A(-.5), C(-.5), C(.5), A(.5)], s1); add([B(-.5), B(.5), C(.5), C(-.5)], s2);
  add([A(-.5), B(-.5), C(-.5)], [-1, 0, 0]); add([A(.5), C(.5), B(.5)], [1, 0, 0]); add([A(-.5), A(.5), B(.5), B(-.5)], [0, -1, 0]);
  return { v: new Float32Array(v), i: new Uint16Array(idx), count: idx.length };
}
// sphère (rayon 0,5) et cylindre (diamètre 1, hauteur 1, axe y) : corps, têtes, roues, feuillages
function sphereData(seg = 14, rings = 9) {
  const v = [], idx = [];
  for (let r = 0; r <= rings; r++) { const th = r / rings * Math.PI, y = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k <= seg; k++) { const ph = k / seg * Math.PI * 2, x = s * Math.cos(ph), z = s * Math.sin(ph); v.push(x * .5, y * .5, z * .5, x, y, z); } }
  for (let r = 0; r < rings; r++) for (let k = 0; k < seg; k++) { const a = r * (seg + 1) + k, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return { v: new Float32Array(v), i: new Uint16Array(idx), count: idx.length };
}
function cylData(seg = 14) {
  const v = [], idx = [];
  for (let k = 0; k <= seg; k++) { const ph = k / seg * Math.PI * 2, x = Math.cos(ph), z = Math.sin(ph); v.push(x * .5, -.5, z * .5, x, 0, z, x * .5, .5, z * .5, x, 0, z); }
  for (let k = 0; k < seg; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  for (const yy of [-.5, .5]) { const c = v.length / 6; v.push(0, yy, 0, 0, Math.sign(yy), 0);
    for (let k = 0; k <= seg; k++) { const ph = k / seg * Math.PI * 2; v.push(Math.cos(ph) * .5, yy, Math.sin(ph) * .5, 0, Math.sign(yy), 0); }
    for (let k = 0; k < seg; k++) idx.push(c, c + 1 + k, c + 2 + k); }
  return { v: new Float32Array(v), i: new Uint16Array(idx), count: idx.length };
}
const DYNS = { d: new Float32Array(16000 * 20), n: 0, max: 16000 }, DYNC = { d: new Float32Array(16000 * 20), n: 0, max: 16000 };
const STS = { d: new Float32Array(9000 * 20), n: 0, max: 9000 }, STC = { d: new Float32Array(6000 * 20), n: 0, max: 6000 };
let SPT = DYNS, CPT = DYNC;                               // tampons visés pour les sphères et les cylindres
function pLS(F, lx, ly, lz, sx, sy, sz, c, e = 0) { const sv = PT; PT = SPT; pL(F, lx, ly, lz, sx, sy, sz, c[0], c[1], c[2], e); PT = sv; }
function pSph(x, y, z, yaw, sx, sy, sz, c, e = 0) { const sv = PT; PT = SPT; pBox(x, y, z, yaw, sx, sy, sz, c[0], c[1], c[2], e); PT = sv; }
function pCyl(a, b, d, c, e = 0) { const sv = PT; PT = CPT; pSeg(a, b, d, c[0], c[1], c[2], e); PT = sv; }
// toits en prisme : écrits dans un tampon à part pendant la génération
const PRI = { d: new Float32Array(4000 * 20), n: 0, max: 4000 };
function pPri(F, lx, ly, lz, sx, sy, sz, r, g, b, e = 0) { const sv = PT; PT = PRI; pL(F, lx, ly, lz, sx, sy, sz, r, g, b, e); PT = sv; }

/* ---------- initialisation WebGL ---------- */
let GPU = null;
function gInit() {
  const gl = gCan.getContext("webgl2", { antialias: false, alpha: false, depth: true, powerPreference: "high-performance" });
  if (!gl) return null;
  const prog = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh)); gl.attachShader(p, sh); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name; u[nm] = gl.getUniformLocation(p, nm); }
    return { p, u };
  };
  const g = { gl, bld: prog(VS_BLD, FS_BLD), gnd: prog(VS_GND, FS_GND), sky: prog(VS_SKY, FS_SKY), part: prog(VS_PART, FS_PART),
    dB: prog(VS_DEPTH, FS_DEPTH), dP: prog(VS_DEPTHP, FS_DEPTH), glass: prog(VS_QUAD, FS_GLASS), screen: prog(VS_QUAD, FS_SCREEN), post: prog(VS_POST, FS_POST) };
  const buf = (data, target = gl.ARRAY_BUFFER, usage = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, data, usage); return b; };
  const cubeB = cubeData(false), cubeC = cubeData(true);
  cubeB.vb = buf(cubeB.v); cubeB.ib = buf(cubeB.i, gl.ELEMENT_ARRAY_BUFFER); cubeC.vb = buf(cubeC.v); cubeC.ib = buf(cubeC.i, gl.ELEMENT_ARRAY_BUFFER);
  g.vao = (cube, inst, kind) => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, cube.vb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, cube.ib); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    const n = kind === "bld" ? 2 : 5, stride = kind === "bld" ? 32 : 80;
    for (let k = 0; k < n; k++) { gl.enableVertexAttribArray(2 + k); gl.vertexAttribPointer(2 + k, 4, gl.FLOAT, false, stride, k * 16); gl.vertexAttribDivisor(2 + k, 1); }
    gl.bindVertexArray(null); return vao;
  };
  g.buf = buf; g.cubeB = cubeB; g.cubeC = cubeC;
  // les mondes (bâtiments + décor fixe)
  const sim = genSim(), isl = genIsland();
  g.sim = { n: sim.inst.length / 8, vao: g.vao(cubeB, buf(sim.inst), "bld") };
  g.tower = { vao: g.vao(cubeB, buf(sim.tower), "bld") };
  g.real = { n: isl.inst.length / 8, vao: g.vao(cubeB, buf(isl.inst), "bld") };
  g.stat = { n: isl.stat.n, vao: g.vao(cubeC, buf(isl.stat.d.subarray(0, isl.stat.n * 20)), "part") };
  const pr = prismData(); pr.vb = buf(pr.v); pr.ib = buf(pr.i, gl.ELEMENT_ARRAY_BUFFER); g.priCount = pr.count;
  g.pri = { n: PRI.n, vao: g.vao(pr, buf(PRI.d.subarray(0, Math.max(1, PRI.n) * 20)), "part") };
  g.dynIb = buf(DYN.d, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); g.dynVao = g.vao(cubeC, g.dynIb, "part");
  const sp = sphereData(), cy = cylData(); sp.vb = buf(sp.v); sp.ib = buf(sp.i, gl.ELEMENT_ARRAY_BUFFER); cy.vb = buf(cy.v); cy.ib = buf(cy.i, gl.ELEMENT_ARRAY_BUFFER);
  g.sphCount = sp.count; g.cylCount = cy.count;
  g.dsIb = buf(DYNS.d, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); g.dsVao = g.vao(sp, g.dsIb, "part");
  g.dcIb = buf(DYNC.d, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); g.dcVao = g.vao(cy, g.dcIb, "part");
  g.ss = { n: STS.n, vao: g.vao(sp, buf(STS.d.subarray(0, Math.max(1, STS.n) * 20)), "part") };
  g.sc = { n: STC.n, vao: g.vao(cy, buf(STC.d.subarray(0, Math.max(1, STC.n) * 20)), "part") };
  g.postVAO = (() => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf(new Float32Array([-1, -1, 3, -1, -1, 3])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return vao; })();
  g.samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
  // sol, ciel, vitre, écran géant
  const quad2 = pts => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf(new Float32Array(pts)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return vao; };
  g.gVAO = quad2([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]); g.sVAO = quad2([-1, -1, 3, -1, -1, 3]);
  const quad3 = p => { const vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf(new Float32Array(p)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); gl.bindVertexArray(null); return vao; };
  g.glassVAO = quad3([-4000, 0, 0, 0, 0, 4000, 0, 0, 1, 0, 4000, 2500, 0, 1, 1, -4000, 0, 0, 0, 0, 4000, 2500, 0, 1, 1, -4000, 2500, 0, 0, 1]);
  const hw = MON.w / 2, y0 = MON.y0, y1 = MON.y0 + MON.h, zf = .6;
  g.screenVAO = quad3([-hw, y0, zf, 0, 0, hw, y0, zf, 1, 0, hw, y1, zf, 1, 1, -hw, y0, zf, 0, 0, hw, y1, zf, 1, 1, -hw, y1, zf, 0, 1]);
  // ombres
  g.shadowTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, g.shadowTex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 2048, 2048);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  g.shadowFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, g.shadowFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, g.shadowTex, 0);
  gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  // image de la simulation pour l'écran géant
  g.screenTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, g.screenTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([40, 10, 60, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  // plan des quartiers (parc, parking…) pour le sol
  g.lotTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, g.lotTex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 16, 16, 0, gl.RED, gl.UNSIGNED_BYTE, isl.lotTypes);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return g;
}

// image hors écran multi-échantillonnée (bords lisses) puis résolue dans une texture avec mipmaps (pour le halo)
function ensurePost(g, w, h) {
  const gl = g.gl;
  if (g.postFail) return false;
  if (g.postW === w && g.postH === h) return true;
  try {
    for (const k of ["msFB", "rsFB"]) if (g[k]) gl.deleteFramebuffer(g[k]);
    for (const k of ["msCol", "msDep"]) if (g[k]) gl.deleteRenderbuffer(g[k]);
    if (g.rsTex) gl.deleteTexture(g.rsTex);
    g.msCol = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, g.msCol); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, g.samples, gl.RGBA8, w, h);
    g.msDep = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, g.msDep); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, g.samples, gl.DEPTH_COMPONENT24, w, h);
    g.msFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, g.msFB);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, g.msCol); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, g.msDep);
    const ok1 = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    g.rsTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, g.rsTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    g.rsFB = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, g.rsFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g.rsTex, 0);
    const ok2 = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (!ok1 || !ok2) { g.postFail = true; return false; }
    g.postW = w; g.postH = h; return true;
  } catch (e) { g.postFail = true; gl.bindFramebuffer(gl.FRAMEBUFFER, null); return false; }
}

/* ---------- lumière selon le monde et l'heure ---------- */
// le soleil se lève à 6 h 30 et se couche à 20 h 30
function sunAngle(h) { return h >= 6.5 && h <= 20.5 ? (h - 6.5) / 14 * Math.PI : Math.PI + (((h - 20.5) % 24 + 24) % 24) / 10 * Math.PI; }
const ENV = {};
function computeEnv() {
  if (G.world === "sim") Object.assign(ENV, { sun: [0, .1, -1], sunCol: [0, 0, 0], skyAmb: [.25, .1, .35], gndAmb: [.1, .04, .12], fog: [.17, .035, .24], fogK: .0013, night: 1, skyTop: [.12, .02, .25], shadow: false, sunVis: 1, dusk: 0 });
  else if (G.world === "inside") Object.assign(ENV, { sun: V3.norm([.3, 1, .4]), sunCol: [.5, .47, .42], skyAmb: [.55, .52, .5], gndAmb: [.32, .3, .3], fog: [0, 0, 0], fogK: 0, night: 0, skyTop: [.2, .2, .25], shadow: false, sunVis: 1, dusk: 0 });
  else {
    const ang = sunAngle(GS.tod), e = Math.sin(ang);
    const sun = V3.norm([-Math.cos(ang) * .9, e, .38]), day = smooth(-.1, .22, e), hi = smooth(.05, .45, e);
    const dusk = clamp(1 - Math.abs(e) / .28, 0, 1) * (e > -.15 ? 1 : 0);
    const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
    const top = mixc([.012, .02, .06], mixc([.22, .25, .5], [.2, .43, .8], hi), day);
    const hor = mixc([.03, .05, .11], mixc([.95, .58, .38], [.74, .82, .9], hi), day);
    const sunCol = e > 0 ? mixc([1, .5, .28], [1.05, .98, .88], hi).map(v => v * day) : [.1, .12, .19];
    Object.assign(ENV, { sun: e > 0 ? sun : V3.mul(sun, -1).map((v, i) => i === 1 ? Math.abs(v) + .2 : v), sunCol, skyTop: top, fog: hor,
      skyAmb: mixc([.05, .06, .11], [.42, .5, .62], day), gndAmb: mixc([.035, .035, .05], [.3, .28, .25], day),
      fogK: lerp(.0009, .00055, day), night: 1 - smooth(-.12, .1, e), shadow: e > .06, sunVis: e > 0 ? 1 : 0, dusk });
    ENV.sun = V3.norm(ENV.sun);
    envWeather();
  }
}
function setCommon(pr, cam, LVP) {
  const gl = GPU.gl, u = pr.u, real = G.world === "real";
  gl.uniform3fv(u.uSunDir, ENV.sun); gl.uniform3fv(u.uSunCol, ENV.sunCol); gl.uniform3fv(u.uSkyAmb, ENV.skyAmb); gl.uniform3fv(u.uGndAmb, ENV.gndAmb);
  gl.uniform3fv(u.uCam, cam.eye); gl.uniform3fv(u.uFog, ENV.fog); gl.uniform3fv(u.uSkyTop, ENV.skyTop); gl.uniform1f(u.uFogK, ENV.fogK);
  gl.uniform1f(u.uReal, G.world === "sim" ? 0 : real ? 1 : 2); gl.uniform1f(u.uUseShadow, LVP ? 1 : 0); gl.uniform1f(u.uTime, G.t); gl.uniform1f(u.uNight, real ? ENV.night : 0);
  const hv = PL.mode === "car" && PL.veh && real && ENV.night > .05 ? PL.veh : null;
  gl.uniform1f(u.uHeadOn, hv ? 1 : 0); gl.uniform1f(u.uWet, real ? WX.wet : 0); gl.uniform1f(u.uCloud, real ? WX.cloud : 0);
  if (hv) { gl.uniform3f(u.uHeadP, hv.x + Math.sin(hv.yaw) * 2.2, hv.y + .6, hv.z - Math.cos(hv.yaw) * 2.2); gl.uniform3f(u.uHeadD, Math.sin(hv.yaw), -.04, -Math.cos(hv.yaw)); }
  if (u.uSunVis) gl.uniform1f(u.uSunVis, ENV.sunVis); if (u.uDusk) gl.uniform1f(u.uDusk, ENV.dusk);
  if (u.uLVP && LVP) gl.uniformMatrix4fv(u.uLVP, false, LVP);
  if (u.uShadow) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, GPU.shadowTex); gl.uniform1i(u.uShadow, 1); }
  if (u.uLots) { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, GPU.lotTex); gl.uniform1i(u.uLots, 2); }
  gl.activeTexture(gl.TEXTURE0);
}

/* ---------- caméra ---------- */
function makeView(fovY, eye, tgt, up = [0, 1, 0]) {
  const w = gCan.width, h = gCan.height, T = Math.tan(fovY / 2), wid = 2 * T * (w / h), pxF = G.px / W;
  const L = -wid * pxF, R = wid * (1 - pxF), n = .25, f = 4600;
  const sh = G.shake; eye = [eye[0] + (Math.random() - .5) * sh * .3, eye[1] + (Math.random() - .5) * sh * .3, eye[2] + (Math.random() - .5) * sh * .2];
  const V = mLook(eye, tgt, up), P = mFrustum(L * n, R * n, -T * n, T * n, n, f);
  const F = V3.norm(V3.sub(tgt, eye)), Rv = V3.norm(V3.cross(F, up)), Uv = V3.cross(Rv, F);
  return { VP: mMul(P, V), eye, F, Rv, Uv, fr: [L, R, T] };
}
// coordonnées écran d'un point 3D (pour les étiquettes et les bulles)
function project(cam, x, y, z) {
  const M = cam.VP, cx = M[0] * x + M[4] * y + M[8] * z + M[12], cy = M[1] * x + M[5] * y + M[9] * z + M[13], cw = M[3] * x + M[7] * y + M[11] * z + M[15];
  if (cw <= .1) return null; return [(cx / cw * .5 + .5) * W, (1 - (cy / cw * .5 + .5)) * H, cw];
}

/* ---------- rendu d'une image ---------- */
function render() {
  const g = GPU, gl = g.gl, real = G.world === "real", sim = G.world === "sim", inside = G.world === "inside";
  computeEnv();
  const cam = G.cam = cameraUpdate();
  // pièces dynamiques (voitures, gens, marqueurs…)
  DYN.n = 0; DYNS.n = 0; DYNC.n = 0; PT = DYN; SPT = DYNS; CPT = DYNC; buildScene(cam);
  const n = DYN.n, ns = DYNS.n, nc = DYNC.n;
  gl.bindBuffer(gl.ARRAY_BUFFER, g.dynIb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, DYN.d, 0, n * 20);
  if (ns) { gl.bindBuffer(gl.ARRAY_BUFFER, g.dsIb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, DYNS.d, 0, ns * 20); }
  if (nc) { gl.bindBuffer(gl.ARRAY_BUFFER, g.dcIb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, DYNC.d, 0, nc * 20); }
  const rounds = (stat) => {                             // sphères et cylindres (dynamiques + décor fixe du monde réel)
    if (stat) { if (g.ss.n) { gl.bindVertexArray(g.ss.vao); gl.drawElementsInstanced(gl.TRIANGLES, g.sphCount, gl.UNSIGNED_SHORT, 0, g.ss.n); }
      if (g.sc.n) { gl.bindVertexArray(g.sc.vao); gl.drawElementsInstanced(gl.TRIANGLES, g.cylCount, gl.UNSIGNED_SHORT, 0, g.sc.n); } }
    if (ns) { gl.bindVertexArray(g.dsVao); gl.drawElementsInstanced(gl.TRIANGLES, g.sphCount, gl.UNSIGNED_SHORT, 0, ns); }
    if (nc) { gl.bindVertexArray(g.dcVao); gl.drawElementsInstanced(gl.TRIANGLES, g.cylCount, gl.UNSIGNED_SHORT, 0, nc); }
  };
  // ombres du soleil (monde réel, de jour) autour du joueur
  let LVP = null;
  if (real && ENV.shadow) {
    const ext = 220, snap = 2 * ext / 2048, p = playerPos(), fx = Math.sin(PL.yaw), fz = -Math.cos(PL.yaw);
    const c = [Math.round((p[0] + fx * 70) / snap) * snap, 0, Math.round((p[2] + fz * 70) / snap) * snap];
    LVP = mMul(mOrtho(-ext, ext, -ext, ext, 1, 1800), mLook(V3.add(c, V3.mul(ENV.sun, 800)), c, Math.abs(ENV.sun[1]) > .98 ? [0, 0, 1] : [0, 1, 0]));
    if ((G.frame & 1) === 0 || !G.shadowOnce) {
      G.shadowOnce = true;
      gl.bindFramebuffer(gl.FRAMEBUFFER, g.shadowFB); gl.viewport(0, 0, 2048, 2048); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT);
      gl.useProgram(g.dB.p); gl.uniformMatrix4fv(g.dB.u.uVP, false, LVP); gl.bindVertexArray(g.real.vao); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, g.real.n);
      gl.useProgram(g.dP.p); gl.uniformMatrix4fv(g.dP.u.uVP, false, LVP);
      gl.bindVertexArray(g.stat.vao); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, g.stat.n);
      if (g.pri.n) { gl.disable(gl.CULL_FACE); gl.bindVertexArray(g.pri.vao); gl.drawElementsInstanced(gl.TRIANGLES, g.priCount, gl.UNSIGNED_SHORT, 0, g.pri.n); gl.enable(gl.CULL_FACE); }
      gl.bindVertexArray(g.dynVao); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, n);
      gl.disable(gl.CULL_FACE); rounds(true);
      gl.cullFace(gl.BACK); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
  }
  const post = ensurePost(g, gCan.width, gCan.height);
  gl.bindFramebuffer(gl.FRAMEBUFFER, post ? g.msFB : null);
  gl.viewport(0, 0, gCan.width, gCan.height);
  const fog = inside ? [.02, .015, .03] : ENV.fog;
  gl.clearColor(fog[0], fog[1], fog[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.CULL_FACE);
  if (!inside) {
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(g.sky.p); setCommon(g.sky, cam, LVP);
    gl.uniform3fv(g.sky.u.uF, cam.F); gl.uniform3fv(g.sky.u.uR, cam.Rv); gl.uniform3fv(g.sky.u.uU, cam.Uv); gl.uniform3fv(g.sky.u.uFr, cam.fr);
    gl.bindVertexArray(g.sVAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(g.gnd.p); setCommon(g.gnd, cam, LVP); gl.uniformMatrix4fv(g.gnd.u.uVP, false, cam.VP);
    gl.bindVertexArray(g.gVAO); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.CULL_FACE);
    gl.useProgram(g.bld.p); setCommon(g.bld, cam, LVP); gl.uniformMatrix4fv(g.bld.u.uVP, false, cam.VP);
    if (real) { gl.uniform2f(g.bld.u.uOff, 0, 0); gl.uniform1f(g.bld.u.uCullZ, 1e9); gl.bindVertexArray(g.real.vao); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, g.real.n); }
    else {
      gl.bindVertexArray(g.sim.vao); const TS0 = SIM.TS, tx = Math.floor(PL.x / TS0), tz = Math.floor(PL.z / TS0);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const ox = (tx + a) * TS0, oz = (tz + b) * TS0; gl.uniform2f(g.bld.u.uOff, ox, oz); gl.uniform1f(g.bld.u.uCullZ, -50);
        gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, g.sim.n);
      }
      gl.uniform2f(g.bld.u.uOff, 0, 0); gl.uniform1f(g.bld.u.uCullZ, 1e9);
      gl.bindVertexArray(g.tower.vao); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, 1);   // la tour des combattants
    }
  } else { gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); }
  gl.useProgram(g.part.p); setCommon(g.part, cam, LVP); gl.uniformMatrix4fv(g.part.u.uVP, false, cam.VP);
  if (real) { gl.bindVertexArray(g.stat.vao); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, g.stat.n);
    if (g.pri.n) { gl.disable(gl.CULL_FACE); gl.bindVertexArray(g.pri.vao); gl.drawElementsInstanced(gl.TRIANGLES, g.priCount, gl.UNSIGNED_SHORT, 0, g.pri.n); gl.enable(gl.CULL_FACE); } }
  gl.bindVertexArray(g.dynVao); gl.drawElementsInstanced(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0, n);
  gl.disable(gl.CULL_FACE); rounds(real);
  if (real) {                                          // l'écran géant montre la simulation
    gl.useProgram(g.screen.p); gl.uniformMatrix4fv(g.screen.u.uVP, false, cam.VP); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, g.screenTex);
    const sw1 = N >= 2 ? sw : W; gl.uniform2f(g.screen.u.uUVx, (G.px - sw1 / 2) / W, sw1 / W);
    gl.uniform1i(g.screen.u.uTex, 0); gl.uniform1f(g.screen.u.uHas, G.snapReady ? 1 : 0); gl.bindVertexArray(g.screenVAO); gl.drawArrays(gl.TRIANGLES, 0, 6);
  } else if (sim) {                                    // la vitre (ton écran) derrière le départ
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.useProgram(g.glass.p); gl.uniformMatrix4fv(g.glass.u.uVP, false, cam.VP); gl.uniform3fv(g.glass.u.uCam, cam.eye);
    gl.bindVertexArray(g.glassVAO); gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
  gl.bindVertexArray(null);
  if (post) {                                          // image finale : étalonnage des couleurs, halo lumineux, vignettage
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, g.msFB); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, g.rsFB);
    gl.blitFramebuffer(0, 0, gCan.width, gCan.height, 0, 0, gCan.width, gCan.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, g.rsTex); gl.generateMipmap(gl.TEXTURE_2D);
    gl.viewport(0, 0, gCan.width, gCan.height);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(g.post.p); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(g.post.u.uTex, 0);
    gl.uniform1f(g.post.u.uMode, sim ? 0 : real ? 1 : 2); gl.uniform1f(g.post.u.uNight, real ? ENV.night : 0); gl.uniform1f(g.post.u.uWet, real ? WX.cloud : 0);
    gl.bindVertexArray(g.postVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  }
  if (G.snapNext && sim) {                             // photo de la ville néon pour l'écran géant
    G.snapNext = false; gl.bindTexture(gl.TEXTURE_2D, g.screenTex);
    gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, gCan.width, gCan.height, 0); G.snapReady = true;
  }
}
