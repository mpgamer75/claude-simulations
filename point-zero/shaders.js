'use strict';
/* Tous les shaders. Unités : mètres, radiance relative (Soleil au zénith sur blanc ~ 1). */
const VS = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;in vec2 v;out vec4 o;
#define texture(s,p) textureLod(s,p,0.)
`;
const NOISE3 = HEAD + `uniform float z;uniform float N;
vec3 h3(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673U,3812015801U,2798796415U);uint n=q.x^q.y^q.z;return vec3(uvec3(n)*uvec3(1597334673U,3812015801U,2798796415U))/4294967295.;}
float wor(vec3 p,float f){p*=f;vec3 i=floor(p),w=fract(p);float d=9.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){vec3 g=vec3(a,b,c),k=mod(i+g,f);vec3 r=g+h3(k+f*7.)-w;d=min(d,dot(r,r));}return 1.-min(1.,d*1.12);}
float gr(vec3 p,float f){p*=f;vec3 i=floor(p),w=fract(p),u=w*w*w*(w*(w*6.-15.)+10.);float r=0.;for(int a=0;a<2;a++)for(int b=0;b<2;b++)for(int c=0;c<2;c++){vec3 g=vec3(a,b,c),q=h3(mod(i+g,f)+f*3.)*2.-1.;vec3 m=mix(1.-u,u,g);r+=m.x*m.y*m.z*dot(q,w-g);}return r;}
void main(){vec3 p=vec3(v,z);
float a=wor(p,4.)*.6+wor(p,8.)*.28+wor(p,16.)*.12;
float b=wor(p,9.)*.55+wor(p,18.)*.3+wor(p,32.)*.15;
float c=gr(p,3.)*.6+gr(p,6.)*.3+gr(p,12.)*.15,d=gr(p+.37,3.)*.6+gr(p+.37,6.)*.3;
o=vec4(a,b,c*.8+.5,d*.8+.5);}`;

const WAVES = HEAD + `void main(){vec2 p=v*6.2831853;float sx=0.,sz=0.,h=0.;for(int i=0;i<46;i++){float f=float(i),a=fract(f*.61803)*2.2-1.1+(fract(f*.377)-.5)*.6,k=2.+f*.62+fract(f*.731)*3.;vec2 K=floor(vec2(cos(a),sin(a))*k+.5);float w=.95/pow(max(length(K),1.),1.35),q=dot(K,p)+fract(f*.457)*6.2831853;float s=sin(q);s=s*.5+.5;s=s*s*2.-.75;h+=w*s;float d=w*cos(q)*2.*(sin(q)*.5+.5);sx+=d*K.x;sz+=d*K.y;}o=vec4(sx*.052,sz*.052,h*.25,1.);}`;
const RELIEF = HEAD + `
vec2 gh(ivec2 p,int F){p=((p%F)+F)%F;uint h=uint(p.x)*374761393u+uint(p.y)*668265263u+uint(F)*2246822519u;h=(h^(h>>13))*1274126177u;h^=h>>16;float a=float(h&0xffffu)/65535.*6.2831853;return vec2(cos(a),sin(a));}
vec3 gn(vec2 x,int F){ivec2 i=ivec2(floor(x));vec2 f=fract(x),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.),ga=gh(i,F),gb=gh(i+ivec2(1,0),F),gc=gh(i+ivec2(0,1),F),gd=gh(i+ivec2(1,1),F);float a=dot(ga,f),b=dot(gb,f-vec2(1,0)),c=dot(gc,f-vec2(0,1)),d=dot(gd,f-vec2(1,1));
 return vec3(a+u.x*(b-a)+u.y*(c-a)+u.x*u.y*(a-b-c+d),ga+u.x*(gb-ga)+u.y*(gc-ga)+u.x*u.y*(ga-gb-gc+gd)+du*(u.yx*(a-b-c+d)+vec2(b,c)-a));}
void main(){int F=5;vec2 d=vec2(0);float a=0.,b=.5,m=1.;vec3 g0=gn(v*3.+.5,3);
 for(int i=0;i<9;i++){vec3 n=gn(v*float(F)+vec2(.37,.71)*0.,F);float q=n.x*1.7,r=1.-abs(q);vec2 e=-sign(q)*n.yz*1.7;d+=e*b*1.9;float w=1./(1.+dot(d,d)*1.15);a+=b*r*r*mix(1.,m,.75)*w;m=clamp(r*r*1.7,0.,1.);b*=.5;F*=2;}
 float h=max(a+g0.x*.55-.10,0.);o=vec4(pow(h,1.55)*3500.,m,0.,1.);}`;
/* pentes et creux, à partir de l'altitude */
const PENTES = HEAD + `uniform sampler2D uC;uniform float uHn;
void main(){float e=1./uHn,c=61000./uHn;float h=texture(uC,v).r,a=texture(uC,v-vec2(e,0)).r,b=texture(uC,v+vec2(e,0)).r,d=texture(uC,v-vec2(0,e)).r,f=texture(uC,v+vec2(0,e)).r;o=vec4(h,(a-b)/(2.*c)*1.15,(d-f)/(2.*c)*1.15,(a+b+d+f-4.*h)/c);}`;

const COMMON = `
uniform vec3 uRo,uFw,uRt,uUp;uniform vec2 uTan,uShift;uniform vec2 uRes;
uniform sampler2D uSky,uBB;uniform vec3 uSun,uSunC,uAmb;uniform float uVis;
uniform vec3 uSunH;uniform int uSurf;uniform float uL,uFireR,uFireZ,uFireT,uEarly,uLf,uLfR,uLfZ,uRs,uDp,uTk;uniform vec3 uLfC;uniform int uMode;uniform float uT;
#define PI 3.14159265
#define RE 7.4e6
vec3 ray(vec2 q){vec2 n=(q*2.-1.+uShift)*uTan;return normalize(uFw+uRt*n.x+uUp*n.y);}
vec3 sky(vec3 d){float e=clamp(d.y+dot(uRo.xz,d.xz)/RE+.0,-1.,1.);float y=e>=0.?.5+.5*sqrt(e):.5-.5*sqrt(-e);vec2 s=normalize(uSun.xz+1e-5),q=normalize(d.xz+1e-5);float x=acos(clamp(dot(s,q),-1.,1.))/PI;return texture(uSky,vec2(.5/64.+x*63./64.,.5/48.+y*47./48.)).rgb;}
vec4 bb(float T){return texture(uBB,vec2(log(clamp(T,800.,40000.)/800.)/log(50.),.5));}
// radiance visible émise à la température T
vec3 emit(float T){return bb(T).rgb*26.*pow(T/5800.,3.2)*smoothstep(700.,1900.,T);}
// lumière diffusée par l'air autour de la boule de feu (intégrale analytique 1/d²)
vec3 airlight(vec3 ro,vec3 rd,float tm){vec3 q=vec3(0,uLfZ,0)-ro;float b=dot(q,rd),h=max(sqrt(max(dot(q,q)-b*b,0.)),uLfR*.9);return uLfC*uLf*uLfR*uLfR*PI/h*(atan((tm-b)/h)+atan(b/h))*1.15e-5/(1.+uLfR/900.);}
// brume : l'air s'éclaircit avec l'altitude, l'épaisseur traversée est intégrée exactement
float od(vec3 rd,float d){float y0=max(uRo.y,0.)/4200.,k=rd.y/4200.;float e=abs(k*d)<1e-3?exp(-y0)*d:exp(-y0)*(1.-exp(-clamp(k*d,-y0-.6,40.)))/k;return max(e,0.)/uVis;}
vec3 haze(vec3 c,vec3 rd,float d){float f=exp(-od(rd,d));vec3 h=sky(normalize(vec3(rd.x,max(rd.y,.012)+.008,rd.z)));return mix(h*.92,c,f);}
// altitude au-dessus de la Terre courbe, et intersection d'un rayon avec une altitude donnée
float alt(vec3 p){return p.y+dot(p.xz,p.xz)/(2.*RE);}
float hitAlt(vec3 ro,vec3 rd,float h){float a=dot(rd.xz,rd.xz)/(2.*RE),b=rd.y+dot(ro.xz,rd.xz)/RE,c=alt(ro)-h,D=b*b-4.*a*c;if(D<0.)return -1.;D=sqrt(D);if(c<0.)return 2.*c/(-b-D);return b<0.?2.*c/(-b+D):-1.;}
`;

const FIELD = `
uniform sampler2D uA,uV;uniform sampler3D uN;uniform float uPhi,uRmax,uTop,uNs,uHob,uPlat,uBr;uniform vec3 uGr;uniform vec4 uSh;uniform int uPal;
struct S{float d,dust,cd,T,g,a,k,ac,c;};
vec2 der(float y){float s=clamp(y/uTop,0.,1.2);return uSh.xy*s+uSh.zw*s*s;}
vec2 uvb(vec3 p){p.xz-=der(p.y);return vec2(length(p.xz)/(.6*uL),p.y/uL);}
float ph(float f){return 1.-abs(2.*f-1.);}
// le bruit est emporté par le vent calculé ; deux copies décalées se relaient avant de trop s'étirer
vec4 flowN(vec3 p,vec3 disp,float sc){float f1=fract(uPhi),f2=fract(uPhi+.5);vec3 q=p*sc+uGr;
 vec4 a=texture(uN,q-disp*sc*(f1-.5)+floor(uPhi)*vec3(.37,.11,.71)),b=texture(uN,q-disp*sc*(f2-.5)+floor(uPhi+.5)*vec3(.37,.11,.71)+.43);return a*ph(f1)+b*ph(f2);}
