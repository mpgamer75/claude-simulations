'use strict';
const VS = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;in vec2 v;out vec4 o;
#define PI 3.14159265359
float h1(vec3 p){uvec3 q=uvec3(ivec3(floor(p)))*uvec3(1597334673U,3812015801U,2798796415U);uint n=(q.x^q.y^q.z)*1597334673U;return float(n)/4294967295.;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// la simulation du disque couvre ln r de LA à LA + LB
const float LA=.09531018,LB=3.0827;
`;
/* bruit répétable, matière première de la turbulence */
const DTEX = HEAD + `float pn(vec2 p,vec2 f){vec2 i=floor(p),w=fract(p);w=w*w*w*(w*(w*6.-15.)+10.);vec2 j=mod(i+1.,f);i=mod(i,f);return mix(mix(h1(vec3(i,f.x)),h1(vec3(j.x,i.y,f.x)),w.x),mix(h1(vec3(i.x,j.y,f.x)),h1(vec3(j,f.x)),w.x),w.y);}
void main(){float a=0.,b=0.,k=.5;vec2 f=vec2(4.,6.);for(int i=0;i<7;i++){a+=k*pn(v*f,f);b+=k*pn((v+.37)*f+3.,f);f*=2.;k*=.58;}
 // b : grain fin à une seule échelle, pour nourrir les filaments sans se replier
 // a : arcs longs et étroits. Une structure courte le long de l'orbite, haute comme le disque, se verrait comme un poil dressé
 float d=.36*pn(v*vec2(5.,14.),vec2(5.,14.))+.28*pn(v*vec2(8.,37.)+3.,vec2(8.,37.))+.22*pn(v*vec2(11.,83.)+5.,vec2(11.,83.))+.14*pn(v*vec2(14.,160.)+7.,vec2(14.,160.));
 o=vec4(a,b,.62*pn(v*vec2(48.,72.),vec2(48.,72.))+.38*pn(v*vec2(96.,144.)+9.,vec2(96.,144.)),d);}`;

/* Un pas du gaz. Chaque anneau tourne à sa vitesse de Kepler exacte ; des tourbillons (canal B) brassent la densité (R, A) ;
   de nouvelles structures naissent sans cesse et vivent quelques radians d'orbite. L'enroulement en spirale n'est pas dessiné :
   il vient du cisaillement. R : densité, G : éruptions, B : fonction de courant, A : grain fin. */
const SIM = HEAD + `
uniform sampler2D uS,uDt;uniform float uPas,uA;uniform vec2 uRes,uG0,uG1,uG2,uG3;uniform vec4 uP0,uP1,uP2;uniform int uInit;
vec4 S(float x,float y){return textureLod(uS,vec2(x,y),0.);}
vec4 cat(vec2 q){vec2 p=q*uRes-.5,i=floor(p),f=p-i,a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),c=f*(.5+f*(2.-1.5*f)),d=f*f*(-.5+.5*f),e=b+c,r=(i-.5)/uRes,s=(i+.5+c/e)/uRes,t=(i+2.5)/uRes;
 return (S(r.x,r.y)*a.x+S(s.x,r.y)*e.x+S(t.x,r.y)*d.x)*a.y+(S(r.x,s.y)*a.x+S(s.x,s.y)*e.x+S(t.x,s.y)*d.x)*e.y+(S(r.x,t.y)*a.x+S(s.x,t.y)*e.x+S(t.x,t.y)*d.x)*d.y;}
