#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
static float DK=2.5;
#ifndef N
#define N 1024
#endif
#define M (N-1)
static float h[N*N],S[N*N],T[N*N],q[N*N],qn[N*N],hs[N*N],hb[N*N];
#define I(i,j) (((i)&M)+((j)&M)*N)
static inline float bil(const float*a,float x,float y){int i=floorf(x),j=floorf(y);float u=x-i,v=y-j;return (a[I(i,j)]*(1-u)+a[I(i+1,j)]*u)*(1-v)+(a[I(i,j+1)]*(1-u)+a[I(i+1,j+1)]*u)*v;}
static void blur(float*src,float*dst,int r){static float t[N*N];
#pragma omp parallel for
 for(int j=0;j<N;j++){float s=0;for(int i=-r;i<=r;i++)s+=src[I(i,j)];for(int i=0;i<N;i++){t[i+j*N]=s/(2*r+1);s+=src[I(i+r+1,j)]-src[I(i-r,j)];}}
#pragma omp parallel for
 for(int i=0;i<N;i++){float s=0;for(int j=-r;j<=r;j++)s+=t[I(i,j)];for(int j=0;j<N;j++){dst[i+j*N]=s/(2*r+1);s+=t[I(i,j+r+1)]-t[I(i,j-r)];}}}
int main(int c,char**v){int steps=atoi(v[1]);float mean=atof(v[2]),swing=atof(v[3]);float dx=6144.f/N;if(c>9)DK=atof(v[9]);int R1=N/512,R2=40*N/1024;srand(3);double s0=0;
 for(int k=0;k<N*N;k++)h[k]=mean+(rand()/(float)RAND_MAX-.5)*6;blur(h,hs,2);memcpy(h,hs,sizeof h);blur(h,hs,14);for(int k=0;k<N*N;k++)h[k]=mean+(h[k]-mean)*2+(hs[k]-mean)*30;for(int k=0;k<N*N;k++){if(h[k]<0)h[k]=0;s0+=h[k];}
 if(c>10){FILE*f=fopen(v[10],"rb");static float a[(N/2)*(N/2)];fread(a,4,(N/2)*(N/2),f);fclose(f);int m=N/2-1;s0=0;for(int j=0;j<N;j++)for(int i=0;i<N;i++){float x=i*.5f,y=j*.5f;int p=x,r=y;float u=x-p,w=y-r;
#define AA(i,j) a[((i)&m)+((j)&m)*(N/2)]
  h[i+j*N]=(AA(p,r)*(1-u)+AA(p+1,r)*u)*(1-w)+(AA(p,r+1)*(1-u)+AA(p+1,r+1)*u)*w;s0+=h[i+j*N];}}
 float A=atof(v[4]),Bs=atof(v[5]),ls=atof(v[6]);float dt=1.0;
 for(int n=0;n<steps;n++){float th=swing*sinf(n*.021)+.25*swing*sinf(n*.0073+1);float wx=cosf(th),wy=sinf(th);
  memcpy(S,h,sizeof h);float tn=tanf(14*M_PI/180)*dx;for(int s=1;s<=64;s*=2){
#pragma omp parallel for
   for(int j=0;j<N;j++)for(int i=0;i<N;i++){float a=bil(S,i-wx*s,j-wy*s)-tn*s;T[i+j*N]=fmaxf(S[i+j*N],a);}memcpy(S,T,sizeof S);}
  blur(S,hs,R1<1?1:R1);blur(S,hb,R2);
#pragma omp parallel for
  for(int j=0;j<N;j++)for(int i=0;i<N;i++){int k=i+j*N;float sl=(hs[I(i+1,j)]-hs[I(i-1,j)])*wx+(hs[I(i,j+1)]-hs[I(i,j-1)])*wy;sl/=2*dx;float ta=1+A*(hs[k]-hb[k])/100.f+Bs*sl;ta=fminf(3.2f,fmaxf(ta,0));float sh=S[k]-h[k];float m=sh>.6f?0:1-sh/.6f;float qs=powf(ta,1.5f)*m*fminf(1,h[k]/1.5f);float up=bil(q,i-wx,j-wy);float rate=dx/ls;if(qs<up)rate=fmaxf(rate,.55f);qn[k]=up+(qs-up)*rate;}
#pragma omp parallel for
  for(int j=0;j<N;j++)for(int i=0;i<N;i++){int k=i+j*N;float d=qn[k]-bil(qn,i-wx,j-wy);T[k]=fmaxf(0,h[k]-dt*fminf(1.2f,fmaxf(-1.2f,d*DK)));}
  memcpy(q,qn,sizeof q);memcpy(h,T,sizeof h);
  for(int it=0;it<3;it++){float cr=.64f*dx;
#pragma omp parallel for
   for(int j=0;j<N;j++)for(int i=0;i<N;i++){float a=h[i+j*N],f=0;for(int e=-1;e<2;e++)for(int g=-1;g<2;g++){if(!e&&!g)continue;float L=(e&&g)?1.41421f:1,wt=(e&&g)?.5f:1;float d=h[I(i+e,j+g)]-a,l=cr*L;if(d>l)f+=(d-l)*wt/L;else if(d<-l)f+=(d+l)*wt/L;f+=d*wt/L*.0035f;}T[i+j*N]=a+f*.16f;}memcpy(h,T,sizeof h);}
  if(n%400==0){float m=0;for(int k=0;k<N*N;k++)if(h[k]>m)m=h[k];printf("%d:%.0f ",n,m);}
  if(n%50==49){double s=0;for(int k=0;k<N*N;k++)s+=h[k];float r=s0/s;for(int k=0;k<N*N;k++)h[k]*=r;}}
 float mx=0;for(int k=0;k<N*N;k++)if(h[k]>mx)mx=h[k];printf("max %.1f m\n",mx);FILE*f=fopen(v[7],"wb");fwrite(h,4,N*N,f);fclose(f);
 // ombrage
 f=fopen(v[8],"wb");fprintf(f,"P5 %d %d 255\n",N,N);for(int j=0;j<N;j++)for(int i=0;i<N;i++){float gx=(h[I(i+1,j)]-h[I(i-1,j)])/(2*dx),gy=(h[I(i,j+1)]-h[I(i,j-1)])/(2*dx);float l=(gx*.75f+gy*.45f+.5f)/sqrtf(1+gx*gx+gy*gy);fputc((int)(255*fminf(1,fmaxf(0,l))),f);}fclose(f);}
