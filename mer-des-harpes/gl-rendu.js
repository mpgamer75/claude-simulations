'use strict';
/* ---------- terrain + ciel ---------- */
const TERRAIN = H0 + `in vec2 v;layout(location=0) out vec4 o;layout(location=1) out vec4 oD;
` + SCN + HEAVEN + `
uniform sampler2D uMc,uMd;uniform float uSteps,uCar,uGl;uniform vec4 uTrk,uPas[48];uniform int uNp;
float hh(vec2 p){float a=hgtL(p),r=rock(p);return max(a,r);}
// pas sûr : la pente d'un tas de sable est bornée par l'angle de repos
float march(vec3 ro,vec3 rd,float far){float t=.05;if(ro.y>215.&&rd.y<0.)t=min((ro.y-215.)/-rd.y,far);float lx=length(rd.xz);if(ro.y>215.&&rd.y>=0.&&ro.y>800.)return -1.;
 for(int i=0;i<260;i++){if(float(i)>=uSteps)break;vec3 p=ro+rd*t;float k=rkm(p.xz),h=hgtL(p.xz);if(k>0.)h=max(h,rock(p.xz));float d=p.y-h;if(d<max(.0015,t*uPix*.35))return t;float sl=k>0.?2.6:.80;float dn=sl*lx-rd.y;if(dn<=0.)return -1.;t+=max(d/dn,t*uPix*.5);if(t>far||(rd.y>0.&&p.y>900.))return -1.;}
 return rd.y<.02?t:-1.;}
float pathD(float x){return 150.*.00115*cos(x*.00115)+48.*.0041*cos(x*.0041+1.);}
float gfp;float ld(float f){return max(0.,log2(gfp*f*128.));}
vec3 sand(vec3 p,vec3 rd,float t){
 vec2 m=mac(p.xz);vec4 A=texture(uTa,p.xz/TILE),B=texture(uTb,p.xz/TILE);vec2 g=A.yz*m.x;vec3 N=normalize(vec3(-g.x,1.,-g.y)),N0=N;
 float sl=length(g),slip=smoothstep(.50,.62,sl),lee=smoothstep(.3,2.5,A.a);vec2 w=uWind,pw=vec2(-w.y,w.x);vec2 q=vec2(dot(p.xz,w),dot(p.xz,pw));
 float fp=t*uPix/pow(max(dot(N,-rd),.04),.75);gfp=fp;float big=textureLod(uN,vec3(p.xz*.0021,.3),ld(.0021)).b,mid=textureLod(uN,vec3(p.xz*.017,.7),ld(.017)).a;
 // rides éoliennes : 12 cm, puis mégarides de 1,6 m ; absentes de la face d'avalanche
 vec2 bend=vec2(mid-.5,big-.5);vec2 q1=(q+bend*vec2(1.6,.8))/4.1,q2=(q+vec2(big-.5)*vec2(17.,7.)+(mid-.5)*1.6)/53.;float lr=max(0.,log2(fp*1024./4.1)),loin=smoothstep(.030,.13,fp);vec3 r1=mix(textureLod(uRip,q1,lr),textureLod(uRip,q1*.83+vec2(.37,.61),lr),smoothstep(.42,.58,textureLod(uN,vec3(p.xz*.045,.15),ld(.045)).b)).xyz*2.-1.;r1.z*=1.-loin;vec3 r2=textureLod(uRip,q2,max(0.,log2(fp*1024./53.))).xyz*2.-1.;
 float a1=(1.-slip)*(1.-.75*lee)*smoothstep(.14,.74,mid*.6+big*.55),a2=(1.-slip)*(1.-.8*lee)*(.25+.75*smoothstep(.36,.62,big));
 // deux échelles intermédiaires : 40 cm et 19 m, pour que le sable garde du grain à toute distance
 vec2 q3=(q+bend*vec2(3.,1.6))/14.3,q4=(q+vec2(big-.5)*vec2(60.,30.))/640.;vec3 r3=textureLod(uRip,q3,max(0.,log2(fp*1024./14.3))).xyz*2.-1.,r4=textureLod(uRip,q4,max(0.,log2(fp*1024./640.))).xyz*2.-1.;
 vec2 dn=r1.xy*.60*a1+r3.xy*.20*a1*smoothstep(.004,.03,fp)+r2.xy*.10*a2+r4.xy*.13*(1.-slip)*(1.-.7*lee);vec2 gr=vec2(0.);
 // coulées de grains sur la face raide : langues qui descendent la pente, dans deux secteurs de direction fondus (sinon le motif s'enroule)
 float av=.5,av2=.5;if(slip>.01){float se=atan(-g.y,-g.x)/.42,s0=floor(se),fs=smoothstep(.15,.85,se-s0);av=av2=0.;for(int k=0;k<2;k++){float an=(s0+float(k))*.42,pd=k==0?1.-fs:fs;if(pd<.01)continue;vec2 dw=vec2(cos(an),sin(an)),pp=vec2(-dw.y,dw.x),qs=vec2(dot(p.xz,pp),dot(p.xz,dw));
  float a0=textureLod(uN,vec3(qs*vec2(.11,.013),.2),ld(.11)).a,b0=textureLod(uN,vec3(qs*vec2(.47,.05)+a0*.3,.6),ld(.47)).a,c0=textureLod(uN,vec3(qs*vec2(2.1,.22)+b0*.2,.4),ld(2.1)).a;float dv=(textureLod(uN,vec3((qs+vec2(1.2,0.))*vec2(.11,.013),.2),ld(.11)).a-a0)*1.3+(textureLod(uN,vec3((qs+vec2(.3,0.))*vec2(.47,.05)+a0*.3,.6),ld(.47)).a-b0)*.75+(textureLod(uN,vec3((qs+vec2(.07,0.))*vec2(2.1,.22)+b0*.2,.4),ld(2.1)).a-c0)*.55;gr+=pp*dv*slip*pd;av+=a0*pd;av2+=(b0*.6+c0*.4)*pd;}}
 vec2 d2=w*dn.x+pw*dn.y;
 // grain
 float gn=0.;if(t<22.){float k=exp(-t*.22);vec2 gq=p.xz*340.;gn=(h21(floor(gq))-.5)*k;d2+=(h22(floor(gq))-.5)*.50*k;}
 // traces de la caravane
 float trk=0.;if(uCar>.5){float dx=p.x-uTrk.x;if(dx<4.&&dx>-1500.&&t<900.){float L=(p.z-path(p.x))/sqrt(1.+pow(pathD(p.x),2.));for(int i=0;i<3;i++){float off=float(i-1)*7.5;float l=abs(L-off);float c=smoothstep(.34+fp,.10,abs(l-1.55))+.6*smoothstep(.3+fp,.05,l);trk+=c;}trk=min(trk,1.)*exp(dx*.0016)*(1.-slip);d2+=vec2(0.,1.)*trk*.35*sign(p.z-path(p.x));}}
 // traces de pas : talon, semelle, bourrelet de sable autour ; le vent les comble
 float pas=0.;if(t<48.)for(int i=0;i<uNp;i++){vec4 k=uPas[i];vec2 e=p.xz-k.xy;if(dot(e,e)>.10)continue;vec2 u=vec2(cos(k.z),sin(k.z)),l=vec2(dot(e,u),dot(e,vec2(-u.y,u.x))),a=(l-vec2(.055,0.))/vec2(.110,.054),b=(l+vec2(.100,0.))/vec2(.058,.045);float ra=length(a),rb=length(b);vec2 g2=ra<rb?a/(max(ra,.02)*vec2(.110,.054)):b/(max(rb,.02)*vec2(.058,.045));
  float x=min(ra,rb),s=sat((x-.62)/.46),bo=(x-1.24)/.17,dh=.017*6.*s*(1.-s)/.46-.006*2.*bo/.17*exp(-bo*bo);dh*=k.w*smoothstep(.09,.02,fp);d2+=(u*g2.x+vec2(-u.y,u.x)*g2.y)*clamp(dh,-.05,.05);pas=max(pas,(1.-s*s*(3.-2.*s))*k.w);}
 N=normalize(N-vec3(d2.x+gr.x,0.,d2.y+gr.y));
 vec3 V=-rd;float ndv=max(dot(N,V),1e-3),ndl=dot(N,uL),nl0=dot(N0,uL);
 // couleur : quartz enrobé d'oxydes ; minéraux lourds dans les creux des rides
 vec3 alb=mix(vec3(.62,.335,.165),vec3(.80,.50,.275),sat(.15+.8*big+.25*(mid-.5)+gn*.7));alb=mix(alb,vec3(.86,.60,.38),.35*slip*sat(av*1.8-.4));alb*=1.+slip*(av2-.5)*.26;alb*=1.-.05*a1*loin;alb*=1.-.34*a1*sat(-r1.z*1.5)-.10*a2*sat(-r2.z*1.4)-.09*a1*sat(-r3.z*1.4)*smoothstep(.004,.03,fp);alb=mix(alb,alb*vec3(.80,.72,.68),min(1.,trk*.7+pas*.75));alb*=1.+gn*.5;
 float shd=1.-smoothstep(.02,.55+B.a*.0035,B.r);float ms=meshSh(p,.0011),ss=stormSh(p);vec3 vis=voileT(p,1.1)*(shd*ms*ss);
 // diffusion rugueuse (Oren-Nayar simplifié) + transmission rasante des crêtes
 float s2=dot(V,uL)-ndl*ndv;float on=sat(ndl)*(.88+.30*s2*(s2>0.?1./max(max(ndl,ndv),.12):1.)*.6);on*=mix(1.,smoothstep(-.03,.12,nl0),.85);
 vec3 c=alb*uLc*on*vis;
 float back=pow(sat(dot(rd,uL)),5.);c+=uLc*vec3(1.,.55,.28)*back*pow(1.-ndv,3.)*.20*(shd*.7+.3*exp(-B.r*.4))*ms*ss;
 vec3 am=dome(N)*B.g*(1.-.30*a1*sat(-r1.z*1.4));am+=uLc*vec3(.62,.36,.20)*.115*(.5+.5*sat(-dot(N0.xz,uL.xz)*2.))*B.g*ss;// lumière renvoyée par le sable
 c+=alb*am*1.05;
 // éclats : facettes de quartz orientées au hasard
 float gs=max(.0045,exp2(ceil(log2(fp*1.6))));if(uGl>.01&&gs<.04){for(int k=0;k<2;k++){vec2 gc=p.xz/gs/(k==0?1.:2.3);vec2 id=floor(gc),f=fract(gc)-.5;vec2 r=h22(id+float(k)*17.);if(h21(id*1.3+5.)>.80){vec3 n=normalize(vec3(r.x-.5,.42,r.y-.5));n=normalize(n+N*.55);vec3 hv=normalize(uL+V);float sp=pow(max(dot(n,hv),0.),420.);c+=uLc*sp*vis*uGl*13.*exp(-t*.045)*smoothstep(.30,.04,length(f))*mix(vec3(1.,.85,.6),vec3(.8,.9,1.),r.x);}}}
 // serpents de sable : filets de grains qui ondulent au ras du sol, par bouffées
 float raf=smoothstep(.40,.64,textureLod(uN,vec3(q.x*.0036-uTime*uWs*.030,q.y*.010,.5),ld(.010)).b),nf=textureLod(uN,vec3(q.x*.020-uTime*uWs*.17,q.y*.26+(big-.5)*1.5+(mid-.5)*.35,.35+uTime*.05),ld(.26)).a,nette=smoothstep(.17,.04,fp);
 float ser=mix(.24,pow(sat(1.-abs(nf*2.-1.)*3.0),1.6),nette)*(.45+.55*textureLod(uN,vec3(q.x*.05-uTime*uWs*.52,q.y*.5,.8),ld(.5)).b*1.4);float sv=ser*raf*smoothstep(.22,1.,uWs)*(1.-lee)*.62*(1.-exp(-t*.14));c=mix(c,vec3(.88,.63,.41)*(uLc*vis*(.34+.60*pow(sat(dot(rd,uL)*.5+.5),3.))+uAmb*.85),sv);
 c+=alb*vec3(.65,.75,1.)*uFlash*.4*3e4/(3e4+dot(p-uFlP,p-uFlP))*(.4+.6*sat(dot(N,normalize(uFlP-p))));return c;}
vec3 rockC(vec3 p,vec3 rd,float t){float e=max(8.,t*.002);vec3 N=normalize(vec3(hh(p.xz-vec2(e,0))-hh(p.xz+vec2(e,0)),2.*e,hh(p.xz-vec2(0,e))-hh(p.xz+vec2(0,e))));float n=texture(uN,p*vec3(.004,.021,.004)).a,n2=texture(uN,p*.03).b;N=normalize(N+(vec3(n2,.5,n)-.5)*.7);
 vec3 a=mix(vec3(.30,.15,.095),vec3(.56,.31,.19),smoothstep(.3,.7,n));a=mix(a,vec3(.72,.44,.25),smoothstep(.72,.95,N.y));vec3 L=uL;float s=1.;for(int i=1;i<6;i++){vec3 q=p+L*float(i*i)*22.;s=min(s,smoothstep(-24.,10.,q.y-hh(q.xz)));}return a*(uLc*sat(dot(N,L))*s*stormSh(p)+uAmb*(.55+.45*N.y));}
void main(){vec3 rd=ray(v),ro=uRo;vec4 mc=texture(uMc,v);float md=texture(uMd,v).r;float far=mc.a>.5?md:30000.;float t=march(ro,rd,far);vec3 c;float d;
 if(t>0.){vec3 p=ro+rd*t;c=rock(p.xz)>hgt(p.xz)-.5?rockC(p,rd,t):sand(p,rd,t);d=t;c=haze(c,rd,t,p.y);}
 else if(mc.a>.5){c=haze(mc.rgb,rd,md,0.);d=md;}
 else{c=heaven(rd);d=60000.;}
 o=vec4(min(c,vec3(300.)),1.);oD=vec4(d,0.,0.,1.);}`;

