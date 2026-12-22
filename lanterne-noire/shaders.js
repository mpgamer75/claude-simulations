'use strict';
/* La Lanterne noire — WebGL2 brut. Unité : le mètre, du boulon à la lune entière. Origine : le site. */
const VS = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;in vec2 v;layout(location=0) out vec4 o;
#define PI 3.14159265359
#define texture(s,p) textureLod(s,p,0.)
float sat(float x){return clamp(x,0.,1.);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
`;
const NOISE3 = HEAD + `uniform float z;
vec3 h3(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673U,3812015801U,2798796415U);uint n=q.x^q.y^q.z;return vec3(uvec3(n)*uvec3(1597334673U,3812015801U,2798796415U))/4294967295.;}
float wor(vec3 p,float f){p*=f;vec3 i=floor(p),w=fract(p);float d=9.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){vec3 g=vec3(a,b,c),k=mod(i+g,f);vec3 r=g+h3(k+f*7.)-w;d=min(d,dot(r,r));}return 1.-min(1.,sqrt(d));}
float gr(vec3 p,float f){p*=f;vec3 i=floor(p),w=fract(p),u=w*w*w*(w*(w*6.-15.)+10.);float r=0.;for(int a=0;a<2;a++)for(int b=0;b<2;b++)for(int c=0;c<2;c++){vec3 g=vec3(a,b,c),q=h3(mod(i+g,f)+f*3.)*2.-1.;vec3 m=mix(1.-u,u,g);r+=m.x*m.y*m.z*dot(q,w-g);}return r;}
void main(){vec3 p=vec3(v,z);o=vec4(wor(p,4.)*.6+wor(p,8.)*.28+wor(p,16.)*.12,wor(p,9.)*.55+wor(p,18.)*.3+wor(p,32.)*.15,(gr(p,3.)*.6+gr(p,6.)*.3+gr(p,12.)*.15)*.8+.5,(gr(p+.37,5.)*.6+gr(p+.37,10.)*.3+gr(p+.37,22.)*.18)*.8+.5);}`;
const TRACE = HEAD + `
uniform sampler3D uN;uniform sampler2D uCt,uBB;uniform vec3 uRo,uF,uR,uU,uSun,uPl;uniform vec2 uTan,uRes,uJit,uShift;uniform float uPix,uT,uSteps,uSeed,uD;
uniform float uX,uOpen,uSpin,uInj,uCore,uCut,uDev;uniform int uHi; // machine
uniform vec3 uC;uniform float uI,uS,uTp,uP; // source : position, éclat affiché, échelle, température apparente, log de puissance
uniform float uTf,uRc,uRq,uRv,uLe,uVap,uMelt,uCool,uExpo; // après l'éclat
const float RL=220000.;const float HC=7.;
float nz(vec3 p){return texture(uN,p).b;}float nd(vec3 p){return texture(uN,p).a;}
vec3 bb(float T){return texture(uBB,vec2(log(clamp(T,800.,40000.)/800.)/log(50.),.5)).rgb;}
/* altitude au-dessus d'une sphère de 220 km, sans perte de précision près du site */
float alt0(vec3 p){float q=dot(p,p)+2.*RL*p.y;return q/(sqrt(max(q+RL*RL,1.))+RL);}
vec3 upv(vec3 p){return normalize(p+vec3(0,RL,0));}
vec2 arc(vec3 p){float r=length(p.xz);if(r<1e-3)return p.xz;return p.xz*(atan(r,RL+p.y)*RL/r);}
float relief(vec2 s,float fp,float mn){float l=length(s),h=0.,L=74000.;vec2 q=s;for(int k=0;k<7;k++){if(L<mn)break;float w=smoothstep(.06,.42,l/L)+(k==0?.0:0.);float lod=log2(max(fp*1024./L,1.));if(lod<9.)h+=(textureLod(uCt,q/L+float(k)*vec2(.37,.61)+vec2(.13,.29),lod).r)*L*w*(k<2?.80:1.);q=mat2(.80,.60,-.60,.80)*q;L*=.137;}return h;}
float bowl(float s){if(uRc<1.)return 0.;float x=s/uRc;float b=-.21*uRc*(1.-smoothstep(0.,1.,x))*(1.-.18*exp(-x*x*40.));float rim=.050*uRc*exp(-pow((x-1.06)/.16,2.))+.018*uRc*exp(-max(x-1.,0.)*3.)*step(1.,x);return b+rim*smoothstep(.0,.3,x);}
float hgt(vec3 p,float fp,float mn){vec2 s=arc(p);float l=length(s);float k=1.-smoothstep(1.15,.55,l/max(uRc,1.))*step(1.,uRc)*.85;return relief(s,fp,mn)*k+bowl(l);}
/* ---------- la machine ---------- */
float gM;
void add(inout float d,float x,float m){if(x<d){d=x;gM=m;}}
float bx(vec3 p,vec3 b){vec3 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.);}
float cap(vec3 p,vec3 a,vec3 b,float r){vec3 q=p-a,e=b-a;return length(q-e*sat(dot(q,e)/dot(e,e)))-r;}
float tor(vec3 p,float R,vec2 b){vec2 q=vec2(length(p.xz)-R,p.y);vec2 w=abs(q)-b;return length(max(w,0.))+min(max(w.x,w.y),0.)-.012;}
float mach(vec3 p){vec3 q=p-vec3(0,HC,0);float bd=length(p-vec3(0,4.8,0))-(8.6+uX*4.);gM=0.;if(bd>2.)return bd-1.;float d=1e3;float r=length(q);
 // 1. anneaux gyroscopiques
 vec3 a=q;a.xy=rot(uSpin)*a.xy;add(d,tor(a,2.18+uX*.25,vec2(.055,.10)),1.);a.yz=rot(uSpin*1.31+.9)*a.yz;add(d,tor(a,2.42+uX*.65,vec2(.055,.12)),1.);a.xy=rot(1.2-uSpin*.77)*a.xy;add(d,tor(a,2.68+uX*1.1,vec2(.06,.14)),1.);
 // 2. miroirs : douze pétales sur les faces d'un dodécaèdre
 {const float f=1.618034,n=.5257311;vec3 e=abs(q),sg=sign(q+1e-6);float c1=(e.y+f*e.z)*n,c2=(e.x+f*e.y)*n,c3=(e.z+f*e.x)*n;vec3 N=c1>c2&&c1>c3?vec3(0,1,f)*n:c2>c3?vec3(1,f,0)*n:vec3(f,0,1)*n;float mv=uX*1.45+uOpen*2.1;vec3 w=e-N*mv;float m0=dot(w,N);float s2=-9.;vec3 V[6];V[0]=vec3(0,1,f)*n;V[1]=vec3(1,f,0)*n;V[2]=vec3(f,0,1)*n;V[3]=vec3(0,-1,f)*n;V[4]=vec3(-1,f,0)*n;V[5]=vec3(f,0,-1)*n;for(int i=0;i<6;i++)if(dot(V[i],N)<.99)s2=max(s2,dot(w,V[i]));float lw=length(w);float sh=abs(lw-1.62)-.040;float ed=(s2-m0)*.62+.030;float pe=max(sh,ed);pe=max(pe,-m0);add(d,pe*.86,lw<1.62?3.:2.);
  // nervure et vérin au dos de chaque pétale
  float bk=max(abs(lw-1.72)-.05,max(length(w-N*m0)-.34,-(length(w-N*m0)-.24)));add(d,max(bk,-m0)*.8,4.);}
 // 3. cage : cinq arceaux et leurs jambes
 float az=atan(q.z,q.x),st=2.*PI/5.,id=floor(az/st+.5);vec3 g=q;g.xz=rot(id*st)*g.xz;g.x-=uX*2.3+uOpen*.55;
 {float ar=length(vec2(max(g.x,0.),g.y))-3.32;float rb=length(max(abs(vec2(ar,g.z))-vec2(.13,.20-.05*sin(g.y*1.2)),0.))-.05;rb=max(rb,-g.y-2.35);add(d,rb*.9,5.);float slot=max(abs(ar-.17)-.04,abs(g.z)-.045);add(d,max(slot,-g.y-2.2),6.);
  add(d,cap(g,vec3(2.36,-2.28,0),vec3(4.55,-6.55,0),.17-.02*sin(g.y*3.)),5.);add(d,cap(g,vec3(2.9,-3.6,0),vec3(2.4,-6.3,0),.07),4.);vec3 ft=g-vec3(4.62,-6.72,0);add(d,max(length(ft.xz)-.62,abs(ft.y)-.11)-.03,4.);
  float j=length(g-vec3(2.36,-2.28,0))-.30;add(d,j,4.);}
 add(d,max(length(q.xz)-.62-uOpen*0.,abs(q.y-3.42-uX*1.4-uOpen*2.6)-.10)-.04,4.);
 // 4. injecteurs : dix lances entre les arceaux
 {float a2=floor(az/st)*st+st*.5;vec3 k=q;k.xz=rot(a2)*k.xz;k.x-=uX*3.0+uOpen*.7;float s=sign(k.y);k.y=abs(k.y);vec2 dr=vec2(cos(.42),sin(.42));vec2 l=vec2(dot(k.xy,dr),dot(k.xy,vec2(-dr.y,dr.x)));float ra=length(vec2(l.y,k.z));float b=max(ra-(.10+.05*smoothstep(2.6,3.4,l.x)),abs(l.x-3.45)-1.45);add(d,b,7.);float cl=max(abs(ra-.235)-.05,max(abs(fract(l.x*2.6)-.5)/2.6-.075,abs(l.x-3.75)-.98));add(d,cl*.9,8.);add(d,max(ra-.34,abs(l.x-4.98)-.20)-.03,4.);
  // 5. radiateurs
  vec3 t=q;t.xz=rot(a2)*t.xz;t.x-=uX*3.4;t-=vec3(4.9,-4.95,0.);float fi=clamp(floor(t.z/.19+.5),-4.,4.);add(d,bx(t-vec3(0,0,fi*.19),vec3(.92,1.28,.022)),9.);add(d,bx(t-vec3(-.98,-.2,0),vec3(.09,1.35,.88)),4.);add(d,cap(t,vec3(-1.,.6,0),vec3(-2.9,2.1,0),.085),4.);}
 // 6. socle
 {float o8=max(abs(q.y+6.62)-.20,length(q.xz)-3.1);o8=max(o8,-(length(q.xz)-1.9));add(d,o8-.03,4.);add(d,max(length(q.xz)-.95,abs(q.y+5.35)-1.35)-.03,10.);add(d,max(length(q.xz)-.36+.08*sin(q.y*9.),abs(q.y+3.35)-1.05),7.);}
 if(uCut>.5){float cz=dot(q,normalize(vec3(uF.x,0,uF.z)));float pl=-cz-.02;d=max(d,max(pl,length(q)-9.));}
 return d;}
