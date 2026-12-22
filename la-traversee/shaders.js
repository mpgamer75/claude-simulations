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
const TRACE = HEAD + `
uniform sampler3D uN;uniform vec3 uCn,uF,uR,uU,uSa,uSb;uniform vec2 uTan,uRes,uJit;uniform float uL0,uB,uZs,uOpen,uChg,uSpin,uRs,uRk,uShk,uCore,uVeil,uEng,uBeam,uT,uSteps,uSeed,uGrid,uPix;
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
float shd(vec3 q,vec3 l){float t=.02,s=1.;for(int i=0;i<18;i++){float d=ship(q+l*t);s=min(s,sat(.5+14.*d/t));t+=clamp(d,.014,.16);if(s<.01||t>1.6)break;}return s*s*(3.-2.*s);}
/* ---------- les deux ciels ---------- */
vec3 stars(vec3 d,float px,vec3 hot){vec3 c=vec3(0);for(int k=0;k<3;k++){float S=k==0?52.:k==1?120.:250.;vec3 s=d*S,i=floor(s);float h=h21(i.xy+i.z*37.7);if(h<(k==0?.972:.982))continue;vec3 e=i+.5+(vec3(h21(i.yz),h21(i.zx+7.),h21(i.xy+13.))-.5)*.6;float dd=length(cross(normalize(e),d)),sg=max(px*.62,.00034);float m=pow(h21(i.xz+3.),8.)*34.+.5;c+=mix(vec3(.62,.78,1.),hot,h21(i.yx+9.))*m*exp(-dd*dd/(sg*sg))*min(1.,6e-7/(sg*sg))*(k==0?1.:k==1?.5:.22);}return c;}
const vec3 PC=vec3(-30.,-46.,-96.);const float PR=62.;const float RY=-2.55; // planète et plan de ses anneaux
float ringD(vec3 p,float t){float r=length(p.xz-PC.xz);float x=(r-70.)/95.;if(x<0.||x>1.)return 0.;float a=nd(vec3(r*.011,.2,.4)),b=nd(vec3(r*.071,.6,.1)),c=texture(uN,vec3(r*.6,.3,.8)).a;float d=.30+1.25*(a-.36)+.75*(b-.5)+.45*(c-.5)*exp(-t*.02);return sat(d)*smoothstep(0.,.04,x)*smoothstep(1.,.85,x);}
vec4 ringC(vec3 p,vec3 rd,float t){float d=ringD(p,t);if(d<=.002)return vec4(0);float s=exp2(floor(log2(max(t*.05,.10))));float f=fract(log2(max(t*.05,.10)));
 // blocs de glace à toutes les échelles visibles
 vec3 q=vec3(p.x,0.,p.z);float g1=texture(uN,q/s*.22+.1).g,g2=texture(uN,q/s*.11+.1).g;float g=mix(g1,g2,f);vec2 e=vec2(.35*s,0.);float gx=mix(texture(uN,(q+e.xyy)/s*.22+.1).g-g1,texture(uN,(q+e.xyy)/s*.11+.1).g-g2,f),gz=mix(texture(uN,(q+e.yyx)/s*.22+.1).g-g1,texture(uN,(q+e.yyx)/s*.11+.1).g-g2,f);
 vec3 n=normalize(vec3(-gx*5.,1.,-gz*5.));float far=smoothstep(3.,45.,t);float cv=mix(smoothstep(.60-.46*d,.80-.46*d,g),sat(d*1.15),.38+.50*far);float a=sat(cv*(.40+.85*d));a=1.-pow(1.-a*.92,1./max(abs(rd.y)*1.3,.25));
 vec3 oc=p-PC;float b=dot(oc,uSa);float sh=b<0.?smoothstep(PR-.6,PR+2.5,length(oc-uSa*b)):1.;vec3 al=mix(vec3(.56,.62,.68),vec3(.90,.88,.84),nd(vec3(length(p.xz-PC.xz)*.03,.5,.5)));al*=mix(.30+.85*g,.62,far*.7);
 vec3 c=al*CA*(sat(dot(n,uSa))*1.25*sh+.035+.5*pow(sat(dot(rd,uSa)),5.)*sh);c+=al*vec3(.10,.28,.34)*.22;
 float pr=exp(-dot(p,p)*.05);c+=al*pr*(vec3(1.,.46,.2)*uB*1.1+vec3(.6,.8,1.)*(uCore*.5+uShk*6.));
 // front de l'onde sur la glace
 float w=length(p)-uRs;c+=al*vec3(.7,.9,1.)*exp(-w*w*6./(1.+uRs*.4))*uShk*5.;return vec4(c,a);}
vec3 envA(vec3 p,vec3 d,float px){vec3 c=vec3(0);float n=nz(d*.55+.2),m=nd(d*1.5+.1);c+=mix(vec3(.05,.16,.24),vec3(.16,.10,.22),n)*pow(sat(n*1.5-.42),2.)*(.35+m)*.42;
 vec3 oc=p-PC;float b=dot(oc,d),q=dot(oc,oc)-b*b,D=PR*PR-q;float T=1e9;vec3 pl=vec3(0);float a=0.;
 if(D>0.&&b<0.){float t=-b-sqrt(D);T=t;vec3 N=(p+d*t-PC)/PR;float nl=dot(N,uSa);vec3 s=N;s.xz=rot(.6+uT*.0012)*s.xz;float w0=nz(s*1.1+3.),w1=nd(s*2.3+w0*.5),w2=nd(s*vec3(5.,7.5,5.)+w1*.8);float cl=smoothstep(.45,.70,w1*.62+w2*.40+.10*sin(s.y*13.+w0*9.));float fr=nd(s*17.+w2);cl=sat(cl*(.70+.6*fr));float ice=smoothstep(.50,.60,w0*.7+w2*.3+abs(s.y)*.20);
  vec3 sf=mix(vec3(.012,.060,.085),vec3(.34,.50,.55),ice);sf=mix(sf,vec3(.09,.27,.30),smoothstep(.40,.50,w0*.7+w2*.3+abs(s.y)*.2)*(1.-ice)*.8);vec3 hv=normalize(uSa-d);float sp=pow(sat(dot(N,hv)),180.)*(1.-ice)*(1.-cl);
  float ter=smoothstep(-.08,.26,nl);vec3 li=mix(vec3(1.,.42,.22),CA,smoothstep(0.,.32,nl))*ter*1.45;pl=mix(sf,vec3(.86,.90,.93),cl)*li*max(nl,.05)+sp*li*1.6;float fz=pow(1.-sat(dot(N,-d)),3.2);pl=mix(pl,vec3(.22,.56,.74)*li*.62,sat(fz*1.15));pl+=vec3(.05,.55,.42)*smoothstep(.72,.86,abs(s.y+.05*w1))*smoothstep(.1,-.25,nl)*pow(w2,2.)*.55;
  // ombre des anneaux
  float tr=(RY-(PC.y+N.y*PR))/max(uSa.y,.02);if(tr>0.){vec3 z=PC+N*PR+uSa*tr;pl*=1.-.72*ringD(z,60.);}a=1.;}
 float h=sqrt(max(q,0.));if(b<0.&&h>PR-.5){vec3 N=normalize(p-b*d-PC);float nl=dot(N,uSa);float at=exp(-(h-PR)/1.7)*smoothstep(-.32,.30,nl);pl+=mix(vec3(1.,.40,.18),vec3(.20,.62,.92),smoothstep(-.12,.22,nl))*at*.80*(1.-a);}
 float mu=dot(d,uSa);if(a<.5){c+=stars(d,px,vec3(1.,.80,.6));float an=acos(min(mu,1.));c+=CA*(smoothstep(.0125,.0105,an)*160.+exp(-an*34.)*2.6+exp(-an*7.)*.10);}c=c*(1.-a)+pl;
 if(d.y<-.0005){float t=(RY-p.y)/d.y;if(t>0.&&t<T&&t<230.){vec4 r=ringC(p+d*t,d,t);c=mix(c,r.rgb,r.a);}}return c;}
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
 vec3 am=mix(vec3(.030,.062,.075)*(1.2-N.y*.8)+vec3(.10,.105,.11)*sat(-N.y),vec3(.20,.055,.03),sB);c+=al*am*ao*2.;
 vec3 rf=reflect(rd,N);vec3 en=mix(mix(vec3(.02,.05,.07),vec3(.26,.30,.33),smoothstep(.0,-.25,rf.y)),mix(vec3(.10,.02,.03),vec3(2.4,.7,.2),smoothstep(.75,.97,dot(rf,sb))),sB);c+=en*(.05+.95*pow(1.-nv,5.))*ao*(1.-ro*.7);
 // lueur de la gorge sur la coque
 vec3 g=vec3(-q.xy,-ax);float gd=dot(g,g);vec3 gl=mix(CB*2.6,vec3(.35,.75,1.)*1.8,sB);c+=(al*1.6+.03)*gl*uB*uB*sat(dot(N,normalize(g))*.7+.3)/(gd*1.3+.5)*ao;c+=(al+.03)*vec3(.6,.82,1.)*uCore*2.2*sat(dot(N,normalize(g)))/(gd+.2);
 // veines incandescentes, hublots
 float wv=.55+.45*sin(q.z*7.+uT*5.);c+=mix(vec3(1.,.20,.06),vec3(1.,.72,.42),sat(uChg-.6)*1.6)*seam*(.05+uChg*uChg*7.5*wv);
 vec2 wq=id<.5?vec2(q.z*92.,atan(q.y,q.x)*13.):vec2(length(q.xy)*88.,q.z*55.);vec2 wi=floor(wq),wf=abs(fract(wq)-.5);float win=step(.86,h21(wi+id*31.))*step(wf.x,.30)*step(wf.y,.20)*step(.35,nd(q*2.3+.6));c+=mix(vec3(1.,.72,.40),vec3(.65,.85,1.),step(.8,h21(wi+5.)))*win*1.5*smoothstep(.02,.004,dist*uPix);
 if(q.z>1.9&&length(q.xy)<.085)c+=vec3(.55,.80,1.)*(.6+uEng*9.);return c;}
void main(){vec2 u=((v+uJit/uRes)*2.-1.)*uTan;vec3 d=normalize(uF+uR*u.x+uU*u.y);vec3 n0=uCn;float l=uL0,b=uB,vl=dot(d,n0);vec3 tv=d-vl*n0;float s=length(tv);vec3 th=s>1e-5?tv/s:normalize(cross(n0,vec3(.3,.9,.1)));float r0=sqrt(l*l+b*b);
 // train d'ondes : petite déviation au bord de la coquille
 if(uRk>.0&&vl*l<0.){float im=r0*s,x=im-uRs;float w=.10+uRs*.10;s=clamp(s+uRk*exp(-x*x/(w*w))*sin(x*9./w*.5)/max(r0,1.),0.,.99999);vl=sign(vl)*sqrt(max(1.-s*s,0.));}
 float h=r0*s,ph=0.;vec3 col=vec3(0);float T=1.;float dist=0.;float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uSeed*.618034);bool hit=false;vec3 X=n0*r0,Xo=X;float minr=9e9;
 for(int i=0;i<260;i++){if(float(i)>=uSteps)break;float r2=l*l+b*b,r=sqrt(r2);vec3 n=n0*cos(ph)+th*sin(ph);X=n*r;float c=n.z,ax=l*c;vec3 q=vec3(r*n.xy,ax-uZs);float sd=c>0.?ship(q):max(.12,length(vec2(max(length(q.xy)-.72,0.),r*c)));
  float ep=max(.0006,dist*uPix*.55);if(sd<ep&&c>0.){vec3 e_l=n,rd=vl*n+(h/r)*(-n0*sin(ph)+th*cos(ph));vec3 rl=vec3(rd.xy,l>0.?rd.z:rd.z);col+=T*shade(q,normalize(rl),ax,dist);T=0.;hit=true;break;}
  float ds=min(sd*.92,.085*r+.018+.02*max(r-3.,0.));if(i==0)ds*=jt;
  // émissions
  float r3=length(q.xy);vec3 em=vec3(0);
  if(uCore>.001&&l>-b)em+=vec3(.62,.84,1.)*uCore*(.020/(r2+.0016)+.10*exp(-r2*2.5));
  if(uBeam>.001&&ax>0.&&c>0.&&ax<uZs-1.35){float f=0.;for(int k=0;k<3;k++){float A=float(k)*2.094+uT*3.+ax*5.;float am=.17*sin(PI*sat(ax/max(uZs-1.35,.1)))*(.6+.4*sin(uT*7.+ax*9.+float(k)));f+=exp(-pow(length(q.xy-am*vec2(cos(A),sin(A)))/.013,2.));}em+=mix(vec3(1.,.36,.14),vec3(.8,.9,1.),sat(1.-ax*.8))*f*uBeam*9.;}
  if(uVeil>.001){float ve=exp(-pow(l/(.05+.20*b),2.));if(ve>.01){float w=nd(n*1.6+vec3(0,uT*.10,0)),w2=nd(n*4.+w-uT*.13);em+=mix(vec3(1.,.30,.10),vec3(.45,.80,1.),w)*ve*pow(sat(w2*1.9-.55),3.)*uVeil*3.2;}}
  if(uShk>.001){float x=(r-uRs)/(.06+uRs*.035);if(l>0.)em+=vec3(.55,.80,1.)*exp(-x*x)*uShk*(.16+.84*nd(n*1.3+uT*.05)*nd(n*3.1));}
  if(uEng>.01&&q.z>1.95&&c>0.){float z=q.z-1.95;em+=vec3(.42,.70,1.)*exp(-pow(r3/(.055+z*.05),2.))*exp(-z*1.25)*uEng*5.*(.7+.5*nd(vec3(q.xy*3.,q.z*1.2-uT*2.)));}
  if(uGrid>.0){float az=atan(n.y,n.x),pl=acos(clamp(c,-1.,1.));float g=max(smoothstep(.035,.0,abs(fract(l*2.)-.5)*1.-.0)*.0+smoothstep(.06,.0,abs(fract(l*1.5+.5)-.5)),0.);float g2=max(smoothstep(.06,.0,abs(fract(az*12./PI)-.5)),smoothstep(.05,.0,abs(fract(pl*12./PI)-.5)));em+=(l>0.?vec3(.25,.75,1.):vec3(1.,.45,.2))*g*g2*uGrid*9.*exp(-r2*.05);}
  col+=T*em*ds;
  // géodésique d'Ellis : l'' = l h²/(l²+b²)²,  phi' = h/(l²+b²)
  float a1=l*h*h/(r2*r2+1e-9),lm=l+.5*ds*vl,vm=vl+.5*ds*a1,rm=lm*lm+b*b;ph+=ds*h/(rm+1e-7);vl+=ds*lm*h*h/(rm*rm+1e-9);l+=ds*vm;dist+=ds;
  // traversée du plan des anneaux, côté A
  vec3 X2=(n0*cos(ph)+th*sin(ph))*sqrt(l*l+b*b);if(l>0.&&Xo.y>RY&&X2.y<=RY&&T>.01&&dist>.05){float f=(Xo.y-RY)/max(Xo.y-X2.y,1e-5);vec3 P=mix(Xo,X2,f);vec4 rc=ringC(P,normalize(X2-Xo),dist);col+=T*rc.a*rc.rgb;T*=1.-rc.a;}Xo=X2;
  if(abs(l)>15.&&l*vl>0.)break;}
 float r=sqrt(l*l+b*b);vec3 n=n0*cos(ph)+th*sin(ph),tt=-n0*sin(ph)+th*cos(ph);float sg=l>=0.?1.:-1.;vec3 D=normalize(sg*vl*n+(h/r)*tt);float px=clamp(max(length(dFdx(D)),length(dFdy(D))),uPix*.35,.03);
 if(T>.004){vec3 P=n*r;if(sg>0.&&P.y<RY)P.y=RY-.001;col+=T*(sg>0.?envA(P,D,px):envB(P,D,px));}
 o=vec4(min(col,vec3(220.)),1.);}`;
