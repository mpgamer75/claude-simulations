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
float wor(vec3 p,float f){p*=f;vec3 i=floor(p),w=fract(p);float d=9.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){vec3 g=vec3(a,b,c),k=mod(i+g,f);vec3 r=g+h3(k+f*7.)-w;d=min(d,dot(r,r));}return 1.-min(1.,sqrt(d));}
float gr(vec3 p,float f){p*=f;vec3 i=floor(p),w=fract(p),u=w*w*w*(w*(w*6.-15.)+10.);float r=0.;for(int a=0;a<2;a++)for(int b=0;b<2;b++)for(int c=0;c<2;c++){vec3 g=vec3(a,b,c),q=h3(mod(i+g,f)+f*3.)*2.-1.;vec3 m=mix(1.-u,u,g);r+=m.x*m.y*m.z*dot(q,w-g);}return r;}
void main(){vec3 p=vec3(v,z);
float a=wor(p,4.)*.6+wor(p,8.)*.28+wor(p,16.)*.12;
float b=wor(p,9.)*.55+wor(p,18.)*.3+wor(p,32.)*.15;
float c=gr(p,3.)*.6+gr(p,6.)*.3+gr(p,12.)*.15,d=gr(p+.37,3.)*.6+gr(p+.37,6.)*.3;
o=vec4(a,b,c*.8+.5,d*.8+.5);}`;

const WAVES = HEAD + `void main(){vec2 p=v*6.2831853;float sx=0.,sz=0.,h=0.;for(int i=0;i<46;i++){float f=float(i),a=fract(f*.61803)*2.2-1.1+(fract(f*.377)-.5)*.6,k=2.+f*.62+fract(f*.731)*3.;vec2 K=floor(vec2(cos(a),sin(a))*k+.5);float w=.95/pow(max(length(K),1.),1.35),q=dot(K,p)+fract(f*.457)*6.2831853;float s=sin(q);s=s*.5+.5;s=s*s*2.-.75;h+=w*s;float d=w*cos(q)*2.*(sin(q)*.5+.5);sx+=d*K.x;sz+=d*K.y;}o=vec4(sx*.052,sz*.052,h*.25,1.);}`;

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
uniform sampler2D uA,uV;uniform sampler3D uN;uniform float uPhi,uRmax,uTop,uNs,uHob,uPlat,uBr;uniform vec3 uGr;uniform vec4 uSh;
struct S{float d,dust,cd,T,g,a,k,ac;};
vec2 der(float y){float s=clamp(y/uTop,0.,1.2);return uSh.xy*s+uSh.zw*s*s;}
vec4 base(vec3 p){p.xz-=der(p.y);float r=length(p.xz);return texture(uA,vec2(r/(.6*uL),p.y/uL));}
float ph(float f){return 1.-abs(2.*f-1.);}
vec4 flowN(vec3 p,vec3 disp,float sc){float f1=fract(uPhi),f2=fract(uPhi+.5);vec3 q=p*sc+uGr;
 vec4 a=texture(uN,q-disp*sc*(f1-.5)+floor(uPhi)*vec3(.37,.11,.71)),b=texture(uN,q-disp*sc*(f2-.5)+floor(uPhi+.5)*vec3(.37,.11,.71)+.43);return a*ph(f1)+b*ph(f2);}
S fld(vec3 p,bool fine){S s;s.d=0.;s.dust=0.;s.cd=0.;s.T=0.;s.g=0.;s.a=0.;s.k=.5;s.ac=0.;
 if(uEarly>.999){vec3 q=(p-vec3(0,uFireZ,0))/uFireR;if(q.y<0.)q.y*=uPlat;float D=length(q);if(D>1.25)return s;
  vec4 n=texture(uN,q*.55+uGr+vec3(0,uT*.02,0));vec4 m=texture(uN,q*1.7+uGr.zxy);float e=D-(n.z-.5)*.16-(m.x-.45)*.09;
  s.a=1.-smoothstep(.93,1.02,e);s.d=s.a*3.;s.T=uFireT*(.80+.95*(n.x*.55+m.y*.45-.38)+.10*(1.-D));s.g=1.;s.ac=1.;return s;}
 vec3 P=p/uL;P.xz-=der(p.y)/uL;float r=length(P.xz);vec2 uv=vec2(r/.6,P.y);
 vec4 w=texture(uN,P*1.05+uGr+vec3(.0,uPhi*.03,.0));float amp=.056*smoothstep(0.,.12,P.y);
 uv+=(w.zw-.5)*vec2(max(amp,.034)/.6,amp+.012*smoothstep(0.,.01,P.y))*1.6;vec4 A=texture(uA,uv),V4=texture(uV,uv);
 float a=A.r,du=A.g*smoothstep(uBr*.98,uBr*.45,r*uL)*mix(1.,.45+1.1*w.x,smoothstep(.0,.10,r)),cd=V4.b*V4.b;if(a<.12&&du<.05&&cd<.02)return s;
 vec2 V=(V4.rg*2.-1.004)*.16;vec3 disp=vec3(P.xz/max(r,1e-3)*V.x,V.y).xzy;
 vec4 n=flowN(P,disp,2.1*uNs);float k=n.x;if(fine){vec4 m=flowN(P+(n.zww-.5)*.012,disp,5.7*uNs);k=n.x*.58+m.y*.42;}else k=n.x*.58+.18;
 k=clamp((k-.24)*2.0,0.,1.);
 float cl=a-.07-(1.-k)*.66;s.d=smoothstep(0.,.10,cl);s.k=k;
 float dd=du*1.45-.06-(1.-k)*.62;s.dust=smoothstep(0.,.24,dd)*.5;
 // condensation de l'air soulevé : voiles et jupes, plus lisses et étirés à plat
 if(cd>.02){float l=texture(uN,vec3(P.x*1.3,P.y*5.5,P.z*1.3)+uGr.yzx+vec3(0,uPhi*.02,0)).z;float c2=cd*1.25-.05-(1.-k)*.38-(l-.42)*.55;s.cd=smoothstep(0.,.42,c2)*.24;}
 s.a=a;float B=A.b*A.b;s.T=288./(1.-min(B,.94))*uTk*(.80+.45*k);s.g=A.a*A.a;s.ac=V4.a*V4.a*V4.a;
 return s;}
`;

