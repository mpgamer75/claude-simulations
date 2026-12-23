'use strict';
/* La lune de la Lanterne, fabriquée par la carte graphique au chargement. WebGL2 brut. Unité : le mètre. Origine : le site, au sommet d'une sphère de 220 km.
   globe    six faces de cube : 30 000 cratères de 1,7 à 128 km, tirés selon la loi réelle N(>D) ~ D⁻², les grands d'abord.
            Plaines sombres peu cratérisées, jeunes cratères à rayons clairs. Chaque texel garde l'altitude, ses deux pentes et la clarté.
   tuile    un carré périodique de petits cratères, réutilisé à quatre échelles pour descendre jusqu'au pas d'homme.
   rochers  polyèdres à demi enfouis, calculés sur place, comme le grain du sol et les ornières.
   Toutes les positions du sol sont des écarts à la caméra : à 440 km de l'origine, un flottant ne connaît plus que des pas de 3 cm.
   La page fournit, en double précision, où tombe la caméra sur chaque face, chaque tuile et chaque case de rochers. */
const VS = `#version 300 es
in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DArray;in vec2 v;layout(location=0) out vec4 o;
#define PI 3.14159265359
#define texture(s,p) textureLod(s,p,0.)
float sat(float x){return clamp(x,0.,1.);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
`;
const NOISE3 = HEAD + `uniform float z;
vec3 h3(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673U,3812015801U,2798796415U);uint n=q.x^q.y^q.z;return vec3(uvec3(n)*uvec3(1597334673U,3812015801U,2798796415U))/4294967295.;}
float wor(vec3 p,float f){p*=f;vec3 i=floor(p),w=fract(p);float d=9.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){vec3 g=vec3(a,b,c),k=mod(i+g,f);vec3 r=g+h3(k+f*7.)-w;d=min(d,dot(r,r));}return 1.-min(1.,sqrt(d));}
float gr(vec3 p,float f){p*=f;vec3 i=floor(p),w=fract(p),u=w*w*w*(w*(w*6.-15.)+10.);float r=0.;for(int a=0;a<2;a++)for(int b=0;b<2;b++)for(int c=0;c<2;c++){vec3 g=vec3(a,b,c),q=h3(mod(i+g,f)+f*3.)*2.-1.;vec3 m=mix(1.-u,u,g);r+=m.x*m.y*m.z*dot(q,w-g);}return r;}
void main(){vec3 p=vec3(v,z);o=vec4(wor(p,4.)*.6+wor(p,8.)*.28+wor(p,16.)*.12,wor(p,9.)*.55+wor(p,18.)*.3+wor(p,32.)*.15,(gr(p,3.)*.6+gr(p,6.)*.3+gr(p,12.)*.15)*.8+.5,(gr(p+.37,5.)*.6+gr(p+.37,10.)*.3+gr(p+.37,22.)*.18)*.8+.5);}`;

/* direction d'un point d'une face (tangentes e) et plaines sombres : même calcul partout. Une face couvre 1,02 × 90 degrés, pour que les bords se recouvrent */
const FACES = `
vec3 face(int f,vec2 e){return f==0?vec3(e.x,1.,e.y):f==1?vec3(e.x,-1.,e.y):f==2?vec3(1.,e.y,e.x):f==3?vec3(-1.,e.y,e.x):f==4?vec3(e.x,e.y,1.):vec3(e.x,e.y,-1.);}
float plaine(sampler3D N,vec3 n){float a=textureLod(N,n*.21+.13,0.).b,b=textureLod(N,n*.55+.4,0.).a;return smoothstep(.47,.40,a*.72+b*.28);}
`;

