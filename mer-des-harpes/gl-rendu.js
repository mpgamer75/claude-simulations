'use strict';
/* ---------- terrain + ciel ---------- */
const TERRAIN = H0 + `in vec2 v;layout(location=0) out vec4 o;layout(location=1) out vec4 oD;
` + SCN + HEAVEN + `
uniform sampler2D uMc,uMd;uniform float uSteps,uCar,uGl;uniform vec4 uTrk;
float hh(vec2 p){float a=hgtL(p),r=rock(p);return max(a,r);}
// pas sûr : la pente d'un tas de sable est bornée par l'angle de repos
float march(vec3 ro,vec3 rd,float far){float t=.05;if(ro.y>215.&&rd.y<0.)t=min((ro.y-215.)/-rd.y,far);float lx=length(rd.xz);if(ro.y>215.&&rd.y>=0.&&ro.y>800.)return -1.;
 for(int i=0;i<260;i++){if(float(i)>=uSteps)break;vec3 p=ro+rd*t;float k=rkm(p.xz),h=hgtL(p.xz);if(k>0.)h=max(h,rock(p.xz));float d=p.y-h;if(d<max(.0015,t*uPix*.35))return t;float sl=k>0.?2.6:.80;float dn=sl*lx-rd.y;if(dn<=0.)return -1.;t+=max(d/dn,t*uPix*.5);if(t>far||(rd.y>0.&&p.y>900.))return -1.;}
 return rd.y<.02?t:-1.;}
float path(float x){return 210.+150.*sin(x*.00115)+48.*sin(x*.0041+1.);}
float pathD(float x){return 150.*.00115*cos(x*.00115)+48.*.0041*cos(x*.0041+1.);}
float gfp;float ld(float f){return max(0.,log2(gfp*f*128.));}
vec3 sand(vec3 p,vec3 rd,float t){
 vec2 m=mac(p.xz);vec4 A=texture(uTa,p.xz/TILE),B=texture(uTb,p.xz/TILE);vec2 g=A.yz*m.x;vec3 N=normalize(vec3(-g.x,1.,-g.y)),N0=N;
 float sl=length(g),slip=smoothstep(.50,.62,sl),lee=smoothstep(.3,2.5,A.a);vec2 w=uWind,pw=vec2(-w.y,w.x);vec2 q=vec2(dot(p.xz,w),dot(p.xz,pw));
 float fp=t*uPix/pow(max(dot(N,-rd),.04),.75);gfp=fp;float big=textureLod(uN,vec3(p.xz*.0021,.3),ld(.0021)).b,mid=textureLod(uN,vec3(p.xz*.017,.7),ld(.017)).a;
 // rides éoliennes : 12 cm, puis mégarides de 1,6 m ; absentes de la face d'avalanche
 vec2 bend=vec2(mid-.5,big-.5);vec2 q1=(q+bend*vec2(1.6,.8))/4.1,q2=(q+bend*vec2(9.,5.))/53.;vec3 r1=textureLod(uRip,q1,max(0.,log2(fp*1024./4.1))).xyz*2.-1.,r2=textureLod(uRip,q2,max(0.,log2(fp*1024./53.))).xyz*2.-1.;
 float a1=(1.-slip)*(1.-.75*lee)*smoothstep(.25,.62,mid*.6+big*.55),a2=(1.-slip)*(1.-lee)*smoothstep(.45,.62,big)*.55;
 vec2 dn=r1.xy*.60*a1+r2.xy*.11*a2;vec2 gr=vec2(0.);
 // coulées de grains sur la face raide
 vec2 dw=-g/max(sl,1e-3);vec2 qs=vec2(dot(p.xz,vec2(-dw.y,dw.x)),dot(p.xz,dw));float av=textureLod(uN,vec3(qs*vec2(.11,.013),.2),ld(.11)).a,av2=textureLod(uN,vec3(qs*vec2(.47,.03),.6),ld(.47)).a;float dv=(textureLod(uN,vec3((qs+vec2(1.2,0.))*vec2(.11,.013),.2),ld(.11)).a-av)*1.5+(textureLod(uN,vec3((qs+vec2(.3,0.))*vec2(.47,.03),.6),ld(.47)).a-av2)*.6*exp(-t*.01);gr+=vec2(-dw.y,dw.x)*dv*slip;
 vec2 d2=w*dn.x+pw*dn.y;
 // grain
 float gn=0.;if(t<22.){float k=exp(-t*.22);vec2 gq=p.xz*340.;gn=(h21(floor(gq))-.5)*k;d2+=(h22(floor(gq))-.5)*.50*k;}
 // traces de la caravane
 float trk=0.;if(uCar>.5){float dx=p.x-uTrk.x;if(dx<4.&&dx>-1500.&&t<900.){float L=(p.z-path(p.x))/sqrt(1.+pow(pathD(p.x),2.));for(int i=0;i<3;i++){float off=float(i-1)*7.5;float l=abs(L-off);float c=smoothstep(.34+fp,.10,abs(l-1.55))+.6*smoothstep(.3+fp,.05,l);trk+=c;}trk=min(trk,1.)*exp(dx*.0016)*(1.-slip);d2+=vec2(0.,1.)*trk*.35*sign(p.z-path(p.x));}}
 N=normalize(N-vec3(d2.x+gr.x,0.,d2.y+gr.y));
 vec3 V=-rd;float ndv=max(dot(N,V),1e-3),ndl=dot(N,uL),nl0=dot(N0,uL);
 // couleur : quartz enrobé d'oxydes ; minéraux lourds dans les creux des rides
 vec3 alb=mix(vec3(.62,.335,.165),vec3(.80,.50,.275),sat(.15+.8*big+.25*(mid-.5)+gn*.7));alb=mix(alb,vec3(.86,.60,.38),.35*slip*sat(av*1.8-.4));alb*=1.-.34*a1*sat(-r1.z*1.5)-.07*a2*sat(-r2.z*1.4);alb=mix(alb,alb*vec3(.80,.72,.68),trk*.7);alb*=1.+gn*.5;
 float shd=1.-smoothstep(.02,.55+B.a*.0035,B.r);float ms=meshSh(p,.0011);float ss=stormSh(p);float vis=shd*ms*ss;
 // diffusion rugueuse (Oren-Nayar simplifié) + transmission rasante des crêtes
 float s2=dot(V,uL)-ndl*ndv;float on=sat(ndl)*(.88+.30*s2*(s2>0.?1./max(max(ndl,ndv),.12):1.)*.6);on*=mix(1.,smoothstep(-.03,.12,nl0),.85);
 vec3 c=alb*uLc*on*vis;
 float back=pow(sat(dot(rd,uL)),5.);c+=uLc*vec3(1.,.55,.28)*back*pow(1.-ndv,3.)*.20*(shd*.7+.3*exp(-B.r*.4))*ms*ss;
 vec3 am=uAmb*(.62+.38*N.y)*B.g;am+=uLc*vec3(.62,.36,.20)*.115*(.5+.5*sat(-dot(N0.xz,uL.xz)*2.))*B.g*ss;// lumière renvoyée par le sable
 c+=alb*am*1.05;
 // éclats : facettes de quartz orientées au hasard
 float gs=max(.0045,exp2(ceil(log2(fp*1.6))));if(uGl>.01&&gs<.04){for(int k=0;k<2;k++){vec2 gc=p.xz/gs/(k==0?1.:2.3);vec2 id=floor(gc),f=fract(gc)-.5;vec2 r=h22(id+float(k)*17.);if(h21(id*1.3+5.)>.86){vec3 n=normalize(vec3(r.x-.5,.42,r.y-.5));n=normalize(n+N*.55);vec3 hv=normalize(uL+V);float sp=pow(max(dot(n,hv),0.),420.);c+=uLc*sp*vis*uGl*22.*exp(-t*.045)*smoothstep(.5,.1,length(f))*mix(vec3(1.,.85,.6),vec3(.8,.9,1.),r.x);}}}
 // nappe de saltation : filets de grains au ras du sol
 float sm=textureLod(uN,vec3(q.x*.010-uTime*uWs*.13,q.y*.11+(big-.5)*3.,.35+uTime*.03),ld(.11)).a*texture(uN,vec3(q.x*.035-uTime*uWs*.42,q.y*.35,.8)).b;float sv=smoothstep(.24,.42,sm)*smoothstep(.25,1.,uWs)*(1.-lee)*.50*(1.-exp(-t*.10));c=mix(c,vec3(.86,.60,.38)*(uLc*vis*(.30+.55*pow(sat(dot(rd,uL)*.5+.5),3.))+uAmb*.8),sv);
 c+=alb*vec3(.65,.75,1.)*uFlash*.4*3e4/(3e4+dot(p-uFlP,p-uFlP))*(.4+.6*sat(dot(N,normalize(uFlP-p))));return c;}
vec3 rockC(vec3 p,vec3 rd,float t){float e=max(8.,t*.002);vec3 N=normalize(vec3(hh(p.xz-vec2(e,0))-hh(p.xz+vec2(e,0)),2.*e,hh(p.xz-vec2(0,e))-hh(p.xz+vec2(0,e))));float n=texture(uN,p*vec3(.004,.021,.004)).a,n2=texture(uN,p*.03).b;N=normalize(N+(vec3(n2,.5,n)-.5)*.7);
 vec3 a=mix(vec3(.30,.15,.095),vec3(.56,.31,.19),smoothstep(.3,.7,n));a=mix(a,vec3(.72,.44,.25),smoothstep(.72,.95,N.y));vec3 L=uL;float s=1.;for(int i=1;i<6;i++){vec3 q=p+L*float(i*i)*22.;s=min(s,smoothstep(-24.,10.,q.y-hh(q.xz)));}return a*(uLc*sat(dot(N,L))*s*stormSh(p)+uAmb*(.55+.45*N.y));}
void main(){vec3 rd=ray(v),ro=uRo;vec4 mc=texture(uMc,v);float md=texture(uMd,v).r;float far=mc.a>.5?md:30000.;float t=march(ro,rd,far);vec3 c;float d;
 if(t>0.){vec3 p=ro+rd*t;c=rock(p.xz)>hgt(p.xz)-.5?rockC(p,rd,t):sand(p,rd,t);d=t;c=haze(c,rd,t,p.y);}
 else if(mc.a>.5){c=haze(mc.rgb,rd,md,0.);d=md;}
 else{c=heaven(rd);d=60000.;}
 o=vec4(min(c,vec3(300.)),1.);oD=vec4(d,0.,0.,1.);}`;