vec3 mN(vec3 p,float e){vec2 k=vec2(1.,-1.);return normalize(k.xyy*mach(p+k.xyy*e)+k.yyx*mach(p+k.yyx*e)+k.yxy*mach(p+k.yxy*e)+k.xxx*mach(p+k.xxx*e));}
float mSh(vec3 p,vec3 l,float mx){if(uDev<.5)return 1.;float b=dot(p-vec3(0,5,0),l),c=dot(p-vec3(0,5,0),p-vec3(0,5,0))-100.-uX*120.;float D=b*b-c;if(D<0.)return 1.;D=sqrt(D);float t=max(.03,-b-D),e=min(mx,-b+D);float s=1.;for(int i=0;i<34;i++){if(t>e)break;float d=mach(p+l*t);s=min(s,sat(.5+26.*d/t));t+=clamp(d,.025,1.2);if(s<.02)break;}return s*s*(3.-2.*s);}
/* ---------- ciel ---------- */
vec3 stars(vec3 d){vec3 c=vec3(0);for(int k=0;k<3;k++){float S=k==0?55.:k==1?130.:260.;vec3 s=d*S,i=floor(s);float h=h21(i.xy+i.z*37.7);if(h<(k==0?.975:.984))continue;vec3 e=i+.5+(vec3(h21(i.yz),h21(i.zx+7.),h21(i.xy+13.))-.5)*.6;float dd=length(cross(normalize(e),d)),sg=max(uPix*.62,.00034);float m=pow(h21(i.xz+3.),8.)*30.+.45;c+=mix(vec3(1.,.74,.52),vec3(.66,.8,1.),h21(i.yx+9.))*m*exp(-dd*dd/(sg*sg))*min(1.,6e-7/(sg*sg))*(k==0?1.:k==1?.5:.22);}return c;}
vec3 sky(vec3 d){vec3 c=vec3(0);float R=.30,b=dot(d,uPl);float a=0.;
 if(b>.8){vec3 u=normalize(cross(vec3(.25,.95,.1),uPl)),w=cross(uPl,u);vec2 q=vec2(dot(d,u),dot(d,w))/sin(R)/b*cos(R);float r2=dot(q,q);a=smoothstep(1.,.992,r2);vec3 N=normalize(u*q.x+w*q.y-uPl*sqrt(max(1.-r2,0.)));vec3 s=vec3(q.x,q.y*2.6,.4);float w1=nz(s*.45),w2=nd(s*vec3(.8,2.1,1.)+w1*.5),w3=nd(s*vec3(2.2,6.,1.)+w2*.4);vec3 al=mix(vec3(.10,.24,.22),vec3(.60,.62,.42),sat(w1*.7+w2*.7-.25));al=mix(al,vec3(.78,.50,.34),smoothstep(.55,.72,w3)*.5);float nl=dot(N,uSun);vec3 pc=al*max(nl,0.)*1.5;pc+=vec3(.25,.60,.55)*pow(1.-sat(dot(N,-uPl)),4.)*smoothstep(-.1,.3,nl)*.7;
  // la géante voisine s'éclaire sous l'éclat
  pc+=al*(.16+.84*sat(dot(N,-uPl)))*uP*vec3(.95,.92,1.)*.55;c+=pc*a;}
 float m=dot(d,uSun);float an=acos(min(m,1.));c+=(stars(d)*(1.-a)/(1.+uP*30.))+vec3(1.,.96,.90)*(smoothstep(.0085,.0070,an)*120.+exp(-an*60.)*1.4)*(1.-a);return c;}
