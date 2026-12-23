/* Ouvre chaque simulation comme un ordinateur puis comme un iPhone, la lance, et vérifie : aucune erreur, image non vide, bon profil.
   BASE=http://adresse:port/ teste un autre serveur (réseau local, GitHub Pages). */
const ouvrir = require('./navigateur.js'), fs = require('fs'), path = require('path'), { creer } = require('../serveur.js');
const DEPART = { 'point-zero': '#go', 'trou-noir-kerr': null, 'mer-des-harpes': '#roam', 'la-traversee': '#film', 'lanterne-noire': '#go' };
const APPAREILS = { ordinateur: { viewport: { width: 640, height: 400 } }, telephone: { viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1' } };
(async () => {
  let s = null, base = process.env.BASE; if (!base) { s = creer(); await new Promise(r => s.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${s.address().port}/`; }
  const b = await ouvrir(), d = path.join(__dirname, '..', 'captures'); fs.mkdirSync(d, { recursive: true }); let ko = 0;
  const file = Object.entries(APPAREILS).flatMap(([nom, opt]) => Object.entries(DEPART).map(([sim, bouton]) => [nom, opt, sim, bouton])), un = async ([nom, opt, sim, bouton]) => {
    const c = await b.newContext(opt), p = await c.newPage(), err = []; let note = '';
    p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) err.push(m.text().slice(0, 300)); }); p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base) && !/favicon/.test(r.url())) err.push(r.status() + ' ' + r.url()); });
    try {
      await p.goto(base + sim + '/'); await p.waitForFunction(() => window.__sim || window.__bh || window.__erg || window.__tv || window.__ln, null, { timeout: 120000 }); if (bouton) await p.click(bouton, { timeout: 60000 }); await p.waitForTimeout(+process.env.ATTENTE || 9000);
      const prof = await p.evaluate(() => matchMedia('(pointer:coarse)').matches ? 'telephone' : 'ordinateur'); if (prof !== nom) err.push('profil ' + prof);
      const png = await p.screenshot({ path: path.join(d, `lancement-${sim}-${nom}.png`), timeout: 120000 }); note = Math.round(png.length / 1024) + ' Ko'; if (png.length < 15000) err.push('image presque vide');
      if (await p.evaluate(() => { const f = document.getElementById('fail'); return !!f && !f.hidden && getComputedStyle(f).display !== 'none'; })) err.push("message d'échec affiché");
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) err.push('déborde en largeur');
    } catch (e) { err.push(e.message.split('\n')[0]); }
    if (err.length) ko = 1; console.log(nom.padEnd(11), sim.padEnd(16), err.length ? 'ÉCHEC ' + [...new Set(err)].join(' | ') : 'OK', note); await c.close();
  };
  await Promise.all([0, 1, 2].map(async () => { while (file.length) await un(file.shift()); })); // trois pages à la fois
  await b.close(); if (s) s.close(); process.exit(ko);
})().catch(e => { console.error(e.message); process.exit(1); });
