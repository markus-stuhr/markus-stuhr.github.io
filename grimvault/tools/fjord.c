// Backt die Landschaft vor der Eishöhle: Fjord, Berge, Wassererosion, Mondschatten, Umgebungsverdeckung.
// Aufruf über tools/fjord.py. Koordinaten: x -110..110, z -25..-160, Höhen -14..58
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#define W 1024
#define H 640
#define SX 220.f
#define SZ 135.f
#ifdef KLUFT
#define WATER -9.f
#define DROPS 160000
#else
#define WATER -8.f
#define DROPS 420000
#endif
static float h[H][W], hard[H][W], flow[H][W], ero[H][W];
static unsigned rs=7; static float rnd(){ rs=rs*1664525u+1013904223u; return (rs>>8)/16777216.f; }
static float hsh(int x,int y,int s){ unsigned n=x*374761393u+y*668265263u+s*2147483647u*3u; n=(n^(n>>13))*1274126177u; n^=n>>16; return (n&0xffffff)/16777216.f; }
static float cl(float v,float a,float b){ return v<a?a:v>b?b:v; }
static float sm(float a,float b,float v){ v=cl((v-a)/(b-a),0,1); return v*v*(3-2*v); }
static float ns(float x,float y,int s){ int X=floorf(x),Y=floorf(y); float a=x-X,b=y-Y; a=a*a*a*(a*(a*6-15)+10); b=b*b*b*(b*(b*6-15)+10); float p=hsh(X,Y,s),q=hsh(X+1,Y,s),r=hsh(X,Y+1,s),t=hsh(X+1,Y+1,s); return (p+(q-p)*a+(r-p)*b+(p-q-r+t)*a*b)*2-1; }
static float fb(float x,float y,int s,int o){ float v=0,a=.5; for(int i=0;i<o;i++){ v+=a*ns(x,y,s+i); a*=.5; float t=x*1.6f+y*1.2f; y=-x*1.2f+y*1.6f; x=t; } return v; }
static float rg(float x,float y,int s,int o){ float v=0,a=.55,p=1; for(int i=0;i<o;i++){ float n=1-fabsf(ns(x,y,s+i)); n*=n; v+=a*n*p; p=cl(n*1.5f,0,1); a*=.5; float t=x*1.6f+y*1.2f; y=-x*1.2f+y*1.6f; x=t; } return v; }
static float PX(int i){ return -SX/2+SX*i/(W-1); } static float PZ(int j){ return -25-SZ*j/(H-1); }
static float peak(float x,float z,float cx,float cz,float r,float s,float hh){ float dx=(x-cx)/r,dz=(z-cz)/s,q=sqrtf(dx*dx+dz*dz); return hh*powf(cl(1-q,0,1),1.25f); }
#ifdef KLUFT
// Lavahalle: See in der Mitte, Felsufer, Hallenwände, dahinter der Stadtberg mit Terrassen
static float cityq(float x,float z){ float dx=(x-1)/20.f, dz=(z+94)/(z>-94?19.f:26.f); return sqrtf(dx*dx+dz*dz)+.17f*fb(x*.10f,z*.10f,80,5); }
static float base(float x,float z){ float d=-z, wx=x+5*fb(x*.04f,z*.04f,40,4), wz=z+5*fb(x*.04f,z*.04f,50,4);
  float off=fabsf(x+3*sinf(d*.04f))-(25+7*sinf(d*.045f+1)+7*fb(x*.05f,z*.05f,3,4)); float rid=rg(wx*.035f,wz*.035f,11,7);
  float v=WATER-4+sm(-5,2.5f,off)*(5.5f+4*rid)+sm(2,17,off)*(12+26*rid)+sm(14,34,off)*30;
  float is=fb(x*.07f,z*.07f,60,5); v=fmaxf(v,WATER-4+sm(.17f,.34f,is)*(5.2f+3*rid));
  v+=sm(134,156,d)*(26+24*rid);
  float q=cityq(x,z), t=cl((1.12f-q)/.96f,0,1)*4.999f; int k=t; float f=t-k; float lev[6]={-13,-5.2f,-1.2f,3.4f,8.6f,14.5f}; float y=lev[k]+(lev[k+1]-lev[k])*sm(0,.2f,f); if(q<1.12f) v=fmaxf(v,y+(f<.2f?.8f*rid:0));
  float sh=sm(37,28.5f,d+3*fb(x*.13f,z*.13f,71,4)); float top=-2.4f+1.2f*rid+sm(15,30,fabsf(x))*7; v=v*(1-sh)+top*sh; if(sh<=0) v=fmaxf(v,-13);
  return v; }
