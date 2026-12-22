#include <stdio.h>
#include <math.h>
#include <string.h>
#define N 2048
#define I(i,j) (((i)&(N-1))+((j)&(N-1))*N)
static float h[N*N],T[N*N];
int main(){FILE*f=fopen("A2.bin","rb");if(fread(h,4,N*N,f)<1)return 1;fclose(f);float dx=3,cr=.625f*dx;for(int it=0;it<900;it++){
#pragma omp parallel for
for(int j=0;j<N;j++)for(int i=0;i<N;i++){float a=h[i+j*N],s=0;for(int e=-1;e<2;e++)for(int g=-1;g<2;g++){if(!e&&!g)continue;float L=(e&&g)?1.41421f:1,w=(e&&g)?.5f:1;float d=h[I(i+e,j+g)]-a,l=cr*L;if(d>l)s+=(d-l)*w/L;else if(d<-l)s+=(d+l)*w/L;if(it<8)s+=d*w/L*.12f;}T[i+j*N]=a+s*.18f;}memcpy(h,T,sizeof h);}
f=fopen("A3.bin","wb");fwrite(h,4,N*N,f);fclose(f);}
