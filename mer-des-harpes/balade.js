'use strict';
/* Se déplacer librement : quatre façons d'être dans ce monde, les mêmes commandes (commun/vol.js).
   ciel     libre, du ras du sable à 1 400 m, avec un peu d'élan
   pied     à hauteur d'yeux : les montées freinent, les pas s'impriment, les faces raides glissent sous le poids
   bord     sur le pont d'un esquif en route, qu'on peut arpenter
   voiles   dans le repère d'une voile vivante : sans rien toucher, on plane avec elle */
class Balade {
  static OEIL = 1.68; static G = 8.2; static MODES = ['ciel', 'pied', 'bord', 'voiles'];
  /* vent() rend la direction du vent ; pas(force, côté, pente) et corde(harpe, corde, force) préviennent la page */
  constructor(vol, S, { vent, pas, corde, cordes, calme }) {
    Object.assign(this, { vol, S, vent, surPas: pas, surCorde: corde, cordes, calme, mode: 'ciel', p: [-150, 62, -190], v: [0, 0, 0], yaw: -1.25, pit: .16, roul: 0, tr: null, ct: 60, vitC: 1, ie: 3, iv: 0, lo: [-5.9, -.28], off: [0, 0, 0], cap: null, tg: 0, pique: 0, sol: true, bas: 0, vy: 0, oeil: Balade.OEIL, dist: 0, cote: 1, glisse: 0, pente: 0, choc: 0, abri: 0, vm: [0, 0, 0], pa: null, tr0: new Float32Array(192), nees: new Float32Array(48).fill(-1e9), force: new Float32Array(48), ip: 0, voile: 1, dern: {} });
  }
  get regard() { const c = Math.cos(this.pit); return [Math.cos(this.yaw) * c, Math.sin(this.pit), Math.sin(this.yaw) * c]; }
  get droite() { return [-Math.sin(this.yaw), 0, Math.cos(this.yaw)]; }
  static tour(a) { return a - Math.round(a / TAU) * TAU; }

  /* point de départ : au-dessus de la première harpe, dans la lumière du matin */
  debut() { Object.assign(this, { mode: 'ciel', p: [-150, 62, -190], v: [0, 0, 0], vm: [0, 0, 0], yaw: -1.25, pit: .16, roul: 0, tr: null, cap: null, pa: null, vue: null, glisse: 0, saut: true }); this.nees.fill(-1e9); }

  /* ---------- changer de façon d'être ---------- */
  entrer(m, suivant = false) {
    if (suivant && m === this.mode) { if (m === 'bord') this.ie = (this.ie + 1) % 7; else if (m === 'voiles') this.iv = (this.iv + 1) % VEILS.length; else return; } else if (m === this.mode) return;
    const av = this.mode, p0 = this.vue ? this.vue.p.slice() : this.p.slice(), y0 = this.yaw, t0 = this.pit; this.mode = m; this.v = m === 'ciel' ? this.vm.slice() : [0, 0, 0]; this.vol.vit = 1; this.vy = this.glisse = this.choc = this.roul = 0; this.cap = null; this.oeil = Balade.OEIL; this.sol = true;
    if (m === 'pied') { if (av === 'bord') { const k = this.pont(this.ie, this.ct); this.p = V3.add(this.p, V3.mul(k.R, this.lo[1] < 0 ? -3 : 3)); } this.bas = Ground.y(this.p[0], this.p[2]); this.p[1] = this.bas + this.oeil; this.pit = clamp(this.pit, -.25, .3); }
    if (m === 'bord') { const k = this.pont(this.ie, this.ct); this.lo = [-5.9, -.28]; this.yaw = k.cap + .12; this.pit = .03 + Math.asin(k.F[1]) * .75; this.tg = Math.asin(k.F[1]) * Math.cos(.12); }
    if (m === 'voiles') { const v = this.creature(); this.off = [-1.7 * v.R, .42 * v.R, -1.15 * v.R]; const d = V3.mul(this.horsRepere(this.off, v.yaw), -1); this.yaw = Math.atan2(d[2], d[0]) + .12; this.pit = Math.atan2(d[1], Math.hypot(d[0], d[2])) + .10; }
    // on glisse d'un point de vue à l'autre ; trop loin, l'image se ferme et se rouvre
    this[m](0, [0, 0, 0]); const D = V3.len(V3.sub(this.p, p0)); this.tr = { k: 0, p0, y0, t0, d: clamp(D / 420, .9, 2.8), coupe: D > 2600 || (this.calme && D > 3) }; if (this.tr.coupe) this.tr.d = .9;
  }