/* un quadrilatère par cratère, sans aucun tampon : tout est tiré du numéro d'instance */
const CRAT_V = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
uniform sampler3D uN;uniform int uMode,uNb,uFace;uniform float uDmin,uDmax;flat out vec4 vC,vA;out vec2 vE;const float RL=220000.;
${FACES}
uint h(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;}
float r(inout uint s){s=h(s+0x9e3779b9u);return float(s>>8)/16777216.;}
void main(){int i=uMode==0?gl_InstanceID/4:gl_InstanceID,w=uMode==0?gl_InstanceID%4:0;uint s=h(uint(i)*747796405u+uint(uMode)*2891336453u+17u);vec2 q=vec2(gl_VertexID==1||gl_VertexID==4||gl_VertexID==5?1:-1,gl_VertexID==2||gl_VertexID==3||gl_VertexID==5?1:-1);
 float D=min(uDmax,uDmin/sqrt((float(i)+.5)/float(uNb))),age=pow(r(s),.55),jeune=r(s)<(uMode==0?.02:.03)?1.:0.;if(uMode==0&&D>.09)jeune=0.;if(jeune>.5)age*=.12;gl_Position=vec4(2.,2.,0.,1.);
 float dp=.19*D*mix(1.,.22,age),ext=jeune>.5&&D>(uMode==0?.004:3500.)?9.:2.45;
 if(uMode==0){vec2 c=vec2(r(s),r(s))+.5-vec2(w&1,w>>1);float R=.5*D;vC=vec4(c,0.,R);vA=vec4(dp,age,jeune,r(s)*6.283);vE=q*ext;gl_Position=vec4((c+q*ext*R)*2.-1.,0.,1.);return;}
 dp*=min(1.,pow(14000./D,.42)); // les grands cratères s'affaissent
 float y=r(s)*2.-1.,a=r(s)*6.283185;vec3 c=vec3(sqrt(1.-y*y)*cos(a),y,sqrt(1.-y*y)*sin(a));if(i==0){c=normalize(vec3(.55,-.62,-.56));D=128000.;dp=.085*D;age=.25;}if(i==1){c=normalize(vec3(-.66,.60,-.45));D=54000.;dp=.105*D;age=.2;}if(i==2){c=normalize(vec3(.40,.72,.57));D=31000.;dp=.13*D;age=0.;jeune=1.;ext=9.;}if(i==3){c=normalize(vec3(-.30,.55,.78));D=43000.;dp=.11*D;age=.3;}
 float ro=.5*D/RL;if(acos(clamp(c.y,-1.,1.))<ro*1.5+11000./RL)return; // le site reste une plaine
 if(i>3&&plaine(uN,c)>.5&&r(s)<.80)return; // surface plus jeune, moins de cratères
 vC=vec4(c,ro);vA=vec4(dp,age,jeune,r(s)*6.283);
 vec3 l=uFace==0?c.xzy:uFace==1?vec3(c.x,c.z,-c.y):uFace==2?c.zyx:uFace==3?vec3(c.z,c.y,-c.x):uFace==4?c:vec3(c.x,c.y,-c.z);
 float R=ro*ext;vec2 g;if(R>.22)g=q;else{if(l.z<.25)return;vec2 e=l.xy/l.z;if(max(abs(e.x),abs(e.y))>1.08+R*3.5)return;g=atan(e)*(4./3.14159265)/1.02+q*R*1.9;}
 vE=g;gl_Position=vec4(g,0.,1.);}`;
const CRAT_F = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
uniform sampler3D uN;uniform int uMode,uFace;flat in vec4 vC,vA;in vec2 vE;layout(location=0) out vec4 o;
${FACES}
void main(){float x,th;if(uMode==0){x=length(vE);th=atan(vE.y,vE.x);}else{vec3 n=normalize(face(uFace,tan(vE*1.02*.78539816))),d=n-vC.xyz,a=normalize(cross(vC.xyz,abs(vC.y)<.8?vec3(0,1,0):vec3(1,0,0))),b=cross(vC.xyz,a);x=2.*asin(min(1.,.5*length(d)))/vC.w;th=atan(dot(d,b),dot(d,a));}
 if(x>9.)discard;vec2 u=vec2(cos(th),sin(th));float g=vA.w,wb=textureLod(uN,vec3(u*.55+g,g*.7),0.).a-.5,y=x*(1.+wb*.30+.03*sin(th*5.+g));
 float ag=vA.y,so=mix(.085,.30,ag),dp=vA.x,rim=.21*dp*mix(1.,.55,ag)*exp(-pow((y-1.)/(y<1.?so*1.2:so*2.3),2.)),ej=y>1.?.085*dp*max(pow(y,-3.)-.068,0.):0.;ej*=.6+.8*textureLod(uN,vec3(u*1.7+g,y*.25),0.).a;
 float b=y<1.?-dp*(1.-pow(y,mix(2.1,2.9,ag))):0.,w=y<1.?.74*(1.-pow(y,5.)):0.;
 if(uMode==1&&vC.w>.05){b+=dp*.42*exp(-y*y*70.)*(.7+.6*textureLod(uN,vec3(u*y*5.+g,.3),0.).a);b+=dp*.05*sin(y*17.)*smoothstep(.45,.75,y)*smoothstep(1.,.88,y);} // piton central et terrasses
 // rayons clairs des jeunes cratères
 float k=0.;if(vA.z>.5){float f=textureLod(uN,vec3(u*2.3+g,.2),0.).a*.55+textureLod(uN,vec3(u*7.+g,.6),0.).a*.45,ry=smoothstep(.47,.62,f);k=(smoothstep(1.7,.9,x)*.85+ry*exp(-(x-1.)*.42)*.75*smoothstep(9.,6.,x)*(.6+.8*textureLod(uN,vec3(u*3.,x*.6),0.).a))*step(.01,1.-ag);}
 k+=(1.-ag)*(1.-ag)*.22*exp(-pow((y-.95)/.35,2.));o=vec4(b+rim+ej,k,0.,w);}`;