#else
static float base(float x,float z){
  float d=-z, wx=x+6*fb(x*.03f,z*.03f,40,4), wz=z+6*fb(x*.03f,z*.03f,50,4);
  float c=-7*sinf(d*.03f), w=11+9*sinf(d*.019f+.35f)+4*fb(x*.06f,z*.06f,3,3); float off=fabsf(x-c)-w;
  float wall=sm(0,30,off), far=sm(34,72,d), rid=rg(wx*.022f,wz*.022f,11,7);
  float v=WATER-5+sm(-7,2,off)*6.2f+wall*(3+far*(3+rid*34));
  v+=sm(-4,14,off)*far*(rg(wx*.05f,wz*.05f,21,6)*9);
  float pk=fmaxf(peak(wx,wz,33,-118,34,34,46),fmaxf(peak(wx,wz,-47,-112,32,30,40),fmaxf(peak(wx,wz,78,-122,40,38,44),peak(wx,wz,-90,-128,38,34,42))));
  pk=fmaxf(pk,peak(wx,wz,2,-158,40,26,27)); v+=pk*(.5f+.62f*rid);
  // Bucht mit ebenem Ufer fürs Dorf, Felsnase für die Festung
  float dv=hypotf((x-14.5f)/9.5f,(z+47)/7.5f); v+=(WATER+2.1f+.35f*fb(x*.2f,z*.2f,70,3)-v)*sm(1.35f,.75f,dv);
  float q=hypotf((x+16)/9.f,(z+79)/7.f)+.75f*fb(x*.13f,z*.13f,80,5); v=fmaxf(v,WATER-4+ (9.6f)*sm(1.65f,.92f,q)); 
  return v; }
