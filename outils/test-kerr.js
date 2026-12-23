/* Vérifie la physique du trou noir : repères orthonormés, taille de l'ombre, conservation, franchissement de l'horizon. */
const { Kerr: K } = require('../trou-noir-kerr/physique.js'); let ko = 0;
const ok = (n, v, a, tol) => { const b = Math.abs(v - a) <= tol; if (!b) ko = 1; console.log((b ? 'OK    ' : 'ÉCHEC ') + n.padEnd(66) + v.toFixed(5) + '  attendu ' + a.toFixed(5)); }, M = K.mink;
const orth = e => { let m = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) m = Math.max(m, Math.abs(M(e[i], e[j]) - (i === j ? (i ? 1 : -1) : 0))); return m; };
/* 1. repères */
let p = 0; for (const a of [0, .5, .9, .998]) for (const r of [2.3, 4, 12, 60]) for (const th of [.05, .7, 1.5, 2.6]) { const k = K.loc(a, r, th), z = K.zamo(k), c = K.chute(k, k.al), b = K.boost(z, [.3, -.4, .5]); p = Math.max(p, orth(z), orth(K.pousse(c.u)), orth(b), orth(K.fondu(z, K.pousse(c.u), .4)), ...c.u.map((v, i) => Math.abs(v - z[0][i]))); }
ok('repères orthonormés, et chute lâchée d\'ici = observateur immobile', p, 0, 1e-6);
/* 2. photon d'un observateur immobile : comparé aux formules de Bardeen */
p = 0; for (const a of [.3, .9]) for (const r of [3, 10, 30]) for (const th of [.6, 1.4]) for (let i = 0; i < 20; i++) { const k = K.loc(a, r, th), z = K.zamo(k), c = 2 * ((i * .618) % 1) - 1, f = i * 2.4, s = Math.sqrt(1 - c * c), n = [c, s * Math.cos(f), s * Math.sin(f)], ph = [0, 1, 2, 3].map(m => z[0][m] - n[0] * z[1][m] - n[1] * z[2][m] - n[2] * z[3][m]), o = K.photon(k, ph); const Np = Math.sqrt(k.A / k.S) * k.st, E = k.al + k.om * Np * -n[2], L = Np * -n[2] / E, pt = Math.sqrt(k.S) * -n[1] / E, w = 1 / r; p = Math.max(p, Math.abs(o.E - E), Math.abs(o.L - L) / r, Math.abs(o.du - k.st * pt) / r, Math.abs(o.dw - w * w * Math.sqrt(k.S * k.D) * -n[0] / E)); }
ok('constantes du photon = tétrade de Bardeen', p, 0, 1e-9);
/* 3. ombre de Schwarzschild vue par un observateur immobile, puis par un observateur en chute libre */
const bord = (a, k, e) => { let x = 0, y = Math.PI; for (let i = 0; i < 40; i++) { const m = (x + y) / 2, n = [-Math.cos(m), 0, Math.sin(m)], ph = [0, 1, 2, 3].map(j => e[0][j] - n[0] * e[1][j] - n[1] * e[2][j] - n[2] * e[3][j]); K.rayon(a, k, ph).fin === 'trou' ? x = m : y = m; } return x * 180 / Math.PI; };
for (const r of [30, 10, 4]) { const k = K.loc(0, r, Math.PI / 2); ok(`rayon de l'ombre, immobile, r = ${r} (degrés)`, bord(0, k, K.zamo(k)), Math.asin(Math.sqrt(27) * Math.sqrt(1 - 2 / r) / r) * 180 / Math.PI, .02); }
/* en chute : le bord vérifie r sin(x) = racine(27) (1 - racine(2/r) cos(x)) ; au-dessus de r = 3 c'est la première solution, dessous la seconde */
for (const r of [6, 2, 1.2]) { const k = K.loc(0, r, Math.PI / 2), e = K.pousse(K.chute(k, 1).u), b = Math.sqrt(27), c = b * Math.sqrt(2 / r), y = Math.asin(b / Math.hypot(r, c)), x = (r > 3 ? y : Math.PI - y) - Math.atan2(c, r); ok(`rayon de l'ombre, chute libre, r = ${r} (degrés)`, bord(0, k, e), x * 180 / Math.PI, .02); }
/* 4. temps propre de chute depuis l'infini : dr/dtau = -racine(2/r) */
{ const k = K.loc(0, 5, 1.2), c = K.chute(k, 1); ok('vitesse de chute, Schwarzschild, r = 5', c.dr, -Math.sqrt(2 / 5), 1e-9); }
/* 5. orbites */
ok('ISCO, a = 0', K.isco(0), 6, 1e-9); ok('ISCO, a = 0,9', K.isco(.9), 2.32088, 1e-4); ok('rendement, a = 0 (%)', K.eff(0) * 100, 5.719, .001); ok('rendement, a = 0,998 (%)', K.eff(.998) * 100, 32.1, .2);
/* 6. le ciel reste visible après l'horizon */
{ const a = .9, r = 1.1, k = K.loc(a, r, 1.4), e = K.pousse(K.chute(k, 1).u); let c = 0, n = 4000; for (let i = 0; i < n; i++) { const z = 1 - 2 * (i + .5) / n, f = i * 2.399963, s = Math.sqrt(1 - z * z), v = [z, s * Math.cos(f), s * Math.sin(f)]; if (K.rayon(a, k, [0, 1, 2, 3].map(j => e[0][j] - v[0] * e[1][j] - v[1] * e[2][j] - v[2] * e[3][j])).fin === 'ciel') c++; } console.log(`INFO  sous l'horizon (r = 1,1 ; a = 0,9), part du champ encore éclairée : ${(c / n * 100).toFixed(1)} %`); if (!(c / n > .5 && c / n < .95)) ko = 1; }
process.exit(ko);