/* ---------- lumière ---------- */
vec3 srcCol(){return bb(uTp);}
float srcE(vec3 p){vec3 e=uC-p;return uI*uS*uS/max(dot(e,e),.25);}
vec3 ground(vec3 p,vec3 rd,float t){vec2 s=arc(p);float l=length(s);float fp=max(t*uPix,.004);vec3 U=upv(p);float e=max(fp*1.4,.012);vec3 X=normalize(cross(U,vec3(0,0,1.))),Z=cross(X,U);float h0=hgt(p,fp,0.),hx=hgt(p+X*e,fp,0.),hz=hgt(p+Z*e,fp,0.);vec3 N=normalize(U-X*(hx-h0)/e*1.15-Z*(hz-h0)/e*1.15);
 float a1=nd(vec3(s*.000021,.3)),a2=nd(vec3(s*.00031,.6)),a3=nd(vec3(s*.013,.2)),a4=texture(uN,vec3(s*.21,.8)).a;vec3 al=mix(vec3(.115,.105,.120),vec3(.30,.275,.27),sat(a1*.9+a2*.45-.30));al*=.80+.25*a3*(1.-smoothstep(300.,3000.,t))+.22*(a4-.5)*exp(-t*.03)+.1;
 // éjectas clairs et sol vitrifié
 vec3 c=vec3(0);float sl=sat(dot(N,uSun));float hz2=dot(U,uSun);if(sl>0.){float sh=1.,q=max(fp*4.,.3);for(int i=0;i<12;i++){vec3 z=p+uSun*q;sh=min(sh,sat(.5+ (alt0(z)-hgt(z,fp*2.+q*.02,q*.05))/(q*.05)));q*=2.1;if(q>60000.)break;}c+=al*vec3(1.,.95,.88)*1.9*sl*sh*smoothstep(-.02,.05,hz2)*(t<900.?mSh(p+N*.02,uSun,60.):1.);}
 c+=al*vec3(.10,.17,.17)*.05*(.5+.5*dot(N,uPl))*(1.+uP*14.);
 vec3 e2=uC-p;float ds=length(e2);vec3 L=e2/ds;float nl=dot(N,L);
 if(uI>0.){float sh=1.;if(uDev>.5&&l<400.)sh=mSh(p+N*.03,L,ds-1.45);else if(nl>0.){float q=max(fp*4.,2.);for(int i=0;i<13;i++){if(q>ds)break;vec3 z=p+L*q;sh=min(sh,sat(.5+(alt0(z)-hgt(z,fp*2.+q*.02,q*.05))/(q*.045)));q*=2.;}}
  c+=al*srcCol()*srcE(p)*sat(nl)*sh*(uDev>.5?1.:1.);}
 // température du sol : flux absorbé puis refroidissement
 float Tg=0.;if(uMelt>0.){float F=uMelt/max(dot(e2,e2),1.)*sat(dot(U,L)*1.0+.04);Tg=min(pow(F,.25),5200.+1500.*a2)*uCool;Tg*=.80+.34*a2+.18*(a3-.5);}
 if(uRc>1.){float x=l/uRc;float cr=pow(1.-abs(2.*nz(vec3(s*.000035,.4)+.12*nd(vec3(s*.00012,.1)))-1.),16.);cr=max(cr,pow(1.-abs(2.*nd(vec3(s*.000085,.7))-1.),14.)*.8);float rad=smoothstep(3.4,.9,x)*smoothstep(uRq*1.02,uRq*.7,l);Tg=max(Tg,(1500.+900.*uCool)*cr*rad*sat(uCool*2.6+.25));Tg=max(Tg,mix(1050.,3400.,uCool)*smoothstep(1.02,.25,x)*(.62+.55*a2+.25*(a1-.5)));al*=1.;}
 c+=bb(Tg)*pow(Tg/2600.,4.2)*smoothstep(650.,1300.,Tg)*3.2*uExpo;
 // front sismique : la poussière saute
 if(uRq>1.){float w=3200.+uRq*.040,x=(l-uRq)/w;float d=exp(-x*x)+.35*exp(-max(-x,0.)*.35)*step(x,0.);c=mix(c,vec3(.36,.33,.33)*(vec3(1.,.95,.88)*max(hz2,0.)*1.5+srcCol()*srcE(p)*.7+.015),sat(d*.95*exp(-uRq/600000.)));}
 return c;}
