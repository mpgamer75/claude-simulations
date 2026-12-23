/* Navigateur des essais : celui de Playwright s'il est installé, sinon Chrome ou Edge déjà présents sur la machine.
   Carte dédiée par défaut. GPU=integre : puce intégrée, avec Edge, car un réglage de Windows peut imposer la carte dédiée à Chrome. GPU=0 : rendu logiciel, sans carte graphique (très lent). */
const { chromium } = require('playwright');
module.exports = async (args = []) => {
  const g = process.env.GPU, a = [...args, '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', ...(g === '0' ? ['--use-gl=angle', '--use-angle=swiftshader'] : g === 'integre' ? ['--enable-gpu'] : ['--enable-gpu', '--force_high_performance_gpu'])]; let err;
  for (const channel of g === 'integre' ? ['msedge', undefined, 'chrome'] : [undefined, 'chrome', 'msedge']) try { return await chromium.launch({ channel, args: a }); } catch (e) { err = e; if (!/Executable doesn't exist|is not found|not found at/.test(e.message)) throw e; }
  throw err;
};
