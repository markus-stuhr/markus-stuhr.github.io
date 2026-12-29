// Kulisse des Builders: Holztisch und unscharfes Wohnzimmer, komplett prozedural.
import * as THREE from 'three';

// ─── Zimmer → Umgebungstexturen ──────────────────────────────────────────────
// background: nur das Zimmer (unscharf im Bild), light: Zimmer + Softboxen (Reflexionen auf den Steinen)
export function roomEnvironment(renderer, night) {
  const s = new THREE.Scene(), F = -11, C = 17, W = 32;      // Boden, Decke, halbe Breite; Ursprung = Tischplatte
  const lam = (c, e = 0) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, ...(e ? { emissive: c, emissiveIntensity: e } : {}) });
  const glow = (c, i) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide });
  const box = (x, y, z, w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); s.add(o); return o; };
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // Hülle
  const wall = lam(0xe2d3bd), H = C - F, my = (C + F) / 2;
  box(0, F - .5, 0, 2 * W, 1, 2 * W, lam(0x7a5232)); box(0, C + .5, 0, 2 * W, 1, 2 * W, lam(0xf2ece2));
  box(0, my, W, 2 * W, H, 1, wall); box(0, my, -W, 2 * W, H, 1, wall); box(W, my, 0, 1, H, 2 * W, lam(0xb9c4b4)); box(-W, my, 0, 1, H, 2 * W, wall);
  for (const [x, z, w, d] of [[0, W - .8, 64, .6], [0, -W + .8, 64, .6], [W - .8, 0, .6, 64], [-W + .8, 0, .6, 64]]) box(x, F + .8, z, w, 1.6, d, lam(0xf4efe6));
  box(4, F + .1, 14, 34, .2, 24, lam(0x9c4a38)); box(4, F + .2, 14, 29, .2, 19, lam(0xd8b58a));   // Teppich

  // Fenster: hell bei Tag, blaue Stunde bei Nacht
  const pane = night ? glow(0x27406e, .35) : glow(0xe9f3ff, 5.5), frame = lam(0xfaf7f0), cloth = lam(night ? 0x8a6f58 : 0xe8d9bf);
  const win = (cx, cy, cz, w, h, onX) => {
    const add = (u, v, du, dv, t, m) => onX ? box(cx - Math.sign(cx) * t, cy + v, cz + u, .4, dv, du, m) : box(cx + u, cy + v, cz - Math.sign(cz) * t, du, dv, .4, m);
    add(0, 0, w, h, .7, pane); add(0, 0, .6, h, 1, frame); add(0, h * .12, w, .5, 1, frame);
    for (const k of [-1, 1]) { add(k * w / 2, 0, .8, h, 1, frame); add(0, k * h / 2, w + .8, .8, 1, frame); for (let i = 0; i < 5; i++) add(k * (w / 2 + .6 + i * .75), -.8, .55, h + 3.5, 1.3 + (i % 2) * .5, cloth); }
  };
  win(W, 4.5, 3, 15, 15, true); win(8, 5, -W, 13, 15, false); win(-14, 5, -W, 10, 15, false);

  // Bücherregal
  const wood = lam(0x6b4426), cols = [0xb5382c, 0x2f5d8a, 0xe0a93b, 0x3f7a55, 0xe9dfc8, 0x7b3f61, 0x38424f, 0xd8743a];
  box(-3, F + 11, W - 1.1, 23, 22, .6, lam(0x54361f));
  for (let i = 0; i < 6; i++) { box(-3, F + .6 + i * 4.3, W - 2.6, 23, .5, 3.2, wood); if (i < 5) for (let x = -14; x < 7.6;) { const w = .5 + r() * .7, h = 2.3 + r() * 1.3; if (r() > .13) box(x + w / 2, F + .9 + i * 4.3 + h / 2, W - 2.7, w * .92, h, 2.2, lam(cols[r() * 8 | 0])); x += w + (r() > .9 ? 1.6 : 0); } }
  for (const x of [-14.6, 8.6]) box(x, F + 11, W - 2.6, .6, 22.4, 3.4, wood);

  // Sofa mit Kissen, Bild, Pflanze, Kommode
  const sofa = lam(0x3f6673);
  box(W - 6, F + 2.6, -14, 8, 3.4, 20, sofa); box(W - 3, F + 5.6, -14, 2.6, 6, 20, sofa); for (const z of [-24.5, -3.5]) box(W - 6, F + 3.8, z, 8, 5.4, 2, sofa);
  box(W - 5.4, F + 5.8, -19, 1.6, 3.6, 3.8, lam(0xe0a93b)).rotation.z = .3; box(W - 5.4, F + 5.8, -9, 1.6, 3.6, 3.8, lam(0xc9553c)).rotation.z = .3;
  box(-W + .8, 5, 8, .4, 9, 13, lam(0x2c2620)); box(-W + 1.1, 5, 8, .3, 7.6, 11.6, lam(0xd98b52)); box(-W + 1.3, 3.6, 8, .3, 3.4, 11.6, lam(0x2f6f7d));
  box(-W + 4, F + 4, 6, 6, 8, 18, lam(0x8a5a34)); box(-W + 4, F + 9.4, 11, 2.4, 2.8, 2.4, lam(0xe9dfc8));
  box(15.5, F + 2, W - 6, 4, 4, 4, lam(0xd9cbb5));
  for (let i = 0; i < 34; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), lam([0x3d7a3a, 0x2c5f2f, 0x5a9446][i % 3])); const a = r() * 6.28, q = r() * 3.4; l.position.set(15.5 + Math.cos(a) * q, F + 5 + r() * 9, W - 6 + Math.sin(a) * q); l.scale.set(.5 + r(), .9 + r(), .5 + r()); s.add(l); }

  // Lampen: Stehlampe in der Ecke, Pendelleuchte
  const lamp = (x, y, z, R, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(R * .7, R, R * 1.5, 24, 1, true), glow(0xffc27a, i)); m.position.set(x, y, z); s.add(m); return m; };
  box(24, F + 9, 23, .4, 18, .4, lam(0x2c2620)); lamp(24, F + 19, 23, 3, night ? 9 : 2.6);
  lamp(-21, F + 13.4, 4, 2, night ? 7 : 1.6);
  const pt = (x, y, z, c, i, d = 0) => { const l = new THREE.PointLight(c, i, d, 1.6); l.position.set(x, y, z); s.add(l); };
  pt(24, F + 18, 22, 0xffab5e, night ? 90 : 26); pt(-22, F + 14, 4, 0xffab5e, night ? 40 : 10);
  if (!night) { pt(W - 6, 5, 3, 0xf2f7ff, 85); pt(8, 6, -W + 6, 0xf2f7ff, 85); pt(-14, 6, -W + 6, 0xf2f7ff, 60); }
  s.add(new THREE.HemisphereLight(night ? 0x35466e : 0xfff6e8, night ? 0x1c1008 : 0x8a6748, night ? .22 : 1.25));

  const g = new THREE.PMREMGenerator(renderer);
  const background = g.fromScene(s, 0, .1, 200).texture;
  // Unsichtbare Studio-Softboxen: geben den Steinen klare Glanzkanten
  const k = night ? .05 : 1, soft = (x, y, z, w, h, i, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(c, i * k)); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  soft(-4, 16, -3, 15, 10, 5, 0xfffaf0); soft(-17, 8, -9, 5, 13, 5, 0xfff1dc); soft(18, 7, -5, 4, 14, 3.6, 0xdfeaff); soft(5, 6, 18, 15, 4, 2.2, 0xffffff);
  const light = g.fromScene(s, .01, .1, 200).texture;
  g.dispose();
  s.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  return { background, light };
}