#endif
static float samp(float a[H][W],float x,float y){ x=cl(x,0,W-1.01f); y=cl(y,0,H-1.01f); int i=x,j=y; float u=x-i,v=y-j; return a[j][i]*(1-u)*(1-v)+a[j][i+1]*u*(1-v)+a[j+1][i]*(1-u)*v+a[j+1][i+1]*u*v; }
#ifdef KLUFT
static int flat(float x,float z){ return cityq(x,z)<1.0f; }
#else
static int flat(float x,float z){ return hypotf((x-14.5f)/9,(z+47)/7)<1.05f||hypotf((x+16)/8,(z+79)/6)<1.f; }
#endif
int main(int ac,char**av){ const float cs=SX/(W-1);
  for(int j=0;j<H;j++)for(int i=0;i<W;i++){ h[j][i]=base(PX(i),PZ(j))/cs; hard[j][i]=.45f+.55f*cl(.5f+1.4f*fb(PX(i)*.09f,PZ(j)*.09f+h[j][i]*.02f,90,4),0,1); }
  // Tropfenerosion
  int R=3; for(int n=0;n<DROPS;n++){ float x=rnd()*(W-2)+.5f,y=rnd()*(H-2)+.5f,dx=0,dy=0,v=1,w=1,s=0; if(samp(h,x,y)*cs<WATER+.5f) continue;
    for(int k=0;k<70;k++){ int i=x,j=y; float u=x-i,t=y-j; float a=h[j][i],b=h[j][i+1],c=h[j+1][i],e=h[j+1][i+1]; float gx=(b-a)*(1-t)+(e-c)*t, gy=(c-a)*(1-u)+(e-b)*u, H0=a*(1-u)*(1-t)+b*u*(1-t)+c*(1-u)*t+e*u*t;
      dx=dx*.3f-gx*.7f; dy=dy*.3f-gy*.7f; float l=hypotf(dx,dy); if(l<1e-6f)break; dx/=l; dy/=l; float nx=x+dx,ny=y+dy; if(nx<1||ny<1||nx>W-3||ny>H-3)break; float dh=samp(h,nx,ny)-H0; flow[j][i]+=w;
      float cap=fmaxf(-dh,.01f)*v*w*2.6f; if(H0*cs<WATER-1)break;
      if(s>cap||dh>0){ float m=dh>0?fminf(dh,s):(s-cap)*.22f; s-=m; h[j][i]+=m*(1-u)*(1-t); h[j][i+1]+=m*u*(1-t); h[j+1][i]+=m*(1-u)*t; h[j+1][i+1]+=m*u*t; }
      else { float m=fminf((cap-s)*.16f*hard[j][i],-dh),sum=0,wt[49]; int q=0; if(flat(PX(i),PZ(j))) m*=.05f; for(int b2=-R;b2<=R;b2++)for(int a2=-R;a2<=R;a2++){ float o=fmaxf(0,R-hypotf(a2-u,b2-t)); wt[q++]=o; sum+=o; } q=0; for(int b2=-R;b2<=R;b2++)for(int a2=-R;a2<=R;a2++){ int I=i+a2,J=j+b2; float o=wt[q++]/sum*m; if(I>=0&&J>=0&&I<W&&J<H){ h[J][I]-=o; ero[J][I]+=o; } } s+=m; }
      v=sqrtf(fmaxf(0,v*v-dh*3)); if(v>6)v=6; w*=.985f; x=nx; y=ny; } }
  for(int q=0;q<2;q++){ static float t2[H][W]; for(int j=0;j<H;j++)for(int i=0;i<W;i++){ int a=i?i-1:0,b=i<W-1?i+1:i,c=j?j-1:0,e=j<H-1?j+1:j; t2[j][i]=h[j][i]*.4f+(h[j][a]+h[j][b]+h[c][i]+h[e][i])*.15f; } memcpy(h,t2,sizeof h); }
#ifdef KLUFT
  // Ufer glätten, sonst franst der Lavasee in Einzelpunkte aus
  for(int q=0;q<34;q++){ static float t4[H][W]; for(int j=0;j<H;j++)for(int i=0;i<W;i++){ int a=i?i-1:0,b=i<W-1?i+1:i,c=j?j-1:0,e=j<H-1?j+1:j; float k=sm(2.2f,.8f,fabsf(h[j][i]*cs-WATER))*.9f; t4[j][i]=h[j][i]*(1-k)+(h[j][a]+h[j][b]+h[c][i]+h[e][i])*.25f*k; } memcpy(h,t4,sizeof h); }
#endif
  // Feine Felsstruktur auf steilen Hängen
  static float g[H][W]; memcpy(g,h,sizeof h); for(int j=1;j<H-1;j++)for(int i=1;i<W-1;i++){ float sl=hypotf(g[j][i+1]-g[j][i-1],g[j+1][i]-g[j-1][i])*.5f, x=PX(i),z=PZ(j),y=g[j][i]*cs; float s=sm(.55f,1.3f,sl);
#ifdef KLUFT
    s*=sm(.4f,2.5f,fabsf(y-WATER));
#endif
    if(!flat(x,z)) h[j][i]+=s*((rg(x*.35f,z*.35f,120,4)-.4f)*.9f+ .5f*sinf(y*2.3f+3*fb(x*.1f,z*.1f,130,3))*.12f)/cs; }
  float L[3]={-.74f,.5f,.22f}; float ll=sqrtf(L[0]*L[0]+L[1]*L[1]+L[2]*L[2]); for(int k=0;k<3;k++)L[k]/=ll;
#ifdef KLUFT
  // Lavalicht: Strahlen, die auf den See treffen, zählen als Lichtquelle
  static float irr[H][W]; for(int j=0;j<H;j+=2)for(int i=0;i<W;i+=2){ float gx=(samp(h,i+1.5f,j)-samp(h,i-1.5f,j))/3,gz=-(samp(h,i,j+1.5f)-samp(h,i,j-1.5f))/3,l=sqrtf(gx*gx+gz*gz+1),nx=-gx/l,ny=1/l,nz=-gz/l,y0=h[j][i]+.5f,sum=0; float el[5]={-1.2f,-.7f,-.36f,-.15f,-.05f};
    for(int a=0;a<12;a++)for(int e=0;e<5;e++){ float an=a*.5236f+hsh(i,j,e)*.5236f,ce=cosf(el[e]),dx=cosf(an)*ce,dz=-sinf(an)*ce,dy=sinf(el[e]); float w=nx*dx+ny*dy+nz*dz+.12f; if(w<=0)continue; for(float t=1.5f;t<330;t*=1.16f){ float x=i+dx*t,z=j-dz*t,y=y0+dy*t; if(x<0||z<0||x>W-1||z>H-1)break; float g=samp(h,x,z); if(y*cs<WATER){ if(g*cs<WATER+.1f) sum+=w*cosf(el[e])/(1+t*.012f); break; } if(g>y)break; } } sum/=6; irr[j][i]=irr[j][i+1]=irr[j+1][i]=irr[j+1][i+1]=sum; }
  for(int q=0;q<2;q++){ static float t3[H][W]; for(int j=0;j<H;j++)for(int i=0;i<W;i++){ int a=i?i-1:0,b=i<W-1?i+1:i,c=j?j-1:0,e=j<H-1?j+1:j; t3[j][i]=irr[j][i]*.3f+(irr[j][a]+irr[j][b]+irr[c][i]+irr[e][i])*.175f; } memcpy(irr,t3,sizeof irr); }
#endif
  unsigned char*A=malloc(W*H*3),*B=malloc(W*H*3); for(int j=0;j<H;j++)for(int i=0;i<W;i++){ int a=i?i-1:0,b=i<W-1?i+1:i,c=j?j-1:0,e=j<H-1?j+1:j; float gx=(h[j][b]-h[j][a])/(b-a),gz=-(h[e][i]-h[c][i])/(e-c),l=sqrtf(gx*gx+gz*gz+1),y0=h[j][i]+.15f;
    float sh=1; for(float t=1;t<420;t*=1.045f,t+=.4f){ float x=i+L[0]*t,z=j-L[2]*t,y=y0+L[1]*t; if(x<0||z<0||x>W-1||z>H-1||y*cs>56)break; sh=fminf(sh,.5f+9*(y-samp(h,x,z))/t); if(sh<0){sh=0;break;} } sh=cl(sh,0,1);
#ifdef KLUFT
    sh=cl(irr[j][i],0,1);
#endif
    float ao=0; for(int k=0;k<12;k++){ float an=k*.5236f+.2f,m=0; for(float t=1.5f;t<46;t*=1.5f){ float s=(samp(h,i+cosf(an)*t,j+sinf(an)*t)-h[j][i])/t; if(s>m)m=s; } ao+=1-m/sqrtf(1+m*m); } ao/=12;
    unsigned char*p=A+(j*W+i)*3,*q=B+(j*W+i)*3; p[0]=cl((-gx/l*.5f+.5f)*255+.5f,0,255); p[1]=cl((-gz/l*.5f+.5f)*255+.5f,0,255); p[2]=sh*255; q[0]=ao*255; q[1]=cl(logf(1+flow[j][i])*.13f,0,1)*255; q[2]=cl((h[j][i]*cs+14)/72,0,1)*255; }
  FILE*f=fopen(av[1],"wb"); fwrite(A,1,W*H*3,f); fwrite(B,1,W*H*3,f); for(int j=0;j<H/2;j++)for(int i=0;i<W/2;i++){ float y=samp(h,i*(W-1.f)/(W/2-1),j*(H-1.f)/(H/2-1))*cs; unsigned short u=cl((y+14)/72,0,1)*65535; fwrite(&u,2,1,f); } fclose(f); return 0; }