float br(vec2 q,vec2 g,float l){return textureLod(uDt,q+g,l).r-textureLod(uDt,q+g.yx*1.7+.31,l).r;}
float gf(vec2 q,vec2 g){return textureLod(uDt,q+g,0.).b-textureLod(uDt,q+g.yx*1.7+.31,0.).b;}
float arc(vec2 q,vec2 g){return textureLod(uDt,q+g,0.).a-textureLod(uDt,q+g.yx*1.7+.31,0.).a;}
float pt(vec4 p,float lr){float dp=(abs(fract(v.x-p.x/(2.*PI)+.5)-.5))*2.*PI,dl=lr-p.y;return p.w*exp(-(dp*dp+dl*dl*2.2)/(p.z*p.z));}
void main(){
 float lr=LA+v.y*LB,r=exp(lr),Om=1./(r*sqrt(r)+uA),k=Om*uPas;vec2 e=2./uRes;
 vec2 g=vec2(S(v.x+e.x,v.y).b-S(v.x-e.x,v.y).b,S(v.x,v.y+e.y).b-S(v.x,v.y-e.y).b)/(2.*e*vec2(2.*PI,LB)),V=clamp(vec2(g.y,-g.x)*.011,-.2,.2)*Om; // (phi, ln r) par unité de temps
 vec2 w=v-vec2((Om+V.x)/(2.*PI),V.y/LB)*uPas;vec4 s=uInit==1?vec4(0.):cat(w);
 // le cisaillement enroule tout en spirales de plus en plus serrées : on dissipe celles qui passent sous la maille, sinon elles se replient
 // en lignes droites qui traversent les orbites
 if(uInit==0){float y=1./uRes.y;s-=(S(w.x,w.y-2.*y)+S(w.x,w.y+2.*y)-4.*(S(w.x,w.y-y)+S(w.x,w.y+y))+6.*s)*.0625*(1.-exp(-k*vec4(3.,3.,60.,3.)));}
 vec4 D=exp(-k*vec4(.095,.13,.16,.26)),N=sqrt(1.-D*D)*5.6;vec2 q=vec2(v.x+lr*.42,v.y*.327); // déjà couché en spirale traînante, comme la turbulence magnétique
 s*=D;float fz=uRes.x/4096.; // bruit adapté à la maille, sinon il se replie en rayures
 s.r+=N.r*(arc(q*vec2(1.,2.1),uG0)*.95+arc(q*vec2(2.,4.3),uG1)*.55);
 s.b+=N.b*br(q*3.,uG2,3.);
 s.a+=N.a*(gf(q*vec2(1.,8.5*fz),uG3)*.66+gf(q*vec2(max(1.,floor(3.*fz+.5)),14.5*fz),uG0.yx)*.62);
 s.g+=(pt(uP0,lr)+pt(uP1,lr)+pt(uP2,lr))*min(k*1.3,1.);
 o=clamp(s,vec4(-5.,0.,-5.,-5.),vec4(5.));}`;

const TRACE = HEAD + Ciel.GLSL + `
uniform vec4 uE0,uEx,uEy,uEz; // caméra dans la tétrade de Doran : vitesse, droite, haut, avant ; composantes (temps, radial, theta, phi)
uniform mat3 uCiel;uniform float uA,uR0,uTh,uPh,uHor,uIsco,uOut,uTin,uDop,uH,uGain,uPix,uJ,uEi,uLi,uEtoiles,uTexD,uEp;uniform vec2 uTan,uShift,uJit,uRes;uniform int uMode,uN,uDisk,uNS;uniform sampler2D uSim,uBB;
vec3 bb(float T){return textureLod(uBB,vec2(log(clamp(T,800.,40000.)/800.)/log(50.),.5),0.).rgb;}
// profil de Shakura-Sunyaev, prolongé sous la dernière orbite stable où le gaz tombe en spirale
float prof(float r){float x=uIsco/r;if(x<1.)return x*x*x*(1.-.985*sqrt(x))/.0567;float y=clamp((r-uHor)/(uIsco-uHor),0.,1.);return .2646*y*y;}
float haut(float r){return uEp*(.62+.38*smoothstep(uIsco,uIsco*6.,r))*smoothstep(uHor*.8,uIsco*1.3,r);}
/* un échantillon de gaz : émission et opacité par unité de temps de Mino */
void gaz(float r,float ph,float u,float L,float dwb,float E,float lod,float ord,out vec3 em,out float ta){
 float hz=haut(r),z=u/hz,l0=max(lod,0.);vec2 q=vec2(ph/(2.*PI),(log(r)-LA)/LB);vec4 s=textureLod(uSim,q+vec2(z*.009,z*.005),l0);
 // le grain fin glisse vite le long des orbites avec l'altitude : des nappes superposées. Un glissement lent dessinait des rubans
 // visibles en travers du disque ; avec celui-ci ils restent couchés sur les orbites
 float gr=textureLod(uSim,q+vec2(z*.37+.21,z*.003),l0).a*smoothstep(-5.,-2.4,lod)*smoothstep(uHor,uIsco*1.35,r);
 float x=(.80*s.r+1.55*gr)*mix(1.,.66,smoothstep(uOut*.55,uOut*.95,r));x=x>0.?3.2*(1.-exp(-x/3.2)):x; // filaments vifs, jamais de rayures isolées au bord
 float den=exp(clamp(x,-3.5,2.3)-.62),z2=z*z/(.60+.34*min(exp(s.r-.5),2.2));
 float Ee,rs=sqrt(r),q2=r*r+uA*uA,D=r*r-2.*r+uA*uA; // énergie du photon dans le repère du gaz, pour une énergie 1 à l'infini
 if(r>=uIsco){float Om=1./(r*rs+uA);Ee=(1.+uA/(r*rs))/sqrt(max(1.-3./r+2.*uA/(r*rs),1e-4))*(1.-Om*L);}
 else{float B=uEi*q2-uA*uLi,C=uLi-uA*uEi,ut=(q2*B/D+uA*C)/(r*r),up=(uA*B/D+C)/(r*r),ur=-sqrt(max(B*B-D*(r*r+C*C),0.))/(r*r);Ee=ut-up*L-dwb*r*r/D*ur;}
 Ee=max(Ee,1e-3);float g=1./(Ee*E),gd=mix(1.,g,uDop),f=prof(r);
 float bord=smoothstep(uOut,uOut*.42,r);bord*=bord;float t0=9.*bord*(r<uIsco?pow(clamp((r-uHor)/(uIsco-uHor),0.,1.),1.5)*.35+.0:mix(.35,1.,smoothstep(uIsco,uIsco*1.25,r)));
 ta=t0*den*exp(-z2)/(hz*1.772)*r*Ee;
 if(uMode==1){float x1=clamp(g,.2,2.);vec3 c=x1<1.?mix(vec3(.42,.02,.05),vec3(1.,.93,.86),smoothstep(.25,1.,x1)):mix(vec3(1.,.93,.86),vec3(.10,.30,1.),smoothstep(1.,1.6,x1));float iso=smoothstep(.07,.0,abs(fract(g*10.+.5)-.5));em=c*(.80-.5*iso);ta=t0*exp(-z*z)/(hz*1.772)*r*Ee;}
 else if(uMode==3){em=(ord<.5?vec3(.98,.62,.36):ord<1.5?vec3(.36,.72,1.):vec3(.95,.35,.75))*(.55+.35*min(den,1.6));}
 else{float ec=s.g;float T=uTin*pow(f,.25)*(1.+.05*x+.30*ec);em=bb(T*gd)*pow(f,.86)*pow(gd,4.)*(.05+.80*den*sqrt(den)+3.6*ec)*uGain;}
}
vec3 gridc(vec3 d,float px){float th=acos(clamp(d.z,-1.,1.)),ph=atan(d.y,d.x);vec2 q=vec2(ph,th)*12./PI;vec2 f=abs(fract(q)-.5);float w=clamp(px*14.,.012,.3);float ln=max(smoothstep(.5-w*2.2,.5-w,f.x),smoothstep(.5-w*2.2,.5-w,f.y));float ck=mod(floor(q.x)+floor(q.y),2.);
 vec3 c=d.x<0.?(d.z>0.?vec3(.98,.55,.40):vec3(.93,.78,.42)):(d.z>0.?vec3(.45,.70,.98):vec3(.42,.80,.68));return c*(.16+.30*ck)+ln*.45*c;}