/* fond sur lequel tombent les cratères : larges ondulations (tuile) ou relief d'ensemble (globe) */
const FOND = HEAD + FACES + `uniform sampler3D uN;uniform int uMode,uFace;void main(){if(uMode==0){o=vec4((textureLod(uN,vec3(v,.31),0.).b-.5)*.014+(textureLod(uN,vec3(v*3.,.7),0.).a-.5)*.0032,0.,0.,0.);return;}
 vec3 n=normalize(face(uFace,tan((v*2.-1.)*1.02*.78539816)));float a=textureLod(uN,n*.21+.13,0.).b,b=textureLod(uN,n*.55+.4,0.).a,c=textureLod(uN,n*1.7+.2,0.).a,m=plaine(uN,n);o=vec4(mix((a-.45)*9000.+(b-.5)*3400.+(c-.5)*900.,-650.+(c-.5)*130.,m),0.,0.,0.);}`;
/* dernière passe du globe : altitude, pentes par texel et clarté ; l'altitude seule est aussi écrite en 32 bits */
const PENTES = HEAD.replace('layout(location=0) out vec4 o;', 'layout(location=0) out vec4 o;layout(location=1) out vec4 o2;') + FACES + `uniform sampler2D uS;uniform sampler3D uN;uniform int uFace;void main(){ivec2 i=ivec2(gl_FragCoord.xy),m=textureSize(uS,0)-1;
#define T(x,y) texelFetch(uS,clamp(i+ivec2(x,y),ivec2(0),m),0)
 vec4 t=T(0,0);vec3 n=normalize(face(uFace,tan((v*2.-1.)*1.02*.78539816)));float p=plaine(uN,n),a=mix(.74,.16,p)+(textureLod(uN,n*2.9+.6,0.).a-.5)*.35+(textureLod(uN,n*9.+.1,0.).a-.5)*.16;o=vec4(t.r,.5*(T(1,0).r-T(-1,0).r),.5*(T(0,1).r-T(0,-1).r),clamp(a+t.g*.62,0.,1.6));o2=vec4(t.r);}`;

