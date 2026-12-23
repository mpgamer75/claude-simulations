'use strict';
/* Le vrai ciel : Voie lactée de la NASA (SVS 4851) et les 9 096 étoiles du catalogue Yale (BSC5).
   La carte est en coordonnées équatoriales, encodée en racine cubique ; les étoiles restent des points nets à tout grossissement. */
const Ciel = {
  N: 512,
  /* fonctions GLSL : voie(direction, pixel) et astres(direction, pixel, pixelDeRéférence, décalage) ; toutes lisent à un niveau explicite */
  GLSL: `
uniform sampler2D uGal,uEt;
vec3 voie(vec3 d,float px){vec2 q=vec2(.5-atan(d.y,d.x)/6.28318530718,.5-asin(clamp(d.z,-1.,1.))/3.14159265359);float W=float(textureSize(uGal,0).x);vec3 c=textureLod(uGal,q,clamp(log2(px*W/6.2832),0.,7.)).rgb;c=c*c*c*.4;return c*c/(c+.0035);}
vec3 teinte(float T){float t=clamp(T,1500.,32000.)/100.;vec3 c;c.r=t<66.?1.:1.293*pow(t-60.,-.1332);c.g=t<66.?.39008*log(t)-.63184:1.12989*pow(t-60.,-.0755);c.b=t>66.?1.:t<19.?0.:.54321*log(t-10.)-1.19625;c=clamp(c,0.,1.);return c*c;}
vec3 astres(vec3 d,float px,float p0,float g){if(px>.012)return vec3(0);vec3 a=abs(d);vec2 q=d.xy/(a.x+a.y+a.z);if(d.z<0.)q=(1.-abs(q.yx))*vec2(q.x<0.?-1.:1.,q.y<0.?-1.:1.);
 vec2 p=(q*.5+.5)*${512}.-.5;ivec2 i=ivec2(floor(p));vec3 c=vec3(0);float s=px*.62,k=min(p0*p0/(px*px),30.);
 for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec4 e=texelFetch(uEt,clamp(i+ivec2(x,y),ivec2(0),ivec2(511)),0);if(e.a<=0.)continue;vec3 z=e.xyz-d;float r2=dot(z,z)/(s*s);if(r2>24.)continue;float T=floor(e.a),f=22.*exp2(fract(e.a)*13.2877-10.6301);c+=teinte(T*g)*f*(exp(-r2)+min(f*.0006,.03)*exp(-r2*.12));}return c*k;}`,
  /* lance le téléchargement tout de suite ; charger() n'attend plus que la fin */
  prendre({ petit = false, base = '../commun/ciel/' } = {}) { return Ciel.enCours ||= Promise.all([fetch(base + (petit ? 'voie-lactee-2k.webp' : 'voie-lactee-4k.webp')).then(r => r.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })), fetch(base + 'etoiles.bin').then(r => r.arrayBuffer())]); },
  async charger(gl, o) {
    const [im, bin] = await Ciel.prendre(o);
    const gal = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gal); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); im.close && im.close();
    /* grille octaédrique : une étoile par case, la plus brillante l'emporte (le fichier est trié par éclat).
       a = température (partie entière) + éclat (partie décimale : (8 - magnitude) / 10) */
    const v = new Int16Array(bin), N = Ciel.N, D = new Float32Array(N * N * 4), S = [];
    for (let i = 0; i < v.length; i += 5) { let x = v[i], y = v[i + 1], z = v[i + 2]; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; const m = v[i + 3] / 1000, T = v[i + 4]; S.push([x, y, z, m, T]); const s = Math.abs(x) + Math.abs(y) + Math.abs(z); let a = x / s, b = y / s; if (z < 0) { const t = (1 - Math.abs(b)) * (a < 0 ? -1 : 1); b = (1 - Math.abs(a)) * (b < 0 ? -1 : 1); a = t; } const c = Math.min(N - 1, (a * .5 + .5) * N | 0), r = Math.min(N - 1, (b * .5 + .5) * N | 0), o = (r * N + c) * 4; if (D[o + 3]) continue; const f = Math.min(.999, Math.max(.001, (8 - m) / 10)); D[o] = x; D[o + 1] = y; D[o + 2] = z; D[o + 3] = Math.round(T) + f; }
    const et = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, et); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, N, N, 0, gl.RGBA, gl.FLOAT, D); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    return { gal, et, etoiles: S };
  }
};
