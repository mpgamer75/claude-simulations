'use strict';
/* Son de Point zéro. Aucun bruit pendant l'éclair : la détonation n'arrive qu'avec le front de choc.
   Elle superpose ce que l'on entend sur les prises de son d'époque : un claquement sec, un coup sourd, puis un long roulement.
   - onde de pression  calculée ici : le front puis des dizaines d'arrivées diffusées par l'air et le relief, comme pour le tonnerre
   - claquement, coup  vrais tirs de mousquet et de canon ralentis selon l'énergie
   - roulement, échos  vrais orages des Rocheuses, renvoyés par les montagnes du bassin ou de l'Arctique, presque pas en pleine mer
   - souffle           vent du choc, accalmie, puis vent de retour aspiré par la colonne
   Avant : grillons et engoulevent du désert, houle du lagon, ou vent arctique. */
function boomSamples(sr, site, prox = .5) {
  const W = site.W, k = W ** (1 / 3), T = Math.min(24, 7 + 3.4 * k ** .6), dur = T + 3, n = sr * dur | 0, L = new Float32Array(n), R = new Float32Array(n); let g = (W * 7 + site.hob) | 0; const rnd = () => { g = (Math.imul(g, 1664525) + 1013904223) >>> 0; return g / 4294967296; };
  const mer = site.surf === 1, N = 46 + Math.round(26 * Math.min(2, k / 12)), tp = Math.min(2.6, .16 * k ** .8);
  // chaque arrivée est un saut de pression suivi d'une détente (profil de Friedlander) ; plus elle vient tard, plus elle est émoussée
  for (let i = 0; i < N; i++) { const u = i / N, t0 = i ? .02 + T * .92 * u ** 1.75 * (.8 + .4 * rnd()) : 0, a = (i ? .30 * Math.exp(-3.1 * u) * Math.exp(.6 * (rnd() + rnd() - 1)) * (rnd() < .28 ? -1 : 1) * (mer ? .7 : 1) : 1), d = tp * (.35 + .9 * rnd()), fc = (i ? 1400 * Math.exp(-4 * u) + 45 : 900 + 9000 * prox * prox), pan = i ? rnd() * 2 - 1 : 0;
    for (let c = 0; c < 2; c++) { const o = c ? R : L, i0 = Math.round((t0 + (c ? 1 : -1) * pan * .0004 + .0004) * sr), m = Math.min(n - i0, d * 5 * sr | 0), al = 1 - Math.exp(-6.2832 * fc / sr), h = a * (1 + (c ? 1 : -1) * pan * .45); let y = 0, z = 0; for (let j = 0; j < m; j++) { const t = j / sr, p = (1 - t / d) * Math.exp(-1.6 * t / d); y += (p - y) * al; z += (y - z) * al; o[i0 + j] += z * h; } } }
  // l'infrason ne s'entend pas : on garde ce qui dépasse 16 Hz, puis on arrondit la fin
  for (const o of [L, R]) { let x1 = 0, y1 = 0, m = 0; const q = Math.exp(-6.2832 * 16 / sr); for (let i = 0; i < n; i++) { const x = o[i]; y1 = q * (y1 + x - x1); x1 = x; o[i] = y1 * Math.min(1, (n - i) / (sr * 3)); m = Math.max(m, Math.abs(o[i])); } for (let i = 0; i < n; i++) o[i] *= .95 / m; }
  return [L, R];
}
if (typeof window !== 'undefined') window.Sound = class {
  constructor() { this.o = new Onde({ noms: ['claquement', 'canon', 'roulement', 'rugissement', 'tonnerre-1', 'tonnerre-2', 'tonnerre-3', 'vent-plaine'] }); this.on = true; this.bufs = {}; this.site = { surf: 0, W: 25 }; this.av = 0; }
  get ctx() { return this.o.ctx; }
  start() { const neuf = !this.o.ctx; if (!this.o.ouvrir()) return; if (!this.on) this.o.muet(true); if (neuf) { this.batir(); this.ambiance(this.site); if (this.onready) this.onready(this.o.ctx.sampleRate); } }
  recevoir(site, b) { if (!this.ctx) return; const q = this.ctx.createBuffer(2, b[0].length, this.ctx.sampleRate); q.getChannelData(0).set(b[0]); q.getChannelData(1).set(b[1]); this.bufs = { [site]: q }; }
  batir() {
    const o = this.o; this.amb = o.g(0); this.fa = o.filtre('lowpass', 20000, .3); o.fil(this.amb, this.fa, o.entree); this.nuit = o.g(1); this.nuit.connect(this.amb); this.lits = {};
    // vent de choc et colonne : boucles muettes, réglées par boom()
    this.fv = o.filtre('lowpass', 500, .4); this.souffle = o.boucle('vent-plaine', { dest: this.fv, vitesse: 1.25 }); this.fv.connect(o.entree); this.fc = o.filtre('lowpass', 240, .6); this.colonne = o.boucle('rugissement', { dest: this.fc, vitesse: .24 }); this.fc.connect(o.entree);
    // haut-parleur de campagne : bande étroite, un peu saturé, avec l'écho du terrain
    const e = this.radio = o.g(1), hp = o.filtre('highpass', 480, .8), lp = o.filtre('lowpass', 2700, .9), sat = o.forme(x => Math.tanh(2.2 * x) * .8), d = o.retard(.31), gd = o.g(.22), v = this.gRadio = o.g(.5); o.fil(e, hp, lp, sat, v, o.entree); o.fil(sat, d, gd, v); const f = o.filtre('bandpass', 1500, .5); this.friture = o.boucle(o.bruit('rose'), { dest: f }); f.connect(e);
    // compteur Geiger : une impulsion très brève dans un petit écouteur
    const b = this.tic = o.vide(.02, 1), q = b.getChannelData(0), sr = b.sampleRate; for (let i = 0; i < q.length; i++) { const t = i / sr; q[i] = (Math.exp(-t * 900) * Math.sin(6.2832 * 3100 * t) + .5 * Math.exp(-t * 2600)) * Math.min(1, t * 9000); }
  }
  /* lit sonore du lieu : construit à la demande, fondu avec le précédent */
  ambiance(site) {
    this.site = site; const o = this.o; if (!o.ctx || !this.amb) return; const s = site.surf; for (const k in this.lits) o.va(this.lits[k].g.gain, +k === s ? 1 : 0, .8); if (this.lits[s]) return; const g = o.g(0), l = this.lits[s] = { g }; g.connect(this.amb); o.va(g.gain, 1, .6);
    if (s === 0) { l.vent = o.boucle('vent-plaine', { dest: g, vitesse: .8, gain: .20 }); const p = o.espace(-.7, -.1, -.6), gr = o.g(1); gr.connect(this.nuit); o.fil(p.n, gr); o.boucle('grillons', { dest: p.n, gain: .15 }); const p2 = o.espace(.8, -.1, .4); p2.n.connect(gr); o.boucle('grillons', { dest: p2.n, gain: .06, vitesse: .97 }); o.ajouter(['nuit']); }
    else if (s === 1) { const lp = o.filtre('lowpass', 3800, .4); lp.connect(g); l.mer = [o.boucle('mer', { dest: lp, gain: .34, vitesse: .72 }), o.boucle('mer', { dest: lp, gain: .20, vitesse: .47 })]; l.vent = o.boucle('vent-plaine', { dest: g, vitesse: .9, gain: .10 }); }
    else { l.vent = o.boucle('vent-toundra', { dest: g, vitesse: .9, gain: .55 }); l.sif = o.boucle('vent-siffle', { dest: g, vitesse: .8, gain: .16 }); }
  }
  /* ordres de la boucle : t (s), boum (le front est passé), joue, D (distance de la caméra), V (vitesse de vol) */
  tick({ t, boum, joue, V = 0 }) {
    const o = this.o, dt = o.cadence(); if (!dt || !this.amb) return; const s = this.site.surf, l = this.lits[s], ecl = t > 0; if (!boum && this.sourd) { this.sourd = 0; o.va(this.fa.frequency, 20000, .4); } if (!boum && t <= 0) this.apres = 0; if (boum && !this.apres) this.apres = o.t;
    o.va(this.amb.gain, joue || t <= 0 ? (boum ? .50 : .56) : .32, .5); o.va(this.nuit.gain, ecl ? 0 : 1, ecl ? .05 : 1.5); // à l'éclair, les grillons se taisent d'un coup
    if (l) { this.rafale ||= Onde.scintille([1.2, 4, 11], .5); const r = this.rafale(dt); if (l.vent) l.vent.niveau((s === 0 ? .20 : s === 1 ? .10 : .55) * r * (boum ? 1.8 : 1), .5); if (l.sif) l.sif.niveau(.16 * r * r, .8); }
    if (s === 0 && !ecl && joue && (this.av -= dt) < 0) { this.av = 7 + 9 * Math.random(); const p = o.espace(Math.random() * 2 - 1, .1, -.8 + Math.random()); p.n.connect(this.nuit); o.coup('nuit', { dest: p.n, gain: .16, duree: 5.2, chute: .4, attaque: .1 }); }
    if (this.friture) this.friture.niveau(joue && t < 0 ? .10 : 0, t < 0 ? .3 : .02);
    if (V > .01 || this.vVol) { this.vVol ||= (() => { const f = o.filtre('bandpass', 500, .5); f.connect(o.entree); return { b: o.boucle('vent-plaine', { dest: f, vitesse: 1.1 }), f }; })(); this.vVol.b.niveau(Math.min(.7, V * .7), .15); o.va(this.vVol.f.frequency, 260 + 1500 * V, .2); }
  }
  bip(f, d, g) { const o = this.o, x = o.ctx.createOscillator(), n = o.g(0), t = o.t; x.frequency.value = f; n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(g, t + .006); n.gain.setValueAtTime(g, t + d); n.gain.linearRampToValueAtTime(0, t + d + .012); x.connect(n); n.connect(this.radio); x.start(t); x.stop(t + d + .05); }
  beep(hi) { if (this.ctx) this.bip(1000, hi ? .05 : .13, .34); }
  /* impulsion électromagnétique : la radio claque, gémit et meurt */
  emp() { if (!this.ctx) return; const o = this.o, h = o.filtre('highpass', 900, .7); h.connect(this.radio); o.coup(o.bruit('blanc'), { dest: h, gain: 5, de: Math.random() * 5, duree: .5, chute: .47 }); const x = o.ctx.createOscillator(), n = o.g(.5), t = o.t; x.frequency.setValueAtTime(2600, t); x.frequency.exponentialRampToValueAtTime(320, t + .34); n.gain.setTargetAtTime(0, t + .05, .09); x.connect(n); n.connect(this.radio); x.start(t); x.stop(t + .6); }
  clic() { if (this.ctx) this.o.coup(this.tic, { gain: .05 + .05 * Math.random(), vitesse: .9 + .25 * Math.random() }); }
  /* onde guidée par le sol, plus rapide que l'air : un frisson sourd bien avant la détonation */
  sol(k) { if (!this.ctx) return; const o = this.o, f = o.filtre('lowpass', 75, .8); f.connect(o.entree); this.salves().push(o.coup('roulement', { dest: f, vitesse: .55, gain: .72 * k, de: .8, duree: 7, attaque: .5, chute: 4 })); }
  salves() { return this.enCours ||= []; }
  /* la détonation. k : violence à la caméra (0 à 1), D : distance (m), tp : durée de la poussée (s) */
  boom(site, k, { D = 2e4, tp = 1 } = {}) {
    const q = this.bufs[site]; if (!this.ctx) return; this.stopBoom(); const o = this.o, S = this.site, W3 = S.W ** (1 / 3), G = o.g(1), t = o.t + .005, clair = Math.min(15000, 900 + 13000 * k * k), p = (n, x) => { const g = o.coup(n, { dest: G, quand: t, ...x }); return g; }, loin = f => { const l = o.filtre('lowpass', f, .5); l.connect(G); return l; }; G.connect(o.entree); this.G = G; this.apres = t; this.sourd = 1;
    // l'oreille est assourdie par le choc : le reste du monde s'éloigne, puis revient à moitié
    { const f = this.fa.frequency; f.cancelScheduledValues(t); f.setTargetAtTime(300, t, .03); f.setTargetAtTime(1100, t + 9, 14); }
    if (q) p(q, { gain: .95 }); const r = W3 ** -.2, dir = o.espace(0, .05, -1); dir.n.connect(G); const cl = o.filtre('lowpass', clair, .4); cl.connect(dir.n);
    p('claquement', { dest: cl, vitesse: .98 * r, gain: .55 + .6 * k }); p('claquement', { dest: cl, vitesse: .55 * r, gain: .5 * k, quand: t + .035 }); p('canon', { vitesse: .72 * r, de: .06, gain: .95 }); p('canon', { vitesse: .40 * r, de: .06, gain: .8, quand: t + .02 });
    p('tonnerre-2', { dest: loin(1200 + 5000 * k), vitesse: .92 * r ** .7, de: .66, gain: 1.15, quand: t + .05 }); p('roulement', { vitesse: .70 * r ** .7, de: .85, gain: .95, quand: t + .25 }); p('tonnerre-1', { dest: loin(900 + 2500 * k), vitesse: .74 * r ** .7, de: .9, gain: .8, quand: t + .9 });
    // échos : [retard, gain, direction, coupe-haut]
    const ec = S.surf === 0 ? [[2.4, .62, [.9, .1, .3], 1500], [4.3, .50, [-1, .1, .5], 1100], [7.4, .40, [.4, .1, 1], 800], [11.6, .30, [-.6, .1, 1], 620]] : S.surf === 2 ? [[4.2, .50, [-1, .1, .2], 800], [8.1, .42, [1, .1, .6], 620], [13.5, .34, [.1, .1, 1], 480], [20, .24, [-.8, .1, .9], 400]] : [[5.5, .16, [.8, 0, .8], 500]];
    ec.forEach(([d, g, v, f], i) => { const s = o.espace(...v), l = o.filtre('lowpass', f * (.7 + .6 * k), .5); l.connect(s.n); s.n.connect(G); p(['tonnerre-3', 'tonnerre-2', 'tonnerre-1', 'tonnerre-3'][i % 4], { dest: l, quand: t + d, de: [1.15, .7, .95, 6][i % 4], vitesse: [.86, .7, .78, .62][i % 4] * r ** .5, gain: g * 1.3, attaque: .02 }); });
    // vent du choc pendant la poussée, accalmie, puis vent de retour vers la colonne
    const u = Math.min(9, Math.max(.9, tp * 1.4)), vg = this.souffle.n.gain, vf = this.fv.frequency, fort = Math.min(1, .25 + 1.1 * k); vg.cancelScheduledValues(t); vg.setTargetAtTime(1.25 * fort, t, .05); vg.setTargetAtTime(.12 * fort, t + u, u * .35); vg.setTargetAtTime(.62 * fort, t + u * 2.2, u * .6); vg.setTargetAtTime(0, t + u * 4.5, u * 1.6); vf.cancelScheduledValues(t); vf.setValueAtTime(700 + 3200 * k, t); vf.setTargetAtTime(420, t + u * .5, u * .5); vf.setTargetAtTime(950, t + u * 2.2, u * .6); this.souffle.vitesse(1.5, .1);
    const cg = this.colonne.n.gain; cg.cancelScheduledValues(t); cg.setTargetAtTime(.75 * (.4 + .6 * k), t + 2, 2.5); cg.setTargetAtTime(0, t + 14 + 2.2 * W3 ** .8, 12);
  }
  stopBoom() { if (!this.ctx) return; const o = this.o; if (this.G) { const g = this.G; o.va(g.gain, 0, .08); setTimeout(() => g.disconnect(), 700); this.G = null; } for (const g of this.salves()) g && o.va(g.gain, 0, .08); this.enCours = []; if (this.souffle) for (const b of [this.souffle, this.colonne]) { b.n.gain.cancelScheduledValues(o.t); b.niveau(0, .1); } this.apres = 0; }
  mute(m) { this.on = !m; this.o.muet(m); }
  veille(h) { this.o.veille(h); }
};
if (typeof module !== 'undefined') module.exports = { boomSamples };
