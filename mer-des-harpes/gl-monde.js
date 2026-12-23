'use strict';
/* La mer des Harpes — shaders du monde. WebGL2 brut, aucune bibliothèque. Unités : mètres, radiance relative. */
const VS = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const H0 = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DShadow;
#define PI 3.14159265359
// niveau de détail toujours explicite : aucune dérivée implicite dans les boucles (indispensable sous Direct3D)
#define texture(s,p) textureLod(s,p,0.)
float sat(float x){return clamp(x,0.,1.);}
float h11(float n){return fract(sin(n*127.1)*43758.5453);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
const HEAD = H0 + `in vec2 v;layout(location=0) out vec4 o;
`;
/* ---------- physique des dunes (portage GPU du modèle de saltation) ---------- */
const SIM = {
  /* enveloppe de séparation du vent, par sauts de 1, 2, 4… : S = max(h, h_amont - d.tan 14°). Canal G : distance à la crête */
  sep0: HEAD + `uniform sampler2D uH;void main(){o=vec4(texture(uH,v).r,0.,0.,1.);}`,
  sep: HEAD + `uniform sampler2D uS;uniform vec2 uW;uniform float uK,uTn,uIn;void main(){vec2 c=texture(uS,v).rg,b=texture(uS,v-uW*uK*uIn).rg;float a=b.r-uTn*uK;o=a>c.r?vec4(a,b.g+uK,0.,1.):vec4(c,0.,1.);}`,
  flux: HEAD + `uniform sampler2D uH,uS,uQ;uniform vec2 uW;uniform float uIn,uDx;void main(){float h=texture(uH,v).r,S=texture(uS,v).r;vec2 e=vec2(uIn,0.);
 float hs=textureLod(uS,v,1.).r,hb=textureLod(uS,v,log2(480./uDx)-1.6).r;float sl=((textureLod(uS,v+e.xy,0.).r-textureLod(uS,v-e.xy,0.).r)*uW.x+(textureLod(uS,v+e.yx,0.).r-textureLod(uS,v-e.yx,0.).r)*uW.y)/(2.*uDx);
 float ta=clamp(1.+2.6*(hs-hb)/100.+1.3*sl,0.,3.2),m=1.-clamp((S-h)/.6,0.,1.);float qs=pow(ta,1.5)*m*min(1.,h/1.5);float up=texture(uQ,v-uW*uIn).r,r=uDx/80.;if(qs<up)r=max(r,.55);o=vec4(up+(qs-up)*r,0.,0.,1.);}`,
  move: HEAD + `uniform sampler2D uH,uQ,uT;uniform vec2 uW;uniform float uIn,uM0;void main(){float d=texture(uQ,v).r-texture(uQ,v-uW*uIn).r;float h=max(0.,texture(uH,v).r-clamp(d*2.,-1.2,1.2));float m=textureLod(uT,vec2(.5),20.).r;o=vec4(h*(1.+clamp((uM0-m)/uM0,-.01,.01)*.1),0.,0.,1.);}`,
  aval: HEAD + `uniform sampler2D uH;uniform float uIn,uDx;void main(){float a=texture(uH,v).r,f=0.,cr=.64*uDx;for(int e=-1;e<2;e++)for(int g=-1;g<2;g++){if(e==0&&g==0)continue;float L=(e!=0&&g!=0)?1.41421:1.,w=L>1.2?.5:1.;float d=texture(uH,v+vec2(e,g)*uIn).r-a,l=cr*L;if(d>l)f+=(d-l)*w/L;else if(d<-l)f+=(d+l)*w/L;f+=d*w/L*.0035;}o=vec4(a+f*.16,0.,0.,1.);}`,
  /* terrain prêt à l'emploi : hauteur, gradient, profondeur sous l'enveloppe */
  pack: HEAD + `uniform sampler2D uH,uS;uniform float uIn,uDx;void main(){float t[9];int k=0;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++)t[k++]=texture(uH,v+vec2(i,j)*uIn).r;
 float gx=(t[2]-t[0]+4.*(t[5]-t[3])+t[8]-t[6])/(12.*uDx),gz=(t[6]-t[0]+4.*(t[7]-t[1])+t[8]-t[2])/(12.*uDx);o=vec4(t[4],gx,gz,max(0.,texture(uS,v).r-t[4]));}`,
  /* hauteur d'ombre : au-dessous de Hs(x), le point est à l'ombre du relief. log2(N) passes au lieu d'un lancer de rayon */
  sh0: HEAD + `uniform sampler2D uTa;void main(){o=vec4(texture(uTa,v).r,0.,0.,1.);}`,
  sh: HEAD + `uniform sampler2D uS;uniform vec2 uL;uniform float uK,uTn,uIn;void main(){vec2 c=texture(uS,v).rg,b=texture(uS,v+uL*uK*uIn).rg;float a=b.r-uTn*uK;o=a>c.r?vec4(a,b.g+uK,0.,1.):vec4(c,0.,1.);}`,
  shp: HEAD + `uniform sampler2D uS,uTa,uSep;void main(){float h=texture(uTa,v).r;vec2 s=texture(uS,v).rg;float ao=1.;for(int i=2;i<7;i++)ao-=max(0.,textureLod(uTa,v,float(i)).r-h)*.017*pow(.62,float(i-2))*2.;o=vec4(max(0.,s.r-h),clamp(ao,.25,1.),texture(uSep,v).g,s.g);}`
};
const NOISE3 = HEAD + `uniform float z;
vec3 h3(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673U,3812015801U,2798796415U);uint n=q.x^q.y^q.z;return vec3(uvec3(n)*uvec3(1597334673U,3812015801U,2798796415U))/4294967295.;}
float wor(vec3 p,float f){p*=f;vec3 i=floor(p),w=fract(p);float d=9.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){vec3 g=vec3(a,b,c),k=mod(i+g,f);vec3 r=g+h3(k+f*7.)-w;d=min(d,dot(r,r));}return 1.-min(1.,sqrt(d));}
float gr(vec3 p,float f){p*=f;vec3 i=floor(p),w=fract(p),u=w*w*w*(w*(w*6.-15.)+10.);float r=0.;for(int a=0;a<2;a++)for(int b=0;b<2;b++)for(int c=0;c<2;c++){vec3 g=vec3(a,b,c),q=h3(mod(i+g,f)+f*3.)*2.-1.;vec3 m=mix(1.-u,u,g);r+=m.x*m.y*m.z*dot(q,w-g);}return r;}
void main(){vec3 p=vec3(v,z);float a=wor(p,4.)*.6+wor(p,8.)*.28+wor(p,16.)*.12,b=wor(p,9.)*.55+wor(p,18.)*.3+wor(p,32.)*.15;float c=gr(p,3.)*.6+gr(p,6.)*.3+gr(p,12.)*.15,d=gr(p+.37,5.)*.6+gr(p+.37,10.)*.3+gr(p+.37,22.)*.18;o=vec4(a,b,c*.8+.5,d*.8+.5);}`;

/* ---------- atmosphère : diffusion simple Rayleigh + poussière, intégrée dans une table ---------- */
const ATM = `
const vec3 bR=vec3(5.2e-3,11.6e-3,25.5e-3);uniform float uDst; // poussière en suspension
vec3 bMs(){return vec3(6.6e-3,5.3e-3,3.7e-3)*uDst;}vec3 bMa(){return vec3(.5e-3,1.5e-3,3.4e-3)*uDst;}
#define RG 6371.
#define RT 6460.
vec2 od(float h,float mu){float r=RG+h,b=r*mu,L=-b+sqrt(b*b-r*r+RT*RT);vec2 s=vec2(0);for(int i=0;i<7;i++){float x=(float(i)+.5)/7.,t=L*x*x,dt=L*2.*x/7.,y=sqrt(r*r+t*t+2.*r*t*mu)-RG;if(y<-12.)return vec2(1e5);y=max(y,0.);s+=vec2(exp(-y/8.4),exp(-y/2.1))*dt;}return s;}
vec3 trn(vec2 d){return exp(-(bR*d.x+(bMs()+bMa())*d.y));}`;
const SKYLUT = HEAD + ATM + `uniform float uSunY,uE;
void main(){float az=v.x*PI,q=v.y*2.-1.,y=sign(q)*q*q;float e=max(y,.0),cs=sqrt(max(0.,1.-uSunY*uSunY)),mu=cos(az)*cs*sqrt(1.-e*e)+e*uSunY;float r0=RG+.12,b=r0*e,L=-b+sqrt(b*b-r0*r0+RT*RT);vec2 a=vec2(0);vec3 c=vec3(0);
 float pr=.0597*(1.+mu*mu),g=.76,g2=.35,pm=.0796*(.72*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)+.28*(1.-g2*g2)/pow(1.+g2*g2-2.*g2*mu,1.5));
 for(int i=0;i<22;i++){float x=(float(i)+.5)/22.,t=L*x*x*x,dt=L*3.*x*x/22.,r=sqrt(r0*r0+t*t+2.*r0*t*e),h=r-RG;vec2 d=vec2(exp(-h/8.4),exp(-h/2.1))*dt;a+=d;float sm=(r0*uSunY+t*mu)/r;vec3 T=trn(od(h,sm)),V=trn(a);
  vec3 ms=(T*.55+.45*vec3(T.r*.6+T.g*.4))*.036;c+=V*(bR*d.x*(T*pr+ms)+bMs()*d.y*(T*pm+ms*1.1));}
 c*=uE*5.2;if(y<0.)c*=mix(vec3(1.),vec3(.42,.34,.28),sat(-y*3.5));o=vec4(c,1.);}`;

/* ---------- fonctions partagées par tous les shaders de la scène ---------- */
const SCN = `
uniform sampler2D uTa,uTb,uSky,uRip,uRock,uVo;uniform sampler3D uN;uniform sampler2DShadow uSm,uSp;uniform mat4 uSmM,uSpM;
uniform vec3 uRo,uFw,uRt,uUp,uSun,uSunC,uAmb,uL,uLc,uPl;uniform vec2 uTan,uRes,uJit,uWind,uFront;uniform float uTime,uPix,uWs,uVis,uNight,uStorm,uFlash,uSmOn;uniform vec3 uFlP;
#define TILE 6144.
vec3 ray(vec2 q){vec2 n=(q+uJit/uRes)*2.-1.;return normalize(uFw+uRt*n.x*uTan.x+uUp*n.y*uTan.y);}
// relief à grande échelle, non périodique : brise la répétition de la tuile simulée
vec2 mac(vec2 p){return vec2(.93+.17*sin(p.x*.00037+1.7*sin(p.y*.00029))*sin(p.y*.00041+2.),16.*sin(p.x*.00023+.8)*sin(p.y*.00027+.3)+16.);}
float rkm(vec2 p){float d=length(p-vec2(400.,-900.));return smoothstep(7200.,11500.,d);}
float rock(vec2 p){float k=rkm(p);if(k<=0.)return -50.;float r=texture(uRock,p/39000.+.31).r;r=smoothstep(.40,.74,r);float st=r*7.;st=(floor(st)+smoothstep(.0,.42,fract(st)))/7.;return mix(-60.,mix(r,st,.75)*780.-34.,k);}
float hgt(vec2 p){vec2 m=mac(p);return texture(uTa,p/TILE).r*m.x+m.y;}
float hgtL(vec2 p){vec2 m=mac(p);return textureLod(uTa,p/TILE,0.).r*m.x+m.y;}
vec3 sky(vec3 d){float e=clamp(d.y,-1.,1.),y=e>=0.?.5+.5*sqrt(e):.5-.5*sqrt(-e);vec2 s=normalize(uSun.xz+1e-5),q=normalize(d.xz+1e-5);float x=acos(clamp(dot(s,q),-1.,1.))/PI;return textureLod(uSky,vec2(.5/256.+x*255./256.,.5/128.+y*127./128.),0.).rgb;}
// ombre des objets : carte fine près de la caméra, carte large au-delà
float meshSh(vec3 p,float r){if(uSmOn<.5)return 1.;vec3 c=(uSpM*vec4(p,1.)).xyz*.5+.5;vec2 b=abs(c.xy-.5);float s=0.;
 float an=ign(gl_FragCoord.xy+uJit*41.)*6.283;vec2 ro=vec2(cos(an),sin(an));if(max(b.x,b.y)<.485){c.z-=.00003;for(int i=0;i<4;i++){vec2 d=(vec2(i&1,i>>1)-.5)*mat2(ro,-ro.y,ro.x);s+=texture(uSp,c+vec3(d*.00062,0.));}return s*.25;}
 c=(uSmM*vec4(p,1.)).xyz*.5+.5;if(any(lessThan(c,vec3(.002)))||any(greaterThan(c,vec3(.998))))return 1.;c.z-=.0004;for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)-.5;s+=texture(uSm,c+vec3(d*r,0.));}return s*.25;}
// lumière qui a traversé une voile vivante : teintée, avec le dessin des nervures
vec3 voileT(vec3 p,float lod){if(uSmOn<.5||p.y>320.)return vec3(1);vec2 c=(uSmM*vec4(p,1.)).xy*.5+.5,b=abs(c-.5);if(max(b.x,b.y)>.495)return vec3(1);return mix(textureLod(uVo,c,lod).rgb,vec3(1),smoothstep(220.,320.,p.y));}
// ciel vu par une surface : plus clair vers le haut et du côté du soleil
vec3 dome(vec3 n){return uAmb*mix(vec3(1),vec3(1.22,.90,.64),uStorm*.75)*(.60+.40*n.y+.34*dot(n.xz,normalize(uSun.xz+1e-5))*smoothstep(-.12,.10,uSun.y));}
// tempête : distance signée au front (négatif = dedans)
float frnt(vec2 p){vec2 w=uWind;return dot(p,w)-uFront.x+90.*sin(dot(p,vec2(-w.y,w.x))*.0011+1.)+160.*sin(dot(p,vec2(-w.y,w.x))*.00043);}
// ombre portée par le mur : on remonte vers le soleil jusqu'à trois hauteurs
float stormSh(vec3 p){if(uStorm<=0.)return 1.;float k=-1e4,e=max(uL.y,.07);vec2 h=uL.xz/e;k=max(k,40.-frnt(p.xz+h*max(70.-p.y,0.)));k=max(k,10.-frnt(p.xz+h*max(480.-p.y,0.)));k=max(k,-130.-frnt(p.xz+h*max(920.-p.y,0.)));return mix(1.,exp(-sat(k/340.)*4.5)*.98+.02,uStorm);}
float path(float x){return 210.+150.*sin(x*.00115)+48.*sin(x*.0041+1.);}
vec3 haze(vec3 c,vec3 rd,float t,float y){float k=1.-exp(-pow(t/uVis,1.15));vec3 d=normalize(vec3(rd.x,max(rd.y,0.)*.6+.018,rd.z));return mix(c,sky(d)*.94,k);}
`;
/* géante gazeuse à anneaux, vraie Voie lactée, cirrus */
const HEAVEN = Ciel.GLSL + `
uniform mat3 uCi;
const float cVoie=.20,cAstr=.16;
float nz(vec3 p){return texture(uN,p).b;}
// opacité des anneaux au rayon r (en rayons de la planète)
float bague(float r){float x=(r-1.24)/1.11;if(x<=0.||x>=1.)return 0.;float d=.44+.55*(texture(uN,vec3(x*3.1,.3,.7)).a-.5)+.40*(texture(uN,vec3(x*17.,.6,.2)).a-.5)+.30*(texture(uN,vec3(x*61.,.1,.9)).a-.5);d*=smoothstep(0.,.10,x)*smoothstep(1.,.96,x);d*=1.-.94*smoothstep(.022,.012,abs(x-.62));d*=1.-.7*smoothstep(.012,.006,abs(x-.30));d*=1.-.8*smoothstep(.007,.003,abs(x-.89));return sat(d+.12*smoothstep(.08,.0,abs(x-.47)));}
vec4 giant(vec3 rd,out float occ){occ=0.;float R=.158,b=dot(rd,uPl);vec3 k0=normalize(vec3(0,1,0)-uPl*uPl.y),ax=normalize(k0*.86+cross(uPl,k0)*.36-uPl*.36);if(b<.5)return vec4(0);
 vec3 O=-uPl/sin(R),D=rd;float ta=-dot(O,ax)/dot(D,ax);vec3 P=O+D*ta;float rr=length(P),ring=ta>0.?bague(rr):0.;vec3 rc=vec3(0);
 if(ring>0.){float x=(rr-1.24)/1.11,m=dot(P,uSun),dd=length(P-uSun*m),sh=m<0.?smoothstep(.955,1.045,dd):1.,fw=pow(sat(dot(D,uSun)),4.);rc=mix(vec3(.86,.70,.54),vec3(.66,.64,.68),x)*mix(.80,1.12,texture(uN,vec3(x*9.,.2,.4)).a)*(.55*sh*(1.+fw)+.004);}
 float bs=dot(O,D),disc=bs*bs-dot(O,O)+1.,e=smoothstep(0.,.010,disc);vec3 pc=vec3(0);
 if(disc>0.){float t=-bs-sqrt(disc);vec3 n=O+D*t;float lat=dot(n,ax);vec3 e1=normalize(cross(ax,vec3(0,0,1))),e2=cross(ax,e1);float lo=atan(dot(n,e2),dot(n,e1))+uTime*.0004;vec3 s3=vec3(cos(lo)*.5,sin(lo)*.5,lat*2.2);
  // bandes entraînées par des courants-jets, tourbillons entre deux bandes
  float w1=nz(s3*.55),w2=texture(uN,s3*vec3(1.1,1.1,2.6)+w1*.35).a,w3=texture(uN,s3*vec3(2.6,2.6,7.)+w2*.30).a;float y=lat*5.2+(w1-.5)*.75+(w2-.5)*.38+(w3-.5)*.16;float bd=.5+.5*sin(y*3.1)*cos(y*1.27+.6),fn=texture(uN,vec3(s3.xy*.8,y*.42)).a,f2=texture(uN,vec3(s3.xy*1.7+w3*.12,y*1.5)).a;
  pc=mix(vec3(.52,.27,.21),vec3(.94,.77,.58),smoothstep(.08,.92,bd));pc=mix(pc,vec3(.34,.50,.55),smoothstep(.52,.86,abs(lat)+.14*(w2-.5)));pc=mix(pc,vec3(.99,.91,.79),smoothstep(.52,.70,fn)*.5);pc*=.80+.42*f2;
  float sp=length(vec2(lo+.35-uTime*.0004,(lat+.36)*3.));pc=mix(pc,vec3(.80,.32,.18)*(.8+.4*w3),smoothstep(.36,.22,sp+.07*(w2-.5))*.9);
  float nl=dot(n,uSun),li=smoothstep(-.06,.60,nl),tr=-lat/dot(uSun,ax);if(tr>0.)li*=1.-.86*bague(length(n+uSun*tr));
  // face nuit : éclairée par les anneaux, avec un liseré d'atmosphère
  float an=sat(.55-abs(lat))*.018*smoothstep(-.9,.3,nl+.5),fr=pow(1.-max(dot(n,-D),0.),3.);pc=pc*(li*.62+an*vec3(1.,.86,.70)+.0012)+vec3(.25,.5,.78)*fr*(li*.20+.010);
  if(ta<=0.||ta>t)ring*=1.-e;}
 vec3 col=mix(pc*e,rc,ring*.94);occ=max(e,ring*.94);return vec4(col,occ);}
vec3 heaven(vec3 rd){vec3 c=sky(rd);float occ;vec4 g=giant(rd,occ);float air=exp(-.20/max(rd.y+.05,.03));vec3 at=mix(vec3(1.,.80,.60),vec3(1.),sat(rd.y*2.6))*air;
 if(rd.y>-.05){if(uNight>.002&&occ<.995){vec3 d=uCi*rd;c+=(voie(d,uPix)*cVoie+astres(d,uPix,.00100,1.)*cAstr*(.75+.25*sin(uTime*7.+dot(floor(d*190.),vec3(1.7,3.1,5.3)))*exp(-rd.y*4.)))*uNight*(1.-occ)*at;}c=mix(c,c*.55,g.a*.6*(1.-uNight))+g.rgb*at*mix(1.35,.27,uNight);
  float m=dot(rd,uSun);float d=acos(min(m,1.));c+=uSunC*(smoothstep(.0082,.0074,d)*90.*(1.-occ)+exp(-d*70.)*.9);
  // cirrus étirés par le vent d'altitude, éclairés par la tranche
  if(rd.y>.012){vec2 q=rd.xz/(rd.y+.06)*.030+uTime*vec2(.00022,.0001);vec2 a=vec2(dot(q,vec2(.92,.38)),dot(q,vec2(-.38,.92)));float w=nz(vec3(a*.7,.2));float f=nz(vec3(a*vec2(.8,3.2)+w*.5,.4))*.55+texture(uN,vec3(a*vec2(2.2,9.)+w*1.1,.8)).a*.33+texture(uN,vec3(a*vec2(6.,22.),.1)).a*.12;f=smoothstep(.47,.74,f)*smoothstep(.012,.16,rd.y);
   float g2=nz(vec3((a+uSun.xz*.03)*vec2(.8,3.2)+w*.5,.4));vec3 lit=uSunC*(.24+.9*pow(max(m,0.),6.)+.12*(1.-g2))+uAmb*.75+uLc*.10;c=mix(c,lit,f*.42*(1.-.72*uNight));}
 }return c;}`;