const CLOUD = HEAD + COMMON + FIELD + `
uniform float uSeed,uSteps,uExp,uRet;uniform vec3 uCu,uDc,uAl;uniform vec2 uCy;
float hash(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 heat(float t){t=clamp(t,0.,1.);return clamp(vec3(.0002189,.001651,-.0194809)+t*(vec3(.1065134,.5639564,3.9327123)+t*(vec3(11.6024931,-3.972854,-15.9423941)+t*(vec3(-41.7039961,17.4363989,44.3541452)+t*(vec3(77.1629357,-33.4023589,-81.8073093)+t*(vec3(-71.3194282,32.6260643,73.2095199)+t*vec3(25.1311262,-12.242669,-23.070325)))))),0.,1.);}
vec3 rad(float t){t=clamp(t,0.,1.);vec3 a=vec3(.01,.05,.09),b=vec3(.0,.34,.36),c=vec3(.42,.80,.22),d=vec3(1.,1.,.72);return t<.4?mix(a,b,t/.4):t<.75?mix(b,c,(t-.4)/.35):mix(c,d,(t-.75)/.25);}
float sunT(vec3 p){float t=0.,ds=.014*uL,x=0.;for(int i=0;i<5;i++){x+=ds;vec4 b=base(p+uSun*x);t+=(smoothstep(.22,.62,b.r)+b.g*.35)*ds;ds*=1.75;}return t/uL;}
vec3 sunAt(float y){return mix(uSunC,uSunH,smoothstep(0.,1.,sqrt(clamp(y/26000.,0.,1.))));}
/* cumulus de beau temps ou stratus : couche mince traversée à part */
float cuD(vec3 p){float h=(alt(p)-uCu.y)/(uCu.z-uCu.y);if(h<0.||h>1.)return 0.;vec2 q=p.xz/1000.;float c=texture(uN,vec3(q*.031,.21)+uGr).z*.62+texture(uN,vec3(q*.012,.67)+uGr.yzx).w*.38;
 float e=texture(uN,vec3(q.x,h*.9,q.y)*.21+uGr.zxy).x,f=texture(uN,vec3(q.x,h*.9,q.y)*.67).y;float r=length(p.xz);float ex=max(uFireR*2.5+uL*1.3+4e3,min(length(uRo.xz)*1.35,4.6e4)),cl=smoothstep(ex*.5,ex,r);
 float d=(c-1.+uCu.x)*3.4-(1.-cl)*1.2-(1.-smoothstep(0.,.09,h))*.5-h*h*.85-(1.-e*.65-f*.35)*.95+.42;return clamp(d*3.,0.,1.);}
vec4 cumul(vec3 ro,vec3 rd,float dn,out float tc){tc=1e9;vec4 r=vec4(0,0,0,1);if(uCu.x<.01||uMode!=0)return r;float ha=alt(ro),t0,t1;
 float b=hitAlt(ro,rd,uCu.y),t=hitAlt(ro,rd,uCu.z);
 if(ha<uCu.y){t0=b;t1=t;}else if(ha>uCu.z){t0=t;t1=b<0.?t0+3e4:b;}else{t0=0.;t1=b>0.&&(t<0.||b<t)?b:t;}
 if(t0<0.||t1<=t0||t0>1.5e5)return r;t1=min(t1,t0+2.2e4);float ds=(t1-t0)/13.,x=t0+ds*dn;float mu=max(dot(rd,uSun),0.);float z=0.;
 for(int i=0;i<13;i++){vec3 p=ro+rd*x;float d=x<1800.?0.:cuD(p)*smoothstep(1800.,9000.,x);if(d>.01){float h=(alt(p)-uCu.y)/(uCu.z-uCu.y);float sh=cuD(p+uSun*220.)+cuD(p+uSun*560.)*.8;float al=1.-exp(-d*ds*.0065);
   vec3 q=vec3(0,uLfZ,0)-p;float d2=max(dot(q,q),uLfR*uLfR);
   vec3 li=uSunC*(.24+.9*exp(-sh*1.5))*(.62+1.1*pow(mu,9.)*exp(-sh))+uAmb*(.45+.5*h)+uLfC*uLf*uLfR*uLfR/d2*.55;r.rgb+=r.a*al*li*.86;z+=r.a*al*x;r.a*=1.-al;}x+=ds;}
 if(r.a<.998){tc=z/max(1.-r.a,1e-3);float f=exp(-od(rd,tc)*1.5)*smoothstep(1.5e5,5e4,tc);vec3 hz=sky(normalize(vec3(rd.x,.02+max(rd.y,0.),rd.z)))*.92;r.rgb=r.rgb*f+hz*(1.-f)*(1.-r.a);}return r;}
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
    s=smoothstep(.42,.62,s/14.);float vis=smoothstep(.03,.35,sp)*smoothstep(1.,.75,uv.x)*smoothstep(1.,.86,uv.y);col=col*(1.-.35*vis*(1.-s))+vec3(.75,.9,1.)*s*vis*.20;al=max(al,vis*(.25+.45*s));
    float iso=smoothstep(.03,.0,abs(fract(x*8.)-.5))*step(.05,x);col+=iso*.12;
    L=col*al*.9;T=1.-al;}}
   }zc=0.;return vec4(pow(L,vec3(1.6))/uExp,T);
 }
 float N=uSteps,ds=(t1-t0)/N,t=t0+ds*dn;
 float mu=dot(rd,uSun);float ph1=.75*(1.-.3)/pow(1.+.09-.6*mu,1.5)*.55+.35+.5*pow(max(mu,0.),6.);
 float sig=uEarly>.999?14./uFireR:(uMode==1?26.:uMode==3?20.:150.)/uL;
 for(int i=0;i<140;i++){if(t>t1||T<.015)break;vec3 p=ro+rd*t;
  if(uEarly<.999&&uMode!=3){vec3 pb=p;pb.xz-=der(p.y);vec2 ub=vec2(length(pb.xz)/(.6*uL),p.y/uL);vec4 b=texture(uA,ub);if(b.r<.05&&b.g<.03&&texture(uV,ub).b<.10){t+=ds*1.7;continue;}}
  S s=fld(p,true);float den=s.d+s.dust+s.cd;
  if(uMode==3){float x=s.ac*(.30+1.1*s.k)*(uEarly>.999?1.:smoothstep(-.10,.14,s.a-.10-(1.-s.k)*.62));float f=0.;if(uEarly<.999&&uRet>.0){ // retombées : grains qui sédimentent sous le nuage
    vec3 q=p;q.xz-=der(p.y)*1.15;float r=length(q.xz)/(uBr*.62);float st=texture(uN,vec3(q.x/uL*5.,p.y/uL*.55+uPhi*.4,q.z/uL*5.)+uGr).y;f=uRet*smoothstep(1.,.2,r)*smoothstep(uTop*.86,uTop*.55,p.y)*smoothstep(.40,.72,st)*.16;}
   x=max(x,f);if(x>.004){float al=1.-exp(-x*sig*ds*1.5);L+=T*al*rad(pow(x,.55)*1.05)*(.6+.9*x);zd+=T*al*t;T*=1.-al;}t+=ds;continue;}
  if(den>.004){float ext=den*sig,al=1.-exp(-ext*ds);vec3 li;
   if(uMode==1){float x=clamp(log(max(s.T,288.)/288.)/log(20.),0.,1.);x=mix(x,.03,s.cd/den);li=heat(pow(x,.6)*.95+.05)*(.55+.45*s.d)*1.1;}
   else{
    // couleur : vapeurs rousses (NO2, débris) puis condensation blanche ; poussière en bas
    float hot=smoothstep(330.,900.,s.T);float wh=clamp(p.y/uTop*1.1-.15,0.,1.);
    vec3 alb=mix(uAl,vec3(.70,.49,.36),clamp(hot*.8+(1.-wh)*.30,0.,1.));alb=mix(alb,uDc,s.dust/(den+1e-4));alb=mix(alb,vec3(.93),s.cd/(den+1e-4));
    li=vec3(0);
    if(uEarly<.999){float st=sunT(p);S q=fld(p+uSun*uL*.016,false);float loc=exp(-(q.d+q.dust+q.cd)*1.9);
     vec3 sun=sunAt(p.y)*ph1*(exp(-st*40.)*.84+exp(-st*7.)*.16)*mix(.35,1.,loc);
     float ao=mix(1.,.34,smoothstep(.25,.95,s.a))*(.45+.55*smoothstep(0.,1.,p.y/uTop));ao*=mix(.6,1.,loc);
     li=alb*(sun+uAmb*ao*.86);
     // la boule encore chaude éclaire les voiles de l'intérieur
     vec3 fq=vec3(0,uLfZ,0)-p;li+=alb*uLfC*uLf*min(1.,uLfR*uLfR/max(dot(fq,fq),1.))*(s.cd/den)*.30;
     float gap=pow(1.-s.k,1.6);vec3 g=vec3(1.,.30,.07)*s.g*s.g*7.+vec3(1.,.15,.025)*s.g*1.3;li*=mix(1.,.45,s.g);li+=g*uTk*(.12+1.5*gap)*(s.d/den);
     li*=mix(1.,.3,s.g*s.d/den);li+=emit(mix(s.T,uFireT,.8*s.g)*(.84+.42*gap))*(3.4+15.*gap)*(s.d/den);}
    else li+=emit(s.T);}
   L+=T*al*li;zd+=T*al*t;T*=1.-al;}
  t+=ds;}
 if(T<.999)zc=zd/max(1.-T,1e-3);
 if(uMode==0&&T<.999){float f=exp(-od(rd,zc));L=L*f+sky(normalize(vec3(rd.x,.02+max(rd.y,0.),rd.z)))*.92*(1.-f)*(1.-T);}
 if(uMode==1||uMode==3)L=pow(L,vec3(uMode==3?1.35:1.6))/uExp;return vec4(min(L,vec3(400.)),T<.02?0.:T);}
void main(){vec3 rd=ray(v);float dn=hash(gl_FragCoord.xy+uSeed*5.588238),z1=1e9,z2=1e9;vec4 m=uFireR>.02?champi(uRo,rd,dn,z1):vec4(0,0,0,1),c=cumul(uRo,rd,dn,z2);
 o=z2<z1?vec4(c.rgb+c.a*m.rgb,c.a*m.a):vec4(m.rgb+m.a*c.rgb,c.a*m.a);}`;

