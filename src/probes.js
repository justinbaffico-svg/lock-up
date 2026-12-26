// The house you see is a set of path-traced pictures taken from seven points and thrown back on to plain geometry.
// For a surface point p and a picture taken at c, the colour is the picture's cube sampled along p - c.
// Each point has three pictures: lamps on, lamps off, and "lit only by a torch at the eye". See studio/LOOK.md.
import * as THREE from 'three';

export const PROBES = { front: [.05, 1.6, -1.1], hall: [.10, 1.6, -4.6], stairs: [.02, 1.6, -3.1], sill: [0, 1.6, -7.6], back: [-1.12, 1.6, -9.95], window: [1, 1.6, -9.98], long: [0, 1.6, -1.75] };
const PASSES = ['lamp', 'dark', 'torch'], FACES = ['nx', 'px', 'py', 'ny', 'pz', 'nz']; // x is swapped because a cube is looked at from the inside
const CAP = { lamp: 1024, dark: 768, torch: 1280 }, SMALL = { lamp: 640, dark: 512, torch: 1024 };

// The torch: a hot centre, a soft uneven edge, and a little spill. v is the unit direction from the eye.
export const BEAM = `uniform vec3 uAim,uAimR,uAimU;uniform float uTorch,uFlash,uT;
float beam(vec3 v){float c=dot(v,uAim);if(c<.05)return 0.;vec2 q=vec2(dot(v,uAimR),dot(v,uAimU))/c;float r=length(q),a=atan(q.y,q.x);float e=.37+.028*sin(a*3.+1.)+.020*sin(a*5.+2.3)+.018*sin(a*2.-.7)+.008*sin(a*11.);
 float body=smoothstep(e,e*.42,r);return exp(-r*r*30.)*.42+body*.62*(1.-.35*r/e)+smoothstep(.055,0.,abs(r-e*.74))*.05*body+exp(-r*2.6)*.030;}
float fall(float d){return 1./(1.2+d*d*.22);}`;

const VS = `invariant gl_Position;varying vec3 vP,vW;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const FS = `precision highp float;varying vec3 vP,vW;uniform samplerCube tL0,tD0,tT0,tZ0,tL1,tD1,tT1,tZ1;uniform vec3 uC0,uC1;uniform float uW0,uW1,uLamp,uDark,uOut,uRain,uTile;${BEAM}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 g(vec3 v){return vec3(-v.x,v.yz);}
// x: certainly in view, even beside something thin like a picture frame. y: roughly in view.
vec2 see(samplerCube z,vec3 v){float d=length(v);float m=textureCube(z,v).r;vec3 N=normalize(cross(dFdx(vP),dFdy(vP)));float g=d*.005/max(abs(dot(N,v/d)),.10);return vec2(smoothstep(m+.03+d*.008+g*1.6,m+.010+d*.004+g*.7,d),smoothstep(m+.13+d*.035,m+.05+d*.015,d));}
// Sodium light through the wet glass, crawling over whatever it lands on.
float streak(vec2 q){float w=(vn(vec2(q.y*7.,uT*.2))-.5)*.10;float a=vn(vec2((q.x+w)*13.,q.y*4.6+uT*.42)),b=vn(vec2((q.x-w)*31.+3.,q.y*8.+uT*.9)),c=vn(vec2(q.x*5.,q.y*4.+uT*.14));return smoothstep(.30,.86,a*.55+b*.45)*(.15+1.1*c*c);}
float pane(vec3 p,vec3 s){if(p.z<-10.9)return 0.;float k=(-11.-s.z)/(p.z-s.z);vec2 q=mix(s.xy,p.xy,k);float w=smoothstep(.20,.32,q.x)*smoothstep(1.80,1.68,q.x)*smoothstep(1.02,1.14,q.y)*smoothstep(2.08,1.96,q.y);float b=smoothstep(-1.50,-1.42,q.x)*smoothstep(-.89,-.97,q.x)*smoothstep(1.24,1.32,q.y)*smoothstep(1.88,1.80,q.y);
 float bar=1.-.8*smoothstep(.035,.015,abs(q.x-1.));float l=(w*bar+b*.8)*streak(q);if(p.z>-6.95){float n=(-7.-s.z)/(p.z-s.z);vec2 d=mix(s.xy,p.xy,n);l*=smoothstep(.86,.78,abs(d.x))*smoothstep(2.16,2.08,d.y);}return l;}