  /* ---------- repères mobiles ---------- */
  /* esquif i : même calcul que le shader, pour que les pieds restent sur le pont */
  pont(i, ct) { const k = skiffAt(i, ct), c = Math.cos(k.yaw), s = Math.sin(k.yaw), y = (a, b) => Ground.y(k.x + a, k.z + b), F = V3.norm([c * 10, y(c * 5, s * 5) - y(-c * 5, -s * 5), s * 10]), R = V3.norm([-s * 4, y(-s * 2, c * 2) - y(s * 2, -c * 2), c * 4]); let U = V3.norm(V3.cross(R, F)); if (U[1] < 0) U = V3.mul(U, -1); return { o: [k.x, y(0, 0), k.z], F, U, R, cap: k.yaw, sur: (x, y, z) => V3.add([k.x, Ground.y(k.x, k.z), k.z], V3.add(V3.add(V3.mul(F, x), V3.mul(U, y + .12)), V3.mul(R, z))) }; }
  creature() { return veilAt(this.iv, this.S.vt ?? this.S.t); }
  horsRepere([a, h, b], y) { const c = Math.cos(y), s = Math.sin(y); return [c * a - s * b, h, s * a + c * b]; }

  /* ---------- une image ---------- */
  maj(dt) {
    const { vol, S } = this, z = S.fov / 60, D = vol.actif ? vol.dep : [0, 0, 0]; this.dt = dt;
    if (vol.actif) { this.yaw += vol.lac * z; this.pit = clamp(this.pit - vol.tan * z, -1.5, 1.5); }
    // la caravane avance avec le vent : sans vent, elle attend
    this.vitC += (clamp((S.wind - .08) / .62, 0, 1.75) ** .7 - this.vitC) * (1 - Math.exp(-dt * .5)); this.ct += dt * this.vitC; if (this.ct >= 330) { this.ct -= 330; if (this.mode === 'bord') { this.pa = null; this.saut = true; } } S.ct = this.ct;
    S.moi = null; this.voile = 1; this[this.mode](dt, D);
    let p = this.p.slice(), y = this.yaw, t = this.pit, r = this.roul; const T = this.tr;
    if (T) { const k0 = T.k; T.k += dt / T.d; const e = ss(0, 1, T.k); if (T.coupe) { if (k0 < .5 && T.k >= .5) { this.saut = true; this.pa = null; } this.voile *= Math.abs(2 * T.k - 1) ** .7; if (T.k < .5) { p = T.p0; y = T.y0; t = T.t0; } } else { p = V3.mix(T.p0, p, e); p[1] = Math.max(p[1] + Math.sin(Math.PI * e) * Math.min(26, T.d * 9 - 7), Ground.y(p[0], p[2]) + 1.2); y = T.y0 + Balade.tour(y - T.y0) * e; t = lerp(T.t0, t, e); r *= e; S.moi = null; } if (T.k >= 1) this.tr = null; }
    // vitesse vraie de l'oreille, abri du vent, cordes frôlées
    if (this.pa && dt > 0) { const v = V3.mul(V3.sub(p, this.pa), 1 / dt); if (V3.len(v) < 1500) { this.vm = V3.mix(this.vm, v, 1 - Math.exp(-dt * 8)); this.froler(this.pa, p); } } this.pa = p; this.abri += (this.abrite(p) - this.abri) * (1 - Math.exp(-dt * 3));
    this.vue = { p, y, t }; const c = Math.cos(t); S.pos = p; S.fw = [Math.cos(y) * c, Math.sin(t), Math.sin(y) * c]; S.roll = r; S.fade = this.voile; this.effacer();
  }

