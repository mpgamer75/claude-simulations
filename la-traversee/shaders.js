'use strict';
/* La Traversée — WebGL2 brut. Unité : le rayon de la gorge ouverte (~900 m). */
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
const TRACE = HEAD + Ciel.GLSL + `
uniform sampler3D uN;uniform sampler2D uAn;uniform int uPal,uPas;uniform ivec4 uLim; // bornes de boucle : fournies par la page, Direct3D ne peut donc pas dérouler les boucles (sinon plus d'une minute de compilation)
uniform mat3 uCi;uniform vec3 uCn,uF,uR,uU,uSa,uSb;uniform vec2 uTan,uRes,uJit;uniform float uL0,uB,uZs,uOpen,uChg,uSpin,uRs,uRk,uShk,uCore,uVeil,uEng,uBeam,uT,uSteps,uSeed,uGrid,uPix,uLoin;
const vec3 CA=vec3(1.,.93,.84),CB=vec3(1.,.42,.17);
float nz(vec3 p){return texture(uN,p).b;}float nd(vec3 p){return texture(uN,p).a;}
/* ---------- le vaisseau : une vrille de lames autour d'une épine ---------- */
float gId;float gSeam;
float ship(vec3 q){float az=abs(q.z);float bd=length(vec3(q.xy,max(az-1.9,0.)))-.74;gId=0.;gSeam=0.;if(bd>.30)return bd-.06;
 float rho=length(q.xy);
 // épine, renflements, tuyère
 float z=q.z;float rs=.052+.034*exp(-pow((z-.2)/.9,2.))+.030*exp(-pow((z+1.18)/.12,2.))+.055*smoothstep(1.72,2.15,z)+.010*smoothstep(.35,.5,abs(fract(z*4.)-.5));
 float d=max(rho-rs,abs(z-.42)-1.75)*.80;float inn=max(rho-.075,1.98-z);d=max(d,-inn);
 // lames
 float sw=mix(2.6,.42,uOpen),lp=1./sqrt(1.+sw*sw);float dz=.118;float zz=z+1.02-sw*rho+sw*.05;float k0=clamp(floor(zz/dz+.5),0.,23.);
 for(int j=-1;j<2;j++){float k=k0+float(j);if(k<0.||k>23.)continue;float e=k/23.;float R=mix(.15,.60,uOpen)*(.40+.60*pow(sin(PI*(e*.86+.10)),.8));vec2 p=rot(k*.47+uSpin*(1.-.4*e))*q.xy;float x=abs(p.x);float w=.092*(1.-.62*x/R)+.006;float y=p.y-.10*x*x/R;float th=.0125*(1.-.55*x/R);float zc=abs(zz-k*dz);float e2=max(max(abs(y)-w,x-R),zc-th);if(e2*lp<d){d=e2*lp;gId=1.;gSeam=max(smoothstep(.012,.0,abs(abs(y)-w*.55)),smoothstep(.10,.055,x))*step(.03,x);}}
 // mâchoires avant
 float t=(-1.18-z)/1.30;if(t>-.15){float tt=clamp(t,0.,1.);float cx=.035+.175*sin(PI*pow(tt,.72)*.86);vec2 m=vec2(abs(q.x)-cx,q.y*(1.+1.2*tt));float ra=.050*(1.-tt)+.006;float p=max(length(m)-ra,(t-1.)*1.30);p*=.62;if(p<d){d=p;gId=2.;gSeam=smoothstep(.012,.002,abs(q.y))*step(abs(q.x),cx);}}
 return d;}
vec3 shN(vec3 q,float e){vec2 k=vec2(1.,-1.);return normalize(k.xyy*ship(q+k.xyy*e)+k.yyx*ship(q+k.yyx*e)+k.yxy*ship(q+k.yxy*e)+k.xxx*ship(q+k.xxx*e));}
float shd(vec3 q,vec3 l){float t=.02,s=1.;for(int i=0;i<uLim.z;i++){float d=ship(q+l*t);s=min(s,sat(.5+14.*d/t));t+=clamp(d,.014,.16);if(s<.01||t>1.6)break;}return s*s*(3.-2.*s);}
/* ---------- les deux ciels ---------- */
vec3 stars(vec3 d,float px,vec3 hot){vec3 c=vec3(0);for(int k=0;k<3;k++){float S=k==0?52.:k==1?120.:250.;vec3 s=d*S,i=floor(s);float h=h21(i.xy+i.z*37.7);if(h<(k==0?.972:.982))continue;vec3 e=i+.5+(vec3(h21(i.yz),h21(i.zx+7.),h21(i.xy+13.))-.5)*.6;float dd=length(cross(normalize(e),d)),sg=max(px*.62,.00034);float m=pow(h21(i.xz+3.),8.)*34.+.5;c+=mix(vec3(.62,.78,1.),hot,h21(i.yx+9.))*m*exp(-dd*dd/(sg*sg))*min(1.,6e-7/(sg*sg))*(k==0?1.:k==1?.5:.22);}return c;}
const float RY=-2.55,PR=58.;const vec3 PC=vec3(-34.,RY,-118.);const float AR=71.5,AL=66.; // planète, plan des anneaux, rayon intérieur et largeur
uvec3 hu(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 h3(ivec3 p){return vec3(hu(uvec3(p+ivec3(32768)))>>8u)/16777216.;}
float hg(float c,float g){return (1.-g*g)/pow(1.+g*g-2.*g*c,1.5);}
vec4 profil(float r,float fp){float x=(r-AR)/AL;return x<=0.||x>=1.?vec4(0):textureLod(uAn,vec2(x,.5),log2(max(fp*4096./AL,1.)));}
float ombreP(vec3 p){vec3 oc=p-PC;float b=dot(oc,uSa);return b<0.?smoothstep(PR-.5,PR+2.,length(oc-uSa*b)):1.;}
/* ombre du vaisseau sur la glace */
float ombreV(vec3 p){vec3 q=vec3(p.xy,p.z-uZs);float t=-dot(q.xy,uSa.xy)/dot(uSa.xy,uSa.xy);if(t<0.)return 1.;vec3 m=q+uSa*t;if(length(m.xy)>.8||abs(m.z)>3.)return 1.;float s=1.,x=max(t-.9,0.);for(int i=0;i<uLim.w;i++){float d=ship(q+uSa*x);s=min(s,.5+d/(x*.022+.01));x+=clamp(d*.9,.014,.16);if(s<0.||x>t+.9)break;}return smoothstep(0.,1.,s);}
/* blocs de glace : une grille par taille (k0 à k1), un bloc par case, dans l'épaisseur de l'anneau. Chaque bloc est un polyèdre convexe taillé par des plans tirés au sort */
float blocs(vec3 ro,vec3 rd,float ta,float te,int k0,int k1,int nb,out vec3 nn,out vec3 inf){nn=vec3(0,1,0);inf=vec3(0);float tb=te;bool ok=false;float iy=1./(abs(rd.y)<1e-5?1e-5:rd.y);
 for(int e=k0;e<k1;e++){float s=e==0?.95:e==1?.36:e==2?.13:.045,H=.5*s,a=(RY-H-ro.y)*iy,b=(RY+H-ro.y)*iy,t0=max(min(a,b),ta),t1=min(max(a,b),tb);if(t1<=t0)continue;
  mat2 M=rot(.4+1.234*float(e));vec2 o2=M*ro.xz/s,d=M*rd.xz/s,p=o2+d*t0,c=floor(p),st=vec2(d.x<0.?-1.:1.,d.y<0.?-1.:1.),iv=1./max(abs(d),1e-6),nx=(st*(c-p)+max(st,0.))*iv;
  for(int i=0;i<nb;i++){ivec3 ic=ivec3(ivec2(c),e+1);vec3 h=h3(ic);float R=(.12+.32*h.z*h.z)*s;vec2 ce=(c+.5+(h.xy-.5)*(1.-2.*R/s))*s*M;float pl=profil(length(ce-PC.xz),s).r;
   if(fract(h.z*37.7)<1.-exp(-pl*pl*(e==0?2.6:e==1?4.5:7.5))){vec3 C=vec3(ce.x,RY+(fract(h.x*91.3)-.5)*(s-2.*R),ce.y),oc=ro-C;float B=dot(oc,rd),D=B*B-dot(oc,oc)+R*R;
    if(D>0.){float q=sqrt(D),tn=-B-q,tf=-B+q;vec3 N=(oc+rd*tn)/R;for(int k=0;k<uLim.x;k++){vec3 m=normalize(h3(ivec3(ic.xy,ic.z*31+k+7))-.5);float w=R*(.54+.32*fract(h.y*(7.3+float(k)*3.1))),dn=dot(m,rd),tk=(w-dot(m,oc))/dn;if(dn<0.){if(tk>tn){tn=tk;N=m;}}else tf=min(tf,tk);}if(tn<tf&&tn>ta&&tn<tb){tb=tn;nn=N;inf=vec3(R,h.y,fract(h.x*17.));ok=true;break;}}}
   float m=min(nx.x,nx.y);if(t0+m>t1)break;if(nx.x<nx.y){nx.x+=iv.x;c.x+=st.x;}else{nx.y+=iv.y;c.y+=st.y;}}}
 return ok?tb:1e9;}
float gorgeE(vec3 p){float d2=dot(p,p);return 1./(1.+d2*.10);}
const float EA=1.18; // éclairement par le soleil blanc
/* nappe des grains trop petits pour être vus un à un : diffusion simple dans une couche plane, vue du côté éclairé ou du côté sombre */
float col1(float y){y/=.16;return y<0.?.5*exp(y):1.-.5*exp(-y);}
vec4 nappe(vec3 p,vec3 rd,float t,float k,float sh){vec2 q=p.xz-PC.xz;float r=length(q),mu=max(abs(rd.y),.010),c=dot(rd,uSa),m0=uSa.y;vec2 ev=normalize(rd.xz+1e-6);float fp=uPix*t*mix(1.,min(1./mu,60.),abs(dot(q/r,ev)));vec4 a=profil(r,fp);float ta=a.r*a.r*3.6*k;if(ta<.0015)return vec4(0);
 // amas de grains étirés par le mouvement képlérien
 vec2 er=q/r,et=vec2(-er.y,er.x);vec2 w=vec2(dot(p.xz,er),dot(p.xz,et));float fi=smoothstep(.9,.05,uPix*t/mu);ta*=1.+fi*((nd(vec3(w.x*.9,w.y*.16+w.x*.10,.3))-.5)*1.5+(nd(vec3(w.x*3.7,w.y*.9+w.x*.5,.7))-.5)*1.3)*smoothstep(80.,16.,t);ta=max(ta,.001);
 float Tv=exp(-ta/mu),I=rd.y<0.?m0/(mu+m0)*(1.-exp(-ta*(1./mu+1./m0))):abs(mu-m0)<.012?ta/mu*Tv:m0/(mu-m0)*(Tv-exp(-ta/m0));
 float ph=mix(.80*hg(c,-.30)+.22*hg(c,.35),1.35*hg(c,.72)*.8+.25,a.b);vec3 al=mix(vec3(.68,.54,.41),vec3(.90,.85,.79),a.g);vec3 o=al*CA*EA*.40*ph*I*(1.+.45*(1.-exp(-ta)))*sh;o+=al*vec3(.10,.22,.26)*.13*(1.-Tv);
 o+=al*(1.-Tv)*gorgeE(p)*(vec3(1.,.42,.18)*uB*uB*.40+vec3(.6,.8,1.)*(uCore*.5+uShk*4.));float wv=length(p)-uRs;o+=al*(1.-Tv)*vec3(.7,.9,1.)*exp(-wv*wv*6./(1.+uRs*.4))*uShk*4.;return vec4(o,1.-Tv);}
/* matière d'un bloc : glace sale ou claire, facettes, givre sur le dessus, lumière qui traverse les arêtes */
vec3 glace(vec3 p,vec3 N,vec3 rd,vec3 inf,float t,float sh){float R=inf.x;vec3 q=p/R;float n1=nd(q*.55+inf.y*7.),n2=nd(q*1.9+inf.z*5.);float dt=smoothstep(.10,.02,uPix*t/R);vec3 g=vec3(nd(q*1.1+inf.y),nd(q*1.1+inf.y+.31),nd(q*1.1+inf.y+.63))-.5,g2=vec3(nd(q*3.7),nd(q*3.7+.31),nd(q*3.7+.63))-.5;N=normalize(N+(g*.75+g2*.50)*dt);
 vec3 al=mix(vec3(.50,.39,.30),vec3(.90,.88,.85),smoothstep(.12,.80,inf.y*.7+n1*.5));al*=.62+.70*n2;al=mix(al,vec3(.93),smoothstep(.55,.95,N.y)*.25);float nl=dot(N,uSa);
 float vn=smoothstep(.030,.004,abs(n1-.5+(n2-.5)*.22))*dt;al=mix(al,al*vec3(.55,.66,.74),vn*.55);
 float ao=.22+.78*sat((p.y-RY)/(.9*max(R*2.,.12))+.55);vec3 vp=normalize(PC-p);
 vec3 c=al*CA*EA*sat(nl)*sh;c+=al*vec3(.62,.86,1.)*.22*pow(sat(dot(rd,uSa)*.5+.5),4.)*sh*(.4+n1);c+=vec3(.16,.34,.42)*(.30+.7*vn)*al*sat(.35-nl)*sat(.4+.6*dot(uSa,normalize(p-(p-N*R)+uSa*.4)))*.34*sh;{float g3=nd(q*13.7+inf.y);c+=CA*smoothstep(.80,.93,g3)*smoothstep(.012,.002,uPix*t/R)*sat(nl)*sh*1.6;}c+=al*(vec3(.09,.20,.24)*(.5+.5*dot(N,vp))*.42+vec3(.16,.13,.10)*(.5-.5*N.y)*.42+vec3(.010,.013,.018))*ao;
 vec3 h=normalize(uSa-rd);float f=.04+.96*pow(1.-sat(dot(h,-rd)),5.);c+=CA*pow(sat(dot(N,h)),70.)*(.5+4.*f)*sh*1.4*step(0.,nl);
 vec3 lg=normalize(-p);c+=al*gorgeE(p)*(.25+.75*sat(dot(N,lg)))*(vec3(1.,.42,.18)*uB*uB*1.1+vec3(.6,.8,1.)*(uCore*1.2+uShk*8.));float wv=length(p)-uRs;c+=al*vec3(.7,.9,1.)*exp(-wv*wv*6./(1.+uRs*.4))*uShk*6.;return c;}
/* anneau rencontré par une droite partie de ro : tl = distance déjà parcourue avant ro, tp = plan moyen (négatif : jamais atteint), te = fin. zt reçoit la distance du bloc touché */
vec4 anneau(vec3 ro,vec3 rd,float tl,float tp,float te,inout float zt){float t=tl+max(tp,0.),lim=uPal>1?34.:uPal>0?24.:15.;bool prs=tp>=0.;float tb=1e9,ob=1.;vec3 N=vec3(0,1,0),I=vec3(0);
 if(t<lim*1.6){int k1=t<lim*.26&&uPal>1?4:t<lim*.7&&uPal>0?3:2;vec3 o=ro,d=rd,a,b;float x0=max(-tl,0.),x1=te;int k0=0,nb=uPal>1?18:uPal>0?12:8;
  for(int z=0;z<uLim.y;z++){float x=blocs(o,d,x0,x1,k0,k1,nb,a,b);if(x>1e8)break;if(z==0){tb=x;N=a;I=b;if(uPal<1||tl+tb>26.)break;o=ro+rd*tb+N*I.x*.03;d=uSa;x0=I.x*.05;x1=3.;k1=uPal>1?min(k1,3):2;nb=4;}else ob=.07;}}
 vec3 Q=ro+rd*(tb<1e8?tb:max(tp,0.));float sh=ombreP(Q);if(uPal>0&&t<44.&&sh>.01)sh*=ombreV(Q);
 float w=tb<1e8?smoothstep(lim*1.5,lim*.55,tl+tb):0.,k=mix(1.,.30,smoothstep(lim*1.5,lim*.45,t))*mix(.14,1.,smoothstep(1.,13.,t));float y0=ro.y-RY,y1=tb<1e8?y0+rd.y*tb:rd.y<0.?-9.:9.,co=abs(col1(y1)-col1(y0));if(prs)co=mix(1.,co,w);vec4 n=vec4(0);if(prs||co>.004){float tn=prs&&tp<tb?tp:min(min(tb,te),.16/max(abs(rd.y),.02));n=nappe(ro+rd*tn,rd,tl+tn,k*co,sh);}if(w<=0.)return n;
 zt=min(zt,tl+tb);vec3 c=glace(ro+rd*tb,N,rd,I,tl+tb,sh*ob);c=n.rgb+c*(1.-n.a);return vec4(mix(n.rgb,c,w),mix(n.a,1.,w));}
/* géante de glace : bandes emportées par des vents opposés, tourbillons sur leurs bords */
vec3 rodr(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);}
vec3 bandes(vec3 s,float fp,out float ht){const vec3 V1=vec3(.560,.350,.751),V2=vec3(-.215,.225,.950),V3=vec3(.905,-.180,.386);float oe=0.;for(int k=0;k<3;k++){vec3 c=k==0?V1:k==1?V2:V3;float z=k==0?.105:k==1?.062:.075;vec3 d=(s-c)*vec3(.72,1.35,.72);float e=dot(d,d)/(z*z);if(e<7.&&dot(s,c)>0.){s=rodr(s,c,(k==1?-3.4:3.4)*exp(-e*.9));oe=max(oe,exp(-e*e*1.7));}}
 float y=s.y,v=sin(y*21.+1.3*sin(y*9.));s.xz=rot(uT*.0012*v)*s.xz;vec3 e=vec3(1.,3.2,1.);float w1=nd(s*e*.8)-.5,w2=nd(s*e*2.1+w1*.5)-.5,w3=nd(s*vec3(5.,13.,5.)+vec3(w2,w1,w2)*1.1)-.5,w4=nd(s*vec3(13.,27.,13.)+vec3(w3,w2,w3)*1.1)-.5,w5=(nd(s*vec3(33.,58.,33.)+vec3(w4,w3,w4)*1.1)-.5)*smoothstep(.0050,.0012,fp);
 float ag=.40+.75*abs(cos(y*21.+1.3*sin(y*9.)));float q=y+w1*.060+w2*.055+w3*.036*ag+w4*.018*ag+w5*.010*ag;float b=.50+.24*sin(q*23.+1.2)+.17*sin(q*51.+.7)+.09*sin(q*117.)+(w3*.42+w4*.36+w5*.30)*ag;b=mix(b,.92,oe*.8);ht=b;
 vec3 c=mix(vec3(.050,.150,.190),vec3(.17,.37,.41),smoothstep(.08,.42,b));c=mix(c,vec3(.70,.77,.76),smoothstep(.42,.86,b));c=mix(c,c*vec3(1.30,.98,.72)+vec3(.05,.02,0.),smoothstep(.2,.9,.5+.5*sin(q*8.6+2.1)));c=mix(c,vec3(.10,.20,.31)*(.6+b),smoothstep(.60,.93,abs(y+w2*.1)));return c;}
vec3 fond(vec3 d,float px){vec3 g=uCi*d;vec3 m=voie(g,px);m*=smoothstep(.0,.05,m.r+m.g+m.b);return m*vec3(.95,1.,1.10)*5.5+astres(g,px,uPix,1.)*1.1;}
/* planète et ciel ; T : distance de la planète si elle est touchée */
vec3 envA(vec3 p,vec3 d,float px,out float T){T=1e9;vec3 c=vec3(0);vec3 oc=p-PC;float b=dot(oc,d),q=dot(oc,oc)-b*b,D=PR*PR-q,a=0.;vec3 pl=vec3(0);
 if(D>0.&&b<0.){T=-b-sqrt(D);if(T>0.){vec3 N=(p+d*T-PC)/PR;float nl=dot(N,uSa),ht,fp=px*T/PR;vec3 tg=normalize(uSa-N*nl);vec3 s=vec3(N.x,N.y,N.z);s.yz=rot(.10)*s.yz;vec3 sf=bandes(s,fp,ht);if(uPal>0){float h2;vec3 s2=normalize(N+tg*.006);s2.yz=rot(.10)*s2.yz;bandes(s2,fp,h2);sf*=1.+clamp((ht-h2)*2.2,-.45,.55)*smoothstep(1.,.2,nl);}
   float nv=sat(dot(N,-d));vec3 li=mix(vec3(1.,.40,.18),CA,smoothstep(0.,.30,nl))*1.55*smoothstep(-.05,.16,nl)*max(nl,.03);
   float tr=(RY-(PC.y+N.y*PR))/max(uSa.y,.02);if(tr>0.){vec3 z=PC+N*PR+uSa*tr;float x=profil(length(z.xz-PC.xz),max(.35,fp*PR*2.)).r;li*=mix(1.,exp(-x*x*3.6/uSa.y),.93);}
   pl=sf*li*(.55+.45*pow(nv,.4));float fz=pow(1.-nv,3.4);pl=mix(pl,vec3(.30,.62,.74)*li*.85,sat(fz*1.1));pl+=vec3(.05,.55,.42)*smoothstep(.80,.90,abs(s.y+.03*(nd(s*4.)-.5)))*smoothstep(.12,-.2,nl)*pow(nd(vec3(atan(s.z,s.x)*2.5,uT*.02,s.y*3.)),3.)*1.3;a=1.;}else T=1e9;}
 float h=sqrt(max(q,0.));if(b<0.&&h>PR-.4&&a<.5){vec3 N=normalize(p-b*d-PC);float nl=dot(N,uSa),at=exp(-(h-PR)/.75)*smoothstep(-.28,.30,nl);pl+=mix(vec3(1.,.42,.20),vec3(.30,.68,.88),smoothstep(-.12,.24,nl))*at*.55;}
 if(a<.5){float mu=dot(d,uSa),an=acos(min(mu,1.));c+=fond(d,px)+CA*(smoothstep(.0125,.0105,an)*160.+exp(-an*34.)*2.6+exp(-an*7.)*.10);}return c*(1.-a)+pl;}
vec3 envB(vec3 p,vec3 d,float px){float n=nz(d*.6+.7),m=nd(d*1.3+n*.6),k=nd(d*3.1+m*.5);float f=pow(sat(n*1.25+m*.65-.62),2.);vec3 c=mix(vec3(.55,.07,.17),vec3(1.,.36,.12),sat(k*1.6-.3))*f*(.35+1.3*k)*.95;c+=vec3(.05,.30,.36)*pow(sat(1.-abs(d.y*1.6+(m-.5)*1.4)),4.)*k*.28;c*=1.-.75*smoothstep(.50,.66,nd(d*2.2+.33))*smoothstep(.1,.6,f+.3);
 float mu=dot(d,uSb),R=.92;vec3 u=normalize(cross(uSb,vec3(0,1,0))),w=cross(u,uSb);float s=length(d-uSb*mu);float a=0.;
 if(mu>R){float r=sqrt(1.-mu*mu)/sqrt(1.-R*R);vec3 q=normalize(vec3(dot(d,u),dot(d,w),0.)*1./sqrt(1.-R*R)+vec3(0,0,sqrt(max(1.-r*r,0.))));float g1=texture(uN,q*.9+vec3(0,0,uT*.004)).r,g2=texture(uN,q*3.2+g1*.3-uT*.006).g,g3=nd(q*1.5-uT*.003);float h=g1*.45+g2*.55;float sp=smoothstep(.30,.44,g3);vec3 sc=mix(vec3(.75,.06,.012),vec3(1.,.52,.14),smoothstep(.25,.75,h))*(1.2+5.2*pow(h,2.2))*mix(.25,1.,sp);sc*=.36+.64*sqrt(max(1.-r*r,0.));sc+=vec3(1.,.72,.38)*pow(sat(h-.52),2.)*26.;c=sc*1.25;a=1.;}
 else{float e=acos(mu)-acos(R);float az=atan(dot(d,w),dot(d,u));float pr=nd(vec3(cos(az)*1.4,sin(az)*1.4,uT*.004)+vec3(0,0,e*.7));c+=vec3(1.,.22,.06)*exp(-e*7.)*1.15+vec3(1.,.40,.14)*exp(-e*(34.-25.*smoothstep(.42,.75,pr)))*(1.1+1.6*pr);c+=stars(d,px,vec3(1.,.55,.4))*exp(-f*3.);}
 // lune brisée à contre-jour
 vec3 mc=normalize(uSb*.80+u*.52+w*.12);float mm=dot(d,mc);vec3 mu1=normalize(cross(mc,vec3(0,1,0))),mv=cross(mu1,mc);vec2 q=vec2(dot(d,mu1),dot(d,mv))/.118;float rr=length(q),nn=nd(vec3(q*.55,.3)),cr=abs(q.x*.8+q.y*.5+(nn-.5)*1.1-.12);if(mm>.6&&rr<1.55){float br=step(rr,1.)*smoothstep(.035,.055,cr);float fr=0.;vec2 cell=floor(q*7.),fq=fract(q*7.)-.5;if(rr>=.96&&q.x+q.y*.3>.2)fr=step(.62,h21(cell+9.))*step(length((fq+(vec2(h21(cell),h21(cell+1.))-.5)*.5)*vec2(1.,1.+h21(cell+5.))),.42*h21(cell+3.)*(1.75-rr));float z=sqrt(max(1.-rr*rr,0.));vec3 N=normalize(mu1*q.x+mv*q.y-mc*z);float nl=sat(dot(N,uSb)*1.1+.08);vec3 mcx=vec3(.16,.10,.09)*(.4+nn)*CB*nl*4.;mcx+=vec3(1.,.26,.05)*smoothstep(.15,.05,cr)*step(rr,1.)*1.7;float al=max(br,fr);c=mix(c,mcx,al);}
 return c;}
/* ---------- matière du vaisseau ---------- */
vec3 shade(vec3 q,vec3 rd,float ax,float dist){float e=max(.0012,dist*uPix*.8);vec3 N=shN(q,e);ship(q);float id=gId,seam=gSeam;float sB=smoothstep(.12,-.12,ax);
 vec3 sq=q*vec3(9.,9.,5.);float pn=nd(q*1.7),fi=nd(q*9.);vec2 pl=id>.5&&id<1.5?vec2(length(q.xy)*21.,atan(q.y,q.x)*9.):vec2(q.z*17.,atan(q.y,q.x)*4.);vec2 pf=abs(fract(pl)-.5);float jt=smoothstep(.5,.465,max(pf.x,pf.y));vec2 pg=pl*vec2(4.,3.)+.5*step(.5,fract(floor(pl.y)*.5)),pgf=abs(fract(pg)-.5);float j2=mix(1.,smoothstep(.5,.43,max(pgf.x,pgf.y))*.35+.65,smoothstep(.0045,.0012,dist*uPix));float h2=h21(floor(pg)+3.);float hs=h21(floor(pl)+id*7.);N=normalize(N+(vec3(nd(q*13.),nd(q*13.+.3),fi)-.5)*.16);
 vec3 al=mix(vec3(.045,.052,.062),vec3(.17,.175,.18),pn*.7+hs*.35);al*=mix(.45,1.,jt)*j2*(.78+.44*h2);al=mix(al,vec3(.32,.30,.27),step(.93,hs)*.7);float ro=mix(.18,.55,fi*.6+hs*.5);
 vec3 sb=uSb*vec3(1.,1.,-1.);vec3 l=mix(uSa,sb,step(.5,sB)),lc=mix(CA*4.6,CB*5.8,sB);float sh=shd(q+N*.006,l);vec3 V=-rd,h=normalize(l+V);float nl=sat(dot(N,l)),nv=sat(dot(N,V)),nh=sat(dot(N,h));float a2=ro*ro*ro*ro;float D=a2/(PI*pow(nh*nh*(a2-1.)+1.,2.));float F=.05+.95*pow(1.-sat(dot(h,V)),5.);
 vec3 c=(al/PI*2.2+D*F*.32)*lc*nl*sh;float ao=sat(ship(q+N*.05)/.05)*.5+sat(ship(q+N*.16)/.16)*.5;
 vec3 am=mix(vec3(.030,.062,.075)*(1.2-N.y*.8)+vec3(.20,.165,.125)*sat(-N.y),vec3(.20,.055,.03),sB);c+=al*am*ao*2.;
 vec3 rf=reflect(rd,N);vec3 en=mix(mix(vec3(.02,.05,.07)+vec3(.10,.24,.28)*smoothstep(.55,.95,dot(rf,normalize(PC))),vec3(.42,.35,.28),smoothstep(.02,-.10,rf.y)),mix(vec3(.10,.02,.03),vec3(2.4,.7,.2),smoothstep(.75,.97,dot(rf,sb))),sB);c+=en*(.05+.95*pow(1.-nv,5.))*ao*(1.-ro*.7);
 // lueur de la gorge sur la coque
 vec3 g=vec3(-q.xy,-ax);float gd=dot(g,g);vec3 gl=mix(CB*2.6,vec3(.35,.75,1.)*1.8,sB);c+=(al*1.6+.03)*gl*uB*uB*sat(dot(N,normalize(g))*.7+.3)/(gd*1.3+.5)*ao;c+=(al+.03)*vec3(.6,.82,1.)*uCore*2.2*sat(dot(N,normalize(g)))/(gd+.2);
 // veines incandescentes, hublots
 float wv=.55+.45*sin(q.z*7.+uT*5.);c+=mix(vec3(1.,.20,.06),vec3(1.,.72,.42),sat(uChg-.6)*1.6)*seam*(.05+uChg*uChg*7.5*wv);
 vec2 wq=id<.5?vec2(q.z*92.,atan(q.y,q.x)*13.):vec2(length(q.xy)*88.,q.z*55.);vec2 wi=floor(wq),wf=abs(fract(wq)-.5);float win=step(.86,h21(wi+id*31.))*step(wf.x,.30)*step(wf.y,.20)*step(.35,nd(q*2.3+.6));c+=mix(vec3(1.,.72,.40),vec3(.65,.85,1.),step(.8,h21(wi+5.)))*win*1.5*smoothstep(.02,.004,dist*uPix);
 if(q.z>1.9&&length(q.xy)<.085)c+=vec3(.55,.80,1.)*(.6+uEng*9.);return c;}
void main(){vec2 u=((v+uJit/uRes)*2.-1.)*uTan;vec3 d=normalize(uF+uR*u.x+uU*u.y);vec3 n0=uCn;float l=uL0,b=uB,vl=dot(d,n0);vec3 tv=d-vl*n0;float s=length(tv);vec3 th=s>1e-5?tv/s:normalize(cross(n0,vec3(.3,.9,.1)));float r0=sqrt(l*l+b*b);
 // train d'ondes : petite déviation au bord de la coquille
 if(uRk>.0&&vl*l<0.){float im=r0*s,x=im-uRs;float w=.10+uRs*.10;s=clamp(s+uRk*exp(-x*x/(w*w))*sin(x*9./w*.5)/max(r0,1.),0.,.99999);vl=sign(vl)*sqrt(max(1.-s*s,0.));}
 float h=r0*s,ph=0.;vec3 col=vec3(0);float T=1.;float dist=0.;float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uSeed*.618034);bool hit=false;vec3 X=n0*r0,Xo=X;float zt=1e4,etl=0.,etp=-1.,ete=0.;vec3 cB=vec3(0),ero=X,erd=d;int ev=0;if(l>0.&&abs(X.y-RY)<.5){ev=1;etp=(RY-X.y)/(abs(d.y)<1e-6?1e-6:d.y);if(etp>40.)etp=-1.;ete=etp>0.?etp+4.:16.;}
 
 for(int i=0;i<uPas;i++){float r2=l*l+b*b,r=sqrt(r2);vec3 n=n0*cos(ph)+th*sin(ph);X=n*r;float c=n.z,ax=l*c;vec3 q=vec3(r*n.xy,ax-uZs);float sd=c>0.?ship(q):max(.12,length(vec2(max(length(q.xy)-.72,0.),r*c)));
  float ep=max(.0006,dist*uPix*.55);if(sd<ep&&c>0.){vec3 e_l=n,rd=vl*n+(h/r)*(-n0*sin(ph)+th*cos(ph));vec3 rl=vec3(rd.xy,l>0.?rd.z:rd.z);vec3 sc=T*shade(q,normalize(rl),ax,dist);if(ev==1)cB+=sc;else col+=sc;T=0.;zt=dist;hit=true;break;}
  float ds=min(sd*.92,.085*r+.018+.02*max(r-3.,0.));if(i==0)ds*=jt;
  // émissions
  float r3=length(q.xy);vec3 em=vec3(0);
  if(uCore>.001&&l>-b)em+=vec3(.62,.84,1.)*uCore*(.020/(r2+.0016)+.10*exp(-r2*2.5));
  if(uBeam>.001&&ax>0.&&c>0.&&ax<uZs-1.35){float f=0.;for(int k=0;k<3;k++){float A=float(k)*2.094+uT*3.+ax*5.;float am=.17*sin(PI*sat(ax/max(uZs-1.35,.1)))*(.6+.4*sin(uT*7.+ax*9.+float(k)));f+=exp(-pow(length(q.xy-am*vec2(cos(A),sin(A)))/.013,2.));}em+=mix(vec3(1.,.36,.14),vec3(.8,.9,1.),sat(1.-ax*.8))*f*uBeam*9.;}
  if(uVeil>.001){float ve=exp(-pow(l/(.05+.20*b),2.));if(ve>.01){float w=nd(n*1.6+vec3(0,uT*.10,0)),w2=nd(n*4.+w-uT*.13);em+=mix(vec3(1.,.30,.10),vec3(.45,.80,1.),w)*ve*pow(sat(w2*1.9-.55),3.)*uVeil*3.2;}}
  if(uShk>.001){float x=(r-uRs)/(.06+uRs*.035);if(l>0.)em+=vec3(.55,.80,1.)*exp(-x*x)*uShk*(.16+.84*nd(n*1.3+uT*.05)*nd(n*3.1));}
  if(uEng>.01&&q.z>1.95&&c>0.){float z=q.z-1.95;em+=vec3(.42,.70,1.)*exp(-pow(r3/(.055+z*.05),2.))*exp(-z*1.25)*uEng*5.*(.7+.5*nd(vec3(q.xy*3.,q.z*1.2-uT*2.)));}
  if(uGrid>.0){float az=atan(n.y,n.x),pl=acos(clamp(c,-1.,1.));float g=max(smoothstep(.035,.0,abs(fract(l*2.)-.5)*1.-.0)*.0+smoothstep(.06,.0,abs(fract(l*1.5+.5)-.5)),0.);float g2=max(smoothstep(.06,.0,abs(fract(az*12./PI)-.5)),smoothstep(.05,.0,abs(fract(pl*12./PI)-.5)));em+=(l>0.?vec3(.25,.75,1.):vec3(1.,.45,.2))*g*g2*uGrid*9.*exp(-r2*.05);}
  if(ev==1)cB+=T*em*ds;else col+=T*em*ds;
  // géodésique d'Ellis : l'' = l h²/(l²+b²)²,  phi' = h/(l²+b²)
  float a1=l*h*h/(r2*r2+1e-9),lm=l+.5*ds*vl,vm=vl+.5*ds*a1,rm=lm*lm+b*b;ph+=ds*h/(rm+1e-7);vl+=ds*lm*h*h/(rm*rm+1e-9);l+=ds*vm;dist+=ds;
  // traversée du plan des anneaux, côté A
  vec3 X2=(n0*cos(ph)+th*sin(ph))*sqrt(l*l+b*b);if(l>0.){float ya=Xo.y-RY,yb=X2.y-RY;if(ya*yb<0.&&dist>.05){float f=ya/(ya-yb);vec3 P=mix(Xo,X2,f),rd=normalize(X2-Xo);float dp=dist-ds*(1.-f);if(ev==0){ev=1;float av=min(dp,2.5+.5/max(abs(rd.y),.05));ero=P-rd*av;erd=rd;etl=dp-av;etp=av;ete=av+2.5+.5/max(abs(rd.y),.05);}else if(etl+etp<dp-.2){vec4 rc=nappe(P,rd,dp,1.,1.);cB+=T*rc.rgb;T*=1.-rc.a;if(T<.01)break;}}vec3 pc=X2-PC;if(dot(pc,pc)<PR*PR){l-=ds*vm;ph-=ds*h/(rm+1e-7);break;}}Xo=X2;
  if(abs(l)>uLoin&&l*vl>0.)break;}
 float r=sqrt(l*l+b*b);vec3 n=n0*cos(ph)+th*sin(ph),tt=-n0*sin(ph)+th*cos(ph);float sg=l>=0.?1.:-1.;vec3 D=normalize(sg*vl*n+(h/r)*tt);float px=clamp(max(length(dFdx(D)),length(dFdy(D))),uPix*.35,.03);
 if(T>.004){vec3 P=n*r;if(sg>0.){float Tp;cB+=T*envA(P,D,px,Tp);if(Tp<1e8)zt=min(zt,dist+Tp);if(ev==0&&abs(D.y)>.0004){float t=(RY-P.y)/D.y;if(t>0.&&t<Tp&&t<400.){ev=1;float av=min(dist,2.5+.5/max(abs(D.y),.05));ero=P-D*av;erd=D;etl=dist-av;etp=t+av;ete=min(Tp,t+3.+.6/max(abs(D.y),.02))+av;}}}else cB+=T*envB(P,D,px);}
 vec4 rg=vec4(0);if(ev==1){float z1=1e9;rg=anneau(ero,erd,etl,etp,ete,z1);if(z1<1e8)zt=min(zt,z1);else if(rg.a>.5)zt=min(zt,etl+etp);}
 col+=rg.rgb+(1.-rg.a)*cB;o=vec4(min(col,vec3(220.)),min(zt,1e4));}`;
