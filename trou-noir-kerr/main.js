'use strict';
{
const $ = i => document.getElementById(i), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, K = Kerr, TEL = Gpu.tel, body = document.body; Ciel.prendre({ petit: TEL });
const cv = $('c'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches, gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__test });
if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) { $('fail').hidden = false; throw new Error('WebGL2 indisponible'); }
Gpu.lire(gl);

/* ---------- WebGL ---------- */
const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const POSE = { [gl.FLOAT]: (l, v) => gl.uniform1f(l, v), [gl.INT]: (l, v) => gl.uniform1i(l, v), [gl.FLOAT_VEC2]: (l, v) => gl.uniform2fv(l, v), [gl.FLOAT_VEC3]: (l, v) => gl.uniform3fv(l, v), [gl.FLOAT_VEC4]: (l, v) => gl.uniform4fv(l, v), [gl.FLOAT_MAT3]: (l, v) => gl.uniformMatrix3fv(l, false, v) };
function run(pr, U, T) { gl.useProgram(pr.p); let n = 0; for (const k in pr.u) { const { l, t } = pr.u[k], v = U[k]; if (v === undefined) continue; if (t === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, v.tex || v); gl.uniform1i(l, n++); } else POSE[t](l, v); } gl.bindFramebuffer(gl.FRAMEBUFFER, T ? T.fb : null); gl.viewport(0, 0, T ? T.w : cv.width, T ? T.h : cv.height); gl.drawArrays(gl.TRIANGLES, 0, 3); }
function tex(w, h, f, fmt, ty, d, ws = gl.CLAMP_TO_EDGE, wt = ws) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, fmt, ty, d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, ws], [gl.TEXTURE_WRAP_T, wt]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; }
function rt(w, h, ws, wt) { w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); const t = tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, ws, wt), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { tex: t, fb, w, h }; }
const kill = r => { gl.deleteTexture(r.tex); gl.deleteFramebuffer(r.fb); }, mips = r => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, r.tex); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); };
let pr = null; const dtx = rt(512, 512, gl.REPEAT), voileC = Gpu.voile(), cielP = Ciel.charger(gl, { petit: TEL });
/* couleur du corps noir, du rouge sombre au bleu : spectre de Planck passé par l'oeil humain (CIE 1931) */
const B = new Float32Array(1024), Gs = (x, m, a, b) => Math.exp(-.5 * ((x - m) / (x < m ? a : b)) ** 2); for (let i = 0; i < 256; i++) { const T = 800 * 50 ** (i / 255); let X = 0, Y = 0, Z = 0; for (let l = 380; l <= 780; l += 8) { const m = l * 1e-9, e = 1 / (m ** 5 * (Math.exp(.0143878 / (m * T)) - 1)); X += e * (1.056 * Gs(l, 599.8, 37.9, 31) + .362 * Gs(l, 442, 16, 26.7) - .065 * Gs(l, 501.1, 20.4, 26.2)); Y += e * (.821 * Gs(l, 568.8, 46.9, 40.5) + .286 * Gs(l, 530.9, 16.3, 31.1)); Z += e * (1.217 * Gs(l, 437, 11.8, 36) + .681 * Gs(l, 459, 26, 13.8)); } const c = [3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .204 * Y + 1.057 * Z].map(v => Math.max(v, 0)), m = Math.max(...c); B.set([c[0] / m, c[1] / m, c[2] / m, 1], i * 4); }
const bbT = tex(256, 1, gl.RGBA16F, gl.RGBA, gl.FLOAT, B), xpo = [rt(2, 2), rt(2, 2)];