/* altitude du sol, commune au rendu et à l'altimètre. d : écart à la caméra */
const RELIEF = `
uniform sampler3D uN;uniform sampler2D uCt;uniform sampler2DArray uGl,uGh;uniform vec3 uRo,uCc;uniform float uTg,uTc,uRc,uA0,uSite;uniform ivec4 uL; // uL : échelles de cratères, échelles de rochers, pas d'ombre du sol, pas d'ombre de la machine
/* où tombe la caméra, par axe (y, x, z) : tangentes et côté ; case de tuile ; texel du globe ; case de rochers ; mètres modulo 100 */
uniform vec3 uRf[3];uniform vec2 uCo[12],uGf[3],uRr[6],uSm[3];uniform ivec2 uGi[3],uRi[6];
const float RL=220000.;const vec2 ROV=vec2(-8.5,11.);
float nz(vec3 p){return textureLod(uN,p,0.).b;}float nd(vec3 p){return textureLod(uN,p,0.).a;}
uvec3 hu(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 h3(ivec3 p){return vec3(hu(uvec3(p+ivec3(1<<20)))>>8u)/16777216.;}
/* altitude au-dessus de la sphère */
float alt(vec3 d){float q=uA0*(uA0+2.*RL)+2.*dot(uCc,d)+dot(d,d);return q/(sqrt(max(q+RL*RL,1.))+RL);}
int gF,gK;bool gV;vec2 gE,gS; // face, axe, repère de caméra utilisable, tangentes, mètres depuis le repère
void carte(vec3 d,int rang){vec3 n=uCc+d,a=abs(n);int k=a.y>=a.x&&a.y>=a.z?0:a.x>=a.z?1:2;if(rang==1)k=k==0?(a.x>=a.z?1:2):k==1?(a.y>=a.z?0:2):(a.y>=a.x?0:1);
 vec3 N=k==0?n.xzy:k==1?n.zyx:n,D=k==0?d.xzy:k==1?d.zyx:d,r=uRf[k];float s=N.z>0.?1.:-1.,na=abs(N.z);gK=k;gF=2*k+(s>0.?0:1);gV=r.z*s>0.;vec2 g=gV?r.xy:vec2(0),e=gV?(D.xy-g*s*D.z)/na:N.xy/na;gE=g+e;gS=atan(e,1.+gE*g)*RL;}
/* de près : quatre texels et leurs pentes, surface cubique d'Hermite, sans facettes ni bosses entre les points */
vec2 globe(float fp){float tx=RL*1.602212/uTg;vec2 u=(gV?uGf[gK]:vec2(-.5))+gS/tx;ivec2 I=gV?uGi[gK]:ivec2(int(uTg)/2);if(fp<tx*.9){vec2 i=floor(u),w=u-i,r=vec2(0);for(int k=0;k<4;k++){vec2 c=vec2(k&1,k>>1),q=abs(w-c),e=(1.-q)*(1.-q),A=(1.+2.*q)*e,B=q*e*(1.-2.*c);ivec3 j=ivec3(I+ivec2(i+c),gF);vec4 t=texelFetch(uGl,j,0);r+=vec2(texelFetch(uGh,j,0).r*A.x*A.y+t.g*B.x*A.y+t.b*A.x*B.y,t.a*A.x*A.y);}return r;}return textureLod(uGl,vec3((vec2(I)+u+.5)/uTg,float(gF)),log2(max(fp/tx*1.3,1.))).ra;}
/* lecture lissée (spline cubique en quatre lectures) quand un texel couvre plusieurs pixels */
vec2 lisse(vec2 u){vec2 p=u*uTc-.5,i=floor(p),f=p-i,f2=f*f,f3=f2*f,w0=(1.-f3+3.*f2-3.*f)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,w2=1.-w0-w1-w3,a=w0+w1,b=w2+w3,ca=(i-.5+w1/a)/uTc,cb=(i+1.5+w3/b)/uTc;return a.y*(a.x*textureLod(uCt,ca,0.).rg+b.x*textureLod(uCt,vec2(cb.x,ca.y),0.).rg)+b.y*(a.x*textureLod(uCt,vec2(ca.x,cb.y),0.).rg+b.x*textureLod(uCt,cb,0.).rg);}
vec2 detail(float fp,float mn,float l,int fin){vec2 r=vec2(0),q=gS;float L=9700.;for(int k=0;k<uL.x;k++){if(L*.10<mn)break;float x=fp*uTc/L,d=log2(max(x,1.));if(d<9.){vec2 u=(gV?uCo[gK*4+k]:vec2(0))+q/L+float(k)*vec2(.37,.61)+vec2(.13,.29),t=fin==1&&x<.7?lisse(u):textureLod(uCt,u,d).rg;r+=vec2(t.r*L*(k==0?1.:k==1?.85:k==2?.60:.38),t.g*(k<2?1.:.4))*smoothstep(.015,.20,l/L);}q=mat2(.80,.60,-.60,.80)*q;L*=.1373;}return r;}
/* rochers à demi enfouis : intersection de plans penchés tirés au sort, un par case */
float rocs(float fp,float l,float c){float h=0.,S=19.;for(int k=0;k<uL.y;k++,S*=.23){if(S*.06<fp)break;if(S*.148<c)continue;vec2 f=(gV?uRr[gK*2+k]:vec2(0))+gS/S,i=floor(f);ivec2 cs=ivec2(i)+(gV?uRi[gK*2+k]:ivec2(0));vec3 r=h3(ivec3(cs,k+3+gF*400));float R=S*(.022+.15*r.x*r.x*r.x*r.x);if(r.y<.34&&l>R*2.+6.4&&R*.86>c){vec3 e=h3(ivec3(cs,k+40+gF*400));vec2 d=(f-i-.5-(e.xy-.5)*.44)*S;if(dot(d,d)<R*R*2.6){float q=R*(.50+.35*e.z);for(int j=0;j<6;j++){vec3 m=h3(ivec3(cs,k*16+j+90+gF*400));float az=(float(j)+m.x*.8)*1.0472,el=.22+.85*m.y;q=min(q,(R*(.62+.34*m.z)-cos(el)*dot(d,vec2(cos(az),sin(az))))/sin(el));}h=max(h,q);}}}return h;}
/* traces du véhicule : un tour de la machine, puis la piste vers l'horizon. m : terre remuée, plus sombre */
float ornieres(vec2 s,float l,out float m){float a=atan(s.y,s.x),a0=atan(ROV.y,ROV.x),u=mod(a0-a,6.2831853),R=length(ROV),b=9.,c=0.;if(u>.13&&u<4.3){b=l-R;c=u*R;}float a1=a0-4.3;vec2 P=R*vec2(cos(a1),sin(a1)),t=vec2(sin(a1),-cos(a1)),q=s-P;float x=dot(q,t),y=dot(q,vec2(-t.y,t.x))-11.*(1.-cos(x*.013));if(x>0.&&abs(y)<abs(b)){b=y/sqrt(1.+.02*pow(sin(x*.013),2.));c=x;}
 float w=abs(abs(b)-.85);m=smoothstep(.30,.17,w);float ch=.5+.5*cos((c+abs(abs(b)-.85)*.9)*37.);return m*(-.045+.014*ch)+.016*exp(-pow((w-.27)/.07,2.));}
float bowl(float s){if(uRc<1.)return 0.;float x=s/uRc;float b=-.21*uRc*(1.-smoothstep(0.,1.,x))*(1.-.18*exp(-x*x*40.));float rim=.050*uRc*exp(-pow((x-1.06)/.16,2.))+.018*uRc*exp(-max(x-1.,0.)*3.)*step(1.,x);return b+rim*smoothstep(.0,.3,x);}
/* a : altitude du point ; fp : largeur d'un pixel au sol ; mn : plus petit détail utile ; fin : lecture lissée. gT : clarté, jeunesse, terre remuée */
vec3 gT;
float hgt(vec3 d,float a,float fp,float mn,int fin){carte(d,0);vec3 P=uRo+d;float l=gF==0?length(P.xz):1e6;int f=gF,k=gK;bool vu=gV;vec2 E=gE,S=gS;vec2 g=fin==0&&l<1500.?vec2(0,.5):globe(fp);float h=g.r*smoothstep(1500.,19000.,l);vec2 t=detail(fp,mn,l,fin);float b=max(abs(E.x),abs(E.y));if(b>.955){carte(d,1);t=mix(t,detail(fp,mn,l,0),.5*smoothstep(.955,1.,b));gF=f;gK=k;gV=vu;gE=E;gS=S;}gT=vec3(g.y,t.y,0.);
 t.x*=1.-.38*smoothstep(.35,.15,g.y)*smoothstep(1500.,4000.,l);h+=t.x;if(fp<.4){vec2 s=(gV?uSm[gK]:vec2(0))+gS;float pl=uSite>.5?smoothstep(2.4,5.5,length(P.xz-ROV)):1.;h*=pl;if(uSite>.5&&l<900.&&fp<.12){float m;h+=ornieres(P.xz,l,m)*smoothstep(.12,.03,fp);gT.z=m;}h+=((nd(vec3(s*.23,.4))-.5)*.11*pl*(1.-gT.z)+(nd(vec3(s*1.30,.1))-.5)*.022*(1.-.6*gT.z)+(nd(vec3(s*5.10,.7))-.5)*.0055)*smoothstep(.4,.05,fp);if(a-h<2.9)h+=rocs(fp,l,a-h)*(1.-gT.z)*pl;}
 if(uRc>1.){float s=f==0?atan(length(P.xz),RL+P.y)*RL:7e5;h=h*(1.-smoothstep(1.15,.55,s/uRc)*.85)+bowl(s);}return h;}
`;