/* ---------- volumétrique : poussière, panaches de crête, rayons, mur de tempête ---------- */
const VOL = HEAD + SCN + `uniform sampler2D uD;uniform float uSeed,uNs,uNt;uniform vec4 uLit[8];
vec4 gst(vec3 p,float tc){vec2 w=uWind,m=mac(p.xz);vec4 A=textureLod(uTa,p.xz/TILE,0.),B=textureLod(uTb,p.xz/TILE,0.);float h=A.r*m.x+m.y,y=p.y-h;float d=0.;vec2 q=vec2(dot(p.xz,w),dot(p.xz,vec2(-w.y,w.x)));
 float n=texture(uN,vec3(q.x*.011-uTime*uWs*.12,p.y*.03,q.y*.05)).a;float ws=smoothstep(.25,1.1,uWs);
 d+=ws*exp(-max(y,0.)*.65)*smoothstep(.42,.70,n)*.050*smoothstep(2.,14.,tc); // nappe
 // panache qui prolonge la crête sous le vent
 if(B.b>1.&&B.b<170.){float Y=h+A.a+B.b*.249*.86;float th=1.7+B.b*.10;float n2=texture(uN,vec3(q.x*.021-uTime*uWs*.23,p.y*.06,q.y*.085)).a;d+=ws*exp(-pow((p.y-Y)/th,2.))*exp(-B.b/62.)*smoothstep(.36,.66,n2*.7+n*.3)*.42*smoothstep(1.5,9.,A.a+B.b*.249)*smoothstep(1.,14.,B.b)*smoothstep(25.,160.,tc)*.085;}
 return vec4(d,h,h+B.r,B.b);}
float storm(vec3 p,bool fine,out float s){s=frnt(p.xz);if(s>40.||p.y>2900.)return 0.;vec2 w=uWind;vec3 q=vec3(dot(p.xz,w)-uFront.x*.82,p.y-uTime*7.,dot(p.xz,vec2(-w.y,w.x)));float a=texture(uN,q*.00092).r;float H=2300.*(1.-exp(-(40.-s)/420.))*(.55+.72*a);float d=1.-p.y/max(H,1.);
 float b=texture(uN,q*.0031+a*.12).r;d=min(d,(40.-s)/320.);float k=d*1.35-(1.-a)*.52-(1.-b)*.50+.18;if(fine)k-=(1.-texture(uN,q*.0105+b*.1).g)*.26-.06;return smoothstep(0.,.17,k);}
void main(){vec3 rd=ray(v),ro=uRo;float D=texture(uD,v).r;float j=fract(ign(gl_FragCoord.xy)+uSeed*.61803399);vec3 L=vec3(0);float T=1.;float mu=dot(rd,uL);
 float g=.72,hg=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.17+.42;hg*=1.-.62*uNight;float far=min(D,7000.);
 float inS=uStorm*sat((-frnt(ro.xz)+40.)/300.);
 float t0=.6,lr=log(far/t0)/uNs;for(int i=0;i<64;i++){if(float(i)>=uNs||T<.02)break;float a=t0*exp(lr*float(i)),b=t0*exp(lr*float(i+1)),t=mix(a,b,j),dt=b-a;if(t>D)break;vec3 p=ro+rd*t;
  float ys=p.y;if(ys>420.&&rd.y>0.)break;vec4 G=t<1500.?gst(p,t):vec4(0.,hgtL(p.xz),hgtL(p.xz)+textureLod(uTb,p.xz/TILE,0.).r,0.);float base=2.6e-5*(1.-.55*uNight)*exp(-max(p.y-20.,0.)/95.)*(1.+2.*uWs);float den=base+G.x*.55;
  if(inS>0.){vec3 q=p*vec3(.012,.02,.012);q.xz-=uWind*uTime*.42;den+=inS*(.004+.020*smoothstep(.38,.72,texture(uN,q).a)*exp(-max(p.y-G.y,0.)*.012));}
  float vs=smoothstep(-1.5,1.5,p.y-G.z)*meshSh(p,.0016)*stormSh(p);vec3 li=vec3(.92,.66,.44)*(uLc*hg*vs+uAmb*.95);li=mix(li,li*vec3(1.05,.86,.66),inS);li+=uLc*vec3(1.,.46,.17)*inS*(.16+.22*pow(sat(mu*.5+.5),4.))*(.45+.55*sat((p.y-G.y)/60.+.2));
  li+=vec3(.6,.72,1.)*uFlash*.3*9e4/(9e4+dot(p-uFlP,p-uFlP));
  for(int k=0;k<8;k++){if(uLit[k].w<=0.)break;vec3 e=uLit[k].xyz-p;li+=vec3(1.,.52,.20)*uLit[k].w/(1.+dot(e,e)*.5);}
  float al=1.-exp(-den*dt);L+=T*al*li;T*=1.-al;}
 // mur de sable
 if(uStorm>0.){float s0=frnt(ro.xz),sv=dot(rd.xz,uWind);float ta=0.,tb=min(D,26000.);if(s0>40.){if(sv>=-1e-4)tb=-1.;else ta=(s0-240.)/-sv;}if(rd.y>1e-4)tb=min(tb,(2800.-ro.y)/rd.y);ta=max(ta,0.);tb=min(tb,ta+5200.);
  if(tb>ta&&T>.02){float N=uNt,pt=ta;for(int i=0;i<72;i++){if(float(i)>=N||T<.015)break;float x=(float(i)+j)/N;float t=ta+(tb-ta)*(s0>40.?x:x*x);float dt=max(t-pt,1.);pt=t;vec3 p=ro+rd*t;float s;float den=storm(p,true,s);if(den<=.002)continue;
   float s2;float l1=storm(p+uL*70.,false,s2),l2=storm(p+uL*230.,false,s2);float up=storm(p+vec3(0,160.,0),false,s2);float tr=exp(-(l1*1.6+l2*2.4));
   vec3 al=mix(vec3(.60,.31,.155),vec3(.86,.56,.33),sat(p.y/1700.));vec3 li=al*(uLc*(tr*.72+.05)*(.55+hg*.6)+uAmb*(.22+.78*(1.-up))*(.35+.65*sat(p.y/1500.)));
   vec3 e=p-uFlP;li+=vec3(.62,.70,1.)*uFlash*(1.6e4/(1.6e4+dot(e,e))+.05*exp(-dot(e,e)*1e-6))*.55;
   float ext=1.-exp(-den*dt*.0105*uStorm);float hz=exp(-pow(t/uVis,1.15));li=mix(sky(normalize(vec3(rd.x,.02+max(rd.y,0.),rd.z)))*.94,li,hz);L+=T*ext*li;T*=1.-ext;}}}
 o=vec4(L,T);}`;
