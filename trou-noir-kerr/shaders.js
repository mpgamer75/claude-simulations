'use strict';
const VS = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const HEAD = `#version 300 es
precision highp float;in vec2 v;out vec4 o;
#define PI 3.14159265359
float h1(vec3 p){uvec3 q=uvec3(ivec3(floor(p)))*uvec3(1597334673U,3812015801U,2798796415U);uint n=(q.x^q.y^q.z)*1597334673U;return float(n)/4294967295.;}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*vn(p);p=p*2.03+17.3;a*=.5;}return s;}
`;
/* Voie lactée, projection équirectangulaire calculée une fois */
const GALAXY = HEAD + `void main(){float ph=v.x*2.*PI,u=v.y*2.-1.,s=sqrt(1.-u*u);vec3 d=vec3(cos(ph)*s,sin(ph)*s,u);
 vec3 n=normalize(vec3(.42,.30,.86)),c=normalize(cross(n,vec3(.2,1.,.1)));float b=dot(d,n),l=dot(d,c);
 float w=fb(d*3.1+4.);float band=exp(-pow(b*(4.4-1.6*l)+(w-.5)*.55,2.)*2.2);float core=exp(-pow(b*3.,2.)-pow(acos(clamp(l,-1.,1.))*1.05,2.));
 float dust=smoothstep(.40,.66,fb(d*5.2+9.+w*1.6))*exp(-pow(b*8.+(w-.5)*1.7,2.));float cl=fb(d*9.+2.);
 vec3 col=mix(vec3(.30,.40,.62),vec3(.95,.78,.58),clamp(core*1.4+cl*.35,0.,1.))*(band*(.25+1.1*cl*cl)+core*1.5)*(1.-.86*dust);
 float neb=smoothstep(.58,.82,fb(d*4.+30.))*band;col+=vec3(.55,.13,.24)*neb*.32;o=vec4(col*.115+vec3(.0012,.0016,.0028),1.);}`;
/* bruit répétable pour le disque */
const DTEX = HEAD + `float pn(vec2 p,vec2 f){vec2 i=floor(p),w=fract(p);w=w*w*(3.-2.*w);vec2 j=mod(i+1.,f);i=mod(i,f);return mix(mix(h1(vec3(i,f.x)),h1(vec3(j.x,i.y,f.x)),w.x),mix(h1(vec3(i.x,j.y,f.x)),h1(vec3(j,f.x)),w.x),w.y);}
void main(){float a=0.,b=0.,k=.5;vec2 f=vec2(4.,6.);for(int i=0;i<7;i++){a+=k*pn(v*f,f);b+=k*pn((v+.37)*f*vec2(1.,3.),f*vec2(1.,3.));f*=2.;k*=.56;}o=vec4(a,b,pn(v*vec2(8.,96.),vec2(8.,96.))*.6+pn(v*vec2(16.,256.),vec2(16.,256.))*.4,1.);}`;

