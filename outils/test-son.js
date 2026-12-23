/* Lance les quatre essais ensemble, puis avance et recule la caméra à travers le front : la détonation ne doit retentir qu'une fois par tir. */
const ouvrir = require('./navigateur.js'), { creer } = require('../serveur.js');
(async () => {
  const s = creer(); await new Promise(r => s.listen(0, '127.0.0.1', r)); const b = await ouvrir(); let ko = 0;
  await Promise.all(['trinity', 'licorne', 'bravo', 'tsar'].map(async id => {
    const c = await b.newContext({ viewport: { width: 200, height: 420 }, hasTouch: true, isMobile: true }), p = await c.newPage(), err = []; p.on('pageerror', e => err.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) err.push(m.text().slice(0, 300)); });
    await p.goto(`http://127.0.0.1:${s.address().port}/point-zero/`); await p.waitForFunction(() => window.__sim && __sim.frames().length > 20, null, { timeout: 100000 });
    await p.evaluate(() => { window.N = []; const o = __sim.snd.boom.bind(__sim.snd); __sim.snd.boom = (a, k, x) => { N.push([a, +__sim.S.t.toFixed(1), +k.toFixed(2), !!__sim.snd.bufs[a]]); o(a, k, x); }; });
    if (id !== 'trinity') await p.evaluate(id => document.querySelector(`[data-v=${id}]`).click(), id); await p.evaluate(() => { N.length = 0; document.getElementById('go').click(); });
    for (let k = 0; k < 420; k++) { await p.waitForTimeout(250); const q = await p.evaluate(() => { const S = __sim.S; if (S.boum) { S.zk = (S.zk || 0) + 1; S.zoom = S.zk % 2 ? .35 : 3; } return { zk: S.zk || 0, play: S.play }; }); if (q.zk > 16 || !q.play) break; }
    const n = await p.evaluate(() => N); if (n.length !== 1 || !n[0][3] || err.length) ko = 1; console.log(id.padEnd(8), n.length === 1 && n[0][3] && !err.length ? 'OK' : 'ÉCHEC', 'détonations :', n.length, n[0] ? `à T+${n[0][1]} s, force ${n[0][2]}, onde ${n[0][3] ? 'calculée' : 'absente'}` : '', err.join(' | ')); await c.close();
  }));
  await b.close(); s.close(); process.exit(ko);
})().catch(e => { console.log('ÉCHEC', e.message.split('\n')[0]); process.exit(1); });
