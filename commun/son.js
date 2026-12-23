'use strict';
/* Base sonore commune. Elle ne fait aucun bruit toute seule : elle ouvre le contexte audio, charge de vrais enregistrements,
   en tire des boucles sans couture, place les sources autour de l'auditeur et protège les oreilles avec un limiteur.
   Chaque simulation compose ensuite sa propre palette dans son fichier son.js.
   Enregistrements : National Park Service, domaine public (détail dans README.md).
   Test : si window.__onde contient un OfflineAudioContext, tout le son y est rendu au lieu de sortir. */
class Onde {
  constructor({ noms = [], racine = '../commun/sons/', gain = 1 } = {}) { this.noms = noms; this.racine = racine; this.niveau = gain; this.ctx = null; this.b = {}; this.brut = {}; this.dec = {}; this.tt = -1; this.tel = matchMedia('(pointer:coarse)').matches; }

  /* ---------- ouverture ---------- */
  /* télécharge à l'avance sans ouvrir de contexte : le navigateur l'interdit avant un geste */
  precharger() { for (const n of this.noms) if (!this.brut[n]) { this.brut[n] = fetch(this.racine + n + '.mp3').then(r => { if (!r.ok) throw new Error(n + '.mp3 : ' + r.status); return r.arrayBuffer(); }); this.brut[n].catch(() => { }); } return this; }
  /* à appeler dans un geste : tout ce qui précède le premier await y reste, comme l'exige l'iPhone */
  ouvrir() {
    if (!this.ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } // sinon l'interrupteur silencieux de l'iPhone coupe tout
      this.ctx = window.__onde || new C({ latencyHint: 'interactive' }); this.monter(); this.pret = this.ajouter(this.noms);
    }
    if (!window.__onde && this.ctx.state !== 'running') this.ctx.resume(); this.muet(false); return this.ctx;
  }
  /* charge d'autres extraits en cours de route ; la promesse rendue est tenue même si un fichier manque */
  ajouter(noms) { this.noms = [...new Set([...this.noms, ...noms])]; this.precharger(); return Promise.all(noms.map(n => this.dec[n] ||= this.brut[n].then(a => this.ctx.decodeAudioData(a)).then(b => { this.b[n] = b; }).catch(e => console.warn('son absent :', e.message)))); }
  /* sortie : infragraves coupés, basses doublées d'harmoniques pour les petits haut-parleurs, limiteur, écrêtage doux */
  monter() {
    const c = this.ctx, s = this.sortie = this.g(0), lim = c.createDynamicsCompressor(), clip = this.forme(x => Math.abs(x) < .7 ? x : Math.sign(x) * (.7 + .3 * Math.tanh((Math.abs(x) - .7) / .3)), '2x');
    this.entree = this.g(this.niveau); const hp = this.filtre('highpass', 24, .6), bas = this.filtre('lowpass', 120, .7), sat = this.forme(x => Math.tanh(5 * x) * .5 + .5 * x * x), haut = this.filtre('bandpass', 270, .55), corps = this.g(this.tel ? .75 : .32);
    lim.threshold.value = -7; lim.knee.value = 5; lim.ratio.value = 16; lim.attack.value = .003; lim.release.value = .16;
    this.fil(this.entree, hp, lim); this.fil(hp, bas, sat, haut, corps, lim); this.fil(lim, clip, s, c.destination);
  }
  muet(m) { if (!this.ctx) return; this.coupe = m; this.va(this.sortie.gain, m ? 0 : .82, m ? .06 : .25); clearTimeout(this.tm); if (m && !window.__onde) this.tm = setTimeout(() => { if (this.coupe) this.ctx.suspend(); }, 450); }
  /* onglet caché : on s'arrête, on reprend au retour */
  veille(cache) { if (!this.ctx || window.__onde || this.coupe) return; cache ? this.ctx.suspend() : this.ctx.resume(); }
  get t() { return this.ctx.currentTime; }
  /* vrai au plus une trentaine de fois par seconde : les réglages continus n'ont pas besoin de plus */
  cadence(p = .03) { if (this.t - this.tt < p) return 0; const d = this.tt < 0 ? p : Math.min(this.t - this.tt, .25); this.tt = this.t; return d; }

  /* ---------- briques ---------- */
  g(v = 1) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  filtre(type, f, q = .7, gain = 0) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain; return b; }
  retard(s, max = 2) { const d = this.ctx.createDelay(max); d.delayTime.value = s; return d; }
  forme(f, sur = 'none') { const w = this.ctx.createWaveShaper(), n = 2049, k = new Float32Array(n); for (let i = 0; i < n; i++) k[i] = f(i / (n - 1) * 2 - 1); w.curve = k; w.oversample = sur; return w; }
  fil(...n) { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; }
  va(p, v, tau = .12, quand = 0) { if (Number.isFinite(v)) p.setTargetAtTime(v, Math.max(this.t, quand), tau); }
  /* source placée autour de la tête, repère caméra : x à droite, y en haut, z derrière */
  espace(x = 0, y = 0, z = -1) { const p = this.ctx.createPanner(); p.panningModel = this.tel ? 'equalpower' : 'HRTF'; p.rolloffFactor = 0; const o = { n: p, place: (x, y, z, tau = .05) => { const l = Math.hypot(x, y, z) || 1; if (p.positionX) { this.va(p.positionX, x / l, tau); this.va(p.positionY, y / l, tau); this.va(p.positionZ, z / l, tau); } else p.setPosition(x / l, y / l, z / l); return o; } }; if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); return o; }
  vide(sec, voies = 2) { return this.ctx.createBuffer(voies, Math.max(1, Math.round(sec * this.ctx.sampleRate)), this.ctx.sampleRate); }
  /* bruit bouclé : blanc, rose (même énergie par octave) ou brun (grondement) */
  bruit(c = 'blanc', sec = 7) {
    const cle = c + sec; this.br ||= {}; if (this.br[cle]) return this.br[cle]; const b = this.vide(sec + .5, 2);
    for (let v = 0; v < 2; v++) { const d = b.getChannelData(v); let p = 0, q = 0, r = 0, e = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (c === 'rose') { p = .99765 * p + w * .099046; q = .963 * q + w * .2965164; r = .57 * r + w * 1.0526913; d[i] = p + q + r + w * .1848; } else if (c === 'brun') { p = .9975 * p + w * .05; d[i] = p; } else d[i] = w; e += d[i] * d[i]; } const k = .2 / Math.sqrt(e / d.length); for (let i = 0; i < d.length; i++) d[i] *= k; }
    return this.br[cle] = this.coudre(b, .5, 0);
  }
  /* fond la fin d'un extrait dans son début : la boucle n'a plus de couture. Les marges coupent le silence ajouté par le MP3 */
  coudre(b, fondu = .9, marge = .07) {
    const sr = b.sampleRate, m = Math.round(marge * sr), f = Math.round(fondu * sr), n = b.length - 2 * m - f, o = this.ctx.createBuffer(b.numberOfChannels, n, sr);
    for (let v = 0; v < b.numberOfChannels; v++) { const s = b.getChannelData(v), d = o.getChannelData(v); d.set(s.subarray(m, m + n)); for (let i = 0; i < f; i++) { const a = i / f * Math.PI / 2; d[i] = d[i] * Math.sin(a) + s[m + n + i] * Math.cos(a); } } return o;
  }
  /* boucle continue tirée d'un enregistrement (nom) ou d'un tampon. Muette tant qu'on n'a pas monté .n */
  boucle(quoi, { dest = this.entree, vitesse = 1, gain = 0 } = {}) {
    const n = this.g(gain), o = { n, v: vitesse, src: null, niveau: (x, tau = .15) => this.va(n.gain, x, tau), vitesse: (x, tau = .15) => { o.v = x; if (o.src) this.va(o.src.playbackRate, x, tau); } }; n.connect(dest);
    const pose = b => { const s = o.src = this.ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = o.v; s.connect(n); s.start(0, Math.random() * b.duration); };
    if (typeof quoi === 'string') this.ajouter([quoi]).then(() => { if (this.b[quoi]) pose((this.cousu ||= {})[quoi] ||= this.coudre(this.b[quoi])); }); else pose(quoi); return o;
  }
  /* son unique. attaque et chute en secondes ; rend le gain pour pouvoir le couper */
  coup(quoi, { dest = this.entree, gain = 1, vitesse = 1, quand = 0, de = 0, duree = 0, attaque = 0, chute = 0 } = {}) {
    const b = typeof quoi === 'string' ? this.b[quoi] : quoi; if (!b) return null; const t = Math.max(this.t, quand), s = this.ctx.createBufferSource(), n = this.g(gain), l = Math.min(duree || 1e9, (b.duration - de) / vitesse);
    s.buffer = b; s.playbackRate.value = vitesse; if (attaque) { n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(gain, t + attaque); } if (chute) { n.gain.setValueAtTime(gain, Math.max(t + attaque, t + l - chute)); n.gain.linearRampToValueAtTime(0, t + l); }
    s.connect(n); n.connect(dest); s.start(t, de); s.stop(t + l + .05); s.onended = () => n.disconnect(); return n;
  }
  oscille(f, type = 'sine', dest = null, gain = 0) { const o = this.ctx.createOscillator(), n = this.g(gain); o.type = type; o.frequency.value = f; o.connect(n); if (dest) n.connect(dest); o.start(); return { o, n }; }
  /* résonateurs en parallèle : une coque, une corde, une caverne. modes = [fréquence, sélectivité, gain] */
  modes(liste, dest) { const e = this.g(1), f = liste.map(([fr, q, a]) => { const b = this.filtre('bandpass', fr, q), n = this.g(a * Math.sqrt(q)); this.fil(e, b, n, dest); return { b, n, fr, q, a }; }); return { e, f }; }

  /* ---------- lieux ---------- */
  /* réponse d'un lieu : du bruit dont chaque octave s'éteint à son rythme, précédé d'échos francs [retard, gain, coupe-haut] */
  reponse({ rt = [3, 3, 2.6, 2, 1.2, .6], pre = .012, montee = .006, echos = [], larg = 1 }) {
    const sr = this.ctx.sampleRate, d = Math.max(...rt) * 1.05 + pre, b = this.vide(d, 2), F = [70, 190, 520, 1400, 3600, 9000], p0 = Math.round(pre * sr); let e = 0; const commun = new Float32Array(b.length); for (let i = 0; i < b.length; i++) commun[i] = Math.random() * 2 - 1;
    for (let v = 0; v < 2; v++) { const o = b.getChannelData(v), w = new Float32Array(b.length); for (let i = 0; i < w.length; i++) w[i] = larg * (Math.random() * 2 - 1) + (1 - larg) * commun[i];
      F.forEach((f, k) => { if (rt[k] <= 0) return; const om = 2 * Math.PI * Math.min(f, sr * .45) / sr, al = Math.sin(om) / 1.5, a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(om) / a0, a2 = (1 - al) / a0, kd = Math.exp(-6.91 / (rt[k] * sr)); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, en = 1; const fin = Math.min(b.length - p0, Math.ceil(rt[k] * sr)); for (let i = 0; i < fin; i++) { const x = w[i], y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; en *= kd; o[p0 + i] += y * en * Math.min(1, i / (montee * sr)) * (1 + k * .35); } });
      for (let i = 0; i < o.length; i++) e += o[i] * o[i]; }
    const n = Math.SQRT2 / Math.sqrt(e || 1); for (let v = 0; v < 2; v++) { const o = b.getChannelData(v); for (let i = 0; i < o.length; i++) o[i] *= n; for (const [r, g, fc] of echos) { const i0 = Math.round((r + (v ? .0007 : 0) * (r * 7 % 2 - 1)) * sr), k = 1 - Math.exp(-2 * Math.PI * fc / sr); let y = 0; for (let i = 0; i < sr * .05 && i0 + i < o.length; i++) { y += k * ((i ? 0 : 1) - y); o[i0 + i] += y * g * Math.min(9, 1 / k) * .5; } } } return b;
  }
  lieu(p, dest = this.entree, gain = 1) { const c = this.ctx.createConvolver(); c.normalize = false; c.buffer = this.reponse(p); const e = this.g(1), s = this.g(gain); this.fil(e, c, s, dest); return { e, s }; }

  /* ---------- hasard ---------- */
  /* scintillement en 1/f, toujours positif : la variabilité des flammes, du vent et des disques d'accrétion */
  static scintille(taus = [.12, .6, 3, 14], sig = .5) { const x = taus.map(() => 0), s = sig / Math.sqrt(taus.length); return dt => { let r = 0; for (let i = 0; i < x.length; i++) { const k = Math.min(1, dt / taus[i]); x[i] += -x[i] * k + s * Math.sqrt(2 * k) * Onde.normal(); r += x[i]; } return Math.exp(r - sig * sig / 2); }; }
  static normal() { return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283185 * Math.random()); }
  static db(d) { return 10 ** (d / 20); }
  /* tirage de Poisson : vrai en moyenne r fois par seconde */
  static tire(r, dt) { return Math.random() < 1 - Math.exp(-r * dt); }
}
window.Onde = Onde;
