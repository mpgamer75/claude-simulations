'use strict';
/* Le son du trou noir. Dans le vide rien ne se propage : c'est une traduction, mais chaque réglage vient du calcul en cours.
   gaz      deux évents de vapeur de Yellowstone, très ralentis : le côté du disque qui fonce sur vous et celui qui s'enfuit.
            Hauteur, force et brillance suivent le décalage g ; la force scintille en 1/f, comme les vrais disques observés en rayons X
   taches   chaque tache chaude siffle comme le vent dans un fil, à la fréquence de son orbite pour un trou noir de 10 masses solaires,
            avec sa quinte : plusieurs trous noirs réels clignotent sur deux notes dans le rapport 3:2
   gouffre  la source chaude Dragon's Mouth, une gueule de roche qui respire, ralentie près de quatre fois. Elle monte quand on approche
   fin      pendant le voile blanc, une note qui grimpe, puis la résonance propre du trou (225 masses solaires, ralentie 2 fois) */
window.SonKerr = class {
  constructor() { this.o = new Onde({ noms: ['souffle', 'rugissement', 'gueule'] }); this.on = false; this.neuf = [0, 0, 0]; }
  toggle() { this.on = !this.on; if (!this.on) return this.o.muet(true); if (!this.o.ouvrir()) { this.on = false; return; } if (!this.gaz) this.batir(); }
  veille(h) { if (this.on) this.o.veille(h); }
  batir() {
    const o = this.o; this.salle = o.lieu({ rt: [6.5, 6, 5, 3.4, 1.7, .6], pre: .035, montee: .14 }, o.entree, .55); this.t0 = o.t;
    // gaz : à chaque côté sa texture, pour qu'on les distingue les yeux fermés
    this.gaz = ['souffle', 'rugissement'].map((n, i) => { const lieu = o.espace(i ? .8 : -.8, 0, -.6), lp = o.filtre('lowpass', 1400, .5), hp = o.filtre('highpass', 62, .6), pr = o.filtre('peaking', 900, .6, 7), env = o.g(.2), b = o.boucle(n, { dest: lp, vitesse: .42 }); o.fil(lp, hp, pr, lieu.n, o.entree); o.fil(pr, env, this.salle.e); return { b, lp, lieu, sc: Onde.scintille([.09, .5, 2.5, 12], .55) }; });
    // taches : bruit filtré très sélectif, il siffle et tremble tout seul
    this.taches = [0, 1, 2].map(() => { const lieu = o.espace(), n = o.g(0), e = o.g(.55), src = o.boucle(o.bruit('blanc'), { gain: 1 }), f = [1, 1.5, 2, 3].map((k, i) => { const a = o.filtre('bandpass', 700 * k, 110), b = o.filtre('bandpass', 700 * k, 60), g = o.g([1, .6, .22, .10][i] * 13); src.n.disconnect(); o.fil(a, b, g, n); return { a, b, g, k }; }); f.forEach(x => src.n.connect(x.a)); o.fil(n, lieu.n, o.entree); o.fil(n, e, this.salle.e); return { lieu, n, f, eclat: 0 }; });
    // gouffre
    const lg = o.filtre('lowpass', 150, .7), eg = o.g(.35); this.gouffre = o.boucle('gueule', { dest: lg, vitesse: .27 }); this.lg = lg; o.fil(lg, o.entree); o.fil(lg, eg, this.salle.e);
    // traversée du gaz et vitesse de la caméra
    const bp = o.filtre('bandpass', 900, .5), et = o.g(.2); this.vent = o.boucle('souffle', { dest: bp, vitesse: .85 }); this.fv = bp; o.fil(bp, o.entree); o.fil(bp, et, this.salle.e);
    // le cri final : une note et ses harmoniques, tenue par le voile
    const fc = o.filtre('lowpass', 420, .8), ec = o.g(.6); this.cri = o.g(0); this.vx = [1, 2, 3].map((k, i) => { const x = o.oscille(30 * k, 'sine', fc, [.8, .34, .16][i]); x.k = k; return x; }); o.fil(fc, this.cri, o.entree); o.fil(this.cri, ec, this.salle.e);
  }
  /* résonance propre du trou : les premiers modes quasi normaux, ajustements de Berti, Cardoso et Will */
  cloche(a) {
    const o = this.o, sr = o.ctx.sampleRate, b = o.vide(3, 2), x = 1 - a, M = 225 * 2, F = 32312 / M, m = [[1.5251, -1.1568, .1292, .7, 1.4187, -.499, 1], [1.8956, -1.3043, .1818, .9, 2.343, -.481, .5], [2.3, -1.5056, .2244, 1.1929, 3.1191, -.4825, .28]];
    for (let v = 0; v < 2; v++) { const d = b.getChannelData(v); for (const [f1, f2, f3, q1, q2, q3, g] of m) { const f = F * (f1 + f2 * x ** f3), Q = q1 + q2 * x ** q3, tau = Q / (Math.PI * f); for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] += g * .55 * Math.exp(-t / tau) * Math.sin(2 * Math.PI * f * t + v * .15) * Math.min(1, t / .004); } } } return b;
  }
  evt(n) {
    if (!this.on || !this.gaz) return; const o = this.o;
    if (n === 'chute') { const lp = o.filtre('lowpass', 420, .7); lp.connect(o.entree); lp.connect(this.salle.e); lp.frequency.setTargetAtTime(1500, o.t, 2.2); o.coup('rugissement', { dest: lp, vitesse: .42, gain: .5, attaque: 2.2, duree: 6.5, chute: 4, de: 2 }); }
    if (n === 'fin') { o.coup(this.cloche(Math.min(.998, this.a)), { gain: 1.1 }); o.coup(this.cloche(Math.min(.998, this.a)), { gain: .9, dest: this.salle.e }); o.coup('gueule', { dest: this.salle.e, vitesse: .4, gain: .8, de: 3, duree: 5, chute: 4 }); this.t0 = o.t + .6; }
  }
  tick({ S, taches, neuf, cotes, hor }) {
    neuf.forEach((n, i) => { if (n) this.neuf[i] = 1; }); const o = this.o, dt = o.cadence(); if (!dt || !this.gaz) return; this.a = S.a;
    const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, chute = S.mv === 'chute', dedans = chute ? ss(hor * 1.05, hor * .62, S.r) : 0, pres = Math.min(1.5, 11 / (S.r + 3)), monte = ss(0, 3.5, o.t - this.t0), g1 = (S.dop ? 1 : 0), chaud = (S.T / 5000) ** .35, v = Math.hypot(...S.v), aff = S.disk && S.mode !== 2 ? 1 : .12;
    this.gaz.forEach((G, i) => { const c = cotes[i], g = g1 ? Math.min(2.1, Math.max(.28, c.g)) : 1, f = G.sc(dt); G.b.vitesse(.42 * g ** .85, .1); G.b.niveau(aff * monte * (1 - dedans * .93) * f * .52 * pres ** .8 * Math.min(2.4, g ** 1.7), .07); o.va(G.lp.frequency, Math.min(12000, 1500 * g ** 1.7 * chaud * (1 + 1.6 * pres * pres) * (.7 + .3 * f)), .1); G.lieu.place(c.x * 2.6, c.y, c.z); });
    this.taches.forEach((T, i) => { const p = taches[i], g = g1 ? Math.min(2.2, Math.max(.25, p.g)) : 1, hz = Math.min(5200, Math.max(40, p.hz * g)); if (this.neuf[i]) { this.neuf[i] = 0; T.eclat = 1; } T.eclat *= Math.exp(-dt / .5); T.f.forEach(x => { o.va(x.a.frequency, hz * x.k, .04); o.va(x.b.frequency, hz * x.k, .04); }); o.va(T.n.gain, aff * monte * (1 - dedans) * Math.min(1.6, p.f * (1 + T.eclat)) * .95 * pres ** .7 * Math.min(2.6, g ** 2.2), .06); T.lieu.place(p.x * 2.2, p.y, p.z); });
    const bas = ss(17, 2.2, S.r) ** 1.4; this.gouffre.niveau(monte * (.06 + .85 * bas) * (1 + .25 * dedans), .3); this.gouffre.vitesse(.27 - .10 * dedans, .5); o.va(this.lg.frequency, 95 + 190 * bas - 120 * dedans, .3);
    const h = Math.abs(Math.cos(S.th)) / .13, dans = Math.exp(-h * h) * ss(26, 16, S.r) * aff, vit = chute ? Math.min(1, Math.sqrt(2 / Math.max(S.r, .6))) : v; this.vent.niveau(monte * (1 - dedans) * (.03 * vit + 1.0 * vit * dans), .12); this.vent.vitesse(.55 + .9 * vit, .2); o.va(this.fv.frequency, 380 + 1900 * vit * vit, .15);
    const vo = chute ? S.voile : 0; o.va(this.cri.gain, vo > .01 ? .6 * vo ** 1.3 : 0, chute ? .05 : .02); const F = 32312 / 450 * (1.5251 - 1.1568 * (1 - Math.min(.998, S.a)) ** .1292); this.vx.forEach(x => o.va(x.o.frequency, x.k * F * (.3 + .7 * vo ** 1.5), .05));
  }
};