vec3 metal(vec3 p,vec3 rd,float t){vec3 N=mN(p,max(.0016,t*uPix*.7));mach(p);float m=gM;vec3 q=p-vec3(0,HC,0),V=-rd;float n=nd(q*.33),f=nd(q*1.7),g=nd(q*7.);vec3 al;float ro=.4,me=0.;vec3 em=vec3(0);
 if(m<1.5){al=vec3(.86,.46,.27);me=1.;ro=.24+.2*f;float a=atan(q.z,q.x)*30.+q.y*8.;al*=.75+.25*smoothstep(.04,.12,abs(fract(a*.35)-.5));em=vec3(.35,.75,1.)*pow(uInj,2.)*.16*step(.9,fract(a*.35));}
 else if(m<2.5){al=mix(vec3(.80,.77,.71),vec3(.58,.55,.52),smoothstep(.45,.7,n+g*.12));ro=.34;vec3 e=abs(q);float hx=smoothstep(.02,.05,abs(fract(e.x*3.1+e.y*1.3)-.5))*smoothstep(.02,.05,abs(fract(e.z*3.1-e.y*1.3)-.5));al*=.62+.38*hx;}
 else if(m<3.5){me=1.;ro=.09;float c=dot(N,V);al=mix(vec3(.50,.34,.92),vec3(1.,.66,.40),.5+.5*sin(c*5.2+n*4.));al=mix(al,vec3(.92,.86,.95),.22);}
 else if(m<4.5){al=mix(vec3(.13,.135,.15),vec3(.24,.24,.25),f);me=.7;ro=.42;}
 else if(m<5.5){al=mix(vec3(.90,.87,.79),vec3(.70,.66,.60),smoothstep(.5,.75,n+g*.15));ro=.30;float s=smoothstep(.012,.03,abs(fract(q.y*1.15)-.5));al*=.55+.45*s;al=mix(al,vec3(.20,.19,.19),smoothstep(-5.6,-6.7,q.y)*.65);}
 else if(m<6.5){al=vec3(.05);em=mix(vec3(.45,.25,1.),vec3(.95,.85,1.),uCore)*(.35+uInj*3.*(.6+.4*sin(q.y*5.-uT*9.))+uCore*1.2);}
 else if(m<7.5){al=vec3(.62,.63,.66);me=1.;ro=.22+.2*f;}
 else if(m<8.5){al=vec3(.88,.42,.20);me=1.;ro=.32;float r=length(q);em=vec3(.55,.45,1.)*uInj*2.2*pow(.5+.5*sin(r*4.+uT*16.),6.);}
 else if(m<9.5){al=vec3(.05,.19,.20);ro=.5;em=mix(vec3(1.,.16,.03),vec3(1.,.55,.2),uInj)*uInj*uInj*(.55+.45*sin(q.y*2.+n*6.))*.75;}
 else{al=mix(vec3(.80,.77,.70),vec3(.55,.52,.48),n);ro=.4;al*=.6+.4*smoothstep(.02,.05,abs(fract(q.y*1.6)-.5));em=vec3(.5,.3,1.)*step(.93,fract(q.y*1.6+.02))*(.3+uInj);}
 if(uHi>0){int k=m<1.5?1:m<4.5&&m>1.5&&length(q)<5.?2:m<6.5&&m>4.5?3:m<8.5&&m>6.5?4:m<9.5&&m>8.5?5:6;}
 N=normalize(N+(vec3(g,nd(q*7.+.4),f)-.5)*.07);vec3 c=em;float ao=.5*sat(mach(p+N*.12)/.12)+.5*sat(mach(p+N*.5)/.5);
 vec3 Ls[2];vec3 Lc[2];Ls[0]=uSun;Lc[0]=vec3(1.,.95,.88)*3.1*mSh(p+N*.02,uSun,30.);vec3 e=uC-p;float d=length(e);Ls[1]=e/d;Lc[1]=uI>0.?srcCol()*srcE(p)*(d>1.8?mSh(p+N*.03,e/d,d-1.4):1.)*2.2:vec3(0);
 vec3 F0=mix(vec3(.045),al,me);for(int i=0;i<2;i++){vec3 L=Ls[i],h=normalize(L+V);float nl=sat(dot(N,L)),nh=sat(dot(N,h));float a2=ro*ro*ro*ro+1e-4;float D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.));vec3 F=F0+(1.-F0)*pow(1.-sat(dot(h,V)),5.);c+=(al*(1.-me)/PI*2.4+min(D,60.)*F*.28)*Lc[i]*nl;}
 vec3 r=reflect(rd,N);float up=smoothstep(-.12,.10,r.y);vec3 en=mix(vec3(.22,.205,.20)*(.55+uI*.25),vec3(.012,.016,.022)+vec3(.13,.22,.20)*smoothstep(.75,.98,dot(r,uPl)),up);en+=vec3(.9,.85,.8)*.6*smoothstep(.6,1.,dot(r,normalize(uSun+vec3(0,.6,0))));vec3 Fr=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-sat(dot(N,V)),5.);c+=en*Fr*ao*1.3;c+=al*(1.-me)*ao*(vec3(.030,.034,.040)+vec3(.12,.11,.105)*sat(.35-N.y*.6));return c;}
