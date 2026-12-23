'use strict';
/* La Lanterne noire — rendu. Unité : le mètre, du boulon à la lune entière. Origine : le site.
   Le sol est un maillage (SOL_V, dans lune.js). Puis trois passes : MARCHE suit les rayons vers la machine, OMBRAGE éclaire ce qu'ils touchent, puis les deux recommencent sur le métal poli pour
   y dessiner de vrais reflets ; VAPEUR ajoute les volumes. Direct3D recopie chaque fonction à chaque appel, déroule les boucles à bornes connues
   et s'essouffle sur les gros programmes : réunies en une seule passe, ces mêmes lignes demandaient trente secondes de compilation. */
const MACHINE = `
uniform float uX,uOpen,uCut,uDev;uniform vec3 uCp;uniform mat3 uAn[3];uniform int uQ; // uAn : orientation des trois anneaux
const float HC=7.;float gM;vec3 gL; // pièce touchée ; point dans le repère de son anneau
void add(inout float d,float x,float m){if(x<d){d=x;gM=m;}}
float bx(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,e=b-a;return length(q-e*sat(dot(q,e)/dot(e,e)))-r;}
float tor(vec3 p,float R,vec2 b){vec2 q=vec2(length(p.xz)-R,p.y);vec2 w=abs(q)-b;return length(max(w,0.))+min(max(w.x,w.y),0.)-.012;}
/* cinq secteurs identiques et symétriques : trois miroirs ramènent tout dans un coin de 36 degrés, sans trigonométrie.
   Une pièce lointaine n'est représentée que par la distance à sa boîte (toujours inférieure à la vraie) */
float corps(vec3 p){vec3 q=p-vec3(0,HC,0);float bd=length(p-vec3(0,4.8,0))-(8.6+uX*4.);gM=0.;if(bd>2.)return bd-1.;float d=1e3,r=length(q),x;const float BT=.6;
 vec2 f=vec2(q.x,abs(q.z));f-=2.*max(dot(f,vec2(-.9510565,-.3090170)),0.)*vec2(-.9510565,-.3090170);f-=2.*max(dot(f,vec2(-.9510565,.3090170)),0.)*vec2(-.9510565,.3090170);f-=2.*max(dot(f,vec2(-.5877853,.8090170)),0.)*vec2(-.5877853,.8090170);
 // 1. anneaux gyroscopiques
 x=max(2.05-r,r-2.86-uX*1.15);if(x>BT)d=x;else{vec3 a=uAn[0]*q;x=tor(a,2.18+uX*.25,vec2(.055,.10));if(x<d)gL=a;add(d,x,1.);a=uAn[1]*q;x=tor(a,2.42+uX*.65,vec2(.055,.12));if(x<d)gL=a;add(d,x,1.);a=uAn[2]*q;x=tor(a,2.68+uX*1.1,vec2(.06,.14));if(x<d)gL=a;add(d,x,1.);}
 // 2. miroirs : douze pétales sur les faces d'un dodécaèdre
 float mv=uX*1.45+uOpen*2.1;x=r-1.84-mv;if(x>BT)d=min(d,x);else{const float F=1.618034,n=.5257311;vec3 e=abs(q);float c1=(e.y+F*e.z)*n,c2=(e.x+F*e.y)*n,c3=(e.z+F*e.x)*n;vec3 N=c1>c2&&c1>c3?vec3(0,1,F)*n:c2>c3?vec3(1,F,0)*n:vec3(F,0,1)*n,w=e-N*mv;float m0=dot(w,N);
  vec3 A=vec3(w.y+F*w.z,w.x+F*w.y,w.z+F*w.x)*n,B=vec3(F*w.z-w.y,F*w.y-w.x,F*w.x-w.z)*n;A=mix(A,vec3(-9),step(vec3(.99),vec3(N.y+F*N.z,N.x+F*N.y,N.z+F*N.x)*n));float s2=max(max(A.x,max(A.y,A.z)),max(B.x,max(B.y,B.z)));
  float lw=length(w),la=length(w-N*m0);add(d,max(max(abs(lw-1.62)-.040,(s2-m0)*.62+.030),-m0)*.86,lw<1.62?3.:2.);add(d,max(max(abs(lw-1.72)-.05,max(la-.34,.24-la)),-m0)*.8,4.);} // nervure et vérin au dos de chaque pétale
 // 3. cage : cinq arceaux et leurs jambes
 {vec3 g=vec3(f.x-uX*2.3-uOpen*.55,q.y,f.y);float ar=length(vec2(max(g.x,0.),g.y))-3.32,rb=length(max(abs(vec2(ar,g.z))-vec2(.13,.20-.05*sin(g.y*1.2)),0.))-.05;add(d,max(rb,-g.y-2.35)*.9,5.);add(d,max(max(abs(ar-.17)-.04,abs(g.z)-.045),-g.y-2.2),6.);
  add(d,cap(g,vec3(2.36,-2.28,0),vec3(4.55,-6.55,0),.17-.02*sin(g.y*3.)),5.);add(d,cap(g,vec3(2.9,-3.6,0),vec3(2.4,-6.3,0),.07),4.1);vec3 ft=g-vec3(4.62,-6.72,0);add(d,max(length(ft.xz)-.62,abs(ft.y)-.11)-.03,4.1);add(d,length(g-vec3(2.36,-2.28,0))-.30,4.1);}
 add(d,max(length(q.xz)-.62,abs(q.y-3.42-uX*1.4-uOpen*2.6)-.10)-.04,4.1);
 // 4. injecteurs : dix lances entre les arceaux
 vec3 h=vec3(.8090170*f.x+.5877853*f.y,q.y,.8090170*f.y-.5877853*f.x);{vec3 k=vec3(h.x-uX*3.0-uOpen*.7,abs(h.y),h.z);vec2 l=vec2(.9130889*k.x+.4077604*k.y,.9130889*k.y-.4077604*k.x);float ra=length(vec2(l.y,k.z));x=max(ra-.38,abs(l.x-3.6)-1.65);if(x>BT)d=min(d,x);else{
   add(d,max(ra-(.10+.05*smoothstep(2.6,3.4,l.x)),abs(l.x-3.45)-1.45),7.);add(d,max(abs(ra-.235)-.05,max(abs(fract(l.x*2.6)-.5)/2.6-.075,abs(l.x-3.75)-.98))*.9,8.);add(d,max(ra-.34,abs(l.x-4.98)-.20)-.03,4.2);}}
 // 5. radiateurs
 {vec3 t=h-vec3(4.9+uX*3.4,-4.95,0);x=bx(t-vec3(-.08,-.06,0),vec3(1.05,1.55,.93));if(x>BT)d=min(d,x);else{float fi=clamp(floor(t.z/.19+.5),-4.,4.);add(d,bx(t-vec3(0,0,fi*.19),vec3(.92,1.28,.022)),9.);add(d,bx(t-vec3(-.98,-.2,0),vec3(.09,1.35,.88)),4.3);}add(d,cap(t,vec3(-1.,.6,0),vec3(-2.9,2.1,0),.085),4.3);}
 // 6. socle
 {float l=length(q.xz);x=max(l-3.2,q.y+2.2);if(x>BT)d=min(d,x);else{add(d,max(max(abs(q.y+6.62)-.20,l-3.1),1.9-l)-.03,4.4);add(d,max(l-.95,abs(q.y+5.35)-1.35)-.03,10.);add(d,max(l-.36+.08*sin(q.y*9.),abs(q.y+3.35)-1.05),7.5);}}
 if(uCut>.5)d=max(d,max(-dot(q,uCp)-.02,r-9.));
 return d;}
/* véhicule à six roues, garé au bout de ses propres traces : une échelle à taille humaine */
float robot(vec3 p){vec3 q=p-vec3(ROV.x,.02,ROV.y);float bd=length(q-vec3(0,1.,0))-1.9;gM=0.;if(bd>.8)return bd-.2;const vec2 h=vec2(-.791,-.611);q=vec3(dot(q.xz,h),q.y,dot(q.xz,vec2(-h.y,h.x)));float d=1e3;
 vec3 w=q;w.z=abs(w.z)-.85;w.x-=1.02*clamp(floor(w.x/1.02+.5),-1.,1.);w.y-=.40;float r=length(w.xy),ra=.40+.010*cos(atan(w.y,w.x)*24.+abs(w.z)*14.);add(d,max(max(r-ra,.345-r),abs(w.z)-.15),11.);add(d,max(r-.35,abs(w.z-.05)-.012),4.5);add(d,max(r-.10,abs(w.z)-.11),7.5);
 vec3 z=vec3(q.xy,abs(q.z));add(d,min(cap(z,vec3(-1.02,.42,.66),vec3(-.05,.74,.60),.034),cap(z,vec3(1.02,.42,.66),vec3(-.05,.74,.60),.034)),4.5);
 add(d,bx(q-vec3(0,.80,0),vec3(1.03,.11,.48))-.03,12.);add(d,bx(q-vec3(-.28,1.07,0),vec3(.54,.14,.38))-.02,13.);add(d,bx(q-vec3(-.28,1.27,0),vec3(.66,.012,.50)),15.);
 add(d,cap(q,vec3(.76,.9,.18),vec3(.76,1.92,.18),.030),7.5);add(d,bx(q-vec3(.78,2.00,.18),vec3(.09,.07,.19))-.015,12.);add(d,min(length(q-vec3(.885,2.00,.27)),length(q-vec3(.885,2.00,.09)))-.034,14.);add(d,bx(z-vec3(1.06,.84,.33),vec3(.02,.035,.06)),14.);
 {vec3 c=vec3(-.86,1.80,-.30),n=vec3(.31,.80,-.51),u=q-c;float s=max(abs(length(u-n*.52)-.52)-.008,dot(u,n)-.15);add(d,s*.9,12.);add(d,cap(q,vec3(-.86,.9,-.30),c,.024),4.5);add(d,cap(q,c,c+n*.34,.010),4.5);}
 return d*.95;}
float mach(vec3 p){float d=corps(p),m=gM,e=robot(p);if(d<e){gM=m;return d;}return e;}
vec3 mN(vec3 p,float e){vec3 n=vec3(0);for(int i=0;i<uQ;i++){vec3 k=.57735*(2.*vec3(float(((i+3)>>1)&1),float((i>>1)&1),float(i&1))-1.);n+=k*mach(p+k*e);}return normalize(n);}
`;
/* sorties multiples : HEAD avec n tampons */
const TETE = n => HEAD.replace('layout(location=0) out vec4 o;', Array.from({ length: n }, (_, i) => `layout(location=${i}) out vec4 o${i || ''};`).join(''));
const COMMUN = `
uniform sampler2D uBB,gA,gB,gC,rA,rB,rC,uAv;uniform int uBi; // gA : point touché et matière, gB : direction et chemin, gC : lueur traversée ; rA, rB, rC : rayon réfléchi ; uAv : couleur déjà accumulée ; uBi : rang du rebond
uniform vec3 uF,uR,uU,uSun,uPl,uAx;uniform mat3 uCi;uniform vec2 uTan,uRes,uJit,uShift;uniform float uPix,uT,uSeed,uD,uInj,uCore;
uniform int uHi,uPas,uBd,uLu,uVo; // pièce choisie, pas de la marche, rebonds, lumières, pas dans la vapeur
uniform vec3 uC;uniform float uI,uS,uTp,uP; // source : position, éclat affiché, échelle, température apparente ; lumière reçue par la géante
uniform float uRq,uRv,uVap,uMelt,uCool,uExpo; // après l'éclat
const float HM=12000.;
vec3 bb(float T){return texture(uBB,vec2(log(clamp(T,800.,40000.)/800.)/log(50.),.5)).rgb;}
vec3 vue(){vec2 u=((v+uJit/uRes)*2.-1.+uShift)*uTan;return normalize(uF+uR*u.x+uU*u.y);}
float grain(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uSeed*.618034);}
`;
/* ombres du relief, un pixel sur quatre à chaque image (uDe : lequel) ; l'antialiasage temporel réunit les quatre. x : soleil, y : source, w : distance */
const OMBRE = HEAD + RELIEF + COMMUN + `uniform sampler2D uSo;uniform ivec2 uDe;uniform float uX,uOpen,uCut,uDev;
float ombreSol(vec3 d,vec3 L,float fp,float mx){float s=1.,q=max(fp*3.,.10)*(.55+.9*grain());for(int i=0;i<uL.z;i++){vec3 z=d+L*q;float a=alt(z);if(a>HM||q>mx||s<.01)break;float c=a-hgt(z,a,fp+q*.015,q*.03,0);s=min(s,.5+c/(q*.020+fp*2.));q+=max(c*1.1,q*.075+fp*1.3);}s=sat(s);return s*s*(3.-2.*s);}
void main(){ivec2 ij=ivec2(gl_FragCoord.xy)*2+uDe;float l=texelFetch(uSo,ij,0).r;o=vec4(1.,1.,0.,l);if(l<=0.)return;vec2 u=((vec2(ij)+.5+uJit)/uRes*2.-1.+uShift)*uTan;float d=exp2(l)-1.,fp=max(d*uPix,1e-5);vec3 p=normalize(uF+uR*u.x+uU*u.y)*d,U=normalize(uCc+p);p+=U*(hgt(p,alt(p),fp,0.,1)-alt(p)+fp*1.5);
 for(int i=0;i<uLu;i++){vec3 L=uSun;float mx=1e9,I=1.;if(i==1){vec3 e=uC-uRo-p;mx=length(e);L=e/mx;I=uI*uS*uS/max(mx*mx,.25);}if(I<.004||i==1&&uDev>.5&&uX+uOpen+uCut<.004)continue;float s=dot(L,U)<-.35?0.:ombreSol(p,L,fp,mx);if(i==0)o.x=s;else o.y=s;}}`;
