/* Solveur Navier-Stokes axisymétrique (r,z) d'un thermique flottant dans une atmosphère stratifiée.
   - B = 1 - rho/rho_air : fraction de flottabilité. Le mélange isobare de gaz parfaits conserve B par volume.
   - Projection anélastique : div(rho0 u) = 0, avec rho0 = exp(-z/H)
   - Stratification : dB/dt = -(1-B) N²(z) w / g
   - Maillage qui s'agrandit avec le nuage. Tourne dans un Web Worker (ou sur le fil principal en secours). */
'use strict';
/* Quatre essais réels. hob : hauteur de détonation (m). trop : tropopause (m). lcl : soulèvement nécessaire pour condenser (m). */
const SITES = {
  trinity: { nom: 'Trinity', date: '16 juillet 1945', lieu: 'Désert du Nouveau-Mexique', W: 24.8, hob: 30, surf: 0, trop: 14500, n1: .10e-4, n2: 2.6e-4, nl: 3.4e-4, cn: .0056, heat: .50, fin: 440, lcl: 1900, couche: 900, vap: .45, pou: 1.0, vent: [5, 1.5, 9, -5], ref: [[420, 11.6]] },
  licorne: { nom: 'Licorne', date: '3 juillet 1970', lieu: 'Atoll de Moruroa, Polynésie', W: 914, hob: 500, surf: 1, trop: 16500, n1: .05e-4, n2: 1.9e-4, nl: 3.0e-4, cn: .0050, heat: .49, fin: 420, lcl: 1000, couche: 1500, vap: 1.0, pou: .75, vent: [-6, 2, 13, 5], ref: [[360, 24]] },
  bravo: { nom: 'Castle Bravo', date: '1er mars 1954', lieu: 'Atoll de Bikini, îles Marshall', W: 15000, hob: 2, surf: 1, trop: 17000, n1: .04e-4, n2: 1.0e-4, nl: 3.2e-4, cn: .0044, heat: .50, fin: 420, lcl: 1100, couche: 2100, vap: 1.0, pou: 1.7, vent: [-7, -2, 16, 7], ref: [[60, 15], [180, 30], [360, 40]] },
  tsar: { nom: 'Tsar Bomba', date: '30 octobre 1961', lieu: 'Nouvelle-Zemble, Arctique', W: 50000, hob: 4000, surf: 2, trop: 9000, n1: .10e-4, n2: .85e-4, nl: 1.0e-4, cn: .0038, heat: .54, fin: 420, lcl: 1500, couche: 1500, vap: .35, pou: .55, vent: [6, 5, 24, 10], ref: [[420, 64]] } };