// ─── Holztisch ───────────────────────────────────────────────────────────────
// Maserung wird einmal auf der Grafikkarte in Texturen gerechnet (Farbe bzw. Relief + Rauheit)
// Feinzeichnung aus der Nähe, im Shader gerechnet und dadurch immer scharf: Fasern, Poren, Glanzunterschiede.
// Jede Lage verschwindet, bevor sie feiner als ein Pixel wird (sonst flimmert sie).
const NOISE = `float gh(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(gh(i), gh(i+vec2(1,0)), f.x), mix(gh(i+vec2(0,1)), gh(i+vec2(1,1)), f.x), f.y); }
  float keep(float w){ return 1. - smoothstep(.25, .8, w); }
`;
const DETAIL = `
  { vec2 p = vMapUv * SIZE; float bo = floor(p.y / 10.5); p += vec2(gh(vec2(bo, 3.7)) * 311., gh(vec2(bo, 9.1)) * 97.); p.y += (gn(p * vec2(.12, .5)) - .5) * .7;
    float fw = max(fwidth(p.y), fwidth(p.x) * .06);
    float a = (gn(p * vec2(.8, 26.)) - .5) * keep(fw * 26.), b = (gn(p * vec2(1.6, 61.)) - .5) * keep(fw * 61.), c = (gn(p * vec2(3.5, 140.)) - .5) * keep(fw * 140.);
    vec2 pc = p * vec2(1.3, 41.); pc.x += gh(vec2(floor(pc.y), 5.)) * 7.; vec2 pf = fract(pc); float on = step(.72, gh(floor(pc) + 2.3)) * (.3 + .7 * gh(floor(pc) + 4.4)), len = .25 + .7 * gh(floor(pc) + 8.1);
    float pore = on * smoothstep(0., .08, pf.x) * smoothstep(len, len * .7, pf.x) * smoothstep(.5, .15, abs(pf.y - .5)) * keep(fw * 41. * 1.2);
    diffuseColor.rgb *= 1. + a * .3 + b * .26 + c * .22 - pore * .26;
    grainH = a * .5 + b * .4 + c * .25 - pore * .7; grainR = a * .8 + b * .6 + pore * .9 + (gn(p * .35) - .5) * .7; }`;