S fld(vec3 p,int fin){S s;s.d=0.;s.dust=0.;s.cd=0.;s.T=0.;s.g=0.;s.a=0.;s.k=.5;s.ac=0.;s.c=0.;
 if(uEarly>.999){vec3 q=(p-vec3(0,uFireZ,0))/uFireR;if(q.y<0.)q.y*=uPlat;float D=length(q);if(D>1.25)return s;
  vec4 n=texture(uN,q*.55+uGr+vec3(0,uT*.02,0));vec4 m=texture(uN,q*1.7+uGr.zxy);float e=D-(n.z-.5)*.16-(m.x-.62)*.07;
  s.a=1.-smoothstep(.93,1.02,e);s.d=s.a*3.;s.T=uFireT*(.80+.95*(n.x*.55+m.y*.45-.58)+.10*(1.-D));s.g=1.;s.ac=1.;return s;}
 vec3 P=p/uL;P.xz-=der(p.y)/uL;float r=length(P.xz),H=uTop/uL;vec2 uv=vec2(r/.6,P.y);
 vec4 w=texture(uN,P*1.05+uGr+vec3(.0,uPhi*.03,.0));float amp=.056*smoothstep(0.,.12,P.y);
 uv+=(w.zw-.5)*vec2(max(amp,.034)/.6,amp+.012*smoothstep(0.,.01,P.y))*1.6;vec4 A=texture(uA,uv),V4=texture(uV,uv);
 float a=A.r,du=A.g*smoothstep(uBr*.98,uBr*.45,r*uL)*mix(1.,.45+1.1*w.x,smoothstep(.0,.10,r)),cd=V4.b*V4.b;if(a<.06&&du<.05&&V4.b<.05)return s;
 vec2 V=(V4.rg*2.-1.004)*.16;vec3 disp=vec3(P.xz/max(r,1e-3)*V.x,V.y).xzy;
 // la tige monte vite : ses bourgeons s'étirent en fibres
 float tige=smoothstep(.13,.05,r)*smoothstep(H*.66,H*.46,P.y);vec3 Q=P*vec3(1.,1.-.5*tige,1.);
 vec4 n=flowN(Q,disp,1.75*uNs);vec3 wq=(n.zww-.5)*.020;float k1=clamp((n.x-.44)*2.3,0.,1.),k2=.5,k3=.5;
 if(fin>0){k2=clamp((flowN(Q+wq,disp,4.6*uNs).x-.44)*2.3,0.,1.);if(fin>1)k3=clamp((flowN(Q+wq*1.6,disp,11.5*uNs).x-.44)*2.3,0.,1.);}
 float er=(1.-k1)*.40+(1.-k2)*.20+(1.-k3)*.095,cl=a-.045-er;s.d=smoothstep(0.,.055,cl);s.k=k1*.46+k2*.34+k3*.20;s.c=1.-s.k;
 float dd=du*1.42-.05-(1.-k1)*.40-(1.-k2)*.18-(1.-k3)*.09;s.dust=smoothstep(0.,.20,dd)*.5;
 // condensation de l'air soulevé : voiles et jupes, lisses et étirés à plat
 if(cd>.004||V4.b>.05){vec4 l=texture(uN,vec3(P.x*.9,P.y*5.5,P.z*.9)+uGr.yzx+vec3(0,uPhi*.02,0));vec2 bo=vec2((k1-.46)*.092+(k2-.5)*.036+(k3-.5)*.012,(k1-.5)*.018);float c1=texture(uV,uv-bo/vec2(.6,1.)).b;c1*=c1;float c2=c1*1.22-.13-(1.-k1)*.26-(1.-k2)*.16-(1.-k3)*.10+(l.z-.5)*.62;s.cd=smoothstep(0.,.30,c2)*.42;}
 s.a=a;float B=A.b*A.b;s.T=288./(1.-min(B,.94))*uTk*(.80+.45*s.k);s.g=A.a*A.a;s.ac=V4.a*V4.a*V4.a;
 return s;}