const TAA = HEAD + `uniform sampler2D uC,uP;uniform vec2 uRes;uniform float uK;vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}void main(){vec2 p=1./uRes;vec3 c=tm(texture(uC,v).rgb),m=vec3(0),m2=m;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec3 s=tm(texture(uC,v+vec2(x,y)*p).rgb);m+=s;m2+=s*s;}m/=9.;vec3 g=sqrt(max(m2/9.-m*m,0.));vec3 h=clamp(tm(texture(uP,v).rgb),m-g*1.2,m+g*1.2);vec3 r=mix(c,h,uK);o=vec4(r/max(1.-max(r.r,max(r.g,r.b)),1e-4),1.);}`;
const DOWN = HEAD + `uniform sampler2D uC;uniform vec2 uPx;void main(){vec3 s=min(texture(uC,v).rgb,vec3(60.))*4.;s+=texture(uC,v+uPx*vec2(1,1)).rgb+texture(uC,v+uPx*vec2(-1,1)).rgb+texture(uC,v+uPx*vec2(1,-1)).rgb+texture(uC,v+uPx*vec2(-1,-1)).rgb;o=vec4(min(s/8.,vec3(60.)),1.);}`;
const UPS = HEAD + `uniform sampler2D uC,uB;uniform vec2 uPx;uniform float uK;void main(){vec3 s=vec3(0);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)s+=texture(uB,v+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(texture(uC,v).rgb+s/16.*uK,1.);}`;
const FINAL = HEAD + `uniform sampler2D uC,uB;uniform float uExp,uWh,uFade,uBar,uSeed,uHit,uAna;uniform vec2 uRes;
vec3 aces(vec3 x){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 q=v-.5,p=1./uRes;float ca=dot(q,q)*.004+uHit*.018;vec3 c;c.r=texture(uC,v-q*ca).r;c.g=texture(uC,v).g;c.b=texture(uC,v+q*ca).b;vec3 bl=(texture(uC,v+vec2(p.x,0)).rgb+texture(uC,v-vec2(p.x,0)).rgb+texture(uC,v+vec2(0,p.y)).rgb+texture(uC,v-vec2(0,p.y)).rgb)*.25;c=max(c+(c-bl)*.25/(1.+c*2.),0.);
 vec3 an=vec3(0);for(int i=-7;i<8;i++){float f=float(i);an+=max(texture(uB,v+vec2(f*.035,0.)).rgb-.5,0.)*exp(-f*f*.06);}c+=texture(uB,v).rgb*.075+an*vec3(.35,.6,1.)*.010*uAna;
 c*=uExp*(1.-.75*dot(q,q));c=aces(c*1.2);c=mix(c,c*c*(3.-2.*c),.35);c=mix(c,vec3(.93,.97,1.),uWh);c=pow(max(c,0.),vec3(1./2.2));c+=(h(gl_FragCoord.xy+uSeed)-.5)*.024;c*=uFade*smoothstep(uBar-.0015,uBar,v.y)*smoothstep(uBar-.0015,uBar,1.-v.y);o=vec4(c,1.);}`;