const WOOD = `varying vec2 u; uniform vec2 size; uniform float relief;
  float h1(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
  void main(){
    vec2 p = u * size; const float PW = 10.5;                      // Bohlenbreite in Noppen
    float id = floor(p.y / PW), r = h1(vec2(id, 3.7)), v = fract(p.y / PW); vec2 q = p + vec2(r * 311., r * 97.);
    float warp = fbm(vec2(q.x * .012, q.y * .13)) * 9.;
    float ring = q.y * .5 + warp; ring = fract(ring); ring = smoothstep(0., .75, ring) * smoothstep(1., .86, ring);
    float fibre = fbm(vec2(q.x * .10, q.y * 9.)), fine = n(vec2(q.x * .5, q.y * 34.));
    float pore = smoothstep(.74, .95, n(vec2(q.x * .30, q.y * 22.))) * (.35 + .65 * ring);
    float gap = smoothstep(0., .012, min(v, 1. - v));
    vec3 c = mix(vec3(.315,.185,.098), vec3(.19,.102,.050), ring * .45 + (fibre - .5) * .55);
    c *= .84 + .32 * r; c *= .93 + .14 * fine; c *= .82 + .36 * fbm(q * .05); c *= 1. - .22 * pore; c *= mix(.22, 1., gap);
    float height = (1. - pore * .75) * .8 + fibre * .2; height *= gap;
    float rough = .40 + fibre * .16 + pore * .25 + fbm(p * .07) * .12;
    gl_FragColor = relief > .5 ? vec4(height, rough, 0., 1.) : vec4(pow(clamp(c, 0., 1.), vec3(1. / 2.2)), 1.); }`;

export function woodenTable(renderer, W, D, top, texSize) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene();
  const bake = relief => {
    const rt = new THREE.WebGLRenderTarget(texSize, Math.round(texSize * D / W), { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8, depthBuffer: false });
    const m = new THREE.ShaderMaterial({ uniforms: { size: { value: new THREE.Vector2(W, D) }, relief: { value: relief } }, fragmentShader: WOOD,
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', depthTest: false, toneMapped: false });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q);
    renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(null);
    sc.remove(q); m.dispose(); return rt.texture;
  };
  const map = bake(0), rel = bake(1);
  const mat = new THREE.MeshPhysicalMaterial({ map, bumpMap: rel, bumpScale: 1.2, roughnessMap: rel, roughness: 1, clearcoat: .3, clearcoatRoughness: .28 });
  // Farbtextur ist gammakodiert gespeichert → im Shader zurückrechnen
  mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= pow(texture2D(map, vMapUv).rgb, vec3(2.2));' + DETAIL)
      .replace('#include <common>', '#include <common>\n' + NOISE + `const vec2 SIZE = vec2(${W.toFixed(1)}, ${D.toFixed(1)}); float grainH; float grainR;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + grainR * .22, .12, 1.);')
      .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
        { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          vec3 gr = sign(det) * (dFdx(grainH) * r1 + dFdy(grainH) * r2);
          normal = normalize(abs(det) * normal - gr * .016); clearcoatNormal = normalize(abs(det) * clearcoatNormal - gr * .007); }`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoatRoughness = clamp(material.clearcoatRoughness + grainR * .16, .08, 1.);'); };
  const x = W / 2, z = D / 2, r = 7, sh = new THREE.Shape();
  sh.moveTo(-x + r, -z); sh.lineTo(x - r, -z); sh.absarc(x - r, -z + r, r, -Math.PI / 2, 0); sh.lineTo(x, z - r); sh.absarc(x - r, z - r, r, 0, Math.PI / 2);
  sh.lineTo(-x + r, z); sh.absarc(-x + r, z - r, r, Math.PI / 2, Math.PI); sh.lineTo(-x, -z + r); sh.absarc(-x + r, -z + r, r, Math.PI, Math.PI * 1.5);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 2.4, bevelThickness: .6, bevelSize: .6, bevelSegments: 5, curveSegments: 20 });
  g.rotateX(-Math.PI / 2); g.computeBoundingBox(); g.translate(0, top - g.boundingBox.max.y, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / W + .5, p.getZ(i) / D + .5);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true;
  return m;
}