`;
/* cumulus : base plate, dôme dont la hauteur suit la vigueur de la cellule, bords rongés. Le choc les a évaporés autour du point zéro */
const CUMUL = `uniform vec3 uCu,uOuv;uniform float uClr;
float cuB(vec2 q){float m=texture(uN,vec3(q/61000.,.31)+uGr).z,c=texture(uN,vec3(q/11500.,.17)+uGr.zxy).x;return clamp((c-.62)*2.1+(m-.5)*1.7+(uCu.x-.5)*1.4+.16-1.6*(1.-smoothstep(uClr*.62,uClr,length(q)))-1.6*(1.-smoothstep(uOuv.z*.6,uOuv.z,length(q-uOuv.xy))),0.,1.);}
float cuD(vec3 p,bool fin){float h=(alt(p)-uCu.y)/(uCu.z-uCu.y);if(h<0.||h>1.)return 0.;float v=cuB(p.xz);if(v<.02)return 0.;vec3 q=vec3(p.x,p.y*1.15,p.z);float e=texture(uN,q/3100.+uGr).x,d=v*1.18-h*1.04-(.92-e)*.62;if(fin)d-=(.80-texture(uN,q/820.+uGr.yzx).x)*.26;else d-=.05;return clamp(d*5.,0.,1.)*smoothstep(0.,.05,h);}
`;

const CLOUD = HEAD.replace('out vec4 o;','layout(location=0) out vec4 o;layout(location=1) out vec4 oz;') + COMMON + FIELD + CUMUL + `
uniform float uSeed,uSteps,uExp,uRet;uniform vec3 uDc,uAl;uniform vec2 uCy;
float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 heat(float t){t=clamp(t,0.,1.);return clamp(vec3(.0002189,.001651,-.0194809)+t*(vec3(.1065134,.5639564,3.9327123)+t*(vec3(11.6024931,-3.972854,-15.9423941)+t*(vec3(-41.7039961,17.4363989,44.3541452)+t*(vec3(77.1629357,-33.4023589,-81.8073093)+t*(vec3(-71.3194282,32.6260643,73.2095199)+t*vec3(25.1311262,-12.242669,-23.070325)))))),0.,1.);}
vec3 rad(float t){t=clamp(t,0.,1.);vec3 a=vec3(.01,.05,.09),b=vec3(.0,.34,.36),c=vec3(.42,.80,.22),d=vec3(1.,1.,.72);return t<.4?mix(a,b,t/.4):t<.75?mix(b,c,(t-.4)/.35):mix(c,d,(t-.75)/.25);}
vec3 ambN(){return mix(uAmb,vec3(dot(uAmb,vec3(.30,.55,.15))),.52);}
float sunT(vec3 p){float t=0.,ds=.013*uL,x=0.;for(int i=0;i<6;i++){x+=ds;vec2 u=uvb(p+uSun*x);vec4 b=texture(uA,u);t+=(smoothstep(.20,.58,b.r)+b.g*.35+pow(texture(uV,u).b,2.)*.42)*ds;ds*=1.62;}return t/uL;}
vec3 sunAt(float y){return mix(uSunC,uSunH*.74,smoothstep(0.,1.,sqrt(clamp(y/26000.,0.,1.))));}
vec4 cumul(vec3 ro,vec3 rd,float dn,out float tc){tc=1e9;vec4 r=vec4(0,0,0,1);if(uCu.x<.01||uMode!=0)return r;float ha=alt(ro),t0,t1,tg=hitAlt(ro,rd,0.);
 float b=hitAlt(ro,rd,uCu.y),t=hitAlt(ro,rd,uCu.z);
 if(ha<uCu.y){t0=b;t1=t;}else if(ha>uCu.z){t0=t;t1=b<0.?t0+6e4:b;}else{t0=0.;t1=b>0.&&(t<0.||b<t)?b:t;}
 if(tg>0.&&t0>tg)return r;if(t0<0.||t1<=t0||t0>1.6e5)return r;t1=min(t1,t0+7e4);
 float x=t0,mu=dot(rd,uSun),z=0.,pf=.42+.30*mu*mu+1.9*pow(max(mu,0.),10.);int N=uPal>1?88:uPal>0?44:22;float pas=uPal>1?.0115:uPal>0?.021:.04,mi=(uCu.z-uCu.y)/(uPal>1?26.:13.);x+=max(mi,x*pas)*dn;
 for(int i=0;i<N;i++){if(x>t1||r.a<.02)break;float ds=max(mi,x*pas);vec3 p=ro+rd*x;float v=cuB(p.xz);if(v<.02){x+=ds*1.9;continue;}float d=cuD(p,uPal>0);if(d>.01){float h=(alt(p)-uCu.y)/(uCu.z-uCu.y),sh=cuD(p+uSun*90.,uPal>1)*1.0+cuD(p+uSun*260.,false)*1.7+cuD(p+uSun*640.,false)*2.4;float al=1.-exp(-d*ds*.011);
   vec3 q=vec3(0,uLfZ,0)-p;float d2=max(dot(q,q),uLfR*uLfR);
   vec3 li=uSunC*pf*(exp(-sh*1.25)*1.0+exp(-sh*.40)*.42+exp(-sh*.12)*.16)*1.25+uAmb*(.34+.62*h)*(1.-.35*d)+uLfC*uLf*uLfR*uLfR/d2*.55;r.rgb+=r.a*al*li*.90;z+=r.a*al*x;r.a*=1.-al;}x+=ds;}
 if(r.a<.998){tc=z/max(1.-r.a,1e-3);float f=exp(-od(rd,tc)*1.35)*smoothstep(1.6e5,6e4,tc);vec3 hz=sky(normalize(vec3(rd.x,.02+max(rd.y,0.),rd.z)))*.92;r.rgb=r.rgb*f+hz*(1.-f)*(1.-r.a);}return r;}
