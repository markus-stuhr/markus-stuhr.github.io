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
