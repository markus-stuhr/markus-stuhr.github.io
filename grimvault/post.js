import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { NOISE, noiseTex } from './shaders.js';

export const NL = 9; // Lichter, die den Nebel färben
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const quad = (uniforms, fragmentShader, defines = {}) => new FullScreenQuad(new T.ShaderMaterial({
  uniforms, fragmentShader, vertexShader: VS, defines, depthTest: false, depthWrite: false }));

export class Post {
  constructor(renderer, scene, camera, moon, low) {
    Object.assign(this, { r: renderer, scene, camera, moon, low });
    const hf = { type: T.HalfFloatType };
    this.rt = new T.WebGLRenderTarget(4, 4, { ...hf, samples: 2 });
    this.rt.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    this.fogRT = new T.WebGLRenderTarget(4, 4, { ...hf, depthBuffer: false });
    this.fogB = this.fogRT.clone(); this.comp = new T.WebGLRenderTarget(4, 4, { ...hf, depthBuffer: false });
    this.bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.55, 0.65, 0.95);
    const arr = (f) => Array.from({ length: NL }, f);
    this.fog = {
      tDepth: { value: this.rt.depthTexture }, tNoise: { value: noiseTex }, tShadow: { value: null },
      invPV: { value: new T.Matrix4() }, shM: { value: moon.shadow.matrix }, cam: { value: new T.Vector3() }, time: { value: 0 },
      L: { value: arr(() => new T.Vector4(0, -99, 0, 1)) }, LC: { value: arr(() => new T.Color(0)) },
      mP: { value: new T.Vector3() }, mD: { value: new T.Vector3() }, mC: { value: new T.Color(0x8fb0ff) }, mCos: { value: Math.cos(moon.angle) },
      dens: { value: 1 }, amb: { value: new T.Color(0x070c14) },
    };
    this.fogQ = quad(this.fog, /* glsl */`
      #include <packing>
      varying vec2 vUv; uniform sampler2D tDepth,tShadow; uniform mat4 invPV,shM; uniform vec3 cam,mP,mD,mC,amb; uniform float time,mCos,dens;
      uniform vec4 L[NL]; uniform vec3 LC[NL];
      ${NOISE}
      // 4x4-Raster: jedes 4x4-Feld enthält alle 16 Versätze genau einmal, die Glättung danach hebt es restlos auf
      float b2(vec2 a){ a=mod(floor(a),2.); return a.x<.5?(a.y<.5?0.:.75):(a.y<.5?.5:.25); }
      float bay(vec2 a){ return b2(a)*.25+b2(a*.5)+.03125; }
      float density(vec3 p){
        float off=smoothstep(8.,11.5,max(abs(p.x),abs(p.z)));
        vec3 q=p*vec3(.3,.45,.3)+vec3(time*.07,-time*.03,time*.045);
        float n=gvN(q)*.62+gvN(q*2.6+vec3(time*.05,0.,0.))*.38;
        float low=exp(-max(p.y+1.2,0.)*.62)*.42*off*smoothstep(31.,25.,length(p.xz))+exp(-max(p.y,0.)*2.1)*.13*(1.-off);
        return dens*(low*smoothstep(.22,.8,n)+.0052*(.4+n)*exp(-max(p.y-6.,0.)*.12)); }
      void main(){
        float d=texture2D(tDepth,vUv).x; vec4 w=invPV*vec4(vUv*2.-1.,d*2.-1.,1.); w.xyz/=w.w;
        vec3 rd=w.xyz-cam; float tm=length(rd); rd/=tm; tm=min(tm,58.);
        float st=tm/float(STEPS), j=bay(gl_FragCoord.xy); // steht still: jedes Bild neu gewürfelt würde der Nebel zappeln
        
        float tr=1.; vec3 sc=vec3(0.);
        for(int i=0;i<STEPS;i++){ vec3 p=cam+rd*st*(float(i)+j); float dn=density(p); 
          vec3 li=amb;
          for(int k=0;k<NL;k++){ vec3 v=L[k].xyz-p; float q=dot(v,v); li+=LC[k]*max(0.,1.-q/(L[k].w*L[k].w))/(1.+q*.55); }
          vec3 mv=p-mP; float ml=length(mv); float c=dot(mv/ml,mD);
          if(c>mCos){ vec4 s=shM*vec4(p,1.); s.xyz/=s.w; float lit=step(s.z-.0015,unpackRGBAToDepth(texture2D(tShadow,s.xy)));
            li+=mC*smoothstep(mCos,mix(mCos,1.,.55),c)*lit; }
          float e=exp(-dn*st); sc+=tr*(1.-e)*li; tr*=e; }
        gl_FragColor=vec4(sc,tr); }`, { NL, STEPS: low ? 11 : 17 });
    this.b = { t: { value: this.fogRT.texture }, tDepth: { value: this.rt.depthTexture }, px: { value: new T.Vector2() }, near: { value: 0.1 }, far: { value: 100 } };
    this.blurQ = quad(this.b, /* glsl */`
      varying vec2 vUv; uniform sampler2D t,tDepth; uniform vec2 px; uniform float near,far;
      float z(vec2 u){ float d=texture2D(tDepth,u).x*2.-1.; return 2.*near*far/(far+near-d*(far-near)); }
      void main(){ float z0=z(vUv), n=0.; vec4 s=vec4(0.);
        for(int y=-1;y<3;y++) for(int x=-1;x<3;x++){ vec2 u=vUv+vec2(float(x),float(y))*px; float w=1./(1.+max(0.,abs(z(u)-z0)/z0-.08)*40.); s+=texture2D(t,u)*w; n+=w; }
        gl_FragColor=s/n; }`);
    this.c = {
      tCol: { value: this.rt.texture }, tFog: { value: this.fogB.texture }, tDepth: { value: this.rt.depthTexture }, px: { value: new T.Vector2() },
      near: { value: 0.1 }, far: { value: 100 }, focus: { value: 10 }, dof: { value: 0 }, aspect: { value: 1 },
    };
    this.compQ = quad(this.c, /* glsl */`
      varying vec2 vUv; uniform sampler2D tCol,tFog,tDepth; uniform vec2 px; uniform float near,far,focus,dof,aspect;
      float z(vec2 u){ float d=texture2D(tDepth,u).x*2.-1.; return 2.*near*far/(far+near-d*(far-near)); }
      float coc(float s){ return clamp(abs(s-focus)/s*1.25-.06,0.,1.)*dof; }
      void main(){
        vec3 c=texture2D(tCol,vUv).rgb; c=min(c,vec3(24.));
        if(dof>.0005){ float cz=z(vUv), cs=coc(cz), tot=1.; 
          for(int i=1;i<TAPS;i++){ float a=float(i)*2.39996, r=sqrt(float(i)/float(TAPS))*dof; vec2 u=vUv+vec2(cos(a)/aspect,sin(a))*r;
            vec3 s=min(texture2D(tCol,u).rgb,vec3(24.)); float sz=z(u), k=coc(sz); if(sz>cz) k=min(k,cs*2.);
            c+=mix(c/tot,s,smoothstep(r-.002,r+.002,k)); tot+=1.; }
          c/=tot; }
        vec2 o=vUv-px*.5; vec4 f=(texture2D(tFog,o+px*vec2(.5,.25))+texture2D(tFog,o+px*vec2(-.25,.5))+texture2D(tFog,o+px*vec2(-.5,-.25))+texture2D(tFog,o+px*vec2(.25,-.5)))*.25;
        gl_FragColor=vec4(c*f.a+f.rgb,1.); }`, { TAPS: low ? 14 : 30 });
    this.f = {
      t: { value: this.comp.texture }, time: { value: 0 }, fade: { value: 0 }, flash: { value: new T.Vector4(1, 1, 1, 0) }, punch: { value: 0 }, cine: { value: 0 }, expo: { value: 1 },
    };
    this.finQ = quad(this.f, /* glsl */`
      varying vec2 vUv; uniform sampler2D t; uniform float time,fade,punch,cine,expo; uniform vec4 flash;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){
        vec2 q=vUv-.5; float r2=dot(q,q); float ca=.0012*cine+.012*punch; vec2 z=q*(1.-punch*.03);
        vec3 c=vec3(texture2D(t,.5+z*(1.+ca*r2*4.)).r,texture2D(t,.5+z).g,texture2D(t,.5+z*(1.-ca*r2*4.)).b);
        c*=expo; c=mix(c,c*vec3(.86,.98,1.16),smoothstep(.35,.0,dot(c,vec3(.33)))); c=aces(c*.92);
        c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.5); { float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,.93); } 
        c*=1.-smoothstep(.12,.62,r2)*(.55+.25*cine);
        c+=(fract(sin(dot(gl_FragCoord.xy+mod(time*61.,97.),vec2(12.9898,78.233)))*43758.5453)-.5)*GRAIN;
        c=mix(c,flash.rgb,flash.a); gl_FragColor=vec4(c*(1.-fade),1.); }`, { GRAIN: low ? '.006' : '.016' });
    this.moonT = new T.Vector3();
  }
  resize(w, h, dpr) {
    const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr)), k = this.low ? 3 : 2;
    this.rt.setSize(W, H); this.comp.setSize(W, H);
    this.fogRT.setSize(Math.ceil(W / k), Math.ceil(H / k));
    this.fogB.setSize(this.fogRT.width, this.fogRT.height); this.b.px.value.set(1 / this.fogRT.width, 1 / this.fogRT.height);
    this.bloom.setSize(W, H);
    this.c.px.value.set(k / W, k / H); this.c.aspect.value = W / H;
  }
  render(time) {
    const { r, camera, moon, fog, c, f } = this;
    r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, camera);
    fog.tShadow.value = moon.shadow.map ? moon.shadow.map.texture : null;
    fog.invPV.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    fog.cam.value.setFromMatrixPosition(camera.matrixWorld);
    fog.mP.value.setFromMatrixPosition(moon.matrixWorld);
    fog.mD.value.copy(this.moonT.setFromMatrixPosition(moon.target.matrixWorld)).sub(fog.mP.value).normalize();
    fog.time.value = f.time.value = time;
    c.near.value = camera.near; c.far.value = camera.far;
    r.setRenderTarget(this.fogRT); this.fogQ.render(r);
    this.b.near.value = camera.near; this.b.far.value = camera.far; r.setRenderTarget(this.fogB); this.blurQ.render(r);
    r.setRenderTarget(this.comp); this.compQ.render(r);
    this.bloom.render(r, null, this.comp, 0, false);
    r.setRenderTarget(null); this.finQ.render(r);
  }
}