vec4 champi(vec3 ro,vec3 rd,float dn,out float zc){zc=1e9;vec4 no=vec4(0,0,0,1);float H=uTop*1.12,Rb=uBr;vec2 cy=uCy;
 if(uEarly>.999){H=uFireZ+uFireR*1.25;Rb=uFireR*1.25;}
 vec2 d=rd.xz,c=ro.xz-cy;float A=dot(d,d),B=dot(c,d),C=dot(c,c)-Rb*Rb,D=B*B-A*C;if(D<0.)return no;D=sqrt(D);
 float t0=(-B-D)/A,t1=(-B+D)/A,iy=1./(abs(rd.y)<1e-6?1e-6:rd.y),ty0=-ro.y*iy,ty1=(H-ro.y)*iy;t0=max(t0,min(ty0,ty1));t1=min(t1,max(ty0,ty1));t0=max(t0,0.);if(t1<=t0)return no;
 vec3 L=vec3(0);float T=1.,zd=0.;vec3 fh=normalize(vec3(uFw.x,0.,uFw.z));
 if(uMode==2){ // coupe : plan passant par l'axe, face à la caméra
  float tp=-dot(ro,fh)/dot(rd,fh);if(tp>0.){vec3 p=ro+rd*tp;if(p.y>0.&&p.y<uL*.98){vec2 uv=vec2(length(p.xz)/(.6*uL),p.y/uL);
   if(uEarly>.999){float q=length(p-vec3(0,uFireZ,0))/uFireR;if(q<1.){L=heat(.55+.45*clamp(log(uFireT*(1.25-.5*q*q)/1500.)/log(20.),0.,1.));T=0.;}}
   else if(uv.x<1.){vec4 a=texture(uA,uv),v4=texture(uV,uv);vec2 V=v4.rg*2.-1.004;float sp=length(V);float B2=a.b*a.b;float Tk=288./(1.-min(B2,.94));
    float x=clamp(log(Tk/288.)/log(14.),0.,1.);x=pow(x,.55);vec3 col=heat(x*.96+.03);float al=clamp(max(a.r*1.3,x*1.6),0.,1.);
    col=mix(col,vec3(.55,.42,.30)*(.3+a.g),clamp(a.g*1.2-x*1.5,0.,.75));al=max(al,min(1.,a.g*1.5));
    float cw=v4.b*v4.b*(1.-clamp(a.r*1.6,0.,1.));col=mix(col,vec3(.62,.80,.95),cw*.8);al=max(al,cw*.6);
    // lignes de courant : bruit étiré le long de la vitesse
    vec2 P=vec2(p.x*uRt.x+p.z*uRt.z,p.y)/uL,Q=P;float s=0.;for(int i=0;i<14;i++){vec2 u2=vec2(abs(Q.x)/.6,Q.y);vec2 vv=texture(uV,u2).rg*2.-1.004;vv.x*=Q.x>0.?1.:-1.;Q-=normalize(vv+1e-4)*.0032;s+=texture(uN,vec3(Q*7.,.3)).y;}
    s=smoothstep(.60,.80,s/14.);float vis=smoothstep(.03,.35,sp)*smoothstep(1.,.75,uv.x)*smoothstep(1.,.86,uv.y);col=col*(1.-.35*vis*(1.-s))+vec3(.75,.9,1.)*s*vis*.20;al=max(al,vis*(.25+.45*s));
    float iso=smoothstep(.03,.0,abs(fract(x*8.)-.5))*step(.05,x);col+=iso*.12;
    L=col*al*.9;T=1.-al;}}
   }zc=0.;return vec4(pow(L,vec3(1.6))/uExp,T);
 }
 float N=uSteps,ds=(t1-t0)/N,t=t0+ds*dn;
 float mu=dot(rd,uSun),p1=.75*(1.-.3)/pow(1.+.09-.6*mu,1.5)*.55+.35+.5*pow(max(mu,0.),6.);
 float sig=uEarly>.999?14./uFireR:(uMode==1?26.:uMode==3?20.:210.)/uL;int fin=uPal>0?2:1;
 for(int i=0;i<300;i++){if(t>t1||T<.012)break;vec3 p=ro+rd*t;
  if(uEarly<.999&&uMode!=3){vec2 ub=uvb(p);vec4 b=texture(uA,ub);if(b.r<.03&&b.g<.03&&texture(uV,ub).b<.10){t+=ds*2.2;continue;}}
  S s=fld(p,fin);float den=s.d+s.dust+s.cd;
  if(uMode==3){float x=s.ac*(.30+1.1*s.k)*(uEarly>.999?1.:smoothstep(-.10,.14,s.a-.10-(1.-s.k)*.55));float f=0.;if(uEarly<.999&&uRet>.0){ // retombées : grains qui sédimentent sous le nuage
    vec3 q=p;q.xz-=der(p.y)*1.15;float r=length(q.xz)/(uBr*.62);float st=texture(uN,vec3(q.x/uL*5.,p.y/uL*.55+uPhi*.4,q.z/uL*5.)+uGr).y;f=uRet*smoothstep(1.,.2,r)*smoothstep(uTop*.86,uTop*.55,p.y)*smoothstep(.60,.86,st)*.16;}
   x=max(x,f);if(x>.004){float al=1.-exp(-x*sig*ds*1.5);L+=T*al*rad(pow(x,.55)*1.05)*(.6+.9*x);zd+=T*al*t;T*=1.-al;}t+=ds;continue;}
  if(den>.004){float ext=den*sig,al=1.-exp(-ext*ds);vec3 li;
   if(uMode==1){float x=clamp(log(max(s.T,288.)/288.)/log(20.),0.,1.);x=mix(x,.03,s.cd/den);li=heat(pow(x,.6)*.95+.05)*(.55+.45*s.d)*1.1;}
   else{
    // couleur : vapeurs rousses (NO2, débris) puis condensation blanche ; poussière en bas
    float hot=smoothstep(330.,900.,s.T);float wh=clamp(p.y/uTop*1.1-.15,0.,1.);
    vec3 alb=mix(uAl,vec3(.70,.49,.36),clamp(hot*.8+(1.-wh)*.30,0.,1.));alb=mix(alb,uDc,s.dust/(den+1e-4));alb=mix(alb,vec3(.90),s.cd/(den+1e-4));
    li=vec3(0);
    if(uEarly<.999){float st=sunT(p),lc=s.cd/(den+1e-4);S q=fld(p+uSun*uL*.0075,fin-1),q2=fld(p+uSun*uL*.024,0);float td=(q.d+q.dust+q.cd)*1.35+(q2.d+q2.dust+q2.cd)*1.5;
     // pente générale du nuage : éclaire différemment le dessus, tourné vers le ciel, et le dessous, tourné vers le sol
     vec2 ub=uvb(p);float a0=texture(uA,ub).r,ay=texture(uA,ub+vec2(0,.012)).r-a0,ar=texture(uA,ub+vec2(.02,0)).r-a0;float up=clamp(.5-ay*3.2/(abs(ay)+abs(ar)+.06)*.5,0.,1.);up=mix(up,.5,lc);
     float so=exp(-(st*52.+td))*.80+exp(-(st*15.+td*.42))*.24+exp(-(st*4.5+td*.15))*.12;
     vec3 sun=sunAt(p.y)*p1*so;float cr=1.-.62*s.c*(1.-.30*lc),ao=mix(1.,.42,smoothstep(.22,.90,s.a))*cr;
     vec3 am=ambN(),bas=(uSunC*max(uSun.y,.04)+am)*(uSurf==2?.62:uSurf==1?.17:.26);
     li=alb*(sun*mix(cr,1.,.45)+(am*(.30+.84*up)+bas*(1.-up)*.8)*ao);
     // la boule encore chaude éclaire les voiles de l'intérieur
     vec3 fq=vec3(0,uLfZ,0)-p;li+=alb*uLfC*uLf*min(1.,uLfR*uLfR/max(dot(fq,fq),1.))*lc*.12;
     float gap=pow(s.c,1.5)*1.25;vec3 g=vec3(1.,.30,.07)*s.g*s.g*7.+vec3(1.,.15,.025)*s.g*1.3;li*=mix(1.,.45,s.g);li+=g*uTk*(.10+1.7*gap)*(s.d/den);
     li*=mix(1.,.3,s.g*s.d/den);li+=emit(mix(s.T,uFireT,.8*s.g)*(.84+.42*gap))*(3.0+16.*gap)*(s.d/den);}
    else li+=emit(s.T);}
   L+=T*al*li;zd+=T*al*t;T*=1.-al;}
  t+=ds;}
 if(T<.999)zc=zd/max(1.-T,1e-3);
 if(uMode==0&&T<.999){float f=exp(-od(rd,zc));L=L*f+sky(normalize(vec3(rd.x,.02+max(rd.y,0.),rd.z)))*.92*(1.-f)*(1.-T);}
 if(uMode==1||uMode==3)L=pow(L,vec3(uMode==3?1.35:1.6))/uExp;return vec4(min(L,vec3(400.)),T<.02?0.:T);}
