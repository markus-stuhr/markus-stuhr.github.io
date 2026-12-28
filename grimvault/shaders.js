import * as T from 'three';

// Schatten: wenige, je Pixel gedrehte Abtastungen statt 9 bis 16 fester. Bei mehreren
// Lichtern spart das über die Hälfte der Bildzeit, das Korn verdeckt das Rauschen.
{
  const C = T.ShaderChunk, cut = (s, a, b, r) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) { console.warn('Schatten-Shader passt nicht'); return s; } return s.slice(0, i) + r + s.slice(j + b.length); };
  let s = C.shadowmap_pars_fragment;
  s = s.replace('float texture2DCompare(', `float gvIgn(){ return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832; }
	float texture2DCompare(`);
  s = cut(s, 'vec2 offset = vec2( - 1, 1 )', ') * ( 1.0 / 9.0 );', `{ vec3 up=abs(bd3D.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.), tx=normalize(cross(up,bd3D)), ty=cross(bd3D,tx); float an=gvIgn(), rr=shadowRadius*texelSize.y*(1.+dp*1.5); shadow=0.;
				for(int k=0;k<4;k++){ float r=sqrt((float(k)+.5)*.25)*rr, a=an+float(k)*2.39996; shadow+=texture2DCompare(shadowMap,cubeToUV(bd3D+(tx*cos(a)+ty*sin(a))*r,texelSize.y),dp)*.25; } }`);
  const k = s.indexOf('defined( SHADOWMAP_TYPE_PCF_SOFT )'); s = s.slice(0, k) + cut(s.slice(k), 'vec2 texelSize', ') * ( 1.0 / 9.0 );', `{ float an=gvIgn(); shadow=0.; for(int k=0;k<7;k++){ float r=sqrt((float(k)+.5)/7.)*shadowRadius, a=an+float(k)*2.39996; shadow+=texture2DCompare(shadowMap,shadowCoord.xy+vec2(cos(a),sin(a))*r/shadowMapSize,shadowCoord.z)/7.; } }`);
  C.shadowmap_pars_fragment = s;
  // Abgewandte und kaum beleuchtete Pixel brauchen keine Schattenabfrage
  C.lights_fragment_begin = C.lights_fragment_begin.replaceAll('( directLight.visible && receiveShadow )', '( directLight.visible && receiveShadow && dot(geometryNormal,directLight.direction)>0. && dot(directLight.color,vec3(1.))>.01 )');
}

// Rausch-Textur nach dem iq-Verfahren: G ist R um (37,17) versetzt, so reicht
// ein einziger Zugriff für 3D-Rauschen.
const N = 256, d = new Uint8Array(N * N * 4), r = new Uint8Array(N * N);
// Fester Startwert: Himmel, Eis und Wald sehen bei jedem Laden gleich aus
let seed = 20261228; for (let i = 0; i < N * N; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; r[i] = seed >>> 24; }
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const i = (y * N + x) * 4;
  d[i] = r[y * N + x];
  d[i + 1] = r[((y - 17 + N) % N) * N + ((x - 37 + N) % N)];
  d[i + 3] = 255;
}
export const noiseTex = new T.DataTexture(d, N, N);
noiseTex.wrapS = noiseTex.wrapT = T.RepeatWrapping;
noiseTex.minFilter = noiseTex.magFilter = T.LinearFilter;
noiseTex.needsUpdate = true;

export const NOISE = /* glsl */`
uniform sampler2D tNoise;
float gvN(vec3 x){ vec3 p=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  vec2 uv=(p.xy+vec2(37.,17.)*p.z)+f.xy; vec2 rg=textureLod(tNoise,(uv+.5)/256.,0.).yx; return mix(rg.x,rg.y,f.z); }
float gvF(vec3 p){ return gvN(p)*.54+gvN(p*2.13+7.1)*.3+gvN(p*4.4+3.7)*.16; }
`;
const BUMP = /* glsl */`
vec3 gvBump(vec3 n, vec3 vp, float h, float k){
  vec3 dx=dFdx(-vp), dy=dFdy(-vp), r1=cross(dy,n), r2=cross(n,dx); float det=dot(dx,r1);
  vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); return normalize(abs(det)*n-k*g); }
`;
const inject = (s, varying, vertexBody) => {
  s.uniforms.tNoise = { value: noiseTex };
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 ${varying};`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${vertexBody}`);
};