/* ---------- volumétrique : poussière, panaches de crête, rayons, mur de tempête ---------- */
const VOL = HEAD + SCN + `uniform sampler2D uD;uniform float uSeed,uNs,uNt,uNl;uniform vec4 uLit[8],uSil;
vec4 gst(vec3 p,float tc){vec2 w=uWind,m=mac(p.xz);vec4 A=textureLod(uTa,p.xz/TILE,0.),B=textureLod(uTb,p.xz/TILE,0.);float h=A.r*m.x+m.y,y=p.y-h;float d=0.;vec2 q=vec2(dot(p.xz,w),dot(p.xz,vec2(-w.y,w.x)));
 float n=texture(uN,vec3(q.x*.011-uTime*uWs*.12,p.y*.03,q.y*.05)).a;float ws=smoothstep(.25,1.1,uWs);
 d+=ws*exp(-max(y,0.)*.65)*smoothstep(.42,.70,n)*.050*smoothstep(2.,14.,tc); // nappe
 // panache qui prolonge la crête sous le vent
 if(B.b>1.&&B.b<170.){float Y=h+A.a+B.b*.249*.86;float th=1.7+B.b*.10;float n2=texture(uN,vec3(q.x*.021-uTime*uWs*.23,p.y*.06,q.y*.085)).a;d+=ws*exp(-pow((p.y-Y)/th,2.))*exp(-B.b/62.)*smoothstep(.36,.66,n2*.7+n*.3)*.42*smoothstep(1.5,9.,A.a+B.b*.249)*smoothstep(1.,14.,B.b)*smoothstep(25.,160.,tc)*.085;}
 return vec4(d,h,h+B.r,B.b);}
/* mur de sable : profondeur sous une surface bourgeonnante, en mètres (négative dehors). Le nez est presque vertical, le sommet bascule en arrière ;
   des lobes de 350 m portent des bourgeons de 90, 45, 20 puis 5 m, qui montent en roulant */
float gCav;float mur(vec3 p,int fin,out float hm){vec2 w=uWind;float x=40.-frnt(p.xz),z=dot(p.xz,vec2(-w.y,w.x));hm=1500.+230.*sin(z*.0011+uFront.x*.0002+.6)+130.*sin(z*.0031+1.9);if(x<-560.||p.y>hm*1.45)return -240.;
 float u=1.-clamp(x/1100.,0.,1.),y=max(p.y,0.)/hm,g=length(vec2(.00209*pow(u,1.3),2.4/hm*pow(y,1.4)));float d=(1.-pow(u,2.3)-pow(y,2.4))/max(g,7e-4);if(x<0.)d=min(d,x);
 vec3 q=vec3(dot(p.xz,w)-uFront.x*.84+p.y*.28,p.y-uTime*8.,z);float a=texture(uN,q*.00070).r;d+=(a-.63)*640.;
 if(fin>0){float b=texture(uN,q*.0026+a*.25).r;d+=(b-.62)*250.;if(fin>1){float c=texture(uN,q*vec3(.0090,.0082,.0090)+b*.18).r;d+=(c-.60)*88.;if(fin>2){float e=texture(uN,q*.031+c*.1).g;d+=(e-.5)*24.;gCav=sat((a-.40)*1.3)*.30+sat((b-.36)*1.9)*.38+sat((c-.34)*1.8)*.26+sat((e-.3)*1.6)*.14;}}}return d;}
float dens(float d,float y){return smoothstep(0.,mix(26.,300.,y*y),d);}
void main(){vec3 rd=ray(v),ro=uRo;float D=texture(uD,v).r;float j=fract(ign(gl_FragCoord.xy)+uSeed*.61803399);vec3 L=vec3(0);float T=1.;float mu=dot(rd,uL);
 float g=.72,hg=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.17+.42;hg*=1.-.62*uNight;float far=min(D,7000.);
 float inS=uStorm*sat((-frnt(ro.xz)+40.)/300.);
 float t0=.6,lr=log(far/t0)/uNs;for(int i=0;i<64;i++){if(float(i)>=uNs||T<.02)break;float a=t0*exp(lr*float(i)),b=t0*exp(lr*float(i+1)),t=mix(a,b,j),dt=b-a;if(t>D)break;vec3 p=ro+rd*t;
  float ys=p.y;if(ys>420.&&rd.y>0.)break;vec4 G=t<1500.?gst(p,t):vec4(0.,hgtL(p.xz),hgtL(p.xz)+textureLod(uTb,p.xz/TILE,0.).r,0.);float base=2.6e-5*(1.-.55*uNight)*exp(-max(p.y-20.,0.)/95.)*(1.+2.*uWs);float den=base+G.x*.55;vec3 vt=t<1800.?voileT(p,2.6):vec3(1);
  if(uSil.z>0.&&t<900.){float dx=p.x-uSil.x,q=p.x-uSil.y;if(dx<3.&&q>-190.){float l=abs(p.z-path(p.x)),hy=max(p.y-G.y,0.);den+=uSil.z*.10*exp(-hy/(.7+.022*max(-dx,0.)))*exp(-l*l/110.)*smoothstep(3.,-5.,dx)*exp(min(q,0.)/70.)*smoothstep(.36,.66,texture(uN,vec3(p.x*.045-uTime*.35,p.y*.10,p.z*.09)).a);}}
  if(uStorm>0.&&inS<1.){float s=frnt(p.xz),hy=max(p.y-G.y,0.);if(s>0.&&s<620.)den+=uStorm*(1.-inS)*.020*exp(-hy/(5.+22.*sat(1.-s/300.)))*smoothstep(620.,60.,s)*smoothstep(.34,.62,texture(uN,vec3(dot(p.xz,uWind)*.006-uTime*.55,p.y*.02,p.z*.011)).a);}
  if(inS>0.){vec3 q=p*vec3(.012,.02,.012);q.xz-=uWind*uTime*.42;den+=inS*(.004+.020*smoothstep(.38,.72,texture(uN,q).a)*exp(-max(p.y-G.y,0.)*.012));}
  float vs=smoothstep(-1.5,1.5,p.y-G.z)*meshSh(p,.0016)*stormSh(p);vec3 li=vec3(.92,.66,.44)*(uLc*vt*hg*vs+uAmb*.95);li=mix(li,li*vec3(1.05,.86,.66),inS);li+=uLc*vec3(1.,.46,.17)*inS*(.16+.22*pow(sat(mu*.5+.5),4.))*(.45+.55*sat((p.y-G.y)/60.+.2));
  li+=vec3(.6,.72,1.)*uFlash*.3*9e4/(9e4+dot(p-uFlP,p-uFlP));
  for(int k=0;k<8;k++){if(uLit[k].w<=0.)break;vec3 e=uLit[k].xyz-p;li+=vec3(1.,.52,.20)*uLit[k].w/(1.+dot(e,e)*.5);}
  float al=1.-exp(-den*dt);L+=T*al*li;T*=1.-al;}
 // mur de sable : on saute dans le vide, on ralentit dans la matière
 if(uStorm>0.&&inS<1.){float s0=frnt(ro.xz),sv=dot(rd.xz,uWind),ta=0.,tb=min(D,24000.);if(s0>560.){if(sv>=-1e-4)tb=-1.;else ta=(s0-560.)/-sv;}if(rd.y>1e-4)tb=min(tb,(2500.-ro.y)/rd.y);tb=min(tb,ta+7000.);
  if(tb>ta&&T>.02){float t=ta+j*30.;for(int i=0;i<96;i++){if(float(i)>=uNt||t>tb||T<.012)break;vec3 p=ro+rd*t;float hm,h2,pas=max(13.,t*.0062),d=mur(p,3,hm);if(d<0.){t+=max(pas*.7,-d*.52);continue;}
   float y=sat(p.y/hm),cav=gCav,dn=dens(d,y),dt=pas*(1.+d*.012);if(dn>.01){
    float tau=0.,k=20.;vec3 l=p;for(int e=0;e<6;e++){if(float(e)>=uNl)break;l+=uL*k;tau+=dens(mur(l,e<2?2:1,h2),sat(l.y/hm))*k;k*=2.05;}tau*=.020;
    float cr=exp(-max(d-6.,0.)/70.),up=dens(mur(p+vec3(0,130.,0)-vec3(uWind.x,0,uWind.y)*-40.,1,h2),y);
    vec3 al=mix(vec3(.70,.46,.275),vec3(.86,.65,.44),y),tr=exp(-tau*vec3(.88,1.,1.16))*.86+exp(-tau*vec3(.17,.23,.31))*.26;float ph=.62+hg*.55;cav*=cav;
    vec3 li=al*(uLc*tr*ph+uAmb*vec3(1.10,.94,.76)*(.34+1.05*y)*(.25+.75*cr)*(1.-.60*up)*(.22+1.35*cav)+uLc*vec3(.60,.36,.20)*.20*exp(-y*4.)*cr*cav);li*=.80+.30*cav;
    vec3 e=p-uFlP;float r2=dot(e,e);li+=vec3(.62,.70,1.)*uFlash*(4.5e4/(4.5e4+r2)+.05*exp(-r2*1e-6))*.6;
    float ext=1.-exp(-dn*dt*.020*uStorm*(1.-inS)),hz=1.-exp(-pow(t/uVis,1.15));li=mix(li,sky(normalize(vec3(rd.x,.02+max(rd.y,0.),rd.z)))*.94,hz);L+=T*ext*li;T*=1.-ext;}
   t+=dt;}}}
 o=vec4(L,T);}`;