  ciel(dt, D) {
    const b = 26 * this.vol.vit * this.vol.turbo, f = this.regard, r = this.droite, but = [0, 1, 2].map(i => (f[i] * D[2] + r[i] * D[0] + (i === 1 ? D[1] : 0)) * b); this.v = V3.mix(this.v, but, 1 - Math.exp(-dt * 3.2)); this.p = V3.add(this.p, V3.mul(this.v, dt)); this.borner(.5);
    // l'horizon penche dans les virages, comme sous une aile
    const inc = this.calme || !dt ? 0 : -clamp(this.vol.lac / dt * V3.len(this.v) * .0026, -.24, .24); this.roul += (inc - this.roul) * (1 - Math.exp(-dt * 2.2));
  }

  pied(dt, D) {
    const P = this.p, y = (a, b) => Ground.y(P[0] + a, P[2] + b), gx = (y(1.5, 0) - y(-1.5, 0)) / 3, gz = (y(0, 1.5) - y(0, -1.5)) / 3, pe = this.pente = Math.hypot(gx, gz), cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), dx = cy * D[2] - sy * D[0], dz = sy * D[2] + cy * D[0], n = Math.min(1, Math.hypot(dx, dz)), monte = n > .01 ? (dx * gx + dz * gz) / n : 0, vm = 1.55 * clamp(this.vol.vit, .4, 3) * (1 + (this.vol.turbo - 1) * .75) * clamp(1 - monte * 1.25, .28, 1.3);
    // face d'avalanche : à l'angle de repos, le sable part sous les pieds et vous emporte
    const ra = this.sol ? ss(.47, .60, pe) : 0; this.glisse += (ra * (.5 + 1.7 * n) - this.glisse) * (1 - Math.exp(-dt * (ra > .1 ? 1.1 : 2.4)));
    this.v = V3.mix(this.v, [dx * vm - gx / (pe || 1) * this.glisse, 0, dz * vm - gz / (pe || 1) * this.glisse], 1 - Math.exp(-dt * (this.sol ? 9 : 1.2))); P[0] += this.v[0] * dt; P[2] += this.v[2] * dt; this.cercle();
    const h = Ground.y(P[0], P[2]), vi = Math.hypot(this.v[0], this.v[2]), saut = D[1] > .45; if (this.sol && saut && !this.tenu) { this.vy = 3.7; this.sol = false; } this.tenu = saut;
    if (this.sol) this.bas = h; else { this.vy -= Balade.G * dt; this.bas += this.vy * dt; if (this.bas <= h) { this.bas = h; this.sol = true; this.choc = Math.min(.5, -this.vy * .055); for (const c of [-1, 1]) this.imprimer(c, 1, vi); this.surPas(1.3, 0, pe); } }
    this.choc *= Math.exp(-dt * 7); this.oeil += ((D[1] < -.35 ? .40 : Balade.OEIL) - this.oeil) * (1 - Math.exp(-dt * 6));
    let bh = 0, bl = 0; if (this.sol && vi > .2) { const pa = lerp(.66, 1.35, ss(1.4, 5, vi)); this.dist += vi * dt / pa; if (this.dist >= 1) { this.dist %= 1; this.cote *= -1; const f = clamp(.45 + vi * .16, .4, 1.2); this.imprimer(this.cote, clamp(f, .6, 1), vi); this.surPas(f, this.cote, pe); } if (!this.calme) { const a = ss(.2, 1.4, vi) * (1 + .5 * ss(2, 5, vi)); bh = -.030 * a * Math.cos(this.dist * TAU); bl = .0035 * a * Math.sin((this.dist + (this.cote > 0 ? 1 : 0)) * Math.PI); } }
    P[1] = this.bas + this.oeil + bh - this.choc; this.roul = bl; this.S.moi = [P[0], this.bas - .02, P[2], this.yaw];
  }

  bord(dt, D) {
    const k = this.pont(this.ie, this.ct); if (this.cap !== null) this.yaw += Balade.tour(k.cap - this.cap); const tg = Math.asin(clamp(k.F[1], -1, 1)) * Math.cos(this.yaw - k.cap); if (this.cap !== null) this.pit = clamp(this.pit + (tg - this.tg) * .75, -1.5, 1.5); this.tg = tg; this.cap = k.cap; this.pique = -k.F[1];
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), w = [cy * D[2] - sy * D[0], 0, sy * D[2] + cy * D[0]], vm = 1.5 * clamp(this.vol.vit, .4, 2), L = this.lo; L[0] = clamp(L[0] + V3.dot(w, k.F) * vm * dt, -6.0, 6.2); L[1] += V3.dot(w, k.R) * vm * dt;
    for (const [x, z, r] of [[1.45, 0, .42], ...COQUE.equipage.map(e => [...e, .62])]) { const a = L[0] - x, b = L[1] - z, d = Math.hypot(a, b) || 1e-3; if (d < r) { L[0] = x + a / d * r; L[1] = z + b / d * r; } } const m = Math.max(.05, COQUE.l(L[0]) * .97 - .30); L[1] = clamp(L[1], -m, m);
    this.oeil += ((D[1] < -.35 ? .75 : Balade.OEIL) - this.oeil) * (1 - Math.exp(-dt * 6)); const t = this.S.t, a = this.calme ? 0 : Math.min(1, this.vitC), pt = COQUE.pont(L[0]), pied = k.sur(L[0], pt, L[1]);
    this.p = k.sur(L[0], pt + this.oeil + a * (.014 * Math.sin(t * 4.7) + .010 * Math.sin(t * 7.9 + 1)), L[1]); this.roul = Math.asin(clamp(V3.dot(this.droite, k.U), -1, 1)) * -.75 + a * .006 * Math.sin(t * 2.3); this.S.moi = [pied[0], pied[1], pied[2], this.yaw];
    this.voile = Math.min(1, (330 - this.ct) / 1.1, this.ct / 1.3) ** .8; // fin de la piste : la caravane repart de l'autre bout
  }

  voiles(dt, D) {
    const v = this.creature(), R = v.R; if (this.cap !== null) this.yaw += Balade.tour(v.yaw - this.cap); this.cap = v.yaw;
    const b = 24 * this.vol.vit * this.vol.turbo, f = this.regard, r = this.droite; this.v = V3.mix(this.v, [0, 1, 2].map(i => (f[i] * D[2] + r[i] * D[0] + (i === 1 ? D[1] : 0)) * b), 1 - Math.exp(-dt * 2.6)); const c = Math.cos(v.yaw), s = Math.sin(v.yaw), O = this.off;
    O[0] += (c * this.v[0] + s * this.v[2]) * dt; O[1] += this.v[1] * dt; O[2] += (c * this.v[2] - s * this.v[0]) * dt; const l = V3.len(O); if (l > 11 * R) this.off = V3.mul(O, 11 * R / l);
    const q = Math.hypot(O[0] / (1.5 * R), (O[1] - .08 * R) / (.60 * R), O[2] / (1.15 * R)); if (q < 1) { const g = 1 / Math.max(q, .05); O[0] *= g; O[1] = .08 * R + (O[1] - .08 * R) * g; O[2] *= g; } // la membrane repousse doucement
    this.p = V3.add(v.p, this.horsRepere(this.off, v.yaw)); this.borner(2); this.roul += ((this.calme ? 0 : clamp(-v.bank * .25, -.10, .10)) - this.roul) * (1 - Math.exp(-dt * 1.5));
  }

  /* ---------- sol, limites, traces ---------- */
  cercle() { const x = this.p[0] - 400, z = this.p[2] + 900, d = Math.hypot(x, z), m = 6700; if (d > m) { this.p[0] = 400 + x / d * m; this.p[2] = -900 + z / d * m; } }
  borner(h) { this.cercle(); const g = Ground.y(this.p[0], this.p[2]) + h; if (this.p[1] < g) { this.p[1] = this.dt ? Math.max(lerp(this.p[1], g, 1 - Math.exp(-this.dt * 16)), g - h * .6) : g; if (this.v[1] < 0) this.v[1] = 0; } this.p[1] = Math.min(this.p[1], 1400); }
  imprimer(c, f, vi) { const i = this.ip++ % 48, a = vi > .3 ? Math.atan2(this.v[2], this.v[0]) : this.yaw, r = [-Math.sin(a), Math.cos(a)], e = vi > 3 ? .07 : .10; this.tr0.set([this.p[0] + r[0] * c * e, this.p[2] + r[1] * c * e, a + c * .10, 0], i * 4); this.nees[i] = this.S.t; this.force[i] = f; }
  effacer() { const t = this.S.t, k = .004 + .05 * this.S.wind * this.S.wind * (1 - .8 * this.abri); let n = 0; for (let i = 0; i < 48; i++) { const a = t - this.nees[i], w = a < 0 ? 0 : this.force[i] * Math.exp(-a * k); this.tr0[i * 4 + 3] = w > .03 ? w : 0; if (w > .03) n = i + 1; } this.S.pas = this.tr0; this.S.np = this.mode === 'pied' || Math.hypot(this.p[0] - this.tr0[0], this.p[2] - this.tr0[1]) < 90 ? n : 0; }
  /* derrière une crête l'air s'arrête : la même enveloppe à 14° que le modèle des dunes */
  abrite(p) { const w = this.vent(), k = Math.tan(14 * Math.PI / 180); let m = -9; for (let i = 1; i < 15; i++) { const d = 3 * 1.36 ** i; m = Math.max(m, Ground.y(p[0] - w[0] * d, p[2] - w[1] * d) - d * k - p[1]); } return ss(-1, 3.5, m); }
  /* une corde frôlée à moins de 2,6 m se met à sonner */
  froler(a, b) { const v = V3.len(V3.sub(b, a)); if (v < .004 || v > 60) return; HARPS.forEach(([x, z, s, cap], i) => { if (Math.hypot(b[0] - x, b[2] - z) > 115 * s) return; const g = Ground.y(x, z) - 6, c = Math.cos(cap), n = Math.sin(cap), L = p => { const u = p[0] - x, w = p[2] - z; return [(c * u + n * w) / s, (p[1] - g) / s, (c * w - n * u) / s]; }, m = L(V3.mix(a, b, .5)), e = L(b), { A, B } = this.cordes(); for (let k = 0; k < 34; k++) { const o = [A[k * 4], A[k * 4 + 1], A[k * 4 + 2]], q = V3.sub([B[k * 4], B[k * 4 + 1], B[k * 4 + 2]], o), l2 = V3.dot(q, q), dst = p => { const h = V3.sub(p, o), t = clamp(V3.dot(h, q) / l2, 0, 1); return V3.len(V3.sub(h, V3.mul(q, t))); }, d = Math.min(dst(m), dst(e)), c0 = i * 64 + k; if (d < 2.6 / s) { if (!this.dern[c0]) { this.dern[c0] = 1; this.surCorde(i, k, clamp(v / (this.dt || .016) / 30, .25, 1), Math.sqrt(l2) * s, A[k * 4 + 3]); } } else if (d > 4 / s) this.dern[c0] = 0; } }); }

  vitesse(v) { const m = this.mode; return m === 'pied' ? (1.55 * clamp(v, .4, 3) * 3.6).toFixed(1).replace('.', ',') + ' km/h' : m === 'bord' ? '×' + clamp(v, .4, 2).toFixed(1).replace('.', ',') : Math.round((m === 'ciel' ? 26 : 24) * v * 3.6) + ' km/h'; }
  etat() {
    const h = Math.max(0, this.p[1] - Ground.y(this.p[0], this.p[2])), v = Math.round(V3.len(this.vm) * 3.6), n = ['Premier', 'Deuxième', 'Troisième', 'Quatrième', 'Cinquième', 'Sixième', 'Dernier'];
    if (this.mode === 'pied') return this.glisse > .5 ? 'Le sable coule, la dune gronde' : this.abri > .6 ? 'À l\'abri de la crête · pente ' + Math.round(Math.atan(this.pente) * 57.3) + '°' : 'À pied · pente ' + Math.round(Math.atan(this.pente) * 57.3) + '°';
    if (this.mode === 'bord') return n[this.ie] + ' esquif · ' + (this.vitC < .03 ? 'sans vent, il attend' : v + ' km/h');
    if (this.mode === 'voiles') return 'Voile de ' + Math.round(VEILS[this.iv].R * 2.64) + ' m · à ' + Math.round(h) + ' m du sol';
    return Math.round(h) + ' m au-dessus du sable · ' + v + ' km/h';
  }
}
window.Balade = Balade;