/* filtre temporel de la passe volumétrique (demi-résolution) */
const VOLT = HEAD + `uniform sampler2D uC,uP,uD;uniform vec3 uRo,uFw,uRt,uUp,pRo,pFw,pRt,pUp;uniform vec2 uTan,pTan,uRes;uniform float uK;
void main(){vec2 px=1./uRes;vec4 c=texture(uC,v),a=c,b=c,m=c;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){if(x==0&&y==0)continue;vec4 s=texture(uC,v+vec2(x,y)*px*1.5);a=min(a,s);b=max(b,s);m+=s;}m/=9.;vec2 n=v*2.-1.;vec3 rd=normalize(uFw+uRt*n.x*uTan.x+uUp*n.y*uTan.y);vec3 q=uRo+rd*min(texture(uD,v).r,3000.)-pRo;float z=dot(q,pFw);vec2 h=vec2(dot(q,pRt),dot(q,pUp))/z/pTan*.5+.5;float k=uK*step(0.,z)*step(0.,h.x)*step(h.x,1.)*step(0.,h.y)*step(h.y,1.);vec4 H=clamp(texture(uP,h),mix(m,a,1.1),mix(m,b,1.1));o=mix(mix(c,m,.5),H,k);}`;
const COMBINE = HEAD + `uniform sampler2D uC,uV,uD;uniform vec2 uVr;void main(){vec4 c=texture(uC,v);float d=texture(uD,v).r;vec2 q=v*uVr-.5,f=fract(q),i=floor(q);vec4 s=vec4(0);float w=0.;for(int k=0;k<4;k++){vec2 e=vec2(k&1,k>>1);vec2 u=(i+e+.5)/uVr;float dd=texture(uD,u).r;float a=mix(1.-f.x,f.x,e.x)*mix(1.-f.y,f.y,e.y)*(.0005+1./(1.+abs(dd-d)/(.03*d+.2)));s+=texture(uV,u)*a;w+=a;}s/=w;o=vec4(c.rgb*s.a+s.rgb,1.);}`;