/* filtre temporel de la passe volumétrique (demi-résolution) */
const VOLT = HEAD + `uniform sampler2D uC,uP,uD;uniform vec3 uRo,uFw,uRt,uUp,pRo,pFw,pRt,pUp;uniform vec2 uTan,pTan,uRes;uniform float uK;
void main(){vec2 px=1./uRes;vec4 c=texture(uC,v),a=c,b=c,m=c;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){if(x==0&&y==0)continue;vec4 s=texture(uC,v+vec2(x,y)*px*1.5);a=min(a,s);b=max(b,s);m+=s;}m/=9.;vec2 n=v*2.-1.;vec3 rd=normalize(uFw+uRt*n.x*uTan.x+uUp*n.y*uTan.y);vec3 q=uRo+rd*min(texture(uD,v).r,3000.)-pRo;float z=dot(q,pFw);vec2 h=vec2(dot(q,pRt),dot(q,pUp))/z/pTan*.5+.5;float k=uK*step(0.,z)*step(0.,h.x)*step(h.x,1.)*step(0.,h.y)*step(h.y,1.);vec4 H=clamp(texture(uP,h),mix(m,a,1.1),mix(m,b,1.1));o=mix(mix(c,m,.22),H,k);}`;
const COMBINE = HEAD + `uniform sampler2D uC,uV,uD;uniform vec2 uVr;void main(){vec4 c=texture(uC,v);float d=texture(uD,v).r;vec2 q=v*uVr-.5,f=fract(q),i=floor(q);vec4 s=vec4(0);float w=0.;for(int k=0;k<4;k++){vec2 e=vec2(k&1,k>>1);vec2 u=(i+e+.5)/uVr;float dd=texture(uD,u).r;float a=mix(1.-f.x,f.x,e.x)*mix(1.-f.y,f.y,e.y)*(.0005+1./(1.+abs(dd-d)/(.03*d+.2)));s+=texture(uV,u)*a;w+=a;}s/=w;o=vec4(c.rgb*s.a+s.rgb,1.);}`;