/* ---------- état ---------- */
const RATE = 3.2, UP = 14; // unités de temps GM/c3 par seconde
const S = { a: .9, r: 30, th: 82 * Math.PI / 180, ph: 0, t: 400, mode: 0, dop: 1, disk: 1, T: 5000, q: TEL ? .62 : .8, seed: 0, ui: true, auto: true, snd: false, mv: 'orbite', dive: -1, v: [0, 0, 0], F: null, U: null, voile: 0, tau: 0, large: 0 };
const but = { r: 30, th: S.th, dph: 0 }; let R = null, ping = 0, fresh = true, held = false, ciel = null, prec = null, shift = 0, xi = 0;
const axes = (th, ph) => { const s = Math.sin(th), c = Math.cos(th), S_ = Math.sin(ph), C = Math.cos(ph); return [[s * C, s * S_, c], [c * C, c * S_, -s], [-S_, C, 0]]; };
/* le trou est placé devant le bras du Sagittaire */
const CIEL = (() => { const d = Math.PI / 180, dir = (ra, de) => [Math.cos(de * d) * Math.cos(ra * d), Math.cos(de * d) * Math.sin(ra * d), Math.sin(de * d)], cible = dir(262, -26), pole = dir(192.9, 27.1), x = VM.mul(cible, -1), h = VM.norm(VM.add(VM.mul(pole, .88), VM.mul(VM.norm(VM.cross(pole, cible)), .62))), z = VM.norm(VM.sub(h, VM.mul(x, VM.dot(h, x)))), y = VM.cross(z, x); return new Float32Array([...x, ...y, ...z]); })();

/* ---------- le gaz ---------- */
const NX = Gpu.palier === 2 ? 4096 : TEL ? 1024 : 2048, NY = NX / 4, sim = [rt(NX, NY, gl.REPEAT, gl.CLAMP_TO_EDGE), rt(NX, NY, gl.REPEAT, gl.CLAMP_TO_EDGE)]; let si = 0, graine = 1;
const alea = () => { graine = (graine * 1664525 + 1013904223) >>> 0; return graine / 4294967296; }, taches = [0, 1, 2].map(() => ({ ph: 0, r: 3, age: 0, vie: 0, f: 0, att: 0, g: 1 }));
/* éruptions : des points chauds naissent près du bord interne, tournent avec le gaz et s'étirent. Ce sont elles qu'on entend. */
function eruptions(dt) { const ri = K.isco(S.a); taches.forEach((p, i) => { if (p.age >= p.vie) { p.f = 0; p.att -= dt; if (p.att <= 0) { p.r = ri * (1.12 + 1.9 * alea() ** 1.5); p.ph = alea() * 6.2832; p.vie = 2 * Math.PI / K.om(p.r, S.a) * (1.1 + 1.6 * alea()); p.age = 0; p.pic = .7 + .9 * alea(); p.t = .10 + .10 * alea(); p.att = (12 + 40 * alea()) * (i ? 1 : .3); p.neuf = true; } return; } p.age += dt; p.ph += K.om(p.r, S.a) * dt; const x = p.age / p.vie; p.f = p.pic * ss(0, .12, x) * (1 - ss(.55, 1, x)); }); }
function gaz(dt, init) { eruptions(dt); const o = si; si ^= 1; const g = () => [alea(), alea()], P = taches.map(p => [p.ph, Math.log(p.r), p.t || .1, p.f]); run(pr.sim, { uS: sim[o], uDt: dtx, uPas: dt, uA: S.a, uRes: [NX, NY], uG0: g(), uG1: g(), uG2: g(), uG3: g(), uP0: P[0], uP1: P[1], uP2: P[2], uInit: init ? 1 : 0 }, sim[si]); }

/* ---------- caméra ---------- */
/* repère local de la caméra : [vitesse, droite, haut, avant] dans la tétrade de Doran */
function repere() {
  const k = K.loc(S.a, S.r, S.th), A = axes(S.th, S.ph); let F = S.F, U = S.U, e; if (S.mv === 'orbite') { F = VM.mul(A[0], -1); U = VM.mul(A[1], -1); }
  const D = VM.norm(VM.cross(F, U)), hors = S.r > K.hor(S.a) + .02;
  if (S.mv === 'chute') { const p = K.pousse(K.chute(k, 1).u); e = S.lance < 1 && hors ? K.fondu(K.boost(K.zamo(k), S.v), p, ss(0, 1, S.lance)) : p; } else e = K.boost(K.zamo(k), S.v);
  const loc = X => { const c = A.map(b => VM.dot(b, X)); return [0, 1, 2, 3].map(m => c[0] * e[1][m] + c[1] * e[2][m] + c[2] * e[3][m]); };
  return { k, A, F, U, D, r: S.r, e0: e[0], ex: loc(D), ey: loc(U), ez: loc(F) };
}
const mul = (A, B) => A.map(a => [0, 1, 2].map(j => a[0] * B[0][j] + a[1] * B[1][j] + a[2] * B[2][j])), trans = A => [0, 1, 2].map(i => A.map(a => a[i])), plat = M => new Float32Array([0, 1, 2].flatMap(j => M.map(l => l[j])));

