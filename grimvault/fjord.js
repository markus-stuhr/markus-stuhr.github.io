// Außenwelt der Eishöhle: erodiertes Gebirge, Fjord mit Eisschollen und Spiegelung, Tannenwald, Festung, Dorf, Mond und Polarlicht.
// Die Landschaft backt tools/fjord.py (Höhen, Normale, Mondschatten, Verdeckung); hier wird sie nur beleuchtet und bepflanzt.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE, noiseTex } from './shaders.js';
import { fetchSafe } from './clock.js';
import { TAU, clamp, sm, hash, noise } from './scenery.js';

const { sin, cos, PI, abs, hypot, max, min, floor, sqrt } = Math;
const WATER = -8, HW = 512, HH = 320, MOON = [-0.12, 0.35, -0.93], D = {};
const url = (n) => new URL(`models/${n}${new URL(import.meta.url).search}`, import.meta.url).href;
export const K = {};
export async function loadFjord() { await Promise.all([load(D, 'fjord'), load(K, 'kluft')]); }
async function load(D, name) {
  const tl = new T.TextureLoader(), tx = async (n) => { const t = await fetchSafe(() => tl.loadAsync(url(n))); t.flipY = false; t.colorSpace = T.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t; };
  const [n, m, b] = await Promise.all([tx(name + '_n.jpg'), tx(name + '_m.jpg'), fetchSafe(() => fetch(url(name + '.bin')).then((r) => { if (!r.ok) throw new Error(name + '.bin ' + r.status); return r.arrayBuffer(); }))]);
  D.n = n; D.m = m; D.h = new Uint16Array(b);
}
export const relief = (D) => (x, z) => { const u = clamp((x + 110) / 220) * (HW - 1.01), v = clamp((-z - 25) / 135) * (HH - 1.01), i = floor(u), j = floor(v), a = u - i, b = v - j, h = (p, q) => D.h[q * HW + p]; return (h(i, j) * (1 - a) * (1 - b) + h(i + 1, j) * a * (1 - b) + h(i, j + 1) * (1 - a) * b + h(i + 1, j + 1) * a * b) / 65535 * 72 - 14; };
export const height = relief(D);

// Warme Lichter: Dorf, Festung, Schiff (x, y, z, Stärke)
const WARM = [[12.5, -4.4, -45.2, 5], [18.4, -4.2, -49, 5], [-16, 2, -73.5, 16], [-1.5, -5.6, -47, 1.6]];
// Gemeinsames Licht: Mond, Himmel, Polarlicht, warme Fenster, Dunst mit Entfernung und Talnebel
const LIT = /* glsl */`
  uniform float time; uniform sampler2D tN,tM; uniform vec3 eye;
  const vec3 ML=vec3(-.8045,.5436,.2392);
  vec2 luv(vec3 p){ return vec2((p.x+110.)/220.,(-p.z-25.)/135.); }
  vec3 lit(vec3 alb, vec3 n, vec3 p, float sh, float ao){
    float d=max(dot(n,ML),0.); vec3 l=vec3(.62,.76,1.)*1.22*d*sh + mix(vec3(.018,.030,.055),vec3(.060,.105,.190),n.y*.5+.5)*ao + vec3(.012,.085,.058)*max(n.y*.7+.3-n.z*.2,0.)*ao*(.85+.15*sin(time*.4+p.x*.05));
    ${WARM.map(([x, y, z, s]) => `{ vec3 v=vec3(${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)})-p; float q=dot(v,v); l+=vec3(1.,.45,.13)*${s.toFixed(2)}*(.35+.65*max(dot(n,v)/sqrt(q),0.))/(1.5+q)*ao; }`).join('\n')}
    return alb*l; }
  vec3 air(vec3 c, vec3 p){ vec3 v=p-eye; float d=length(v); v/=d; float hz=1.-exp(-max(d-max(30.,length(eye)),0.)*.0072), mist=exp(-max(p.y+7.6,0.)*.34)*smoothstep(48.,120.,d)*(.45+.55*gvF(vec3(p.xz*.045+time*.012,time*.02)));
    vec3 a=vec3(.036,.090,.140)+vec3(.16,.22,.30)*pow(max(dot(v,normalize(vec3(${MOON}))),0.),7.); return mix(c,a,clamp(hz*(1.-.45*smoothstep(0.,40.,p.y))+mist*.5,0.,.93)); }`;
