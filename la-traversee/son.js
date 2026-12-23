'use strict';
/* Le son de la traversée. Dans le vide rien ne se propage : on entend ce que la charpente conduit jusqu'à l'équipage,
   et ce que l'antenne de bord reçoit puis traduit, comme le font les instruments d'ondes radio des vraies sondes.
   cabine     ventilation : du bruit que les gaines font résonner
   moteurs    un évent de vapeur de Yellowstone ralenti près de trois fois, entendu à travers la structure
   coque      de vrais craquements de troncs ralentis deux à quatre fois ; ils font sonner les modes d'une longue poutre. Leur rythme suit les marées
   gorge      le chant du lac Yellowstone, trois voix ralenties. La hauteur suit l'ouverture, la place suit la direction du trou
   glace      des grains sur l'antenne, comme quand Cassini a croisé le plan des anneaux de Saturne
   ailleurs   bouillonnement de l'étoile, et des « chorus » : de petites notes montantes que les magnétosphères émettent vraiment
   ouverture  canon et tonnerre réels ralentis, puis un sifflement dispersé f = D²/t² et ses échos à 3 D et 5 D, comme ceux de la foudre entre deux hémisphères */
window.SonTraversee = class {
  constructor() { this.o = new Onde({ noms: ['rugissement', 'souffle', 'bois', 'lac', 'roulement', 'canon', 'tonnerre-2', 'fumerolle', 'vent-siffle'] }); this.on = true; this.ev = []; this.op = 0; this.sourd = 0; }
  precharger() { this.o.precharger(); }
  start() { if (!this.on || !this.o.ouvrir()) return; if (!this.cab) this.batir(); }
  mute(m) { this.on = !m; m ? this.o.muet(true) : this.start(); }
  veille(h) { if (this.on) this.o.veille(h); }
  stop() { if (!this.cab) return; for (const g of this.ev) this.o.va(g.gain, 0, .12); this.ev = []; this.sourd = 0; }
  batir() {
    const o = this.o, S = o.entree, vers = (n, g, d) => o.fil(n, o.g(g), d);
    this.loin = o.lieu({ rt: [8, 7.5, 6, 3.6, 1.8, .7], pre: .04, montee: .2 }, S, .5); this.tole = o.lieu({ rt: [1.6, 1.5, 1.2, .9, .6, .3], pre: .004, montee: .002, echos: [[.013, .5, 2200], [.027, .36, 1700], [.049, .25, 1200]] }, S, .5);
    this.bus = o.g(0); this.env = o.g(0); this.bus.connect(S); this.env.connect(this.loin.e); // tout ce qui se tait juste avant l'ouverture
    // à bord
    const gaine = o.modes([[57, 12, .7], [114, 20, .5], [171, 20, .2], [228, 24, .14], [402, 5, .1], [760, 3, .06]], this.bus); this.cab = o.boucle(o.bruit('rose', 9), { dest: gaine.e });
    this.vm = o.espace(); this.vm.n.connect(this.bus); this.lm = o.filtre('lowpass', 170, .8); const st = o.modes([[39, 9, .8], [63, 12, .7], [94, 14, .45], [149, 16, .28], [226, 18, .16]], this.vm.n); this.mot = o.boucle('rugissement', { dest: this.lm, vitesse: .36 }); o.fil(this.lm, this.vm.n); this.lm.connect(st.e);
    this.vc = o.espace(); this.vc.n.connect(this.bus); vers(this.vc.n, .7, this.tole.e); this.coque = o.modes([[61, 20, .5], [96, 26, .55], [143, 30, .5], [214, 30, .42], [322, 34, .3], [468, 30, .2], [702, 26, .1]], this.vc.n);
    this.fs = o.filtre('bandpass', 420, 5); this.servo = o.boucle('souffle', { dest: this.fs, vitesse: 1.5 }); this.fs.connect(this.vm.n); vers(this.fs, .5, this.tole.e);
    // la charge monte : deux bandes de bruit très étroites, à la quinte, qui grimpent quatre octaves
    this.haut = o.g(0); this.haut.connect(this.vm.n); vers(this.haut, .6, this.env); const bl = o.boucle(o.bruit('blanc'), { gain: 1 }); bl.n.disconnect(); this.fh = [1, 1.5, 2.99].map((k, i) => { const a = o.filtre('bandpass', 90 * k, 60), b = o.filtre('bandpass', 90 * k, 45); bl.n.connect(a); o.fil(a, b, o.g([9, 6, 3][i]), this.haut); return { a, b, k }; });
    this.gronde = o.boucle('roulement', { dest: this.vm.n, vitesse: .6 }); this.arc = o.boucle(this.arcs(), { dest: this.vm.n });
    // la gorge
    this.vg = o.espace(); this.vg.n.connect(this.bus); vers(this.vg.n, .8, this.env); this.fg = o.filtre('lowpass', 900, .6); this.fg.connect(this.vg.n); this.chant = [[.5, .7], [.75, 1], [1, .5]].map(([k, a]) => Object.assign(o.boucle('lac', { dest: this.fg, vitesse: k }), { k, a }));
    this.fp = o.filtre('bandpass', 700, .7); this.fp.connect(this.bus); vers(this.fp, .7, this.env); this.vent = o.boucle('vent-siffle', { dest: this.fp, vitesse: .6 });
    // de ce côté : la glace ; de l'autre : l'étoile et les chorus
    const hp = o.filtre('highpass', 420, .6); hp.connect(this.bus); vers(hp, .3, this.tole.e); this.glace = o.boucle(this.grains(), { dest: hp });
    this.ve = o.espace(); this.ve.n.connect(this.bus); vers(this.ve.n, .5, this.env); this.le = o.filtre('lowpass', 190, .7); this.le.connect(this.ve.n); this.etoile = [o.boucle('fumerolle', { dest: this.le, vitesse: .13 }), o.boucle('roulement', { dest: this.le, vitesse: .4 })];
    this.sc = Onde.scintille([.8, 4, 15], .9); const fj = o.filtre('bandpass', 1500, .8); fj.connect(this.bus); this.jet = o.boucle('souffle', { dest: fj, vitesse: 1.25 });
    this.pret = o.pret.then(async () => { const pause = () => window.__onde ? 0 : new Promise(r => setTimeout(r, 30)); this.notes = Array.from({ length: 9 }, (_, i) => this.chorus(i)); await pause(); this.siffle = await this.dispersion(60, 9, [[1, 1], [3, .5], [5, .26]], pause); this.bref = await this.dispersion(26, 3, [[1, 1]], pause); if (o.b['tonnerre-2']) this.envers = this.retourne(o.b['tonnerre-2'], .2, 1.7); });
  }
  /* sifflement dispersé : les aigus arrivent d'abord. Trois trajets voisins le font chatoyer */
  async dispersion(D, dur, echos, pause) { const o = this.o, sr = o.ctx.sampleRate, b = o.vide(dur, 2), [L, R] = [b.getChannelData(0), b.getChannelData(1)]; for (const [n, a] of echos) { for (let j = 0; j < 3; j++) { const d = D * n * (1 + .05 * (j - 1)), t0 = d / 80, l = [1, .7, .25][j] * a * .33, r = [.25, .7, 1][j] * a * .33; for (let i = 0, m = L.length - (t0 - D / 88) * sr | 0, k0 = (t0 - D / 88) * sr | 0; i < m; i++) { const u = i / sr, t = t0 + u, e = Math.min(1, u / (.12 * n)) * Math.exp(-u / (.9 * n)) * Math.min(1, (m - i) / 9000), x = e * Math.cos(6.283185 * d * d / t); if (k0 + i >= 0) { L[k0 + i] += x * l; R[k0 + i] += x * r; } } } await pause(); } return b; }
  /* petite note montante, parfois suivie d'une seconde */
  chorus(i) { const o = this.o, sr = o.ctx.sampleRate, d = .22 + .34 * Math.random(), b = o.vide(d + .5, 1), x = b.getChannelData(0), f0 = 420 + 95 * i, f1 = f0 * (1.5 + .8 * Math.random()); let p = 0, w = 0; for (let i = 0; i < x.length; i++) { const u = i / sr / d; w += (Math.random() * 2 - 1 - w) * .02; if (u < 1) { p += 6.283185 * (f0 + (f1 - f0) * u ** 1.8) * (1 + .10 * w) / sr; x[i] += Math.sin(p) * Math.sin(Math.PI * u) ** 1.5 * .5; } const v = (i / sr - .3) / (d * .7); if (v > 0 && v < 1) x[i] += .22 * Math.sin(6.283185 * (f0 * 1.2 * v + f0 * .35 * v ** 2.6) * d * .7) * Math.sin(Math.PI * v) ** 2; } return b; }
  /* grains de glace : beaucoup de petits, peu de gros */
  grains() { const o = this.o, sr = o.ctx.sampleRate, b = o.vide(6, 2), n = b.length; for (let k = 0; k < 850; k++) { const a = Math.min(1, .05 * Math.random() ** -.62), f = 6.283185 * (900 + 5200 * Math.random() ** 1.6) / sr, tau = (.0012 + .010 * a) * sr, i0 = Math.random() * n | 0, g = Math.random(), m = tau * 6 | 0; for (let v = 0; v < 2; v++) { const d = b.getChannelData(v), l = a * (v ? g : 1 - g); for (let i = 0; i < m; i++) d[(i0 + i) % n] += l * Math.exp(-i / tau) * (Math.sin(f * i) * .7 + (Math.random() - .5) * .8); } } return b; }
  /* arc électrique : une centaine de décharges par seconde, jamais tout à fait régulières */
  arcs() { const o = this.o, sr = o.ctx.sampleRate, b = o.vide(3, 2), n = b.length; for (let t = 0; t < n; t += sr * (.0085 + .0045 * Math.random() ** 3 - .001 * Math.random())) { const a = .35 + .65 * Math.random(), i0 = t | 0, tau = sr * (.0006 + .0016 * Math.random()), g = .5 + .3 * (Math.random() - .5); for (let i = 0; i < tau * 7; i++) { const e = a * Math.exp(-i / tau), w = Math.random() * 2 - 1; b.getChannelData(0)[(i0 + i) % n] += e * w * g; b.getChannelData(1)[(i0 + i) % n] += e * w * (1 - g); } } return b; }
  retourne(b, de, dur) { const sr = b.sampleRate, n = dur * sr | 0, o = this.o.vide(dur, 2); for (let v = 0; v < 2; v++) { const s = b.getChannelData(Math.min(v, b.numberOfChannels - 1)), d = o.getChannelData(v); for (let i = 0; i < n; i++) d[i] = (s[(de * sr | 0) + n - 1 - i] || 0) * (i / n) ** 1.6; } return o; }
  garde(g) { if (g) { this.ev.push(g); if (this.ev.length > 24) this.ev.shift(); } }
  craque(k, grave = 1, dans = 0) { const o = this.o, v = grave * (.26 + .30 * Math.random()), de = (Math.random() * 13 | 0) * .5, q = o.t + dans; this.garde(o.coup('bois', { dest: this.coque.e, de, duree: .5 / v, vitesse: v, gain: k * 1.5, chute: .3, quand: q })); this.garde(o.coup('bois', { dest: this.vc.n, de, duree: .5 / v, vitesse: v, gain: k * .30, chute: .3, quand: q })); }
  /* un organe se verrouille : choc lointain qui court dans la charpente */
  choc(f = 60, v = .4) { if (!this.on || !this.cab) return; const o = this.o, k = f / 60; this.garde(o.coup('canon', { dest: this.coque.e, vitesse: .62 * k, gain: 2.6 * v, duree: 1.6, chute: 1 })); this.garde(o.coup('canon', { dest: this.vm.n, vitesse: .42 * k, gain: 1.1 * v, duree: 2.4, chute: 1.6 })); this.craque(v * 1.3, 1.5, .05); this.craque(v * .8, 1.1, .5 + .4 * Math.random()); }
  joue(n) {
    if (!this.on || !this.cab) return; const o = this.o, t = o.t, S = o.entree, G = (...a) => this.garde(o.coup(...a)), sub = (q, f, g, d) => { const x = o.oscille(f * 2.4, 'sine', S, 0); x.o.frequency.setTargetAtTime(f, q, .16); x.n.gain.setValueAtTime(0, q); x.n.gain.linearRampToValueAtTime(g, q + .012); x.n.gain.setTargetAtTime(0, q + .05, d); x.o.stop(q + d * 7); this.garde(x.n); };
    if (n === 'ouvre') { G('canon', { vitesse: .36, gain: 1.25 }); G('canon', { vitesse: .55, gain: .8, dest: this.loin.e }); G('canon', { vitesse: 1.1, gain: .5, dest: this.coque.e }); G('tonnerre-2', { vitesse: .5, gain: .9, de: .35, chute: 11, duree: 15 }); G('tonnerre-2', { vitesse: .8, gain: .35, de: .35, chute: 7, duree: 10, dest: this.loin.e }); sub(t, 27, .85, .9); G(this.siffle, { gain: .55, quand: t + .35 }); G(this.siffle, { gain: .35, quand: t + .35, dest: this.loin.e }); for (let i = 0; i < 9; i++) this.craque(.75 * Math.exp(-i * .22), 1.2, .15 + i * .33 + .3 * Math.random()); }
    if (n === 'ferme') { const q = t + 1.4; G(this.envers, { gain: 1.0, quand: q - 1.7 > t ? q - 1.7 : t, de: .3 }); G(this.envers, { gain: .5, quand: t, de: .3, vitesse: 1, dest: this.loin.e }); G('canon', { vitesse: .30, gain: 1.35, quand: q }); G('canon', { vitesse: .48, gain: 1.0, quand: q, dest: this.loin.e }); sub(q, 24, .9, .8); G('tonnerre-2', { vitesse: .38, gain: .55, de: .35, quand: q + .05, chute: 6, duree: 12, dest: this.loin.e }); this.sourd = q; }
  }
  tick(s) {
    const o = this.o, dt = this.cab ? o.cadence() : 0; if (!dt) return; const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, la = ss(.9, -.9, s.l), ouv = Math.min(1.2, s.b) * (s.b > .02 ? 1 : 0), f = this.sc(dt), sd = this.sourd && o.t > this.sourd ? 1 - .93 * Math.exp(-(((o.t - this.sourd) / 2.6) ** 2)) : 1, q = s.muet * sd, vo = (s.open - this.op) / dt; this.op = s.open; if (sd > .995) this.sourd = 0;
    o.va(this.bus.gain, q, s.muet ? .3 : .025); o.va(this.env.gain, q * .8, s.muet ? .3 : .025);
    this.vm.place(...s.nav, .12); this.vc.place(...s.nav, .12); this.vg.place(...s.trou, .08); this.ve.place(...s.etoile, .1);
    this.cab.niveau(.085 * (.45 + .55 * s.prox)); this.mot.niveau(.50 * s.eng ** .8 * s.prox); this.mot.vitesse(.29 + .17 * s.eng, .4); o.va(this.lm.frequency, 105 + 300 * s.eng * s.prox, .2);
    this.servo.niveau(Math.min(1, Math.abs(vo) * 5) * .20 * s.prox, .12); this.servo.vitesse(1.1 + 2.2 * Math.min(.3, Math.abs(vo)), .3); o.va(this.fs.frequency, 340 + 900 * Math.min(.3, Math.abs(vo)), .3);
    o.va(this.haut.gain, .75 * s.ris ** 2, .1); this.fh.forEach(x => { const h = 90 * x.k * 2 ** (4.1 * s.ris); o.va(x.a.frequency, h, .06); o.va(x.b.frequency, h, .06); }); this.gronde.niveau(.75 * s.ris ** 1.5 + .14 * s.chg * s.prox * (1 - la)); this.gronde.vitesse(.45 + 1.1 * s.ris, .2); this.arc.niveau(.40 * s.beam, .05);
    const tir = (.05 + .5 * s.prox) * (.12 + 2.4 * s.maree + 1.6 * s.hit + .5 * s.ris); if (q > .3 && Onde.tire(tir, dt)) this.craque((.16 + .55 * s.maree + .3 * s.hit) * (.3 + .7 * s.prox) * (.5 + Math.random()), .8 + .3 * Math.random());
    this.chant.forEach((c, i) => { c.niveau(.62 * c.a * ouv * s.pres * (.75 + .25 * f), .2); c.vitesse(c.k * (1.35 - .35 * Math.min(1.3, ouv)) * (1 - .10 * la) * (1 + .22 * s.pass), .25); }); o.va(this.fg.frequency, 420 + 1500 * s.pres * s.pres + 1800 * s.pass, .15);
    this.vent.niveau(1.5 * s.pass * Math.min(1, s.vl / 1.1) * ouv, .1); this.vent.vitesse(.42 + .5 * s.pass, .15); o.va(this.fp.frequency, 380 + 900 * s.pass, .12);
    this.glace.niveau(2.4 * s.glace * (1 - la), .08); this.etoile[0].niveau(.85 * la * s.feu * (.7 + .3 * f), .3); this.etoile[1].niveau(.26 * la * s.feu, .3); o.va(this.le.frequency, 120 + 260 * s.feu, .3); this.jet.niveau(.16 * s.jet, .06);
    if (this.notes && q > .2 && Onde.tire(la * 2.6 * f * f, dt)) { const a = 6.283 * Math.random(), v = o.espace(Math.cos(a), .3, Math.sin(a)); v.n.connect(this.bus); v.n.connect(this.env); const g = o.coup(this.notes[Math.random() * 9 | 0], { dest: v.n, gain: .05 + .13 * Math.random() ** 2, vitesse: .8 + .5 * Math.random() }); setTimeout(() => v.n.disconnect(), 9000); }
    if (this.bref && Math.sign(s.l) !== this.sg && this.sg && s.b > .2 && s.coupe < 1 && o.t - (this.dp || -9) > 2.5) { this.dp = o.t; this.garde(o.coup(this.bref, { gain: .42 })); this.garde(o.coup(this.bref, { gain: .4, dest: this.loin.e })); for (let i = 0; i < 4; i++) this.craque(.45, .9, .1 + .35 * i); } this.sg = Math.sign(s.l);
  }
};