/* le sol visible est un éventail de triangles centré sous la caméra : anneaux de plus en plus espacés, colonnes serrées dans le champ de vision.
   Les sommets montent à l'altitude du terrain. Suivre un rayon rasant jusqu'au sol demandait des centaines de pas par pixel ; ici, aucun. */
const SOL_V = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DArray;
#define PI 3.14159265359
float sat(float x){return clamp(x,0.,1.);}
` + RELIEF + `uniform vec3 uF,uR,uU,uMx,uMz;uniform vec2 uTan,uRes,uJit,uShift;uniform float uPix;uniform vec4 uMa;uniform vec3 uMb;uniform ivec2 uMn;out vec3 vP; // uMa : premier arc, décalage, raison, demi-ouverture ; uMb : plan proche, taux de détail
void main(){int nc=uMn.x+1,c=gl_VertexID%nc,l=gl_VertexID/nc;float f=(float(c)/float(uMn.x)*2.-1.)*uMa.w,s=(uMa.x+uMa.y)*exp(uMa.z*float(l))-uMa.y,th=s/RL,sn=sin(th*.5);
 vec3 U=uCc/(RL+uA0),dir=uMx*cos(f)+uMz*sin(f),d=dir*(RL*sin(th))-U*(uA0+2.*RL*sn*sn);float e=length(d),h=hgt(d,-1e9,max(e*uPix,(s+uMa.y)*uMa.z*uMb.y),max(e*.008,.5),0);d+=(U*cos(th)+dir*sin(th))*h;
 vP=d;float z=dot(d,uF);gl_Position=vec4(vec2(dot(d,uR),dot(d,uU))/uTan-(uShift+2.*uJit/uRes)*z,z-2.*uMb.x,z);}`;
const SOL_F = `#version 300 es
precision highp float;in vec3 vP;layout(location=0) out vec4 o;void main(){o=vec4(log2(1.+length(vP)),0.,0.,1.);}`;

/* où tombe la caméra dans chaque carte, en double précision. p : position dans le repère du site */
const Lune = {
  reperes(p, N) {
    const RL = 220000, n = [p[0], p[1] + RL, p[2]], r = Math.hypot(...n), u = { uCc: n, uA0: (p[0] * p[0] + p[1] * p[1] + p[2] * p[2] + 2 * RL * p[1]) / (r + RL), uRf: [], uCo: [], uGf: [], uGi: [], uRr: [], uRi: [], uSm: [] }, fr = x => x - Math.floor(x), tx = RL * 1.602212 / N;
    for (const [a, b, c] of [[n[1], n[0], n[2]], [n[0], n[2], n[1]], [n[2], n[0], n[1]]]) { const ok = Math.abs(a) > .3 * r, g = [b / Math.abs(a), c / Math.abs(a)]; u.uRf.push(ok ? g[0] : 0, ok ? g[1] : 0, ok ? Math.sign(a) : 0); const S = g.map(x => Math.atan(x) * RL);
      let q = S.slice(), L = 9700; for (let k = 0; k < 4; k++) { u.uCo.push(fr(q[0] / L), fr(q[1] / L)); q = [.8 * q[0] - .6 * q[1], .6 * q[0] + .8 * q[1]]; L *= .1373; }
      for (const s of S) { const t = s / tx + N / 2 - .5, i = Math.floor(t); u.uGi.push(i); u.uGf.push(t - i); u.uSm.push(((s % 100) + 100) % 100); }
      for (const C of [19, 19 * .23]) for (const s of S) { const i = Math.floor(s / C); u.uRi.push(i); u.uRr.push(s / C - i); } }
    return u;
  },
  /* éventail à dessiner pour cette vue. f, r, u : axes de la caméra ; t : tangentes du champ ; h : hauteur libre sous la caméra */
  eventail(p, f, r, u, t, sh, h, [nc, nl]) {
    const RL = 220000, n = [p[0], p[1] + RL, p[2]], R = Math.hypot(...n), U = n.map(x => x / R), A = R - RL, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], nor = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const fu = dot(f, U), base = Math.abs(fu) > .999 ? u : f, bu = dot(base, U), mx = nor(base.map((x, i) => x - U[i] * bu)), mz = cr(mx, U), dedans = d => { const z = dot(d, f); return z > 0 && Math.abs(dot(d, r) / z / t[0] - sh[0]) < 1.08 && Math.abs(dot(d, u) / z / t[1] - sh[1]) < 1.08; };
    let D = 0, bas = 1; for (let i = 0; i < 24; i++) { const k = i / 6 | 0, v = (i % 6) / 3 - 1, x = k === 0 ? v : k === 1 ? 1 : k === 2 ? -v : -1, y = k === 0 ? -1 : k === 1 ? v : k === 2 ? 1 : -v, d = nor(f.map((a, j) => a + r[j] * (x + sh[0]) * t[0] + u[j] * (y + sh[1]) * t[1])); D = Math.max(D, Math.abs(Math.atan2(dot(d, mz), dot(d, mx)))); bas = Math.min(bas, dot(d, U)); }
    let s0 = 0; if (dedans(U.map(x => -x)) || dedans(U)) D = Math.PI; else if (bas < -.01) { const al = Math.acos(-bas), g = R / (R - h) * Math.sin(al); s0 = (R - h) * (g < 1 ? Math.asin(g) - al : Math.acos(Math.min(1, (R - h) / R))) * .5; } else s0 = h * 2.5; if (D >= Math.PI) s0 = 0;
    D = Math.min(Math.PI, D * 1.03 + .02); const b = .5 * h, s1 = RL * Math.min(3.05, Math.acos(Math.min(1, RL / Math.max(R, RL))) + .25); return { uMx: mx, uMz: mz, uMa: [s0, b, Math.log((s1 + b) / (s0 + b)) / nl, D], uMb: [.2 * h, .30, 0], uMn: [nc, nl] };
  },
  /* triangles rangés par bandes de seize colonnes : la carte réutilise presque tous les sommets déjà calculés */
  maille(gl, [nc, nl]) { const I = new Uint32Array(nc * nl * 6), W = nc + 1; let k = 0; for (let c0 = 0; c0 < nc; c0 += 16) for (let l = 0; l < nl; l++) for (let c = c0; c < Math.min(nc, c0 + 16); c++) { const a = l * W + c, b = a + W; I[k++] = a; I[k++] = b; I[k++] = a + 1; I[k++] = a + 1; I[k++] = b; I[k++] = b + 1; } const va = gl.createVertexArray(), ib = gl.createBuffer(); gl.bindVertexArray(va); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(null); return { va, n: k }; },
  /* fabrique le globe (6 × N²) et la tuile (T²) ; run est la fonction de dessin de la page */
  async batir(gl, { run, PR, noise, N, T, tick }) {
    const f32 = gl.getExtension('EXT_float_blend') && gl.getExtension('EXT_color_buffer_float'), F = f32 ? gl.RGBA32F : gl.RGBA16F, attends = () => new Promise(r => setTimeout(r)), P = (t, o) => { for (const k in o) gl.texParameteri(t, gl[k], gl[o[k]]); };
    const plat = (w, f, mip) => { const t = gl.createTexture(), fb = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, mip ? Math.floor(Math.log2(w)) + 1 : 1, f, w, w); P(gl.TEXTURE_2D, mip ? { TEXTURE_MIN_FILTER: 'LINEAR_MIPMAP_LINEAR', TEXTURE_MAG_FILTER: 'LINEAR', TEXTURE_WRAP_S: 'REPEAT', TEXTURE_WRAP_T: 'REPEAT' } : { TEXTURE_MIN_FILTER: 'NEAREST', TEXTURE_MAG_FILTER: 'NEAREST' }); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { tex: t, fb, w, h: w }; };
    const cubes = (f, mip) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, mip ? Math.floor(Math.log2(N)) + 1 : 1, f, N, N, 6); P(gl.TEXTURE_2D_ARRAY, { TEXTURE_MIN_FILTER: mip ? 'LINEAR_MIPMAP_LINEAR' : 'NEAREST', TEXTURE_MAG_FILTER: mip ? 'LINEAR' : 'NEAREST', TEXTURE_WRAP_S: 'CLAMP_TO_EDGE', TEXTURE_WRAP_T: 'CLAMP_TO_EDGE' }); return t; };
    const pluie = (cible, u) => { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); run(PR.cr, { uN: noise, ...u }, cible, () => gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, u.uMode ? u.uNb : u.uNb * 4)); gl.disable(gl.BLEND); };
    const tuile = plat(T, gl.RGBA16F, true); run(PR.fo, { uN: noise, uMode: 0, uFace: 0 }, tuile); pluie(tuile, { uMode: 0, uNb: 5200, uFace: 0, uDmin: .0062, uDmax: .20 }); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tuile.tex); gl.generateMipmap(gl.TEXTURE_2D); gl.deleteFramebuffer(tuile.fb); tick(.1); await attends();
    const g = cubes(gl.RGBA16F, true), h = cubes(f32 ? gl.R32F : gl.R16F, false), brouillon = plat(N, F), fb = gl.createFramebuffer();
    for (let k = 0; k < 6; k++) { run(PR.fo, { uN: noise, uMode: 1, uFace: k }, brouillon); pluie(brouillon, { uMode: 1, uNb: 30000, uFace: k, uDmin: 1700, uDmax: 60000 }); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, g, 0, k); gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, h, 0, k); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); run(PR.pe, { uS: brouillon, uN: noise, uFace: k }, { fb, w: N, h: N }); tick(.1 + .85 * (k + 1) / 6); await attends(); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, g); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.deleteFramebuffer(fb); gl.deleteFramebuffer(brouillon.fb); gl.deleteTexture(brouillon.tex); return { gl: g, gh: h, tuile: tuile.tex };
  }
};