const TRACE = HEAD + `
uniform float uA,uR0,uTh,uPh,uT,uHor,uIsco,uOut,uTin,uDop,uH,uGain,uAl,uSpot,uYaw,uPitch,uPix;uniform vec2 uTan,uShift,uJit,uRes;uniform int uMode,uN,uDisk;uniform sampler2D uGal,uDt,uBB;
vec3 bb(float T){return texture(uBB,vec2(log(clamp(T,800.,40000.)/800.)/log(50.),.5)).rgb;}
vec3 stars(vec3 d,float px){vec3 c=vec3(0);for(int k=0;k<3;k++){float S=k==0?46.:k==1?105.:230.;vec3 s=d*S,i=floor(s);float h=h1(i+float(k)*91.);float th=k==0?.968:k==1?.980:.984;if(h<th)continue;
  vec3 e=i+.5+(vec3(h1(i+3.7),h1(i+15.1),h1(i+29.3))-.5)*.62;float dd=length(cross(normalize(e),d));float sg=max(px*.75,.00042);float m=pow(h1(i+7.),6.)*22.+.35;float T=3200.+pow(h1(i+51.),2.)*16000.;
  c+=bb(T)*m*exp(-dd*dd/(sg*sg))*min(1.,pow(.00085/sg,2.))*(k==0?1.:k==1?.4:.17);}return c;}
float dn(vec2 q){return texture(uDt,q).r;}
// émission du disque : profil de Shakura-Sunyaev, décalage spectral exact des orbites circulaires de Kerr
vec4 disk(float r,float ph,float L,float Er,out float g){
 float rs=sqrt(r),Om=1./(r*rs+uA);float D=max(1.-3./r+2.*uA/(r*rs),1e-4);float ut=(1.+uA/(r*rs))/sqrt(D);g=1./(ut*(1.-Om*L))/Er;
 float x=uIsco/r,f=max(x*x*x*(1.-sqrt(x)),0.)/.0567;float T=uTin*pow(f,.25);float gd=mix(1.,g,uDop);
 // turbulence cisaillée par la rotation différentielle : deux phases fondues
 float P=46.,t1=mod(uT,P),t2=mod(uT+P*.5,P),w=1.-abs(2.*t1/P-1.);float lr=log(r)*1.35;
 vec2 qa=vec2(0.),n=vec2(0.);for(int k=0;k<2;k++){float tt=k==0?t1:t2;float p=(ph-Om*(tt-P*.5)*1.)/(2.*PI);vec2 q=vec2(p*1.,lr);float wr=dn(q*vec2(2.,1.)+.3);
  float a=texture(uDt,q*vec2(3.,2.4)+vec2(0.,wr*.10+float(k)*.41)).r;float b=texture(uDt,q*vec2(2.,1.6)+vec2(wr*.03,float(k)*.27)).b;float c=texture(uDt,q*vec2(9.,7.)+wr*.12).g;float z=k==0?w:1.-w;n+=vec2(a*.62+c*.38,b)*z;}
 float cg=1./max(length(vec2(w,1.-w)),.7);float tx=clamp((n.x-.5)*cg*2.1+.5,0.,1.),ri=clamp((n.y-.5)*cg*1.5+.5,0.,1.);
 float den=mix(.35,1.,tx)*(.45+.75*ri);float ed=smoothstep(uIsco,uIsco*1.10,r)*(1.-smoothstep(uOut*.55,uOut,r));
 float I=f*pow(gd,4.);I*=.16+2.1*pow(den,2.4);
 // point chaud en orbite
 float rh=uIsco*1.55+.6,Oh=1./(pow(rh,1.5)+uA),dp=mod(ph-Oh*uT+PI,2.*PI)-PI;float sp=exp(-pow((r-rh)/(rh*.10),2.)-pow(dp/(dp<0.?.55:.10),2.))*uSpot;I+=sp*3.4*pow(gd,4.);
 float al=clamp(ed*(.30+1.05*den)*smoothstep(uOut,uOut*.35,r)+ed*.10,0.,.985);return vec4(bb(T*gd*(1.+sp*.35))*I*uGain,al);}
vec3 gridc(vec3 d,float px){float th=acos(clamp(d.z,-1.,1.)),ph=atan(d.y,d.x);vec2 q=vec2(ph,th)*12./PI;vec2 f=abs(fract(q)-.5);float w=clamp(px*14.,.012,.3);float ln=max(smoothstep(.5-w*2.2,.5-w,f.x),smoothstep(.5-w*2.2,.5-w,f.y));float ck=mod(floor(q.x)+floor(q.y),2.);
 vec3 c=d.x<0.?(d.z>0.?vec3(.98,.55,.40):vec3(.93,.78,.42)):(d.z>0.?vec3(.45,.70,.98):vec3(.42,.80,.68));return c*(.16+.30*ck)+ln*.45*c;}
void main(){
 vec2 n=((v+uJit/uRes)*2.-1.+uShift)*uTan;vec3 d=normalize(vec3(n.x,n.y,1.)); // x: +phi, y: -theta, z: vers le trou
 {float c=cos(uPitch),s=sin(uPitch);d=vec3(d.x,c*d.y+s*d.z,-s*d.y+c*d.z);c=cos(uYaw);s=sin(uYaw);d=vec3(c*d.x+s*d.z,d.y,-s*d.x+c*d.z);}
 float a=uA,r=uR0,st=sin(uTh),ct=cos(uTh),De=r*r-2.*r+a*a,Si=r*r+a*a*ct*ct,AA=(r*r+a*a)*(r*r+a*a)-a*a*De*st*st;
 // tétrade de l'observateur à moment angulaire nul (ZAMO) ; photon physique : -d
 float nr=d.z,nth=d.y,nph=-d.x;float Np=sqrt(AA/Si)*st,om=2.*a*r/AA,E=sqrt(Si*De/AA)+om*Np*nph;
 float L=Np*nph/E,pt=sqrt(Si)*nth/E,Q=pt*pt+ct*ct*(L*L/(st*st)-a*a);float K=Q+(L-a)*(L-a),P=a*a-a*L;
 float w=1./r,dw=w*w*sqrt(Si*De)*nr/E,u=ct,du=st*pt,ph=uPh; // remontée du temps : signes inversés
 float c1=2.*P-K,c2=3.*K,c3=2.*(P*P-a*a*K),b1=a*a-Q-L*L,b3=-2.*a*a,wh=1./uHor;
 float hs=uH/sqrt(max(Q+L*L,0.)+a*a+5.);vec3 col=vec3(0);float T=1.;int ord=0;bool cap=false,esc=false;float gz=0.;float lam=0.;
 #define FW(x) ((x)*(c1+(x)*(c2+(x)*c3)))
 #define FU(x) ((x)*(b1+b3*(x)*(x)))
 #define FP(x) (a*(1.+P*(x)*(x))/max(1.-2.*(x)+a*a*(x)*(x),1e-4)-a)
 for(int i=0;i<uN;i++){
  float h=hs;
  float k1=dw,l1=FW(w),m1=du,q1=FU(u);float w2=w+.5*h*k1,u2=u+.5*h*m1;float k2=dw+.5*h*l1,l2=FW(w2),m2=du+.5*h*q1,q2=FU(u2);
  float w3=w+.5*h*k2,u3=u+.5*h*m2;float k3=dw+.5*h*l2,l3=FW(w3),m3=du+.5*h*q2,q3=FU(u3);float w4=w+h*k3,u4=u+h*m3;float k4=dw+h*l3,l4=FW(w4),m4=du+h*q3,q4=FU(u4);
  float wn=w+h/6.*(k1+2.*k2+2.*k3+k4),un=u+h/6.*(m1+2.*m2+2.*m3+m4);float dwn=dw+h/6.*(l1+2.*l2+2.*l3+l4),dun=du+h/6.*(q1+2.*q2+2.*q3+q4);
  un=clamp(un,-1.,1.);
  // partie polaire de phi : rotation exacte sur un grand cercle, régulière même au passage du pôle
  float om2=sqrt(max(Q+L*L+a*a*u*u,1e-8)),sc=sin(om2*h)/om2;float pn=ph-h/6.*(FP(w)+4.*FP(w3)+FP(min(wn,wh*.999)))+atan(-L*sc,(1.-u*u)*cos(om2*h)-u*du*sc);
  if(u*un<0.&&wn>0.){float f=u/(u-un);for(int k=0;k<2;k++){float f2=f*f,f3=f2*f;float y=(2.*f3-3.*f2+1.)*u+(f3-2.*f2+f)*h*du+(3.*f2-2.*f3)*un+(f3-f2)*h*dun;f=clamp(f-y/(h*mix(du,dun,f)+1e-7*sign(du)),0.,1.);}
   float f2=f*f,f3=f2*f;float wc=(2.*f3-3.*f2+1.)*w+(f3-2.*f2+f)*h*dw+(3.*f2-2.*f3)*wn+(f3-f2)*h*dwn;float rc=1./wc;
   if(uDisk==1&&rc>uIsco&&rc<uOut){float g;vec4 k=disk(rc,mix(ph,pn,f),L,E,g);
     if(uMode==1){float x=clamp((g-.35)/1.3,0.,1.);vec3 cg=g<1.?mix(vec3(.42,.02,.05),vec3(1.,.93,.86),smoothstep(.25,1.,g)):mix(vec3(1.,.93,.86),vec3(.10,.30,1.),smoothstep(1.,1.6,g));float iso=smoothstep(.06,.0,abs(fract(g*10.+.5)-.5));k=vec4(cg*(.75-.45*iso),1.*smoothstep(uOut,uOut*.97,rc));}
     if(uMode==3){vec3 q=ord==0?vec3(.98,.62,.36):ord==1?vec3(.36,.72,1.):vec3(.95,.35,.75);float gr=.72+.28*step(.5,fract(log(rc)*4.))*1.;k=vec4(q*gr,smoothstep(uOut,uOut*.97,rc));}
     col+=T*k.a*k.rgb;T*=1.-k.a;}
   ord++;if(T<.01)break;}
  if(wn>=wh*.995){cap=true;break;}
  if(wn<=0.){float f=w/(w-wn);u=mix(u,un,f);ph=mix(ph,pn,f);esc=true;break;}
  w=wn;dw=dwn;u=un;du=dun;ph=pn;}
 if(!esc&&!cap&&dw<0.&&w<.2)esc=true;
 float s=sqrt(max(1.-u*u,0.));vec3 D=vec3(cos(ph)*s,sin(ph)*s,u);float px=clamp(max(length(dFdx(D)),length(dFdy(D))),uPix*.3,.05);
 if(esc&&!cap&&T>.004){vec3 bg;if(uMode==2)bg=gridc(D,px);else{vec2 uv=vec2(fract(atan(D.y,D.x)/(2.*PI)),D.z*.5+.5);bg=textureLod(uGal,uv,clamp(log2(px*160.),0.,5.)).rgb+stars(D,px)*.6;float g=min(1./E,2.);bg*=min(g*g*g,4.)*pow(uAl,1.6)*(uMode==0?1.:.25);}col+=T*bg;}
 o=vec4(min(col,vec3(200.)),1.);}`;