/* ---------- objets : harpes, voiles vivantes, esquifs, filaments ---------- */
/* membrane des voiles : nervures à trois ordres, épaisseur, couleur filtrée (partagé par l'image et par la carte de lumière) */
const NERV = `
float nervures(float r,float a,out float rn,out float rf){float br=abs(fract(a*18./(2.*PI)+.5)-.5),w=.05*(1.-r*.6)+.012,vn=smoothstep(w,w*.3,br);float a2=abs(fract(a*36./(2.*PI)+(r>.45?.5*(1.-smoothstep(.45,.62,r)):0.)+.25)-.5);vn=max(vn,smoothstep(.045,.012,a2)*smoothstep(.42,.5,r)*.75);float a3=abs(fract(a*72./(2.*PI)+.2*sin(r*30.))-.5);vn=max(vn,smoothstep(.07,.02,a3)*smoothstep(.70,.78,r)*.5);
 rn=texture(uN,vec3(cos(a)*r,sin(a)*r,uM.w)*1.4).a;rf=texture(uN,vec3(cos(a)*r,sin(a)*r,uM.w)*5.).a;return max(vn,smoothstep(.06,.0,abs(fract(r*9.+rn*.8)-.5))*.22);}
float ep(float r,float vn,float rf){return mix(.32,2.6,vn)+2.4*smoothstep(.36,.05,r)+rf*.55;}
vec3 peau(float r,float rn){vec3 c=mix(vec3(1.,.55,.30),vec3(.95,.30,.34),sat(rn*1.3-.1));return mix(c,vec3(.55,.75,.72),.35*smoothstep(.55,1.,r)*rn);}
`;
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
/* pierre des harpes : assises décalées de 3,5 m, arêtes mangées par le sable, cannelures, piqûres.
   u = (le long, autour), P en mètres ; renvoie la hauteur, k = (joint, bloc, usure, grain) */
