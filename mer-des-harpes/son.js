'use strict';
/* Le son de la mer des Harpes. Tout vient du vent, et le vent est celui qui passe à votre oreille.
   vent      trois vrais vents enregistrés, fondus selon la vitesse de l'air sentie : le vent, moins votre déplacement, moins l'abri de la crête
   harpes    une corde dans le vent lâche des tourbillons à la fréquence f = 0,2 U/d. Près d'une harmonique de la corde, elle s'y accroche et chante ;
             quand le vent change, elle saute à l'harmonique voisine. C'est ainsi que jouent les vraies harpes éoliennes
   dune      une face raide qui s'éboule gronde vers 80 Hz : les grains s'entrechoquent en cadence (dunes chantantes de Californie et du Maroc)
   voiles    des voix de très grands animaux, calculées comme une gorge : impulsions, conduit qui résonne, souffle. Elles se répondent
   caravane  patins sur le sable, bois qui craque (vrai bois), toile qui claque, haubans qui bourdonnent
   tempête   de vrais grondements volcaniques et de vrais orages, retardés de trois secondes par kilomètre */
window.SonHarpes = class {
  constructor() { this.o = new Onde({ noms: ['vent-plaine', 'vent-toundra', 'vent-siffle', 'bois', 'claquement', 'tonnerre-1', 'tonnerre-2', 'tonnerre-3', 'tonnerre-4', 'tonnerre-6', 'gueule', 'roulement', 'rugissement', 'souffle', 'grillons'] }); this.on = true; }
  /* à appeler dans un geste */
  start() { if (!this.on || !this.o.ouvrir() || this.bati) return; this.batir(); }
  mute(m) { this.on = !m; if (m) this.o.muet(true); else this.start(); }
  veille(h) { if (this.on) this.o.veille(h); }
  get pret() { return this.on && !!this.bati; }

  batir() {
    const o = this.o, tel = o.tel; this.bati = true; this.sortie = o.g(0); this.sortie.connect(o.entree); const S = this.sortie;
    // le désert ne renvoie presque rien : quelques échos sourds sur les faces des dunes
    this.echo = o.lieu({ rt: tel ? [1.2, 1.4, 1.2, .8, .4, .2] : [2.2, 2.4, 2.1, 1.3, .6, .25], pre: .10, montee: .10, echos: [[.34, .20, 1400], [.63, .13, 900], [1.12, .08, 650]] }, S, .42);
    // vent : la part large vient de partout, la part vive vient de face au vent
    this.lv = o.espace(); const dv = this.dv = o.filtre('lowpass', 9000, .5); o.fil(dv, this.lv.n, S); this.vl = o.filtre('lowpass', 7000, .5); this.vl.connect(S);
    this.plaine = o.boucle('vent-plaine', { dest: this.vl }); this.toundra = o.boucle('vent-toundra', { dest: this.vl, vitesse: .92 }); this.siffle = o.boucle('vent-siffle', { dest: dv });
    { const p = o.filtre('lowpass', 150, .6); this.presse = o.boucle(o.bruit('brun'), { dest: p }); p.connect(dv); this.fr = o.filtre('bandpass', 700, .45); this.file = o.boucle(o.bruit('rose'), { dest: this.fr }); this.fr.connect(dv); }
    this.raf = Onde.scintille([.45, 2, 8, 26], .40); this.vif = Onde.scintille([.07, .25, .9], .55); this.cah = Onde.scintille([.05, .22, 1.1], .45);
    // grains en saltation : une pluie de chocs minuscules
    this.fs = o.filtre('highpass', 1900, .5); const rien = { niveau() { }, vitesse() { } }; this.salt = this.nuee = this.patin = this.dune = this.coule = rien; this.fs.connect(S);
    // harpes : les plus proches jouent, chacune à sa place
    this.exc = o.g(1); o.boucle(o.bruit('blanc', 11), { dest: this.exc, gain: 1 }); this.harpes = Array.from({ length: tel ? 2 : 3 }, () => this.monter(tel ? 6 : 8));
    { const b = o.filtre('bandpass', 66, 1.1), a = o.g(.5), c = o.g(1); this.cable = o.boucle(o.bruit('brun'), { dest: b }); o.fil(b, a, c); this.lp = o.espace(); o.fil(c, this.lp.n, S); this.bat = [12, 14.6].map(f => o.oscille(f, 'sine', a.gain, .5)); }
    // caravane
    this.car = o.g(0); this.fcar = o.filtre('lowpass', 9000, .5); this.lc = o.espace(); o.fil(this.car, this.fcar, this.lc.n, S); { const b = o.filtre('bandpass', 1150, .45), g = o.filtre('lowpass', 210, .7); this.frotte = o.boucle(o.bruit('rose', 5), { dest: b }); b.connect(this.car); this.sourd = o.boucle(o.bruit('brun', 5), { dest: g }); g.connect(this.car); const e = o.g(1); this.exc.connect(e); this.haubans = [.022, .034, .060].map((d, i) => { const f = o.filtre('bandpass', 90, 26), g = o.g(0); o.fil(e, f, g, this.car); return { d, f, g, k: [1, .8, .7][i] }; }); }
    // mur de tempête
    this.mur = o.g(0); this.fm = o.filtre('lowpass', 200, .5); this.lm = o.espace(); o.fil(this.mur, this.fm, this.lm.n, S); o.boucle('gueule', { dest: this.mur, vitesse: .52, gain: 1 }); o.boucle('roulement', { dest: this.mur, vitesse: .60, gain: .8 });
    this.dedans = o.g(0); this.dedans.connect(S); o.boucle('rugissement', { dest: this.dedans, vitesse: .92, gain: 1 }); { const f = o.filtre('bandpass', 950, .5); this.hurle = o.boucle('souffle', { dest: f, vitesse: .8, gain: .8 }); f.connect(this.dedans); }
    // dune qui gronde, coulée de grains, nuit
    this.ld = o.espace(0, -1, .3); this.ld.n.connect(S); o.fil(this.ld.n, o.g(.22), this.echo.e); this.fco = o.filtre('bandpass', 1500, .4); this.fco.connect(S);
    { const f = o.filtre('lowpass', 4200, .5); this.nuit = o.boucle('grillons', { dest: f, vitesse: .66 }); this.lnu = o.espace(.7, -.2, -.7); o.fil(f, this.lnu.n, S); }
    // voix, pas, cordes : calculés par petits morceaux pour ne pas figer l'image
    this.gorges = Array.from({ length: tel ? 2 : 4 }, () => { const g = o.g(1), f = o.filtre('lowpass', 6000, .5), l = o.espace(); o.fil(g, f, l.n, S); const e = o.g(.4); o.fil(f, e, this.echo.e); return { g, f, l, e, fin: 0, i: -1 }; }); this.chants = []; this.tours = VEILS.map((_, i) => 2 + i * 1.7 + 4 * Math.random()); { const b = o.filtre('bandpass', 105, .7); this.aile = o.boucle(o.bruit('brun', 6), { dest: b }); this.la = o.espace(); o.fil(b, this.la.n, S); }
    const L = [() => { this.salt = o.boucle(this.pluie(1500, 5), { dest: this.fs }); }, () => { this.patin = o.boucle(this.pluie(3800, 4.3), { dest: this.car }); }, () => { this.dune = o.boucle(this.gronder(), { dest: this.ld.n }); }, () => { this.coule = o.boucle(this.pluie(5200, 3.7), { dest: this.fco }); }, () => { this.nuee = o.boucle(this.pluie(8000, 4), { dest: S }); }, ...this.voixs().map(v => () => this.chants.push(this.voix(v))), () => { this.pasB = [0, 1, 2, 3, 4].map(() => this.pied()); }, () => { this.flaps = [0, 1, 2, 3].map(() => this.toile()); }, () => { this.pince = this.cordeB(); }]; if (window.__onde) L.forEach(f => f()); else L.forEach((f, i) => setTimeout(f, 120 + 70 * i));
  }

  /* ---------- matières calculées ---------- */
  tampon(sec, f, v = 1, sr = this.o.ctx.sampleRate) { const b = this.o.ctx.createBuffer(v, Math.ceil(sec * sr), sr); for (let k = 0; k < v; k++) f(b.getChannelData(k), sr, k); return b; }
  static caler(d, rms) { let e = 0; for (let i = 0; i < d.length; i++) e += d[i] * d[i]; const k = rms / Math.sqrt(e / d.length || 1); for (let i = 0; i < d.length; i++) d[i] *= k; }
  /* r chocs de grains par seconde : un quart de milliseconde chacun, entre 2 et 9 kHz, d'énergies très inégales ; bouclable */
  pluie(r, s) { return this.tampon(s, (d, sr) => { const n = d.length; for (let j = 0; j < r * s; j++) { const i0 = Math.random() * n | 0, f = 2000 * 4.5 ** Math.random(), a = Math.exp(1.1 * Onde.normal()), q = .00012 + .0005 * Math.random(), m = q * 5 * sr | 0, w = 6.283 * f / sr; for (let i = 0; i < m; i++) d[(i0 + i) % n] += a * Math.exp(-i / (q * sr)) * Math.sin(w * i); } SonHarpes.caler(d, .1); }, 2); }
  /* dune chantante : fondamentale étroite vers 82 Hz et ses harmoniques, deux foyers qui battent, une amplitude qui respire */
  gronder() { const o = this.o; return o.coudre(this.tampon(15, (d, sr, v) => { for (const f0 of [82, 84.6]) { let ph = Math.random(), a = 0, b = 0; for (let i = 0; i < d.length; i++) { a += (Onde.normal() - a) * .0004; b += (Onde.normal() - b) * .0011; ph += f0 * (1 + a * .55) / sr; const p = 6.283 * ph, m = Math.max(.15, 1 + b * 14); d[i] += m * (Math.sin(p) + .72 * Math.sin(2 * p + .4 + v * .5) + .46 * Math.sin(3 * p + 1.1) + .30 * Math.sin(4 * p + v) + .17 * Math.sin(5 * p + 2) + .10 * Math.sin(6 * p) + .06 * Math.sin(8 * p + 1)); } } SonHarpes.caler(d, .15); }, 2, 12000), 1.2, 0); }
  /* un pas dans le sable sec : le talon tasse, puis les grains roulent sous la semelle */
  pied() { return this.tampon(.46, (d, sr) => { const al = () => Math.random(); for (let j = 0; j < 950; j++) { const talon = al() < .42, t0 = talon ? .012 + .075 * al() ** 1.3 : .13 + .22 * al() ** .8, e = talon ? 1.1 : Math.sin(Math.PI * Math.min(1, (t0 - .12) / .24)) * .8 + .1, f = 700 * 7.5 ** al(), q = .0004 + .0022 * al() ** 2, a = e * Math.exp(.9 * Onde.normal()) * (900 / f) ** .35, i0 = t0 * sr | 0, m = q * 6 * sr | 0; for (let i = 0; i < m && i0 + i < d.length; i++) d[i0 + i] += a * Math.exp(-i / (q * sr)) * Math.sin(6.283 * f * i / sr); } let y = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; y += (Math.random() * 2 - 1 - y) * .012; d[i] += 26 * y * (Math.exp(-(((t - .045) / .028) ** 2)) + .55 * Math.exp(-(((t - .20) / .06) ** 2))) + 5 * Math.sin(6.283 * (92 * t - 160 * t * t)) * Math.exp(-t / .035) * Math.min(1, t / .004); } SonHarpes.caler(d, .13); for (let i = 0; i < 400; i++) d[d.length - 1 - i] *= i / 400; }, 1); }
  /* toile lourde qui se retend : un coup mat, puis des plis qui crépitent */
  toile() { return this.tampon(.30, (d, sr) => { let y = 0, z = 0; const n = 2 + (Math.random() * 3 | 0), T = Array.from({ length: n }, (_, i) => [i ? .03 + .13 * Math.random() : .004, i ? .3 + .4 * Math.random() : 1]); for (let i = 0; i < d.length; i++) { const t = i / sr, w = Math.random() * 2 - 1; y += (w - y) * .075; z += (y - z) * .010; let e = 0; for (const [a, g] of T) if (t > a) e += g * Math.exp(-(t - a) / .022) * Math.min(1, (t - a) / .0012); d[i] = ((y - z) * 3 + w * .10) * e; } SonHarpes.caler(d, .13); }, 1); }
  /* câble géant frôlé : les aigus courent plus vite que les graves, d'où ce « piou » qui rebondit d'un bout à l'autre, puis la note */
  cordeB() { return this.tampon(8, (d, sr) => { for (let m = 1; m < 12; m += 2) { const D = 2.6 * m, g = .55 * .62 ** (m / 2), t0 = D / Math.sqrt(5200), t1 = Math.min(3, D / Math.sqrt(150)); for (let i = t0 * sr | 0; i < t1 * sr; i++) { const t = i / sr, f = (D / t) ** 2; d[i] += g * ss(5200, 3000, f) * ss(150, 420, f) * (700 / (f + 400)) ** .6 * Math.sin(-6.283 * D * D / t) * Math.exp(-t * .8); } } for (let k = 1; k < 13; k++) { const f = 110 * k * Math.sqrt(1 + .00022 * k * k), a = .34 / k ** .85 * (k % 3 ? 1 : .6), q = 3.4 / (1 + .22 * k), p = Math.random() * 6.283, f2 = f * 1.0016; for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] += a * Math.exp(-t / q) * Math.min(1, t / .012) * (Math.sin(6.283 * f * t + p) + .6 * Math.sin(6.283 * f2 * t)); } } let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); for (let i = 0; i < d.length; i++) d[i] *= .8 / m * Math.min(1, (d.length - i) / (.5 * sr)); }, 1, 24000); }
  /* répertoire des voiles : contours de hauteur relevés sur le modèle des grands chants animaux (plaintes, montées, cris, râles) */
  voixs() { return [
    { d: 4.2, f: [[0, 92], [.18, 128], [.55, 118], [.85, 104], [1, 78]], b: [.5, 1.5, .8], form: [[260, 420, 280], [820, 980, 700]], rau: .12, vib: .006, air: .10 },
    { d: 1.9, f: [[0, 112], [.35, 150], [.8, 410], [1, 520]], b: [.9, .5, .3], form: [[300, 520, 700], [950, 1300, 1500]], rau: 0, vib: .004, air: .06 },
    { d: 3.0, f: [[0, 560], [.12, 640], [.5, 520], [.8, 452], [1, 330]], b: [.35, .8, .3], form: [[560, 640, 420], [1500, 1700, 1200]], rau: .06, vib: .016, air: .05, duo: .667 },
    { d: 2.6, f: [[0, 176], [.3, 190], [.7, 168], [1, 120]], b: [1.7, 2.1, 1.2], form: [[340, 420, 300], [1000, 900, 760]], rau: .75, vib: 0, air: .16 },
    { d: 3.6, f: [[0, 294], [.15, 392], [.40, 370], [.62, 220], [1, 98]], b: [.4, .7, 1.1], form: [[420, 620, 260], [1100, 1300, 700]], rau: .10, vib: .009, air: .14 },
    { d: 4.8, f: [[0, 196], [.25, 220], [.5, 293], [.8, 277], [1, 196]], b: [.3, .6, .3], form: [[380, 560, 380], [1200, 1450, 1000]], rau: 0, vib: .008, air: .08, duo: 1.4983 }]; }
  voix({ d: T, f, b, form, rau, vib, air, duo }) {
    const lit = (L, u) => { let i = 0; while (i < L.length - 2 && u > L[i + 1][0]) i++; const [a, x] = L[i], [c, y] = L[i + 1], k = Math.min(1, Math.max(0, (u - a) / (c - a))); return x * (y / x) ** (k * k * (3 - 2 * k)); }, tr = (L, u) => u < .5 ? L[0] + (L[1] - L[0]) * u * 2 : L[1] + (L[2] - L[1]) * (u * 2 - 1);
    return this.tampon(T, (d, sr) => { let p = 0, p2 = 0, j1 = 0, j2 = 0, am = 0; const R = form.map(() => [0, 0, 0, 0]), v0 = Math.random() * 6; let k0 = 1, B = 1, K = [];
      for (let i = 0; i < d.length; i++) { const u = i / d.length, t = i / sr; if (i % 48 === 0) { k0 = lit(f, u); B = tr(b, u); K = form.map((q, n) => { const fr = tr(q, u), bw = 70 + fr * (n ? .16 : .24), r = Math.exp(-Math.PI * bw / sr); return [2 * r * Math.cos(6.283 * fr / sr), -r * r, (1 - r) * Math.sqrt(1 - 2 * r * Math.cos(12.566 * fr / sr) + r * r)]; }); }
        const w = Math.random() * 2 - 1; j1 += (w - j1) * .0035; j2 += (w - j2) * .0006; am += (w - am) * .0016; const fi = k0 * (1 + vib * Math.sin(6.283 * 5.3 * t + v0) * ss(.1, .5, u) + j1 * .10 + j2 * .55); p += fi / sr; p2 += fi * (duo || 1) * (1 + j2 * .2) / sr; const x = 6.283 * p, y = 6.283 * p2; let s = Math.sin(x + B * Math.sin(x)) + .30 * Math.sin(2 * x + B * .7 * Math.sin(x)); if (duo) s = .7 * s + .55 * Math.sin(y + B * .6 * Math.sin(y)); if (rau) s *= 1 - rau * (.5 + .5 * Math.sin(x * .5)) - rau * .45 * (.5 + .5 * Math.sin(6.283 * 27 * t));
        s += w * air * (1.6 + B); let o = s * .16; R.forEach((r, n) => { const y0 = K[n][2] * s + K[n][0] * r[0] + K[n][1] * r[1]; r[1] = r[0]; r[0] = y0; o += y0 * (n ? 1.3 : 2.2); }); d[i] = o * Math.sin(Math.PI * Math.min(1, u / .16) / 2) ** 2 * Math.cos(Math.PI / 2 * ss(.62, 1, u)) ** 1.4 * Math.max(.3, 1 + am * 7); } SonHarpes.caler(d, .12); }, 1, 24000);
  }

  /* ---------- une harpe : n voix, deux résonateurs par voix pour passer d'une harmonique à l'autre sans glisser ---------- */
  monter(n) { const o = this.o, e = o.g(0), f = o.filtre('lowpass', 5000, .5), l = o.espace(); o.fil(e, f, l.n, this.sortie); o.fil(f, o.g(.5), this.echo.e); const V = []; for (let j = 0; j < n; j++) V.push({ u: 0, h: 0, r: [0, 1].map(() => [0, 1].map(() => { const b = o.filtre('bandpass', 200, 200), g = o.g(0); o.fil(this.exc, b, g, e); return { b, g }; })) }); return { e, f, l, V, i: -1, U: 9, raf: Onde.scintille([1.6, 6, 20], .24) }; }
  /* gain qui donne le niveau efficace a au bruit blanc filtré sur larg hertz */
  bande(a, larg) { return a / (.2 * Math.sqrt(1.571 * larg / (this.o.ctx.sampleRate / 2))); }
  accorder(r, f, a, tau) { const o = this.o, larg = .8 + f / 420; if (r.f !== f) { r.f = f; r.b.frequency.setValueAtTime(f, o.t); r.b.Q.setValueAtTime(f / larg, o.t); } o.va(r.g.gain, this.bande(a, larg), tau); }
  jouer(H, i, s, U, dt) {
    // notes de base des sept harpes : ré, la, mi, do, la, sol, la, plus graves quand la harpe est plus grande
    const o = this.o, t = o.t, f1 = 36.71 * [1, .75, 1.125, .8889, .75, .6667, .75][i]; H.U += (U * H.raf(dt) - H.U) * (1 - Math.exp(-dt / 1.1)); const F = [98, 146, 197, 262, 330, 415, 523, 660], M = [1, 1, 2, 1, 2, 3, 2, 4];
    H.V.forEach((v, j) => { const b = f1 * M[j], x = F[j] / Math.sqrt(s) * H.U / 10.7 / b; if (!v.h || (Math.abs(x - v.h) > .62 && t - v.t > 1.5)) { const n = Math.min(16, Math.max(2, Math.round(x))); if (n !== v.h) { v.r[v.u].forEach(r => o.va(r.g.gain, 0, .75)); v.u ^= 1; v.h = n; v.t = t; } } const w = { 7: .4, 11: .25, 13: .25, 14: .35 }[v.h] || 1, a = Math.exp(-(((x - v.h) / .40) ** 2)) * Math.min(1.5, .10 + (H.U / 10.7) ** 1.35) * w * .062 / (1 + j * .10) * (H.U < 1.4 ? 0 : 1); this.accorder(v.r[v.u][0], b * v.h, a, 1.0); this.accorder(v.r[v.u][1], b * v.h * 2.003, a * .20, 1.3); });
  }

  /* ---------- instants ---------- */
  /* f : force ; c : côté (-1, 1, 0 = les deux pieds) ; p : pente. Plus c'est raide, plus les grains coulent longtemps */
  pas(f, c, p) { if (!this.pret || !this.pasB) return; const o = this.o, g = o.filtre('lowpass', 2600 + 5200 * Math.min(1.2, f), .5), n = o.espace(c * .35, -1, .1); o.fil(g, n.n, this.sortie); o.coup(this.pasB[Math.random() * 5 | 0], { dest: g, gain: .36 * f * (.8 + .4 * Math.random()), vitesse: (c ? .92 : .72) + .18 * Math.random() - .14 * Math.min(1, p * 1.4) }); setTimeout(() => n.n.disconnect(), 1500); }
  /* harpe i, corde k (0 à 33), longueur l en mètres : gamme pentatonique sur la note de la harpe */
  corde(i, k, f) { if (!this.pret || !this.pince) return; const H = this.harpes.find(h => h.i === i); if (!H) return; const g = Math.round((1 - k / 33) * 15), dm = [0, 3, 5, 7, 10][g % 5] + 12 * (g / 5 | 0), ff = 73.42 * [1, .75, 1.125, .8889, .75, .6667, .75][i] * 2 ** (dm / 12), o = this.o, e = o.g(1); e.connect(H.l.n); o.fil(e, o.g(.35), this.echo.e); o.coup(this.pince, { dest: e, gain: .42 * f, vitesse: ff / 110 * (1 + .003 * Onde.normal()) }); setTimeout(() => e.disconnect(), 20000); }
  /* v : direction et distance de l'éclair dans le repère de la tête */
  tonnerre(v, k = 1) {
    if (!this.pret) return; const o = this.o, D = Math.hypot(...v), q = o.t + Math.min(D / 340, 7), p = 1 / (1 + D / 520), l = o.espace(...v.map(x => x / D)), f = o.filtre('lowpass', 260 + 15000 * p * p, .5), n = ['tonnerre-1', 'tonnerre-2', 'tonnerre-3', 'tonnerre-4', 'tonnerre-6'][Math.random() * 5 | 0]; o.fil(f, l.n, this.sortie); o.fil(f, o.g(.35), this.echo.e);
    o.coup(n, { dest: f, gain: k * (.35 + 1.5 * p), vitesse: .82 + .3 * Math.random(), quand: q, de: .25, attaque: .02, duree: 7 + 5 * (1 - p), chute: 4 }); if (D < 900) for (let i = 0; i < 3; i++) o.coup('claquement', { dest: f, gain: k * 1.5 * p * (i ? .3 + .4 * Math.random() : 1), vitesse: .5 + .5 * Math.random(), quand: q + (i ? .04 + .30 * Math.random() : 0), duree: 1.4, chute: .9 }); setTimeout(() => l.n.disconnect(), 26000);
  }
  /* la voile i chante ; une voisine répond souvent */
  chant(e, u, rep) {
    const o = this.o, b = this.chants[u]; if (!b) return; const g = this.gorges.reduce((a, c) => c.fin < a.fin ? c : a); if (g.fin > o.t + .4) return; const vit = Math.min(1.35, 1.32 - .0078 * e.R) * (rep ? 1 : [1, 1, .891, 1.122][Math.random() * 4 | 0]), p = 1 / (1 + e.d / 210), t = o.t + .03; g.fin = t + b.duration / vit; g.i = e.i; g.f.frequency.setTargetAtTime(700 + 7500 * p, o.t, .02); g.e.gain.setTargetAtTime(.25 + .5 * (1 - p), o.t, .05); g.l.place(...e.v, .01); o.coup(b, { dest: g.g, gain: (.13 + .62 * p) * (rep ? .8 : 1), vitesse: vit, quand: t }); return b.duration / vit;
  }

  /* ---------- réglage continu, une trentaine de fois par seconde ---------- */
  tick(s) {
    if (!this.pret) return; const o = this.o, dt = o.cadence(); if (!dt) return; const t = o.t, film = s.mode === 'film', bord = s.bal === 'bord', raf = this.raf(dt), V = Math.hypot(...s.air) * (1 - .66 * s.abri) * raf, dd = s.mur.dedans, x = V / 15, vif = this.vif(dt), sol = 1 / (1 + (s.h / 7) ** 2);
    o.va(this.sortie.gain, s.mode === 'accueil' ? 0 : .70 * (.12 + .88 * s.fondu), .22);
    // vent à l'oreille
    this.lv.place(-s.air[0], -s.air[1] * .5, -s.air[2] || .01, .12); this.plaine.niveau(Math.min(.90, .15 + .52 * x ** 1.1), .25); this.toundra.niveau(.44 * ss(7, 19, V) * (1 - .4 * dd), .3); this.siffle.niveau(.50 * ss(12, 34, V) + .30 * dd, .3); this.siffle.vitesse(.80 + .30 * Math.min(1.6, x), .5); this.presse.niveau(Math.min(.72, .85 * (V / 19) ** 2) * (.6 + .4 * vif), .07); this.file.niveau(.42 * ss(17, 75, V), .15); o.va(this.fr.frequency, 320 + 15 * V, .2); o.va(this.vl.frequency, Math.min(15000, 1600 + 380 * V), .3);
    // sable qui saute
    const sa = ss(6, 17, s.vent) * (1 - s.abri); this.salt.niveau(sa * sol * .36 * Math.min(2.2, vif * raf), .06); this.nuee.niveau(dd * (.34 + .20 * vif) * (.35 + .65 * sol), .08);
    // harpes : les plus proches, sans saut brutal quand la liste change
    const pr = s.harpes.slice(0, this.harpes.length); for (const H of this.harpes) if (H.i >= 0 && !pr.some(p => p.i === H.i)) { o.va(H.e.gain, 0, .12); if (H.part === undefined) H.part = t + .5; if (t > H.part) { H.i = -1; H.part = undefined; } } else H.part = undefined;
    for (const p of pr) { let H = this.harpes.find(h => h.i === p.i); if (!H) { H = this.harpes.find(h => h.i < 0); if (!H) continue; H.i = p.i; H.V.forEach(v => { v.h = 0; }); } this.jouer(H, p.i, p.s, s.vent * (1 + .5 * dd), dt); const n = 1 / (1 + (p.d / 230) ** 1.2); o.va(H.e.gain, (.08 + .82 * n) * (1 - .55 * dd), .25); o.va(H.f.frequency, 500 + 7500 * n * n, .3); H.l.place(...p.v, .08); }
    if (pr[0]) { const n = 1 / (1 + (pr[0].d / 62) ** 2), f = .2 * s.vent / .17; this.cable.niveau(n * Math.min(1.3, s.vent / 9) * 1.7, .2); this.bat.forEach((b, i) => o.va(b.o.frequency, Math.max(2, f * [1, 1.19][i]), .5)); this.lp.place(...pr[0].v, .08); }
    // voiles
    const vo = s.voiles; for (const g of this.gorges) if (g.i >= 0 && g.fin > t) { const e = vo.find(v => v.i === g.i); if (e) g.l.place(...e.v, .1); } if (vo[0]) { const e = vo[0], n = 1 / (1 + (e.d / 75) ** 2); this.aile.niveau(n * 1.5 * (.25 + .75 * Math.max(0, Math.sin(t * .56)) ** 2), .3); this.la.place(...e.v, .1); }
    if (this.chants.length === 6 && dd < .6) for (const e of vo) if (e.d < 1700 && t > this.tours[e.i]) { const u = [[0, 4, 0, 5], [1, 1, 2], [0, 3, 4], [5, 2, 5]][e.i % 4], m = this.mots ||= {}, k = m[e.i] = (m[e.i] || 0) + 1, l = this.chant(e, u[k % u.length]); const fini = k % u.length === u.length - 1; this.tours[e.i] = t + (l ? l + (fini ? 7 + 12 * Math.random() : .7 + 1.3 * Math.random()) : 1 + 2 * Math.random()); if (l && Math.random() < .5) { const w = vo.find(v => v.i !== e.i && v.d < 1500); if (w) this.reponse = { q: t + l * .8 + .6 + Math.random(), i: w.i, u: u[k % u.length] }; } break; } const re = this.reponse; if (re && t > re.q) { this.reponse = null; const e = vo.find(v => v.i === re.i); if (e) { const l = this.chant(e, re.u, true); this.tours[re.i] = Math.max(this.tours[re.i], t + (l || 0) + 5); } }
    // caravane
    const e = s.esquifs[0], al = Math.min(1.7, s.allure); if (e) { const n = bord ? 1 : 1 / (1 + (e.d / 17) ** 1.5), c = this.cah(dt); o.va(this.car.gain, bord ? 1.3 : Math.min(1.1, 1.3 * n), .15); o.va(this.fcar.frequency, 700 + 10000 * n, .2); bord ? this.lc.place(0, -1, .35, .2) : this.lc.place(...e.v, .06); this.patin.niveau(al * .24 * c, .05); this.frotte.niveau(al * .26 * c, .06); this.sourd.niveau(al * .55 * c, .05); for (const h of this.haubans) { const f = Math.max(20, .2 * s.vent * raf / h.d); o.va(h.f.frequency, f, .35); o.va(h.g.gain, this.bande(h.k * .030 * Math.min(1.5, s.vent / 10), f / 26), .4); }
      if (n > .05 && al > .03) { if (Onde.tire((.35 + .5 * al) * (bord ? 1.5 : 1), dt)) { const l = o.espace(Math.random() * 2 - 1, Math.random() * .8 - .5, Math.random() * 2 - 1); l.n.connect(bord ? this.sortie : this.car); o.coup('bois', { dest: l.n, gain: (bord ? .50 : .8) * (.35 + .65 * Math.random()), vitesse: .50 + .55 * Math.random(), de: .5 * (Math.random() * 13 | 0), duree: .5, chute: .22 }); setTimeout(() => l.n.disconnect(), 2500); } if (this.flaps && Onde.tire(1.1 + 5 * ss(8, 24, s.vent) * raf, dt)) { const l = o.espace(.4 - Math.random(), 1, -.2 - Math.random()); l.n.connect(bord ? this.sortie : this.car); o.coup(this.flaps[Math.random() * 4 | 0], { dest: l.n, gain: (bord ? .22 : .34) * (.3 + .7 * Math.random() ** 2) * Math.min(1.7, s.vent / 10), vitesse: .55 + .7 * Math.random() }); setTimeout(() => l.n.disconnect(), 1500); } } } else o.va(this.car.gain, 0, .2);
    // tempête : elle vient de loin, sourde, puis tout s'ouvre
    const m = s.mur, loin = Math.max(0, -m.d); o.va(this.mur.gain, m.k * (1.25 * Math.exp(-loin / 1500) + .05) * (1 - .35 * dd), .4); o.va(this.fm.frequency, 130 + 2400 * Math.exp(-loin / 520), .4); this.lm.place(...m.v, .2); o.va(this.dedans.gain, dd * (.50 + .36 * raf), .3); this.hurle.vitesse(.72 + .22 * raf, .3);
    // dune : gronde sous vos pas, parfois seule au loin quand le vent charge les crêtes
    if (this.loin && t > this.loin.f) this.loin = null; if (!this.loin && !s.glisse && s.vent > 8 && Onde.tire(.022, dt)) { const a = Math.random() * 6.283; this.loin = { f: t + 9 + 8 * Math.random(), d: t, a: [Math.cos(a), -.05, Math.sin(a)], g: .05 + .09 * Math.random() }; }
    const g = s.glisse > .08 ? Math.min(1, s.glisse / 1.7) : 0, L = this.loin, lo = L ? L.g * Math.sin(Math.PI * Math.min(1, (t - L.d) / (L.f - L.d))) : 0; this.dune.niveau(Math.max(.95 * g ** 1.3, s.geo ? .30 : 0, lo), g ? .45 : .9); this.dune.vitesse(.94 + .10 * g, .8); L && !g ? this.ld.place(...L.a, .3) : this.ld.place(0, -1, .3, .3); this.coule.niveau(.34 * g * (.7 + .3 * vif) + (s.geo ? .10 : 0), .15);
    this.nuit.niveau(.10 * s.nuit ** 2 * (1 - dd) / (1 + (s.h / 30) ** 1.5), .8);
  }
};
