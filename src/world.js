// Everything you see: the pre-rendered house (probes.js), the things in it that move, the garden, the glass and the man.
// Positions in this file are "house" metres from the contract. The house can be mirrored (upstairs) and its
// front half can be pushed away (the long hall). at(x, y, z) turns house metres into world metres.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { createProbes, BEAM } from './probes.js';

const V3 = THREE.Vector3, V2 = THREE.Vector2, C = THREE.Color, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const SEG = 3.5, MAN_H = 2.3;
// Where the shoulder is in man_point.webp (from the top left), and how he stands in each frame.
const MAN = { shoulder: [.55, .195], point: .68, near: .66, palm: .5, hand: .5 }, HEIGHT = { point: MAN_H, near: 1.42, palm: .98, hand: 2.25 };
const NAMES = ['Hall', 'HallSegment', 'Kitchen', 'WallPiece', 'Stairs', 'FrontDoor', 'BackDoor', 'CellarDoor', 'FrontLock', 'BackLock', 'CellarLock', 'WindowLatch', 'KitchenWindow', 'AlarmPanel', 'Hooks', 'YourCoat', 'CoatStand', 'CurtainFeet', 'ChairFacing', 'CoatFigure', 'LampHall', 'LampKitchen', 'Garden', 'HouseFront'];
const FRONT = new Set(['Hall', 'WallPiece', 'Stairs', 'FrontDoor', 'CellarDoor', 'FrontLock', 'CellarLock', 'AlarmPanel', 'Hooks', 'YourCoat', 'LampHall']);
// Which picture group each still part of the house belongs to.
const STILL = { Hall: 'hall', AlarmPanel: 'hall', Hooks: 'hall', LampHall: 'hall', WallPiece: 'wall', Stairs: 'stairs', HallSegment: 'seg', Kitchen: 'kitchen', KitchenWindow: 'kitchen', LampKitchen: 'kitchen' };
export const SHAPES = ['CoatStand', 'CurtainFeet', 'ChairFacing', 'CoatFigure', 'CoatFar'];
// The Tenant's pictures: file, and how tall it stands.
const CUT = { CoatStand: ['stand', 1.92], CurtainFeet: ['curtain', 2.2], ChairFacing: ['chair', 1.12], CoatFigure: ['coat', 1.84], CoatFar: ['far', 2.05] }, GAIN = { chair: 1.9, coat: 1.35, far: 1.6 };

export const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
const VS = `varying vec2 vUv;varying vec3 vW;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;

// A photograph standing in the room, lit by the same torch as everything else.
const CUT_FS = `precision highp float;varying vec2 vUv;varying vec3 vW;uniform sampler2D map;uniform vec4 uCrop;uniform float uLampAt,uAmb,uGain,uShow;uniform vec3 uTone;${BEAM}
void main(){vec4 k=texture2D(map,uCrop.xy+vUv*uCrop.zw);if(k.a<.03)discard;vec3 to=vW-cameraPosition;float d=length(to);float b=beam(to/d)*fall(d)*3.1;
 vec3 c=k.rgb*uTone*(b*uTorch*uGain*1.25*vec3(.95,1.,1.02)+uFlash*fall(d)*2.2*vec3(.72,.88,1.15)+vec3(.012,.020,.026)*uAmb+uLampAt*vec3(1.,.62,.34)*.42);gl_FragColor=vec4(c,k.a*uShow);}`;
// The man is a painting. His arm turns about the shoulder so that it points exactly where it should.
const MAN_FS = `precision highp float;varying vec2 vUv;varying vec3 vW;uniform sampler2D map;uniform vec2 uShoulder;uniform float uBend,uAspect,uOut,uDawn,uShow,uNear,uFoot;${BEAM}
void main(){vec2 uv=vec2(vUv.x,1.-vUv.y);vec2 d=(uv-uShoulder)*vec2(uAspect,1.);float r=length(d);
 float a=atan(d.y,-d.x);float w=smoothstep(.85,.45,abs(a+uBend))*smoothstep(.02,.13,r)*step(d.x,.02);
 float t=uBend*w;float c=cos(t),s=sin(t);vec2 e=vec2(c*d.x+s*d.y,c*d.y-s*d.x);vec2 q=uShoulder+e/vec2(uAspect,1.);q.y=1.-q.y;if(uNear>.5)q=vUv;
 vec4 k=texture2D(map,q);if(k.a<.03)discard;
 vec3 b=k.rgb;float edge=clamp((1.-texture2D(map,q+vec2(-.008,.010)).a)+(1.-texture2D(map,q+vec2(.010,.006)).a),0.,1.);
 vec3 to=vW-cameraPosition;float dist=length(to);float cone=beam(to/dist);
 float top=smoothstep(-.2,2.2,vW.y);vec3 lit=b*b*vec3(.62,.86,.86)*mix(.30,1.,top)*2.3+b*vec3(.10,.15,.15);lit+=b*uTorch*cone*vec3(.93,1.,1.05)*5./(5.+dist*dist);lit+=vec3(1.,.50,.17)*edge*(.10+b.g*1.1)*.55;lit+=b*uFlash*.6;
 float m=1.-exp(-dist*dist*.0016);lit=mix(lit,vec3(.016,.036,.036),m*.55*(1.-uDawn));lit*=1.-uOut*.985;lit=mix(lit,b*vec3(1.45,1.36,1.22),uDawn);
 gl_FragColor=vec4(lit,k.a*uShow*mix(1.,smoothstep(.0,.30,vUv.y),uFoot));}`;
const BACK_FS = `precision highp float;varying vec2 vUv;uniform sampler2D tN,tD;uniform float uDawn,uOut,uT;void main(){vec3 n=texture2D(tN,vUv).rgb;float l=dot(n,vec3(.3,.55,.15));float wm=smoothstep(.02,.22,n.r-n.b);vec3 k=mix(n,vec3(l),.25)*vec3(.62,1.,.86);k=k*k*2.6+k*.62;n=mix(k,n*vec3(1.9,1.05,.55),wm);n*=1.-.95*uOut;vec3 w=mix(texture2D(tD,vUv).rgb*vec3(.80,.80,.82),vec3(.20,.26,.34),smoothstep(.62,.97,vUv.y));vec3 c=mix(n,w,uDawn);gl_FragColor=vec4(c,1.-uDawn*smoothstep(.70,.98,vUv.y));}`;
const LAWN_FS = `precision highp float;varying vec2 vUv;varying vec3 vW;uniform sampler2D tN,tD;uniform float uDawn,uOut;${BEAM}${NOISE}
void main(){vec2 q=vec2(vW.x*.055+.5,clamp((-vW.z-11.)/19.,0.,1.));float g=vn(vW.xz*vec2(34.,13.))*.6+vn(vW.xz*vec2(90.,38.))*.4;vec3 n=texture2D(tN,q).rgb*vec3(.8,1.,.9);n+=vec3(.003,.0095,.0075)*(.2+1.9*g*g*g);n+=vec3(1.,.5,.17)*pow(g,5.)*exp(-pow((vW.x-2.4)*.32,2.))*smoothstep(-11.,-27.,vW.z)*.35;n*=1.-.95*uOut;
 vec3 to=vW-cameraPosition;float d=length(to);n+=vec3(.10,.15,.11)*g*beam(to/d)*uTorch*5./(5.+d*d);float pz=(-vW.z-11.)/19.;pz=clamp(abs(mod(pz+1.,2.)-1.),.004,.996);vec3 w=texture2D(tD,vec2(q.x,pz)).rgb*(.55+.6*g);w=mix(w,vec3(.34,.33,.34),(1.-exp(-d*d*.0011))*.75);gl_FragColor=vec4(mix(n,w,uDawn),1.);}`;
// Rain on the window. Every drop is a small lens: the garden shows in it upside down.
const WET_FS = `precision highp float;varying vec2 vUv;varying vec3 vW;uniform sampler2D tOut;uniform float uWarm,uOut,uSteam;uniform vec2 uSize,uRes;${BEAM}${NOISE}
vec3 drops(vec2 p,float n){vec2 g=p*n;vec2 id=floor(g),f=fract(g)-.5;float r=h21(id+n);vec2 o=(vec2(h21(id+3.1),h21(id+8.7))-.5)*.55;float z=(.09+.27*r*r)*step(.42,h21(id+1.7));vec2 q=(f-o)*vec2(1.,.86);float d=length(q);float m=smoothstep(z,z*.55,d);return vec3(q/max(z,.01)*m,m);}
vec3 runs(vec2 p,float n){float x=p.x*n,c=floor(x);float r=h21(vec2(c,n));float sp=.05+.13*r;float y=p.y+uT*sp*(.6+.7*vn(vec2(uT*.35+c*7.,c)))+r*9.;float k=floor(y*1.15),f=fract(y*1.15);float on=step(.45,h21(vec2(c,k+n)));float wob=(vn(vec2(c*3.,p.y*7.))-.5)*.55;float fx=fract(x)-.5-wob*.7;
 float hd=length(vec2(fx*.9,(f-.10)*3.4*n/9.));float h=smoothstep(.17,.05,hd);float w=smoothstep(.13,.03,abs(fx))*smoothstep(.10,.16,f)*smoothstep(1.,.25,f);return vec3(vec2(fx*3.,(f-.10)*6.)*h+vec2(fx*2.6,0.)*w*.5,max(h,w*.55))*on;}