/* le ciel, dans son propre petit programme : la géante, ses anneaux, la vraie Voie lactée, le soleil */
const VOUTE = TETE(4) + RELIEF + COMMUN + Ciel.GLSL + `
vec3 rodr(vec3 v,vec3 k,float a){float c=cos(a);return v*c+cross(k,v)*sin(a)+k*dot(k,v)*(1.-c);}
/* ---------- ciel ---------- */
/* anneaux de la géante : opacité selon le rayon, w : flou */
float prof(float r,float w){float f=.14*smoothstep(1.22-w,1.27+w,r)*smoothstep(1.53+w,1.49-w,r)+.95*smoothstep(1.50-w,1.54+w,r)*smoothstep(1.96+w,1.93-w,r)+.70*smoothstep(2.01-w,2.04+w,r)*smoothstep(2.28+w,2.26-w,r);return sat(f*(1.+.9*(nd(vec3(r*3.7,.3,.7))-.5)+.7*(nd(vec3(r*11.3,.6,.2))-.5)));}
/* nuages : bandes cisaillées et trois vortex */
vec3 bandes(vec3 s,float fp){const vec3 V1=vec3(.33,-.30,.895),V2=vec3(-.42,.24,.875),V3=vec3(-.05,-.52,.853);float oe=0.;for(int k=0;k<3;k++){vec3 c=k==0?V1:k==1?V2:V3;float z=k==0?.150:k==1?.070:.060;vec3 d=(s-c)*vec3(.66,1.35,.66);float e=dot(d,d)/(z*z);if(e<7.&&dot(s,c)>0.){s=rodr(s,c,(k==1?-3.6:3.6)*exp(-e*.9));oe=max(oe,exp(-e*e*1.6)*(k==0?1.:.7));}}
 float y=s.y,v=sin(y*15.+1.7*sin(y*7.+.6));s.xz=rot(uT*.0010*v)*s.xz;vec3 e=vec3(1.,3.4,1.);float w1=nd(s*e*.7+.3)-.5,w2=nd(s*e*1.9+w1*.5)-.5,w3=nd(s*vec3(4.6,13.,4.6)+vec3(w2,w1,w2)*1.1)-.5,w4=nd(s*vec3(12.,27.,12.)+vec3(w3,w2,w3)*1.1)-.5,w5=(nd(s*vec3(31.,58.,31.)+vec3(w4,w3,w4)*1.1)-.5)*smoothstep(.0050,.0012,fp);
 float ag=.40+.80*abs(cos(y*15.+1.7*sin(y*7.+.6))),q=y+w1*.070+w2*.060+w3*.038*ag+w4*.019*ag+w5*.010*ag,b=.50+.27*sin(q*17.+.4)+.16*sin(q*39.+2.)+.08*sin(q*93.)+(w3*.42+w4*.36+w5*.30)*ag;
 vec3 c=mix(vec3(.030,.120,.105),vec3(.135,.330,.270),smoothstep(.10,.45,b));c=mix(c,vec3(.74,.70,.50),smoothstep(.46,.90,b));c=mix(c,vec3(.52,.26,.11)*(.5+b),smoothstep(.45,1.,.5+.5*sin(q*11.+3.6))*.62);c=mix(c,vec3(.055,.165,.170)*(.6+b),smoothstep(.55,.92,abs(y+w2*.1)));return mix(c,mix(vec3(.80,.34,.13),vec3(.86,.80,.62),smoothstep(.55,.2,oe)),oe*.75);}
/* la géante est à 3,33 rayons, comme Saturne vue de Mimas : 35 degrés de large, anneaux presque par la tranche. a : opacité */
vec3 geante(vec3 d,float px,out float a){const float D=3.33;vec3 C=uPl*D,c=vec3(0);float b=dot(d,C);a=0.;if(b<0.)return c;vec3 A=uAx,e2=normalize(-uPl+A*dot(uPl,A)),e1=cross(A,e2);float q2=max(D*D-b*b,0.),q=sqrt(q2),w=px*D,ts=1e9;
 if(q<1.+w){a=smoothstep(1.+w*.6,1.-w*.6,q);ts=b-sqrt(max(1.-q2,0.));vec3 N=normalize(d*ts-C);float la=dot(N,A),nl=dot(N,uSun),nv=max(-dot(N,d),0.),oa=1.,h=-la/dot(uSun,A);if(h>0.)oa=1.-.82*prof(length(N+uSun*h),.012);vec3 al=bandes(vec3(dot(N,e1),la,dot(N,e2)),px*2.4/max(nv,.15));
  c=al*pow(max(nl,0.),.85)*oa*1.75*mix(.60,1.,pow(nv,.35))+vec3(.10,.29,.25)*pow(1.-nv,3.5)*smoothstep(-.15,.35,nl)*.6+al*(.15+.85*nv)*uP*vec3(.95,.92,1.)*.55;c*=a;}
 c+=vec3(.11,.33,.28)*exp(-max(q-1.,0.)/.009)*(1.-a)*smoothstep(-.3,.5,dot(normalize(d*b-C),uSun))*.30;
 float da=dot(d,A),tr=dot(C,A)/da;if(tr>0.&&tr<ts){vec3 X=d*tr-C;float r=length(X);if(r<2.5){float bs=dot(X,uSun),om=bs<0.?smoothstep(.97,1.03,sqrt(max(r*r-bs*bs,0.))):1.,oq=1.-exp(-prof(r,max(.008,.35*px*tr/max(abs(da),.002)))*.16/max(abs(da),.004));c=mix(c,(vec3(.74,.66,.52)*om*.62+vec3(.05,.08,.075)*(1.+uP*6.))*(.75+.5*nd(vec3(r*5.1,.1,.4))),oq);a=max(a,oq);}}
 return c;}
vec3 ciel(vec3 d){float a;vec3 c=geante(d,uPix,a),g=uCi*d,m=voie(g,uPix);m*=smoothstep(.0,.05,m.r+m.g+m.b);c+=(m*vec3(.95,1.,1.10)*1.5+astres(g,uPix,uPix,1.)*.85)*(1.-a)/(1.+uP*30.);
 float s=length(cross(d,uSun));if(dot(d,uSun)>0.)c+=vec3(1.,.96,.90)*(smoothstep(.0085,.0072,s)*120.*(.55+.45*sqrt(max(1.-s*s*14000.,0.)))+exp(-s*60.)*1.3)*(1.-a);return c;}
void main(){ivec2 ij=ivec2(gl_FragCoord.xy);float m=texelFetch(gA,ij,0).w;if(m<-2.5||m>-1.5)discard;bool un=uBi==0;vec4 av=un?vec4(0,0,0,log2(1.+1e9)):texelFetch(uAv,ij,0);vec3 th=un?vec3(1):texelFetch(rC,ij,0).rgb;o1=o2=o3=vec4(0);o=vec4(min(av.rgb+th*(texelFetch(gC,ij,0).rgb+ciel(texelFetch(gB,ij,0).xyz)),vec3(260.)),av.a);}`;
const OMBRAGE = TETE(4) + RELIEF + MACHINE + COMMUN + `
uniform sampler2D uOs;uniform ivec2 uDe;
/* ombre d'un pixel : les quatre voisins calculés, pondérés par leur distance */
vec2 ombres(ivec2 ij,float l){vec2 u=vec2(ij-uDe)*.5,b=floor(u),f=u-b;vec3 s=vec3(0);ivec2 m=textureSize(uOs,0)-1;for(int k=0;k<uQ;k++){ivec2 c=ivec2(k&1,k>>1);vec4 t=texelFetch(uOs,clamp(ivec2(b)+c,ivec2(0),m),0);s+=vec3(t.rg,1.)*((c.x>0?f.x:1.-f.x)*(c.y>0?f.y:1.-f.y)+.002)*(exp(-abs(t.a-l)*25.)+1e-4);}return s.rg/s.z;}
/* ombre portée par la machine et le véhicule ; pénombre à la taille du soleil */
float mSh(vec3 p,vec3 l,float mx){vec3 c=p-vec3(-1.,5.,2.);float R=14.+uX*4.,b=dot(c,l),D=b*b-dot(c,c)+R*R;if(D<0.)return 1.;D=sqrt(D);float t=max(.03,-b-D),e=min(mx,-b+D),s=1.;if(uX+uOpen<.004){vec3 z=p-vec3(0,HC,0);float bz=dot(z,l),w=bz*bz-dot(z,z)+2.4025;if(w>0.)t=max(t,-bz+sqrt(w)<3.2&&dot(z,z)<2.6?-bz+sqrt(w):0.);}for(int i=0;i<uL.w;i++){if(t>e||s<.01)break;float d=mach(p+l*t);s=min(s,.5+44.*d/t);t+=clamp(d,.02,3.);}s=sat(s);return s*s*(3.-2.*s);}
/* ce que réfléchit une surface mate */
vec3 env(vec3 r,vec3 U){float up=smoothstep(-.12,.10,dot(r,U));return mix(vec3(.165,.155,.150)*(1.+uI*.35),vec3(.005,.007,.009)+vec3(.13,.20,.16)*smoothstep(.88,.97,dot(r,uPl)),up)+vec3(1.,.95,.88)*.5*smoothstep(.75,1.,dot(r,uSun));}
/* ---------- matières ---------- */
/* régolite : Lommel-Seeliger, plus clair quand le soleil est dans le dos (reflet d'opposition) */
float rego(float m0,float m,float cg){return 1.05*m0/(m0+max(m,0.)+.03)*(.38+.62*pow(.5+.5*cg,1.5))*(1.+.55*exp((cg-1.)*14.));}
void sol(inout vec3 d,inout vec3 P,vec3 U,float t,float fp,out vec3 N,out vec3 al,out vec3 em){float e=max(fp*1.4,.010);vec3 X=normalize(cross(U,abs(U.z)<.9?vec3(0,0,1):vec3(1,0,0))),Z=cross(X,U),H=vec3(0),g=vec3(0);
 for(int i=0;i<uQ-1;i++){vec3 z=d+(i==0?vec3(0):i==1?X*e:Z*e);float h=hgt(z,alt(z),fp,0.,1);if(i==0){H.x=h;g=gT;}else if(i==1)H.y=h;else H.z=h;}
 N=normalize(U-X*(H.y-H.x)/e-Z*(H.z-H.x)/e);{vec3 z=U*(H.x-alt(d));d+=z;P+=z;} // le triangle est approché : on se pose sur le vrai sol
 vec2 s=(gV?uSm[gK]:vec2(0))+gS;float a2=nd(vec3(s*.01,.6))-.5,a3=nd(vec3(s*.07,.2))-.5,a4=nd(vec3(s*.63,.8))-.5,l=gF==0?length(P.xz):1e6;
 al=mix(vec3(.066,.063,.066),vec3(.325,.308,.290),sat(g.x*.95+g.y*.40))*(1.+a2*.30*smoothstep(4000.,200.,t)+a3*.22*exp(-t*.004)+a4*.30*exp(-t*.05))*(1.-.34*g.z);em=vec3(0);
 if(uSite>.5&&l<60.)al*=1.-.20*exp(-l*l/120.)*(.7+1.2*(nd(vec3(normalize(P.xz+1e-4)*2.3,.5))-.2)); // sol soufflé à l'arrivée
 if(uMelt>0.||uRc>1.){float r=length(P.xz),la=atan(r,RL+P.y)*RL;vec2 q=P.xz*(la/max(r,1.));float n1=nd(vec3(q*.000021,.3)),n2=mix(nd(vec3(q*.00008,.6)),nd(vec3(q*.00031,.6)),smoothstep(300.,90.,fp)),n3=mix(.5,nd(vec3(q*.013,.2)),smoothstep(5.,1.5,fp)),Tg=0.;vec3 e2=uC-P;
  // température du sol : flux absorbé puis refroidissement
  if(uMelt>0.){float F=uMelt/max(dot(e2,e2),1.)*sat(dot(U,normalize(e2))+.04);Tg=min(pow(F,.25),5200.+1500.*n2)*uCool;Tg*=.80+.34*n2+.18*(n3-.5);}
  if(uRc>1.){float x=la/uRc,cr=pow(1.-abs(2.*nz(vec3(q*.000035,.4)+.12*nd(vec3(q*.00012,.1)))-1.),16.);cr=max(cr,pow(1.-abs(2.*nd(vec3(q*.000085,.7))-1.),14.)*.8);float rad=smoothstep(3.4,.9,x)*smoothstep(uRq*1.02,uRq*.7,la);Tg=max(Tg,(1500.+900.*uCool)*cr*rad*sat(uCool*2.6+.25));Tg=max(Tg,mix(1050.,3400.,uCool)*smoothstep(1.02,.25,x)*(.62+.55*n2+.25*(n1-.5)));al*=1.-.45*smoothstep(1.15,.7,x);}
  em=bb(Tg)*pow(Tg/2600.,4.2)*smoothstep(650.,1300.,Tg)*3.2*uExpo;
  // front sismique : la poussière saute, éclairée comme le reste
  if(uRq>1.){float w=3200.+uRq*.040,x=(la-uRq)/w,k=sat((exp(-x*x)+.35*exp(-max(-x,0.)*.35)*step(x,0.))*.95*exp(-uRq/600000.));al=mix(al,vec3(.46,.43,.42),k);N=normalize(mix(N,U,k*.8));em*=1.-k*.7;}}}
void matiere(vec3 P,vec3 V,float m,inout vec3 N,out vec3 al,out float ro,out float me,out vec3 em){vec3 q=P-vec3(0,HC,0);bool veh=m>10.5||m>4.45&&m<4.6||m>7.4&&m<7.6&&length(P.xz-ROV)<3.;float n=nd(q*.33),f=nd(q*1.7),g=nd(q*7.);ro=.4;me=0.;em=vec3(0);
 if(m<1.5){al=vec3(.86,.46,.27);me=1.;ro=.22+.14*f;float a=atan(gL.z,gL.x)*30.;al*=.75+.25*smoothstep(.04,.12,abs(fract(a*.35)-.5));em=vec3(.35,.75,1.)*pow(uInj,2.)*.16*step(.9,fract(a*.35));}
 else if(m<2.5){al=mix(vec3(.80,.77,.71),vec3(.58,.55,.52),smoothstep(.45,.7,n+g*.12));ro=.34;vec3 e=abs(q);float hx=smoothstep(.02,.05,abs(fract(e.x*3.1+e.y*1.3)-.5))*smoothstep(.02,.05,abs(fract(e.z*3.1-e.y*1.3)-.5));al*=.62+.38*hx;}
 else if(m<3.5){me=1.;ro=.05;float c=dot(N,V);al=mix(vec3(.50,.34,.92),vec3(1.,.66,.40),.5+.5*sin(c*5.2+n*4.));al=mix(al,vec3(.94,.90,.96),.55);}
 else if(m<4.7){al=mix(vec3(.13,.135,.15),vec3(.24,.24,.25),f);me=.7;ro=.42;float bo=fract(atan(q.z,q.x)*7.64);al*=.85+.15*smoothstep(.08,.14,abs(bo-.5));}
 else if(m<5.5){al=mix(vec3(.90,.87,.79),vec3(.70,.66,.60),smoothstep(.5,.75,n+g*.15));ro=.30;float s=smoothstep(.012,.03,abs(fract(q.y*1.15)-.5));al*=.55+.45*s;}
 else if(m<6.5){al=vec3(.05);em=mix(vec3(.45,.25,1.),vec3(.95,.85,1.),uCore)*(.35+uInj*3.*(.6+.4*sin(q.y*5.-uT*9.))+uCore*1.2);}
 else if(m<7.7){al=vec3(.62,.63,.66);me=1.;ro=.20+.14*f;}
 else if(m<8.5){al=vec3(.88,.42,.20);me=1.;ro=.26;float r=length(q);em=vec3(.55,.45,1.)*uInj*2.2*pow(.5+.5*sin(r*4.+uT*16.),6.);}
 else if(m<9.5){al=vec3(.05,.19,.20);ro=.5;em=mix(vec3(1.,.16,.03),vec3(1.,.55,.2),uInj)*uInj*uInj*(.55+.45*sin(q.y*2.+n*6.))*.75;}
 else if(m<10.5){al=mix(vec3(.80,.77,.70),vec3(.55,.52,.48),n);ro=.4;al*=.6+.4*smoothstep(.02,.05,abs(fract(q.y*1.6)-.5));em=vec3(.5,.3,1.)*step(.93,fract(q.y*1.6+.02))*(.3+uInj);}
 else if(m<11.5){al=vec3(.17,.17,.18);me=.8;ro=.5;}
 else if(m<12.5){al=vec3(.82,.81,.78);ro=.35;}
 else if(m<13.5){al=vec3(1.,.70,.28);me=1.;ro=.18;N=normalize(N+(vec3(nd(P*2.3),nd(P*2.3+.4),nd(P*2.3+.7))-.5)*.75);} // isolant froissé
 else if(m<14.5){al=vec3(.3);em=vec3(1.,.93,.80)*4.;}
 else{al=vec3(.03,.045,.13);ro=.12;vec2 c=abs(fract(P.xz*mat2(.791,.611,-.611,.791)*6.)-.5);al*=.6+.8*smoothstep(.46,.42,max(c.x,c.y));}
 // la poussière s'accroche au bas des pièces
 float po=smoothstep(veh?.95:2.9,veh?.0:.1,P.y)*sat(.25+1.3*(f*.6+g*.4))*(m>13.5?.0:1.);al=mix(al,vec3(.21,.20,.19),po*.8);me*=1.-po;ro=mix(ro,.9,po);
 if(uHi>0){int k=m<1.5?1:m<4.05?2:m<4.15?3:m<4.25?4:m<4.35?5:m<4.45?6:m<4.7?0:m<6.5?3:m<8.5?(m>7.4&&m<7.6?6:4):m<9.5?5:m<10.5?6:0;if(k==uHi)em+=vec3(1.,.50,.24)*(.10+.9*pow(1.-sat(dot(N,V)),2.5));else{al*=.30;em*=.3;}}
 N=normalize(N+(vec3(g,nd(q*7.+.4),f)-.5)*(m>2.5&&m<3.5?.008:.06));}
void main(){ivec2 ij=ivec2(gl_FragCoord.xy);vec4 g=texelFetch(gA,ij,0);o1=o2=o3=vec4(0);bool un=uBi==0;if(!un&&g.w<-8.){o=texelFetch(uAv,ij,0);return;}
 vec4 e0=texelFetch(gB,ij,0),av=un?vec4(0):texelFetch(uAv,ij,0);vec3 p=g.xyz,rd=e0.xyz,th=un?vec3(1):texelFetch(rC,ij,0).rgb,col=av.rgb+th*texelFetch(gC,ij,0).rgb;float ch=e0.w,prof_=un?log2(1.+(g.w>-1.5?ch:1e9)):av.a,m=g.w;
 if(m<-2.5){o=vec4(col,prof_);return;}if(m<-1.5)discard;
 bool ma=m>0.,pres=uDev>.5&&uD<900.;float fp=max(ch*uPix,1e-5),ro=1.,me=0.,ao=1.;vec3 P=uRo+p,V=-rd,U=normalize(uCc+p),N,al,em;
 if(ma){N=mN(P,max(.0016,fp*.7));matiere(P,V,m,N,al,ro,me,em);}else sol(p,P,U,ch,fp,N,al,em);
 if(pres&&(ma||length(P.xz)<26.)){ao=0.;for(int i=0;i<uQ/2;i++){float e=i==0?.12:.55;ao+=.5*sat(mach(P+N*e)/e);}}
 vec3 c=em,F0=mix(vec3(.045),al,me);vec2 os=ma||!un?vec2(1):ombres(ij,log2(1.+ch));
 for(int i=0;i<uLu;i++){vec3 L=uSun,I=vec3(1.,.95,.88)*1.9;float mx=1e9;if(i==1){vec3 e=uC-P;mx=length(e);L=e/mx;I=bb(uTp)*uI*uS*uS/max(mx*mx,.25);}float nl=dot(N,L);if(nl<=0.||max(I.r,max(I.g,I.b))*nl<.006||i==1&&pres&&mx>1.8&&uX+uOpen+uCut<.004)continue;
  float s=1.;if(pres&&!(i==1&&mx<1.8))s=mSh(P+N*.02,L,i==1?mx-1.45:70.);s*=i==0?os.x:os.y;
  if(ma){vec3 h=normalize(L+V);float nh=sat(dot(N,h)),a2=ro*ro*ro*ro+1e-4,D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.));vec3 F=F0+(1.-F0)*pow(1.-sat(dot(h,V)),5.);c+=(al*(1.-me)*1.22+min(D,60.)*F*.44)*I*nl*s*(i==1?1.4:1.);}else c+=al*I*rego(nl,dot(N,V),dot(L,V))*s;}
 // clair de planète, et lumière renvoyée par le sol sous la machine
 c+=al*(1.-me)*ao*(vec3(.105,.170,.145)*(.085+uP*.9)*sat(.45+.55*dot(N,uPl))+(ma?vec3(.085,.080,.076)*sat(.5-.55*dot(N,U))+.006:vec3(.0025)));
 vec3 Fr=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-sat(dot(N,V)),5.);bool suit=ma&&me>.5&&ro<.30&&uBi+1<uBd;
 if(suit){vec3 t2=th*Fr*(.45+.55*ao);if(max(t2.r,max(t2.g,t2.b))>.03){vec3 j=h3(ivec3(ij,int(uSeed)+uBi*64))-.5,d=normalize(reflect(rd,N)+j*ro*ro*1.6);if(dot(d,N)<0.)d=normalize(d+N*(.02-dot(d,N)));o1=vec4(p+N*max(.005,fp),1.);o2=vec4(d,ch);o3=vec4(t2,1.);}}
 else if(ma)c+=env(reflect(rd,N),U)*Fr*ao;
 o=vec4(min(col+th*c,vec3(260.)),prof_);}`;

