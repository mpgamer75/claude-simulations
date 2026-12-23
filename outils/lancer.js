/* Ouvre les simulations sur la carte graphique dédiée (NVIDIA ou AMD).
   Chrome, Edge et Brave ignorent la demande « haute performance » d'une page sur un portable à deux puces ; l'option
   --force_high_performance_gpu les y oblige. Elle n'agit qu'au démarrage du navigateur : on ouvre donc une fenêtre à part,
   avec son propre profil dans .navigateur/, sans toucher à votre navigateur habituel ni à ses réglages.
   node outils/lancer.js [dossier]    exemple : node outils/lancer.js trou-noir-kerr */
const { spawn } = require('child_process'), fs = require('fs'), path = require('path'), { creer } = require('../serveur.js');
const racine = path.join(__dirname, '..'), page = (process.argv[2] || '').replace(/[^a-z-]/g, ''), E = process.env;
const trouve = () => { if (process.platform !== 'win32') return null; const L = ['Google\\Chrome\\Application\\chrome.exe', 'Microsoft\\Edge\\Application\\msedge.exe', 'BraveSoftware\\Brave-Browser\\Application\\brave.exe']; for (const n of L) for (const b of [E.ProgramFiles, E['ProgramFiles(x86)'], E.LOCALAPPDATA]) if (b && fs.existsSync(path.join(b, n))) return path.join(b, n); return null; };
const ecoute = p => new Promise((ok, ko) => { const s = creer(); s.once('error', e => e.code === 'EADDRINUSE' && p < 8100 ? ecoute(p + 1).then(ok, ko) : ko(e)); s.listen(p, '127.0.0.1', () => ok({ s, p })); });
(async () => {
  const { s, p } = await ecoute(8080), url = `http://localhost:${p}/${page ? page + '/' : ''}`, nav = trouve();
  if (!nav) { console.log(`Ouvrez ${url} dans votre navigateur. (Aucun Chrome, Edge ou Brave trouvé pour choisir la carte dédiée.)`); return; }
  const f = spawn(nav, ['--user-data-dir=' + path.join(racine, '.navigateur'), '--force_high_performance_gpu', '--no-first-run', '--no-default-browser-check', '--start-maximized', url], { stdio: 'ignore' });
  console.log(`Simulations ouvertes sur la carte dédiée : ${url}\nLa pastille en haut à droite de chaque page affiche la carte utilisée.\nFermez la fenêtre du navigateur, ou celle-ci, pour arrêter.`);
  f.on('exit', () => { s.close(); process.exit(0); }); f.on('error', e => { console.error(e.message); process.exit(1); });
})().catch(e => { console.error(e.message); process.exit(1); });