const PIERRE = `
float lodP(float fp,float f){return max(0.,log2(fp*f*128.));}
float relief(vec2 u,vec3 P,float fp,out vec4 k){float R=15.5*pow(max(1.-u.x,0.),.72)+1.1,l=u.x*92.,li=floor(l),al=u.y*12.+mod(li,2.)*.5,ai=mod(floor(al),12.);vec2 f=vec2(fract(l),fract(al)),d=min(f,1.-f)*vec2(3.45,R*.43);
 float n1=textureLod(uN,P*.031,lodP(fp,.031)).a,n2=textureLod(uN,P*.17,lodP(fp,.17)).b,n3=textureLod(uN,P*.83,lodP(fp,.83)).a,id=h21(vec2(li,ai)+3.),g=smoothstep(.95,.16,fp);
 float e=min(d.x,d.y)-(n2-.42)*.8*smoothstep(.36,.66,n1),jt=1.-smoothstep(0.,mix(.10,.62,n1*n1),e);k=vec4(jt*g,id,n1,n2);
 return (-.32*jt+(id-.5)*.14)*g+.05*cos(u.y*452.389)*(1.-n1)*smoothstep(.34,.08,fp)+(n2-.5)*.36+(n3-.5)*.10;}
vec3 ggx(vec3 N,vec3 V,vec3 L,float rg,vec3 F0){float nl=sat(dot(N,L)),nv=max(dot(N,V),.04);vec3 h=normalize(L+V);float nh=sat(dot(N,h)),a=rg*rg,a2=a*a,d=nh*nh*(a2-1.)+1.,k=a*.5;return (F0+(1.-F0)*pow(1.-sat(dot(V,h)),5.))*(a2/(d*d))*nl/(4.*(nv*(1.-k)+k)*(nl*(1.-k)+k));}
`;
const MF = H0 + `in vec3 wP;in vec3 wN;in vec4 wU;in vec3 lP;layout(location=0) out vec4 o;layout(location=1) out vec4 oD;uniform int uKind;uniform float uSeed;uniform vec4 uM;
` + SCN + NERV + PIERRE + `
void main(){vec3 rd=normalize(wP-uRo);float t=length(wP-uRo);vec3 V=-rd,N=normalize(wN);float ss=stormSh(wP);vec3 c;
 if(uKind==0){ // harpes : pierre levée, bagues de bronze
  if(dot(N,V)<0.)N=-N;float s=wU.x,a=wU.y,fp=t*uPix;vec2 ux=dFdx(wU.xy),uy=dFdy(wU.xy);vec3 px=dFdx(wP),py=dFdy(wP),N0=N;float dd=ux.x*uy.y-ux.y*uy.x;vec3 Ts=(px*uy.y-py*ux.y)/dd,Ta=(py*ux.x-px*uy.x)/dd;float ls=length(Ts),la=length(Ta),e=max(.05,fp*1.1);
  vec4 k,q;float h0=relief(wU.xy,wP,fp,k);if(abs(dd)>1e-14&&ls>1.&&la>1.&&ls<4e3&&la<4e3){Ts/=ls;Ta/=la;float hs=relief(wU.xy+vec2(e/ls,0.),wP+Ts*e,fp,q),ha=relief(wU.xy+vec2(0.,e/la),wP+Ta*e,fp,q);N=normalize(N-(Ts*(hs-h0)+Ta*(ha-h0))/e);}
  float jt=k.x,id=k.y,n1=k.z,n2=k.w,vent=dot(N0.xz,-uWind),st=textureLod(uN,vec3(a*16.,s*3.2,.37),lodP(fp,.19)).a;
  // vernis du désert à l'abri, pierre décapée face au sable
  float pat=smoothstep(.34,.72,n1*.78+id*.26-.24*vent+.04);vec3 al=mix(vec3(.66,.585,.465),vec3(.215,.150,.115),pat*.80);al=mix(al,vec3(.52,.28,.15),smoothstep(.46,.78,n2)*.38);al*=.82+.34*id;al*=.86+.28*st;
  // bagues de bronze aux renflements, coulures de vert-de-gris dessous
  float c0=(s-.17)/.13,ci=floor(c0+.5),cr=(c0-ci)*41.34,va=step(-.5,ci)*step(ci,5.5),bg=va*smoothstep(2.0,1.8,abs(cr)),vd=smoothstep(.40,.60,n2*.62+st*.42),co=va*step(cr,0.)*smoothstep(-30.,-2.,cr)*smoothstep(.44,.64,st+.12*smoothstep(-16.,0.,cr))*(1.-bg);al=mix(al,vec3(.19,.36,.30),co*.60);
  float pied=smoothstep(20.,0.,wP.y-hgtL(wP.xz));al=mix(al,vec3(.72,.45,.245),sat(pied*(.35+.7*n2)+jt*.35*(1.-bg)));al=mix(al,vec3(.17,.35,.29),bg);
  float me=bg*(1.-vd),rg=mix(mix(.74,.46,sat(vent)),.36,me),ao=mix(1.,.38,jt)*(.80+.4*(n2-.3)),sh=meshSh(wP+N0*.5,.0009)*ss;vec3 F0=mix(vec3(.04),vec3(.80,.47,.25),me),am=dome(N)*ao;
  c=al*(1.-me)*(uLc*sat(dot(N,uL))*sh+am+uLc*vec3(.62,.36,.20)*.18*sat(.55-N.y*.6)*ss*ao);c+=uLc*ggx(N,V,uL,rg,F0)*sh;
  vec3 rf=reflect(rd,N);c+=mix(uLc*vec3(.50,.29,.15)*.32*ss+uAmb*.3,sky(rf),smoothstep(-.12,.12,rf.y))*(F0+(1.-F0)*pow(1.-max(dot(N,V),0.),5.)*(1.-rg*.75))*ao;
  // veilleuses des bagues : une rangée de fentes
  float ga=a*56.,gc=h21(vec2(floor(ga),ci+7.)),gp=smoothstep(.36,.26,abs(fract(ga)-.5))*smoothstep(1.2,1.05,abs(cr))*step(.30,gc),gm=.36*smoothstep(1.5,.8,abs(cr)),fente=va*mix(gm,gp,smoothstep(.8,.2,fp));
  float pl=.62+.38*sin(uTime*.7-ci*1.05+gc*1.6);c+=vec3(1.,.43,.14)*(fente*(.02+uNight)*1.5+al*va*uNight*.30*exp(-max(abs(cr)-1.6,0.)/3.2)*(1.-fente))*pl;}
 else if(uKind==1){ // voiles : membrane translucide à nervures
  if(dot(N,V)<0.)N=-N;float r=wU.x,a=wU.y,ar=abs(fract(a*18./(2.*PI)+.5)-.5),rn,rf,vn=nervures(r,a,rn,rf),thick=ep(r,vn,rf);vec3 tc=peau(r,rn);
  float nl=dot(N,uL),fw=pow(sat(dot(rd,uL)),6.);float sh=ss;vec3 trs=exp(-thick*(1.-tc)*2.1)*exp(-thick*.28);float tl=sat(-nl)*1.0+.24+fw*3.2;c=uLc*trs*tl*mix(1.15,.60,uNight)*sh;
  vec3 al=mix(vec3(.72,.46,.38),vec3(.90,.70,.55),rf);al=mix(al,vec3(.45,.22,.20),vn*.7);c+=al*(uLc*sat(nl)*.50*sh+uAmb*.62);float fr=pow(1.-sat(dot(N,V)),3.);c+=(uAmb*1.2+uLc*.10*sh)*fr*.7;vec3 hv=normalize(uL+V);c+=uLc*pow(sat(dot(N,hv)),60.)*.45*sh;
  // bioluminescence nocturne
  float nd=smoothstep(.30,.0,length(vec2(fract(r*7.)-.5,(ar)*3.2)))*step(.25,r);float pu=pow(.5+.5*sin(uTime*1.1*uM.z-r*7.+uM.w*20.),3.);vec3 bl=mix(vec3(.03,.70,.90),vec3(.95,.16,.62),smoothstep(.35,.65,rn));c+=bl*(nd*2.6+vn*.32+.05)*(.18+pu)*uNight*.13;
  float cov=mix(.80,1.,max(vn,smoothstep(.4,.1,r)))*(1.-smoothstep(.94,1.,r+rf*.06-.03)*.75);cov=mix(cov,1.,fr*.5);if(ign(gl_FragCoord.xy+uSeed*vec2(5.588,3.37))>cov)discard;}
 else{ // esquifs des sables
  float T=wU.w;if(dot(N,V)<0.)N=-N;float nl=dot(N,uL),sh=mix(1.,meshSh(wP+N*.3,.0006),.75)*ss;float n=texture(uN,lP*.35).a;
  float fp=t*uPix;vec3 sab=uLc*vec3(.60,.36,.20)*.15*sat(.6-N.y*.6)*ss;
  if(T<.5){ // bordé : planches clouées, filet peint
   float y=lP.y-(lP.x>0.?.030:.012)*lP.x*lP.x,pl=y*5.2,sm=abs(fract(pl)-.5),net=smoothstep(.12,.02,fp),id=h11(floor(pl)+floor(lP.x*.31+floor(pl)*.37)*7.),jo=smoothstep(.40,.49,sm)*net,g=textureLod(uN,lP*vec3(.20,2.4,2.4)+id,max(0.,log2(fp*300.))).a,cl=smoothstep(.045,.025,length(vec2((fract(lP.x*1.3)-.5)/1.3,(abs(fract(pl)-.5)-.34)/5.2)))*net;
   N=normalize(N+vec3(0.,(fract(pl)-.5>0.?-1.:1.)*smoothstep(.34,.48,sm)*.55*net,0.)+(g-.5)*.16);vec3 al=mix(vec3(.235,.125,.070),vec3(.50,.305,.175),sat(g*1.3-.2+id*.3));al*=1.-.62*jo;al=mix(al,vec3(.10,.075,.06),cl*.8);
   float hb=lP.y-(1.75+(lP.x>0.?.040:.010)*lP.x*lP.x),dn=step(abs(fract(lP.x*1.7)-.5)*.34,hb+.24)*step(hb,-.03);float ban=smoothstep(-.30,-.285,hb)*smoothstep(0.,-.015,hb);al=mix(al,mix(vec3(.09,.30,.32),vec3(.80,.64,.42),mix(.5,dn,net)),ban*.9);
   c=al*(uLc*sat(dot(N,uL))*sh+dome(N)*1.05+sab)+uLc*ggx(N,V,uL,.42,vec3(.045))*sh;}
  else if(T<1.5){ // pont, mâts, patins : bois clair poli par le sable
   float g=textureLod(uN,lP*vec3(.35,2.2,2.2),max(0.,log2(fp*280.))).a,pt=smoothstep(.75,.95,abs(N.y))*smoothstep(.05,.01,fp)*smoothstep(1.4,1.5,lP.y)*step(lP.y,3.2);vec3 al=mix(vec3(.44,.32,.20),vec3(.76,.63,.44),g);al*=1.-.55*pt*smoothstep(.40,.48,abs(fract(lP.z*5.5)-.5));c=al*(uLc*sat(dot(N,uL))*sh+dome(N)+sab)+uLc*ggx(N,V,uL,.38,vec3(.045))*sh;}
  else if(T<2.5){ // voiles : laizes cousues, emblème des deux cornes
   float u=wU.y,v=wU.z,cw=abs(fract(u*9.)-.5),we=textureLod(uN,vec3(lP.xy*3.1,lP.z*.6),max(0.,log2(fp*420.))).a,pli=textureLod(uN,vec3(lP.xy*vec2(.32,.10),uTime*.05),1.).b;N=normalize(N+vec3((pli-.5)*.7,(we-.5)*.12,(pli-.5)*.3));
   vec3 al=mix(vec3(.055,.235,.27),vec3(.12,.41,.43),n*.7+we*.3);float bd=step(.80,u)+step(abs(u-.5),.030);vec2 q=vec2((v-.52)*5.2,(u-.33)*12.7);float ra=length(q),an=atan(q.x,q.y),co=smoothstep(.05,.0,abs(ra-1.30)-(.05+.17*sat(abs(an)*.45)))*step(.30,abs(an))*step(abs(an),2.6),cd=smoothstep(.045,.02,abs(fract(q.y*2.4+.5)-.5)/2.4)*step(abs(q.x),sqrt(max(0.,1.45-q.y*q.y)))*step(abs(q.y),.75);
   al=mix(al,vec3(.84,.62,.37),sat(bd));al=mix(al,vec3(.88,.70,.46),sat(co+cd*.8)*step(.5,lP.x<1.2?1.:0.));al*=.74+.26*smoothstep(.0,.06,cw);al*=.93+.14*we;
   float nl2=dot(N,uL),tra=abs(nl2)*.42+pow(sat(dot(rd,uL)),4.)*.9;c=al*(uLc*(sat(nl2)*.72+tra*vec3(1.06,1.,.92))*sh+dome(N)*.95+sab);}
  else if(T<3.5)c=vec3(1.,.50,.18)*mix(.6,7.,uNight);
  else{ // équipage en capes
   float id=floor(wU.x+.5),an=wU.z,se=wU.y;vec3 al=id<.5?vec3(.60,.31,.085):id<1.5?vec3(.085,.115,.24):vec3(.46,.125,.075);float pf=sin(an*56.5+se*7.)*(1.-se)*.5,we=textureLod(uN,lP*4.3,max(0.,log2(fp*560.))).a;N=normalize(N+cross(N,vec3(0,1,0))*pf*.8+(we-.5)*.25);al*=.72+.42*we+.22*pf;
   float vis=step(.855,se)*step(se,.955)*smoothstep(.150,.115,abs(an-.0)<.5?abs(an):abs(an-1.));al=mix(al,vec3(.022,.016,.013),vis);al=mix(al,vec3(.80,.66,.45),smoothstep(.016,.008,abs(se-.60))*.7);
   c=al*(uLc*sat(dot(N,uL)*.85+.15)*sh+dome(N)+sab);c+=uLc*al*pow(1.-sat(dot(N,V)),3.)*sat(dot(rd,uL)+.3)*1.4*sh;}}
 o=vec4(min(c,vec3(200.)),1.);oD=vec4(t,0.,0.,1.);}`;