const SKY = /* glsl */`
  float cur(vec2 p,float s){ float w=gvF(vec3(p*.42+s,time*.018+s))-.5, w2=gvF(vec3(p*1.3-s,time*.035))-.5; float f=gvN(vec3(p.x*.34+w*2.6+w2*.35,p.y*.95+w*2.2+w2*.5,s*3.+time*.012)); f=1.-abs(f*2.-1.); f*=f; f*=f; f*=f; f*=f; return f*f; }
  vec3 aurora(vec3 r,int n){ if(r.y<.015) return vec3(0.); vec3 c=vec3(0.); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), N=float(n);
    for(int i=0;i<30;i++){ if(i>=n) break; float h=(float(i)+j)/N; vec2 p=r.xz*(1.+h*.95)/(r.y+.10)*.62; float k=cur(p,1.7); float ray=.35+.95*gvN(vec3(p*8.5+gvN(vec3(p*3.,2.))*1.5,time*.16)); float e=smoothstep(0.,.09,h)*exp(-h*3.4);
      c+=(mix(vec3(.10,.95,.46),vec3(.34,.20,.72),smoothstep(.12,.75,h)))*k*ray*e*smoothstep(.24,.46,gvF(vec3(p*.32+3.,time*.01))); }
    c*=24./N; return c/(1.+1.35*max(c.g,c.b))*smoothstep(.015,.17,r.y); }
  vec3 dome(vec3 r){ float y=max(r.y,0.); vec3 c=mix(vec3(.030,.078,.125),vec3(.0045,.010,.028),1.-exp(-y*4.6)); vec3 m=normalize(vec3(${MOON})); float d=max(dot(r,m),0.); return c+vec3(.17,.23,.32)*pow(d,60.)*.55+vec3(.06,.09,.13)*pow(d,8.)*.6; }
  float stl(vec3 r,float s,float th){ vec3 q=r*s,i=floor(q),f=fract(q)-.5; float h=fract(sin(dot(i,vec3(12.98,78.23,37.7)))*43758.5); float a=fract(h*917.3); return step(th,h)*smoothstep(.34,.0,length(f+vec3(a-.5,fract(a*7.)-.5,0.)*.3))*(.25+1.6*a*a*a)*(.8+.2*sin(time*(1.5+a*3.)+h*900.)); }`;
const uni = (time, H) => ({ time, tNoise: { value: noiseTex }, tN: { value: D.n }, tM: { value: D.m }, eye: { value: H.eye || (H.eye = new T.Vector3()) } });
const wv = 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';