/* suit un rayon jusqu'à la machine, au sol ou au ciel. Près du trou noir le rayon se courbe et traverse la couronne */
const MARCHE = TETE(3) + RELIEF + MACHINE + COMMUN + `
/* couronne de particules autour du trou noir, grossie pour être visible, et filets de matière venus des dix lances. q en rayons d'horizon */
vec3 corona(vec3 q){float r=length(q);if(r>7.)return vec3(0);vec3 n=q/max(r,1e-4);float f=nd(n*1.3+vec3(0,uT*.08,0)),g=texture(uN,n*3.4+vec3(uT*.05)-r*.07).a;float s=exp(-pow((r-1.55)/.30,2.))*(.6+1.6*g)+exp(-(r-1.)*1.5)*pow(sat(f*.75+g*.75-.42),2.)*2.2*step(1.25,r);
 if(uInj>.01){const float st=1.2566371;float az=atan(n.z,n.x),a2=(floor(az/st)+.5)*st;vec3 l=vec3(cos(.42)*cos(a2),sin(.42)*sign(n.y),cos(.42)*sin(a2));float e=length(cross(n,l))*r;s+=uInj*exp(-e*e*28.)*(.35+1.6*pow(.5+.5*sin(r*5.+uT*22.),3.))*step(1.3,r)*1.3;}
 return mix(vec3(.42,.20,1.),vec3(.92,.88,1.),sat(1.9-r*.55+uCore*.5))*s;}
uniform sampler2D uSo; // distance du sol, en log2(1+d), zéro pour le ciel
bool boule(vec3 q,vec3 rd,float R,inout float t0,inout float t1){float b=dot(q,rd),D=b*b-dot(q,q)+R*R;if(D<0.)return false;D=sqrt(D);if(D<b)return false;t0=min(t0,max(0.,-b-D));t1=max(t1,D-b);return true;}
void main(){ivec2 ij=ivec2(gl_FragCoord.xy);vec3 rd,O=vec3(0),lu=vec3(0),p;float ch=0.,ts=1e9,t0=1e9,t1=-1.;bool sol=uBi>0;
 if(!sol){rd=vue();float l=texelFetch(uSo,ij,0).r;if(l>0.)ts=exp2(l)-1.;}else{vec4 a=texelFetch(rA,ij,0);if(a.w<.5)discard;O=a.xyz;a=texelFetch(rB,ij,0);rd=a.xyz;ch=a.w;}
 bool pres=uDev>.5&&uD<900.,lens=pres&&uCore>.001&&uD<140.;const float k=.115;int mat=0;bool clos=uX+uOpen<.004;
 if(pres){boule(uRo+O-vec3(0,4.8,0),rd,8.7+uX*4.,t0,t1);boule(uRo+O-vec3(ROV.x,1.02,ROV.y),rd,2.,t0,t1);}const float LOIN=700.;if(sol){t0=.012;t1=LOIN;} // un rayon réfléchi ou courbé doit retrouver le sol lui-même ; au-delà, l'horizon
 float t=t0,cp=1.,tp=t0;if(t1>0.)for(int i=0;i<(uPas>>uBi);i++){if(t>min(ts,t1))break;p=O+rd*t;float fp=max((ch+t)*uPix,1e-5),h=1e9;
   if(lens){vec3 q=uRo+p-uC;float r=length(q);if(r<7.*k){if(r<k){mat=3;break;}float ds=max(r*(r>3.*k?.14:uBi==0?.055:.08),.004);vec3 w=cross(q,rd);float h2=dot(w,w);lu+=smoothstep(1.55,2.35,sqrt(h2)/k)*corona(q/k)*ds*uCore*7.;vec3 np=p+rd*ds;rd=normalize(rd-1.5*k*.667*h2*q/pow(r,5.)*ds);t+=ds;O=np-rd*t;if(!sol){sol=true;ts=1e9;t1=LOIN;}cp=1.;tp=t;continue;}h=max(r-6.9*k,.01);
    // coque fermée : rien entre le cœur et les miroirs, on traverse d'un bond
    if(clos&&r<1.55){float b=dot(q,rd),D=b*b-r*r,e=b<0.?D+48.*k*k:-1.;t+=(e>0.?-b-sqrt(e):-b+sqrt(D+2.4025))+.002;continue;}}
   if(pres)h=min(h,mach(uRo+p)*.92);if(h<max(.0008,fp*(.5+float(uBi)))){mat=1;break;}
   if(sol){float a=alt(p);if(a>HM)break;float c=pres&&a>5.&&length(uRo+p)<60.?a-3.5:a-hgt(p,a,fp*2.,max((ch+t)*.02,1.1),0);if(c<0.){mat=2;t=mix(tp,t,cp/(cp-c));break;}cp=c;tp=t;h=min(h,max(c,(ch+t)*.08));}
   t+=h;}
 if(mat==0&&(sol?dot(rd,uCc)<0.:ts<1e9)){mat=2;if(!sol)t=ts;}
 o=vec4(O+rd*t,mat==1?gM:mat==2?-1.:mat==3?-3.:-2.);o1=vec4(rd,ch+t);o2=vec4(lu,1.);}`;