const TEMPORAL = HEAD + `uniform sampler2D uC,uH;uniform vec2 uRes;uniform vec3 uRo,uFw,uRt,uUp,pRo,pFw,pRt,pUp;uniform vec2 uTan,uShift,pTan;uniform float uKeep;
void main(){vec2 px=1./uRes;vec4 c=texture(uC,v),mn=c,mx=c,av=c;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){if(x==0&&y==0)continue;vec4 s=texture(uC,v+vec2(x,y)*px);mn=min(mn,s);mx=max(mx,s);av+=s;}av/=9.;
 vec2 n=(v*2.-1.+uShift)*uTan;vec3 rd=normalize(uFw+uRt*n.x+uUp*n.y);vec3 fh=normalize(vec3(uFw.x,0,uFw.z));float t=-dot(uRo,fh)/max(dot(rd,fh),.05);
 vec3 q=uRo+rd*t-pRo;float z=dot(q,pFw);vec2 h=(vec2(dot(q,pRt),dot(q,pUp))/z/pTan-uShift)*.5+.5;
 vec4 H=texture(uH,h);H=clamp(H,mix(mn,av,-.15),mix(mx,av,-.15));float k=uKeep*step(0.,h.x)*step(h.x,1.)*step(0.,h.y)*step(h.y,1.);
 o=mix(mix(c,av,.25),H,k);}`;