/* ---------- objets : harpes, voiles vivantes, esquifs, filaments ---------- */
const MV = H0 + `in vec3 aP;in vec3 aN;in vec4 aU;uniform mat4 uVP;uniform sampler2D uTa;uniform vec4 uO;uniform vec4 uM;uniform float uTime;uniform int uKind;uniform vec3 uVel;out vec3 wP;out vec3 wN;out vec4 wU;out vec3 lP;
vec2 mac(vec2 p){return vec2(.93+.17*sin(p.x*.00037+1.7*sin(p.y*.00029))*sin(p.y*.00041+2.),16.*sin(p.x*.00023+.8)*sin(p.y*.00027+.3)+16.);}
float hg(vec2 p){vec2 m=mac(p);return textureLod(uTa,p/6144.,0.).r*m.x+m.y;}
/* cloche vivante : ombrelle allongée, bord ondulant parcouru par une onde, contraction lente */
vec3 veil(vec2 u,float s){float r=u.x,a=u.y,t=uTime*uM.z+uM.w*6.;float pul=sin(t*.9-r*2.2);float R=1.-.10*pul*r;vec2 e=vec2(cos(a)*1.32,sin(a))*r*R;float lob=1.+.055*cos(a*9.)*smoothstep(.55,1.,r);e*=lob;
 float y=.34*(1.-pow(r,2.4))+.07*pul*(1.-r*r)-.05;float wv=pow(r,3.2);y+=wv*(.105*sin(a*5.-t*2.1)+.055*sin(a*11.+t*3.2+1.)-.10*sin(t*.9-1.8));y-=.10*wv*e.x*0.;return vec3(e.x,y-s*.020*(1.-r)*(1.-r),e.y);}
void main(){wU=aU;lP=aP;vec3 p,n;
 if(uKind==1){vec2 u=aP.xy;float s=aP.z;p=veil(u,s);vec3 a=veil(u+vec2(.012,0.),s),b=veil(u+vec2(0.,.03),s);if(u.x<.02){n=vec3(0,1,0);}else n=normalize(cross(b-p,a-p));if(n.y<0.)n=-n;if(s>.5)n=-n;p*=uM.x;}
 else if(uKind==2){p=aP;n=aN;float T=aU.w;if(T>1.5&&T<2.5){float f=sin(uTime*2.3+aP.y*.5+uM.w*9.)*.10+sin(uTime*5.1+aP.y*1.1+aP.x)*.05;p.z+=f*aU.x*3.;}}
 else{p=aP*uM.x;n=aN;}
 float c=cos(uM.y),s=sin(uM.y);
 if(uKind==1){float bk=uVel.z;vec3 q=p;q.yz=mat2(cos(bk),-sin(bk),sin(bk),cos(bk))*q.yz;float pt=uVel.y;q.xy=mat2(cos(pt),-sin(pt),sin(pt),cos(pt))*q.xy;p=q;vec3 m=n;m.yz=mat2(cos(bk),-sin(bk),sin(bk),cos(bk))*m.yz;m.xy=mat2(cos(pt),-sin(pt),sin(pt),cos(pt))*m.xy;n=m;}
 if(uKind==2){ // l'esquif épouse la pente
  vec2 f=vec2(c,s),r=vec2(-s,c);float h0=hg(uO.xz),hf=hg(uO.xz+f*5.)-hg(uO.xz-f*5.),hr=hg(uO.xz+r*2.)-hg(uO.xz-r*2.);vec3 F=normalize(vec3(f.x*10.,hf,f.y*10.)),Rr=normalize(vec3(r.x*4.,hr,r.y*4.));vec3 U=normalize(cross(Rr,F));if(U.y<0.)U=-U;p=F*p.x+U*(p.y+.12)+Rr*p.z+vec3(0.,h0,0.);n=F*n.x+U*n.y+Rr*n.z;p+=vec3(uO.x,0.,uO.z);}
 else{p=vec3(c*p.x-s*p.z,p.y,s*p.x+c*p.z)+uO.xyz;n=vec3(c*n.x-s*n.z,n.y,s*n.x+c*n.z);}
 wP=p;wN=n;gl_Position=uVP*vec4(p,1.);}`;
