'use strict';
/* Physique de Kerr, unités G = c = M = 1. Sert à la page et aux tests (node outils/test-kerr.js).
   Les observateurs sont décrits dans la tétrade de Doran : celle de grains de pluie lâchés sans vitesse depuis l'infini.
   Elle reste régulière à l'horizon, donc la caméra peut le franchir. Ordre des composantes : temps, radial, theta, phi. */
const Kerr = {
  hor: a => 1 + Math.sqrt(1 - a * a), hin: a => 1 - Math.sqrt(1 - a * a),
  isco: a => { const z = 1 + Math.cbrt(1 - a * a) * (Math.cbrt(1 + a) + Math.cbrt(1 - a)), y = Math.sqrt(3 * a * a + z * z); return 3 + y - Math.sqrt((3 - z) * (3 + z + 2 * y)); },
  om: (r, a) => 1 / (r ** 1.5 + a),
  /* énergie et moment cinétique d'une orbite circulaire équatoriale */
  orb: (r, a) => { const s = Math.sqrt(r), d = Math.sqrt(1 - 3 / r + 2 * a / (r * s)); return { E: (1 - 2 / r + a / (r * s)) / d, L: s * (1 - 2 * a / (r * s) + a * a / (r * r)) / d }; },
  eff: a => 1 - Kerr.orb(Kerr.isco(a), a).E,
  vel: a => { const r = Kerr.isco(a), D = r * r - 2 * r + a * a, A = (r * r + a * a) ** 2 - a * a * D; return (A / (r * r * Math.sqrt(D))) * (Kerr.om(r, a) - 2 * a * r / A); },
  freq: (a, M) => 32312 / M * Kerr.om(Kerr.isco(a), a),
  /* grandeurs locales */
  loc(a, r, th) { const st = Math.max(Math.sin(th), 1e-4), ct = Math.cos(th), q2 = r * r + a * a, S = r * r + a * a * ct * ct, D = r * r - 2 * r + a * a, A = q2 * S + 2 * r * a * a * st * st, rho = Math.sqrt(S); return { a, r, st, ct, q2, q: Math.sqrt(q2), S, rho, D, A, s: Math.sqrt(2 * r) / rho, al: Math.sqrt(Math.max(S * D / A, 0)), om: 2 * a * r / A }; },
  /* observateur immobile face au trou (moment cinétique nul) : [vitesse, e_r, e_theta, e_phi] ; hors de l'horizon seulement */
  zamo(k) { const { a, r, st, q, q2, S, rho, D, A, s } = k, b1 = Math.sqrt(2 * r) * rho * q2 / A, b3 = s * a * st / q * b1, g = 1 / Math.sqrt(1 - b1 * b1 - b3 * b3), x = Math.sqrt(q2 / D), n = Math.sqrt(S / A); return [[g, g * b1, 0, g * b3], [s * x, x, 0, s * a * st / q * x], [0, 0, 1, 0], [0, -s * a * st * n, 0, q * n]]; },
  /* chute libre sans moment cinétique, énergie E (1 = lâché depuis l'infini, lapse local = lâché d'ici) */
  chute(k, E = 1) { const { a, r, st, q, q2, S, rho, s } = k, A2 = 1 + (s * a * st / q) ** 2 - s * s, B = E * s, C = 1 - E * E, d = Math.sqrt(Math.max(B * B - A2 * C, 0)), u1 = C / (B + d || 1), u0 = E + s * u1, u3 = s * a * st / q * u1; const dr = (-u0 * Math.sqrt(2 * r) * q + u1 * rho * q + u3 * Math.sqrt(2 * r) * a * st) / S; return { u: [u0, u1, 0, u3], dr, dph: u3 / (q * st) + a * dr / (q2 * (1 + Math.sqrt(2 * r / q2))) }; },
  mink: (x, y) => -x[0] * y[0] + x[1] * y[1] + x[2] * y[2] + x[3] * y[3],
  /* triade locale poussée sans rotation à la vitesse u, à partir de la triade de Doran */
  pousse(u) { const g = u[0], e = [u]; for (let i = 1; i < 4; i++) { const v = [u[i], 0, 0, 0]; for (let j = 1; j < 4; j++) v[j] = (i === j ? 1 : 0) + u[i] * u[j] / (1 + g); e.push(v); } return e; },
  /* change de base : repère e poussé à la vitesse v (composantes r, theta, phi, |v| < 1) */
  boost(e, v) { const b2 = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; if (b2 < 1e-14) return e; const g = 1 / Math.sqrt(1 - b2), k = (g - 1) / b2, comb = c => [0, 1, 2, 3].map(m => c[0] * e[0][m] + c[1] * e[1][m] + c[2] * e[2][m] + c[3] * e[3][m]), o = [comb([g, g * v[0], g * v[1], g * v[2]])]; for (let i = 0; i < 3; i++) o.push(comb([g * v[i], ...[0, 1, 2].map(j => (i === j ? 1 : 0) + k * v[i] * v[j])])); return o; },
  /* fondu entre deux repères, réorthonormalisé */
  fondu(A, B, k) { const e = A.map((x, i) => x.map((v, m) => v + (B[i][m] - v) * k)), o = [], M = Kerr.mink; const n0 = Math.sqrt(-M(e[0], e[0])); o.push(e[0].map(v => v / n0)); for (let i = 1; i < 4; i++) { let v = e[i]; const t = M(v, o[0]); v = v.map((x, m) => x + t * o[0][m]); for (let j = 1; j < i; j++) { const p = M(v, o[j]); v = v.map((x, m) => x - p * o[j][m]); } const n = Math.sqrt(M(v, v)); o.push(v.map(x => x / n)); } return o; },
  /* photon reçu : p (tétrade de Doran) -> constantes du mouvement et conditions initiales, remontée du temps */
  photon(k, p) { const { a, r, st, ct, q, rho, s } = k, z = Math.sqrt(2 * r), E = p[0] - s * p[1], Ls = (q * p[3] - s * a * st * p[1]) / E, pt = rho * p[2] / E, pr = (-p[0] * z * q + p[1] * rho * q + p[3] * z * a * st) / E, L = Ls * st, Q = pt * pt + ct * ct * (Ls * Ls - a * a), w = 1 / r; return { E, L, Q, w, dw: w * w * pr, u: ct, du: st * pt }; },
  /* intégrateur de référence, identique au shader : renvoie { fin: 'trou' | 'ciel', u, ph, n, wmax } */
  rayon(a, k, p, ph = 0, uH = .14, N = 400) {
    const o = Kerr.photon(k, p); if (o.E <= 0) return { fin: 'trou', E: o.E }; const { L, Q } = o, K = Q + (L - a) ** 2, P = a * a - a * L, c1 = 2 * P - K, c2 = 3 * K, c3 = 2 * (P * P - a * a * K), b1 = a * a - Q - L * L, b3 = -2 * a * a, wh = 1 / Kerr.hor(a), h = uH / Math.sqrt(Math.max(Q + L * L, 0) + a * a + 5);
    const FW = x => x * (c1 + x * (c2 + x * c3)), FU = x => x * (b1 + b3 * x * x), FP = (x, d) => { const n = 1 + P * x * x; return a * (d > 0 ? (n + d) / Math.max(1 - 2 * x + a * a * x * x, 1e-4) : K * x * x / Math.max(n - d, 1e-6)) - a; };
    let { w, dw, u, du } = o, wmax = w;
    for (let i = 0; i < N; i++) {
      const k1 = dw, l1 = FW(w), m1 = du, q1 = FU(u), w2 = w + .5 * h * k1, u2 = u + .5 * h * m1, k2 = dw + .5 * h * l1, l2 = FW(w2), m2 = du + .5 * h * q1, q2 = FU(u2), w3 = w + .5 * h * k2, u3 = u + .5 * h * m2, k3 = dw + .5 * h * l2, l3 = FW(w3), m3 = du + .5 * h * q2, q3 = FU(u3), w4 = w + h * k3, u4 = u + h * m3, k4 = dw + h * l3, l4 = FW(w4), m4 = du + h * q3, q4 = FU(u4);
      const wn = w + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4), dwn = dw + h / 6 * (l1 + 2 * l2 + 2 * l3 + l4), un = Math.min(1, Math.max(-1, u + h / 6 * (m1 + 2 * m2 + 2 * m3 + m4))), dun = du + h / 6 * (q1 + 2 * q2 + 2 * q3 + q4), om2 = Math.sqrt(Math.max(Q + L * L + a * a * u * u, 1e-8)), sc = Math.sin(om2 * h) / om2;
      const pn = ph - h / 6 * (FP(w, dw) + 4 * FP(w3, k3) + FP(wn, dwn)) + Math.atan2(-L * sc, (1 - u * u) * Math.cos(om2 * h) - u * du * sc);
      if (dwn > 0 && wn >= wh * .998) return { fin: 'trou', n: i, E: o.E }; if (wn <= 0) { const f = w / (w - wn); return { fin: 'ciel', u: u + (un - u) * f, ph: ph + (pn - ph) * f, n: i, wmax, E: o.E }; }
      w = wn; dw = dwn; u = un; du = dun; ph = pn; wmax = Math.max(wmax, w);
    }
    return { fin: dw < 0 && w < .2 ? 'ciel' : 'trou', u, ph, n: N, wmax, E: o.E };
  }
};
if (typeof module !== 'undefined') module.exports = { Kerr };