const SHF = H0 + `layout(location=0) out vec4 o;void main(){o=vec4(0);}`;
/* lumière transmise par une membrane, écrite dans la carte des voiles */
const VSH = H0 + `in vec3 wP;in vec3 wN;in vec4 wU;in vec3 lP;uniform sampler3D uN;uniform vec4 uM;layout(location=0) out vec4 o;
` + NERV + `void main(){float rn,rf,vn=nervures(wU.x,wU.y,rn,rf),e=ep(wU.x,vn,rf);vec3 t=exp(-e*(1.-peau(wU.x,rn))*.95)*exp(-e*.34)*.95;o=vec4(mix(t,vec3(1),smoothstep(.93,1.,wU.x+rf*.06-.03)*.8),1.);}`;
/* rubans face caméra : cordes, filaments, éclairs */
const RV = H0 + `in vec4 aA;in vec4 aB;in vec2 aC;uniform mat4 uVP;uniform vec3 uRo;uniform float uTime,uPix,uKindR,uWs,uShw;uniform vec4 uO,uM,uPin;uniform vec3 uVel;out vec3 wP,vN;out vec2 vC;out float vW,vS,vE;
/* aA=(ancre.xyz, longueur)  aB=(cible.xyz ou phase, rayon)  aC=(s, côté) */
vec3 pos(float s){vec3 p;if(uKindR<.5){p=mix(aA.xyz,aB.xyz,s);float L=length(aB.xyz-aA.xyz);vec3 d=normalize(aB.xyz-aA.xyz),n=normalize(cross(d,vec3(0,0,1)));float f=aA.w;p+=vec3(0,0,1)*sin(s*PI*(1.+floor(f*3.)))*(sin(uTime*(17.+f*31.)+f*40.)*.55*uWs+(abs(f-uPin.x)<1e-4&&abs(uM.w-uPin.w)<.01?uPin.y*sin(uTime*37.):0.));p.y-=L*.006*4.*s*(1.-s);p*=uM.x;}
 else if(uKindR<1.5){float t=uTime*uM.z+uM.w*6.;float l=aA.w*uM.x;p=aA.xyz*uM.x;float k=pow(s,1.15);p.x-=k*l*.78;p.y-=k*l*(.34-.14*s)+0.;float ph=aB.x*6.283;p.y+=l*.075*s*sin(t*1.5-s*8.+ph)+l*.03*s*sin(t*2.7-s*19.+ph*2.);p.z+=l*.085*s*sin(t*1.13-s*6.4+ph*1.7)+aA.z*uM.x*s*.5;}
 else p=mix(aA.xyz,aB.xyz,s);
 if(uKindR>1.5)return p;float c=cos(uM.y),q=sin(uM.y);return vec3(c*p.x-q*p.z,p.y,q*p.x+c*p.z)+uO.xyz;}
void main(){float s=aC.x;vec3 p=pos(s),e=pos(min(s+.01,1.))-pos(max(s-.01,0.));vec3 V=p-uRo;float t=length(V);vec3 sd=normalize(cross(e,uShw>0.?uVel:V));float w=aB.w*(uKindR<.5?1.35:1.)*(uKindR>.5&&uKindR<1.5?uM.x*(1.-.8*s)*(1.+1.4*exp(-pow((fract(s*9.)-.5)*7.,2.))):uKindR<.5?uM.x:1.);float mn=uShw>0.?uShw:t*uPix*.9;vW=min(1.,w/mn);w=max(w,mn);vE=mn/w;vN=sd;p+=sd*aC.y*w;wP=p;vC=aC;vS=aB.x;gl_Position=uVP*vec4(p,1.);}`;
const RF = H0 + `in vec3 wP,vN;in vec2 vC;in float vW,vS,vE;layout(location=0) out vec4 o;uniform float uKindR,uProf;uniform sampler2D uD;uniform vec4 uM;
` + SCN + `void main(){float y=vC.y,al=vW*smoothstep(1.,1.-min(1.,1.6*vE),abs(y)),t=length(wP-uRo);if(al<.004||t>texture(uD,gl_FragCoord.xy/uRes).r+.05)discard;if(uProf>.5){if(al<.45)discard;o=vec4(t,0.,0.,1.);return;}
 vec3 rd=(wP-uRo)/t,N=normalize(vN*y-rd*sqrt(max(0.,1.-y*y))),c;float ss=stormSh(wP),fw=pow(sat(dot(rd,uL)),4.),nl=sat(dot(N,uL));
 if(uKindR<.5){float tr=mix(.5,.5+.5*sin(vC.x*2400.+y*2.4),smoothstep(.16,.03,t*uPix)),sh=meshSh(wP+uL*1.6,.0009)*ss;c=mix(vec3(.62,.48,.31),vec3(.96,.82,.60),tr)*(uLc*(nl*.85+.30+.9*fw)*sh+dome(N)*1.25)+uLc*pow(sat(dot(reflect(rd,N),uL)),24.)*.35*sh;}
 else if(uKindR<1.5){float nd=exp(-pow((fract(vC.x*9.)-.5)*7.,2.));c=mix(vec3(.80,.45,.36),vec3(.95,.66,.50),vC.x)*(uLc*(.36+1.5*fw)*ss+uAmb*.8);float pu=pow(.5+.5*sin(uTime*2.*uM.z-vC.x*12.+vS*30.),4.);c+=mix(vec3(.12,.80,.90),vec3(1.,.40,.80),fract(vS*7.))*nd*(.25+pu*1.7)*uNight*.42;}
 else c=vec3(.75,.83,1.)*uFlash*26.;
 o=vec4(haze(c,rd,t,0.)*al,al);}`;
const RSH = H0 + `in vec3 wP,vN;in vec2 vC;in float vW,vS,vE;uniform float uSeed,uProf;layout(location=0) out vec4 o;void main(){if(uProf>.5){o=vec4(vec3(1.-.55*vW*(1.-abs(vC.y))),1.);return;}if(ign(gl_FragCoord.xy+uSeed*vec2(5.588,3.37))>vW*1.15)discard;o=vec4(0);}`;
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