void main(){vec3 rd=ray(v);float dn=hash(gl_FragCoord.xy+uSeed*5.588238),z1=1e9,z2=1e9;vec4 m=uFireR>.02?champi(uRo,rd,dn,z1):vec4(0,0,0,1),c=cumul(uRo,rd,dn,z2);
 o=z2<z1?vec4(c.rgb+c.a*m.rgb,c.a*m.a):vec4(m.rgb+m.a*c.rgb,c.a*m.a);oz=vec4((uMode==2?length(uRo):min(min(z1,z2),4e5))*.125,0,0,1);}`;

const TEMPORAL = HEAD + `uniform sampler2D uC,uH,uZ;uniform vec2 uRes;uniform vec3 uRo,uFw,uRt,uUp,pRo,pFw,pRt,pUp;uniform vec2 uTan,uShift,pTan,pShift;uniform float uKeep;
void main(){vec2 px=1./uRes;vec4 c=texture(uC,v),mn=c,mx=c,av=c;float z=texture(uZ,v).r*8.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){if(x==0&&y==0)continue;vec2 w=v+vec2(x,y)*px;vec4 s=texture(uC,w);z=min(z,texture(uZ,w).r*8.);mn=min(mn,s);mx=max(mx,s);av+=s;}av/=9.;
 vec2 n=(v*2.-1.+uShift)*uTan;vec3 rd=normalize(uFw+uRt*n.x+uUp*n.y),q=uRo+rd*z-pRo;float d=dot(q,pFw);vec2 h=(vec2(dot(q,pRt),dot(q,pUp))/d/pTan-pShift)*.5+.5;
 vec4 H=texture(uH,h);H=clamp(H,mix(mn,av,-.25),mix(mx,av,-.25));float k=uKeep*step(0.,h.x)*step(h.x,1.)*step(0.,h.y)*step(h.y,1.)*step(0.,d);
 o=mix(mix(c,av,.12),H,k);}`;

const SCENE = HEAD + COMMON + `
uniform sampler2D uHm,uCl,uWv,uA;uniform sampler3D uN;uniform vec3 uGr;uniform float uHn,uN3;uniform int uPal;uniform float uHmax,uStars,uWil,uDust,uTime,uBs,uHz,uViol,uEcl,uTop,uExp,uFo,uGam,uFront,uHob;uniform vec3 uDc;uniform vec2 uCo,uVd;uniform vec4 uSh;
float hsh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
`+CUMUL+`
float bas(vec2 p){return smoothstep(7e3*uBs,2.6e4*uBs,length(p));}
float px;// taille angulaire d'un pixel
vec3 rad(float t){t=clamp(t,0.,1.);vec3 a=vec3(.01,.05,.09),b=vec3(.0,.34,.36),c=vec3(.42,.80,.22),d=vec3(1.,1.,.72);return t<.4?mix(a,b,t/.4):t<.75?mix(b,c,(t-.4)/.35):mix(c,d,(t-.75)/.25);}
float hgt(vec2 p,float l){return textureLod(uHm,p/61000.,l).r*bas(p)*uHz;}
vec3 bri(vec3 p){vec3 q=vec3(0,uLfZ,0)-p;return uLfC*uLf*uLfR*uLfR/max(dot(q,q),uLfR*uLfR);}
float ombre(vec3 p){if(uEarly>.5)return 1.;float od=0.;for(int i=1;i<7;i++){vec3 q=p+uSun*uL*.10*float(i)*(.25/max(uSun.y,.25));float s=clamp(q.y/uTop,0.,1.2);q.xz-=uSh.xy*s+uSh.zw*s*s;vec4 a=texture(uA,vec2(length(q.xz)/(.6*uL),q.y/uL));od+=smoothstep(.2,.6,a.r);}return exp(-od*.9);}
float ombreR(vec3 p){if(uHz<=0.)return 1.;float s=1.,t=61000./uHn*1.2;int N=uPal>1?34:uPal>0?20:11;float k=uPal>1?1.17:uPal>0?1.32:1.65;for(int i=0;i<N;i++){vec3 q=p+uSun*t;float h=alt(q)-hgt(q.xz,log2(max(t*.05*uHn/61000.,1.)));s=min(s,.5+h/(t*.016));if(s<0.)return 0.;if(alt(q)>uHmax*uHz)break;t*=k;}return smoothstep(0.,1.,s);}
float ombreC(vec3 p){if(uCu.x<.01||uMode!=0)return 1.;float m=mix(uCu.y,uCu.z,.3);vec3 q=p+uSun*((m-alt(p))/max(uSun.y,.05));return 1.-.80*smoothstep(.05,.42,cuB(q.xz));}
// anneau soulevé par le front (poussière, embruns ou neige) et voile qui retombe derrière lui
float anneau(float fd){float x=(fd-uFront)/max(uFront*(fd>uFront?.018:.055),12.);return clamp(exp(-x*x)*uDust*.62+smoothstep(uFront,uFront*.72,fd)*smoothstep(0.,uFront*.8,fd)*uDust*.20,0.,.9);}
vec3 leve(vec3 c,vec3 p,float t){float fd=length(p.xz);float gr=.72+.56*texture(uN,vec3(p.xz/max(uFront,1.)*5.,uFront/9e3)).z;vec3 dc=uDc*1.15*(uSunC*(.25+.5*max(uSun.y,0.))+uAmb+bri(p)*.4);return mix(c,dc,clamp(anneau(fd)*gr,0.,.92));}
float n3(float t,float fp){return log2(max(fp*uN3/t,1.));}
vec3 terre(vec3 p,vec3 rd,float t){
 float tx=61000./uHn,fp=t*px/sqrt(max(abs(rd.y),.02)),l=log2(max(fp/tx,1.)),b=bas(p.xz),fd=length(p.xz);vec4 hm=textureLod(uHm,p.xz/61000.,l);vec2 g=hm.gb*b*uHz;vec3 n=normalize(vec3(g.x,1.,g.y));
 vec4 a=textureLod(uN,vec3(p.xz/7300.,.31),n3(7300.,fp)),c=textureLod(uN,vec3(p.zx/1650.,.62),n3(1650.,fp)),e=textureLod(uN,vec3(p.xz/310.,.11),n3(310.,fp)),f=textureLod(uN,vec3(p.xz/58.,.77),n3(58.,fp));
 vec2 bo=(c.zw-.5)*.055+(e.zw-.5)*.075+(f.zw-.5)*.09;vec3 alb;
 if(uSurf==2){ // neige soufflée, roche sur les pentes, banquise fendue
  float cs=.86,sn=.51;vec2 w=vec2(p.x*cs+p.z*sn,(p.z*cs-p.x*sn)*3.6);vec4 z=textureLod(uN,vec3(w/520.,.4),n3(520.,fp*1.9)),z2=textureLod(uN,vec3(w/2300.,.8),n3(2300.,fp*1.9));bo=bo*.35+(z.zw-.5)*.17+(z2.zw-.5)*.10;n=normalize(n+vec3(bo.x,0,bo.y));
  float ro=smoothstep(.90,.72,n.y+(e.x-.7)*.22+(c.x-.7)*.14);alb=mix(vec3(.82,.86,.92)*(.92+.12*z2.x),vec3(.15,.135,.135)*(.55+.75*e.x),ro*smoothstep(.25,.7,b));
  float fi=abs(a.x-.62+(c.z-.5)*.10);alb=mix(alb,vec3(.20,.33,.44),(1.-smoothstep(.2,.6,b))*smoothstep(.020,.004,fi)*.75);alb=mix(alb,alb*vec3(.90,.96,1.04),smoothstep(.4,.7,a.w)*(1.-b));}
 else{ // bassin sableux semé de buissons ; montagnes en strates, éboulis au pied
  n=normalize(n+vec3(bo.x,0,bo.y)*mix(.8,2.0,b));float sab=smoothstep(.30,.72,a.z*.6+c.z*.4);vec3 sol=mix(vec3(.300,.215,.150),vec3(.460,.365,.265),sab);sol*=.90+.22*(e.z-.5)+.16*(f.z-.5);
  float la=smoothstep(.030,.006,abs(a.w-.5+(c.w-.5)*.16));sol=mix(sol,vec3(.54,.45,.34),la*.5*(1.-b)); // lits à sec
  float dv=.20+.55*smoothstep(.35,.7,c.w),lv=n3(58.,fp),bu=mix(smoothstep(.80,.92,f.y+dv*.12),.13+.20*dv,smoothstep(.3,3.2,lv));sol=mix(sol,vec3(.105,.105,.060),bu*.80*(1.-.55*b)); // buissons de créosote, moyennés au loin
  float y=p.y+(c.z-.5)*190.+(a.z-.5)*420.,st=textureLod(uN,vec3(.21,y/1500.,.37),n3(1500.,fp*max(length(g),.2))).x,s2=textureLod(uN,vec3(.61,y/420.,.83),n3(420.,fp*max(length(g),.2))).x;
  vec3 ro=mix(vec3(.235,.160,.125),vec3(.420,.310,.225),clamp((st-.5)*2.+(s2-.7)*1.1,0.,1.));ro*=.72+.42*e.x;float pe=smoothstep(.93,.74,n.y);alb=mix(sol,mix(sol*.80,ro,pe),b);alb*=1.-.30*clamp(-hm.a*b*.9,0.,1.);}
 // sol vitrifié et noirci sous la boule de feu ; neige soufflée et fondue
 float ch=(1.-smoothstep(.5,2.6,fd/uLfR))*step(uHob,uLfR*1.6);if(uT>.01)alb*=1.-.6*ch;
 float sh=ombre(p)*ombreR(p)*ombreC(p),oc=1.-.55*clamp(hm.a*b*.8,0.,1.);vec3 co=alb*(uSunC*max(dot(n,uSun),0.)*sh+uAmb*(.50+.50*n.y)*oc);vec3 q=normalize(vec3(0,uLfZ,0)-p);co+=alb*bri(p)*max(dot(n,q),.06);
 return leve(co,p,t);}