#define FW(x) ((x)*(c1+(x)*(c2+(x)*c3)))
#define FU(x) ((x)*(b1+b3*(x)*(x)))
void main(){
 vec2 n=((v+uJit/uRes)*2.-1.+uShift)*uTan;vec3 d=normalize(vec3(n,1.));float Tr=1.;vec3 col=vec3(0.);
 vec4 p=uE0-d.x*uEx-d.y*uEy-d.z*uEz; // photon reçu, énergie 1 pour la caméra
 float a=uA,r0=uR0,st=max(sin(uTh),1e-4),ct=cos(uTh),q=sqrt(r0*r0+a*a),rho=sqrt(r0*r0+a*a*ct*ct),zz=sqrt(2.*r0),s0=zz/rho;
 float E=p.x-s0*p.y,Ei=1./max(E,1e-4),Ls=(q*p.w-s0*a*st*p.y)*Ei,pt=rho*p.z*Ei,pr=(-p.x*zz*q+p.y*rho*q+p.w*zz*a*st)*Ei,L=Ls*st,Q=pt*pt+ct*ct*(Ls*Ls-a*a);
 float K=Q+(L-a)*(L-a),P=a*a-a*L,w=1./r0,dw=w*w*pr,u=ct,du=st*pt,ph=uPh; // remontée du temps
 float c1=2.*P-K,c2=3.*K,c3=2.*(P*P-a*a*K),b1=a*a-Q-L*L,b3=-2.*a*a,wh=1./uHor,h=uH/sqrt(max(Q+L*L,0.)+a*a+5.),J=fract(ign(gl_FragCoord.xy)+uJ),len=0.,lg=0.;
 bool cap=E<=1e-4,esc=false;int ord=0;float cs=cos(sqrt(max(Q+L*L+a*a*ct*ct,1e-8))*h);
 if(!cap)for(int i=0;i<uN;i++){
  float k1=dw,l1=FW(w),m1=du,q1=FU(u),w2=w+.5*h*k1,u2=u+.5*h*m1,k2=dw+.5*h*l1,l2=FW(w2),m2=du+.5*h*q1,q2=FU(u2);
  float w3=w+.5*h*k2,u3=u+.5*h*m2,k3=dw+.5*h*l2,l3=FW(w3),m3=du+.5*h*q2,q3=FU(u3),w4=w+h*k3,u4=u+h*m3,k4=dw+h*l3,l4=FW(w4),m4=du+h*q3,q4=FU(u4);
  float wn=w+h/6.*(k1+2.*k2+2.*k3+k4),un=clamp(u+h/6.*(m1+2.*m2+2.*m3+m4),-1.,1.),dwn=dw+h/6.*(l1+2.*l2+2.*l3+l4),dun=du+h/6.*(q1+2.*q2+2.*q3+q4);
  // phi en coordonnées entrantes : régulier à l'horizon ; partie polaire : rotation exacte sur un grand cercle
  vec3 X=vec3(w,w3,wn),Y=vec3(dw,k3,dwn),Nn=1.+P*X*X,Fo=(Nn+Y)/max(1.-2.*X+a*a*X*X,1e-4),Fi=K*X*X/max(Nn-Y,1e-6),F=a*mix(Fi,Fo,step(0.,Y))-a;
  float om2=sqrt(max(Q+L*L+a*a*u*u,1e-8)),sc=sin(om2*h)/om2,co=cos(om2*h),pn=ph-h/6.*(F.x+4.*F.y+F.z)+atan(-L*sc,(1.-u*u)*co-u*du*sc);
  float wm=max(.5*(w+wn),1e-4),rm=1./wm,U=2.3*haut(min(rm,uOut));
  if(uDisk==1&&min(u,un)<U&&max(u,un)>-U&&max(w,wn)>1./uOut){
   float Dd=un-u,f0=0.,f1=1.;if(abs(Dd)>1e-6){float t0=(-U-u)/Dd,t1=(U-u)/Dd;f0=max(0.,min(t0,t1));f1=min(1.,max(t0,t1));}
   if(f1>f0){float dl=(f1-f0)*h;int ns=int(clamp(ceil(dl*rm/(haut(rm)*.55)),2.,float(uNS)));dl/=float(ns);
    float fo=u*un<0.?u/(u-un):2.;
    for(int j=0;j<ns;j++){float f=f0+(f1-f0)*(float(j)+J)/float(ns),f2=f*f,f3=f2*f,H0=2.*f3-3.*f2+1.,H1=f3-2.*f2+f,H2=3.*f2-2.*f3,H3=f3-f2;
     float wc=H0*w+H1*h*dw+H2*wn+H3*h*dwn,uc=H0*u+H1*h*du+H2*un+H3*h*dun,rc=1./max(wc,1e-4);if(rc<uHor*1.03||rc>uOut)continue;
     float at=len+f*h*rc*rm,od=float(ord)+(f>fo?1.:0.);vec3 em;float ta;
     gaz(rc,mix(ph,pn,f),uc,L,mix(dw,dwn,f),E,min(log2(uPix*at*wc*uTexD+1e-6)+2.*od-.4,8.),od,em,ta);
     float al=1.-exp(-ta*dl);col+=Tr*al*em;lg+=Tr*al;Tr*=1.-al;}
    if(Tr<.006)break;}}
  if(u*un<0.)ord++;
  len+=h/max(w*wn,1e-4);
  if(dwn>0.&&wn>=wh*.998){cap=true;break;}
  if(wn<=0.){float f=w/(w-wn);u=mix(u,un,f);ph=mix(ph,pn,f);esc=true;break;}
  w=wn;dw=dwn;u=un;du=dun;ph=pn;}
 if(!esc&&!cap&&dw<0.&&w<.2)esc=true;
 float s=sqrt(max(1.-u*u,0.));vec3 D=vec3(cos(ph)*s,sin(ph)*s,u);float px=clamp(max(length(dFdx(D)),length(dFdy(D))),uPix*.12,.08);vec3 bg=vec3(0.);
 if(esc&&!cap&&Tr>.006){if(uMode==2)bg=gridc(D,px);else{vec3 C=uCiel*D;float g=clamp(mix(1.,Ei,uDop),.05,5.);bg=(voie(C,px)*uEtoiles*teinte(6000.*g)/teinte(6000.)+astres(C,px,uPix,g))*g*g*g*(uMode==0?1.:.25);}}
 bg*=Tr;col+=bg;o=vec4(min(col,vec3(400.)),clamp(lum(col-bg)/max(lum(col),1e-5),0.,1.)*.98+(cap?.02:0.));}`;

/* Accumulation temporelle avec reprojection : l'image est calculée à définition réduite et décalée, puis reconstruite à la définition de l'écran.
   Le ciel suit la rotation du monde, le trou et le disque suivent le repère local. */
const TAA = HEAD + `uniform sampler2D uC,uP;uniform vec2 uRes,uOutR,uJit,uTan,uTanP,uShift,uShiftP;uniform float uKeep;uniform mat3 uMs,uMt;
vec3 T(vec3 c){return c/(1.+lum(c));}vec3 iT(vec3 c){return c/max(1.-lum(c),1e-4);}
vec3 yc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 ry(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
vec3 hist(vec2 q){vec2 p=q*uOutR-.5,i=floor(p),f=p-i,a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),c=f*(.5+f*(2.-1.5*f)),d=f*f*(-.5+.5*f),e=b+c,r=(i-.5)/uOutR,s=(i+.5+c/e)/uOutR,t=(i+2.5)/uOutR;
 vec4 z=vec4(textureLod(uP,vec2(s.x,r.y),0.).rgb,1.)*e.x*a.y+vec4(textureLod(uP,vec2(r.x,s.y),0.).rgb,1.)*a.x*e.y+vec4(textureLod(uP,s,0.).rgb,1.)*e.x*e.y+vec4(textureLod(uP,vec2(t.x,s.y),0.).rgb,1.)*d.x*e.y+vec4(textureLod(uP,vec2(s.x,t.y),0.).rgb,1.)*e.x*d.y;return max(z.rgb/z.a,0.);}