// Stein: Flecken, Risse, Grate und Unebenheit aus Weltkoordinaten
export function stoneify(mat, { scale = 1, bump = 0.05, dark = 0.5, sat = 0.55, cracks = 1, wet = 0.35, local = false } = {}) {
  mat.onBeforeCompile = (s) => {
    inject(s, 'vGv', local ? 'vGv = position*3.0;' : `
      vec4 gvw = vec4(transformed,1.);
      #ifdef USE_INSTANCING
        gvw = instanceMatrix*gvw;
      #endif
      vGv = (modelMatrix*gvw).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vGv; float gvH, gvC;\n${NOISE}${BUMP}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 q=vGv*${scale.toFixed(2)}; float a=gvF(q*.9), b=gvF(q*3.7+11.);
          gvC=${cracks.toFixed(2)}*smoothstep(.013,.0,abs(gvF(q*.8+31.)-.5))*smoothstep(.5,.66,a);
          gvH=a*.6+b*.5-gvC*.7;
          float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));
          diffuseColor.rgb=mix(vec3(l),diffuseColor.rgb,${sat.toFixed(2)})*mix(${dark.toFixed(2)},1.2,smoothstep(.25,.75,a*.55+b*.45))*(1.-gvC*.75); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-${wet.toFixed(2)}*smoothstep(.5,.68,gvF(vGv*.55+5.))+gvC*.4,.12,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal=gvBump(normal,vViewPosition,gvH,${bump.toFixed(3)});`);
  };
  mat.customProgramCacheKey = () => 'stone' + [scale, bump, dark, sat, cracks, wet, local].join();
  return mat;
}

// Drachenhaut: überlappende Schuppen auf dem Rücken, breite Platten am Bauch, feine Rillen auf Horn
export function scaly(mat) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.tNoise = { value: noiseTex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 sk; varying vec4 vSk; varying vec3 vSp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSk=sk; vSp=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vSk; varying vec3 vSp; float skH=0., skE=0.; ${NOISE}${BUMP}
      vec3 scl(vec2 c){ vec3 o=vec3(0.,1.,0.); for(int k=1;k>=0;k--){ float w=floor(c.y)-float(k); float x=c.x+.5*mod(w,2.); vec2 q=vec2(fract(x)-.5,c.y-w); float e=1.-length(q/vec2(.60,1.72)); if(e>0.){ o=vec3((.30+.42*q.y/1.72+.22*(1.-abs(q.x)*2.))*smoothstep(0.,.22,e),smoothstep(0.,.20,e),fract(sin(dot(vec2(floor(x),w),vec2(12.98,78.23)))*4375.85)); break; } } return o; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float n=gvF(vSp*1.6), fw=max(fwidth(vSk.x),fwidth(vSk.y)), fd=(1.-smoothstep(.28,.75,fw))*(vSk.w>.5?clamp(vSk.w*2.-1.,0.,1.):1.); if(vSk.w>.5){ vec3 q=scl(vSk.xy); float py=vSk.y*.30, pf=fract(py), pl=smoothstep(0.,.10,pf)*smoothstep(1.,.93,pf); float bl=smoothstep(.35,.65,vSk.z);
            skH=mix(q.x,(.35+.5*pf)*pl,bl)*fd; skE=mix(q.y,pl,bl); diffuseColor.rgb*=mix(1.,mix(.34,1.,skE),.06+.94*fd)*mix(.72+.62*q.z*fd+.18*(1.-fd),.86+.28*pf,bl)*(.85+.75*n); diffuseColor.rgb+=vec3(.16,.045,.012)*(1.-bl)*q.x*fd*(.4+n); }
          else { float g=gvN(vSp*9.); skH=g*.25*fd; skE=1.; diffuseColor.rgb*=.72+.42*n+.14*g; } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.85,roughnessFactor-.08*skH,skE);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=gvBump(normal,vViewPosition,skH,.075);');
  };
  mat.customProgramCacheKey = () => 'schuppen'; return mat;
}
// Flughaut: Adern, dunkler Ansatz an den Fingern, in der Mitte scheint das Licht durch
export function membrane(mat) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.tNoise = { value: noiseTex };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 sk; varying vec4 vSk; varying vec3 vSp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSk=sk; vSp=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vSk; varying vec3 vSp; float wT=0., wH=0.; ${NOISE}${BUMP}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float u=vSk.x, v=vSk.y, n=gvF(vSp*.9), m=gvF(vSp*3.); float a=abs(gvF(vec3(u*6.+n*.8,v*1.5,vSk.z*5.))-.5), b=abs(gvF(vec3(u*15.+m*.6,v*5.,vSk.z*5.+2.))-.5); float vein=max(smoothstep(.06,.0,a)*.8,smoothstep(.05,0.,b)*.22)*smoothstep(0.,.15,v); float mid=smoothstep(0.,.22,u)*smoothstep(1.,.78,u); float fold=sin(u*26.+n*7.)*.5+.5;
          wT=mid*(.45+.75*n)*(1.-.75*vein)*smoothstep(1.,.93,v); wH=vein*.55+fold*.22*mid+m*.25; diffuseColor.rgb*=(.45+.6*n+.2*fold)*(1.-.38*vein)*mix(.6,1.,mid); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=.35+1.9*wT;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=gvBump(normal,vViewPosition,wH,.10);');
  };
  mat.customProgramCacheKey = () => 'flughaut'; return mat;
}