/* volumes et source nue, par-dessus l'image éclairée */
const VAPEUR = HEAD + RELIEF + COMMUN + `uniform float uDev;void main(){vec4 c0=texelFetch(uAv,ivec2(gl_FragCoord.xy),0);vec3 col=c0.rgb,d0=vue();float dist=exp2(c0.a)-1.,T=1.,jt=grain();
 // vapeur de roche : elle se détend librement, sans air pour la freiner
 if(uVap>.002){vec3 Q=uRo-vec3(0,uC.y*.4,0);float R=uRv*1.15,b=dot(Q,d0),D=b*b-dot(Q,Q)+R*R;if(D>0.){D=sqrt(D);float t0=max(0.,-b-D),t1=min(dist,-b+D);if(t1>t0){float dt=(t1-t0)/float(uVo);vec3 E=vec3(0);for(int i=0;i<uVo;i++){vec3 z=Q+d0*(t0+(float(i)+jt)*dt);float r=length(z),x=r/uRv;vec3 n=z/max(r,1.);float n1=nd(n*.75+x*.10+.2)-.5,n2=nz(n*2.1+n1*.8-x*.22)-.5,n3=nd(n*7.3+n2*1.4-x*.30)-.5,y=x*(1.+n1*.30+n2*.16+n3*.05);
  float w=pow(sat(1.-y*y),1.7)*(.55+1.1*n2+.7*n3)+.62*exp(-pow((y-.90)/.075,2.))*sat(.75+1.5*n2+n3);w=max(w,0.)*smoothstep(1.14,.94,x);E+=T*mix(vec3(1.,.36,.13),vec3(.74,.66,1.),sat(uVap*1.35-.15-x*.55+n2*.5))*w*uVap*1.15/uRv*dt;T*=exp(-w*uVap*.42/uRv*dt);}col=col*T+E;}}}
 // la source nue : disque saturé et diffusion optique
 if(uI>0.&&uDev<.5){vec3 e=uC-uRo;float D=length(e);vec3 w=e/D;if(dot(w,d0)>0.){float an=length(cross(w,d0)),bq=dot(uCc,w),cq=uA0*(uA0+2.*RL),Dq=bq*bq-cq;bool ca=Dq>0.&&(-bq-sqrt(Dq))>0.&&(-bq-sqrt(Dq))<D-200.;float a=max(an/(uPix*2.2),1.);col+=T*bb(uTp)*uI*(ca?0.:1.)*(180./(a*a)+.0022/(an*an*60.+.010)+.020*exp(-an*26.));}}
 o=vec4(min(col,vec3(260.)),c0.a);}`;

