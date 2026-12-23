'use strict';
/* Le son de la Lanterne. Sans air, rien ne vole jusqu'à l'oreille : on écoute par le sol, par la combinaison et par la radio.
   anneaux   trois cercles de cuivre aux notes que leur donne la mécanique (flexion d'un anneau : n(n²-1)/√(n²+1) · √(E/ρ) · h/√12 / 2πR²).
             Les billes de leurs paliers les frappent une par une, de plus en plus vite
   cœur      la lumière enfermée : le chant d'un lac gelé, enregistré à Yellowstone et très ralenti. Il monte quand le trou noir s'emballe
   lances    une fumerolle soufflée dans un tube fermé d'un côté, qui ne garde que ses harmoniques impairs
   compteur  un compteur Geiger : des clics au hasard, dont le nombre suit la puissance du trou noir. Ils se serrent, puis se fondent en rugissement ;
             sous l'éclat le tube sature et se tait, comme les vrais
   radio     la planète géante : chaque éclair de ses orages, étiré par le plasma, siffle en descendant, t = D/√f
   onde      l'explosion arrive par la roche : ondes P, ondes S, puis la longue traîne des séismes lunaires, qui enfle avant de mourir */
window.SonLanterne = class {
  constructor() { this.o = new Onde({ noms: ['canon', 'lac', 'fumerolle', 'rugissement', 'souffle', 'roulement', 'tonnerre-2', 'tonnerre-4', 'tonnerre-6', 'bois', 'claquement'] }); this.on = true; this.lances = []; }
  /* à appeler dans un geste */
  start() { if (!this.on || !this.o.ouvrir() || this.bati) return; this.batir(); }
  mute(m) { this.on = !m; if (m) this.o.muet(true); else this.start(); }
  veille(h) { if (this.on) this.o.veille(h); }

  batir() {
    const o = this.o, sr = o.ctx.sampleRate, tel = o.tel; this.bati = true;
    this.traine = o.lieu({ rt: tel ? [7, 6, 4.5, 2.6, 1.2, .5] : [15, 13, 9, 5, 2, .7], pre: .05, montee: .9 }, o.entree, .8);
    // le sol : plus on en est près, plus il transmet d'aigus
    this.sol = o.g(1); this.roche = o.filtre('lowpass', 700, .5); o.fil(this.sol, this.roche, o.entree); o.fil(this.roche, o.g(.22), this.traine.e);
    // la machine : sa direction, et un filtre qui se ferme avec la distance
    this.mach = o.g(0); this.fm = o.filtre('lowpass', 2000, .5); this.lieu = o.espace(); o.fil(this.mach, this.fm, this.lieu.n, o.entree); o.fil(this.fm, o.g(.10), this.traine.e);
    const c = Math.sqrt(120e9 / 8900); this.anneaux = [[2.18, .11], [2.42, .11], [2.68, .12]].map(([R, h]) => { const k = c * h / Math.sqrt(12) / (2 * Math.PI * R * R), l = []; for (let n = 4; n < (tel ? 9 : 12); n++) l.push([k * n * (n * n - 1) / Math.sqrt(n * n + 1), 70 + 26 * n, 1 / (n - 2.4)]); return { ...o.modes(l, this.mach), ph: Math.random() }; });
    this.tac = this.trait(.0035, (t, d) => Math.sin(Math.PI * t / d) * (.85 + .3 * Math.random()));
    this.roule = o.g(1); this.anneaux.forEach(a => this.roule.connect(a.e)); this.palier = o.boucle('roulement', { dest: this.roule, vitesse: 1.3 });
    this.fc = o.filtre('lowpass', 500, .8); this.chant = o.boucle('lac', { dest: this.fc, vitesse: .26 }); o.fil(this.fc, this.mach); this.libre = o.g(0); o.fil(this.fc, this.libre, o.entree); o.fil(this.libre, o.g(.5), this.traine.e);
    const f0 = 1100 / (4 * 2.9), tube = o.modes([1, 3, 5, 7, 9].map((k, i) => [f0 * k, 9 + k, [1, .8, .55, .35, .2][i]]), this.mach); this.jet = o.boucle('fumerolle', { dest: tube.e, vitesse: .8 }); o.fil(this.jet.n, o.g(.55), this.mach);
    // compteur : clics isolés, puis boucles de plus en plus serrées, puis bruit pur (la limite d'une pluie de clics)
    this.clic = this.trait(.009, t => (Math.exp(-t / .0007) * Math.sin(2 * Math.PI * 2450 * t) + .5 * Math.exp(-t / .0022) * Math.sin(2 * Math.PI * 880 * t)) * .9); this.cpt = o.g(1); const lc = o.espace(-.35, -.25, -1); this.fg = o.filtre('lowpass', 5200, .5); o.fil(this.cpt, this.fg, lc.n, o.entree);
    this.pluies = [40, 160, 640].map(r => o.boucle(this.averse(r, 6), { dest: this.cpt })); { const a = o.filtre('bandpass', 2300, .9), b = o.boucle(o.bruit('blanc'), { dest: a }); o.fil(a, o.g(1.5), this.cpt); this.pluies.push(b); }
    this.fr = o.filtre('lowpass', 900, .6); this.rug = o.boucle('rugissement', { dest: this.fr, vitesse: .5 }); o.fil(this.fr, o.entree); this.gronde = o.boucle('roulement', { dest: this.sol, vitesse: .62 });
    // radio : une bande étroite, un souffle, des sifflements
    this.radio = o.g(0); const h1 = o.filtre('highpass', 330, .7), l1 = o.filtre('lowpass', 3600, .7); o.fil(this.radio, h1, l1, o.entree); o.fil(l1, o.g(.35), this.traine.e); const fs = o.filtre('bandpass', 900, .5); this.souf = o.boucle(o.bruit('rose'), { dest: fs, gain: .16 }); o.fil(fs, this.radio); this.sc = Onde.scintille([.2, 1.2, 7], .5); this.sif = []; [44, 66, 98].forEach((D, i) => setTimeout(() => this.sif.push(this.siffleur(D)), window.__onde ? 0 : 60 * i)); this.choeur = null; setTimeout(() => { this.choeur = this.aube(); }, window.__onde ? 0 : 240);
    // propulseurs de la combinaison, en vol libre
    const fp = o.filtre('bandpass', 1250, .55); this.gaz = o.boucle('souffle', { dest: fp, vitesse: 1.25 }); this.lg = o.espace(0, -.4, .9); o.fil(fp, this.lg.n, o.entree);
  }
  trait(d, f) { const o = this.o, sr = o.ctx.sampleRate, n = Math.ceil(d * sr), b = o.ctx.createBuffer(1, n, sr), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = f(i / sr, d); return b; }
  /* r clics par seconde, aux instants d'une loi de Poisson, d'amplitudes très inégales */
  averse(r, s) { const o = this.o, b = o.vide(s, 2), k = this.clic.getChannelData(0), n = b.length, m = r * s; let e = 0; for (let j = 0; j < m; j++) { const i0 = Math.random() * n | 0, a = -Math.log(1 - Math.random()), p = Math.random(); for (let v = 0; v < 2; v++) { const d = b.getChannelData(v), g = a * Math.sqrt(v ? p : 1 - p); for (let i = 0; i < k.length; i++) d[(i0 + i) % n] += k[i] * g; } } for (let v = 0; v < 2; v++) { const d = b.getChannelData(v); for (let i = 0; i < n; i++) e += d[i] * d[i]; } const q = .10 / Math.sqrt(e / n / 2); for (let v = 0; v < 2; v++) { const d = b.getChannelData(v); for (let i = 0; i < n; i++) d[i] *= q; } return b; }
  /* un éclair vu par la radio : toutes les fréquences partent ensemble, les aiguës arrivent d'abord. Quelques chemins voisins le brouillent */
  siffleur(D) { const sr = 22050, t0 = D / Math.sqrt(6200), t1 = D / Math.sqrt(430), n = Math.ceil((t1 - t0) * sr), b = this.o.ctx.createBuffer(2, n, sr), s = (a, z, x) => { x = Math.min(1, Math.max(0, (x - a) / (z - a))); return x * x * (3 - 2 * x); }; for (let v = 0; v < 2; v++) { const d = b.getChannelData(v); let m = 0; for (let k = 0; k < 7; k++) { const E = D * (1 + .014 * Onde.normal()), ph = Math.random() * 6.283, g = .5 + Math.random(); for (let i = 0; i < n; i++) { const t = t0 + i / sr, f = (E / t) ** 2; d[i] += g * s(6400, 3800, f) * s(420, 900, f) * (1200 / (f + 700)) ** .4 * Math.sin(ph - 2 * Math.PI * E * E / t); } } for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] *= .5 / m; } return b; }
  /* le chœur de l'aube : des électrons piégés pépient en montant */
  aube() { const sr = 22050, n = sr * 3.4 | 0, b = this.o.ctx.createBuffer(2, n, sr); for (let j = 0; j < 22; j++) { const l = .10 + .24 * Math.random(), t0 = Math.random() * 3, f0 = 700 + 700 * Math.random(), f1 = f0 * (1.35 + .7 * Math.random()), p = Math.random(), g = .05 + .13 * Math.random(); let ph = 0; for (let i = 0; i < l * sr; i++) { const u = i / (l * sr), k = (t0 * sr | 0) + i; if (k >= n) break; ph += 6.283 * (f0 + (f1 - f0) * u ** 1.6) / sr; const x = g * Math.sin(Math.PI * u) ** 2 * Math.sin(ph); b.getChannelData(0)[k] += x * Math.sqrt(1 - p); b.getChannelData(1)[k] += x * Math.sqrt(p); } } return b; }

  /* ---------- instants ---------- */
  joue(n, p) { const g = this.o.coup(n, p); if (g) { this.lances.push(g); if (this.lances.length > 40) this.lances.shift(); } return g; }
  frappe(i, g) { const a = this.anneaux[i]; this.o.coup(this.tac, { dest: a.e, gain: g, vitesse: .75 + .5 * Math.random(), quand: this.o.t + Math.random() * .025 }); }
  evt(n, k = 1) {
    if (!this.on || !this.bati) return; const o = this.o, t = o.t, al = (a, b) => a + (b - a) * Math.random();
    if (n === 'pulse') { o.coup('canon', { dest: this.mach, vitesse: .40, gain: .36 * k, de: .01, duree: 1.3, chute: .8 }); for (let i = 0; i < 3; i++) this.frappe(i, 2.4 * k); }
    // douze pétales se déverrouillent l'un après l'autre, puis le sol encaisse la lumière
    if (n === 'ouvre') { for (let j = 0; j < 12; j++) o.coup('bois', { dest: this.fm, vitesse: al(.42, .8), gain: al(.5, 1.1), de: .5 * (Math.random() * 13 | 0), duree: .5, chute: .3, quand: t + j * .028 + al(0, .012) }); for (let i = 0; i < 3; i++) this.frappe(i, 15); this.joue('canon', { dest: this.mach, vitesse: .34, gain: 2.2, duree: 2.2, chute: 1.2 }); this.joue('tonnerre-4', { dest: this.sol, vitesse: .5, gain: 1.5, attaque: .5, duree: 7, chute: 5, de: 1 }); }
    if (n === 'vapo') { for (let j = 0; j < 16; j++) o.coup('bois', { dest: this.sol, vitesse: al(.3, 1), gain: al(.5, 1.4), de: .5 * (Math.random() * 13 | 0), duree: .5, chute: .3, quand: t + al(0, .35) }); this.joue('claquement', { dest: this.sol, vitesse: .28, gain: 1.4 }); }
    // l'éclat : une impulsion dans les écouteurs, puis plus rien
    if (n === 'eclair') { const h = o.filtre('highpass', 700, .7); h.connect(o.entree); o.coup('claquement', { dest: h, vitesse: 1.3, gain: .7, duree: .055, chute: .03 }); this.lam = 0; o.va(this.traine.s.gain, 0, .012); }
    if (n === 'boum') {
      o.va(this.traine.s.gain, .8, .03);
      const s = o.g(1), l = o.filtre('lowpass', 2600, .5); o.fil(s, l, o.entree); o.fil(l, o.g(.42), this.traine.e); l.frequency.setTargetAtTime(420, t + .25, .9);
      this.joue('canon', { dest: s, vitesse: .82, gain: 1.7 }); this.joue('claquement', { dest: s, vitesse: .34, gain: .9, duree: 2.2, chute: 1.6 }); this.joue('tonnerre-2', { dest: s, vitesse: .8, gain: 1.2, de: .55, duree: 8, chute: 6 });
      this.joue('canon', { dest: s, vitesse: .30, gain: 2.6, quand: t + .72 }); this.joue('tonnerre-6', { dest: s, vitesse: .42, gain: 1.7, de: .5, quand: t + .72, attaque: .1, duree: 12, chute: 9 });
      this.joue('tonnerre-4', { dest: s, vitesse: .30, gain: 1.0, quand: t + 2.1, attaque: 1.6, duree: 17, chute: 13 });
      // le sol se dérobe : une note qui plonge sous l'audible
      const x = o.oscille(54, 'sine', s, 0); x.o.frequency.setValueAtTime(58, t); x.o.frequency.exponentialRampToValueAtTime(23, t + 3.2); x.n.gain.setValueAtTime(0, t); x.n.gain.linearRampToValueAtTime(.62, t + .03); x.n.gain.setTargetAtTime(0, t + .25, 1.5); x.o.stop(t + 11); this.lances.push(x.n);
    }
  }
  /* saut dans la chronologie : on coupe ce qui était lancé */
  stop() { if (!this.bati) return; const o = this.o; for (const g of this.lances) { g.gain.cancelScheduledValues(o.t); g.gain.setTargetAtTime(0, o.t, .05); } this.lances = []; o.va(this.traine.s.gain, 0, .04); this.reprise = o.t + .5; this.sp = null; this.lam = 0; }

  /* E : état de la séquence ; d : distance à la machine ; dir : sa direction vue de la caméra ; h : hauteur au-dessus du sol ; dep : commandes de vol */
  tick({ E, d, dir, h, vol, dep, play }) {
    if (!this.on || !this.bati) return; const o = this.o, dt = o.cadence(); if (!dt) return; const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, y = E.y, muet = y > 0 && y < 1.1 ? 0 : 1, vit = muet ? .1 : .003, dev = E.dev ? 1 : 0, pr = 1 / (1 + d / 16), lg = E.lib ? Math.log2(Math.max(1, E.chaud)) : 0, tenu = E.lib && !play ? .4 : 1;
    if (this.reprise && o.t > this.reprise) { this.reprise = 0; o.va(this.traine.s.gain, .8, .6); }
    // machine
    o.va(this.mach.gain, dev * muet * (.12 + 1.15 * pr), dev ? .1 : .02); o.va(this.fm.frequency, 320 + 7500 * pr * pr, .15); if (dir) this.lieu.place(...dir);
    if (dev && this.sp != null) { const v = E.spin - this.sp; if (Math.abs(v) < .4) this.anneaux.forEach((a, i) => { const p = a.ph; a.ph += Math.abs(v) * [1, 1.31, .77][i] * 26 / 6.283; if (Math.floor(a.ph) !== Math.floor(p)) this.frappe(i, (.8 + 1.4 * Math.random()) * (1 - .55 * E.vit)); }); this.palier.niveau(Math.min(.11, Math.abs(v) / dt * .20), .2); } else this.palier.niveau(0, .1); this.sp = E.spin;
    this.jet.niveau(dev * E.inj * .34, .05); this.jet.vitesse(.7 + .5 * E.inj, .1); this.chant.niveau(muet * (dev || E.lib ? .10 + .34 * E.core + .62 * lg : 0), vit); this.chant.vitesse(E.lib ? .56 * E.chaud ** .62 : .26 + .30 * E.core, .06); o.va(this.fc.frequency, 380 + 900 * E.core + 1500 * lg, .1); o.va(this.libre.gain, E.lib ? tenu * .55 * ss(.6, 1.6, E.x) : 0, .08);
    // compteur
    const but = y > 0 ? (y > 2.6 ? 34 * (y - 1.6) ** -1.2 : 0) : E.lib ? 46 * E.chaud ** 2 * ss(-.1, .5, E.x) + 6 : 4 * (.35 + 2.4 * E.core) * (.3 + 3.4 * pr * pr); this.lam = muet ? (this.lam || 0) + (but - (this.lam || 0)) * (1 - Math.exp(-dt / .07)) : 0; const L = this.lam, u = Math.log(Math.max(L, 1e-3) / 40) / Math.log(4), nv = tenu * Math.min(1.35, .42 * (Math.max(L, 40) / 40) ** .24);
    this.pluies.forEach((p, k) => { const w = L < 34 ? 0 : Math.max(0, Math.min(1, k === 3 ? u - 2 : k === 0 ? 1 - u : 1 - Math.abs(u - k))); p.niveau(Math.sqrt(w) * nv, muet ? .05 : .003); });
    if (L > .02 && L < 34) for (let k = 0, n = 0; k < 6; k++) if (Math.random() < L * dt / 6) o.coup(this.clic, { dest: this.cpt, gain: tenu * Math.min(1.2, .20 - .22 * Math.log(1 - Math.random())), quand: o.t + .01 + Math.random() * dt, vitesse: .96 + .08 * Math.random() });
    this.rug.niveau(muet * tenu * E.lib * ss(.1, 2.4, lg) * 1.35, vit); this.rug.vitesse(.42 + .42 * lg, .08); o.va(this.fr.frequency, 300 + 1500 * lg * lg, .08);
    // sol : la lumière qui l'écrase, puis l'ébranlement
    o.va(this.roche.frequency, y > 0 ? 420 : 240 + 1500 / (1 + h / 5), .3); this.gronde.niveau(muet * tenu * (y > 0 ? .55 * Math.exp(-(y - 1.1) / 7) + .035 : E.lib ? .14 + .50 * lg : .02 + .05 * E.core), y > 0 ? .4 : vit); if (y > 6 && Onde.tire(2.6 * ss(6, 11, y) * (1 - .55 * ss(20, 34, y)), dt)) { const g = Math.random() ** 2; o.coup(Math.random() < .5 ? 'canon' : 'tonnerre-6', { dest: this.sol, vitesse: .3 + .5 * Math.random(), gain: .05 + .55 * g, de: Math.random() * .05, duree: 1.2 + g, chute: .9, attaque: .01 }); }
    // radio : coupée par l'éclat, puis très agitée
    const r = y > 0 ? ss(2.8, 6, y) : 1; o.va(this.radio.gain, muet * r * (.80 - .4 * E.vit * dev) * (E.lib ? Math.max(.12, 1 - lg * .5) : 1), y > 0 && y < 1.2 ? .003 : .3); this.souf.niveau(.15 * this.sc(dt), .1);
    if (r > .1 && muet && this.sif.length && Onde.tire(y > 0 ? .16 + 1.3 * Math.exp(-(y - 3) / 5) : .13, dt)) o.coup(this.sif[Math.random() * this.sif.length | 0], { dest: this.radio, gain: .10 + .32 * Math.random() ** 2, vitesse: .8 + .5 * Math.random() }); if (this.choeur && r > .5 && Onde.tire(y > 0 ? .10 : .045, dt)) o.coup(this.choeur, { dest: this.radio, gain: .25 + .3 * Math.random(), vitesse: .85 + .4 * Math.random(), chute: .3 });
    // propulseurs : un souffle bref dans la combinaison, du côté opposé au mouvement
    const p = vol && dep ? Math.min(1, Math.hypot(...dep)) : 0; this.gaz.niveau(p * .30, p ? .03 : .09); if (p) this.lg.place(-dep[0], -dep[1] - .2, dep[2] || .3); if ((p > .05) !== !!this.pousse) { this.pousse = p > .05; o.coup(this.tac, { gain: .10, vitesse: this.pousse ? 1 : .7 }); }
  }
};