const TAA = HEAD + `uniform sampler2D uC,uP;uniform vec2 uRes,uTan,pTan;uniform vec3 uF,uR,uU,pF,pR,pU,uDx;uniform float uK;vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}
void main(){vec2 p=1./uRes;vec4 c0=texture(uC,v);vec3 c=tm(c0.rgb),m=vec3(0),m2=m;float z=c0.a;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec4 q=texture(uC,v+vec2(x,y)*p);vec3 s=tm(q.rgb);m+=s;m2+=s*s;z=min(z,q.a);}m/=9.;vec3 g=sqrt(max(m2/9.-m*m,0.));
 vec2 n=(v*2.-1.)*uTan;vec3 w=normalize(uF+uR*n.x+uU*n.y)*z+uDx;float d=dot(w,pF);vec2 h=vec2(dot(w,pR),dot(w,pU))/max(d,1e-4)/pTan*.5+.5;float k=uK*step(0.,min(h.x,h.y))*step(max(h.x,h.y),1.)*step(0.,d);
 // historique relu avec un filtre net (Catmull-Rom en cinq lectures)
 vec2 pp=h*uRes,t1=floor(pp-.5)+.5,f=pp-t1,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),wm=w1+w2,ta=(t1-1.)*p,tb=(t1+w2/wm)*p,tc=(t1+2.)*p;vec3 H=texture(uP,vec2(tb.x,ta.y)).rgb*wm.x*w0.y+texture(uP,vec2(ta.x,tb.y)).rgb*w0.x*wm.y+texture(uP,tb).rgb*wm.x*wm.y+texture(uP,vec2(tc.x,tb.y)).rgb*w3.x*wm.y+texture(uP,vec2(tb.x,tc.y)).rgb*wm.x*w3.y;H/=wm.x*w0.y+w0.x*wm.y+wm.x*wm.y+w3.x*wm.y+wm.x*w3.y;
 vec3 q=clamp(tm(max(H,0.)),m-g*1.25,m+g*1.25);vec3 r=mix(c,q,k);o=vec4(r/max(1.-max(r.r,max(r.g,r.b)),1e-4),1.);}`;
