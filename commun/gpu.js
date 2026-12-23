'use strict';
/* Carte graphique : quelle puce dessine vraiment la page, quel palier de qualité choisir, combien de temps prend une image.
   Chrome sous Windows ignore powerPreference : un portable à deux puces dessine sur la puce intégrée tant qu'on ne le force pas
   (Lancer.bat, ou Paramètres > Affichage > Graphiques). La pastille en haut à droite dit la vérité. */
const Gpu = (() => {
  const force = new URLSearchParams(location.search).get('qualite');
  const tel = (force || (matchMedia('(pointer:coarse)').matches ? 'telephone' : 'ordinateur')) === 'telephone';
  const G = { tel, nom: '', dedie: false, logiciel: false, palier: tel ? 0 : 1 };

  G.lire = gl => {
    const e = gl.getExtension('WEBGL_debug_renderer_info'), brut = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    let n = brut; const m = brut.match(/^ANGLE \(([^,]+), (.+?)(?: \(0x[0-9A-F]+\))?(?: Direct3D.*| OpenGL.*|, .*)?\)$/i); if (m) n = m[2];
    n = n.replace(/\((R|TM)\)/gi, '').replace(/ANGLE Metal Renderer: /i, '').replace(/\s+(Laptop GPU|vs_.*|Direct3D.*)$/i, '').replace(/\s+/g, ' ').trim();
    G.nom = n; G.logiciel = /swiftshader|llvmpipe|basic render|software/i.test(brut);
    G.dedie = !G.logiciel && /nvidia|geforce|rtx|gtx|quadro|radeon (rx|pro)|\barc\b|apple m\d/i.test(brut);
    G.palier = tel ? 0 : force === 'ultra' || G.dedie ? 2 : 1; return G;
  };

  /* compile tous les programmes en parallèle sans bloquer la page, puis relève leurs uniformes.
     sources : { nom: fragment } ou { nom: [vertex, fragment] } ; progres(k) suit l'avancement de 0 à 1 */
  G.compiler = async (gl, sources, vsCommun, { attributs = ['a'], progres } = {}) => {
    const x = gl.getExtension('KHR_parallel_shader_compile'), L = Object.entries(sources).map(([nom, s]) => { const [v, f] = Array.isArray(s) ? s : [vsCommun, s], p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].map(([t, q]) => { const o = gl.createShader(t); gl.shaderSource(o, q); gl.compileShader(o); gl.attachShader(p, o); return o; }); attributs.forEach((a, i) => [].concat(a).forEach(n => gl.bindAttribLocation(p, i, n))); gl.linkProgram(p); return { nom, p, sh }; });
    if (x) for (;;) { const n = L.filter(l => gl.getProgramParameter(l.p, x.COMPLETION_STATUS_KHR)).length; progres && progres(n / L.length); if (n === L.length) break; await new Promise(r => setTimeout(r, 16)); }
    const R = {}; for (const { nom, p, sh } of L) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const m = nom + ' : ' + sh.map(o => gl.getShaderInfoLog(o)).join('') + gl.getProgramInfoLog(p); console.error(m); throw new Error(m); } sh.forEach(o => gl.deleteShader(o)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace(/\[0\]$/, '')] = { l: gl.getUniformLocation(p, a.name), t: a.type, n: a.size }; } R[nom] = { p, u }; }
    return R;
  };
  /* voile de chargement : titre déjà lisible, fine barre qui avance */
  G.voile = () => { const st = document.createElement('style'); st.textContent = '#charge{position:fixed;inset:0;z-index:3;display:grid;place-items:center;background:#050508;transition:opacity .9s;pointer-events:none}#charge i{width:min(260px,60vw);height:2px;background:rgba(255,255,255,.14);overflow:hidden}#charge i::after{content:"";display:block;height:100%;background:#fff;transform:scaleX(var(--k,0));transform-origin:0 0;transition:transform .35s}#charge.fini{opacity:0}'; document.head.append(st); const d = document.createElement('div'); d.id = 'charge'; d.innerHTML = '<i></i>'; d.setAttribute('role', 'status'); d.setAttribute('aria-label', 'Chargement'); document.body.append(d); return { k(v) { d.firstChild.style.setProperty('--k', v); }, fin() { d.firstChild.style.setProperty('--k', 1); d.classList.add('fini'); setTimeout(() => d.remove(), 1000); } }; };

  /* temps réel passé par la carte sur une image ; à défaut, intervalle entre deux images */
  G.Chrono = class {
    constructor(gl) { this.gl = gl; this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.file = []; this.ms = 0; this.dt = 16; this.vu = 0; }
    debut() { if (!this.x || this.q || this.file.length > 4) return; this.q = this.gl.createQuery(); this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, this.q); }
    fin(dtms) { const { gl, x } = this; this.dt += (dtms - this.dt) * .06; if (!x) { this.ms = this.dt; this.vu++; return; } if (this.q) { gl.endQuery(x.TIME_ELAPSED_EXT); this.file.push(this.q); this.q = null; }
      while (this.file.length && gl.getQueryParameter(this.file[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.file.shift(), t = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); if (!gl.getParameter(x.GPU_DISJOINT_EXT) && t > 0 && t < 2000) { this.ms = this.vu++ ? this.ms + (t - this.ms) * .10 : t; } } }
    get ips() { return 1000 / this.dt; } };

  /* qualité adaptative : garde l'image sous le budget, sans confondre le mode économie d'un iPhone (30 images/s) avec un manque de puissance */
  G.Regul = class {
    constructor(chrono, { q, min, max = 1, budget = tel ? 26 : 13.5 }) { Object.assign(this, { c: chrono, q, min, max, budget, n: 0, haut: 0, bloque: false }); }
    pas(change) { if (this.bloque || ++this.n < 45) return; this.n = 0; const c = this.c, sansChrono = !c.x, t = c.ms, b = sansChrono ? (tel ? 37 : 24) : this.budget; if (!c.vu) return;
      if (t > b && this.q > this.min) { this.haut = 0; this.q = Math.max(this.min, this.q * Math.max(.62, Math.sqrt(b * .88 / t))); change(this.q); }
      else if (t < b * (sansChrono ? .74 : .60) && this.q < this.max && ++this.haut > 2) { this.haut = 0; this.q = Math.min(this.max, this.q * 1.12); change(this.q); } } };

  /* pastille : nom de la carte et cadence ; un clic explique comment passer sur la carte dédiée */
  G.pastille = (chrono, lireQ) => {
    if (tel) return { maj() { } };
    const st = document.createElement('style'); st.textContent = `
#gpu{position:fixed;top:max(14px,env(safe-area-inset-top,0px));right:max(14px,env(safe-area-inset-right,0px));z-index:5;display:flex;align-items:center;gap:8px;min-height:32px;padding:0 12px;border:1px solid rgba(255,255,255,.18);border-radius:16px;background:rgba(10,10,16,.5);color:#f1f1f5;font-size:13px;line-height:1;cursor:pointer;opacity:.82;transition:opacity .3s;font-variant-numeric:tabular-nums}
#gpu:hover,#gpu:focus-visible{opacity:1}#gpu i{width:8px;height:8px;border-radius:50%;background:#5fd38a}#gpu.lent i{background:#ffb454}body:is(.nu,.bare,.sans-ui) #gpu{opacity:0;pointer-events:none}
#gpuD{width:min(560px,92vw);border:0;border-radius:14px;padding:24px 26px 26px;background:#f3f2f6;color:#15141c;margin:auto;max-height:88dvh;overflow:auto;user-select:text;-webkit-user-select:text;font-size:16px;line-height:1.5}#gpuD::backdrop{background:rgba(3,3,8,.6)}#gpuD h2{margin:0 0 10px;font-size:26px;line-height:1.1;letter-spacing:-.01em}#gpuD p{margin:0 0 10px}#gpuD ol{margin:0 0 12px;padding-left:22px}#gpuD button{min-height:44px;padding:0 20px;border:0;border-radius:22px;background:#15141c;color:#fff;font:inherit;cursor:pointer}`;
    document.head.append(st);
    const b = document.createElement('button'); b.id = 'gpu'; b.type = 'button'; if (!G.dedie) b.className = 'lent'; b.innerHTML = '<i></i><span></span>'; b.setAttribute('aria-label', 'Carte graphique utilisée'); document.body.append(b);
    const d = document.createElement('dialog'); d.id = 'gpuD'; const nom = document.createElement('b'); nom.textContent = G.nom;
    d.innerHTML = G.dedie ? '<h2>Carte dédiée en service</h2><p>Cette page est dessinée par <span></span>.</p><p id="gpuT"></p><button>Fermer</button>'
      : `<h2>La carte dédiée ne travaille pas</h2><p>Cette page est dessinée par <span></span>${G.logiciel ? ', sans carte graphique' : ', la puce intégrée au processeur'}. Sur un portable à deux puces, le navigateur la choisit par défaut, même quand la page demande la plus puissante.</p><p>Deux façons de passer sur la carte NVIDIA ou AMD :</p><ol><li>Fermez cet onglet et ouvrez <b>Lancer.bat</b>, à la racine du projet.</li><li>Ou, pour tout le navigateur : Paramètres Windows, Système, Affichage, Graphiques, choisissez votre navigateur, Options, Hautes performances. Puis redémarrez-le.</li></ol><p id="gpuT"></p><button>Fermer</button>`;
    d.querySelector('span').append(nom); document.body.append(d); b.onclick = () => d.showModal(); d.querySelector('button').onclick = () => d.close(); d.onclick = e => { if (e.target === d) d.close(); };
    let vu = 0; const s = b.querySelector('span'), t = d.querySelector('#gpuT');
    return { maj(now) { if (now - vu < 500) return; vu = now; const i = Math.round(chrono.ips); s.textContent = G.nom + ' · ' + i + ' i/s'; if (d.open) t.textContent = `Cadence : ${i} images par seconde. ` + (chrono.x ? `Calcul d'une image : ${chrono.ms.toFixed(1).replace('.', ',')} ms. ` : '') + `Échelle de rendu : ${Math.round((lireQ ? lireQ() : 1) * 100)} %.`; } }; };
  return G;
})();