/* halo du trou noir : couronne de particules, grossie pour être visible */
vec3 corona(vec3 p,vec3 c,float k){vec3 q=(p-c)/k;float r=length(q);if(r>7.)return vec3(0);vec3 n=q/max(r,1e-4);float f=nd(n*1.3+vec3(0,uT*.08,0)),g=texture(uN,n*3.4+vec3(uT*.05)-r*.07).a;float s=exp(-pow((r-1.55)/.30,2.))*(.6+1.6*g)+exp(-(r-1.)*1.5)*pow(sat(f*.75+g*.75-.42),2.)*2.2*step(1.25,r);return mix(vec3(.42,.20,1.),vec3(.92,.88,1.),sat(1.9-r*.55+uCore*.5))*s;}
void main(){vec2 u=((v+uJit/uRes)*2.-1.+uShift)*uTan;vec3 rd=normalize(uF+uR*u.x+uU*u.y),ro=uRo;float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uSeed*.618034);
 vec3 col=vec3(0);float T=1.,t=0.;bool hit=false;vec3 p=ro,d=rd;const float HM=9000.;
 float A0=alt0(ro);float far=3e6;bool sph=true;{vec3 oc=ro+vec3(0,RL,0);float b=dot(oc,rd),RR=RL+HM,c=(A0-HM)*(A0+HM+2.*RL),D=b*b-c;if(D<0.)sph=false;else{float s=sqrt(D);if(c>0.)t=max(0.,-b-s);far=-b+s;if(far<0.)sph=false;}}
 bool near=uDev>.5&&uD<900.;float k=.115;vec3 cc=uC;bool lens=uCore>.001&&near&&uD<140.;
 if(near){float b=dot(ro-vec3(0,5,0),rd);t=0.;}
 int mat=0;
 if(sph||near)for(int i=0;i<300;i++){if(float(i)>=uSteps)break;p=ro+d*0.;p=ro+rd*t;float a=alt0(p);float fp=t*uPix;float h=a>HM?a-HM+50.+fp*2.:0.;if(a<=HM){float hh=hgt(p,fp,max(t*.012,1.2));h=(a-hh)*(uRc>1.?.55:.62);}
  float m=1e9;if(near){m=mach(p)*.92;}
  if(lens){vec3 q=p-cc;float r=length(q);if(r<7.*k){float ds=max(.05*r,.004);if(r<k){T=0.;hit=true;mat=3;break;}vec3 w=cross(q,rd);float h2=dot(w,w);col+=T*smoothstep(1.55,2.35,sqrt(h2)/k)*corona(p,cc,k)*ds*uCore*7.;vec3 ac=-1.5*k*.667*h2*q/pow(r,5.);vec3 np=p+rd*ds;rd=normalize(rd+ac*ds);ro=np-rd*(t+ds);t+=ds;if(m<.001){mat=1;hit=true;break;}continue;}m=min(m,max(r-6.9*k,.01));}
  float dd=min(h,m);if(dd<max(.0008,fp*.5)){hit=true;mat=m<h?1:2;break;}t+=dd*(i==0?.6+.4*jt:1.);if(t>far&&t>60.)break;}
 p=ro+rd*t;vec3 s=vec3(0);if(hit){if(mat==1)s=metal(p,rd,t);else if(mat==2)s=ground(p,rd,t);}else{s=sky(rd);t=1e9;}
 // volumes : boule de plasma, dôme de vapeur, rideau d'éjectas
 if(uTf>0.||uRv>0.){float RO=min(520000.,max(uRv*1.05,max(uLe*1.25+uRc*1.4,0.))+20000.);vec3 O=vec3(0,0,0);float b=dot(ro-O,rd),c=dot(ro-O,ro-O)-RO*RO,D=b*b-c;if(D>0.){D=sqrt(D);float t0=max(0.,-b-D),t1=min(t,-b+D);if(t1>t0){float N=52.,dt=(t1-t0)/N;for(int i=0;i<52;i++){if(T<.02)break;float q=t0+(float(i)+jt)*dt;vec3 z=ro+rd*q;float a=alt0(z);if(a<0.)continue;vec2 sv=arc(z);float l=length(sv);vec3 dn=normalize(z-vec3(0,1000.,0));float az=0.;
   vec3 em=vec3(0);float den=0.;
   // dôme de vapeur de roche
   if(uVap>.002){float r=length(z-vec3(0,uC.y*.4,0)),x=r/uRv;if(x<1.15){vec3 nq=dn*1.7;float n1=nd(nq*.8+x*.18),n2=texture(uN,nq*2.4+n1*.3-x*.25).r;float sh=exp(-pow((x-.93)/.10,2.))*1.1+.40*smoothstep(1.,.2,x);float n3=texture(uN,nq*6.5+n2*.4-x*.4).g;float w=sh*smoothstep(.36,.74,n1*.45+n2*.42+n3*.24);em+=mix(vec3(1.,.34,.12),vec3(.72,.62,1.),sat(uVap*1.5-.4+.4*(n2-.5)))*w*uVap*.95/uRv;den+=w*uVap*.45/uRv;}}
   // rideau d'éjectas : nappe conique à 48 degrés, filaments radiaux
   if(uLe>200.){float up=a,ou=l-uRc*1.02;float y=ou*1.11;float ln=(ou*.67+up*.743)/uLe;float ds=(up-y)*.67;float w=uRc*.055+max(ou,0.)*.13;if(ln>-.05&&ln<1.1){vec2 an=sv/max(l,1.);float fl=nd(vec3(an*1.9,ln*.22)),f2=nd(vec3(an*6.5,ln*.35)),f3=texture(uN,vec3(an*17.,ln*.9)).a;float ry=smoothstep(.44,.66,fl*.42+f2*.40+f3*.24);float g=exp(-ds*ds/(w*w))*smoothstep(-.05,.04,ln)*pow(sat(1.-ln*.92),1.6)*(.05+1.6*ry*ry);float e=g*7./(uRc*.8);den+=e;vec3 al=vec3(.33,.29,.275);float sl=sat(dot(upv(z),uSun)*3.+.35);em+=e*(al*vec3(1.,.95,.88)*1.05*(.30+.70*sat(.5+.5*dot(dn,uSun)))*sl+bb(1500.+1500.*uCool)*(.05+uCool*1.9)*exp(-ln*3.2)*1.3*uExpo);}}
   if(den>0.||em.x>0.){float al=1.-exp(-den*dt);col+=T*em*dt*(den>0.?al/max(den*dt,1e-5):1.);T*=1.-al;}}}}}
 col+=T*s;
 // la source nue : disque saturé et diffusion optique
 if(uI>0.&&uDev<.5){vec3 e=uC-uRo;float D=length(e);vec3 w=e/D;float an=length(cross(w,rd));if(dot(w,rd)>0.){vec3 oc=uRo+vec3(0,RL,0);float bq=dot(oc,w),cq=A0*(A0+2.*RL),Dq=bq*bq-cq;bool oc_=Dq>0.&&(-bq-sqrt(Dq))>0.&&(-bq-sqrt(Dq))<D-200.;float a=max(an/(uPix*2.2),1.);float vis=oc_?0.:1.;col+=srcCol()*uI*vis*(9./(a*a)*20.+.0022/(an*an*60.+.010)+.020*exp(-an*26.));}}
 o=vec4(min(col,vec3(260.)),1.);}`;
const TAA = HEAD + `uniform sampler2D uC,uP;uniform vec2 uRes;uniform float uK;vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}void main(){vec2 p=1./uRes;vec3 c=tm(texture(uC,v).rgb),m=vec3(0),m2=m;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec3 s=tm(texture(uC,v+vec2(x,y)*p).rgb);m+=s;m2+=s*s;}m/=9.;vec3 g=sqrt(max(m2/9.-m*m,0.));vec3 h=clamp(tm(texture(uP,v).rgb),m-g*1.2,m+g*1.2);vec3 r=mix(c,h,uK);o=vec4(r/max(1.-max(r.r,max(r.g,r.b)),1e-4),1.);}`;
const DOWN = HEAD + `uniform sampler2D uC;uniform vec2 uPx;void main(){vec3 s=min(texture(uC,v).rgb,vec3(90.))*4.;s+=texture(uC,v+uPx*vec2(1,1)).rgb+texture(uC,v+uPx*vec2(-1,1)).rgb+texture(uC,v+uPx*vec2(1,-1)).rgb+texture(uC,v+uPx*vec2(-1,-1)).rgb;o=vec4(min(s/8.,vec3(90.)),1.);}`;
const UPS = HEAD + `uniform sampler2D uC,uB;uniform vec2 uPx;uniform float uK;void main(){vec3 s=vec3(0);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)s+=texture(uB,v+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(texture(uC,v).rgb+s/16.*uK,1.);}`;
const FINAL = HEAD + `uniform sampler2D uC,uB;uniform float uExp,uWh,uFade,uSeed,uHit,uBl;uniform vec2 uRes;
vec3 aces(vec3 x){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 q=v-.5,p=1./uRes;float ca=dot(q,q)*.003+uHit*.016;vec3 c;c.r=texture(uC,v-q*ca).r;c.g=texture(uC,v).g;c.b=texture(uC,v+q*ca).b;vec3 bl=(texture(uC,v+vec2(p.x,0)).rgb+texture(uC,v-vec2(p.x,0)).rgb+texture(uC,v+vec2(0,p.y)).rgb+texture(uC,v-vec2(0,p.y)).rgb)*.25;c=max(c+(c-bl)*.25/(1.+c*2.),0.);vec3 an=vec3(0);for(int i=-22;i<23;i++){float f=float(i);an+=max(texture(uB,v+vec2(f*.0125,0.)).rgb-.8,0.)*exp(-f*f*.0075)*.38;}c+=texture(uB,v).rgb*uBl+an*vec3(.55,.5,1.)*.006;c*=uExp*(1.-.6*dot(q,q));c=aces(c*1.2);c=mix(c,c*c*(3.-2.*c),.32);c=mix(c,vec3(1.,.985,1.),uWh);c=pow(max(c,0.),vec3(1./2.2));c+=(h(gl_FragCoord.xy+uSeed)-.5)*.022;o=vec4(c*uFade,1.);}`;