const DOWN = HEAD + `uniform sampler2D uC;uniform vec2 uPx;void main(){vec3 s=min(texture(uC,v).rgb,vec3(60.))*4.;s+=texture(uC,v+uPx*vec2(1,1)).rgb+texture(uC,v+uPx*vec2(-1,1)).rgb+texture(uC,v+uPx*vec2(1,-1)).rgb+texture(uC,v+uPx*vec2(-1,-1)).rgb;o=vec4(min(s/8.,vec3(60.)),1.);}`;
const UPS = HEAD + `uniform sampler2D uC,uB;uniform vec2 uPx;uniform float uK;void main(){vec3 s=vec3(0);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)s+=texture(uB,v+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(texture(uC,v).rgb+s/16.*uK,1.);}`;
const FINAL = HEAD + `uniform sampler2D uC,uB,uB2;uniform float uExp,uWh,uFade,uBar,uSeed,uHit,uAna;uniform vec2 uRes;
vec3 aces(vec3 x){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 q=v-.5,p=1./uRes;float ca=dot(q,q)*.004+uHit*.018;vec3 c;c.r=texture(uC,v-q*ca).r;c.g=texture(uC,v).g;c.b=texture(uC,v+q*ca).b;vec3 bl=(texture(uC,v+vec2(p.x,0)).rgb+texture(uC,v-vec2(p.x,0)).rgb+texture(uC,v+vec2(0,p.y)).rgb+texture(uC,v-vec2(0,p.y)).rgb)*.25;c=max(c+(c-bl)*.25/(1.+c*2.),0.);
 vec3 an=vec3(0);for(int i=-12;i<13;i++){float f=float(i);an+=max(texture(uB2,v+vec2(f*.019,0.)).rgb-.35,0.)*exp(-abs(f)*.26);}c+=texture(uB,v).rgb*.075+an*vec3(.35,.6,1.)*.011*uAna;
 c*=uExp*(1.-.75*dot(q,q));c=aces(c*1.2);c=mix(c,c*c*(3.-2.*c),.35);c=mix(c,vec3(.93,.97,1.),uWh);c=pow(max(c,0.),vec3(1./2.2));c+=(h(gl_FragCoord.xy+uSeed)-.5)*.024;c*=uFade*smoothstep(uBar-.0015,uBar,v.y)*smoothstep(uBar-.0015,uBar,1.-v.y);o=vec4(c,1.);}`;