void main(){vec2 pc=v*uRes-uJit;ivec2 i=ivec2(floor(pc)),M=ivec2(uRes)-1;vec2 dl=pc-(vec2(i)+.5);vec3 m=vec3(0.),m2=m,mn=vec3(1e9),mx=-mn,cur=vec3(0.);float ws=0.,cl=0.;
 for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec4 t=texelFetch(uC,clamp(i+ivec2(x,y),ivec2(0),M),0);vec3 c=yc(T(t.rgb));m+=c;m2+=c*c;mn=min(mn,c);mx=max(mx,c);vec2 e=vec2(x,y)-dl;float w=exp(-2.4*dot(e,e));cur+=c*w;ws+=w;cl+=t.a*w;}
 cur/=ws;cl/=ws;m/=9.;vec3 sg=sqrt(max(m2/9.-m*m,0.));
 vec3 d=vec3((v*2.-1.+uShift)*uTan,1.),e=(cl>.5||cl<.0201&&cl>.0199?uMt:uMs)*d;vec2 q=e.z>.02?((e.xy/e.z)/uTanP-uShiftP)*.5+.5:vec2(-1.);float k=uKeep;
 if(any(lessThan(q,vec2(0.)))||any(greaterThan(q,vec2(1.))))k=0.;
 vec3 h=yc(T(hist(q))),bx=sg*1.35+.002;h=clamp(h,max(m-bx,mn-.01),min(m+bx,mx+.01));
 float cf=exp(-1.6*dot(dl,dl));k*=mix(1.,.94,cf);if(k>0.)k=clamp(k,0.,.985);
 vec3 r=ry(mix(cur,h,k));o=vec4(max(iT(r),0.),1.);}`;
const DOWN = HEAD + `uniform sampler2D uC;uniform vec2 uPx;void main(){vec3 s=textureLod(uC,v,0.).rgb*4.;s+=textureLod(uC,v+uPx*vec2(1,1),0.).rgb+textureLod(uC,v+uPx*vec2(-1,1),0.).rgb+textureLod(uC,v+uPx*vec2(1,-1),0.).rgb+textureLod(uC,v+uPx*vec2(-1,-1),0.).rgb;o=vec4(s/8.,1.);}`;
const UPS = HEAD + `uniform sampler2D uC,uB;uniform vec2 uPx;uniform float uK;void main(){vec3 s=vec3(0);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)s+=textureLod(uB,v+vec2(x,y)*uPx,0.).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(textureLod(uC,v,0.).rgb+s/16.*uK,1.);}`;
/* exposition automatique : une pupille lente, sensible aux parties brillantes */
const EXPO = HEAD + `uniform sampler2D uB,uP;uniform float uK,uMin,uMax,uCle;void main(){float s=0.,w=0.;for(int y=0;y<9;y++)for(int x=0;x<15;x++){vec2 q=(vec2(x,y)+.5)/vec2(15.,9.);float l=min(lum(textureLod(uB,q,0.).rgb),45.),k=1.-.6*length(q-.5);s+=l*l*k;w+=k;}
 float e=clamp(uCle/(sqrt(s/w)+1e-4),uMin,uMax),p=textureLod(uP,vec2(.5),0.).r;o=vec4(uK>=1.||p<=0.?e:exp(mix(log(p),log(e),uK)),0.,0.,1.);}`;
const FINAL = HEAD + `uniform sampler2D uC,uB,uX;uniform float uExp,uBloom,uSeed,uVoile;uniform vec2 uRes;
vec3 aces(vec3 x){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
void main(){vec2 q=v-.5,p=1./uRes;vec3 c=textureLod(uC,v,0.).rgb,bl=(textureLod(uC,v+vec2(p.x,0),0.).rgb+textureLod(uC,v-vec2(p.x,0),0.).rgb+textureLod(uC,v+vec2(0,p.y),0.).rgb+textureLod(uC,v-vec2(0,p.y),0.).rgb)*.25;
 float e=uExp*textureLod(uX,vec2(.5),0.).r;c=max(c+(c-bl)*.25*exp(-lum(c)*e),0.);c+=textureLod(uB,v,0.).rgb*uBloom;c*=e*(1.-.45*dot(q,q));c=pow(aces(c),vec3(1./2.2));c=mix(c,vec3(1.),uVoile);
 c+=(ign(gl_FragCoord.xy+uSeed*5.588)-.5)/255.*1.6;o=vec4(c,1.);}`;
