// Petit serveur local sans dépendance : node serveur.js [port]
const http = require('http'), fs = require('fs'), path = require('path');
const RACINE = __dirname, TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml' };
const creer = () => http.createServer((q, r) => {
  let u; try { u = decodeURIComponent(q.url.split('?')[0]); } catch { r.writeHead(400); return r.end(); }
  let f = path.normalize(path.join(RACINE, u)); const rel = path.relative(RACINE, f);
  if (rel.startsWith('..') || path.isAbsolute(rel) || rel.split(path.sep).some(x => x.startsWith('.'))) { r.writeHead(403); return r.end(); }
  fs.stat(f, (e, s) => {
    if (!e && s.isDirectory()) { if (!u.endsWith('/')) { r.writeHead(302, { location: u + '/' }); return r.end(); } f = path.join(f, 'index.html'); }
    fs.readFile(f, (e2, d) => { if (e2) { r.writeHead(404); return r.end('404'); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(d); });
  });
});
module.exports = { creer };
if (require.main === module) {
  // --telephone ouvre l'accès au réseau local (même Wi-Fi)
  const args = process.argv.slice(2), tel = args.includes('--telephone'), port = +args.find(a => /^\d+$/.test(a)) || 8080, hote = tel ? '0.0.0.0' : '127.0.0.1';
  creer().on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Le port ${port} est déjà pris. Essaie : node serveur.js ${port + 1}` : e.message); process.exit(1); }).listen(port, hote, () => {
    console.log(`Ordinateur : http://localhost:${port}`); if (!tel) return console.log('Téléphone  : relance avec  npm run telephone');
    for (const l of Object.values(require('os').networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`Téléphone  : http://${l.address}:${port}   (même Wi-Fi)`);
  });
}
