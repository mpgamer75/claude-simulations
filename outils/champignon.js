// Teste le solveur de Point zéro sans navigateur : node outils/champignon.js trinity|licorne|bravo|tsar ['{"cn":0.005}']
const { SITES, solve } = require('../point-zero/solver.js'), id = process.argv[2] || 'trinity', S = SITES[id];
if (!S) { console.error('Essai inconnu. Choix : ' + Object.keys(SITES).join(', ')); process.exit(1); }
const T = [20, 60, 120, 180, 360, 420], t0 = Date.now(); let q = 0;
for (const f of solve(S, JSON.parse(process.argv[3] || '{}'))) while (q < T.length && f.t >= T[q] - .5) console.log(`t = ${T[q++]} s   sommet ${(f.top / 1e3).toFixed(1)} km   largeur ${(2 * f.rad / 1e3).toFixed(1)} km`);
console.log('Observé : ' + S.ref.map(([t, h]) => `${h} km à ${t} s`).join(', ') + `   (calcul : ${Date.now() - t0} ms)`);