const MF = H0 + `in vec3 wP;in vec3 wN;in vec4 wU;in vec3 lP;layout(location=0) out vec4 o;layout(location=1) out vec4 oD;uniform int uKind;uniform float uSeed;uniform vec4 uM;
` + SCN + `
void main(){vec3 rd=normalize(wP-uRo);float t=length(wP-uRo);vec3 V=-rd,N=normalize(wN);float ss=stormSh(wP);vec3 c;
 if(uKind==0){ // harpes : céramique patinée, joints, incrustations
  if(dot(N,V)<0.)N=-N;float s=wU.x,a=wU.y;float seg=fract(s*46.),pl=fract(a*8.+floor(s*46.)*.5);float jt=smoothstep(.0,.05,seg)*smoothstep(1.,.95,seg)*smoothstep(0.,.03,pl)*smoothstep(1.,.97,pl);float n=texture(uN,wP*vec3(.013,.006,.013)).a,n2=texture(uN,wP*.09).b,id=h21(vec2(floor(s*46.),floor(a*8.+floor(s*46.)*.5)));
  float ev=smoothstep(.0,.35,1.-s);N=normalize(N+(vec3(n2,texture(uN,wP*.11+.5).b,n)-.5)*.22);
  vec3 al=mix(vec3(.60,.56,.50),vec3(.36,.30,.26),smoothstep(.38,.72,n*.7+id*.3));al*=.86+.22*id;al=mix(al,vec3(.60,.36,.20),smoothstep(.55,.0,(wP.y-uRo.y*0.-20.)/110.)*.65*smoothstep(.3,.6,n2+.12));al*=mix(.36,1.,jt);
  float rg=mix(.34,.72,n);float nl=sat(dot(N,uL));float sh=meshSh(wP+N*1.5,.0009)*ss;vec3 h=normalize(uL+V);float sp=pow(sat(dot(N,h)),mix(90.,14.,rg))*mix(1.6,.25,rg);
  c=al*(uLc*nl*sh+uAmb*(.55+.45*N.y)+uLc*vec3(.62,.36,.2)*.17*sat(.5-N.y*.6)*ss)+uLc*sp*sh*nl*.55;float fr=pow(1.-sat(dot(N,V)),4.);c+=sky(reflect(rd,N))*fr*.35*jt;
  float band=smoothstep(.46,.5,abs(fract(s*5.75)-.5))*step(.08,s);float nt=uNight;c+=vec3(1.,.44,.15)*band*jt*(.05+.95*nt)*.42*(.7+.3*sin(uTime*.8-s*22.));}
 else if(uKind==1){ // voiles : membrane translucide à nervures
  float r=wU.x,a=wU.y;float inr=step(.5,wU.z);if(dot(N,V)<0.)N=-N;float k=floor(a*18./(2.*PI)+.5);float ar=abs(fract(a*18./(2.*PI)+.5)-.5);float br=ar;float w=.05*(1.-r*.6)+.012;float vn=smoothstep(w,w*.3,br);float a2=abs(fract(a*36./(2.*PI)+(r>.45?.5*(1.-smoothstep(.45,.62,r)):0.)+.25)-.5);vn=max(vn,smoothstep(.045,.012,a2)*smoothstep(.42,.5,r)*.75);float a3=abs(fract(a*72./(2.*PI)+.2*sin(r*30.))-.5);vn=max(vn,smoothstep(.07,.02,a3)*smoothstep(.70,.78,r)*.5);
  float rn=texture(uN,vec3(cos(a)*r,sin(a)*r,uM.w)*1.4).a,rf=texture(uN,vec3(cos(a)*r,sin(a)*r,uM.w)*5.).a;vn=max(vn,smoothstep(.06,.0,abs(fract(r*9.+rn*.8)-.5)-.0)*.22);
  float thick=mix(.32,2.6,vn)+2.4*smoothstep(.36,.05,r)+rf*.55;vec3 tc=mix(vec3(1.,.55,.30),vec3(.95,.30,.34),sat(rn*1.3-.1));tc=mix(tc,vec3(.55,.75,.72),.35*smoothstep(.55,1.,r)*rn);
  float nl=dot(N,uL),fw=pow(sat(dot(rd,uL)),6.);float sh=ss;vec3 trs=exp(-thick*(1.-tc)*2.1)*exp(-thick*.28);float tl=sat(-nl)*1.0+.24+fw*3.2;c=uLc*trs*tl*mix(1.15,.60,uNight)*sh;
  vec3 al=mix(vec3(.72,.46,.38),vec3(.90,.70,.55),rf);al=mix(al,vec3(.45,.22,.20),vn*.7);c+=al*(uLc*sat(nl)*.50*sh+uAmb*.62);float fr=pow(1.-sat(dot(N,V)),3.);c+=(uAmb*1.2+uLc*.10*sh)*fr*.7;vec3 hv=normalize(uL+V);c+=uLc*pow(sat(dot(N,hv)),60.)*.45*sh;
  // bioluminescence nocturne
  float nd=smoothstep(.30,.0,length(vec2(fract(r*7.)-.5,(ar)*3.2)))*step(.25,r);float pu=pow(.5+.5*sin(uTime*1.1*uM.z-r*7.+uM.w*20.),3.);vec3 bl=mix(vec3(.03,.70,.90),vec3(.95,.16,.62),smoothstep(.35,.65,rn));c+=bl*(nd*2.6+vn*.32+.05)*(.18+pu)*uNight*.13;
  float cov=mix(.80,1.,max(vn,smoothstep(.4,.1,r)))*(1.-smoothstep(.94,1.,r+rf*.06-.03)*.75);cov=mix(cov,1.,fr*.5);if(ign(gl_FragCoord.xy+uSeed*vec2(5.588,3.37))>cov)discard;}
 else{ // esquifs des sables
  float T=wU.w;if(dot(N,V)<0.)N=-N;float nl=dot(N,uL),sh=mix(1.,meshSh(wP+N*.3,.0006),.75)*ss;float n=texture(uN,lP*.35).a;
  if(T<.5){vec3 al=mix(vec3(.30,.17,.10),vec3(.46,.28,.16),n);al*=.62+.38*smoothstep(.02,.07,abs(fract((lP.y-.03*lP.x*lP.x*step(0.,lP.x))*4.2)-.5));al=mix(al,vec3(.62,.44,.24),smoothstep(1.55,1.75,lP.y-.035*lP.x*lP.x)*.7);c=al*(uLc*sat(nl)*sh+uAmb*(.6+.4*N.y)+uLc*vec3(.6,.36,.2)*.12);}
  else if(T<1.5){vec3 al=vec3(.70,.58,.40);c=al*(uLc*sat(nl)*sh+uAmb*.7)+uLc*pow(sat(dot(reflect(rd,N),uL)),30.)*.5*sh;}
  else if(T<2.5){float st=smoothstep(.02,.05,abs(fract(wU.y*9.)-.5));vec3 al=mix(vec3(.07,.26,.30),vec3(.13,.42,.44),n);float bd=step(.80,wU.y)+step(abs(wU.y-.5),.035);al=mix(al,vec3(.86,.62,.36),sat(bd));al*=.82+.18*st;c=al*(uLc*(sat(nl)*.75+sat(-dot(wN,uL))*.0+.30*sat(abs(nl))+pow(sat(dot(rd,uL)),4.)*.8)*sh+uAmb*.85);}
  else if(T<3.5)c=vec3(1.,.50,.18)*mix(.6,7.,uNight);
  else{vec3 al=mix(vec3(.16,.09,.07),vec3(.34,.20,.13),n);c=al*(uLc*sat(nl*.85+.15)*sh+uAmb*(.6+.4*N.y)+uLc*vec3(.6,.36,.2)*.10);c+=uLc*al*pow(1.-sat(dot(N,V)),3.)*sat(dot(rd,uL)+.3)*1.2*sh;}}
 o=vec4(min(c,vec3(200.)),1.);oD=vec4(t,0.,0.,1.);}`;