vec3 pente(float c,vec3 a,vec3 b){return mix(a,b,clamp(c,0.,1.));}
vec3 mer(vec3 p,vec3 rd,float t,out float refl){
 float fd=length(p.xz),gr=max(-rd.y,.004),fp=t*px/sqrt(gr);vec2 s=vec2(0);float lost=.0,raf=.45+1.1*textureLod(uN,vec3(p.xz/5200.,.33),log2(max(fp*96./5200.,1.))).z*textureLod(uN,vec3(p.zx/1700.,.8),log2(max(fp*96./1700.,1.))).w*1.9;
 // houle à trois échelles ; ce que le pixel ne voit plus devient de la rugosité
 for(int i=0;i<3;i++){float L=i==0?70.:i==1?430.:2600.,l=log2(max(fp*512./L,1.));float c=i==0?.829:i==1?-.454:.317,z=i==0?.559:i==1?.891:-.948;mat2 M=mat2(c,z,-z,c);vec2 u=M*p.xz/L+(i==1?vec2(.7,-.3):vec2(-.4,.9))*uTime*(i==0?.055:i==1?.016:.004);float k=smoothstep(8.,2.,l),A=(i==2?.45:1.)*raf;s+=textureLod(uWv,u,l).rg*M*A;lost+=(1.-k)*A*A;}
 float rug=.0016+.0085*min(lost,2.4);float dedans=smoothstep(uFront,uFront*.93,fd)*step(1.,uFront);rug*=1.+1.6*dedans*uDust;
 vec3 n=normalize(vec3(-s.x*.55,1.,-s.y*.55));vec3 V=-rd;float nv=max(dot(n,V),.02);
 float F=.02+.98*pow(1.-max(nv,sqrt(rug)*.9),5.);vec3 r=reflect(rd,n);r.y=abs(r.y)+.01+sqrt(rug)*.35;r=normalize(r);
 // atoll : anneau de récif, lagon, îlots
 vec2 q=(p.xz-uCo)/vec2(14000.,6000.);float an=atan(q.y,q.x);float rn=texture(uN,vec3(cos(an),sin(an),.3)*.55).z,rn2=textureLod(uN,vec3(p.xz/2600.,.7),log2(max(fp*96./2600.,1.))).w;
 float dr=(length(q)-1.)*6000.+(rn-.5)*2600.+(rn2-.5)*380.;float bl=max(fp*.6,40.);
 float plat=smoothstep(520.+bl,380.-bl*.3,dr)*smoothstep(-620.-bl,-330.,dr),lag=smoothstep(200.,-900.,dr);
 float so=ombreC(p);vec3 body=mix(mix(vec3(.004,.022,.050),vec3(.012,.125,.150),lag),vec3(.10,.40,.37),plat);float pat=textureLod(uN,vec3(p.xz/3400.,.1),log2(max(fp*96./3400.,1.))).x;body*=1.+(pat-.5)*.8*max(lag,plat);
 float sh=ombre(p)*so;vec3 E=uSunC*max(uSun.y,.02)*sh+uAmb*.8+bri(p)*.35;vec3 c=body*E;
 vec3 sr=sky(r);
 // reflet du nuage : le rayon réfléchi recoupe le plan de l'axe, relu dans l'image du nuage
 {vec3 fh=normalize(vec3(uFw.x,0.,uFw.z));float tp=-dot(p,fh)/dot(r,fh);if(tp>0.){vec4 a=vec4(0);for(int i=0;i<3;i++){vec3 r3=normalize(r+vec3(0,(float(i)-1.)*sqrt(rug)*.55,0));vec3 w=p+r3*tp-uRo;float z=dot(w,uFw);vec2 uv=(vec2(dot(w,uRt),dot(w,uUp))/z/uTan-uShift)*.5+.5;float k=step(0.,uv.x)*step(uv.x,1.)*smoothstep(1.,.93,uv.y)*step(0.,z);a+=mix(vec4(0,0,0,1),texture(uCl,clamp(uv,0.,1.)),k);}a/=3.;sr=sr*a.a+a.rgb;}}
 c=mix(c,sr,F);
 // éclat du Soleil et de la boule de feu sur les pentes de vagues
 vec3 h=normalize(uSun+V);vec2 e=h.xz/h.y+s*.55;float D=exp(-dot(e,e)/(2.*rug*2.2))/(6.2832*rug*2.2);c+=uSunC*sh*D*(.02+.98*pow(1.-max(dot(h,V),0.),5.))*.16/max(nv,.10);
 vec3 lf=vec3(0,uLfZ,0)-p;float ld=length(lf);lf/=ld;h=normalize(lf+V);e=h.xz/h.y+s*.55;float r2=rug*2.2+min(uLfR/ld,1.)*min(uLfR/ld,1.)*.08;D=exp(-dot(e,e)/(2.*r2))/(6.2832*r2);c+=bri(p)*D*(.02+.98*pow(1.-max(dot(h,V),0.),5.))*.16/max(nv,.10);
 // écume : brisants sur le récif, moutons, mer blanchie par le choc
 float fo=textureLod(uN,vec3(p.xz/900.,.5),log2(max(fp*96./900.,1.))).y;float br=smoothstep(90.+bl,0.,abs(dr-430.))*smoothstep(.34,.62,fo+.12)*.85;br=max(br,dedans*uDust*smoothstep(.30,.70,fo)*.55);
 c=mix(c,vec3(.80)*E,br);
 float il=smoothstep(.55,.60,texture(uN,vec3(cos(an),sin(an),.9)*1.7).z+(rn2-.5)*.10)*smoothstep(170.+bl*.5,90.,abs(dr+40.));vec3 ic=mix(vec3(.62,.55,.42),vec3(.075,.13,.05),smoothstep(120.,60.,abs(dr+40.))*smoothstep(.3,.5,rn2));c=mix(c,ic*(uSunC*sh*(.3+.7*uSun.y)+uAmb+bri(p)*.5),il);refl=F*(1.-br)*(1.-il);
 return leve(c,p,t);}
vec3 sol(vec3 p,vec3 rd,float t){float f;vec3 c=uSurf==1?mer(p,rd,t,f):terre(p,rd,t);
 if(uMode==3){vec2 q=p.xz;float a=dot(q,uVd),b=dot(q,vec2(-uVd.y,uVd.x)),w=uLfR*1.4+max(a,0.)*.20;float n=.6+.8*texture(uN,vec3(q/uTop*1.6,.3)).z;float d=uFo*exp(-b*b/(w*w))*smoothstep(-w,w*.3,a)*smoothstep(uGam,uGam*.55,a)*n;float r=length(q)/max(uLfR*2.4,1.);d=max(d,exp(-r*r*1.4)*.8*step(uHob,uLfR*1.5));c=c*.30+pow(rad(pow(d,.6)),vec3(1.5))*smoothstep(.01,.06,d)*.9/uExp;}
 return c;}