const SCENE = HEAD + COMMON + `
uniform sampler2D uHm,uCl,uWv,uA;uniform sampler3D uN;uniform float uHmax,uStars,uWil,uDust,uTime,uBs,uHz,uViol,uEcl,uTop,uExp,uFo,uGam,uFront,uHob;uniform vec3 uDc;uniform vec2 uCo,uVd;uniform vec4 uSh;
float hsh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float bas(vec2 p){return smoothstep(7e3*uBs,2.6e4*uBs,length(p));}
float px;// taille angulaire d'un pixel
vec3 rad(float t){t=clamp(t,0.,1.);vec3 a=vec3(.01,.05,.09),b=vec3(.0,.34,.36),c=vec3(.42,.80,.22),d=vec3(1.,1.,.72);return t<.4?mix(a,b,t/.4):t<.75?mix(b,c,(t-.4)/.35):mix(c,d,(t-.75)/.25);}
float hgt(vec2 p,float l){return textureLod(uHm,p/61000.,l).r*bas(p)*uHz;}
vec3 bri(vec3 p){vec3 q=vec3(0,uLfZ,0)-p;return uLfC*uLf*uLfR*uLfR/max(dot(q,q),uLfR*uLfR);}
float ombre(vec3 p){if(uEarly>.5)return 1.;float od=0.;for(int i=1;i<7;i++){vec3 q=p+uSun*uL*.10*float(i)*(.25/max(uSun.y,.25));float s=clamp(q.y/uTop,0.,1.2);q.xz-=uSh.xy*s+uSh.zw*s*s;vec4 a=texture(uA,vec2(length(q.xz)/(.6*uL),q.y/uL));od+=smoothstep(.2,.6,a.r);}return exp(-od*.9);}
// anneau soulevé par le front (poussière, embruns ou neige) et voile qui retombe derrière lui
float anneau(float fd){float x=(fd-uFront)/max(uFront*(fd>uFront?.018:.055),12.);return clamp(exp(-x*x)*uDust*.62+smoothstep(uFront,uFront*.72,fd)*smoothstep(0.,uFront*.8,fd)*uDust*.20,0.,.9);}
vec3 leve(vec3 c,vec3 p,float t){float fd=length(p.xz);float gr=.72+.56*texture(uN,vec3(p.xz/max(uFront,1.)*5.,uFront/9e3)).z;vec3 dc=uDc*1.15*(uSunC*(.25+.5*max(uSun.y,0.))+uAmb+bri(p)*.4);return mix(c,dc,clamp(anneau(fd)*gr,0.,.92));}
vec3 terre(vec3 p,vec3 rd,float t){
 float l=log2(max(t*px/max(abs(rd.y),.06)/119.,1.));float b=bas(p.xz),fd=length(p.xz);vec3 g=textureLod(uHm,p.xz/61000.,l).gba;vec3 n=normalize(vec3(g.x*b*uHz,1.,g.y*b*uHz));
 vec2 dn=vec2(0);float w=0.;float fp=t*px/sqrt(max(abs(rd.y),.02));
 for(int i=0;i<4;i++){float s=pow(5.3,float(i))*52.,ll=log2(max(fp*512./(s*3.1),1.));float k=smoothstep(7.,3.,ll);if(k<=0.)continue;vec4 q=textureLod(uHm,p.xz/s/3.1+float(i)*.37,ll);dn+=q.gb*k*.55;w+=(q.r/2600.-.32)*k*(i==3?1.2:.9);}
 vec3 alb;
 if(uSurf==2){n=normalize(n+vec3(dn.x,0,dn.y)*mix(.12,.75,b));float ro=smoothstep(.80,.60,n.y+w*.16);alb=mix(vec3(.80,.84,.90)*(.93+.14*w),vec3(.135,.125,.13)*clamp(1.+w*1.1,.35,1.9),ro*b);
  // banquise : plaques et chenaux
  float f=textureLod(uN,vec3(p.xz/9000.,.4),log2(max(fp*96./9000.,1.))).x;alb=mix(alb,vec3(.34,.47,.58),(1.-b)*smoothstep(.045,.0,abs(f-.46))*.7);}
 else{n=normalize(n+vec3(dn.x,0,dn.y)*mix(.42,.9,b));alb=mix(vec3(.30,.215,.145),vec3(.43,.33,.235),clamp(.5+w*1.1,0.,1.));alb=mix(alb,vec3(.26,.20,.17),b*.55);}
 // sol vitrifié et noirci sous la boule de feu ; neige soufflée et fondue
 float ch=(1.-smoothstep(.5,2.6,fd/uLfR))*step(uHob,uLfR*1.6);if(uT>.01)alb*=1.-.6*ch;
 float sh=ombre(p);vec3 c=alb*(uSunC*max(dot(n,uSun),0.)*sh+uAmb*(.55+.45*n.y));vec3 q=normalize(vec3(0,uLfZ,0)-p);c+=alb*bri(p)*max(dot(n,q),.06);
 return leve(c,p,t);}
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
 vec3 body=mix(mix(vec3(.004,.022,.050),vec3(.012,.125,.150),lag),vec3(.10,.40,.37),plat);float pat=textureLod(uN,vec3(p.xz/3400.,.1),log2(max(fp*96./3400.,1.))).x;body*=1.+(pat-.5)*.8*max(lag,plat);
 float sh=ombre(p);vec3 E=uSunC*max(uSun.y,.02)*sh+uAmb*.8+bri(p)*.35;vec3 c=body*E;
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
 if(e>0.){float am=uSurf==1?.30:.42;vec2 q=rd.xz/(e+.10)*.05;float c=texture(uN,vec3(q*vec2(1.6,5.),.15)).z*.6+texture(uN,vec3(q*vec2(5.,13.),.6)).w*.4;c=smoothstep(.50,.78,c)*smoothstep(.0,.16,e);col=mix(col,(mix(uSunC,uSunH,.35)*.42*(.6+.9*pow(max(m,0.),4.))+uAmb*.8)+uLfC*uLf*uLfR*uLfR/3e8,c*am);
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
 if(t<far)for(int i=0;i<150;i++){vec3 p=ro+rd*t;float st=t*(.0115+.00018*float(i))+36.;float lo=log2(max(st/140.,1.)),h=alt(p)-hgt(p.xz,lo);
  if(h<0.){float a=pt,b=t;for(int k=0;k<7;k++){float m=(a+b)*.5;vec3 r=ro+rd*m;if(alt(r)<hgt(r.xz,log2(max(st/140.,1.))))b=m;else a=m;}t=b;hit=true;break;}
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
 bool out_=dot(cc-ro,cc-ro)>R*R;float dist;vec3 col=back(ro,r2,dist);
 col*=1.-.42*rim*step(0.,dot(cc-ro,rd));col+=rim*rim*(uAmb*.10+uLfC*uLf*uLfR*uLfR/max(R*R,1.)*.05);
 // nuage de condensation (Wilson) dans la phase de détente
 vec4 wb=vec4(0),wf=vec4(0);
 if(uWil>.001&&out_){vec3 oc=cc-ro;float b=dot(oc,rd),h=sqrt(max(dot(oc,oc)-b*b,0.)),Ro=R*.86;if(h<Ro){float q=sqrt(Ro*Ro-h*h);for(int k=0;k<2;k++){float t=k==0?b-q:b+q;if(t<0.||t>dist)continue;vec3 p=ro+rd*t-cc;vec3 n=p/Ro;float y=p.y+cc.y;float lay=smoothstep(.0,.08,y/Ro)*(.30+.70*smoothstep(.35,.62,texture(uN,vec3(y/3000.,.2,.7)).z))*smoothstep(1.02,.55,y/Ro)*exp(-y/9000.);float ns=texture(uN,n*.9+.2).x*.6+texture(uN,n*2.6).y*.4;float ch=min(2.6,1./max(abs(dot(n,rd)),.2));float a=1.-exp(-uWil*lay*ch*smoothstep(.22,.62,ns)*1.1);vec3 c=uSunC*(.25+.5*max(dot(n,uSun),0.))+uAmb*.9+uLfC*uLf*uLfR*uLfR/(R*R)*.35;vec4 w=vec4(c,a);if(k==0){w.a*=.38;wf=w;}else wb=w;}}}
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
 if(uSpk>.0005){vec2 u=floor(gl_FragCoord.xy/max(1.,uRes.y/900.));float z=h(u+uSeed*13.7);if(z>1.-uSpk*.016)c+=vec3(.75,.8,1.)*(.25+.65*h(u+3.1));vec2 u2=floor(gl_FragCoord.xy/vec2(9.,2.));if(h(u2+uSeed*3.3)>1.-uSpk*.0016)c+=.35;}
 o=vec4(c,1.);}`;
