'use strict';
/* Son entièrement synthétisé, différent pour chaque essai. Muet jusqu'à l'arrivée du front.
   Tout s'étire comme W^(1/3) : la phase positive de Trinity dure environ une seconde, celle de Tsar Bomba plus de dix. */
function boomSamples(sr, site, prox = .5) {
  const W = site.W, k = W ** (1 / 3), kk = k ** .62, dur = Math.min(46, 15 + 3.2 * k ** .75), n = sr * dur | 0, L = new Float32Array(n), R = new Float32Array(n); let seed = (W * 7 + site.hob) | 0; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 2147483648 - 1; };
  const tp = Math.min(3.4, .20 * kk), f0 = 88 / k ** .30, fm = 520 / k ** .16, dec = 1 / (1 + .16 * k), mer = site.surf === 1, air = Math.exp(-(1 - prox) * 1.6);
  for (let c = 0; c < 2; c++) { const o = c ? R : L; let b1 = 0, b2 = 0, r1 = 0, r2 = 0, r3 = 0, m1 = 0, m2 = 0, ph = 0, am = .5, at = .5, h1 = 0, w1 = 0, w2 = 0, s1 = 0, s2 = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, x = rnd();
      // onde de Friedlander : p(t) = Ps (1 - t/t+) exp(-b t/t+), avec un temps de montée qui s'allonge loin de la source
      const rise = 1 - Math.exp(-t * (400 + 6000 * prox)), fr = (1 - t / tp) * Math.exp(-1.5 * t / tp) * rise * (t < tp * 6 ? 1 : 0);
      h1 += (x - h1) * .42; const crack = ((x - h1 * .5) * Math.exp(-t * 30 / (1 + .1 * k)) * 1.25 + (rnd() > .988 ? x : 0) * Math.exp(-t * 6 * dec) * .8) * (.25 + .95 * prox) * air;
      const f = f0 * .7 + 1700 * air * Math.exp(-t * 3.6 * dec), a = 1 - Math.exp(-6.283 * f / sr); b1 += (x - b1) * a; b2 += (b1 - b2) * a; const body = b2 * Math.exp(-t * 1.25 * dec) * 3.3;
      ph += 6.283 * (f0 * .36 + f0 * .72 * Math.exp(-t * 1.7 * dec)) / sr; const sub = Math.tanh(Math.sin(ph) * 2.6) * Math.exp(-t * .85 * dec) * .8;
      if (i % 1000 === 0) at = .30 + .70 * Math.abs(rnd()); am += (at - am) * (.00030 / kk + .00008);
      const a2 = 1 - Math.exp(-6.283 * (f0 * .8 + 130 * Math.exp(-t * .2)) / sr); r1 += (x - r1) * a2; r2 += (r1 - r2) * a2; r3 += (r2 - r3) * .0013; const env = Math.exp(-t * .20 * dec), rum = (r2 - r3) * am * 7.5 * (1 - Math.exp(-t * 4)) * env;
      const mf = 6.283 * (fm * .45 + fm * Math.exp(-t * .5 * dec)) / sr; m1 += mf * m2; m2 += mf * (x - m1 - .9 * m2); const mid = m2 * am * (.52 * Math.exp(-t * .45 * dec) + .16 * env);
      // vent d'aspiration de la phase négative ; embruns en mer
      const wf = 6.283 * (210 + 260 * Math.sin(Math.min(t / kk, 3) * 1.0)) / sr; w1 += wf * w2; w2 += wf * (x - w1 - .5 * w2); const suck = w2 * .11 * Math.max(0, Math.min(1, (t - tp * 1.4) / (tp * 1.6))) * Math.exp(-Math.max(0, t - tp * 3.2) * .5 * dec);
      let sp = 0; if (mer) { s1 += (x - s1) * .5; s2 += (s1 - s2) * .5; sp = (x - s2) * .055 * Math.max(0, Math.min(1, (t - .5) / 1.5)) * Math.exp(-t * .28 * dec); }
      o[i] = fr * .9 + crack + body + sub + rum + mid + suck + sp; } }
  // échos : montagnes dans le désert, falaises gelées lointaines, presque rien en pleine mer
  const ec = site.surf === 0 ? [[1.83, .34], [2.71, .25], [4.37, .2], [6.9, .13]] : site.surf === 2 ? [[3.4, .30], [5.9, .26], [9.3, .2], [14.2, .14]] : [[2.9, .07]];
  for (const o of [L, R]) { const s = o.slice(); ec.forEach(([d, g], q) => { const z = (d + (o === R ? .031 : 0)) * sr | 0; let y = 0; for (let i = z; i < n; i++) { y += (s[i - z] - y) * (.055 - .009 * q); o[i] += y * g * 2.2; } }); for (let i = 0; i < n; i++) o[i] = Math.tanh(o[i] * 1.15) * .93 * Math.min(1, (n - i) / (sr * 5)); }
  return [L, R];
}
if (typeof window !== 'undefined') window.Sound = class {
  constructor() { this.on = true; this.bufs = {}; this.surf = 0; }
  start() { const ctx = this.ctx; if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { } // iPhone : audible même avec le bouton silence
    const c = this.ctx = new C(), sr = c.sampleRate; c.resume(); this.master = c.createGain(); this.master.gain.value = this.on ? 1 : 0; const cp = c.createDynamicsCompressor(); cp.threshold.value = -9; cp.ratio.value = 5; cp.attack.value = .002; cp.release.value = .35; this.master.connect(cp); cp.connect(c.destination);
    const nb = this.noise = c.createBuffer(2, sr * 6, sr); for (let k = 0; k < 2; k++) { const d = nb.getChannelData(k); let a = 0, b = 0; for (let i = 0; i < d.length; i++) { const x = Math.random() * 2 - 1; a += (x - a) * .05; b += (x - b) * .004; d[i] = (a - b) * 1.6; } for (let i = 0; i < 4000; i++) { const w = i / 4000; d[i] = d[i] * w + d[d.length - 4000 + i] * (1 - w); } }
    const lay = (type, f, q, rate) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; s.loopEnd = 6 - 4000 / sr; s.playbackRate.value = rate; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(this.master); s.start(0, Math.random() * 4); return { b, g, s }; };
    this.w = lay('bandpass', 380, .8, 1); this.mer = lay('lowpass', 620, .5, 1.4); this.ro = lay('lowpass', 150, .7, .31); const lf = c.createOscillator(), lg = c.createGain(); lf.frequency.value = .13; lg.gain.value = 170; lf.connect(lg); lg.connect(this.w.b.frequency); lf.start(); const l2 = c.createOscillator(), g2 = c.createGain(); l2.frequency.value = .11; g2.gain.value = .10; l2.connect(g2); this.houle = g2; g2.connect(this.mer.g.gain); l2.start();
    if (this.onready) this.onready(sr); }
  recevoir(site, b) { if (!this.ctx) return; const q = this.ctx.createBuffer(2, b[0].length, this.ctx.sampleRate); q.getChannelData(0).set(b[0]); q.getChannelData(1).set(b[1]); this.bufs = { [site]: q }; }
  ambiance(site) { this.surf = site.surf; this.k = site.W ** (1 / 3); }
  set(g, r) { if (!this.ctx) return; const t = this.ctx.currentTime, S = (p, v, k) => p.setTargetAtTime(v, t, k), mer = this.surf === 1; S(this.w.g.gain, g * (this.surf === 2 ? 1.5 : mer ? .7 : 1), .3); S(this.mer.g.gain, mer ? .16 + .25 * g : 0, .5); S(this.houle.gain, mer ? .10 : 0, .5); S(this.ro.g.gain, r, .8); S(this.ro.b.frequency, 190 / (this.k || 3) ** .28, .8); }
  beep(hi) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.frequency.value = hi ? 1320 : 880; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.11, t + .008); g.gain.setValueAtTime(.11, t + (hi ? .4 : .1)); g.gain.exponentialRampToValueAtTime(.0001, t + (hi ? .5 : .16)); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + .6); }
  /* impulsion électromagnétique dans la radio, puis crépitement du détecteur */
  emp() { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.playbackRate.value = 2.5; f.type = 'highpass'; f.frequency.value = 1800; g.gain.setValueAtTime(1.3, t); g.gain.exponentialRampToValueAtTime(.05, t + .12); g.gain.exponentialRampToValueAtTime(.0001, t + .7); s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + .8); }
  clic() { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = 2400 + Math.random() * 900; g.gain.setValueAtTime(.035, t); g.gain.exponentialRampToValueAtTime(.0001, t + .006); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + .01); }
  boom(site, k) { const q = this.bufs[site]; if (!this.ctx || !q) return; this.stopBoom(); const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = q; f.type = 'lowpass'; f.frequency.value = 700 + 15500 * k * k; g.gain.value = .5 + .6 * k; s.connect(f); f.connect(g); g.connect(this.master); s.start(); this.cur = { s, g }; }
  stopBoom() { if (this.cur) { const { s, g } = this.cur, t = this.ctx.currentTime; g.gain.setTargetAtTime(0, t, .06); try { s.stop(t + .4); } catch (e) { } this.cur = null; } }
  mute(m) { this.on = !m; if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 1, this.ctx.currentTime, .05); }
};
if (typeof module !== 'undefined') module.exports = { boomSamples };