/* ---------- rendu ---------- */
function size(force) { const d = Math.min(devicePixelRatio || 1, TEL ? 2 : 1.5), W = Math.round(innerWidth * d), H = Math.round(innerHeight * d); if (!force && cv.width === W && cv.height === H) return; const neuf = !R || cv.width !== W || cv.height !== H; cv.width = W; cv.height = H; if (R) { kill(R.t); if (neuf) [...R.h, ...R.b, ...R.u].forEach(kill); } const t = rt(W * S.q, H * S.q); if (!neuf) { R.t = t; return; } R = { t, h: [rt(W, H), rt(W, H)], b: [], u: [] }; for (let i = 1; i < 8; i++) { R.b.push(rt(W / 2 ** i, H / 2 ** i)); R.u.push(rt(W / 2 ** i, H / 2 ** i)); } fresh = true; }
const hal = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = i / b | 0; } return r; };
function render(keep) {
  size(); if (!ciel) return; const A = cv.width / cv.height, port = A < .8, tY = (port ? .74 : .50) * (1 + .75 * S.large), tX = tY * A, k = S.seed++ % 32 + 1, isco = K.isco(S.a), iso = K.orb(isco, S.a), c = repere(), jit = [hal(k, 2) - .5, hal(k, 3) - .5], tan = [tX, tY], sh = [0, shift], tanP = prec ? prec.tan : tan, ph = ((S.ph % 6.283185307) + 6.283185307) % 6.283185307, dph = S.ph - ph, NQ = Gpu.palier;
  mips(sim[si]); const base = { uA: S.a, uR0: S.r, uTh: S.th, uPh: ph, uHor: K.hor(S.a), uIsco: isco, uOut: 22, uTan: tan, uShift: sh };
  run(pr.trace, { ...base, uE0: c.e0, uEx: c.ex, uEy: c.ey, uEz: c.ez, uCiel: CIEL, uEi: iso.E, uLi: iso.L, uTin: S.T, uEp: .040, uDop: S.dop, uH: TEL ? .19 : NQ === 2 ? .13 : .16, uN: TEL ? 80 : NQ === 2 ? 150 : 110, uNS: TEL ? 4 : NQ === 2 ? 9 : 6, uGain: 2.3, uPix: 2 * tY / R.t.h, uJ: (S.seed % 64) * .61803399 % 1, uEtoiles: 1.3, uTexD: NX / 6.2832, uJit: jit, uRes: [R.t.w, R.t.h], uMode: S.mode, uDisk: S.mode === 2 ? 0 : S.disk, uSim: sim[si], uGal: ciel.gal, uEt: ciel.et, uBB: bbT }, R.t);
  const Rc = trans([c.D, c.U, c.F]); let Ms = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], Mt = Ms; if (prec) { const Rp = [prec.D, prec.U, prec.F], z = c.r / prec.r; Ms = mul(Rp, Rc); Mt = mul(mul(Rp, trans(prec.A)), mul([[1, 0, 0], [0, z, 0], [0, 0, z]], mul(c.A, Rc))); }
  const P = R.h[ping], O = R.h[ping ^= 1]; run(pr.taa, { uC: R.t, uP: P, uRes: [R.t.w, R.t.h], uOutR: [O.w, O.h], uJit: jit, uTan: tan, uTanP: tanP, uShift: sh, uShiftP: [0, prec ? prec.shift : shift], uMs: plat(Ms), uMt: plat(Mt), uKeep: fresh ? 0 : keep ?? .93 }, O); prec = { ...c, shift, tan };
  let s = O; for (const b of R.b) { run(pr.down, { uC: s, uPx: [1 / s.w, 1 / s.h] }, b); s = b; } let u = R.b[6]; for (let i = 5; i >= 0; i--) { run(pr.up, { uC: R.b[i], uB: u, uPx: [1 / u.w, 1 / u.h], uK: .92 }, R.u[i]); u = R.u[i]; }
  const X = xpo[xi], Y = xpo[xi ^= 1]; run(pr.expo, { uB: R.b[4], uP: X, uK: fresh || keep !== undefined ? 1 : .035, uMin: .04, uMax: S.mode ? 1 : 2.6, uCle: S.mode ? .7 : .40 }, Y); fresh = false;
  run(pr.fin, { uC: O, uB: u, uX: Y, uExp: S.mode ? 1.05 : 1.15, uBloom: S.mode ? .006 : .055, uVoile: S.voile, uSeed: S.seed % 97, uRes: [O.w, O.h] }, null);
}

