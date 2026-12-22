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
uniform sampler2D uTa,uTb,uSky,uRip,uRock;uniform sampler3D uN;uniform sampler2DShadow uSm;uniform mat4 uSmM;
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
float meshSh(vec3 p,float r){if(uSmOn<.5)return 1.;vec4 q=uSmM*vec4(p,1.);vec3 c=q.xyz*.5+.5;if(any(lessThan(c,vec3(.002)))||any(greaterThan(c,vec3(.998))))return 1.;c.z-=.0006;float s=0.;for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)-.5;s+=texture(uSm,c+vec3(d*r,0.));}return s*.25;}
// tempête : distance signée au front (négatif = dedans)
float frnt(vec2 p){vec2 w=uWind;return dot(p,w)-uFront.x+90.*sin(dot(p,vec2(-w.y,w.x))*.0011+1.)+160.*sin(dot(p,vec2(-w.y,w.x))*.00043);}
float stormSh(vec3 p){if(uStorm<=0.)return 1.;float s=frnt(p.xz);return mix(1.,exp(-sat((60.-s)/500.)*4.5)*.98+.02,uStorm);}
vec3 haze(vec3 c,vec3 rd,float t,float y){float k=1.-exp(-pow(t/uVis,1.15));vec3 d=normalize(vec3(rd.x,max(rd.y,0.)*.6+.018,rd.z));return mix(c,sky(d)*.94,k);}
`;
/* géante gazeuse à anneaux, lune, étoiles, voiles de cirrus */
const HEAVEN = `
float nz(vec3 p){return texture(uN,p).b;}
vec4 giant(vec3 rd,out float occ){occ=0.;float R=.158,b=dot(rd,uPl);vec3 k0=normalize(vec3(0,1,0)-uPl*uPl.y),ax=normalize(k0*.86+cross(uPl,k0)*.36-uPl*.36);vec4 c=vec4(0);if(b<.5)return c;
 vec3 u=normalize(cross(ax,uPl)),w=cross(uPl,u);vec2 q=vec2(dot(rd,u),dot(rd,w))/R/b;float r2=dot(q,q);
 // anneaux : intersection avec le plan équatorial
 vec3 O=-uPl/sin(R)*1.,D=rd;float ta=-dot(O,ax)/dot(D,ax);vec3 P=O+D*ta;float rr=length(P);bool rf=ta>0.;float ring=0.;vec3 rc=vec3(0);
 if(rf&&rr>1.24&&rr<2.35){float x=(rr-1.24)/1.11;float d=.42+.5*texture(uN,vec3(x*3.1,.3,.7)).a+.35*(texture(uN,vec3(x*17.,.6,.2)).a-.5);d*=smoothstep(0.,.03,x)*smoothstep(1.,.93,x)*(1.-.9*smoothstep(.012,.0,abs(x-.62)))*(1.-.75*smoothstep(.02,.0,abs(x-.30)));ring=sat(d);
  float bb_=dot(P,uSun),dd=length(P-uSun*bb_);float sh=bb_<0.?smoothstep(.96,1.04,dd):1.;rc=mix(vec3(.80,.66,.52),vec3(.62,.60,.66),x)*(.55*sh+.004);}
 float bs=dot(O,D),disc=bs*bs-dot(O,O)+1.;float e=smoothstep(0.,.012,disc);vec3 pc=vec3(0);
 if(disc>0.){float t=-bs-sqrt(disc);vec3 n=O+D*t;float lat=dot(n,ax);vec3 e1=normalize(cross(ax,vec3(0,0,1))),e2=cross(ax,e1);float lo=atan(dot(n,e2),dot(n,e1));vec3 s3=vec3(cos(lo)*.5,sin(lo)*.5,lat*2.2);
  float w1=nz(s3*.55+vec3(0,0,uTime*.0006)),w2=texture(uN,s3*vec3(1.1,1.1,2.6)+w1*.35).a;float y=lat*5.2+(w1-.5)*.75+(w2-.5)*.34;float bd=.5+.5*sin(y*3.1)*cos(y*1.27+.6);float fn=texture(uN,vec3(s3.xy*.8,y*.42)).a;
  pc=mix(vec3(.55,.30,.24),vec3(.93,.76,.58),bd);pc=mix(pc,vec3(.36,.52,.56),smoothstep(.52,.86,abs(lat)+.12*(w2-.5)));pc=mix(pc,vec3(.98,.90,.78),smoothstep(.55,.72,fn)*.55);
  float sp=length(vec2(lo+.35,(lat+.36)*3.));pc=mix(pc,vec3(.80,.34,.20),smoothstep(.34,.22,sp+.05*(w2-.5))*.85);
  float nl=dot(n,uSun);float li=smoothstep(-.10,.55,nl);// ombre des anneaux
  float tr=-dot(n,ax)/dot(uSun,ax);vec3 rp=n+uSun*tr;float rl=length(rp);if(tr>0.&&rl>1.24&&rl<2.35)li*=.45;pc*=li*.62+.0025;pc+=vec3(.25,.5,.75)*pow(1.-max(dot(n,-D),0.),3.)*li*.18;
  if(!rf||ta>t)ring=ring*(1.-e);}
 vec3 col=pc*e;float al=e;col=mix(col,rc,ring*.9);al=max(al,ring*.9);occ=al;return vec4(col,al);}