void main(){vec2 p=vUv*uSize;vec2 s=gl_FragCoord.xy/uRes;vec3 a=drops(p,46.),b=drops(p+3.3,24.),c=runs(p,15.),e=runs(p+1.7,8.5);vec3 n=a*.7;n=mix(n,b,b.z);n=mix(n,c,c.z);n=mix(n,e,e.z);
 float film=vn(vec2(p.x*46.,p.y*5.+uT*.8))-.5;vec2 off=vec2(film*.0035,film*.006)-n.xy*vec2(.050,.065)*min(1.,uRes.y/uRes.x);
 vec3 o=texture2D(tOut,s+off).rgb;vec3 bl=(texture2D(tOut,s+vec2(.012,.004)).rgb+texture2D(tOut,s+vec2(-.011,.006)).rgb+texture2D(tOut,s+vec2(.003,-.013)).rgb+texture2D(tOut,s+vec2(-.004,.015)).rgb)*.25;
 float edge=min(min(vUv.x,1.-vUv.x)*uSize.x,min(vUv.y*.8,1.-vUv.y)*uSize.y);float steam=clamp(smoothstep(.16,.0,edge+(vn(p*18.)-.5)*.09)*.75+uSteam,0.,.9)*(1.-n.z);o=mix(o,bl*.8+vec3(.010,.017,.017)*(1.-uOut),steam);
 vec3 to=normalize(vW-cameraPosition);float gl=max(0.,dot(normalize(vec3(n.xy,.45)),normalize(vec3(.55,.62,.5))));float rim=n.z*smoothstep(.45,1.,length(n.xy));o*=1.-rim*.55;o+=vec3(1.,.50,.18)*pow(gl,14.)*n.z*.32*(1.-uOut);
 o+=vec3(.85,1.,1.05)*beam(to)*uTorch*(n.z*pow(max(0.,dot(normalize(vec3(n.xy,.6)),normalize(vec3(-.1,.3,1.)))),30.)*.22+.010);o+=vec3(1.,.60,.30)*uWarm*(.018+.10*pow(gl,8.)*n.z+.05*exp(-length(vUv-vec2(.5,.95))*4.));gl_FragColor=vec4(o,1.);}`;
// The front door's frosted panel. The street lamp throws his shadow on it.
const FROST_FS = `precision highp float;varying vec2 vUv;varying vec3 vW;uniform sampler2D map;uniform float uFlip,uMan,uGlow,uOut,uWarm;uniform vec2 uSize;${BEAM}${NOISE}
void main(){vec2 p=vUv*uSize;mat2 R=mat2(.8,.6,-.6,.8);float n=(vn(R*p*58.)+vn(R*R*p*97.+9.))*.5,n2=(vn(R*p*171.+4.)+vn(R*R*p*263.))*.5;vec2 j=(vec2(n,n2)-.5);vec2 q=vUv-.5;q.x*=uFlip;vec2 m=vec2(.47,.715)+q*vec2(.98,.72)+j*.075;
 float a=0.;for(int i=0;i<8;i++){float f=float(i)*.7854;a+=textureLod(map,m+vec2(cos(f)*1.5,sin(f))*.013,2.).a;}a/=8.;a=smoothstep(.15,.9,a);if(m.x<0.||m.y>1.||m.x>1.)a=0.;
 float d=length(vUv-vec2(.60,.72));float rain=.65+.5*vn(vec2(p.x*26.,p.y*3.+uT*.7));vec3 g=mix(vec3(.030,.055,.062),vec3(.95,.44,.12),exp(-d*3.1))*uGlow*(.62+.75*n)*rain;
 g*=mix(1.,.02,a*uMan);g*=1.-.94*uOut;g+=vec3(1.,.62,.32)*uWarm*.05*(.6+n2*.6);vec3 to=vW-cameraPosition;float l=length(to);g+=vec3(.9,1.,1.05)*beam(to/l)*fall(l)*uTorch*(.05+.16*n2*n2);vec2 e=min(vUv,1.-vUv)*uSize;g*=smoothstep(0.,.03,min(e.x,e.y))*.7+.3;gl_FragColor=vec4(g,1.);}`;
// The false front: old pebble-dash, damp from the ground up, half lost in the morning.
const SHAM_FS = `precision highp float;varying vec2 vUv;varying vec3 vW;uniform float uBase;${NOISE}
void main(){vec2 p=vec2(vW.x+vW.z*.7,vW.y);vec3 N=normalize(cross(dFdx(vW),dFdy(vW)));float grit=vn(p*95.)*.6+vn(p*210.)*.4;float blot=vn(p*vec2(.9,.6)+3.)*.55+vn(p*vec2(2.6,1.3))*.3+vn(p*vec2(8.,5.))*.15;float runs=vn(vec2(p.x*7.,p.y*.35))*vn(vec2(p.x*19.,p.y*.8+4.));
 float b=uBase*(.55+.55*grit)*(.55+.75*blot)*(1.-.75*runs*smoothstep(4.2,1.2,p.y));float damp=smoothstep(1.5+.9*vn(vec2(p.x*1.6,2.)),.0,p.y);vec3 c=b*mix(vec3(1.,.97,.90),vec3(.46,.56,.42),damp);c*=.62+.38*abs(N.x)+.25*max(0.,-N.z)*.6;float d=length(vW-cameraPosition);c=mix(c,vec3(.30,.32,.36),1.-exp(-d*d*.0022));gl_FragColor=vec4(c,1.);}`;
const RAIN_VS = `attribute float end;attribute vec3 seed;uniform float uT;varying float vA;void main(){vec3 p=vec3((seed.x-.5)*13.,0.,-11.8-seed.z*15.);float f=fract(seed.y+uT*(1.7+seed.x*.6));p.y=4.6-f*4.9+end*.30;p.x+=end*.035;vA=end*(.45+.9*exp(-pow((p.x-2.)*.5,2.)));gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const RAIN_FS = `precision mediump float;varying float vA;uniform float uOut;void main(){gl_FragColor=vec4(.62,.66,.60,vA*.17*(1.-.9*uOut));}`;
const SKY_FS = `precision highp float;varying vec3 vW;uniform float uDawn;void main(){float h=normalize(vW-cameraPosition).y;vec3 n=mix(vec3(.010,.020,.023),vec3(.002,.004,.006),smoothstep(-.02,.4,h));vec3 d=mix(vec3(.24,.28,.35),vec3(.13,.18,.26),smoothstep(.1,.7,h));gl_FragColor=vec4(mix(n,d,uDawn),1.);}`;
const DUST_VS = `attribute vec3 seed;varying float vA;uniform float uPx;${BEAM}void main(){vec3 b=vec3(3.4,2.4,3.4);vec3 p=seed*b+vec3(sin(uT*.13+seed.y*30.)*.25,-uT*.018+sin(uT*.21+seed.x*40.)*.10,uT*.021);p=mod(p-cameraPosition+b*.5,b)-b*.5;float d=length(p);vA=beam(p/max(d,.01))*uTorch*smoothstep(.22,.6,d)*smoothstep(1.7,.9,d)*(.3+.7*fract(seed.x*77.));gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);gl_PointSize=uPx*(.35+fract(seed.z*51.))/d;}`;
const DUST_FS = `precision mediump float;varying float vA;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.8,.9,.95)*vA*smoothstep(.5,.05,r)*.55,1.);}`;
const FLAT = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const GLOW_FS = `precision highp float;varying vec2 vUv;uniform sampler2D t;uniform vec2 uD;uniform float uCut;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-5;i<=5;i++){float f=float(i);float k=exp(-f*f*.085);vec3 s=min(texture2D(t,vUv+uD*f).rgb,vec3(3.));if(uCut>0.){float l=max(s.r,max(s.g,s.b));s*=smoothstep(uCut,uCut*2.6,l);}c+=s*k;w+=k;}gl_FragColor=vec4(c/w,1.);}`;
const POST = `precision highp float;varying vec2 vUv;uniform sampler2D t,tGlow;uniform float uT,uFade,uDread,uHand,uGrain,uWhite,uExp,uHaze,uDawn,uLampy;uniform vec2 uRes,uSpot;${NOISE}
void main(){vec2 q=vUv-.5;float asp=uRes.x/uRes.y;float k=dot(q,q)*(.0035+.007*uDread);vec3 c=vec3(texture2D(t,vUv+q*k).r,texture2D(t,vUv).g,texture2D(t,vUv-q*k).b)+texture2D(tGlow,vUv).rgb*.85;
 c+=vec3(.80,.95,1.)*uHaze*exp(-length((vUv-uSpot)*vec2(asp,1.))*3.2)*.020;c*=uExp;
 float l=dot(c,vec3(.3,.55,.15));float wm=smoothstep(.0,.5,(c.r-c.b)/(l+.004));vec3 cold=mix(vec3(l)*vec3(.80,1.02,1.0),c,mix(.70,1.05,wm));c=mix(cold,c,max(uDawn,uLampy*.7));c=mix(c,vec3(l)*vec3(.86,1.,1.02),uDread*.35);
 c=mix(c*c/(c+.016)*1.12,c,uDawn);c=c/(1.+max(vec3(0.),c-.55)*.75);c=clamp(c,0.,1.);c=mix(c*12.92,1.055*pow(max(c,vec3(.0001)),vec3(.41667))-.055,step(vec3(.0031308),c));
 c*=mix(1.,smoothstep(.98,.18,length(q*vec2(min(1.,asp*1.35),1.))),.52+uDread*.30-.38*uDawn);
 if(uHand>.001){vec2 p=(vUv-vec2(.5,.45))*vec2(asp,1.)*1.25;float dark=0.;for(int i=0;i<4;i++){float x=p.x*cos(.15)-p.y*.12+float(i)*.27-.42;dark=max(dark,smoothstep(.150,.050,abs(x+sin(p.y*2.+float(i))*.022+vn(p*3.+float(i))*.02))*smoothstep(.75-abs(float(i)-1.6)*.12,.55-abs(float(i)-1.6)*.12,p.y+.1));}float leak=(1.-dark)*exp(-pow(length(p-vec2(0.,-.12))*1.9,2.));vec3 h=mix(vec3(.055,.008,.006),vec3(.50,.085,.035),leak)*smoothstep(1.05,.05,length(p));c=mix(c,h*(.75+.5*vn(p*7.)),smoothstep(0.,.5,uHand));c*=1.-smoothstep(.70,1.,uHand);}
 c=mix(c,vec3(.86,.83,.77),uWhite);l=dot(c,vec3(.3,.55,.15));float n=h21(floor(gl_FragCoord.xy*.62)+fract(uT)*vec2(91.7,37.3))-.5;c+=n*uGrain*(1.-l*.6)*(.30+.70*smoothstep(.0,.12,l));gl_FragColor=vec4(c*uFade,1.);}`;

const px = (r, g, b, a = 255) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
const uni = value => ({ value, isUniform: true });
const shader = (vertexShader, fragmentShader, uniforms, more = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, v && v.isUniform ? v : { value: v }])), ...more });
const quad = new THREE.PlaneGeometry(2, 2), unit = new THREE.PlaneGeometry(1, 1);