function physique(site) {
  const g = 9.81, KT = 4.184e12, P0 = 101325, RHO = 1.225, C0 = site.surf === 2 ? 328 : site.surf === 1 ? 347 : 343, T0 = 288, W = site.W, hob = site.hob;
  // au contact du sol, la réflexion élargit la boule de feu
  const contact = 1 + .2 * Math.max(0, 1 - hob / (30 * W ** .4)), Rmax = 55 * W ** .4 * contact, Rbreak = 33.5 * W ** .4 * contact, tMax = .0417 * W ** .44, tMin = .0025 * W ** .5, Pmax = 3.18 * W ** .56 * KT;
  const dp = R => { const Z = R / (W * 1e6) ** (1 / 3), hi = 6.7 / Z ** 3 + 1, lo = .975 / Z + 1.455 / Z ** 2 + 5.85 / Z ** 3 - .019; return 1e5 * Math.max(hi > 10 ? hi : lo, .06 / Z); };
  const sedov = t => 1.033 * (W * KT * t * t / RHO) ** .2, sh = { T: [], R: [] }; { let t = 1e-5 * W ** (1 / 3), r = sedov(t); const v = x => C0 * Math.sqrt(1 + 6 * dp(x) / (7 * P0)); while (t < 2500) { sh.T.push(t); sh.R.push(r); const dt = t * .02, k = v(r); r += dt * v(r + .5 * dt * k); t += dt; } }
  const interp = (X, Y, x) => { let a = 0, b = X.length - 1; if (x <= X[0]) return Y[0] * (x / X[0]) ** (X === sh.T ? .4 : 2.5); if (x >= X[b]) return Y[b]; while (b - a > 1) { const m = (a + b) >> 1; X[m] <= x ? a = m : b = m; } return Y[a] + (Y[b] - Y[a]) * (x - X[a]) / (X[b] - X[a]); };
  const front = t => interp(sh.T, sh.R, t), arrivee = R => interp(sh.R, sh.T, R), tb = arrivee(Rbreak);
  const fireR = t => { const rs = front(t); if (t < tb) return rs; const v = .4 * Rbreak / tb, d = Rmax - Rbreak; return Rbreak + d * (1 - 1 / (1 + (t - tb) * v / d)); };
  const power = t => { const x = t / tMax; return Pmax * 2 * x * x / (1 + x ** 4); };
  const temp = t => { const r = fireR(t), T2 = (power(t) / (4 * Math.PI * r * r * 5.67e-8)) ** .25, M2 = 1 + 6 * dp(front(t)) / (7 * P0), Ti = T0 * (7 * M2 - 1) * (M2 + 5) / (36 * M2), T1 = Ti / (1 + Ti / 32000) * Math.exp(-((t / tMin) ** 2) * 1.1); return Math.max((T1 ** 4 + T2 ** 4) ** .25, 1900 * Math.min(1, 20 * tMax / t)); };
  // durée de la phase positive (s) : loi en W^(1/3), allongée avec la distance
  const phase = R => { const l = R / W ** (1 / 3); return W ** (1 / 3) * Math.min(.62, Math.max(.10, .10 + .30 * Math.log10(Math.max(l, 100) / 100))); };
  // vent de choc derrière le front (m/s), Rankine-Hugoniot
  const vent = R => { const d = dp(R); return 5 * d / (7 * P0) * C0 / Math.sqrt(1 + 6 * d / (7 * P0)); };
  // flux thermique (J/cm²) : 35 % de E, atténué par l'air ; dose initiale relative : 1/R² et absorption exponentielle
  const flux = R => .35 * W * KT / (4 * Math.PI * R * R) * Math.exp(-R / 22000) / 1e4;
  const gamma = R => W / 20 * (1500 / R) ** 2 * Math.exp(-(R - 1500) / 330 / (1 + .12 * Math.log10(1 + W)));
  return { g, KT, P0, RHO, C0, T0, W, hob, Rmax, Rbreak, tMax, tMin, Pmax, dp, sh, front, arrivee, tb, fireR, power, temp, phase, vent, flux, gamma };
}