const TAA = HEAD + `uniform sampler2D uC,uP;uniform vec2 uRes;uniform float uKeep;void main(){vec2 p=1./uRes;vec3 c=texture(uC,v).rgb,mn=c,mx=c;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec3 s=texture(uC,v+vec2(x,y)*p).rgb;mn=min(mn,s);mx=max(mx,s);}vec3 h=clamp(texture(uP,v).rgb,mn,mx);c=c/(1.+c);h=h/(1.+h);vec3 r=mix(c,h,uKeep);o=vec4(r/max(1.-r,1e-4),1.);}`;
const DOWN = HEAD + `uniform sampler2D uC;uniform vec2 uPx;void main(){vec3 s=texture(uC,v).rgb*4.;s+=texture(uC,v+uPx*vec2(1,1)).rgb+texture(uC,v+uPx*vec2(-1,1)).rgb+texture(uC,v+uPx*vec2(1,-1)).rgb+texture(uC,v+uPx*vec2(-1,-1)).rgb;o=vec4(s/8.,1.);}`;
const UPS = HEAD + `uniform sampler2D uC,uB;uniform vec2 uPx;uniform float uK;void main(){vec3 s=vec3(0);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)s+=texture(uB,v+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(texture(uC,v).rgb+s/16.*uK,1.);}`;
const FINAL = HEAD + `uniform sampler2D uC,uB;uniform float uExp,uBloom,uSeed;uniform vec2 uRes;
vec3 aces(vec3 x){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 q=v-.5;vec2 p=1./uRes;vec3 c=texture(uC,v).rgb;vec3 bl=(texture(uC,v+vec2(p.x,0)).rgb+texture(uC,v-vec2(p.x,0)).rgb+texture(uC,v+vec2(0,p.y)).rgb+texture(uC,v-vec2(0,p.y)).rgb)*.25;c=max(c+(c-bl)*.22*exp(-c),0.);c+=texture(uB,v).rgb*uBloom;c*=uExp*(1.-.45*dot(q,q));c=pow(aces(c),vec3(1./2.2));c+=(h(gl_FragCoord.xy+uSeed)-.5)*.018;o=vec4(c,1.);}`;