/* éjectas : chaque point est un paquet de débris lancé pendant l'ouverture du cratère. Vitesse d'éjection selon la distance au centre (loi d'échelle
   gravitaire, v ~ x⁻¹·⁹), départ vers 45 degrés, puis chute libre autour de la lune. Tout se calcule depuis le numéro du point et l'heure. */
const DEBRIS_V = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform sampler2D uBB;uniform vec3 uRo,uF,uR,uU,uSun;uniform vec2 uTan,uRes,uJit,uShift;uniform float uTf,uRm,uPix,uExpo,uNbf;uniform int uPd;flat out vec4 vC,vA;
const float RL=220000.,GM=8.712e9;
uint h(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;}
float r(inout uint s){s=h(s+0x9e3779b9u);return (float(s>>8)+.5)/16777216.;}
vec3 bb(float T){return textureLod(uBB,vec2(log(clamp(T,800.,40000.)/800.)/log(50.),.5),0.).rgb;}
vec2 ecran(vec3 e){return vec2(dot(e,uR),dot(e,uU))/max(dot(e,uF),1.)/uTan;}
void main(){uint s=h(uint(gl_VertexID)*747796405u+9u);gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=1.;
 // quelques gerbes serrées, beaucoup de faibles ; la moitié de leur matière voyage en grumeaux
 float gz=sqrt(-2.*log(r(s)))*cos(6.2831853*r(s)),x=pow(r(s),.72),ph=r(s)*6.2831853,j=0.,gr=r(s);if(gr<.66){j=floor(pow(r(s),1.8)*150.);uint q=h(uint(j)*2654435u+77u);ph=r(q)*6.2831853+gz*mix(.004,.026,r(q)*r(q));if(gr<.36){uint k=h(q+uint(floor(r(s)*11.))*9781u);x=r(k)+gz*.014*(.3+r(k));ph+=(r(k)-.5)*.03;}}
 x=mix(.05,.985,clamp(x,0.,1.));float tl=-95.*log(1.-x)*(.94+.12*r(s)),dt=uTf-tl;if(dt<=0.)return;
 float v0=.66*sqrt(.18*uRm)*pow(x,-1.9),v=v0/(1.+v0/2900.)*mix(.88,.42,smoothstep(.45,.1,x))*(1.+r(s)*mix(.27,1.7,smoothstep(.45,.1,x)))*(1.+.14*sin(j*17.3)),an=radians(mix(62.,43.,x))+(r(s)-.5)*.09,A=x*uRm/RL;
 vec3 up=vec3(sin(A)*cos(ph),cos(A),sin(A)*sin(ph)),ou=vec3(cos(A)*cos(ph),-sin(A),cos(A)*sin(ph)),p=up*RL,w=v*(cos(an)*ou+sin(an)*up);
 float ds=dt/float(uPd);w-=p*(GM/pow(dot(p,p),1.5))*ds*.5;for(int i=0;i<uPd;i++){p+=w*ds;float q=dot(p,p);if(q<RL*RL*.9985&&i>0)return;w-=p*(GM/(q*sqrt(q)))*ds;}
 vec3 e=p-vec3(0,RL,0)-uRo;float z=dot(e,uF),di=length(e);if(z<200.)return;vec2 n=ecran(e),n2=(ecran(e+w*(di*.002/max(length(w),1.)))-n)*uRes*.5;
 float k1=r(s),k2=r(s),w0=min(90.+.0075*v*dt*(.25+k1*k1*1.6),9000.),R=max(w0/(z*uPix),.72),Re=R*z*uPix,l2=length(n2),al=1.+2.6*clamp(l2*uPix/.002,0.,1.);gl_Position=vec4(n-uShift-2.*uJit/uRes,0.,1.);gl_PointSize=min(R*al*4.2,220.);
 vA=vec4(l2>1e-5?n2/l2*vec2(1,-1):vec2(1,0),al,di);
 float T0=mix(1450.,3300.,pow(1.-x,1.4))*(.82+.40*k2),T=T0*pow(1.+dt/mix(40.,150.,k1),-.42),bs=dot(p,uSun),li=bs>0.?1.:smoothstep(RL*.99,RL*1.01,sqrt(max(dot(p,p)-bs*bs,0.))),cg=dot(-e/di,uSun);
 // éclairée par le soleil : la face tournée vers lui cache l'autre
 li*=mix(.30,1.,smoothstep(-.7,.8,dot(ou,uSun)));
 vec3 c=vec3(.36,.33,.305)*vec3(1.,.95,.88)*1.25*li*(mix(.40,1.,.5+.5*cg)+1.1*pow(.5-.5*cg,6.))+bb(T)*pow(T/2600.,4.2)*smoothstep(650.,1200.,T)*3.4*uExpo;
 vC=vec4(c,6.2e5*uNbf/(Re*Re*al)*mix(.30,1.5,x*x)*(.25+1.7*k2*k2)*smoothstep(0.,5.,dt));}`;
const DEBRIS_F = `#version 300 es
precision highp float;precision highp sampler2D;uniform sampler2D uC;flat in vec4 vC,vA;layout(location=0) out vec4 o;
void main(){vec2 q=gl_PointCoord*2.-1.;q=vec2(dot(q,vA.xy),dot(q,vec2(-vA.y,vA.x))*vA.z);float r=dot(q,q);if(r>1.||exp2(texelFetch(uC,ivec2(gl_FragCoord.xy),0).a)-1.<vA.w)discard;float a=vC.a*(exp(-r*2.4)-.0907)*1.1;o=vec4(vC.rgb*a,a);}`;

/* altimètre : la carte graphique mesure la hauteur libre sous la caméra et la distance à la machine, avec le même sol que l'image */
const SONDE = HEAD + RELIEF + MACHINE + `float code(float x){return sign(x)*log2(1.+abs(x)*16.);}
void main(){if(gl_FragCoord.x<1.)o=vec4(code(uA0-hgt(vec3(0),uA0,.02,0.,1)),code(uDev>.5?mach(uRo):1e6),0.,0.);else o=vec4(uDev>.5?mN(uRo,.02):vec3(0,1,0),0.);}`;

/* antialiasage temporel : chaque point est retrouvé dans l'image précédente grâce à sa distance (alpha, en log2). Les débris sont mêlés à la lecture */
const TAA = HEAD + `uniform sampler2D uC,uP,uPa;uniform vec2 uRes,uTan,pTan,uShift,pShift;uniform vec3 uF,uR,uU,pF,pR,pU,uDx;uniform float uK,uPo;vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}
vec4 lit(vec2 p){vec4 c=texture(uC,p);if(uPo>.5){vec4 d=texture(uPa,p);float a=1.-exp(-d.a);c.rgb=c.rgb*(1.-a)+d.rgb*(d.a>1e-5?a/d.a:1.);}return c;}
void main(){vec2 p=1./uRes;vec4 c0=lit(v);vec3 c=tm(c0.rgb),m=vec3(0),m2=m;float z=c0.a;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec4 q=lit(v+vec2(x,y)*p);vec3 s=tm(q.rgb);m+=s;m2+=s*s;z=min(z,q.a);}m/=9.;vec3 g=sqrt(max(m2/9.-m*m,0.));z=exp2(z)-1.;
 vec2 n=(v*2.-1.+uShift)*uTan;vec3 w=normalize(uF+uR*n.x+uU*n.y)*z+uDx;float d=dot(w,pF);vec2 h=(vec2(dot(w,pR),dot(w,pU))/max(d,1e-4)/pTan-pShift)*.5+.5;float k=uK*step(0.,min(h.x,h.y))*step(max(h.x,h.y),1.)*step(0.,d);
 // historique relu avec un filtre net (Catmull-Rom en cinq lectures)
 vec2 pp=h*uRes,t1=floor(pp-.5)+.5,f=pp-t1,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),wm=w1+w2,ta=(t1-1.)*p,tb=(t1+w2/wm)*p,tc=(t1+2.)*p;vec3 H=texture(uP,vec2(tb.x,ta.y)).rgb*wm.x*w0.y+texture(uP,vec2(ta.x,tb.y)).rgb*w0.x*wm.y+texture(uP,tb).rgb*wm.x*wm.y+texture(uP,vec2(tc.x,tb.y)).rgb*w3.x*wm.y+texture(uP,vec2(tb.x,tc.y)).rgb*wm.x*w3.y;H/=wm.x*w0.y+w0.x*wm.y+wm.x*wm.y+w3.x*wm.y+wm.x*w3.y;
 vec3 q=clamp(tm(max(H,0.)),m-g*1.25,m+g*1.25);vec3 r=mix(c,q,k);o=vec4(r/max(1.-max(r.r,max(r.g,r.b)),1e-4),1.);}`;
const DOWN = HEAD + `uniform sampler2D uC;uniform vec2 uPx;void main(){vec3 s=min(texture(uC,v).rgb,vec3(90.))*4.;s+=texture(uC,v+uPx*vec2(1,1)).rgb+texture(uC,v+uPx*vec2(-1,1)).rgb+texture(uC,v+uPx*vec2(1,-1)).rgb+texture(uC,v+uPx*vec2(-1,-1)).rgb;o=vec4(min(s/8.,vec3(90.)),1.);}`;
const UPS = HEAD + `uniform sampler2D uC,uB;uniform vec2 uPx;uniform float uK;void main(){vec3 s=vec3(0);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)s+=texture(uB,v+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(texture(uC,v).rgb+s/16.*uK,1.);}`;
const FINAL = HEAD + `uniform sampler2D uC,uB,uB2;uniform float uExp,uWh,uFade,uSeed,uHit,uBl;uniform vec2 uRes;
vec3 aces(vec3 x){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 q=v-.5,p=1./uRes;float ca=dot(q,q)*.003+uHit*.016;vec3 c;c.r=texture(uC,v-q*ca).r;c.g=texture(uC,v).g;c.b=texture(uC,v+q*ca).b;vec3 bl=(texture(uC,v+vec2(p.x,0)).rgb+texture(uC,v-vec2(p.x,0)).rgb+texture(uC,v+vec2(0,p.y)).rgb+texture(uC,v-vec2(0,p.y)).rgb)*.25;c=max(c+(c-bl)*.25/(1.+c*2.),0.);
 vec3 an=vec3(0);for(int i=-12;i<13;i++){float f=float(i);an+=max(texture(uB2,v+vec2(f*.019,0.)).rgb-.8,0.)*exp(-abs(f)*.26);}c+=texture(uB,v).rgb*uBl+an*vec3(.55,.5,1.)*.010;
 c*=uExp*(1.-.6*dot(q,q));c=aces(c*1.2);c=mix(c,c*c*(3.-2.*c),.32);c=mix(c,vec3(1.,.985,1.),uWh);c=pow(max(c,0.),vec3(1./2.2));c+=(h(gl_FragCoord.xy+uSeed)-.5)*.022;o=vec4(c*uFade,1.);}`;