vec3 ciel(vec3 rd){vec3 col=sky(rd);float e=rd.y+dot(uRo.xz,rd.xz)/RE;float m=dot(rd,uSun);col+=uSunC*(smoothstep(.99995,.99997,m)*60.+pow(max(m,0.),900.)*.8);
 if(e>0.){float am=uSurf==1?.30:.42;vec2 q=rd.xz/(e+.10)*.05;float lq=log2(max(px*.05/((e+.10)*(e+.10))*uN3,1e-4));vec4 w=textureLod(uN,vec3(q*1.15,.42),max(lq+.2,0.));vec2 f=mat2(.93,.37,-.37,.93)*q+(w.zw-.5)*vec2(.16,.085);float c=textureLod(uN,vec3(f*vec2(1.3,4.6),.15),max(lq+2.2,0.)).z*.42+textureLod(uN,vec3(f*vec2(3.1,17.),.6),max(lq+4.1,0.)).w*.34+textureLod(uN,vec3(f*vec2(7.,47.),.27),max(lq+5.5,0.)).z*.24;c=smoothstep(.44,.80,c+(w.z-.52)*.55)*smoothstep(.0,.16,e);col=mix(col,(mix(uSunC,uSunH,.35)*.42*(.6+.9*pow(max(m,0.),4.))+uAmb*.8)+uLfC*uLf*uLfR*uLfR/3e8,c*am);
  if(uStars>0.){vec3 s=rd*190.,i=floor(s);float h=hsh(i);if(h>.9965){vec3 c3=i+.5+(vec3(hsh(i+3.),hsh(i+5.),hsh(i+9.))-.5)*.6;float d=length(cross(s-c3,rd));col+=uStars*exp(-d*d*26.)*pow(hsh(i+1.7),5.)*2.2*mix(vec3(1,.8,.6),vec3(.7,.85,1.),hsh(i+2.))*smoothstep(0.,.25,e);}
   if(uSurf==2){float a=0.;for(int k=0;k<7;k++){float hh=float(k)/7.;vec2 u=rd.xz/(e+.12)*(1.+hh*.35)*.16;float r=texture(uN,vec3(u*.7,.2+uTime*.002)).z;a+=smoothstep(.045,.0,abs(r-.52))*(1.-hh)*exp(-hh*2.);}col+=vec3(.10,.95,.42)*a*uStars*.055*smoothstep(.02,.25,e);}}}
 return col;}
vec3 back(vec3 ro,vec3 rd,out float dist){
 dist=3.2e5;float tg=hitAlt(ro,rd,0.);
 if(uSurf==1){if(tg>0.){dist=tg;return haze(sol(ro+rd*tg,rd,tg),rd,tg);}return ciel(rd);}
 float HM=uHmax*uHz,ha=alt(ro),en=hitAlt(ro,rd,HM),far=tg>0.?tg:en,deb=0.;if(ha>HM){if(en<0.)return ciel(rd);deb=en;if(tg<0.){float a=dot(rd.xz,rd.xz)/(2.*RE),b=rd.y+dot(ro.xz,rd.xz)/RE,c=ha-HM;far=2.*c/(-b-sqrt(max(b*b-4.*a*c,0.)));if(far<=en)return ciel(rd);}}far=min(far,3.2e5);
 // relief : pas proportionnel à la distance, et relief filtré à l'échelle du pas (aucune crête ne peut être sautée)
 float tb=0.;{vec2 q=ro.xz,d=rd.xz;float A=dot(d,d),B=dot(q,d),C=dot(q,q)-4.9e7*uBs*uBs,D=B*B-A*C;if(D>0.&&C<0.)tb=(-B+sqrt(D))/A;}
 bool hit=false;float t=max(max(tb,8.),deb),pt=t,hm=1.,te=t;float le=0.,se=0.;
 if(t<far)for(int i=0;i<150;i++){vec3 p=ro+rd*t;float st=t*(.0115+.00018*float(i))+36.;float lo=log2(max(st*uHn/72000.,1.)),h=alt(p)-hgt(p.xz,lo);
  if(h<0.){float a=pt,b=t;for(int k=0;k<7;k++){float m=(a+b)*.5;vec3 r=ro+rd*m;if(alt(r)<hgt(r.xz,log2(max(st*uHn/72000.,1.))))b=m;else a=m;}t=b;hit=true;break;}
  float an=h/t;if(an<hm){hm=an;te=t;le=lo;se=max(h*.55,st);}pt=t;t+=max(h*.55,st);if(t>far)break;}
 if(!hit&&tg>0.){hit=true;t=tg;}
 if(hit){dist=t;return haze(sol(ro+rd*t,rd,t),rd,t);}
 if(hm<px*9.){float a=te-se,b=te+se;for(int k=0;k<7;k++){float m1=mix(a,b,.36),m2=mix(a,b,.64);vec3 p1=ro+rd*m1,p2=ro+rd*m2;float h1=(alt(p1)-hgt(p1.xz,le))/m1,h2=(alt(p2)-hgt(p2.xz,le))/m2;hm=min(hm,min(h1,h2));if(h1<h2)b=m2;else a=m1;}te=(a+b)*.5;}
 vec3 col=ciel(rd);float edge=1.-smoothstep(-px*.2,px*1.1,hm);if(edge>.01){vec3 p=ro+rd*te;col=mix(col,haze(sol(p,rd,te),rd,te),edge);}
 return col;}