void main(){vec3 p=vP;if(uTile>.5)p.z=clamp(p.z,-3.499,-.001);vec3 v0=p-uC0,v1=p-uC1;
 vec4 T0=textureCube(tT0,g(v0)),D0=textureCube(tD0,g(v0)),T1=textureCube(tT1,g(v1)),D1=textureCube(tD1,g(v1));
 vec2 e0=uTile>.5?vec2(1.):see(tZ0,v0),e1=uW1>0.?see(tZ1,v1):vec2(0.);float s0=e0.y,s1=e1.y;float a0=uW0*(e0.x+e0.y*.03+.0004)*max(D0.a,.002),a1=uW1*(e1.x+e1.y*.03+.0004)*max(D1.a,.002),n=1./(a0+a1);a0*=n;a1*=n;
 float ok=mix(.25,1.,clamp(s0*step(.5,D0.a)+s1*step(.5,D1.a),0.,1.));
 vec3 to=vW-cameraPosition;float d=length(to);vec3 v=to/d;float b=beam(v);
 float f0=clamp(fall(d)/fall(length(v0)),0.,1.35),f1=clamp(fall(d)/fall(length(v1)),0.,1.35);
 vec3 tor=T0.rgb*a0*f0+T1.rgb*a1*f1,mat=T0.rgb*a0+T1.rgb*a1;
 vec3 c=(D0.rgb*a0+D1.rgb*a1)*uDark*(1.-uOut*.86);
 if(uLamp>.002)c+=(textureCube(tL0,g(v0)).rgb*a0+textureCube(tL1,g(v1)).rgb*a1)*uLamp;
 vec3 lt=tor*b*uTorch*5.8*vec3(.95,1.,1.02);c+=lt/(1.+max(lt.g,lt.r)*.95);c+=tor*uFlash*4.*vec3(.72,.88,1.15);
 if(uRain>.001){float r=pane(p,vec3(1.9,.62,-16.5))*.42+pane(p,vec3(.2,3.1,-19.))*.8;c+=(mat*2.4+.003)*vec3(1.,.45,.12)*r*uRain*(1.-uOut);}
 gl_FragColor=vec4(c*ok,1.);}`;

export function createProbes(gl, U) {
  const small = Math.min(screen.width, screen.height) < 700 || (navigator.deviceMemory || 8) < 6, black = new THREE.CubeTexture(Array.from({ length: 6 }, () => { const c = document.createElement('canvas'); c.width = c.height = 2; return c; })); black.needsUpdate = true;
  const far = new THREE.WebGLCubeRenderTarget(4, { type: THREE.HalfFloatType }), set = {}; for (const n in PROBES) set[n] = { name: n, c: new THREE.Vector3(...PROBES[n]), lamp: null, dark: null, torch: null, z: null };
  async function load(name, pass) {
    const p = set[name]; if (p[pass]) return; const cap = (small ? SMALL : CAP)[pass];
    const imgs = await Promise.all(FACES.map(async f => { const i = new Image(); i.src = `assets/probe/${name}_${pass}_${f}.webp`; await i.decode(); return i; })).catch(() => null); if (!imgs) { p.missing = true; return; }
    const size = Math.min(cap, Math.max(...imgs.map(i => i.naturalWidth))), sides = [];
    for (let k = 0; k < 6; k++) { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; if (FACES[k][1] === 'y') { x.translate(size, size); x.rotate(Math.PI); } x.drawImage(imgs[k], 0, 0, size, size); sides.push(c); if (api.gentle) await new Promise(r => setTimeout(r, 24)); }
    const t = new THREE.CubeTexture(sides); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; gl.initTexture(t); for (const c of sides) c.width = c.height = 1; p[pass] = t;
  }
  const make = (list, tile = false) => ({ list, tile, mat: new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, uniforms: { tL0: { value: black }, tD0: { value: black }, tT0: { value: black }, tZ0: { value: far.texture }, tL1: { value: black }, tD1: { value: black }, tT1: { value: black }, tZ1: { value: far.texture }, uC0: { value: new THREE.Vector3() }, uC1: { value: new THREE.Vector3() }, uW0: { value: 1 }, uW1: { value: 0 }, uLamp: { value: 0 }, uDark: U.dark, uOut: U.out, uRain: tile ? { value: 0 } : U.rain, uTile: { value: tile ? 1 : 0 }, uAim: U.aim, uAimR: U.aimR, uAimU: U.aimU, uTorch: U.torch, uFlash: U.flash, uT: U.t } }) });
  // Drawn first, depth only, so the costly picture lookup runs once per pixel on a phone.
  const depth = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'void main(){gl_FragColor=vec4(0.);}', side: THREE.DoubleSide, colorWrite: false });
  const api = {
    set, load, depth, gentle: false, groups: { hall: make(['front', 'hall', 'stairs', 'sill']), kitchen: make(['sill', 'back', 'window']), stairs: make(['stairs']), seg: make(['long'], true) },
    ready: g => g.list.some(n => set[n].dark),
    // How far the first surface is from each point, so a picture is never thrown on to something it could not see.
    measure(geos) {
      const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: 'precision highp float;varying vec3 vW;void main(){gl_FragColor=vec4(length(vW-cameraPosition),0.,0.,1.);}' }), was = gl.getClearColor(new THREE.Color()), alpha = gl.getClearAlpha(); gl.setClearColor(new THREE.Color().setRGB(60, 60, 60, THREE.LinearSRGBColorSpace), 1);
      const mesh = {}; for (const k in geos) if (geos[k]) { mesh[k] = new THREE.Mesh(geos[k], m); s.add(mesh[k]); }
      s.background = null; for (const n in PROBES) { if (n === 'long') { set[n].z = far; continue; } for (const k in mesh) mesh[k].visible = k !== 'seg' && (n === 'stairs' ? k !== 'wall' : k !== 'stairs'); const rt = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter }), cc = new THREE.CubeCamera(.02, 60, rt); cc.position.copy(set[n].c); s.add(cc); cc.update(gl, s); s.remove(cc); set[n].z = rt; }
      gl.setClearColor(was, alpha); m.dispose();
    },
    // The two best pictures for where the eye is, with weights that never jump.
    choose(g, eye) {
      const L = g.list.filter(n => set[n].dark).map(n => ({ p: set[n], d: Math.max(.05, set[n].c.distanceTo(eye)) })).sort((a, b) => a.d - b.d), u = g.mat.uniforms; if (!L.length) return; const w = d => 1 / d ** 2.6, base = L[2] ? w(L[2].d) : 0;
      [L[0], L[1]].forEach((e, i) => { const p = e?.p; u['tL' + i].value = p?.lamp || black; u['tD' + i].value = p?.dark || black; u['tT' + i].value = p?.torch || black; u['tZ' + i].value = p?.z?.texture || far.texture; if (p) u['uC' + i].value.copy(p.c); u['uW' + i].value = e ? Math.max(1e-6, (w(e.d) - base) * L[0].d ** 2.6) : 0; });
    },
  };
  return api;
}