// Material für Gebautes: k = 0 Mauerwerk, 1 Holz, 2 Dach mit Schnee, 3 Eigenfarbe
function built(U) {
  return new T.ShaderMaterial({ side: T.DoubleSide, uniforms: U, vertexShader: 'attribute vec4 kind; varying vec4 k; varying vec3 p,n; void main(){ p=position; n=normal; k=kind; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec4 k; varying vec3 p,n; ${NOISE}${LIT} void main(){ vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.); float nz=gvF(p*1.3), f=gvF(p*5.); vec3 c; float b=0.; float t=abs(N.x)>abs(N.z)?p.z:p.x;
      if(k.w<.5){ float row=p.y*2.6, o=floor(row); vec2 q=vec2(t*1.5+mod(o,2.)*.5+gvN(vec3(o,3.,1.))*.4,row); vec2 g=abs(fract(q)-.5); float fade=smoothstep(95.,45.,length(p-eye)); b=smoothstep(.40,.49,max(g.x*.94,g.y))*fade; float id=gvN(vec3(floor(q)*3.7,5.)); c=vec3(.20,.225,.26)*(.62+.42*id*fade+.55*nz)*(1.-.55*b); c*=mix(.6,1.,smoothstep(.3,.62,gvF(vec3(p.x*1.4,p.y*.25,p.z*1.4)))); }
      else if(k.w<1.5){ float q=p.y*4.4; float g=abs(fract(q)-.5)*2.; b=smoothstep(.62,1.,g); c=vec3(.135,.088,.058)*(.55+.9*gvF(vec3(t*.9,floor(q)*3.1,2.))+.4*f)*(1.-.75*b); N=normalize(N+vec3(0.,(fract(q)-.5)*-.9,0.)); }
      else if(k.w<2.5){ c=vec3(.085,.10,.13)*(.6+.8*gvF(vec3(p.x*3.,p.y*5.,p.z*3.))); }
      else c=k.rgb*(.75+.5*nz);
      float up=k.w>1.5&&k.w<2.5?.22:.62; float s=smoothstep(up,up+.16,N.y+(nz-.5)*.7+(f-.5)*.25); c=mix(c,vec3(.80,.86,.93)*(.92+.12*f),s*(k.w>2.5?.8:1.));
      float sh=smoothstep(.2,.6,texture2D(tN,luv(p)).b); c=lit(c,N,p,max(sh,smoothstep(-5.,3.,p.y)),(.7+.3*smoothstep(-8.,-4.,p.y))); gl_FragColor=vec4(air(c,p),1.); }` });
}
export const tag = (g, k, c = [0, 0, 0]) => { if (g.index) g = g.toNonIndexed(); for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n); const a = new Float32Array(g.attributes.position.count * 4); for (let i = 0; i < a.length; i += 4) { a[i] = c[0]; a[i + 1] = c[1]; a[i + 2] = c[2]; a[i + 3] = k; } g.setAttribute('kind', new T.BufferAttribute(a, 4)); return g; };
export const box = (w, h, d, x, y, z, ry = 0) => new T.BoxGeometry(w, h, d).translate(0, h / 2, 0).rotateY(ry).translate(x, y, z);

// Tannenzweig als Textur: Nadeln beidseitig, oben Schnee
let twigTex; const twig = () => { if (twigTex) return twigTex; const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'); let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const leaf = (px, py, a, l, w, col) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + sin(a) * l * 0.5, py - cos(a) * l * 0.5, px + sin(a) * l, py - cos(a) * l + l * 0.12); x.stroke(); };
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 24; i++) { const v = i / 23, py = 250 - v * 226, L = (1 - v) ** 0.8 * 52 + 8; for (const k of [-1, 1]) { const a = k * (1.05 - v * 0.45), n = floor(L / 3); if (!pass) leaf(64, py, a, L, 3, '#1c1710'); for (let j = 0; j < n; j++) { const q = j / n, bx = 64 + sin(a) * L * q, by = py - cos(a) * L * q, g = 34 + R() * 34; for (const m of [-1, 1]) leaf(bx, by, a + m * (0.5 + R() * 0.35), 6 + R() * 6, 2, pass ? `rgba(${215 + R() * 40 | 0},${225 + R() * 30 | 0},240,${R() < 0.26 ? 0.95 : 0})` : `rgb(${g * 0.78 | 0},${g * 1.12 | 0},${g * 0.66 | 0})`); } } }
  twigTex = new T.CanvasTexture(c); twigTex.colorSpace = T.NoColorSpace; twigTex.anisotropy = 4; return twigTex; };
function tree(whorls, per) { const P = [], U = [], N = [], put = (a, b, c, ua, ub, uc, n) => { for (const [v, u] of [[a, ua], [b, ub], [c, uc]]) { P.push(...v); U.push(...u); N.push(...n(v)); } }, nn = (v) => { const l = hypot(v[0], v[2]) || 1, q = hypot(v[0] / l * 0.75, 0.62, v[2] / l * 0.75); return [v[0] / l * 0.75 / q, 0.62 / q, v[2] / l * 0.75 / q]; };
  for (let i = 0; i < whorls; i++) { const t = i / (whorls - 1), y = 0.13 + t * 0.8, L = (0.235 * (1 - t) ** 0.85 + 0.03) * (0.85 + 0.3 * hash(i, per, 2)), m = max(3, Math.round(per * (1 - t * 0.45))); for (let j = 0; j < m; j++) { const a = (j + hash(i, j, 1) * 0.7) / m * TAU + i * 2.4, l = L * (0.8 + 0.4 * hash(i, j, 5)), w = l * 0.36, dr = 0.55 - t * 0.7, s = sin(a), c = cos(a), pt = (r, sd, dy) => [s * r + c * sd, y + dy, c * r - s * sd], q = [[0, 0.02], [0.55, -0.16 * dr], [1, -0.62 * dr]].map(([r, d]) => [pt(l * r, -w, d * l - 0.02 * r), pt(l * r, w, d * l - 0.02 * r), r]); for (let k = 0; k < 2; k++) { const [A, B, u] = q[k], [E, F, v] = q[k + 1]; put(A, B, F, [0, u], [1, u], [1, v], nn); put(A, F, E, [0, u], [1, v], [0, v], nn); } } }
  for (let j = 0; j < 2; j++) { const s = sin(j * PI / 2), c = cos(j * PI / 2), w = 0.035, q = (a, b) => [s * a, b, c * a]; put(q(-w, 0.86), q(w, 0.86), q(w, 1), [0, 0], [1, 0], [1, 1], nn); put(q(-w, 0.86), q(w, 1), q(-w, 1), [0, 0], [1, 1], [0, 1], nn); }
  const st = new T.CylinderGeometry(0.004, 0.017, 0.9, 5, 1, true).translate(0, 0.45, 0).toNonIndexed(), sp = st.attributes.position; for (let i = 0; i < sp.count; i++) { P.push(sp.getX(i), sp.getY(i), sp.getZ(i)); U.push(0.5, 0.012); N.push(st.attributes.normal.getX(i), 0, st.attributes.normal.getZ(i)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g; }

export function vista(G, H, time, props, low) {
  const U = uni(time, H), mesh = (g, m) => { const o = new T.Mesh(g, m); o.frustumCulled = false; G.add(o); return o; };
  // Himmel
  const S = mesh(new T.SphereGeometry(150, 48, 28), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; ${NOISE} uniform float time; ${SKY} void main(){ vec3 r=normalize(d), m=normalize(vec3(${MOON})); vec3 c=dome(r); float k=dot(r,m), md=smoothstep(.99925,.99938,k); vec3 a=aurora(r,${low ? 14 : 26});
      float ex=smoothstep(.0,.25,r.y)*(1.-md); c+=(vec3(.75,.86,1.)*stl(r,150.,.9925)+vec3(1.,.90,.78)*stl(r.zxy,95.,.9955)*1.2)*ex; float mw=gvF(vec3(r.x*4.+r.y*5.,r.y*4.-r.x*3.,2.)); c+=vec3(.030,.036,.062)*smoothstep(.34,.0,abs(r.x*.7+r.y-.72+(mw-.5)*.35))*mw*mw*2.*ex; c+=a*(1.-md);
      vec3 tx=normalize(cross(m,vec3(0.,1.,0.))), ty=cross(tx,m); vec2 q=vec2(dot(r,tx),dot(r,ty))/.0352; float mar=smoothstep(.42,.62,gvF(vec3(q*1.6+4.,1.))), cr=gvF(vec3(q*7.,3.)); c=mix(c,vec3(1.02,1.03,1.02)*(.98-.42*mar-.14*cr)*(1.-.25*dot(q,q)),md);
      float w=gvF(vec3(r.x*3./(r.y+.25)+time*.006,r.z*1.3/(r.y+.25),4.)), w2=gvF(vec3(r.x*9./(r.y+.25),r.z*4./(r.y+.25)+time*.01,7.)); float cl=smoothstep(.50,.80,w*.75+w2*.3)*smoothstep(.03,.2,r.y)*smoothstep(.75,.3,r.y); c=mix(c,vec3(.030,.052,.082)+vec3(.34,.42,.52)*pow(max(k,0.),22.),cl*.42*(1.-md*.5)); gl_FragColor=vec4(c,1.); }` })); S.renderOrder = -5;

  // Gebirge
  { const st = low ? 3 : 1.5, nx = floor(HW / st), nz = floor(HH / st), P = new Float32Array(nx * nz * 3), I = new Uint32Array((nx - 1) * (nz - 1) * 6); let o = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = -110 + 220 * i / (nx - 1), z = -25 - 135 * j / (nz - 1); P[o++] = x; P[o++] = height(x, z); P[o++] = z; } o = 0; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; I[o++] = a; I[o++] = a + 1; I[o++] = b; I[o++] = a + 1; I[o++] = b + 1; I[o++] = b; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(new T.BufferAttribute(I, 1));
    mesh(g, new T.ShaderMaterial({ uniforms: U, vertexShader: wv, fragmentShader: `varying vec3 p; ${NOISE}${LIT} void main(){ vec2 u=luv(p); vec3 a=texture2D(tN,u).rgb, m=texture2D(tM,u).rgb; vec3 n=vec3(a.r*2.-1.,0.,a.g*2.-1.); n.y=sqrt(max(.02,1.-dot(n,n))); float dist=length(p-eye), nr=smoothstep(120.,30.,dist);
      float b1=gvF(p*vec3(.9,1.7,.9)), b2=gvF(p*vec3(3.1,5.,3.1)+4.), st=gvF(vec3(p.x*.12,p.y*1.7+gvF(p*.25)*5.,p.z*.12)); float steep=1.-n.y;
      float rock=smoothstep(.27,.40,steep+(b1-.5)*.22+(st-.5)*.10+(b2-.5)*.10*nr-m.g*.10); rock*=1.-.55*smoothstep(26.,46.,p.y)*(1.-smoothstep(.45,.65,steep));
      vec3 e=vec3(.13,0.,0.); float r0=gvF(p*2.1); vec3 bn=vec3(gvF((p+e.xyy)*2.1)-r0,gvF((p+e.yxy)*2.1)-r0,gvF((p+e.yyx)*2.1)-r0)/.13; n=normalize(n-bn*mix(.035,.24,rock)*(.35+.65*nr));
      vec3 rc=mix(vec3(.070,.078,.094),vec3(.165,.170,.180),st*.7+b1*.4)*(.65+.7*b2); rc=mix(rc,vec3(.75,.82,.90),.42*smoothstep(.55,.72,b2+(n.y-.5)*.35)); vec3 sc=vec3(.80,.865,.94)*(.93+.10*b1); vec3 c=mix(sc,rc,rock);
      float fo=smoothstep(.50,.60,gvF(vec3(p.xz*.075,3.))+.10*(b1-.5))*smoothstep(11.,3.,p.y+(b1-.5)*6.)*smoothstep(.62,.40,steep)*smoothstep(-7.,-5.8,p.y)*smoothstep(58.,82.,dist); float cr=smoothstep(.30,.62,gvN(p*vec3(2.6,.5,2.6))); c=mix(c,mix(vec3(.022,.040,.038),vec3(.30,.36,.40),cr*.45),fo*.88);
      float wet=smoothstep(.55,.0,p.y+8.+(b1-.5)*.35); c=mix(c,vec3(.035,.045,.055),wet*.85); float sh=a.b; vec3 l=lit(c,n,p,sh,m.r*m.r*.75+.25*m.r); l+=vec3(.7,.85,1.)*pow(gvN(p*17.),22.)*(1.-rock)*(1.-fo)*nr*.9*(.2+sh); gl_FragColor=vec4(air(l,p),1.); }` })); }

  // Wasser: Der gespiegelte Strahl tastet das Höhenfeld ab, so stehen Berge und Fenster kopf im Fjord
  mesh(new T.PlaneGeometry(220, 135).rotateX(-PI / 2).translate(0, WATER, -92.5), new T.ShaderMaterial({ uniforms: U, vertexShader: wv, fragmentShader: `varying vec3 p; ${NOISE}${LIT}${SKY}
      float hgt(vec2 q){ return texture2D(tM,vec2((q.x+110.)/220.,(-q.y-25.)/135.)).b*72.-14.; }
      vec2 h2(vec2 q){ return fract(sin(vec2(dot(q,vec2(127.1,311.7)),dot(q,vec2(269.5,183.3))))*43758.5453); }
      vec3 vor(vec2 q){ vec2 i=floor(q),f=fract(q),mr,mg; float md=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),r=g+h2(i+g)*.86-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; } } float e=9.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec2 g=mg+vec2(x,y),r=g+h2(i+g)*.86-f; if(dot(mr-r,mr-r)>1e-4) e=min(e,dot(.5*(mr+r),normalize(r-mr))); } return vec3(e,h2(i+mg)); }
      void main(){ vec3 v=normalize(p-eye); float dist=length(p-eye); vec2 q=p.xz; float g1=gvF(vec3(q*vec2(.5,.95)+time*vec2(.05,.09),time*.12))-.5, g2=gvF(vec3(q*vec2(1.9,3.4)-time*.08,time*.22))-.5; float calm=.35+.65*smoothstep(.38,.62,gvF(vec3(q*.05,time*.01+2.))); vec3 n=normalize(vec3((g1*.05+g2*.035)*calm,1.,(g1*.09+g2*.05)*calm)); vec3 r=reflect(v,n); r.y=max(r.y,.012);
        vec3 re=dome(r)+aurora(r,8); float t=.6,hit=0.; vec3 h=p; for(int i=0;i<${low ? 14 : 26};i++){ h=p+r*t; float d=h.y-hgt(h.xz); if(h.z<-159.||abs(h.x)>109.||h.y>58.) break; if(d<0.){ hit=1.; break; } t+=max(.5,d*.55)+t*.02; }
        if(hit>.5){ vec2 u=luv(h); vec3 a=texture2D(tN,u).rgb,m=texture2D(tM,u).rgb; vec3 k=vec3(a.r*2.-1.,0.,a.g*2.-1.); k.y=sqrt(max(.02,1.-dot(k,k))); re=air(lit(mix(vec3(.8,.86,.94),vec3(.13,.14,.16),smoothstep(.27,.42,1.-k.y)),k,h,a.b,m.r),h); }
        float fr=.03+.97*pow(1.-max(dot(-v,n),0.),5.); vec3 c=vec3(.004,.015,.024)+vec3(.004,.022,.020)*(.6+g1); c=mix(c,re,clamp(fr*1.15+.10,0.,1.));
        ${WARM.map(([x, y, z, s]) => `{ vec3 L=vec3(${x.toFixed(2)},${(-16 - y).toFixed(2)},${z.toFixed(2)}); vec3 k=normalize(L-eye); float dx=abs(v.x/v.z-k.x/k.z)*(1.-g2*.6), dy=abs(v.y/v.z-k.y/k.z); c+=vec3(1.,.48,.15)*exp(-dx*dx*${s > 9 ? '700.' : '2600.'}-dy*dy*70.)*(.45+1.5*smoothstep(-.05,.18,g2))*${(0.07 * sqrt(s)).toFixed(3)}; }`).join('\n')}
        c+=vec3(.8,.9,1.)*pow(max(dot(r,normalize(vec3(${MOON}))),0.),350.)*1.5;
        // Treibeis: bereifte Schollen, zum Ufer hin dichter
        float dep=hgt(q); float dn=smoothstep(-13.,-8.,dep)*.42+(gvF(vec3(q*.055,9.))-.5)*1.5+smoothstep(-52.,-34.,q.y)*.16; vec2 wq=q+(vec2(gvF(vec3(q*.6,1.)),gvF(vec3(q*.6,5.)))-.5)*.9; vec3 a=vor(wq*.30), b=vor(wq*.95+7.); float e1=a.x/.30, e2=b.x/.95; float on=step(a.y,dn*1.25+.12), on2=step(b.y,dn*1.1-.02); float w=.02+dist*.0012; float i1=on*smoothstep(.07,.07+w*2.,e1), i2=on2*(1.-on)*smoothstep(.05,.05+w*2.,e2); float ice=max(i1,i2), ed=on>.5?e1:e2;
        vec3 tex=vec3(.70,.79,.88)*(.62+.55*gvF(vec3(q*1.5,2.)))*(on>.5?.75+.4*a.z:.65+.4*b.z); tex=mix(tex,vec3(.22,.42,.50),smoothstep(.5,.3,gvF(vec3(q*.7,6.)))*.6); vec3 iv=lit(tex,normalize(vec3(g2*.12,1.,g1*.12)),p+vec3(0.,.2,0.),smoothstep(.1,.7,texture2D(tN,luv(p)).b),.9); iv+=vec3(.10,.17,.21)*smoothstep(.22,.05,ed)*.6; c=mix(c,iv,ice*.96); c*=1.-.5*(on+on2*(1.-on))*(1.-ice)*smoothstep(.0,.06,ed);
        gl_FragColor=vec4(air(c,p),1.); }` }));

  // Wald: dicht an den Hängen, licht am Ufer
  { const A = [], B = [], lim = low ? 520 : 1700; for (let i = 0; i < 30000 && A.length + B.length < lim; i++) { const a = hash(i, 1, 9), b = hash(i, 2, 9), z = -29 - b * b * 78, x = (a * 2 - 1) * (24 - z * 0.62), y = height(x, z); if (y < WATER + 0.75 || y > 9.5) continue; const s = hypot(height(x + 0.5, z) - y, height(x, z + 0.5) - y) * 2; if (s > 1.15 || hypot((x - 15) / 7.6, (z + 47) / 5.6) < 1 || hypot((x + 16) / 7.5, (z + 79) / 6) < 1) continue; if (noise(x * 0.09, 4, z * 0.09) * 0.8 + hash(i, 3, 9) * 0.9 < 0.32 - (z < -60 ? 0.2 : 0)) continue; const k = (1.7 + 2.5 * hash(i, 4, 9) ** 1.6) * (0.75 + 0.25 * sm(9, 0, y)); (z > -62 ? A : B).push([x, y - 0.12, z, k, hash(i, 5, 9) * TAU]); }
    const m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...U, tT: { value: twig() } }, vertexShader: 'attribute vec4 at; attribute float an; varying vec2 u; varying vec3 p,n; varying float y; uniform float time; void main(){ u=uv; y=position.y; float c=cos(an),s=sin(an); vec3 q=position; q=vec3(c*q.x+s*q.z,q.y,c*q.z-s*q.x)*vec3(.95+.2*fract(an*3.),1.,.95+.2*fract(an*3.)); n=vec3(c*normal.x+s*normal.z,normal.y,c*normal.z-s*normal.x); q.x+=q.y*q.y*.018*sin(time*.9+at.x*.4); p=q*at.w+at.xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
      fragmentShader: `varying vec2 u; varying vec3 p,n; varying float y; uniform sampler2D tT; ${NOISE}${LIT} void main(){ vec4 t=texture2D(tT,u); if(t.a<.34) discard; vec3 a=t.rgb/max(t.a,.5); a*=a; float w=smoothstep(.3,.7,a.b); a=mix(a*1.1,vec3(.74,.80,.87),w*.62); float sh=smoothstep(.15,.6,texture2D(tN,luv(p)).b); vec3 c=lit(a,normalize(n),p,sh,(.18+.82*smoothstep(.05,.95,y))*(.22+.78*smoothstep(.05,.75,u.y))); gl_FragColor=vec4(air(c,p),1.); }` });
    for (const [L, g] of [[A, tree(low ? 9 : 13, low ? 6 : 8)], [B, tree(low ? 6 : 8, 5)]]) { const q = new T.InstancedBufferGeometry(); for (const k of ['position', 'uv', 'normal']) q.setAttribute(k, g.attributes[k]); q.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(L.flatMap((v) => v.slice(0, 4))), 4)); q.setAttribute('an', new T.InstancedBufferAttribute(new Float32Array(L.map((v) => v[4])), 1)); q.instanceCount = L.length; mesh(q, m); } }

  const o = [], win = [], pane = (x, y, z, ry, w, h) => win.push(new T.PlaneGeometry(w, h).rotateY(ry).translate(x, y, z));
  // Festung auf der Felsnase
  { const X = -16, Z = -79, b = min(height(X, Z), 1.7) - 0.4, tower = (x, z, r, h, roof, y = b) => { x += X; z += Z; o.push(tag(new T.CylinderGeometry(r * 0.9, r * 1.08, h + 4, 22, 1, true).translate(x, y + h / 2 - 2, z), 0), tag(new T.CylinderGeometry(r * 1.16, r * 0.9, r * 0.4, 22, 1).translate(x, y + h + r * 0.2, z), 0)); const n = floor(r * 9); for (let i = 0; i < n; i++) { const a = i / n * TAU; o.push(tag(box(r * 0.36, r * 0.34, r * 0.16, x + sin(a) * r * 1.08, y + h + r * 0.4, z + cos(a) * r * 1.08, a), 0)); } if (roof) o.push(tag(new T.CylinderGeometry(0.02, r * 1.0, roof, 22, 4, true).translate(x, y + h + r * 0.4 + roof / 2, z), 2), tag(new T.CylinderGeometry(0.02, 0.035, 0.9, 5).translate(x, y + h + r * 0.4 + roof + 0.35, z), 3, [0.2, 0.2, 0.22]));
      for (let i = 0; i < h / 1.9 - 0.6; i++) for (const a of [-0.7, 0.15, 0.95]) if (hash(i, x + a, z) < 0.36) pane(x + sin(a) * r * 1.0, y + 1.6 + i * 1.9, z + cos(a) * r * 1.0, a, 0.13, 0.42); };
    tower(-0.6, -1.6, 1.55, 11.5, 4.6); tower(-3.6, -0.4, 1.0, 7.2, 3); tower(2.6, -1.2, 1.15, 8.6, 3.5); tower(-5.4, 2.4, 0.95, 4.6, 0); tower(5.0, 2.2, 0.95, 5, 0); tower(1.2, 1.0, 0.62, 9.4, 2.4); tower(-1.3, 4.1, 0.75, 3.9, 0); tower(1.3, 4.1, 0.75, 3.9, 0);
    const wall = (x0, z0, x1, z1, h, t = 0.7) => { const l = hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0) - PI / 2, cx = X + (x0 + x1) / 2, cz = Z + (z0 + z1) / 2; o.push(tag(box(l, h + 4, t, cx, b - 4, cz, a), 0)); const n = floor(l / 0.62); for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; o.push(tag(box(0.32, 0.34, 0.2, X + x0 + (x1 - x0) * f + sin(a) * t * 0.4, b + h, Z + z0 + (z1 - z0) * f + cos(a) * t * 0.4, a), 0)); } };
    wall(-5.4, 2.4, -1.3, 4.1, 2.9); wall(1.3, 4.1, 5, 2.2, 2.9); wall(-1.3, 4.1, 1.3, 4.1, 3.2); wall(-5.4, 2.4, -3.6, -0.4, 3); wall(5, 2.2, 2.6, -1.2, 3);
    const hall = (x, z, w, h, d, rf) => { o.push(tag(box(w, h, d, X + x, b, Z + z), 0)); const g = new T.BufferGeometry(), W = w / 2 + 0.15, Dd = d / 2 + 0.2; g.setAttribute('position', new T.Float32BufferAttribute([-W, 0, Dd, W, 0, Dd, W, rf, 0, -W, 0, Dd, W, rf, 0, -W, rf, 0, W, 0, -Dd, -W, 0, -Dd, -W, rf, 0, W, 0, -Dd, -W, rf, 0, W, rf, 0, W, 0, Dd, W, 0, -Dd, W, rf, 0, -W, 0, -Dd, -W, 0, Dd, -W, rf, 0], 3)); g.computeVertexNormals(); o.push(tag(g.translate(X + x, b + h, Z + z), 2)); for (let i = 0; i < w / 0.9 - 1; i++) pane(X + x - w / 2 + 0.8 + i * 0.9, b + h * 0.72, Z + z + d / 2 + 0.02, 0, 0.2, 0.75); }; hall(0.4, -0.2, 5.2, 5.4, 2.6, 2); pane(X, b + 0.9, Z + 4.5, 0, 0.8, 1.3); }

  // Dorf: Blockhäuser mit dickem Schneedach, Rauch aus den Schloten
  const smoke = []; for (const [x, z, ry, s, l] of [[10.6, -44.4, -0.35, 1, 3.2], [15.4, -44.2, 0.25, 0.9, 2.8], [18.9, -47.4, -0.5, 1.05, 3.4], [13.6, -48.8, 0.12, 1.1, 3.8], [9.4, -49.2, 0.5, 0.85, 2.6], [17.2, -51.6, -0.2, 0.95, 3]]) {
    const y = max(WATER + 0.5, height(x, z)) - 0.12, M = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(s, s, s)), w = 1.05, h = 1.15, L = l / 2, rf = 1.35, add = (g, k, c) => o.push(tag(g.applyMatrix4(M), k, c)); add(box(w * 2, h + 0.5, l, 0, -0.5, 0), 1);
    const gb = new T.BufferGeometry(); gb.setAttribute('position', new T.Float32BufferAttribute([-w, h, L, w, h, L, 0, h + rf * 0.93, L, w, h, -L, -w, h, -L, 0, h + rf * 0.93, -L], 3)); gb.computeVertexNormals(); add(gb, 1);
    for (const k of [-1, 1]) { const sl = hypot(w + 0.35, rf * 1.3), an = Math.atan2(rf * 1.3, w + 0.35), q = new T.BoxGeometry(sl, 0.2, l + 0.55, 10, 1, 12), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const f = p.getX(i) / sl + 0.5; if (p.getY(i) > 0) p.setY(i, 0.12 + 0.13 * sm(0, 0.12, f) + 0.05 * noise(p.getX(i) * 2, k + s * 9, p.getZ(i) * 2) - 0.1 * sm(0.94, 1, f)); } q.computeVertexNormals(); q.translate(sl / 2, 0, 0).rotateZ(-an).translate(0, h + rf, 0); if (k < 0) q.rotateY(PI); add(q, 2); }
    add(box(0.36, 1.1, 0.36, 0.42, h + 0.75, -L * 0.4), 0); for (let i = 0; i < 3; i++) add(box(0.09, 1.0 + i * 0.05, 0.09, -0.5 + i * 0.5, -0.1, L + 0.35), 1);
    const W = (a, b, c, r, ww, hh) => win.push(new T.PlaneGeometry(ww, hh).rotateY(r).translate(a, b, c).applyMatrix4(M)); W(-0.55, 0.62, L + 0.012, 0, 0.3, 0.32); W(0.55, 0.62, L + 0.012, 0, 0.3, 0.32); W(0, h + 0.42, L + 0.012, 0, 0.2, 0.24); for (const k of [-1, 1]) for (const t of [-0.25, 0.25]) W(k * (w + 0.012), 0.62, t * l, k * PI / 2, 0.32, 0.3); smoke.push(new T.Vector3(0.42, h + 1.9, -L * 0.4).applyMatrix4(M)); }

  // Langschiff zwischen den Schollen
  if (props.longship) { const src = props.longship, bx = new T.Box3().setFromObject(src), ct = bx.getCenter(new T.Vector3()), M = new T.Matrix4().compose(new T.Vector3(-1.5, WATER + 0.35, -47), new T.Quaternion().setFromEuler(new T.Euler(0.03, 1.15, 0.05)), new T.Vector3(2.1, 2.1, 2.1)); src.updateMatrixWorld(true); src.traverse((q) => { if (!q.isMesh) return; const c = q.material.color, g = q.geometry.clone().applyMatrix4(q.matrixWorld).translate(-ct.x, -bx.min.y - 0.3, -ct.z).applyMatrix4(M); o.push(tag(g, 3, [c.r * 0.55, c.g * 0.5, c.b * 0.48])); }); }
  mesh(mergeGeometries(o), built(U));
  const wg = mergeGeometries(win); mesh(wg, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: U, vertexShader: 'varying vec3 p; varying vec2 u; void main(){ u=uv; p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 p; varying vec2 u; ${NOISE} uniform float time; void main(){ vec2 g=abs(u-.5); float bar=max(smoothstep(.05,.02,g.x),smoothstep(.05,.02,g.y))+smoothstep(.43,.48,max(g.x,g.y)); float f=.8+.2*gvN(vec3(p.x*3.,p.z*3.,time*1.6)); vec3 c=mix(vec3(2.4,1.05,.28),vec3(1.3,.42,.09),length(u-vec2(.5,.35))*1.3)*f; gl_FragColor=vec4(c*(1.-.8*min(bar,1.)),1.); }` }));
  { const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0); g.setIndex(q.index); g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('at', new T.InstancedBufferAttribute(new Float32Array(smoke.flatMap((v) => v.toArray())), 3)); g.instanceCount = smoke.length;
    const s = mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: 'attribute vec3 at; varying vec2 u; varying float s; uniform vec3 eye; void main(){ u=uv; s=at.x; vec2 d=normalize(eye.xz-at.xz); vec3 p=at+vec3(d.y,0.,-d.x)*position.x*2.6+vec3(0.,position.y*5.5,0.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: `varying vec2 u; varying float s; uniform float time; ${NOISE} void main(){ float x=(u.x-.5)-(u.y*u.y*.22)-(gvF(vec3(u.y*2.-time*.22,s,1.))-.5)*u.y*.4; float w=.035+u.y*.15; float d=exp(-x*x/(w*w))*smoothstep(0.,.05,u.y)*smoothstep(1.,.25,u.y); d*=.35+.9*gvF(vec3(u.x*6.,u.y*5.-time*.5,s)); gl_FragColor=vec4(mix(vec3(.30,.24,.20),vec3(.20,.27,.35),smoothstep(0.,.3,u.y)),d*.5); }` })); s.renderOrder = 2; }
}