/* ---------- son (branché par son.js) ---------- */
const snd = window.SonKerr ? new SonKerr() : { on: false, tick() { }, toggle() { }, evt() { } };
/* ce que la caméra entend d'une tache : décalage de fréquence, direction, distance */
function ecoute(p, c) { const st = Math.sin(S.th), cam = [S.r * st * Math.cos(S.ph), S.r * st * Math.sin(S.ph), S.r * Math.cos(S.th)], pos = [p.r * Math.cos(p.ph), p.r * Math.sin(p.ph), 0], d = VM.sub(cam, pos), l = VM.len(d), n = VM.mul(d, 1 / Math.max(l, .1)), b = K.orb(p.r, S.a) ? Math.min(.8, p.r * K.om(p.r, S.a) * 1.12) : 0, vg = [-Math.sin(p.ph) * b, Math.cos(p.ph) * b, 0], g = Math.sqrt(1 - b * b) / (1 - VM.dot(vg, n)) * Math.sqrt(Math.max(1 - 2 / p.r, .06)); return { g, d: l, x: -VM.dot(n, c.D), y: -VM.dot(n, c.U), z: -VM.dot(n, c.F), f: p.f, hz: 3231.2 * K.om(p.r, S.a) }; }
/* les deux bords du disque vus de la caméra : d'abord celui qui vient, puis celui qui fuit */
function cotes(c) { const r = K.isco(S.a) * 1.45, l = [-1, 1].map(s => ecoute({ r, ph: S.ph + s * 1.5708, f: 1 }, c)); return l[0].g > l[1].g ? l : [l[1], l[0]]; }

/* ---------- interface ---------- */
const nf = (x, d = 0) => x.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const NOTE = { 0: "La lumière du disque passe au-dessus et au-dessous du trou : on voit l'arrière du disque replié autour de l'ombre.", 1: 'Décalage spectral g = E observée / E émise. Bleu : le gaz fonce vers vous. Rouge : il s\'éloigne ou lutte contre la gravité.', 2: "Le ciel quadrillé, sans disque. Au centre, l'ombre. Autour, l'anneau d'Einstein où le ciel entier se répète.", 3: 'Orange : image directe. Bleu : lumière ayant contourné le trou par-dessous. Rose : un demi-tour de plus, l\'anneau de photons.' };
function info() { const a = S.a; $('i1').textContent = nf(K.hor(a), 2) + ' rg'; $('i2').textContent = nf(K.isco(a), 2) + ' rg'; $('i3').textContent = nf(K.vel(a) * 100) + ' % de c'; $('i4').textContent = nf(K.eff(a) * 100, 1) + ' %'; $('av').textContent = nf(a, 3); $('fq').textContent = nf(K.freq(a, 10)) + ' Hz'; $('nt').textContent = S.mv === 'chute' ? noteChute() : NOTE[S.mode]; $('gl').hidden = S.mode !== 1; }
const noteChute = () => { const h = K.hor(S.a); return S.r > h * 2.6 ? 'Chute libre, moteurs coupés. Vous ne sentez rien : c\'est l\'espace qui vous emporte.' : S.r > h ? 'Le disque vous entoure. Plus rien ne peut encore vous retenir longtemps.' : S.r > h * .72 ? 'Horizon franchi. Rien ne l\'a signalé, mais aucune lumière partie d\'ici ne ressortira.' : 'Sous l\'horizon, le ciel tient encore au-dessus de vous. Tomber est devenu inévitable, comme l\'avenir.'; };
let nu = 0; function hud(now) { if (now - nu < 120) return; nu = now; $('ds').textContent = nf(S.r, S.r < 10 ? 2 : 1) + ' rg'; const k = K.loc(S.a, S.r, S.th), v = Math.hypot(...S.v);
  if (S.mv === 'chute') $('td').textContent = S.r > K.hor(S.a) ? 'chute à ' + nf(Math.min(1, Math.sqrt(2 * S.r / (S.r * S.r + S.a * S.a))) * 100) + ' % de c' : 'sous l\'horizon'; else { const f = k.al * Math.sqrt(1 - v * v); $('td').textContent = '1 h ici = ' + (1 / f < 1.5 ? nf(60 / f, 1) + ' min' : nf(1 / f, 1) + ' h') + ' au loin' + (S.mv === 'vol' ? ' · ' + nf(v, 2) + ' c' : ''); } if (S.mv === 'chute') $('nt').textContent = noteChute(); past.maj(now); }