const SHF = H0 + `in vec3 wP;in vec3 wN;in vec4 wU;in vec3 lP;uniform int uKind;layout(location=0) out vec4 o;void main(){if(uKind==1){float d=ign(gl_FragCoord.xy);if(d>.70+.3*step(wU.x,.3)||wU.x>.985)discard;}o=vec4(0);}`;
/* rubans face caméra : cordes, filaments, éclairs */
const RV = H0 + `in vec4 aA;in vec4 aB;in vec2 aC;uniform mat4 uVP;uniform vec3 uRo;uniform float uTime,uPix,uKindR,uWs,uShw;uniform vec4 uO,uM;uniform vec3 uVel;out vec3 wP;out vec2 vC;out float vW;out float vS;
/* aA=(ancre.xyz, longueur)  aB=(cible.xyz ou phase, rayon)  aC=(s, côté) */
vec3 pos(float s){vec3 p;if(uKindR<.5){p=mix(aA.xyz,aB.xyz,s);float L=length(aB.xyz-aA.xyz);vec3 d=normalize(aB.xyz-aA.xyz),n=normalize(cross(d,vec3(0,0,1)));float f=aA.w;p+=vec3(0,0,1)*sin(s*PI*(1.+floor(f*3.)))*sin(uTime*(17.+f*31.)+f*40.)*.55*uWs;p.y-=L*.006*4.*s*(1.-s);p*=uM.x;}
 else if(uKindR<1.5){float t=uTime*uM.z+uM.w*6.;float l=aA.w*uM.x;p=aA.xyz*uM.x;float k=pow(s,1.15);p.x-=k*l*.78;p.y-=k*l*(.34-.14*s)+0.;float ph=aB.x*6.283;p.y+=l*.075*s*sin(t*1.5-s*8.+ph)+l*.03*s*sin(t*2.7-s*19.+ph*2.);p.z+=l*.085*s*sin(t*1.13-s*6.4+ph*1.7)+aA.z*uM.x*s*.5;}
 else p=mix(aA.xyz,aB.xyz,s);
 if(uKindR>1.5)return p;float c=cos(uM.y),q=sin(uM.y);return vec3(c*p.x-q*p.z,p.y,q*p.x+c*p.z)+uO.xyz;}
void main(){float s=aC.x;vec3 p=pos(s),e=pos(min(s+.01,1.))-pos(max(s-.01,0.));vec3 V=p-uRo;float t=length(V);vec3 sd=normalize(cross(e,uShw>.5?uVel:V));float w=aB.w*(uKindR>.5&&uKindR<1.5?uM.x*(1.-.8*s)*(1.+1.4*exp(-pow((fract(s*9.)-.5)*7.,2.))):uKindR<.5?uM.x:1.);float mn=t*uPix*.75;if(uShw>.5)mn=.8;vW=min(1.,w/mn);w=max(w,mn);p+=sd*aC.y*w;wP=p;vC=aC;vS=aB.x;gl_Position=uVP*vec4(p,1.);}`;
const RF = H0 + `in vec3 wP;in vec2 vC;in float vW;in float vS;layout(location=0) out vec4 o;layout(location=1) out vec4 oD;uniform float uKindR,uSeed;uniform vec4 uM;
` + SCN + `void main(){float cv=vW*(uKindR>1.5?1.:1.);if(ign(gl_FragCoord.xy+uSeed*vec2(5.588,3.37))>cv)discard;float t=length(wP-uRo);vec3 rd=(wP-uRo)/t,c;float ss=stormSh(wP);float fw=pow(sat(dot(rd,uL)),4.);
 if(uKindR<.5)c=vec3(.72,.60,.46)*(uLc*(.34+.9*fw)*ss+uAmb*.8);
 else if(uKindR<1.5){float nd=exp(-pow((fract(vC.x*9.)-.5)*7.,2.));c=mix(vec3(.80,.45,.36),vec3(.95,.66,.50),vC.x)*(uLc*(.36+1.5*fw)*ss+uAmb*.8);float pu=pow(.5+.5*sin(uTime*2.*uM.z-vC.x*12.+vS*30.),4.);c+=mix(vec3(.12,.80,.90),vec3(1.,.40,.80),fract(vS*7.))*nd*(.25+pu*1.7)*uNight*.42;}
 else c=vec3(.75,.83,1.)*uFlash*26.;
 o=vec4(c,1.);oD=vec4(t,0.,0.,1.);}`;