export async function createWorld(canvas, onProgress = () => {}) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); gl.setClearColor(0x000000, 1); gl.autoClear = false;
  const T = {}, loader = new THREE.TextureLoader(); let done = 0; const NEED = 15, step = v => { onProgress(Math.min(1, ++done / NEED)); return v; };
  const tex = (key, url, first = true) => new Promise(ok => loader.load(url, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; T[key] = t; ok(first ? step(t) : t); }, undefined, () => ok(first ? step(null) : null)));
  // One set of light values, shared by every shader.
  const U = { t: uni(0), torch: uni(0), flash: uni(0), aim: uni(new V3(0, 0, -1)), aimR: uni(new V3(1, 0, 0)), aimU: uni(new V3(0, 1, 0)), dark: uni(1), out: uni(0), rain: uni(1), dawn: uni(0), warm: uni(0), res: uni(new V2(1, 1)) }, BU = { uAim: U.aim, uAimR: U.aimR, uAimU: U.aimU, uTorch: U.torch, uFlash: U.flash, uT: U.t };
  const probes = createProbes(gl, U), firstPics = [];
  const model = new GLTFLoader().loadAsync('assets/house.glb').then(step).catch(e => { console.warn('missing house.glb', e); return step(null); });
  for (const n of ['front', 'hall', 'sill', 'back']) for (const p of ['lamp', 'dark']) firstPics.push(probes.load(n, p).then(step));
  const [gltf] = await Promise.all([model, tex('point', 'assets/man_point.webp'), tex('night', 'assets/garden.webp'), tex('lawn', 'assets/lawn.webp'), tex('chair', 'assets/tenant_chair.webp'), tex('emptychair', 'assets/chair.webp'), tex('photos', 'assets/photos.webp'), ...firstPics]);
  T.point ||= px(40, 48, 44); T.night ||= px(10, 18, 34); T.lawn ||= px(4, 6, 5); const none = px(0, 0, 0, 0);
  const aspect = t => t.image.width / t.image.height;

  const scene = new THREE.Scene(), outside = new THREE.Scene(), cam = new THREE.PerspectiveCamera(75, 1, .04, 90); cam.rotation.order = 'YXZ'; scene.fog = new THREE.FogExp2(0x000000, .06);
  const house = new THREE.Group(), front = new THREE.Group(), segs = new THREE.Group(); house.add(front, segs); scene.add(house, cam);
  const N = {}; if (gltf) { gltf.scene.updateMatrixWorld(true); const found = {}; gltf.scene.traverse(o => { if (NAMES.includes(o.name)) found[o.name] = o; }); for (const n of NAMES) if (found[n]) { N[n] = found[n]; (FRONT.has(n) ? front : house).attach(found[n]); } }
  for (const n of NAMES) if (!N[n]) { console.warn('missing node ' + n); N[n] = new THREE.Group(); (FRONT.has(n) ? front : house).add(N[n]); } N.CoatFar = new THREE.Group(); house.add(N.CoatFar);
  const glassBoxes = {}, shades = [], isGlass = m => /glass|frost/i.test(m.name); house.updateMatrixWorld(true);
  for (const n of NAMES) N[n].traverse(o => {
    if (!o.isMesh) return; const M = [].concat(o.material);
    if (M.some(isGlass)) { o.updateWorldMatrix(true, false); const b = new THREE.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(new THREE.Matrix4().copy(N[n].matrixWorld).invert().multiply(o.matrixWorld)); (glassBoxes[n] ||= new THREE.Box3()).union(b); o.visible = false; o.userData.glass = true; }
    for (const m of M) { if (/shade|bulb/i.test(m.name)) { m.emissive = new C(0xffb060); shades.push(m); } if (m.map) m.map.anisotropy = 4; }
  });
  for (const d of ['Front', 'Back', 'Cellar']) if (N[d + 'Lock'].parent !== N[d + 'Door']) N[d + 'Door'].attach(N[d + 'Lock']);

  // ---- The still house: one merged mesh per picture group. The model's own materials stay as the fallback.
  const geos = {}, still = {}; {
    const parts = {}; for (const n in STILL) { const base = new THREE.Matrix4().copy(house.matrixWorld).invert(); if (n === 'HallSegment') base.copy(N[n].matrixWorld).invert(); N[n].traverse(o => { if (!o.isMesh || o.userData.glass) return; const g = new THREE.BufferGeometry(), src = o.geometry; let p = src.attributes.position; const a = new Float32Array(p.count * 3), v = new V3(), m = base.clone().multiply(o.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); a.set([v.x, v.y, v.z], i * 3); } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const ix = src.index ? Array.from(src.index.array) : Array.from({ length: p.count }, (_, i) => i); g.setIndex(ix); (parts[STILL[n]] ||= []).push(g); }); }
    for (const k in parts) { geos[k] = mergeGeometries(parts[k], false); const g = probes.groups[k === 'wall' ? 'hall' : k]; still[k] = new THREE.Mesh(geos[k], g.mat); still[k].frustumCulled = false; { const d = new THREE.Mesh(geos[k], probes.depth); d.frustumCulled = false; d.renderOrder = -5; still[k].add(d); } if (k !== 'seg') (k === 'kitchen' ? house : front).add(still[k]); }
    try { probes.measure(geos); } catch (e) { console.warn('measure', e); }
  }

  // ---- Light for the few things that move: doors, locks, coats
  const hemi = new THREE.HemisphereLight(0x5f8088, 0x1a120c, .1), lampH = new THREE.PointLight(0xffa860, 0, 9, 1.6), lampK = new THREE.PointLight(0xffa860, 0, 10, 1.6); lampH.position.set(0, 2.0, -3.6); lampK.position.set(0, 1.98, -8.85); front.add(lampH); house.add(lampK); scene.add(hemi);
  const torch = new THREE.SpotLight(0xeef7ff, 0, 24, 1.0, .5, 1.0), flash = new THREE.PointLight(0xb8dcff, 0, 6, 1.4); scene.add(torch, torch.target, flash);
  { const e = new THREE.Scene(), b = new THREE.Mesh(new THREE.BoxGeometry(6, 4, 6), new THREE.MeshBasicMaterial({ color: 0x0b0d0d, side: THREE.BackSide })); e.add(b); for (const [x, y, z, c, s] of [[0, 1.8, 0, 0x8a94a0, 1.0], [2.6, .4, 1, 0xd8792c, .9], [-2.4, .2, -1.6, 0x2f4a52, 1.4]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(s, s * .4, s), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); e.add(m); } const g = new THREE.PMREMGenerator(gl); scene.environment = g.fromScene(e, .04).texture; g.dispose(); }

  // Doors, locks and coats are lit by the engine, but through the same uneven beam as the pictures.
  const beamOn = uni(0); const throughBeam = m => { if (m.userData.beam || !m.isMeshStandardMaterial) return; m.userData.beam = true; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uAim: U.aim, uAimR: U.aimR, uAimU: U.aimU, uTorch: U.torch, uFlash: U.flash, uT: U.t, uBeamOn: beamOn }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWb;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvWb=(modelMatrix*vec4(transformed,1.)).xyz;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWb;uniform float uBeamOn;' + BEAM).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nfloat bm=mix(1.,beam(normalize(vWb-cameraPosition)),uBeamOn);reflectedLight.directDiffuse*=bm;reflectedLight.directSpecular*=min(bm,1.)*.8;'); }; m.customProgramCacheKey = () => 'beam'; };
  for (const n of NAMES) N[n].traverse(o => { if (o.isMesh) [].concat(o.material).forEach(throughBeam); });

  // ---- Photographs that stand in the room
  const cut = (t, more = {}) => shader(VS, CUT_FS, { map: t || none, uCrop: new THREE.Vector4(0, 0, 1, 1), uLampAt: 0, uAmb: 1, uGain: 1, uShow: 1, uTone: new C(1, 1, 1), ...BU, ...more }, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const shadowTex = (() => { const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 3, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.92)'); g.addColorStop(.55, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  // A card with its feet on the floor (or its top on a hook) that always turns to face you.
  function card(t, h, { shadow = true, order = 2 } = {}) { const g = new THREE.Group(), m = new THREE.Mesh(unit, cut(t)), a = t?.image ? aspect(t) : .5; m.scale.set(h * a, h, 1); m.position.y = h / 2; m.renderOrder = order; g.add(m); if (shadow) { const s = new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, fog: false })); s.rotation.x = -Math.PI / 2; s.position.y = .006; s.scale.set(h * a * 1.15, .55, 1); s.renderOrder = 1; g.add(s); } g.userData.card = m; g.userData.h = h; return g; }
  const reload = (g, t) => { const m = g.userData.card, h = g.userData.h; m.material.uniforms.map.value = t; m.scale.set(h * aspect(t), h, 1); if (g.children[1]) g.children[1].scale.x = h * aspect(t) * 1.15; };
  for (const n of SHAPES) { const g = N[n], c = card(null, CUT[n][1]); for (const k of [...g.children]) k.visible = false; if (g.isMesh) { const old = g, w = new THREE.Group(); w.position.copy(old.position); old.parent.add(w); old.position.set(0, 0, 0); w.add(old); old.visible = false; N[n] = w; } N[n].userData.solid = [...N[n].children]; N[n].add(c); N[n].userData.cut = c; c.visible = false; N[n].userData.solid.forEach(o => { o.visible = true; }); }
  const dress = (n, t) => { if (!t) return; reload(N[n].userData.cut, t); N[n].userData.cut.userData.card.material.uniforms.uGain.value = GAIN[CUT[n][0]] || 1; N[n].userData.cut.visible = true; N[n].userData.solid.forEach(o => { o.visible = false; }); }; dress('ChairFacing', T.chair);

  // ---- Outside
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 12), shader(VS, SKY_FS, { uDawn: U.dawn }, { side: THREE.BackSide, depthWrite: false })); sky.renderOrder = -3; outside.add(sky);
  const backGeo = new THREE.PlaneGeometry(1, 1), uvs = backGeo.attributes.uv; for (let i = 0; i < 4; i++) uvs.setX(i, uvs.getX(i) * 2 - .5); T.night.wrapS = THREE.MirroredRepeatWrapping;
  const backMat = shader(VS, BACK_FS, { tN: T.night, tD: T.night, uDawn: U.dawn, uOut: U.out, uT: U.t }, { depthWrite: false, transparent: true }), backdrop = new THREE.Mesh(backGeo, backMat); backdrop.scale.set(2 * 32, 13.4, 1); backdrop.position.set(-2.6, 3.55, -32); backdrop.renderOrder = -2; outside.add(backdrop);
  const behind = new THREE.Mesh(backGeo, backMat); behind.scale.copy(backdrop.scale); behind.position.set(3, 3.55, 26); behind.rotation.y = Math.PI; behind.visible = false; behind.renderOrder = -2; outside.add(behind);
  const lawnMat = shader(VS, LAWN_FS, { tN: T.lawn, tD: T.lawn, uDawn: U.dawn, uOut: U.out, ...BU }), lawn = new THREE.Mesh(new THREE.PlaneGeometry(90, 75), lawnMat); lawn.rotation.x = -Math.PI / 2; lawn.position.set(0, -.1, 3); lawn.renderOrder = -1; outside.add(lawn);
  const rainGeo = new THREE.BufferGeometry(), R = 420; { const p = new Float32Array(R * 6), s = new Float32Array(R * 6), e = new Float32Array(R * 2); for (let i = 0; i < R; i++) { const a = [Math.random(), Math.random(), Math.random()]; s.set([...a, ...a], i * 6); e[i * 2 + 1] = 1; } rainGeo.setAttribute('position', new THREE.BufferAttribute(p, 3)); rainGeo.setAttribute('seed', new THREE.BufferAttribute(s, 3)); rainGeo.setAttribute('end', new THREE.BufferAttribute(e, 1)); }
  const rain = new THREE.LineSegments(rainGeo, shader(RAIN_VS, RAIN_FS, { uT: U.t, uOut: U.out }, { transparent: true, depthWrite: false })); rain.frustumCulled = false; rain.renderOrder = 3; outside.add(rain);
  // The back wall as seen from the lawn, and the false front of the last morning.
  const wall = new THREE.Group(); wall.visible = false; outside.add(wall); { const m = new THREE.MeshBasicMaterial({ color: 0x020404 }); for (const [a, b, y, Y] of [[-7, -1.65, -.2, 5.4], [-1.65, -.75, 2.1, 5.4], [-.75, .2, -.2, 5.4], [.2, 1.8, -.2, 1], [.2, 1.8, 2.1, 5.4], [1.8, 7, -.2, 5.4]]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(b - a, Y - y), m); w.rotation.y = Math.PI; w.position.set((a + b) / 2, (y + Y) / 2, -11.14); wall.add(w); } }
  N.HouseFront.removeFromParent(); N.Garden.removeFromParent(); const sham = N.HouseFront; outside.add(sham); sham.visible = false; const sun = new THREE.DirectionalLight(0xffc6a0, 3.5), day = new THREE.HemisphereLight(0x9db4cc, 0x4a4a3c, 4.5); sun.position.set(-14, 6, -20); outside.add(sun, day); sham.traverse(o => { if (o.isMesh) { const m = [].concat(o.material)[0], c = m.color.clone(); const l = c.r * .3 + c.g * .55 + c.b * .15; o.material = shader(VS + '', SHAM_FS, { uBase: l > .3 ? .34 : Math.max(.045, l * .5) }, { side: THREE.DoubleSide }); } });

  // ---- The man
  // The real back of the house, once the picture has loaded. The plain model stands in until then.
  const blank = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 8.6), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0xd2d6de, side: THREE.DoubleSide })); blank.position.set(.2, 4.14, -6.6); blank.rotation.y = Math.PI; blank.visible = false; blank.renderOrder = 1; outside.add(blank);
  const manMat = shader(VS, MAN_FS, { map: T.point, uShoulder: new V2(...MAN.shoulder), uBend: 0, uAspect: aspect(T.point), uOut: U.out, uDawn: U.dawn, uShow: 1, uNear: 0, uFoot: 0, ...BU }, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const manMesh = new THREE.Mesh(unit, manMat); manMesh.visible = false; manMesh.renderOrder = 2; outside.add(manMesh); const oldMat = manMat.clone(); for (const k in manMat.uniforms) if (!['uBend', 'uShow', 'uAspect', 'map', 'uNear', 'uFoot'].includes(k)) oldMat.uniforms[k] = manMat.uniforms[k]; const oldMesh = new THREE.Mesh(unit, oldMat); oldMesh.visible = false; oldMesh.renderOrder = 2; outside.add(oldMesh);
  // side: -1 his arm goes to the viewer's left, 1 right.
  const man = { on: false, pose: 'point', pos: new V3(), target: null, side: -1, angle: 0, bend: 0, mesh: manMesh, shadow: false };

  // ---- Glass
  const outRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), steam = uni(0);
  const wetMat = size => shader(VS, WET_FS, { tOut: outRT.texture, uWarm: U.warm, uOut: U.out, uSteam: steam, uSize: size, uRes: U.res, ...BU }, { side: THREE.DoubleSide });
  const pane = (n, mat, dz = 0) => { const b = glassBoxes[n]; if (!b) return null; const s = b.getSize(new V3()), c = b.getCenter(new V3()), m = new THREE.Mesh(new THREE.PlaneGeometry(s.x, s.y), mat(new V2(s.x, s.y))); m.position.copy(c); m.position.z += dz; N[n].add(m); return m; };
  const windowPane = pane('KitchenWindow', wetMat, .01), backPane = pane('BackDoor', wetMat, .004); if (windowPane) { house.attach(windowPane); }
  const frost = pane('FrontDoor', s => shader(VS, FROST_FS, { map: T.point, uFlip: 1, uMan: 0, uGlow: .5, uOut: U.out, uWarm: U.warm, uSize: s, ...BU }, { side: THREE.DoubleSide })) || { material: { uniforms: { uMan: {}, uFlip: {}, uGlow: {} } } };

  // ---- Dust in the beam
  const dustGeo = new THREE.BufferGeometry(); { const n = 260, a = new Float32Array(n * 3).map(() => Math.random()); dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); dustGeo.setAttribute('seed', new THREE.BufferAttribute(a, 3)); } const dustPx = uni(6), dust = new THREE.Points(dustGeo, shader(DUST_VS, DUST_FS, { ...BU, uPx: dustPx }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); dust.frustumCulled = false; dust.renderOrder = 9; scene.add(dust);

  // ---- Film
  const phone = matchMedia('(pointer: coarse)').matches, rt = new THREE.WebGLRenderTarget(4, 4, { samples: phone ? 2 : 4, type: THREE.HalfFloatType }), g1 = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), g2 = g1.clone(), post = shader(FLAT, POST, { t: rt.texture, tGlow: g1.texture, uT: 0, uFade: 0, uDread: 0, uHand: 0, uGrain: .05, uWhite: 0, uExp: 1, uHaze: 0, uDawn: U.dawn, uLampy: 0, uSpot: new V2(.5, .5), uRes: new V2(1, 1) }, { depthTest: false }), glow = shader(FLAT, GLOW_FS, { t: null, uD: new V2(), uCut: 0 }, { depthTest: false });
  const flatScene = new THREE.Scene(), flat = new THREE.Mesh(quad, post); flat.frustumCulled = false; flatScene.add(flat); const pass = (mat, to) => { flat.material = mat; gl.setRenderTarget(to); gl.render(flatScene, cam); };

  const S = { m: 1, L: 0, lampH: 0, lampHTo: 0, lampK: 0, lampKTo: 0, torch: 0, torchTo: 0, dim: 0, dread: 0, dreadTo: 0, dawn: 0, fade: 0, fadeTo: 0, fadeRate: 1.2, out: 0, hand: 0, white: 0, flash: 0, calm: false, quality: phone ? .85 : 1, black: 0, dying: 1, shake: 0, doorGlow: .5, inside: true, open: false, steam: 0, kitchenGone: false };
  let w = 0, h = 0, slow = 0, frames = 0, time = 0; const tmp = new V3(), aim = new V3(0, 0, -1), eye = new V3(), fr = new THREE.Frustum(), mt = new THREE.Matrix4(), sph = new THREE.Sphere();

  function resize() {
    w = innerWidth; h = innerHeight; const d = Math.min(devicePixelRatio || 1, 2) * S.quality, W = Math.round(w * d), H = Math.round(h * d); gl.setPixelRatio(d); gl.setSize(w, h, false); rt.setSize(W, H); outRT.setSize(Math.round(W * .8), Math.round(H * .8)); g1.setSize(Math.round(W / 5), Math.round(H / 5)); g2.setSize(Math.round(W / 5), Math.round(H / 5)); post.uniforms.uRes.value.set(w, h); U.res.value.set(W, H); dustPx.value = 5.5 * d;
    const a = w / h; cam.aspect = a; cam.fov = 2 * Math.atan(a < 1 ? clamp(.43 / a, .62, .95) : clamp(1.12 / a, .54, .66)) * 180 / Math.PI; cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  const world = {
    S, N, T, U, cam, scene, outside, gl, man, SEG, front, segs, house, probes, resize, torch, frost, card, cut, reload, throughBeam, BU, shader, VS, unit, uni, rt, shadowTex, aspect, still,
    get size() { return [w, h]; },
    at: (x, y, z, isFront = false) => new V3(x * S.m, y, z + (isFront ? S.L : 0)),
    posOf(n) { N[n].updateWorldMatrix(true, false); return new V3().setFromMatrixPosition(N[n].matrixWorld); },
    lamps(hall, kitchen = hall, now = false) { S.lampHTo = hall; S.lampKTo = kitchen; if (now) { S.lampH = hall; S.lampK = kitchen; } },
    mirror(on) { S.m = on ? -1 : 1; house.scale.x = S.m; house.updateMatrixWorld(true); },
    // n extra lengths of hall between the kitchen and the front half; tail more where the kitchen was.
    long(n, tail = 0) { S.L = n * SEG; S.segs = n; S.kitchenGone = tail > 0; front.position.z = S.L; segs.clear(); for (let i = -tail; i < n; i++) { const s = probes.ready(probes.groups.seg) && still.seg ? (() => { const a = new THREE.Mesh(geos.seg, probes.groups.seg.mat), b = new THREE.Mesh(geos.seg, probes.depth); b.renderOrder = -5; a.add(b); return a; })() : N.HallSegment.clone(); s.visible = true; s.position.set(0, 0, -7 + SEG * (i + 1)); segs.add(s); } house.updateMatrixWorld(true); },
    stairs(on) { S.stairs = on; },
    // Can this ball be on screen? Walls are ignored, so "no" is always safe to act on.
    onScreen(p, r = .5) { mt.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(mt); return fr.intersectsSphere(sph.set(p, r)); },
    project(p) { const v = tmp.copy(p).project(cam), f = tmp.z < 1; return { x: (v.x * .5 + .5) * w, y: (.5 - v.y * .5) * h, front: f, nx: v.x, ny: v.y }; },
    ray(x, y) { return new V3(x / w * 2 - 1, 1 - y / h * 2, .5).unproject(cam).sub(cam.position).normalize(); },

    // Which way his arm must go, as the viewer sees it, for the line from his shoulder to pass through the target.
    aim(from, from2, target) { const f = tmp.copy(from).sub(from2).setY(0).normalize().clone(), r = new V3(-f.z, 0, f.x), rel = from.clone().sub(from2), d = target.clone().sub(from), D = rel.dot(f), dx = d.dot(r), dD = d.dot(f); const vx = (dx * D - rel.dot(r) * dD) / (D * D), vy = (d.y * D - rel.y * dD) / (D * D); return { side: vx < 0 ? -1 : 1, up: Math.atan2(vy, Math.abs(vx)) }; },
    setMan(o) {   // pos, pose, target, eye. Call it only when he cannot be seen, or from dip().
      Object.assign(man, o); man.on = o.on ?? true; const m = manMat.uniforms, t = T[man.pose] || T.point; m.map.value = t; m.uAspect.value = aspect(t); m.uShow.value = 1; m.uNear.value = man.pose === 'point' ? 0 : 1; m.uFoot.value = man.pose === 'near' ? 1 : 0;
      if (man.target) { const s = man.pos.clone().setY(1.86), a = world.aim(s, man.eye || cam.position, man.target); man.side = a.side; man.angle = clamp(a.up, -.5, .42); }
      man.bend = man.pose === 'point' ? man.angle : 0; const hgt = man.h = HEIGHT[man.pose]; manMesh.scale.set(hgt * aspect(t) * (man.side < 0 ? 1 : -1), hgt, 1); m.uBend.value = man.bend;
      frost.material.uniforms.uFlip.value = man.side < 0 ? 1 : -1; frost.material.uniforms.uMan.value = man.shadow && man.on ? 1 : 0; world.placeMan(manMesh);
    },
    placeMan(mesh) { const off = (MAN[man.pose] - .5) * Math.abs(mesh.scale.x) * (man.side < 0 ? 1 : -1), a = Math.atan2(cam.position.x - man.pos.x, cam.position.z - man.pos.z); mesh.rotation.y = man.pose === 'near' || man.pose === 'palm' ? 0 : a; const b = mesh.rotation.y; mesh.position.set(man.pos.x - Math.cos(b) * off, man.pos.y + man.h / 2, man.pos.z + Math.sin(b) * off); },
    // Let one picture of him melt into another. Used once, when he lowers his arm.
    melt(pose, k) { if (!S.melting) { S.melting = true; oldMesh.position.copy(manMesh.position); oldMesh.rotation.copy(manMesh.rotation); oldMesh.scale.copy(manMesh.scale); for (const u of ['uBend', 'uAspect', 'map', 'uNear', 'uFoot']) oldMat.uniforms[u].value = manMat.uniforms[u].value; oldMesh.visible = true; world.setMan({ pose, target: null }); } manMat.uniforms.uShow.value = clamp(k * 1.7, 0, 1); oldMat.uniforms.uShow.value = clamp(1.8 - k * 1.8, 0, 1); if (k >= 1) { oldMesh.visible = false; S.melting = false; } },
    ending(kind) {   // 'in': seen from the lawn. 'out': dawn. null: the normal house.
      const d = kind === 'out'; wall.visible = kind === 'in'; behind.visible = d; sham.visible = d && !blank.material.map; blank.visible = d && !!blank.material.map; S.dawn = d ? 1 : 0; house.visible = !d; S.inside = !kind; S.open = !!kind; rain.visible = !d; if (d) sham.position.set(0, -.1, -9);
    },
    // Fetch the rest while the first minute is being played.
    async rest() {
      probes.gentle = true; const cuts = Promise.all([...Object.entries(CUT).filter(([n]) => n !== 'ChairFacing').map(([n, [f]]) => tex(f, `assets/tenant_${f}.webp`, false).then(t => dress(n, t))), tex('near', 'assets/man_near.webp', false), tex('palm', 'assets/palm.webp', false), tex('close', 'assets/tenant_close.webp', false), tex('face', 'assets/tenant_face.webp', false), tex('prints', 'assets/footprints.webp', false)]);
      for (const n of ['back', 'window', 'sill', 'hall', 'front']) for (const p of ['torch', 'dark', 'lamp']) await probes.load(n, p); await cuts; world.onExtra?.(); S.ready1 = true;
      for (const p of ['torch', 'dark']) await probes.load('stairs', p); for (const p of ['torch', 'dark']) await probes.load('long', p); await tex('hand', 'assets/man_hand.webp', false); { const h = await tex('blank', 'assets/house-front.webp', false); if (h) { blank.material.map = h; blank.material.needsUpdate = true; } } const [a, b] = await Promise.all([tex('dawn', 'assets/garden-dawn.webp', false), tex('lawnDawn', 'assets/lawn-dawn.webp', false)]); if (a) { a.wrapS = THREE.MirroredRepeatWrapping; backMat.uniforms.tD.value = a; } if (b) { b.wrapT = b.wrapS = THREE.RepeatWrapping; lawnMat.uniforms.tD.value = b; } S.ready2 = true; world.onExtra?.();
    },
    render(t, dt) {
      time = t; const k = r => 1 - Math.exp(-dt * r); for (const n of ['lampH', 'lampK']) S[n] += (S[n + 'To'] - S[n]) * k(S[n + 'To'] > S[n] ? 4 : 14); S.torch += (S.torchTo - S.torch) * k(14); S.dread += (S.dreadTo - S.dread) * k(2.5); S.fade = clamp(S.fade + Math.sign(S.fadeTo - S.fade) * dt * S.fadeRate, Math.min(S.fade, S.fadeTo), Math.max(S.fade, S.fadeTo)); S.shake *= Math.exp(-dt * 5);
      const D = S.dawn, H = S.lampH, K = S.lampK * S.dying, near = cam.position.z < -7 ? K : H; U.t.value = t % 900; U.dawn.value = D; U.out.value = S.out; U.warm.value = near; U.flash.value = S.flash; U.rain.value = (1 - near * .75) * 1.0; U.dark.value = 1.3; steam.value = S.steam;
      const G = probes.groups; G.hall.mat.uniforms.uLamp.value = H; G.stairs.mat.uniforms.uLamp.value = H; G.kitchen.mat.uniforms.uLamp.value = K; G.seg.mat.uniforms.uLamp.value = H;
      eye.set(cam.position.x * S.m, cam.position.y, cam.position.z); probes.choose(G.kitchen, eye); probes.choose(G.seg, eye); eye.z -= S.L; probes.choose(G.hall, eye); probes.choose(G.stairs, eye);
      for (const kk in still) if (kk !== 'seg') { const on = probes.ready(G[kk === 'wall' ? 'hall' : kk]) || kk === 'stairs' && G.stairs.list.length; still[kk].visible = on && (kk === 'wall' ? !S.stairs : kk === 'stairs' ? !!S.stairs : kk === 'kitchen' ? !S.kitchenGone : true); }
      for (const n in STILL) if (n !== 'HallSegment') { const kk = STILL[n]; N[n].visible = !probes.ready(G[kk === 'wall' ? 'hall' : kk]) && (n === 'WallPiece' ? !S.stairs : n === 'Stairs' ? !!S.stairs : kk === 'kitchen' ? !S.kitchenGone : true); } for (const n of ['BackDoor', 'WindowLatch']) N[n].visible = !S.kitchenGone; if (windowPane) windowPane.visible = !S.kitchenGone && S.inside; if (backPane) backPane.visible = S.inside;
      lampH.intensity = H * 6.5; lampK.intensity = K * 3.6; for (const m of shades) m.emissiveIntensity = near * 1.9; hemi.intensity = .10 * (1 - S.out * .8) + near * .5; scene.environmentIntensity = .05 + near * .4;
      const sh = S.calm ? 0 : 1, tr = (.0045 + .008 * S.dread) * sh, power = S.torch * (1 - S.dim * .74) * (1 - S.black); U.torch.value = power * 1.15; torch.intensity = power * 4.0; beamOn.value = clamp((power * 4) * (1 - near * 2) * (1 - S.flash * 3), 0, 1); flash.intensity = S.flash * 5; flash.position.copy(cam.position);
      if (S.shake > .002 && sh) { cam.rotation.x += Math.sin(t * 61) * .02 * S.shake; cam.rotation.z += Math.sin(t * 47) * .02 * S.shake; }
      cam.updateMatrixWorld(); const f = tmp.set(Math.sin(t * 2.3) * tr + Math.sin(t * 5.9 + 1) * tr * .5, Math.sin(t * 1.9 + 2) * tr + Math.sin(t * 7.1) * tr * .4 - .035, -1).applyQuaternion(cam.quaternion).normalize(); aim.lerp(f, S.calm ? 1 : k(13)).normalize(); U.aim.value.copy(aim); U.aimR.value.set(-aim.z, 0, aim.x).normalize(); U.aimU.value.crossVectors(U.aimR.value, aim).normalize();
      torch.position.set(.06, -.04, 0).applyQuaternion(cam.quaternion).add(cam.position); torch.target.position.copy(torch.position).addScaledVector(aim, 4); torch.target.updateMatrixWorld(); sky.position.copy(cam.position);
      for (const n of SHAPES) { const g = N[n]; if (g.visible && g.userData.cut.visible) { const u = g.userData.cut.userData.card.material.uniforms; u.uLampAt.value = g.position.z < -7 ? K : H; } }
      manMesh.visible = man.on && !man.shadow; if (manMesh.visible) { world.placeMan(manMesh); manMat.uniforms.uBend.value = man.bend; }
      const p = post.uniforms; p.uT.value = t % 60; p.uFade.value = S.fade; p.uDread.value = S.calm ? S.dread * .5 : S.dread; p.uHand.value = S.hand; p.uWhite.value = S.white; p.uGrain.value = S.calm ? .035 : mix(.062, .045, Math.max(near, D)); p.uExp.value = 1 + (S.calm ? 0 : .06 * Math.sin(t * .85) + .02 * Math.sin(t * 2.1)); p.uHaze.value = power; p.uLampy.value = near; const sp = tmp.copy(cam.position).addScaledVector(aim, 3).project(cam); p.uSpot.value.set(sp.x * .5 + .5, sp.y * .5 + .5); frost.material.uniforms.uGlow.value = S.doorGlow;
      if (!S.open && !S.kitchenGone && (world.onScreen(world.at(1, 1.55, -11), 1.05) || world.onScreen(world.at(-1.2, 1.56, -11), .6))) { gl.setRenderTarget(outRT); gl.clear(); gl.render(outside, cam); }
      gl.setRenderTarget(rt); gl.clear(); if (S.open) gl.render(outside, cam); if (house.visible || S.dawn) gl.render(scene, cam);
      glow.uniforms.t.value = rt.texture; glow.uniforms.uCut.value = .34; glow.uniforms.uD.value.set(5 / rt.width, 0); pass(glow, g2); glow.uniforms.t.value = g2.texture; glow.uniforms.uCut.value = 0; glow.uniforms.uD.value.set(0, 1.1 / g2.height); pass(glow, g1); pass(post, null);
      if (++frames > 50 && dt < .2) { slow = mix(slow || dt, dt, .04); if (slow > 1 / 40 && S.quality > .5 && document.visibilityState === 'visible') { S.quality *= .82; slow = 0; frames = 0; resize(); } }
    },
  };
  for (const s of SHAPES) N[s].visible = false; N.HallSegment.visible = false;
  // Compile everything while the title is up, so nothing stutters later.
  world.warm = async () => { const was = new Map(); for (const s of [scene, outside]) { s.traverse(o => { was.set(o, o.visible); if (!o.userData.glass) o.visible = true; }); } try { await Promise.all([gl.compileAsync(scene, cam), gl.compileAsync(outside, cam)]); } catch {} was.forEach((v, o) => { o.visible = v; }); };
  return world;
}