const OUT_R = 96, OUT_Z = 160, NF = 180;
function* solve(site, opt = {}) {
  opt = { ...site, ...opt }; const PH = physique(site), W = site.W, TEND = site.fin;
  const NR = 88, NZ = 176, H0 = opt.H0 ?? 8000, g = PH.g;
  const R0 = PH.Rmax, zc = Math.max(site.hob, .12 * R0), tStart = 6 * PH.tMax;
  const N2 = z => { const k = Math.min(1, Math.max(0, (z - opt.trop) / 1500 + .5)); return opt.n1 + (opt.n2 - opt.n1) * k; };
  let h = Math.max(R0 * 4.6, zc + R0 * 2.2) / NZ;
  const S = NR + 1, n = (NR + 1) * (NZ + 1), id = (i, j) => i + j * S;
  // u au bord r (i,j+1/2), w au bord z (i+1/2,j), scalaires au centre
  let u = new Float32Array(n), w = new Float32Array(n), B = new Float32Array(n), s = new Float32Array(n), d = new Float32Array(n), dl = new Float32Array(n), p = new Float32Array(n);
  let u1 = new Float32Array(n), w1 = new Float32Array(n), q1 = new Float32Array(n), q2 = new Float32Array(n), dv = new Float32Array(n), om = new Float32Array(n), rho = new Float32Array(NZ + 2), rhof = new Float32Array(NZ + 2);
  // Chaleur restante : le coeur chaud (B = 0,93) + halo d'air chauffé par le choc ; le total est imposé, même coupé par le sol
  const Vtot = opt.heat * W * PH.KT / (PH.RHO * 1005 * PH.T0), sig = R0 * 1.15; let vc0 = 0, vh = 0; const cell = (i) => 2 * Math.PI * (i + .5) * h * h * h;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NR; i++) { const D = Math.hypot((i + .5) * h, (j + .5) * h - zc), c = Math.min(1, Math.max(0, (R0 - D) / (.16 * R0) + .5)); vc0 += .93 * c * cell(i); vh += (1 - c) * Math.exp(-((D / sig) ** 2)) * cell(i); }
  const aH = Math.min(.62, Math.max(0, (Vtot - vc0) / vh)), aC = Math.min(1, Vtot / vc0);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NR; i++) { const r = (i + .5) * h, z = (j + .5) * h, D = Math.hypot(r, z - zc), k = id(i, j), c = Math.min(1, Math.max(0, (R0 - D) / (.16 * R0) + .5));
    B[k] = Math.max(.93 * c * Math.max(aC, .8), aH * Math.exp(-((D / sig) ** 2)) * (1 - c)); s[k] = c;
    // couche soulevée par le flash et le choc avant l'arrivée du vent aspiré
    d[k] = opt.pou * .55 * Math.exp(-z / (.085 * R0)) * Math.exp(-((r / (3.4 * R0)) ** 4)) * (1 - c) * Math.exp(-Math.max(0, zc - .35 * R0) / (.8 * R0)); }
  const samp = (q, x, y, mx, my) => { x = x < 0 ? 0 : x > mx ? mx : x; y = y < 0 ? 0 : y > my ? my : y; const i = x | 0, j = y | 0, a = x - i, b = y - j, k = i + j * S, i1 = i < mx ? 1 : 0, j1 = j < my ? S : 0;
    return (q[k] * (1 - a) + q[k + i1] * a) * (1 - b) + (q[k + j1] * (1 - a) + q[k + i1 + j1] * a) * b; };
  let t = tStart, fi = 0; const times = []; for (let i = 0; i < NF; i++) times.push(tStart * (TEND / tStart) ** (i / (NF - 1)));
  let smax = 1, Ls = 0, top = zc + R0, rad = R0, zmaxE = zc;
  function setRho() { for (let j = 0; j <= NZ; j++) { rho[j] = Math.exp(-(j + .5) * h / H0); rhof[j] = Math.exp(-j * h / H0); } } setRho();
  function advS(q, dt, clampv) { // MacCormack limité
    const mx = NR - 1, my = NZ - 1, c = dt / h;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NR; i++) { const k = id(i, j), uc = .5 * (u[k] + u[k + 1]), wc = .5 * (w[k] + w[k + S]);
      const mxu = samp(u, i - .5 * c * uc + .5, j - .5 * c * wc, NR, NZ - 1), mw = samp(w, i - .5 * c * uc, j - .5 * c * wc + .5, NR - 1, NZ); q1[k] = samp(q, i - c * mxu, j - c * mw, mx, my); }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NR; i++) { const k = id(i, j), uc = .5 * (u[k] + u[k + 1]), wc = .5 * (w[k] + w[k + S]);
      const back = samp(q1, i + c * uc, j + c * wc, mx, my); let v = q1[k] + .5 * (q[k] - back) * clampv;
      let x = i - c * uc, y = j - c * wc; x = x < 0 ? 0 : x > mx ? mx : x; y = y < 0 ? 0 : y > my ? my : y; const a = Math.min(x | 0, mx - 1), b = Math.min(y | 0, my - 1), e = a + b * S;
      const lo = Math.min(q[e], q[e + 1], q[e + S], q[e + S + 1]), hi = Math.max(q[e], q[e + 1], q[e + S], q[e + S + 1]); q2[k] = v < lo ? lo : v > hi ? hi : v; }
    for (let k = 0; k < n; k++) q[k] = q2[k]; }
  function project(it, om_) {
    let m = 0; for (let j = 0; j < NZ; j++) for (let i = 0; i < NR; i++) { const k = id(i, j), rc = i + .5; dv[k] = rho[j] * ((i + 1) * u[k + 1] - i * u[k]) / rc + rhof[j + 1] * w[k + S] - rhof[j] * w[k]; }
    for (let q = 0; q < it; q++) for (let c = 0; c < 2; c++) for (let j = 0; j < NZ; j++) { const rj = rho[j], rb = j > 0 ? rhof[j] : 0, rt = rhof[j + 1];
      for (let i = (j + c) & 1; i < NR; i += 2) { const k = i + j * S, rc = i + .5, aw = rj * i / rc, ae = rj * (i + 1) / rc;
        const pe = i < NR - 1 ? p[k + 1] : 0, pw = i > 0 ? p[k - 1] : 0, pt = j < NZ - 1 ? p[k + S] : 0, pb = j > 0 ? p[k - S] : 0;
        const nv = (ae * pe + aw * pw + rt * pt + rb * pb - dv[k]) / (ae + aw + rt + rb); p[k] += om_ * (nv - p[k]); } }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NR; i++) { const k = id(i, j); if (i > 0) u[k] -= p[k] - p[k - 1]; if (j > 0) w[k] -= p[k] - p[k - S]; else w[k] = 0; if (i === 0) u[k] = 0; }
    for (let j = 0; j < NZ; j++) u[id(NR, j)] += p[id(NR - 1, j)]; for (let i = 0; i < NR; i++) w[id(i, NZ)] += p[id(i, NZ - 1)]; }
  function regrid(f) { const re = (q, ox, oy, mx, my, sc) => { for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NR; i++) { const x = (i + ox) * f - ox, y = (j + oy) * f - oy; q1[id(i, j)] = (x > mx || y > my) ? 0 : samp(q, x, y, mx, my) * sc; } q.set(q1); };
    re(u, 0, .5, NR, NZ - 1, 1); re(w, .5, 0, NR - 1, NZ, 1); re(B, .5, .5, NR - 1, NZ - 1, 1); re(s, .5, .5, NR - 1, NZ - 1, 1); re(d, .5, .5, NR - 1, NZ - 1, 1); re(dl, .5, .5, NR - 1, NZ - 1, 1); re(p, .5, .5, NR - 1, NZ - 1, 1); h *= f; setRho(); }
  let steps = 0; const maxTops = [];
  while (fi < NF) {
    // extraction : textures normalisées par L(t)
    while (fi < NF && t >= times[fi] - 1e-6) {
      const Lt = Math.max(top * 1.24, rad * 1.5 * OUT_Z / OUT_R, 2.6 * R0); Ls = Math.max(Ls, fi ? Ls + (Lt - Ls) * .35 : Lt);
      const A = new Uint8Array(OUT_R * OUT_Z * 4), V = new Float32Array(OUT_R * OUT_Z * 2), gl = new Float32Array(OUT_R * OUT_Z), dz = Ls / OUT_Z, f = dz / h; let vm = 1e-3; const cd = new Float32Array(OUT_R * OUT_Z), ac = new Float32Array(OUT_R * OUT_Z);
      // contraste de la poussière : normalisé sur le pied du nuage
      let dm = 0; { const a = top * .15 / h | 0, b = Math.min(NZ - 1, top * .45 / h | 0); for (let j = a; j <= b; j++) { let m = 0; for (let i = 0; i < NR; i++) m = Math.max(m, d[id(i, j)]); dm += m / (b - a + 1); } } const dg = Math.min(60, Math.max(1, .55 / Math.max(dm, 1e-4))) ** Math.min(1, Math.max(0, (t / tStart - 6) / 24));
      for (let j = 0; j < OUT_Z; j++) for (let i = 0; i < OUT_R; i++) { const o = i + j * OUT_R, x = (i + .5) * f - .5, y = (j + .5) * f - .5, ok = x < NR && y < NZ;
        const Bv = ok ? Math.max(0, samp(B, x, y, NR - 1, NZ - 1)) : 0, sv = ok ? samp(s, x, y, NR - 1, NZ - 1) : 0, dd = ok ? samp(d, x, y, NR - 1, NZ - 1) : 0;
        A[4 * o] = 255 * Math.sqrt(Math.min(1, Math.max(0, sv / smax))); A[4 * o + 1] = 255 * Math.sqrt(Math.min(1, Math.max(0, dd * dg * (1 + 1.8 * Math.min(1, (j + .5) * dz / top) * Math.min(1, dg - 1))))); A[4 * o + 2] = 255 * Math.sqrt(Math.min(1, Bv)); gl[o] = Bv > .45 ? (Bv - .45) ** 1.5 * 3 * Math.min(1, sv / smax * 2) : 0;
        // air ambiant soulevé : il condense dès que le soulèvement dépasse le déficit de sa couche d'origine
        const dz_ = ok ? samp(dl, x, y, NR - 1, NZ - 1) : 0, zz = (j + .5) * dz, z0 = Math.max(0, zz - dz_), hum = opt.lcl * (1 + z0 / 5200) + opt.couche * (.5 + .5 * Math.sin(z0 * .00145 + 1.3 * Math.sin(z0 * .00052 + opt.lcl))); const cv = Math.min(1, Math.max(0, (dz_ - hum) / (.28 * hum + 90))); cd[o] = cv * opt.vap * (.22 + .78 * Math.exp(-z0 / 6500)); ac[o] = sv;
        const a = ok ? samp(u, x + .5, y, NR, NZ - 1) : 0, b = ok ? samp(w, x, y + .5, NR - 1, NZ) : 0; V[2 * o] = a; V[2 * o + 1] = b; vm = Math.max(vm, Math.hypot(a, b)); }
      // halo lumineux interne : diffusion grossière de l'émission thermique
      const tmp = new Float32Array(gl.length); for (let q = 0; q < 14; q++) { for (let j = 0; j < OUT_Z; j++) for (let i = 0; i < OUT_R; i++) { const o = i + j * OUT_R, L = gl[j * OUT_R + Math.abs(i - 2)], R = gl[j * OUT_R + Math.min(OUT_R - 1, i + 2)], D = gl[Math.max(0, j - 2) * OUT_R + i], U = gl[Math.min(OUT_Z - 1, j + 2) * OUT_R + i]; tmp[o] = Math.max(gl[o] * .97, .25 * (L + R + D + U)); } gl.set(tmp); }
      for (let o = 0; o < gl.length; o++) A[4 * o + 3] = 255 * Math.sqrt(Math.min(1, gl[o]));
      const Vb = new Uint8Array(OUT_R * OUT_Z * 4); for (let o = 0; o < gl.length; o++) { Vb[4 * o] = 127.5 + 127 * V[2 * o] / vm; Vb[4 * o + 1] = 127.5 + 127 * V[2 * o + 1] / vm; Vb[4 * o + 2] = 255 * Math.sqrt(Math.min(1, Math.max(0, cd[o]))); Vb[4 * o + 3] = 255 * Math.min(1, Math.max(0, ac[o] / smax)) ** .33; }
      let bm = 0; for (let k = 0; k < n; k++) if (B[k] * s[k] > bm) bm = B[k] * s[k];
      yield { i: fi, t: times[fi], L: Ls, top, rad, zc: zmaxE, vmax: vm, smax, Bmax: bm, A, V: Vb, steps, h }; fi++; }
    if (fi >= NF) break;
    let vm = 1, vc = .5; for (let k = 0; k < n; k++) { if (s[k] > .12 * smax) { const e = Math.abs(w[k]); if (e > vc) vc = e; } const a = Math.abs(u[k]), b = Math.abs(w[k]); if (a > vm) vm = a; if (b > vm) vm = b; }
    let dt = Math.min(1.6 * h / vm, .35 * Math.sqrt(h / g), times[fi] - t + 1e-7, 3); dt = Math.max(dt, 1e-4);
    // forces : flottabilité, stratification, confinement de vorticité
    for (let j = 1; j < NZ; j++) for (let i = 0; i < NR; i++) { const k = id(i, j); w[k] += dt * g * .5 * (B[k] + B[k - S]); }
    for (let j = 1; j < NZ; j++) for (let i = 1; i < NR; i++) { const k = id(i, j); om[k] = (u[k] - u[k - S] - w[k] + w[k - 1]) / h; }
    const eps = (opt.eps ?? .28) * h; for (let j = 2; j < NZ - 2; j++) for (let i = 2; i < NR - 2; i++) { const k = id(i, j), gx = Math.abs(om[k + 1]) - Math.abs(om[k - 1]), gz = Math.abs(om[k + S]) - Math.abs(om[k - S]), m = Math.hypot(gx, gz) + 1e-5;
      u[k] += dt * eps * (gz / m) * om[k] * .5; w[k] -= dt * eps * (gx / m) * om[k] * .5; }
    for (let j = 0; j < NZ; j++) { const zz = (j + .5) * h, n0 = N2(zz) / g, lat = opt.nl / g * Math.min(1, zz / 1500) * Math.min(1, Math.max(0, (opt.trop - zz) / 2500)); for (let i = 0; i < NR; i++) { const k = id(i, j), nn = n0 - (w[k] > 0 ? lat * Math.min(1, 2 * s[k] / smax) : 0); B[k] -= dt * (1 - B[k]) * nn * .5 * (w[k] + w[k + S]); } }
    // refroidissement radiatif du coeur (T > ~1000 K)
    const kr = dt / (opt.tr ?? 9) / (W ** .2 / 1.9); for (let k = 0; k < n; k++) if (B[k] > .6) B[k] -= kr * (B[k] - .6) * .55;
    // poussière arrachée au sol par le vent aspiré
    const src = Math.exp(-t / (opt.td ?? 80)); for (let i = 0; i < NR; i++) { const v = Math.abs(u[id(i, 0)] + u[id(i + 1, 0)]) * .5, r = (i + .5) * h; const f = Math.max(0, v - 6) / 40 * Math.exp(-((r / (4.2 * R0)) ** 2)); for (let j = 0; j < 2; j++) { const k = id(i, j); d[k] = Math.min(1, d[k] + opt.pou * dt * f * src * 1.6 * R0 / 200 / Math.max(1, R0 / 200)); } }
    // turbulence sous-maille 3D (absente d'un calcul axisymétrique) : viscosité et diffusivité de tourbillon ~ C.w.R
    { const kh = Math.min((opt.cn) * vc * rad * dt / (h * h), 2.4), sub = Math.max(1, Math.ceil(kh / .2)), a = kh / sub;
      const dif = (q, o, mx, c, odd) => { for (let e = 0; e < sub; e++) { for (let j = 0; j < NZ; j++) for (let i = odd ? 1 : 0; i <= mx; i++) { const k = id(i, j), v = q[k], r = i + o, E = i < mx ? q[k + 1] : v, Wv = i > 0 ? q[k - 1] : v, U = j < NZ - 1 ? q[k + S] : v, D = j > 0 ? q[k - S] : v;
        q1[k] = v + a * c * ((r + .5) / r * (E - v) - (r - .5) / r * (v - Wv) + U + D - 2 * v - (odd ? v / (r * r) : 0)); } for (let j = 0; j < NZ; j++) for (let i = odd ? 1 : 0; i <= mx; i++) { const k = id(i, j); q[k] = q1[k]; } } };
      dif(u, 0, NR - 1, 1, 1); dif(w, .5, NR - 1, 1, 0); const cs = opt.cs ?? .7; dif(B, .5, NR - 1, cs, 0); dif(s, .5, NR - 1, cs, 0); dif(d, .5, NR - 1, cs, 0); dif(dl, .5, NR - 1, .35, 0); }
    project(steps < 3 ? 160 : 34, 1.78); for (let k = 0; k < n; k++) p[k] *= .98;
    // advection
    advS(B, dt, 1); advS(s, dt, 1); advS(d, dt, 1); advS(dl, dt, 1); for (let j = 0; j < NZ; j++) for (let i = 0; i < NR; i++) { const k = id(i, j); dl[k] += dt * .5 * (w[k] + w[k + S]); }
    const c = dt / h; for (let j = 0; j < NZ; j++) for (let i = 0; i <= NR; i++) { const k = id(i, j), uu = u[k], ww = i > 0 && i < NR ? .25 * (w[k] + w[k - 1] + w[k + S] + w[k + S - 1]) : w[id(Math.min(i, NR - 1), j)]; u1[k] = samp(u, i - c * uu, j - c * ww, NR, NZ - 1); }
    for (let j = 0; j <= NZ; j++) for (let i = 0; i < NR; i++) { const k = id(i, j), ww = w[k], uu = j > 0 && j < NZ ? .25 * (u[k] + u[k + 1] + u[k - S] + u[k - S + 1]) : 0; w1[k] = samp(w, i - c * uu, j - c * ww, NR - 1, NZ); }
    let sw = u; u = u1; u1 = sw; sw = w; w = w1; w1 = sw;
    for (let i = 0; i < NR; i++) u[id(i, 0)] *= 1 - Math.min(.5, .02 * dt * vm / h); // frottement au sol
    // mesure et agrandissement du domaine
    let sm = 0; for (let k = 0; k < n; k++) if (s[k] > sm) sm = s[k]; const thr = .12 * sm; smax = sm; let jt = 0, ir = 0, zs = 0, zm = 0; for (let j = 0; j < NZ; j++) for (let i = 0; i < NR; i++) { const q = s[id(i, j)]; if (q > thr) { if (j > jt) jt = j; if (i > ir) ir = i; const m = q * (i + .5); zs += m * (j + .5); zm += m; } }
    top = Math.max(top, (jt + 1) * h); rad = Math.max(rad, (ir + 1) * h); zmaxE = zs / Math.max(zm, 1e-6) * h;
    if (jt > NZ * .8 || ir > NR * .74) regrid(1.16);
    t += dt; steps++; if (steps > 9000) break;
  }
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { importScripts('audio.js'); onmessage = e => { const { site, run, sr, prox } = e.data; if (sr) { const b = boomSamples(sr, SITES[site], prox); postMessage({ run, site, boom: b }, [b[0].buffer, b[1].buffer]); return; } for (const f of solve(SITES[site])) postMessage({ run, f }, [f.A.buffer, f.V.buffer]); }; }
if (typeof module !== 'undefined') module.exports = { SITES, physique, solve, OUT_R, OUT_Z, NF };