const RSH = H0 + `in vec3 wP;in vec2 vC;in float vW;in float vS;layout(location=0) out vec4 o;void main(){if(ign(gl_FragCoord.xy)>vW*1.6)discard;o=vec4(0);}`;
/* grains emportés : traits instanciés, posés sur le relief dans le vertex shader */
const PV = H0 + `uniform mat4 uVP;uniform sampler2D uTa,uTb;uniform vec3 uRo;uniform vec2 uWind;uniform float uTime,uWs,uBox,uPix,uInS;out vec2 q;out float al;out float dt;out vec3 wP;
vec2 mac(vec2 p){return vec2(.93+.17*sin(p.x*.00037+1.7*sin(p.y*.00029))*sin(p.y*.00041+2.),16.*sin(p.x*.00023+.8)*sin(p.y*.00027+.3)+16.);}
void main(){int id=gl_InstanceID,c=gl_VertexID;vec2 e=vec2(c&1,c>>1);vec2 r=h22(vec2(float(id&1023),float(id>>10)+.5)),r2=h22(r*917.+3.);float sp=(5.+9.*r2.x)*uWs*1.35;vec2 w=uWind,pw=vec2(-w.y,w.x);vec2 b=(r-.5)*uBox;b.x+=uTime*sp;vec2 C=vec2(dot(uRo.xz,w),dot(uRo.xz,pw));vec2 g=mod(b-C+uBox*.5,uBox)-uBox*.5+C;g.y+=.35*sin(uTime*2.+r.x*40.)*r2.y;
 vec2 xz=w*g.x+pw*g.y;vec2 m=mac(xz);vec4 A=textureLod(uTa,xz/6144.,0.),B=textureLod(uTb,xz/6144.,0.);float hop=.02+pow(r2.y,5.)*mix(1.1,5.,uInS)*abs(sin(uTime*(3.+r.y*4.)+r.x*50.));float y=A.r*m.x+m.y+hop;float pl=0.;if(B.b>1.&&B.b<60.){y=A.r*m.x+m.y+A.a+B.b*.249*.9+(r2.y-.5)*(.5+B.b*.12);pl=1.;}
 vec3 p=vec3(xz.x,y,xz.y);vec3 V=p-uRo;float t=length(V);float ln=sp*.020*(1.+.6*r2.x);vec3 d=normalize(vec3(w.x,A.y*w.x*m.x+A.z*w.y*m.x,w.y));vec3 sd=normalize(cross(d,V));float wd=max(.0016+.0014*r.x,t*uPix*.55);p+=d*(e.x-.5)*ln+sd*(e.y-.5)*wd*2.;al=min(1.,(.0030/wd)*3.)*smoothstep(uBox*.5,uBox*.25,t)*smoothstep(1.,3.5,t)*smoothstep(.2,.8,uWs)*mix(1.,.20,pl);q=e*2.-1.;dt=t;wP=p;gl_Position=uVP*vec4(p,1.);}`;
const PF = H0 + `in vec2 q;in float al;in float dt;in vec3 wP;layout(location=0) out vec4 o;
` + SCN + `uniform sampler2D uD;void main(){float d=texture(uD,gl_FragCoord.xy/uRes).r;if(dt>d+.03)discard;vec4 B=texture(uTb,wP.xz/TILE);vec2 m=mac(wP.xz);float sh=smoothstep(-.4,.4,wP.y-(texture(uTa,wP.xz/TILE).r*m.x+m.y+B.r))*stormSh(wP);vec3 rd=normalize(wP-uRo);float f=pow(sat(dot(rd,uL)*.5+.5),4.);vec3 c=vec3(.92,.66,.42)*(uLc*(.32+1.7*f)*sh+uAmb*.8);float a=al*exp(-q.x*q.x*2.2-q.y*q.y*2.);o=vec4(c*a,a*.55);}`;

