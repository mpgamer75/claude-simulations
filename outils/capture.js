/* Captures d'écran à un instant donné, via les crochets de test de chaque page.
   npm install && npx playwright install chromium
   node outils/capture.js point-zero      "35 130" 1280x720 bravo   (temps en s, essai)
   node outils/capture.js mer-des-harpes  "20 60"                   (temps du film)
   node outils/capture.js la-traversee    "10 30"
   node outils/capture.js lanterne-noire  "-3 2 12"                 (négatif : avant l'extinction)
   node outils/capture.js trou-noir-kerr  "0"
   Images dans captures/. QUALITE=telephone ou ordinateur force le profil. GPU=1 utilise la carte graphique ; sinon rendu logiciel (lent, mais reproductible). */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { creer } = require('../serveur.js');
const [projet, liste = '0', taille = '1280x720', essai = 'trinity'] = process.argv.slice(2), N = +process.env.N || 7, cache = `document.getElementById('hero').style.display='none';`;
const JS = {
  'point-zero': t => `new Promise(r=>{const i=setInterval(()=>{const q=__sim;if(q.frames().length<180)return;clearInterval(i);${cache}document.getElementById('panel').classList.add('in');q.setT(${t});for(let k=0;k<${N};k++)q.render(-1,k/(k+1));q.hud();r()},100)})`,
  'mer-des-harpes': t => `(()=>{const {M,S,FILM}=__erg;document.body.dataset.m='film';${cache}S.t=${t}+20;const r=FILM.at(S,${t});S.fade=1;S.bolt=0;S.flash=0;M.size(innerWidth,innerHeight);__erg.reset();__erg.draw(${N})})()`,
  'la-traversee': t => `(()=>{const v=__tv;document.body.dataset.m='film';${cache}v.q=1;v.S.t=${t}+5;v.S.T=${t};v.etat(${t});v.plan(${t});v.S.fade=1;v.S.hit=0;v.S.wh=0;v.fresh();for(let k=0;k<${N};k++)v.draw(k/(k+1))})()`,
  'lanterne-noire': t => `(()=>{const L=__ln;document.body.dataset.m='jeu';${cache}L.q=1;L.S.t=${t}+5;L.S.T=${t}<0?L.TF()+(${t}):${t};L.S.X=null;L.S.cut=0;L.lab(null);L.S.wh=L.S.hit=0;L.vue('auto');L.K.go=0;L.K.snap=1;L.avance(0);L.K.yaw=.9;L.camera(.01);L.fresh();for(let k=0;k<${N};k++)L.draw(k/(k+1));L.hud()})()`,
  'trou-noir-kerr': () => `(()=>{for(let k=0;k<${N};k++)__bh.render(k/(k+1));__bh.hud()})()` };
if (!JS[projet]) { console.error('Projets : ' + Object.keys(JS).join(', ')); process.exit(1); }
(async () => {
  const [w, h] = taille.split('x').map(Number), s = creer(); await new Promise(r => s.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: process.env.GPU ? ['--ignore-gpu-blocklist'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let ko = 0; try {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +process.env.DPR || 1 });
    p.on('pageerror', e => { ko = 1; console.log('ERREUR', e.message); }); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) { ko = 1; console.log('CONSOLE', m.text().slice(0, 900)); } });
    await p.addInitScript('window.__test=1'); await p.goto(`http://127.0.0.1:${s.address().port}/${projet}/${process.env.QUALITE ? '?qualite=' + process.env.QUALITE : ''}`); await p.waitForFunction(() => window.__sim || window.__bh || window.__erg || window.__tv || window.__ln, null, { timeout: 150000 });
    if (projet === 'point-zero') await p.evaluate(id => { __sim.setSite(id); __sim.buildSky('reel'); }, essai);
    const d = path.join(__dirname, '..', 'captures'); fs.mkdirSync(d, { recursive: true });
    for (const t of liste.trim().split(/\s+/).map(Number)) { await p.evaluate(JS[projet](t)); await p.waitForTimeout(700); const f = path.join(d, `${projet}${projet === 'point-zero' ? '-' + essai : ''}-${t}.png`); await p.screenshot({ path: f, timeout: 120000 }); console.log(f); }
  } finally { await b.close(); s.close(); } process.exit(ko);
})().catch(e => { console.error(e.message); process.exit(1); });