/* ---------- mouvements ---------- */
const depart = () => { but.r = innerWidth / innerHeight < .8 ? 50 : 30; but.th = 82 * Math.PI / 180; };
function mode(m) { S.mv = m; body.dataset.mv = m; $('vl').setAttribute('aria-pressed', m === 'vol'); $('vl').textContent = m === 'vol' ? 'Revenir en orbite' : 'Vol libre'; $('dv').textContent = m === 'chute' ? 'Arrêter la chute' : 'Plonger'; info(); }
function orbite() { S.r = clamp(S.r, 4, 90); but.r = S.r; but.th = clamp(S.th, .06, Math.PI - .06); but.dph = 0; S.v = [0, 0, 0]; S.voile = 0; vol.poser(); mode('orbite'); }
const vol = new Vol(cv, { roulis: true, vmin: .02, vmax: .97, peut: () => S.mv !== 'chute' && !dl.open, vitesse: v => nf(v, 2) + ' c', aide: '<span><kbd>Échap</kbd>orbite</span>', debut() { const c = repere(); S.F = c.F; S.U = c.U; vol.vit = .30; mode('vol'); } });
function voler(dt) { vol.maj(dt); if (S.mv !== 'vol') return; const c = { F: S.F, U: S.U }; vol.orienter(c); S.F = c.F; S.U = c.U;
  const A = axes(S.th, S.ph), D = VM.norm(VM.cross(S.F, S.U)), w = VM.add(VM.add(VM.mul(D, vol.dep[0]), VM.mul(S.U, vol.dep[1])), VM.mul(S.F, vol.dep[2])), n = VM.len(w), h = K.hor(S.a), beta = Math.tanh(Math.atanh(vol.vit) * (vol.turbo > 1 ? 1 + (vol.turbo - 1) * .9 : 1)) * Math.min(1, n); S.v = n > 1e-4 ? A.map(b => VM.dot(b, w) / n * beta) : [0, 0, 0];
  const k = K.loc(S.a, S.r, S.th), g = 1 / Math.sqrt(1 - beta * beta), dT = dt * RATE * Math.min(1, 2.6 * k.al / g); // le film ralentit près de l'horizon, où tout s'emballe
  if (k.al < .16 && S.v[0] < -.05) return plonger(true); if (k.al < .15) S.v[0] = Math.max(S.v[0], 0); if (S.r > 160) S.v[0] = Math.min(S.v[0], 0);
  deplace(g * S.v[0] * Math.sqrt(k.D / k.S) * dT, g * S.v[1] / k.rho * dT, g * S.v[2] * Math.sqrt(k.S / k.A) / k.st * dT); entraine(k.om * g / k.al * dT); S.tau += dT; avancer(dT * Math.min(g / k.al, 6)); }