/* ---------- développement de l'image ---------- */
const TAA = HEAD + `uniform sampler2D uC,uP,uD;uniform vec3 uRo,uFw,uRt,uUp,pRo,pFw,pRt,pUp;uniform vec2 uTan,pTan,uRes;uniform float uK;
vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 it(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),1e-4);}
vec3 cub(vec2 u){vec2 s=u*uRes,p=floor(s-.5)+.5,f=s-p;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2;vec2 t0=(p-1.)/uRes,t3=(p+2.)/uRes,t12=(p+w2/w12)/uRes;return max(texture(uP,vec2(t12.x,t0.y)).rgb*w12.x*w0.y+texture(uP,vec2(t0.x,t12.y)).rgb*w0.x*w12.y+texture(uP,t12).rgb*w12.x*w12.y+texture(uP,vec2(t3.x,t12.y)).rgb*w3.x*w12.y+texture(uP,vec2(t12.x,t3.y)).rgb*w12.x*w3.y,0.)/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y);}
void main(){vec2 px=1./uRes;vec3 c=tm(texture(uC,v).rgb),m=vec3(0),m2=vec3(0);float d=1e9;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 u=v+vec2(x,y)*px;vec3 s=tm(texture(uC,u).rgb);m+=s;m2+=s*s;d=min(d,texture(uD,u).r);}m/=9.;vec3 sg=sqrt(max(m2/9.-m*m,0.));vec2 n=v*2.-1.;vec3 rd=normalize(uFw+uRt*n.x*uTan.x+uUp*n.y*uTan.y);vec3 q=d>5e4?rd:uRo+rd*d-pRo;float z=dot(q,pFw);vec2 h=vec2(dot(q,pRt),dot(q,pUp))/z/pTan*.5+.5;float ok=step(0.,z)*step(0.,h.x)*step(h.x,1.)*step(0.,h.y)*step(h.y,1.);vec3 H=tm(cub(h));H=clamp(H,m-sg*1.35,m+sg*1.35);float k=uK*ok;o=vec4(it(mix(c,H,k)),1.);}`;
const DOF = HEAD + `uniform sampler2D uC,uD;uniform vec2 uRes;uniform float uFoc,uAp;float coc(float d){return clamp(uAp*abs(d-uFoc)/max(d,.05)/max(uFoc,.05),0.,1.)*uRes.y*.022;}void main(){float d0=texture(uD,v).r,c0=coc(d0);vec3 s=texture(uC,v).rgb;float w=1.;float R=0.;float mx=uRes.y*.022;for(int i=0;i<56;i++){float r=sqrt((float(i)+.5)/56.)*mx,a=float(i)*2.39996;vec2 u=v+vec2(cos(a),sin(a))*r/uRes;float d=texture(uD,u).r,c=coc(d);if(d>d0)c=min(c,c0*1.5);float k=smoothstep(r-1.5,r+1.5,c);s+=min(texture(uC,u).rgb,vec3(30.))*k;w+=k;}o=vec4(s/w,1.);}`;
const DOWN = HEAD + `uniform sampler2D uC;uniform vec2 uPx;void main(){vec3 s=min(texture(uC,v).rgb,vec3(60.))*4.;s+=texture(uC,v+uPx*vec2(1,1)).rgb+texture(uC,v+uPx*vec2(-1,1)).rgb+texture(uC,v+uPx*vec2(1,-1)).rgb+texture(uC,v+uPx*vec2(-1,-1)).rgb;o=vec4(min(s/8.,vec3(60.)),1.);}`;
const UPS = HEAD + `uniform sampler2D uC,uB;uniform vec2 uPx;uniform float uK;void main(){vec3 s=vec3(0);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)s+=texture(uB,v+vec2(x,y)*uPx).rgb*float((2-abs(x))*(2-abs(y)));o=vec4(texture(uC,v).rgb+s/16.*uK,1.);}`;
const FINAL = HEAD + `uniform sampler2D uC,uB,uD;uniform float uExp,uBloom,uSeed,uBar,uFade,uHeat,uTime,uFlr;uniform vec2 uRes,uSp;uniform sampler3D uN;
vec3 aces(vec3 x){mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 u=v;float d=texture(uD,v).r;if(uHeat>.01){vec2 n=texture(uN,vec3(v*vec2(9.,22.)-vec2(0.,uTime*.55),uTime*.12)).ba-.5;u+=n*vec2(.6,1.)*.0024*uHeat*smoothstep(250.,2600.,d)*step(d,5e4);}
 vec2 q=u-.5,p=1./uRes;vec3 c;float ca=.0011*dot(q,q)*4.;c.r=texture(uC,u-q*ca).r;c.g=texture(uC,u).g;c.b=texture(uC,u+q*ca).b;vec3 bl=(texture(uC,u+vec2(p.x,0)).rgb+texture(uC,u-vec2(p.x,0)).rgb+texture(uC,u+vec2(0,p.y)).rgb+texture(uC,u-vec2(0,p.y)).rgb)*.25;c=max(c+(c-bl)*.28/(1.+c*uExp*2.),0.);
 c+=texture(uB,u).rgb*uBloom;
 // reflets d'objectif : traînée anamorphique et fantômes
 if(uFlr>.001){float as=uRes.x/uRes.y;vec2 k=(v-uSp)*vec2(as,1.);vec3 f=vec3(1.,.62,.34)*exp(-abs(k.y)*150.)*exp(-abs(k.x)*2.1)*.40;vec2 cs=(vec2(.5)-uSp)*vec2(as,1.);for(int i=0;i<4;i++){float fi=float(i);vec2 g=k-cs*(.7+fi*.45);float r=.03+.022*fi;f+=mix(vec3(1.,.5,.25),vec3(.35,.7,.8),fi/3.)*smoothstep(r,r*.82,length(g))*.018*(1.+smoothstep(r*.7,r,length(g)));}c+=f*uFlr/uExp;}
 c*=uExp*(1.-.62*dot(q,q));c=aces(c*1.24);c=mix(c,c*c*(3.-2.*c),.38);float l=dot(c,vec3(.25,.62,.13));c=mix(vec3(l),c,1.10);c=mix(c,c*vec3(1.03,1.,.95)+vec3(.0,.004,.010)*(1.-l),.6);c=pow(max(c,0.),vec3(1./2.2));c+=(h(gl_FragCoord.xy+uSeed)-.5)*.022;c*=uFade;c*=smoothstep(uBar-.0015,uBar,v.y)*smoothstep(uBar-.0015,uBar,1.-v.y);o=vec4(c,1.);}`;