// Figuren: Gegenlicht-Saum, Aufblitzen bei Treffern und Auflösen mit Glutkante
export function figMat(src, u, { local = 1, stone = false, cloth = false } = {}) {
  const m = src.clone();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    inject(s, 'vGv', `vGv = position*${local.toFixed(2)};`);
    if (cloth) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float cloth; uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed += vec3(sin(uTime*1.+position.y*4.+position.x*3.),0.,cos(uTime*.8+position.x*5.+position.y*3.))*cloth*.022;`)
      // Saum legt sich auf das Feld: alles unter 7 cm wird weich zusammengeschoben und kommt nie unter die Oberfläche
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>
        { float wy=(modelMatrix*vec4(transformed,1.)).y; const float H=.07;
          if(wy<H) transformed += inverse(mat3(modelMatrix))*vec3(0.,.006+(H-.006)*exp((wy-H)/(H-.006))-wy,0.); }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vGv; uniform float uDis,uFlash,uDead; uniform vec3 uEdge,uRim,uFlashC; float gvH;\n${NOISE}${BUMP}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float gvD=gvF(vGv*5.)*.9+.05; if(uDis>0. && gvD<uDis) discard;
        ${stone ? `gvH=gvF(vGv*4.)*.6+gvF(vGv*13.)*.4; diffuseColor.rgb*=mix(.45,1.2,smoothstep(.3,.7,gvH));` : `gvH=0.; diffuseColor.rgb*=mix(.78,1.08,gvF(vGv*9.));`}
        diffuseColor.rgb*=1.-uDead*.5;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${stone ? 'normal=gvBump(normal,vViewPosition,gvH,.022);' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float fr=pow(1.-saturate(dot(normalize(vViewPosition),normal)),2.6);
          totalEmissiveRadiance+=uRim*fr*(1.-uDead)+uFlashC*uFlash*(.14+fr*2.);
          if(uDis>0.) totalEmissiveRadiance+=uEdge*smoothstep(.13,.0,gvD-uDis)*7.; }`);
  };
  m.customProgramCacheKey = () => 'fig' + local + stone + cloth;
  return m;
}