// front d'onde sphérique : lentille d'air comprimé vue par la tranche
vec3 lentille(vec3 ro,vec3 rd,vec3 cc,float R,float k,inout float rim){vec3 oc=cc-ro;float b=dot(oc,rd),o2=dot(oc,oc);if(o2<R*R||b<0.||k<.003)return rd;float h=sqrt(max(o2-b*b,0.));if(h>=R)return rd;float x=h/R,dq=exp(-(1.-x)*26.),s=x/sqrt(1.-x*x+.03)*smoothstep(1.,.994,x);vec3 q=ro+rd*b;vec3 nn=normalize(q-cc);float gy=smoothstep(-.02,.03,q.y/R);rim=max(rim,dq*min(k*1.6,1.)*smoothstep(1.,.985,x)*gy);return normalize(mix(rd,normalize(rd-nn*s*dq*min(k,1.5)*.020),gy));}
void main(){
 px=uTan.y*2./uRes.y;vec3 ro=uRo,rd=ray(v);float rim=0.,R=uRs;vec3 cc=vec3(0,uFireZ,0),r2=lentille(ro,rd,cc,R,uDp,rim);
 // onde réfléchie par le sol : même rayon, source image symétrique ; elle rattrape le front et le renforce près du sol (tige de Mach)
 if(uFireZ>60.&&R>uFireZ)r2=lentille(ro,r2,vec3(0,-uFireZ,0),R*1.015,uDp*.45,rim);
 float dist;vec3 col=back(ro,r2,dist);
 col*=1.-.42*rim*step(0.,dot(cc-ro,rd));col+=rim*rim*(uAmb*.10+uLfC*uLf*uLfR*uLfR/max(R*R,1.)*.05);
 // nuage de condensation (Wilson) dans la phase de détente
 vec4 wb=vec4(0),wf=vec4(0);
 if(uWil>.001&&uMode==0){vec3 oc=cc-ro;float b=dot(oc,rd),h2=dot(oc,oc)-b*b,Ro=R*.94,Ri=R*.60;if(h2<Ro*Ro&&b+Ro>0.){float q=sqrt(Ro*Ro-h2),qi=h2<Ri*Ri?sqrt(Ri*Ri-h2):0.,mu=dot(rd,uSun),dn=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  for(int k=0;k<2;k++){float t0=max(k==0?b-q:b+qi,0.),t1=min(k==0&&qi>0.?b-qi:b+q,dist);if(t1<=t0)continue;const int N=18;float ds=(t1-t0)/float(N),t=t0+ds*dn,T=1.;vec3 L=vec3(0);
   for(int i=0;i<N;i++){vec3 p=ro+rd*t-cc;float d=length(p)/R,y=p.y+cc.y;float co=smoothstep(.94,.84,d)*smoothstep(.60,.80,d);if(co>.004&&y>0.){vec3 n=p/R;float hum=.50+.72*smoothstep(.38,.66,textureLod(uN,vec3(.2,y/2600.,.7),2.).z);float a=textureLod(uN,n*1.15+uGr,1.).x*.55+textureLod(uN,n*3.6+uGr.zxy,1.).x*.30+textureLod(uN,n*vec3(9.,21.,9.),1.).z*.15;
     float e=co*hum*smoothstep(.0,.05,y/R)*exp(-y/7500.);float de=clamp((e*1.2-(.90-a)*1.75)*2.4,0.,1.);if(de>.003){float al=1.-exp(-uWil*de*ds/R*17.);vec3 c=uSunC*(.30+.45*pow(max(mu,0.),3.))*(.6+.4*max(dot(n,uSun),0.))+uAmb*.85+uLfC*uLf*uLfR*uLfR/max(dot(p,p),1.)*(.10+.30*max(dot(rd,n),0.));L+=T*al*c;T*=1.-al;}}t+=ds;}
   vec4 w=vec4(L/max(1.-T,1e-4),1.-T);if(k==0){wf=w;if(qi<=0.)break;}else if(h2<uLfR*uLfR*1.4)wb=w;else{float A=1.-(1.-wf.a)*(1.-w.a);wf=vec4((wf.rgb*wf.a+w.rgb*w.a*(1.-wf.a))/max(A,1e-4),A);}}}}
 if(uMode!=0){wb.a=wf.a=0.;}
 col=mix(col,wb.rgb,wb.a);
 // éclairs induits au voisinage de la boule de feu (observés sur les tirs de surface mégatonniques)
 if(uEcl>.001&&uMode==0){vec3 fh=normalize(vec3(uFw.x,0.,uFw.z));float tp=-dot(ro,fh)/dot(rd,fh);vec3 p=ro+rd*tp;float X=dot(p,uRt)/uLfR,Y=p.y/uLfR,w=max(px*tp/uLfR,.0016);if(Y>0.&&tp>0.)for(int i=0;i<5;i++){float f=float(i),x0=(i<2?-1.:1.)*(1.10+.30*fract(f*.618+.2)),H=.9+.9*fract(f*.37+.1);float x=x0*(1.+.10*Y)+(texture(uN,vec3(Y*.35,f*.23,.4)).z-.5)*.42+(texture(uN,vec3(Y*1.7,f*.31,.8)).w-.5)*.10;float d=abs(X-x)/w;float on=smoothstep(H,H*.7,Y);col+=vec3(.72,.78,1.)*uEcl*on*(1./(1.+d*d)*9.+.12/(1.+d*.08));}}
 if(uViol>.001&&uMode==0){vec3 q=vec3(0,uLfZ,0)-ro;float b=dot(q,rd),h=sqrt(max(dot(q,q)-b*b,0.))/uLfR;col+=vec3(.42,.26,1.)*uViol*(exp(-h*h*.55)*.8+exp(-h*1.5)*.35)*step(0.,b);}
 vec4 cl=texture(uCl,v);if(uMode!=0)col*=uMode==3?.42:.34;
 col=col*cl.a+cl.rgb;col=mix(col,wf.rgb,wf.a);
 if(uMode==0)col+=airlight(ro,rd,dist);
 o=vec4(min(col,vec3(500.)),1.);}`;

const DOWN = HEAD + `uniform sampler2D uC;uniform vec2 uPx;uniform float uTh;void main(){vec3 s=texture(uC,v).rgb*4.;s+=texture(uC,v+uPx*vec2(1,1)).rgb+texture(uC,v+uPx*vec2(-1,1)).rgb+texture(uC,v+uPx*vec2(1,-1)).rgb+texture(uC,v+uPx*vec2(-1,-1)).rgb;s/=8.;float l=max(s.r,max(s.g,s.b));o=vec4(s*(uTh>0.?smoothstep(uTh*.5,uTh*2.,l):1.),1.);}`;
const UPS = HEAD + `uniform sampler2D uC,uB;uniform vec2 uPx;uniform float uK;void main(){vec3 s=vec3(0);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)s+=texture(uB,v+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(texture(uC,v).rgb+s/16.*uK,1.);}`;
const FINAL = HEAD + `uniform sampler2D uC,uB;uniform float uExp,uBloom,uHit,uSeed,uWhite,uSpk,uFilm,uTime;uniform vec2 uRes;uniform vec2 uFx;uniform float uFl;
vec3 aces(vec3 x){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){float tr=floor(uTime*18.);vec2 v2=v;if(uFilm>.5)v2+=(vec2(h(vec2(tr,1.)),h(vec2(tr,7.)))-.5)*.0032;vec2 q=v2-.5;float as=uRes.x/uRes.y;
 float ca=.0006+uHit*.012;vec3 c;c.r=texture(uC,v2+q*ca).r;c.g=texture(uC,v2).g;c.b=texture(uC,v2-q*ca).b;
 vec3 b=texture(uB,v2).rgb;c+=b*(uBloom+uFilm*.05);
 vec2 d=(v2-uFx)*vec2(as,1.);float l=length(d);vec3 f=vec3(1.,.72,.45)*uFl*(exp(-abs(d.y)*90.)*exp(-abs(d.x)*2.6)*.35+exp(-l*5.)*.12);c+=f/uExp;
 c*=uExp;c*=1.-(.32+uFilm*.35)*dot(q,q)*1.6;c=aces(c*1.35);c=mix(c,vec3(1.),uWhite);c=pow(c,vec3(1./2.2));
 vec2 g2=floor(gl_FragCoord.xy*(uFilm>.5?.62:1.));float g=h(g2+uSeed*7.3)-.5;
 if(uFilm>.5){float y=dot(c,vec3(.3,.59,.11));c=mix(vec3(y),c,1.12);c=mix(c,c*c*(3.-2.*c),.45);c=c*vec3(1.05,.96,.80)+vec3(.045,.022,.030);
  float k=h(vec2(tr,3.));vec2 a=vec2(h(vec2(tr,11.)),h(vec2(tr,13.)));float sp=length((v-a)*vec2(as,1.));if(k>.55)c*=1.-.8*smoothstep(.006,.002,sp);float ra=abs(v.x-h(vec2(floor(tr/9.),21.)));c+=.10*smoothstep(1.6/uRes.x,0.,ra)*step(.62,h(vec2(floor(tr/9.),5.)));c*=.965+.07*h(vec2(tr,17.));c+=g*.085;}
 else c+=g*.028*(1.-c.g*.6);
 // impacts des rayons gamma sur le capteur : proportionnels à la dose reçue à cette distance
 if(uSpk>.0005){float e=max(1.,uRes.y/900.);vec2 u=floor(gl_FragCoord.xy/e);float z=h(u+uSeed*13.7);if(z>1.-uSpk*.0007)c+=vec3(.75,.8,1.)*(.10+.40*h(u+3.1));for(int k=0;k<2;k++){vec2 g=vec2(46.,46.)*e,i=floor(gl_FragCoord.xy/g)+float(k)*17.,w=fract(gl_FragCoord.xy/g)-.5;float a=h(i+uSeed*3.3);if(a>1.-uSpk*.020){float t=h(i+9.1)*3.14159;vec2 d=vec2(cos(t),sin(t));float q=dot(w,d),y=abs(dot(w,vec2(-d.y,d.x))+q*q*(h(i+4.)-.5)*1.2);c+=vec3(.75,.82,1.)*.5*smoothstep(1.1*e/g.x,0.,y)*smoothstep(.42*h(i+2.)+.08,0.,abs(q));}}}
 o=vec4(c,1.);}`;
