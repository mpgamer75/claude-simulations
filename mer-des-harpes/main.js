'use strict';
const DUNE_MAX = 160;
{
const $ = i => document.getElementById(i), coarse = Gpu.tel, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, B = document.body, cv = $('c'), dl = $('sheet'), snd = new SonHarpes();
const S = { t: 0, ct: 40, hour: 7.2, dust: 1, wind: .7, storm: 0, front: -4000, inS: 0, flash: 0, flP: [0, 500, 0], fov: 55, pos: [-150, 60, -190], fw: [.3, .1, -1], car: true, bar: 0, fade: 1, ev: 1, bolt: 0 };
const fail = e => { console.error(e); $('fail').hidden = false; }; let M;
/* la carte graphique choisit le palier : téléphone, puce intégrée, carte dédiée */
try { M = new Moteur(cv, { low: coarse, palier: gl => Gpu.lire(gl).palier, keep: !!window.__test }); } catch (e) { fail(e); }
const PAL = Gpu.palier; let mode = 'accueil', ft = 0, cut = -1, geo = false, uw = .7, uh = 7.4, ud = 1, angle = 0, stm = { on: false, t: 0 }, q = [.42, .60, 1][PAL], ultra = false, cyc = false;
const size = () => { const d = Math.min(devicePixelRatio || 1, 2) * q; M.size(Math.round(innerWidth * d / 2) * 2, Math.round(innerHeight * d / 2) * 2); };
const vol = new Vol(cv, { vmin: .08, vmax: 10, peut: () => mode === 'explore' && !document.querySelector('dialog[open]'), vitesse: v => bal.vitesse(v), haut: (n, t) => bal.mode === 'pied' ? t('Espace', 'sauter') + t(n.KeyC, 'se baisser') : bal.mode === 'bord' ? t(n.KeyC, 'se baisser') : t('Espace ' + n.KeyC, 'monter, descendre') });
const bal = new Balade(vol, S, { vent: () => M.w, calme: calm, cordes: () => M.cordes, pas: (f, c, p) => snd.pas(f, c, p), corde(i, k, f, l, h) { S.pin = { i, f: h, a: 1.1 * f, t: S.t }; snd.corde(i, k, f, l); } });
/* ---- foudre ---- */
let nextF = 0, fl0 = 0; const rnd = Math.random;
function bolt(p) { const A = [], Bb = []; const seg = (a, b, n, w, dv) => { let c = a; for (let i = 1; i <= n && A.length < 356; i++) { const m = V3.mix(a, b, i / n), d = i < n ? V3.add(m, [(rnd() - .5) * dv, (rnd() - .5) * dv * .5, (rnd() - .5) * dv]) : m; A.push(...c, 0); Bb.push(...d, w); if (rnd() < .13 && w > .8) seg(d, V3.add(d, [(rnd() - .5) * 420, -rnd() * 300, (rnd() - .5) * 420]), 6, w * .4, dv * .5); c = d; } }; const x = p[0] + (rnd() - .5) * 300, z = p[2] + (rnd() - .5) * 300; seg([p[0], p[1] + 500, p[2]], [x, Ground.y(x, z), z], 34, 2.0, 70); const n = A.length / 4, gl = M.gl; [A, Bb].forEach((d, i) => { gl.bindBuffer(gl.ARRAY_BUFFER, M.M.bolt.bs[i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(d)); }); return n; }
function orage(dt, r) { fl0 *= Math.exp(-dt * 7); S.flash = calm ? fl0 * .25 : fl0 * (.6 + .4 * Math.sin(S.t * 90)); if (r > 0 && S.t > nextF) { nextF = S.t + (.7 + rnd() * 3.4) / r; const f = V3.norm([S.fw[0], 0, S.fw[2]]), s = (rnd() - .5) * 1.1, D = S.inS > .5 ? 260 + rnd() * 700 : 1500 + rnd() * 900; const x = S.pos[0] + (f[0] - f[2] * s) * D, z = S.pos[2] + (f[2] + f[0] * s) * D; S.flP = [S.inS > .5 ? x : Math.min(x, S.front - 160), 380 + rnd() * 500, z]; fl0 = .7 + rnd() * .5; S.bolt = S.inS < .5 && rnd() < .75 ? bolt(S.flP) : 0; snd.tonnerre(tete(S.flP), S.inS > .5 ? 1 : .75); } }
/* ---- exploration ---- */
const amont = () => V3.dot(bal.vue ? bal.vue.p : bal.p, [M.w[0], 0, M.w[1]]);
function explore(dt) {
  if (cyc) { uh = (uh + dt * .10) % 24; $('hr').value = uh; lab(); }
  Object.assign(S, { fov: innerWidth < innerHeight ? 74 : bal.mode === 'pied' ? 64 : 60, hour: uh, dust: ud, ap: 0, vt: null, car: !geo, vis: null, glint: 1 });
  if (stm.on) stm.t += dt; else if (stm.t > 0) stm.t = stm.t < 150 ? stm.t + dt * 3 : 0; const st = stm.t; S.storm = st > 0 ? ss(0, 3, st) * (1 - ss(115, 150, st)) : 0; const cx = amont(); if (st > 0 && st < dt * 2) stm.x0 = cx; S.front = (stm.x0 || 0) - 3400 + st * 68; S.inS = S.storm * ss(-60, 320, S.front - cx); S.wind = uw + S.storm * lerp(.4, 1.2, S.inS); S.ev = lerp(1, 1.5, S.inS); if (st > 150) { stm.on = false; stm.t = 0; $('st').setAttribute('aria-pressed', false); }
  bal.maj(dt); if (bal.saut) { bal.saut = false; M.prev = null; } orage(dt, S.storm * (S.inS > .5 ? 1 : .55));
}
/* ---- son : ce que l'oreille reçoit, dans le repère de la tête ---- */
const tete = p => { const f = V3.norm(S.fw), r = V3.norm([-f[2], 0, f[0]]), u = V3.cross(r, f), v = V3.sub(p, S.pos); return [V3.dot(v, r), V3.dot(v, u), -V3.dot(v, f)]; };
function son() {
  if (!snd.pret) return; const g = Ground.y(S.pos[0], S.pos[2]), h = Math.max(.2, S.pos[1] - g), ex = mode === 'explore', w = [M.w[0], 0, M.w[1]], U = S.wind * 55 / 3.6, prof = clamp(Math.log(h / .002) / Math.log(10 / .002), .5, 1.3), air = V3.sub(V3.mul(w, U * prof), ex ? bal.vm : [0, 0, 0]);
  const T = S.pos, a = tete(V3.add(T, air)), front = S.front - V3.dot(S.pos, w), par = (l, f) => l.map(f).sort((a, b) => a.d - b.d);
  snd.tick({ mode, bal: ex ? bal.mode : mode, vent: U, air: a, abri: ex ? bal.abri : 0, h, nuit: M.E ? M.E.night : 0, fondu: S.fade, geo, glisse: !ex ? 0 : bal.mode === 'pied' ? bal.glisse : bal.mode === 'bord' ? 1.7 * ss(.30, .52, bal.pique) * Math.min(1, bal.vitC) : 0, vif: ex ? V3.len(bal.v) : 0,
    harpes: par(HARPS, ([x, z, s], i) => { const y = Ground.y(x, z), p = [x, clamp(S.pos[1], y + 30 * s, y + 230 * s), z], v = tete(p); return { i, s, v, d: Math.hypot(...v) }; }),
    voiles: par(VEILS, (e, i) => { const v = tete(veilAt(i, S.vt ?? S.t).p); return { i, R: e.R, v, d: Math.max(1, Math.hypot(...v) - e.R) }; }),
    esquifs: S.car ? par([0, 1, 2, 3, 4, 5, 6], i => { const k = skiffAt(i, S.ct), v = tete([k.x, Ground.y(k.x, k.z) + 2, k.z]); return { i, v, d: Math.hypot(...v), dir: Math.cos(k.yaw) }; }) : [], allure: ex ? bal.vitC : 1,
    mur: { k: S.storm, d: front, v: tete(V3.add(S.pos, V3.mul(w, Math.min(-200, front)))), dedans: S.inS } });
}
/* ---- boucle ---- */
let prev = 0, n = 0, geoT = 0, chrono, regul, past;
function avance(dt) {
  S.t += dt; S.np = 0; S.moi = null;
  if (mode === 'film') { ft += dt; if (ft >= FILM.len) return stop(); const r = FILM.at(S, ft); if (r.i !== cut) { cut = r.i; M.prev = null; fl0 = 0; S.bolt = 0; nextF = S.t + .8; cap(r.s.n); } S.bar = innerWidth > innerHeight ? Math.max(0, .5 - innerWidth / innerHeight / 2.39 / 2) : 0; orage(dt, S.orage); $('fp').style.width = ft / FILM.len * 100 + '%'; }
  else if (mode === 'explore') { S.bar = 0; explore(dt); if (geo) { M.step(coarse ? 1 : 2); geoT += dt; if (geoT > 1) { geoT = 0; M.sync(); } } if (n % 12 === 0) hud(); }
  else { FILM.at(S, 26 + (S.t * .55) % 1e9 % 9.5); S.fade = 1; S.bar = 0; S.hour = 7.6 + .25 * Math.sin(S.t * .012); accueil(); }
}
function frame(now) { const brut = Math.min((now - prev) / 1000, .5), dt = Math.min(brut, .05); prev = now; if (window.__test) return; requestAnimationFrame(frame); if (document.hidden) return; chrono.debut(); vol.maj(dt); avance(dt); size(); M.draw(S); chrono.fin(brut * 1000); if (n++ % 2 === 0) son(); past.maj(now); regul.pas(v => { q = v; size(); }); }
function accueil() { S.car = true; S.ct = 70 + S.t * .6; S.vt = 200 + S.t * .6; const x = -190 + 14 * Math.sin(S.t * .05), z = -205; S.pos = [x, Math.max(Ground.y(x, z) + 5, 44), z]; S.fw = [118 + 6 * Math.sin(S.t * .04), 74, -290]; S.fov = innerWidth < innerHeight ? 88 : 66; S.roll = 0; S.ap = 0; S.storm = 0; S.inS = 0; S.ev = 1; }
const cap = s => { const c = $('cap'); c.classList.remove('on'); if (s) setTimeout(() => { c.textContent = s; c.classList.add('on'); setTimeout(() => c.classList.remove('on'), 4600); }, 700); };
const setMode = m => { mode = m; B.dataset.m = m; cut = -1; M.prev = null; cap(''); S.flash = fl0 = 0; m === 'explore' ? vol.decoller() : vol.poser(); };
function play() { snd.start(); ft = 0; setMode('film'); } function stop() { uh = 7.4; roam(); } function roam() { snd.start(); bal.debut(); setMode('explore'); sync(); }
/* une image de chaque ambiance pendant la barre de chargement : les pilotes ne compilent vraiment qu'au premier dessin */
async function chauffer(tick) { const gl = M.gl, q0 = q, L = [38, 72, 84, 110]; q = .16; size(); for (const [i, t] of L.entries()) { FILM.at(S, t); S.fade = 1; S.t = t; if (t === 72) { S.flash = .5; S.flP = [-1500, 600, -200]; S.bolt = bolt(S.flP); } S.moi = [0, 0, 0, 0]; M.draw(S); const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let k = 0; k < 4000; k++) { const s = gl.clientWaitSync(f, 0, 0); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED || s === gl.WAIT_FAILED) break; await new Promise(r => setTimeout(r, 6)); } gl.deleteSync(f); tick((i + 1) / L.length); } q = q0; Object.assign(S, { t: 0, flash: 0, bolt: 0, moi: null }); M.prev = null; size(); }
/* ---- commandes ---- */
const hh = h => { const m = Math.round(h * 60) % 1440; return (m / 60 | 0) + ' h ' + String(m % 60).padStart(2, '0'); };
function sync() { $('hr').value = uh; $('wd').value = uw; $('du').value = ud; $('di').value = angle; lab(); vues(); hud(); } function lab() { $('hrv').textContent = hh(uh); $('wdv').textContent = Math.round(uw * 55) + ' km/h'; $('duv').textContent = ud < .7 ? 'limpide' : ud < 1.4 ? 'claire' : ud < 2.6 ? 'chargée' : 'opaque'; $('div').textContent = angle + '°'; }
function hud() { $('al').textContent = geo ? 'Les dunes migrent sous vos yeux' : bal.etat(); }
function vues() { document.querySelectorAll('#seg button').forEach(b => { const o = b.dataset.v === bal.mode; b.setAttribute('aria-pressed', o); }); $('sv').hidden = bal.mode !== 'bord' && bal.mode !== 'voiles'; $('sv').textContent = bal.mode === 'bord' ? 'Autre esquif' : 'Autre voile'; $('sgb').disabled = geo; }
function aller(m, suivant) { if (geo && m === 'bord') return; bal.entrer(m, suivant); vues(); hud(); vol.montrer(6000); }
$('hr').oninput = e => { uh = +e.target.value; lab(); }; $('wd').oninput = e => { uw = +e.target.value; lab(); }; $('du').oninput = e => { ud = +e.target.value; lab(); }; $('di').oninput = e => { angle = +e.target.value; lab(); }; $('di').onchange = () => { const a = angle * Math.PI / 180; M.wind([Math.cos(a), Math.sin(a)]); };
document.querySelectorAll('#seg button').forEach(b => b.onclick = () => { b.blur(); aller(b.dataset.v); }); $('sv').onclick = () => { $('sv').blur(); aller(bal.mode, true); };
$('st').onclick = () => { stm.on = !stm.on; if (stm.on) stm.t = 1e-3, stm.x0 = amont(); $('st').setAttribute('aria-pressed', stm.on); }; $('ge').onclick = () => { geo = !geo; $('ge').setAttribute('aria-pressed', geo); if (geo && bal.mode === 'bord') aller('ciel'); if (!geo) M.sync(); vues(); hud(); }; $('jo').onclick = () => { cyc = !cyc; $('jo').setAttribute('aria-pressed', cyc); };
$('ul').onclick = () => { ultra = !ultra; regul.bloque = ultra; if (ultra) { q = regul.q = 1; size(); } $('ul').setAttribute('aria-pressed', ultra); };
$('film').onclick = play; $('film2').onclick = play; $('roam').onclick = roam; $('skip').onclick = stop; const mu = () => { const m = snd.on; snd.mute(m); document.querySelectorAll('.snd').forEach(x => { x.setAttribute('aria-pressed', m); x.textContent = m ? 'Son coupé' : 'Son'; }); }; document.querySelectorAll('.snd').forEach(b => b.onclick = mu); const fs = () => { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); p && p.catch && p.catch(() => { }); }; document.querySelectorAll('.fs').forEach(b => { b.onclick = fs; if (!document.fullscreenEnabled) b.hidden = true; });
document.querySelectorAll('.inf').forEach(b => b.onclick = () => dl.showModal()); $('cl').onclick = () => dl.close(); dl.onclick = e => { if (e.target === dl) dl.close(); }; $('tg').onclick = () => { const o = B.classList.toggle('plie'); $('tg').textContent = o ? 'Réglages' : 'Masquer'; };
cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); vol.bas(e); }; cv.onpointermove = e => { vol.bouge(e); }; cv.onpointerup = cv.onpointercancel = e => { vol.haut(e); };
addEventListener('keydown', e => { if (e.target.closest('input,dialog') || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'KeyH') B.classList.toggle('nu'); if (e.code === 'Escape' && mode === 'film') stop(); const i = /^Digit([1-4])$/.exec(e.code); if (i && mode === 'explore' && !e.repeat) { const m = Balade.MODES[i[1] - 1]; aller(m, m === bal.mode); } });
document.addEventListener('visibilitychange', () => snd.veille(document.hidden));
if (M) M.load(k => { $('pb').style.width = k * 84 + '%'; }).then(() => chauffer(k => { $('pb').style.width = 84 + k * 16 + '%'; })).then(() => {
  chrono = new Gpu.Chrono(M.gl); regul = new Gpu.Regul(chrono, { q, min: [.28, .36, .5][PAL], budget: [26, 19, 11.5][PAL] }); past = Gpu.pastille(chrono, () => q);
  B.classList.add('pret'); if (!M.sim) $('ge').hidden = true; sync(); size(); if (coarse) { B.classList.add('plie'); $('tg').textContent = 'Réglages'; }
  window.__erg = { M, S, bal, vol, chrono, regul, Ground, FILM, snd, play, roam, stop, bolt, avance, son, tete, aller, stm, get q() { return q; }, set q(v) { q = regul.q = v; size(); }, get mode() { return mode; }, get ft() { return ft; }, set ft(v) { ft = v; }, regle(o) { if ('uh' in o) uh = o.uh; if ('uw' in o) uw = o.uw; if ('ud' in o) ud = o.ud; if ('geo' in o) geo = o.geo; sync(); }, draw: (n = 1) => { for (let i = 0; i < n; i++) M.draw(S, i ? Math.min(.95, i / (i + 1)) : 0); }, reset() { M.prev = null; }, accueil };
  requestAnimationFrame(t => { prev = t; frame(t); });
}).catch(fail);
}