/* la rotation du trou emporte la caméra avec l'espace : le trou reste devant, ce sont les étoiles qui tournent */
function entraine(an) { S.ph += an; S.F = VM.tour(S.F, [0, 0, 1], an); S.U = VM.tour(S.U, [0, 0, 1], an); }
/* déplacement en coordonnées cartésiennes : on peut passer au-dessus des pôles */
function deplace(dr, dth, dph) { const A = axes(S.th, S.ph), l = Math.sin(S.th) * dph, an = Math.hypot(dth, l), k = an > 1e-9 ? Math.sin(an) / an : 1, p = VM.add(VM.mul(A[0], Math.cos(an)), VM.add(VM.mul(A[1], dth * k), VM.mul(A[2], l * k))); S.r += dr; S.th = clamp(Math.acos(clamp(p[2], -1, 1)), 2e-3, Math.PI - 2e-3); const q = Math.atan2(p[1], p[0]); S.ph += ((q - S.ph + Math.PI) % 6.283185307 + 6.283185307) % 6.283185307 - Math.PI; }
let base = null;
function plonger(dejaEnVol) { const c = repere(); base = { r: dejaEnVol ? 30 : S.r, th: dejaEnVol ? 82 * Math.PI / 180 : S.th }; S.F = c.F; S.U = c.U; S.lance = dejaEnVol ? .5 : 0; S.dive = 0; S.regard = 0; vol.poser(); mode('chute'); snd.evt && snd.evt('chute'); }
/* chute libre exacte ; le film ralentit à mesure qu'on approche, sinon tout serait fini en un éclair */
function dive(dt) { if (S.mv !== 'chute') return; const h = K.hor(S.a), hi = Math.max(K.hin(S.a), .12), k = K.loc(S.a, S.r, S.th), f = K.chute(k, 1), e = ss(0, 1, S.lance), rate = Math.min(6.4, .145 * (S.r - hi * .8) / Math.abs(f.dr)), dT = dt * rate; S.lance = Math.min(1, S.lance + dt / 3); S.dive += dt; const avant = S.r;
  S.r = Math.max(hi * .9, S.r + f.dr * dT * e); entraine(f.dph * dT * e); S.tau += dT; avancer(dT); if (avant > h && S.r <= h) snd.evt && snd.evt('horizon');
  if (!S.regard) { const x = ss(h * 3.4, h * 1.02, S.r) * .95, A = axes(S.th, S.ph), n = VM.mul(A[0], -1), F = VM.norm(VM.add(VM.mul(n, Math.cos(x)), VM.mul(A[2], Math.sin(x)))), q = 1 - Math.exp(-dt * 1.6); S.F = VM.norm(VM.add(VM.mul(S.F, 1 - q), VM.mul(F, q))); } { const c = { F: S.F, U: S.U }; vol.lac = regX; vol.tan = regY; vol.rou = 0; regX = regY = 0; vol.orienter(c); S.F = c.F; S.U = c.U; }
  S.voile = ss(hi * 1.55, hi * 1.06, S.r) ** 3; if (S.r <= hi * 1.07) { S.r = base.r; S.th = base.th; S.dive = -1; orbite(); S.voile = 1; S.retour = 1; snd.evt && snd.evt('fin'); } }
let regX = 0, regY = 0;
function avancer(dT) { S.t += dT; if (!window.__fige) for (let r = Math.min(dT, 3); r > 1e-5; r -= .6) gaz(Math.min(r, .6)); }
function step(dt) {
  if (S.mv === 'orbite') { const q = 1 - Math.exp(-dt * 7); S.r = lerp(S.r, but.r, q); S.th = lerp(S.th, but.th, q); const d = but.dph * q; but.dph -= d; S.ph += d; if (S.auto && !held) S.ph += dt * .018; S.v = [0, 0, 0]; vol.maj(dt); avancer(dt * RATE / 1); } else if (S.mv === 'vol') voler(dt); else dive(dt);
  { const h = K.hor(S.a), l = S.mv === 'chute' ? ss(h * 5, h * 1.1, S.r) : 0; S.large = S.mv === 'chute' ? l : lerp(S.large, 0, 1 - Math.exp(-dt * 3)); } // le champ s'ouvre pendant la chute
  if (S.retour > 0) { S.retour -= dt / 2.2; S.voile = Math.max(0, S.retour) ** 2; } const s = S.ui && S.mv === 'orbite' ? (innerWidth / innerHeight < .8 ? -.17 : -.12) : 0; shift = lerp(shift, s, 1 - Math.exp(-dt * 4));
  if (snd.on) { const c = repere(); snd.tick({ S, c, cotes: cotes(c), taches: taches.map(p => ecoute(p, c)), neuf: taches.map(p => { const n = p.neuf; p.neuf = false; return n; }), isco: K.isco(S.a), hor: K.hor(S.a), f0: K.freq(S.a, 10) }); }
}
const chrono = new Gpu.Chrono(gl), regul = new Gpu.Regul(chrono, { q: S.q, min: TEL ? .34 : .42, budget: TEL ? 24 : Gpu.palier === 2 ? 9.5 : 15 }), past = Gpu.pastille(chrono, () => S.q);
let prev = 0; function loop(now) { const raw = Math.min(now - prev, 300), dt = Math.min(raw / 1000, .05); prev = now; if (window.__test) return; requestAnimationFrame(loop); if (document.hidden) return; chrono.debut(); step(calm ? dt * .3 : dt); render(); chrono.fin(raw); hud(now); regul.pas(q => { S.q = q; size(1); }); }