vec3 stars(vec3 d){vec3 c=vec3(0);for(int k=0;k<2;k++){float S=k==0?120.:260.;vec3 s=d*S,i=floor(s);float h=h21(i.xy+i.z*37.7);if(h<(k==0?.985:.988))continue;vec3 e=i+.5+(vec3(h21(i.yz),h21(i.zx+7.),h21(i.xy+13.))-.5)*.6;float dd=length(cross(normalize(e),d)),sg=max(uPix*.62,.0004);float m=pow(h21(i.xz+3.),9.)*30.+.45;c+=mix(vec3(1.,.72,.5),vec3(.65,.8,1.),h21(i.yx+9.))*m*exp(-dd*dd/(sg*sg))*min(1.,4e-7/(sg*sg));}
 vec3 n=normalize(vec3(.75,.25,.6));float b=dot(d,n);float w=nz(d*.42),w2=texture(uN,d*1.3).a;float band=exp(-pow(b*4.2+(w-.5)*2.2,2.));c+=mix(vec3(.30,.36,.62),vec3(.92,.66,.52),w2)*band*(.10+.5*pow(w2,3.))*(1.-.8*smoothstep(.48,.66,texture(uN,d*.9+.4).b)*exp(-pow(b*9.+(w-.5)*4.,2.)))*.55;return c;}
vec3 heaven(vec3 rd){vec3 c=sky(rd);float occ;vec4 g=giant(rd,occ);float air=exp(-.20/max(rd.y+.05,.03));vec3 at=mix(vec3(1.,.80,.60),vec3(1.),sat(rd.y*2.6))*air;
 if(rd.y>-.05){c+=stars(rd)*uNight*(1.-occ)*at*.10;c=mix(c,c*.55,g.a*.6*(1.-uNight))+g.rgb*at*mix(1.35,.27,uNight);
  float m=dot(rd,uSun);float d=acos(min(m,1.));c+=uSunC*(smoothstep(.0082,.0074,d)*90.*(1.-occ)+exp(-d*70.)*.9);
  // cirrus étirés par le vent d'altitude, éclairés par la tranche
  if(rd.y>.012){vec2 q=rd.xz/(rd.y+.06)*.030+uTime*vec2(.00022,.0001);vec2 a=vec2(dot(q,vec2(.92,.38)),dot(q,vec2(-.38,.92)));float w=nz(vec3(a*.7,.2));float f=nz(vec3(a*vec2(.8,3.2)+w*.5,.4))*.55+texture(uN,vec3(a*vec2(2.2,9.)+w*1.1,.8)).a*.33+texture(uN,vec3(a*vec2(6.,22.),.1)).a*.12;f=smoothstep(.47,.74,f)*smoothstep(.012,.16,rd.y);
   float g2=nz(vec3((a+uSun.xz*.03)*vec2(.8,3.2)+w*.5,.4));vec3 lit=uSunC*(.24+.9*pow(max(m,0.),6.)+.12*(1.-g2))+uAmb*.75+uLc*.10;c=mix(c,lit,f*.42);}
 }return c;}`;