/* ---------- commandes ---------- */
$('vw').onclick = e => { const b = e.target.closest('button'); if (!b) return; for (const x of $('vw').children) x.setAttribute('aria-pressed', x === b); S.mode = +b.dataset.v; fresh = true; info(); };
$('sp').oninput = e => { S.a = +e.target.value; info(); }; $('tp').oninput = e => { S.T = +e.target.value; $('tv').textContent = nf(S.T) + ' K'; }; $('dp').onclick = () => { S.dop ^= 1; $('dp').setAttribute('aria-pressed', !!S.dop); };
$('dv').onclick = () => { if (S.mv === 'chute') { S.r = base.r; S.th = base.th; orbite(); S.retour = 0; fresh = true; } else plonger(false); }; $('vl').onclick = () => { $('vl').blur(); S.mv === 'vol' ? orbite() : vol.decoller(); };
$('sn').onclick = () => { snd.toggle(); S.snd = snd.on; $('sn').setAttribute('aria-pressed', S.snd); $('sl').textContent = S.snd ? 'Couper le son' : 'Écouter'; };
const dl = $('sheet'); $('ab').onclick = () => dl.showModal(); $('cl').onclick = () => dl.close(); dl.onclick = e => { if (e.target === dl) dl.close(); };
const pts = new Map(); let pd = 0, mv = 0; const voile = () => { S.ui = !S.ui; body.classList.toggle('bare', !S.ui); };
cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); if (vol.bas(e)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); mv = 0; pd = 0; held = true; };
cv.onpointermove = e => { if (vol.bouge(e)) return; const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); mv += Math.abs(dx) + Math.abs(dy); if (S.mv === 'chute') { S.regard = 1; regX += dx * .0024; regY += dy * .0024; return; } if (pts.size === 1) { but.dph -= dx * .006; but.th = clamp(but.th - dy * .005, .06, Math.PI - .06); } else { const q = [...pts.values()], d = Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]); if (pd) but.r = clamp(but.r * pd / d, 4, 90); pd = d; } };
cv.onpointerup = cv.onpointercancel = e => { if (vol.haut(e)) return; pts.delete(e.pointerId); pd = 0; held = pts.size > 0; if (mv < 6 && e.type === 'pointerup') voile(); };
cv.addEventListener('wheel', e => { e.preventDefault(); if (S.mv === 'orbite') but.r = clamp(but.r * Math.exp(e.deltaY * .001), 4, 90); }, { passive: false }); cv.ondblclick = () => { if (S.mv === 'orbite') depart(); };
addEventListener('keydown', e => { if (e.target.closest('input,dialog')) return; if (e.code === 'Escape') { if (S.mv === 'vol' && !vol.capt && performance.now() - (vol.tLib || -1e9) > 350) orbite(); else if (S.mv === 'chute') $('dv').onclick(); } if (e.code === 'KeyH') voile(); if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3' || e.code === 'Digit4') $('vw').children[+e.code[5] - 1].click(); });
document.addEventListener('visibilitychange', () => { if (snd.veille) snd.veille(document.hidden); });

depart(); S.r = but.r; mode('orbite'); size(1); $('tv').textContent = nf(S.T) + ' K';
(async () => {
  pr = await Gpu.compiler(gl, { bruit: DTEX, sim: SIM, trace: TRACE, taa: TAA, down: DOWN, up: UPS, expo: EXPO, fin: FINAL }, VS, { progres: k => voileC.k(k * .7) });
  run(pr.bruit, {}, dtx); mips(dtx); gaz(1, true); for (let i = 0; i < 220; i++) { gaz(i < 160 ? 2.2 : .5); if (i % 40 === 39) { voileC.k(.7 + .2 * i / 220); await new Promise(r => setTimeout(r)); } } mips(sim[0]); mips(sim[1]); // le gaz a déjà tourné quand la page s'ouvre
  ciel = await cielP; window.__bh = { S, K, but, vol, render, step, dive, plonger, orbite, mode, repere, taches, gaz, hud: () => { nu = -1e9; hud(1); }, gl, info, snd, chrono, get q() { return S.q; }, set q(v) { S.q = v; regul.q = v; size(1); }, regul, R: () => R, sim: () => sim[si], fresh: () => { fresh = true; }, setShift: s => { shift = s; }, setBase(b) { base = b; } };
  requestAnimationFrame(t => { prev = t; loop(t); voileC.fin(); });
})().catch(e => { console.error(e); $('fail').hidden = false; });
}
