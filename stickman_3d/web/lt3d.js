import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// "ALWAYS LATE" — true 3D perspective version (36 s). New design: violin recital, bow tie, night bakery, snow, last train, open-air graduation.
const W = 1080, H = 1920, FPS = 60, DUR = 36;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const rm = (a, b, x) => clamp((x - a) / (b - a));
const eIO = t => { t = clamp(t); return -(Math.cos(Math.PI * t) - 1) / 2; };
const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x03040a);
const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 80);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.15, 0.4, 1.6)); composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.299,0.587,0.114)); float mx = max(c.r, max(c.g, c.b)); float k = 0.12 + 0.88*smoothstep(0.75, 1.25, mx); vec3 g = mix(vec3(l), c.rgb, k); g *= vec3(1.0, 0.98, 1.04); vec2 q = vUv-0.5; g *= 1.0 - 0.55*dot(q,q)*1.6; gl_FragColor = vec4(g*0.82, c.a); }' }));
composer.addPass(new OutputPass());
await document.fonts.load('700 40px "Barlow Condensed"'); await document.fonts.load('40px Anton');

// ---------------------------------------------------------------- helpers
function tex(w, h, fn, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
const gradTex = new THREE.DataTexture(new Uint8Array([60, 140, 255]), 3, 1, THREE.RedFormat); gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter; gradTex.needsUpdate = true;
const std = (c, r = 0.8, m = 0, o = {}) => { const { emissiveIntensity, ...rest } = o; return new THREE.MeshToonMaterial(Object.assign({ color: Array.isArray(c) ? new THREE.Color(...c) : c, gradientMap: gradTex }, rest)); };
const outMat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { th: { value: 0.026 } }, vertexShader: 'uniform float th; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vec3 wn = normalize(mat3(transpose(inverse(modelMatrix)))*normal); float d = length((viewMatrix*wp).xyz); wp.xyz += wn*th*(0.45+d*0.06); wp.xyz += normalize(wp.xyz-cameraPosition)*0.07; gl_Position = projectionMatrix*viewMatrix*wp; }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.015,0.015,0.03,1.0); }' });
const glow = (r, g, b) => { const m = new THREE.MeshBasicMaterial(); m.color.setRGB(r, g, b); return m; };
const addBox = (p, w, h, d, m, x, y, z, sh = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = sh; o.receiveShadow = true; p.add(o); return o; };
const addPlane = (p, w, h, m, x, y, z, rx = 0, ry = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); o.receiveShadow = true; p.add(o); return o; };
const cylG = new THREE.CylinderGeometry(1, 1, 1, 14), sphG = new THREE.SphereGeometry(1, 20, 14);
const UPV = V3(0, 1, 0), _a = V3(0, 0, 0), _b = V3(0, 0, 0), _d = V3(0, 0, 0);
function seg(m, a, b, r) { _d.subVectors(b, a); const L = Math.max(_d.length(), 1e-4); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UPV, _d.multiplyScalar(1 / L)); m.scale.set(r, L, r); }
function ik(root, tgt, l1, l2, pole) { const d = _d.subVectors(tgt, root); const dd = d.length() || 1e-6; const u = d.clone().multiplyScalar(1 / dd); const dc = clamp(dd, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3); const a = (l1 * l1 - l2 * l2 + dc * dc) / (2 * dc), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0)); const pp = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u))).normalize(); return { mid: root.clone().add(u.clone().multiplyScalar(a)).add(pp.multiplyScalar(h)), end: root.clone().add(u.multiplyScalar(dc)) }; }
const txtTex = (t1, c1, bg, w = 256, h = 128, fs = 54, border) => tex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); if (border) { g.strokeStyle = border; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); } g.fillStyle = c1; g.font = `700 ${fs}px "Barlow Condensed"`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t1, w / 2, h / 2 + 3); });
const glowT = tex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const sprite = (p, x, y, z, s, col, a) => { const m = new THREE.SpriteMaterial({ map: glowT, color: new THREE.Color(...col), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: a }); const o = new THREE.Sprite(m); o.position.set(x, y, z); o.scale.set(s, s, 1); p.add(o); return o; };
const woodTex = (a, rep) => tex(512, 512, (g, w, h) => { for (let c = 0; c < 8; c++) { const k = 0.75 + rnd(c * 3 + 1) * 0.5; g.fillStyle = a.replace(/K/g, k.toFixed(2)); g.fillRect(c * 64, 0, 63, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(c * 64 + 62, 0, 2, h); for (let j = 0; j < 18; j++) { g.strokeStyle = 'rgba(0,0,0,.08)'; g.beginPath(); g.moveTo(c * 64 + 4 + rnd(j + c) * 54, 0); g.lineTo(c * 64 + 4 + rnd(j + c) * 54 + 3, h); g.stroke(); } } }, rep);
// spotlight with volumetric cone
function spot(p, pos, tgt, col, inten, ang, shadow = true, cone = 0.1) {
  const s = new THREE.SpotLight(new THREE.Color(...col), inten, 40, ang, 0.55, 2); s.position.copy(pos); s.target.position.copy(tgt); s.castShadow = shadow; if (shadow) { s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.0004; s.shadow.radius = 4; } p.add(s, s.target);
  if (cone > 0) { const L = pos.distanceTo(tgt), r = Math.tan(ang) * L; const g = new THREE.Mesh(new THREE.CylinderGeometry(0.03, r, L, 32, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(...col), transparent: true, opacity: cone, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); g.position.copy(pos).add(tgt).multiplyScalar(0.5); g.quaternion.setFromUnitVectors(UPV, pos.clone().sub(tgt).normalize()); p.add(g); }
  return s;
}

// ---------------------------------------------------------------- 3D stick-people (faces +z in local space)
const SKIN = [0.96, 0.965, 0.98];
class Fig {
  constructor(o) {
    this.k = o.k || 1; this.root = new THREE.Group(); this.o = o; const g = this.root;
    this.pairs = []; const mat = c => std(new THREE.Color(...c), 0.65), mk = (geo, m) => { const x = new THREE.Mesh(geo, m); x.castShadow = true; g.add(x); if (m.type !== 'MeshBasicMaterial') { const o = new THREE.Mesh(geo, outMat); g.add(o); this.pairs.push([x, o]); } return x; };
    const sh = mat(o.shirt), pa = mat(o.pants), sk = std(new THREE.Color(...SKIN), 0.55), shoe = std(new THREE.Color(...(o.shoe || [0.06, 0.05, 0.05])), 0.5);
    this.torso = mk(cylG, sh); this.pelvis = mk(sphG, pa); this.chest = mk(sphG, sh); this.neck = mk(cylG, sk); this.head = mk(sphG, sk);
    this.arm = [0, 1].map(() => [mk(cylG, sh), mk(cylG, o.sleeve ? sh : sk), mk(sphG, sh), mk(sphG, sk)]);
    this.leg = [0, 1].map(() => [mk(cylG, pa), mk(cylG, pa), mk(sphG, pa), mk(sphG, shoe)]);
    const eyeM = glow(0.02, 0.02, 0.03); this.eyes = [-1, 1].map(() => { const e = mk(sphG, eyeM); e.visible = false; return e; });
    this.A = {}; const A = o.acc || {}, cm = c => std(new THREE.Color(...c), 0.7);
    if (A.beanie) { this.A.cap = mk(sphG, cm(A.beanie)); this.A.pom = mk(sphG, cm(A.pom || A.beanie)); }
    if (A.cap) { this.A.cap = mk(sphG, cm(A.cap)); this.A.brim = mk(cylG, cm(A.cap)); }
    if (A.hair) { this.A.hair = mk(sphG, cm(A.hair)); }
    if (A.scarf) { this.A.scarf = mk(cylG, cm(A.scarf)); this.A.tail = mk(cylG, cm(A.scarf)); }
    if (A.crown) { const gm = cm(A.crown); this.A.cb = mk(cylG, gm); this.A.cs = []; for (let i = 0; i < 5; i++) this.A.cs.push(mk(new THREE.ConeGeometry(1, 1, 4), gm)); this.crownOn = true; }
    if (A.bow) { this.A.b1 = mk(sphG, cm(A.bow)); this.A.b2 = mk(sphG, cm(A.bow)); this.A.b3 = mk(sphG, cm(A.bow)); }
    if (A.grad) { this.A.gc = mk(new THREE.BoxGeometry(1, 1, 1), cm(A.grad)); this.A.gb = mk(cylG, cm(A.grad)); this.A.gt = mk(cylG, cm([1.3, 1.0, 0.3])); }
    if (A.gown) { this.A.gown = mk(new THREE.CylinderGeometry(0.17, 0.3, 1, 20, 1, true), std(new THREE.Color(...A.gown), 0.8, 0, { side: THREE.DoubleSide })); }
    if (A.coat) { this.A.coat = mk(new THREE.CylinderGeometry(0.19, 0.27, 0.9, 18, 1, true), std(new THREE.Color(...A.coat), 0.85, 0, { side: THREE.DoubleSide })); }
    scene.add(g); g.visible = false;
  }
  // P: {hip:[x,y,z], lean (forward pitch rad), tilt(head pitch), yaw(head turn), feet:[[x,y,z],[x,y,z]], hands:[[..],[..]]} local coords in metres (unscaled) -> scaled by k
  pose(P) {
    const k = this.k, R = 0.062 * k, T = (a) => V3(a[0] * k, a[1] * k, a[2] * k), hip = T(P.hip), up = V3(0, Math.cos(P.lean || 0), Math.sin(P.lean || 0));
    const ch = hip.clone().add(up.clone().multiplyScalar(0.5 * k)), nk = ch.clone().add(V3(0, Math.cos((P.lean || 0) + (P.tilt || 0)), Math.sin((P.lean || 0) + (P.tilt || 0))).multiplyScalar(0.1 * k)), hd = nk.clone().add(V3(0, Math.cos((P.lean || 0) + (P.tilt || 0)), Math.sin((P.lean || 0) + (P.tilt || 0))).multiplyScalar(0.15 * k));
    seg(this.torso, hip.clone().add(up.clone().multiplyScalar(0.04 * k)), ch.clone().add(up.clone().multiplyScalar(-0.06 * k)), 0.125 * k); this.pelvis.position.copy(hip); this.pelvis.scale.set(0.135 * k, 0.1 * k, 0.1 * k); this.chest.position.copy(ch).add(up.clone().multiplyScalar(-0.07 * k)); this.chest.scale.set(0.185 * k, 0.12 * k, 0.11 * k); this.chest.quaternion.setFromUnitVectors(UPV, up); seg(this.neck, ch, nk, 0.04 * k); this.head.position.copy(hd); this.head.scale.set(0.15 * k, 0.17 * k, 0.15 * k);
    const yw = P.yaw || 0; this.eyes.forEach((e, i) => { e.position.set(hd.x + (i ? 0.055 : -0.055) * k * Math.cos(yw) + Math.sin(yw) * 0.1 * k, hd.y + 0.02 * k, hd.z + 0.135 * k); e.scale.setScalar(0.019 * k); });
    const shW = 0.2 * k, sL = ch.clone().add(V3(-shW, -0.03 * k, 0)), sR = ch.clone().add(V3(shW, -0.03 * k, 0)), hW = 0.1 * k;
    [sL, sR].forEach((s, i) => { const r = ik(s, T(P.hands[i]), 0.31 * k, 0.29 * k, V3(i ? 0.5 : -0.5, -0.3, -0.7)), a = this.arm[i]; seg(a[0], s, r.mid, R * 0.95); seg(a[1], r.mid, r.end, R * 0.85); a[2].position.copy(s); a[2].scale.setScalar(R * 1.15); a[3].position.copy(r.end); a[3].scale.setScalar(R * 1.2); });
    [V3(-0.09 * k, 0, 0), V3(0.09 * k, 0, 0)].forEach((o, i) => { const hp = hip.clone().add(o), r = ik(hp, T(P.feet[i]), 0.43 * k, 0.42 * k, V3(0, 0.2, 1)), l = this.leg[i]; seg(l[0], hp, r.mid, R * 1.2); seg(l[1], r.mid, r.end, R); l[2].position.copy(r.mid); l[2].scale.setScalar(R * 1.15); l[3].position.copy(r.end).add(V3(0, -0.02 * k, 0.07 * k)); l[3].scale.set(R * 1.5, R * 1.2, R * 2.8); });
    const A = this.A, a = P.lean || 0;
    if (A.cap && this.o.acc.beanie) { A.cap.position.copy(hd).add(V3(0, 0.05 * k, -0.01 * k)); A.cap.scale.set(0.16 * k, 0.12 * k, 0.17 * k); A.pom.position.copy(hd).add(V3(0, 0.2 * k, -0.01 * k)); A.pom.scale.setScalar(0.035 * k); }
    if (A.cap && this.o.acc.cap) { A.cap.position.copy(hd).add(V3(0, 0.07 * k, -0.01 * k)); A.cap.scale.set(0.158 * k, 0.12 * k, 0.165 * k); A.brim.position.copy(hd).add(V3(0, 0.05 * k, 0.15 * k)); A.brim.scale.set(0.13 * k, 0.014 * k, 0.09 * k); A.brim.rotation.x = 0; }
    if (A.hair) { A.hair.position.copy(hd).add(V3(0, 0.085 * k, -0.02 * k)); A.hair.scale.set(0.156 * k, 0.11 * k, 0.15 * k); }
    if (A.scarf) { A.scarf.position.copy(nk).add(V3(0, -0.02 * k, 0)); A.scarf.scale.set(0.085 * k, 0.04 * k, 0.085 * k); A.tail.position.copy(nk).add(V3(0.04 * k, -0.18 * k, 0.1 * k)); seg(A.tail, nk.clone().add(V3(0.04 * k, -0.03 * k, 0.09 * k)), nk.clone().add(V3(0.05 * k, -0.33 * k, 0.1 * k)), 0.032 * k); }
    if (A.b1) { const c = ch.clone().add(V3(0, 0.02 * k, 0.12 * k)); A.b1.position.copy(c).add(V3(-0.06 * k, 0, 0)); A.b1.scale.set(0.06 * k, 0.04 * k, 0.03 * k); A.b2.position.copy(c).add(V3(0.06 * k, 0, 0)); A.b2.scale.set(0.06 * k, 0.04 * k, 0.03 * k); A.b3.position.copy(c); A.b3.scale.setScalar(0.02 * k); }
    if (A.cb) { const on = this.crownOn !== false; A.cb.position.copy(hd).add(V3(0, 0.15 * k, 0)); A.cb.scale.set(0.135 * k, 0.04 * k, 0.135 * k); A.cs.forEach((c, i) => { const a = (i / 5) * Math.PI * 2; c.position.copy(hd).add(V3(Math.sin(a) * 0.125 * k, 0.215 * k, Math.cos(a) * 0.125 * k)); c.scale.set(0.035 * k, 0.07 * k, 0.035 * k); }); }
    if (A.gc) { A.gc.position.copy(hd).add(V3(0, 0.17 * k, 0)); A.gc.scale.set(0.38 * k, 0.03 * k, 0.38 * k); A.gb.position.copy(hd).add(V3(0, 0.12 * k, 0)); A.gb.scale.set(0.14 * k, 0.07 * k, 0.14 * k); seg(A.gt, hd.clone().add(V3(0.13 * k, 0.15 * k, 0.1 * k)), hd.clone().add(V3(0.17 * k, 0.0, 0.1 * k)), 0.01 * k); }
    if (A.gown) { A.gown.position.copy(hip).add(V3(0, 0.0 * k, 0)); A.gown.scale.set(k, 0.95 * k, k); }
    if (A.coat) { A.coat.position.copy(hip).add(V3(0, 0.05 * k, 0)); A.coat.scale.set(k, 0.8 * k, k); }
  }
  setCrown(v) { this.crownOn = v; const l = [this.A.cb, ...(this.A.cs || [])]; for (const [m, o] of this.pairs) if (l.includes(m)) { m.visible = v; o.visible = v; } }
  sync() { for (const [m, o] of this.pairs) { o.position.copy(m.position); o.quaternion.copy(m.quaternion); o.scale.copy(m.scale); o.rotation.order = m.rotation.order; } }
  place(x, y, z, yaw) { this.sync(); this.root.position.set(x, y, z); this.root.rotation.y = yaw; this.root.visible = true; }
}
const idle = (k = 1, t = 0, o = {}) => ({ hip: [0, 0.83 * k + 0.004 * Math.sin(t * 2), 0], lean: 0.02, tilt: 0, yaw: 0, feet: [[-0.1, 0, 0.03], [0.1, 0, -0.03]], hands: o.hands || [[-0.2, 0.55 * k, 0.04], [0.2, 0.55 * k, 0.04]] });
const DAD = new Fig({ k: 1, shirt: [0.96, 0.965, 0.98], pants: [0.9, 0.91, 0.94], sleeve: true, acc: { cap: [0.95, 0.12, 0.2], scarf: [1.35, 1.0, 0.25] } });
const SON = new Fig({ k: 0.72, shirt: [0.96, 0.965, 0.98], pants: [0.9, 0.91, 0.94], sleeve: true, acc: { crown: [1.3, 1.0, 0.25] } });
const GRAD = new Fig({ k: 1.05, shirt: [0.96, 0.965, 0.98], pants: [0.9, 0.91, 0.94], sleeve: true, acc: { grad: [0.08, 0.08, 0.1], gown: [0.16, 0.17, 0.22] } });

// ---------------------------------------------------------------- scenes
const SCENES = []; const mkScene = (id, t0, t1) => { const g = new THREE.Group(); g.visible = false; scene.add(g); const s = { id, t0, t1, g }; SCENES.push(s); return s; };
const S = { hall: mkScene('hall', 0, 5), home: mkScene('home', 5, 9.6), sew: mkScene('sew', 9.6, 12.6), bake: mkScene('bake', 12.6, 16.2), run: mkScene('run', 16.2, 20.2), mont: mkScene('mont', 20.2, 23.6), train: mkScene('train', 23.6, 26.8), grad: mkScene('grad', 26.8, 30.8), photo: mkScene('photo', 30.8, 36.01) };

// ---- chairs (instanced)
function chairRows(p, rows, cols, x0, z0, dx, dz, dy, colr, aisle = 0, faceZ = -1) {
  const n = rows * cols, seat = new THREE.InstancedMesh(new THREE.BoxGeometry(0.48, 0.06, 0.46), std(colr, 0.5, 0.1), n), back = new THREE.InstancedMesh(new THREE.BoxGeometry(0.48, 0.55, 0.05), std(colr, 0.5, 0.1), n), legs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.42, 0.05), std([0.05, 0.05, 0.07], 0.4, 0.5), n);
  const M = new THREE.Matrix4(); let i = 0, list = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = x0 + c * dx + (c >= cols / 2 ? aisle : 0), z = z0 + r * dz, y = r * dy; list.push([x, y, z]); M.setPosition(x, y + 0.45, z); seat.setMatrixAt(i, M); M.setPosition(x, y + 0.75, z - faceZ * 0.22 * -1); back.setMatrixAt(i, M); M.setPosition(x, y + 0.22, z); legs.setMatrixAt(i, M); i++; }
  [seat, back, legs].forEach(m => { m.castShadow = true; m.receiveShadow = true; p.add(m); }); return list;
}
// ---- audience silhouettes seen from behind (facing -z)
function crowd(p, seats, skip, col, phones) {
  const bodyG = new THREE.CapsuleGeometry(0.17, 0.3, 4, 8), headG = new THREE.SphereGeometry(0.115, 12, 10), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...col) }), n = seats.length;
  const bd = new THREE.InstancedMesh(bodyG, m, n), hd = new THREE.InstancedMesh(headG, m, n), M = new THREE.Matrix4(), sc = new THREE.Vector3(), q = new THREE.Quaternion(); let i = 0, ph = [];
  seats.forEach((s, j) => { if (skip(j)) { M.makeScale(0, 0, 0); bd.setMatrixAt(i, M); hd.setMatrixAt(i, M); i++; return; } const h = 0.9 + rnd(j * 3) * 0.2; M.compose(V3(s[0], s[1] + 0.8 * h, s[2] + 0.02), q, sc.set(1, h, 0.8)); bd.setMatrixAt(i, M); M.compose(V3(s[0] + (rnd(j) - 0.5) * 0.05, s[1] + 1.27 * h, s[2] + 0.03), q, sc.set(1, 1, 1)); hd.setMatrixAt(i, M); i++; if (phones && rnd(j * 7 + 1) > 0.62) ph.push([s[0] + 0.12, s[1] + 1.5 * h, s[2] - 0.15]); });
  bd.castShadow = hd.castShadow = true; p.add(bd, hd);
  const phM = glow(2.4, 2.8, 3.6); ph.forEach(a => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.01), phM); b.position.set(...a); p.add(b); sprite(p, a[0], a[1], a[2] - 0.05, 0.55, [0.55, 0.75, 1.3], 0.5); const arm = new THREE.Mesh(cylG, m); seg(arm, V3(a[0] - 0.1, a[1] - 0.32, a[2] + 0.12), V3(a[0], a[1] - 0.05, a[2]), 0.045); p.add(arm); });
}
// ---- violin
function violin(p) { const g = new THREE.Group(), m = std([0.55, 0.22, 0.08], 0.35); const b = new THREE.Mesh(sphG, m); b.scale.set(0.09, 0.13, 0.035); g.add(b); const b2 = new THREE.Mesh(sphG, m); b2.scale.set(0.07, 0.08, 0.034); b2.position.y = 0.14; g.add(b2); const nk = new THREE.Mesh(cylG, std([0.08, 0.05, 0.04])); nk.scale.set(0.012, 0.2, 0.012); nk.position.y = 0.32; g.add(nk); g.castShadow = true; p.add(g); return g; }

// ================= HALL =================
{
  const g = S.hall.g, HZ = -4.8;
  // stage (back, z<-3), curtain, rig
  addBox(g, 12, 0.7, 6, std(new THREE.Color(0.6, 0.45, 0.3), 0.35, 0, { map: woodTex('rgb(120,80,50)', [3, 2]) }), 0, -0.35 + 0.0, -6.1);
  g.children[0].material.map && (g.children[0].material.color.setRGB(1, 0.85, 0.7));
  const curt = tex(256, 256, (c, w, h) => { c.fillStyle = '#5a1020'; c.fillRect(0, 0, w, h); for (let i = 0; i < 20; i++) { const gr = c.createLinearGradient(i * 13, 0, i * 13 + 13, 0); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(0.5, 'rgba(255,110,120,.14)'); gr.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = gr; c.fillRect(i * 13, 0, 13, h); } }, [2, 1]);
  addBox(g, 6, 7, 0.4, std([1, 1, 1], 0.9, 0, { map: curt }), -4.2, 3.3, -9.0); addBox(g, 6, 7, 0.4, std([1, 1, 1], 0.9, 0, { map: curt }), 4.2, 3.3, -9.0);
  addBox(g, 14, 7, 0.3, std([0.015, 0.02, 0.045], 0.95), 0, 3.3, -9.5);
  for (let i = 0; i < 3; i++) addBox(g, 0.9, 1.5, 0.05, glow(0.35 + 0.1 * i, 0.5, 0.9), -2 + i * 2, 3.8, -9.3);
  addBox(g, 16, 0.5, 0.4, std([0.5, 0.08, 0.12], 0.9), 0, 6.5, -8.7);
  // floor (hall) dark glossy
  addPlane(g, 30, 30, std([0.04, 0.045, 0.09], 0.3, 0.4), 0, -0.01, 6, -Math.PI / 2);
  // rows
  const seats = chairRows(g, 8, 11, -3.0, -2.6, 0.62, 0.95, 0.16, [0.12, 0.13, 0.28], 0.5);
  crowd(g, seats, j => (j >= 11 && j < 22 && false) || (Math.floor(j / 11) === 0 && (j % 11) === 7) || rnd(j * 5 + 2) > 0.9, [0.012, 0.016, 0.035], true);
  // DAD chair in first row at col 7 (x ~ 1.4)
  const dadX = -3.0 + 7 * 0.62 + 0.5, dadZ = -2.6;
  g.userData.sign = addBox(g, 0.5, 0.32, 0.03, std([1, 1, 1], 0.5, 0, { map: txtTex('DAD', '#1d4fd8', '#f5f6fa', 256, 160, 90, '#1d4fd8') }), dadX, 0.95, dadZ + 0.02);
  g.userData.dadX = dadX; g.userData.dadZ = dadZ;
  // lights
  g.add(new THREE.HemisphereLight(0x3a4a8a, 0x080810, 0.12));
  spot(g, V3(-1.3, 9, -3.8), V3(0, 0, HZ), [1.3, 1.2, 1.0], 110, 0.30, true, 0);
  spot(g, V3(2.5, 8.5, -2), V3(1.5, 0, HZ), [0.7, 0.8, 1.2], 90, 0.28, false, 0.02);
  spot(g, V3(dadX + 0.6, 8, dadZ + 0.5), V3(dadX, 0.4, dadZ), [1.0, 0.95, 0.85], 120, 0.12, false, 0.03);
  [[-4.5, 8, -2], [4.5, 8, -2]].forEach(a => { addBox(g, 0.35, 0.35, 0.35, glow(2, 1.9, 1.6), a[0], a[1], a[2], false); });
  g.userData.violin = violin(g);
  S.hall.upd = (u, t) => {
    const k = 0.72, P = idle(k, t); P.hip[1] = 0.83 * k; const play = 1, bow = Math.sin(t * 6.5) * 0.5 + 0.5;
    P.lean = 0.04; P.tilt = 0.18; P.yaw = 0; P.feet = [[-0.13, 0, 0.0], [0.13, 0, -0.1]];
    P.lean = 0.02; P.tilt = 0.25; P.yaw = 0;
    P.hands = [[-0.28, 1.28 * k, 0.28], [0.32 + 0.14 * (bow - 0.5), 1.0 * k, 0.3]];
    SON.pose(P); SON.place(0, 0, HZ, 0);
    const vi = g.userData.violin; vi.scale.setScalar(0.85); vi.position.set(-0.12, 1.2 * k, HZ + 0.2); vi.rotation.set(0, 0, 1.35);
    const bm = g.userData.bow || (g.userData.bow = new THREE.Mesh(cylG, std([0.9, 0.8, 0.55]))); if (!bm.parent) g.add(bm); seg(bm, V3(-0.12 - 0.05, 1.18 * k, HZ + 0.2), V3(0.55 + 0.14 * (bow - 0.5), 1.0 * k, HZ + 0.3), 0.006);
  };
  S.hall.cam = (u) => { const a = eIO(rm(1.6, 4.0, u)); return [V3(lerp(-1.2, 0.5, a), lerp(2.6, 1.7, a), lerp(0.6, -1.4, a)), V3(lerp(0, 0.1, a), lerp(1.1, 1.0, a), -4.8), lerp(40, 30, a)]; };
}

// ================= HOME =================
{
  const g = S.home.g;
  const wp = tex(256, 256, (c, w, h) => { c.fillStyle = '#c9b38a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? 'rgba(90,60,30,.18)' : 'rgba(255,240,200,.14)'; c.fillRect(i * 16, 0, 16, h); } }, [4, 1.5]);
  addBox(g, 9, 3.2, 0.2, std([1, 0.95, 0.85], 0.9, 0, { map: wp }), 0, 1.6, -3.1); addBox(g, 9, 1.0, 0.25, std(new THREE.Color(0.42, 0.26, 0.15), 0.6, 0, { map: woodTex('rgb(130,80,45)', [4, 1]) }), 0, 0.5, -3.0);
  addBox(g, 9, 0.06, 0.28, std([0.2, 0.12, 0.07]), 0, 1.02, -3.0);
  addBox(g, 0.2, 3.2, 8, std([1, 0.95, 0.85], 0.9, 0, { map: wp }), -4.4, 1.6, 0); addBox(g, 0.2, 3.2, 8, std([1, 0.95, 0.85], 0.9, 0, { map: wp }), 4.4, 1.6, 0);
  addPlane(g, 9, 8, std([1, 0.85, 0.7], 0.45, 0.05, { map: woodTex('rgb(140,95,60)', [3, 3]) }), 0, 0, 0, -Math.PI / 2);
  addPlane(g, 9, 8, std([0.1, 0.1, 0.1], 1), 0, 3.2, 0, Math.PI / 2);
  addPlane(g, 4.2, 2.8, std([0.62, 0.15, 0.12], 0.95, 0, { map: tex(128, 128, (c) => { c.fillStyle = '#7a1c14'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#d9b265'; c.lineWidth = 5; c.strokeRect(8, 8, 112, 112); c.lineWidth = 2; c.strokeRect(22, 22, 84, 84); }) }), 0, 0.012, -0.2, -Math.PI / 2);
  // door (right back) dark opening
  addBox(g, 1.2, 2.3, 0.12, std([0.01, 0.01, 0.015], 1), 2.7, 1.15, -3.0); addBox(g, 1.4, 0.12, 0.3, std([0.35, 0.2, 0.1]), 2.7, 2.36, -2.98); addBox(g, 0.1, 2.3, 0.3, std([0.35, 0.2, 0.1]), 2.05, 1.15, -2.98); addBox(g, 0.1, 2.3, 0.3, std([0.35, 0.2, 0.1]), 3.35, 1.15, -2.98);
  // frames + shelf
  [[-2.4, 2.0, 0.5, 0.65, '#d7a64c'], [-1.6, 2.0, 0.42, 0.5, '#5aa8c4'], [-0.9, 2.05, 0.5, 0.6, '#c85a6a']].forEach(([x, y, w, h, c]) => { addBox(g, w + 0.08, h + 0.08, 0.05, std([0.25, 0.14, 0.07], 0.5), x, y, -2.95); addPlane(g, w, h, std([1, 1, 1], 0.9, 0, { map: tex(64, 64, (cx) => { cx.fillStyle = '#e9dfc9'; cx.fillRect(0, 0, 64, 64); cx.fillStyle = c; cx.beginPath(); cx.arc(32, 28, 18, 0, 7); cx.fill(); cx.fillStyle = '#233'; cx.fillRect(10, 46, 44, 8); }) }), x, y, -2.91); });
  addBox(g, 1.5, 0.05, 0.3, std([0.35, 0.2, 0.1]), 0.3, 1.75, -2.85); for (let i = 0; i < 6; i++) addBox(g, 0.1, 0.28 + 0.07 * (i % 3), 0.2, std([0.6 * rnd(i) + 0.2, 0.4, 0.5 + 0.3 * rnd(i + 3)], 0.7), -0.3 + i * 0.2, 1.93 + 0.0, -2.85);
  // window left with night
  addBox(g, 0.1, 1.4, 1.0, glow(0.05, 0.08, 0.2), -4.28, 2.0, -1.6); addBox(g, 0.14, 1.5, 0.06, std([0.3, 0.18, 0.1]), -4.26, 2.0, -1.6);
  // pendant lamp
  const lampM = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 0.32, 20, 1, true), std([1.6, 1.2, 0.7], 0.6, 0, { side: THREE.DoubleSide, emissive: new THREE.Color(1.2, 0.8, 0.4), emissiveIntensity: 1.2 })); lampM.position.set(0, 2.55, -0.4); g.add(lampM); addBox(g, 0.02, 0.6, 0.02, std([0.1, 0.1, 0.1]), 0, 2.95, -0.4, false);
  sprite(g, 0, 2.5, -0.4, 1.2, [1.0, 0.7, 0.35], 0.3); g.add(new THREE.HemisphereLight(0xffe6c0, 0x2a1810, 0.2));
  spot(g, V3(0, 2.5, -0.4), V3(0, 0, -0.2), [1.6, 1.15, 0.65], 9, 0.95, true, 0.03);
  const pl = new THREE.PointLight(0xff9a50, 4, 8); pl.position.set(-3, 1.4, -1); g.add(pl);
  addBox(g, 0.6, 0.06, 0.4, std([0.3, 0.2, 0.1]), 3.6, 0.9, -2.5); // side table
  const bt = (() => { const c = new THREE.Group(), gm = std([1.3, 1.0, 0.25]); const b = new THREE.Mesh(cylG, gm); b.scale.set(0.12, 0.035, 0.12); c.add(b); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), gm); sp.scale.set(0.035, 0.07, 0.035); sp.position.set(Math.sin(a) * 0.11, 0.05, Math.cos(a) * 0.11); c.add(sp); } return c; })(); g.add(bt); g.userData.bt = bt; bt.position.set(0.6, 0.05, 0.6);
  S.home.upd = (u, t) => {
    const Pd = idle(1, t), Ps = idle(0.72, t), sw = Math.sin(t * 6) * 0.06;
    Pd.hands = [[-0.28, 1.15 + sw, 0.35], [0.28, 0.95 - sw, 0.3]]; Pd.lean = 0.07; Pd.tilt = 0.08; Pd.yaw = 0; Pd.feet = [[-0.12, 0, 0.12], [0.12, 0, -0.14]];
    Ps.hands = [[-0.25, 0.85, 0.3], [0.25, 0.8 + sw, 0.28]]; Ps.lean = 0.1; Ps.tilt = 0.05;
    DAD.pose(Pd); DAD.place(-1.0, 0, -0.2, 1.15); SON.pose(Ps); SON.place(1.0, 0, -0.2, -1.2);
  };
  S.home.cam = (u) => [V3(1.4 - 0.5 * u / 4.6, 1.5, 6.4 - 0.6 * u / 4.6), V3(0, 1.1, -0.2), 40];
}

// ================= GRADUATION =================
{
  const g = S.grad.g;
  addPlane(g, 30, 40, std([0.2, 0.22, 0.36], 0.25, 0.5), 0, 0, -6, -Math.PI / 2);
  addBox(g, 30, 9, 0.3, std([0.12, 0.15, 0.3], 0.9), 0, 4.5, -17);
  for (let i = -3; i <= 3; i++) addBox(g, 0.8, 1.7, 0.05, glow(0.3, 0.45, 0.95), i * 3.3, 4.8, -16.8);
  addBox(g, 6.4, 1.0, 0.1, std([1, 1, 1], 0.6, 0, { map: txtTex('GRADUATION', '#e8f0ff', '#1d3a8a', 512, 96, 66, '#e8f0ff') }), 0, 7.2, -16.6);
  const chairs = chairRows(g, 12, 10, -3.2, -2.5, 0.72, -1.15, 0.0, [0.3, 0.34, 0.56], 1.0);
  const dadX = 0.4, dadZ = 0.0;
  // aisle: place DAD chair at front on aisle
  g.userData.sign = addBox(g, 0.5, 0.32, 0.03, std([1, 1, 1], 0.5, 0, { map: txtTex('DAD', '#1d4fd8', '#f5f6fa', 256, 160, 90, '#1d4fd8') }), dadX, 0.95, dadZ + 0.02);
  const dc = new THREE.Group(); addBox(dc, 0.48, 0.06, 0.46, std([0.2, 0.22, 0.34], 0.5), dadX, 0.45, dadZ); addBox(dc, 0.48, 0.55, 0.05, std([0.2, 0.22, 0.34], 0.5), dadX, 0.75, dadZ - 0.22); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => addBox(dc, 0.04, 0.42, 0.04, std([0.1, 0.1, 0.12], 0.4, 0.5), dadX + a * 0.2, 0.21, dadZ + b * 0.19)); g.add(dc);
  g.add(new THREE.HemisphereLight(0x5a6aa0, 0x10121c, 0.6));
  spot(g, V3(dadX - 0.3, 11, dadZ - 2), V3(dadX, 0, dadZ + 0.3), [1.4, 1.35, 1.2], 260, 0.24, true, 0.025);
  spot(g, V3(-5, 6, 4), V3(-1, 1, -4), [0.5, 0.6, 1.0], 40, 0.5, false, 0.0);
  const P1 = new THREE.PointLight(0x8aa0ff, 8, 14); P1.position.set(0.4, 2, 4); g.add(P1);
  S.grad.upd = (u, t) => {
    const Pd = idle(1, t); Pd.lean = 0.12; Pd.tilt = 0.25; Pd.hands = [[-0.18, 0.62, 0.15], [0.2, 0.62, 0.15]]; Pd.feet = [[-0.12, 0, 0.08], [0.12, 0, -0.1]];
    const Pg = idle(1.05, t); Pg.hands = [[-0.18, 0.55, 0.08], [0.18, 0.55, 0.08]]; Pg.yaw = 0;
    DAD.pose(Pd); DAD.place(-0.75, 0, 0.7, 1.2); GRAD.pose(Pg); GRAD.place(1.5, 0, 0.7, -1.3);
  };
  S.grad.cam = (u) => [V3(lerp(0.4, 0.5, u / 4), 1.25, lerp(8.2, 6.6, u / 4)), V3(0.4, 1.1, -3), 44];
}

// ================= motion helpers =================
const BOSS = new Fig({ k: 1.05, shirt: [0.7, 0.7, 0.74], pants: [0.6, 0.6, 0.64], sleeve: true, acc: { cap: [0.7, 0.7, 0.74] } });
const ALLF = [DAD, SON, GRAD, BOSS];
const bump = (a, b, x) => Math.sin(Math.PI * rm(a, b, x));
const eOut = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); }, eIn = t => { t = clamp(t); return t * t; };
function walkP(d, k = 1, run = false, o = {}) { // d = distance travelled (m); planted feet
  const S_ = (run ? 0.42 : 0.26) * k, ph = d / (4 * S_), feet = [], hands = [], hy = (run ? 0.78 : 0.82) * k + 0.018 * k * Math.abs(Math.cos(2 * Math.PI * ph));
  for (let i = 0; i < 2; i++) { let u = (ph + i * 0.5) % 1; if (u < 0) u += 1; let z, y = 0; if (u < 0.5) z = S_ - 4 * S_ * u; else { const w = (u - 0.5) * 2; z = -S_ + 2 * S_ * eIO(w); y = (run ? 0.34 : 0.14) * k * Math.sin(Math.PI * w); } feet.push([(i ? 0.09 : -0.09) * k, y, z]); const a = Math.sin(2 * Math.PI * (ph + i * 0.5) + Math.PI); hands.push(run ? [(i ? 0.22 : -0.22) * k, (0.88 - 0.1 * Math.abs(a)) * k, 0.22 * k * a + 0.18 * k] : [(i ? 0.22 : -0.22) * k, 0.62 * k, 0.32 * k * a]); }
  return { hip: [0, hy, 0], lean: run ? 0.3 : 0.07, tilt: run ? -0.2 : -0.04, yaw: 0, feet, hands };
}
function sitP(k = 1, t = 0) { return { hip: [0, 0.5 * k, -0.05], lean: 0.02, tilt: 0, yaw: 0, feet: [[-0.1 * k, 0.0, 0.5 * k], [0.1 * k, 0, 0.48 * k]], hands: [[-0.22 * k, 0.62 * k, 0.25 * k], [0.22 * k, 0.62 * k, 0.25 * k]] }; }
const yawTo = (dx, dz) => Math.atan2(dx, dz);
const FACE = (f, x, z, yaw) => f.place(x, 0, z, yaw);
const tmpB = V3(0, 0, 0);
// ---- snow
const SN = 500, snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SN * 3), 3));
const snowPts = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.05, map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 })); snowPts.frustumCulled = false; scene.add(snowPts); snowPts.visible = false;
function updSnow(cam, t) { const p = snowGeo.attributes.position.array; for (let i = 0; i < SN; i++) { p[i * 3] = cam.x + (rnd(i) - 0.5) * 14 + Math.sin(t * 0.6 + i) * 0.3; p[i * 3 + 1] = ((rnd(i + 5) * 9 - t * (0.6 + rnd(i + 2) * 0.7)) % 9 + 9) % 9 - 0.5; p[i * 3 + 2] = cam.z - 1 - rnd(i + 9) * 14; } snowGeo.attributes.position.needsUpdate = true; }
const windowM = (c = [2.2, 1.7, 0.9]) => glow(...c);
function buildings(g, z, n, x0, dx, seed, col = [0.05, 0.06, 0.12]) { for (let i = 0; i < n; i++) { const h = 3 + rnd(i + seed) * 6, w = 2.2 + rnd(i + seed + 1) * 1.6, x = x0 + i * dx; addBox(g, w, h, 2, std(col), x, h / 2, z, false); for (let y = 1; y < h - 0.5; y += 0.9) for (let xx = -w / 2 + 0.4; xx < w / 2 - 0.2; xx += 0.7) if (rnd(i * 31 + y * 7 + xx * 3 + seed) > 0.45) addBox(g, 0.3, 0.45, 0.04, windowM(), x + xx, y, z + 1.02, false); } }
function lamp(g, x, z, h = 3.2, I = 60) { addBox(g, 0.08, h, 0.08, std([0.06, 0.07, 0.1]), x, h / 2, z, false); addBox(g, 0.5, 0.06, 0.08, std([0.06, 0.07, 0.1]), x + 0.22, h, z, false); addBox(g, 0.22, 0.07, 0.14, glow(3, 2.5, 1.6), x + 0.4, h - 0.05, z, false); spot(g, V3(x + 0.4, h - 0.05, z), V3(x + 0.4, 0, z + 0.2), [1.4, 1.1, 0.7], I, 0.55, false, 0.05); sprite(g, x + 0.4, h - 0.05, z, 1.4, [1.2, 0.9, 0.5], 0.4); }
// ================= SEW =================
{
  const g = S.sew.g;
  addBox(g, 10, 4.2, 0.2, std([0.14, 0.18, 0.34]), 1, 2.1, -1.8, false); addPlane(g, 10, 8, std([0.22, 0.14, 0.09], 0.5, 0, { map: woodTex('rgb(130,85,50)', [3, 3]) }), 1, 0, 1, -Math.PI / 2);
  addBox(g, 1.3, 1.0, 0.05, glow(0.04, 0.07, 0.2), -1.6, 2.4, -1.68); addBox(g, 1.4, 0.06, 0.08, std([0.3, 0.2, 0.1]), -1.6, 2.4, -1.65);
  for (let i = 0; i < 20; i++) addBox(g, 0.03, 0.03, 0.01, glow(2, 2, 2), -2.1 + rnd(i) * 1.0, 1.95 + rnd(i + 2) * 0.9, -1.64, false);
  addBox(g, 1.9, 0.07, 0.8, std([0.5, 0.32, 0.18]), 0.9, 0.9, 1.15); [-0.85, 0.85].forEach(x => [-0.3, 0.3].forEach(z => addBox(g, 0.07, 0.9, 0.07, std([0.4, 0.25, 0.14]), 0.9 + x, 0.45, 1.15 + z)));
  addBox(g, 0.5, 0.06, 0.5, std([0.4, 0.25, 0.14]), 0.9, 0.46, 0.15); [-0.2, 0.2].forEach(x => [-0.2, 0.2].forEach(z => addBox(g, 0.05, 0.46, 0.05, std([0.3, 0.2, 0.1]), 0.9 + x, 0.23, 0.15 + z)));
  const clk = new THREE.Group(); clk.position.set(2.8, 2.6, -1.68); g.add(clk); const cf = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 28), std([1, 0.97, 0.9])); cf.rotation.x = Math.PI / 2; clk.add(cf); const ch1 = new THREE.Mesh(sphG, std([0.05, 0.05, 0.05])); ch1.scale.set(0.02, 0.28, 0.02); const ch2 = ch1.clone(); ch2.scale.set(0.025, 0.2, 0.02); const mh = new THREE.Group(), hh = new THREE.Group(); ch1.position.y = 0.14; ch2.position.y = 0.1; mh.add(ch1); hh.add(ch2); mh.position.z = hh.position.z = 0.05; clk.add(mh, hh);
  // lamp + tie + magnifier
  const lampG = new THREE.Group(); g.add(lampG); const lm = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.28, 18, 1, true), std([1.5, 1.1, 0.6], 0.5, 0, { side: THREE.DoubleSide, emissive: new THREE.Color(1.2, 0.8, 0.4) })); lm.position.set(0.5, 1.75, 1.0); lm.rotation.x = Math.PI; g.add(lm); addBox(g, 0.03, 0.8, 0.03, std([0.1, 0.1, 0.12]), 0.5, 1.35, 1.0, false);
  spot(g, V3(0.5, 1.7, 1.0), V3(0.9, 0.9, 1.0), [1.5, 1.1, 0.6], 6, 0.7, true, 0.05);  sprite(g, 0.5, 1.7, 1.0, 1.4, [1.2, 0.85, 0.45], 0.06); g.add(new THREE.HemisphereLight(0x5060a0, 0x201010, 0.3));
  const tie = (() => { const c = new THREE.Group(), gm = std([1.3, 1.0, 0.25]); const b = new THREE.Mesh(cylG, gm); b.scale.set(0.12, 0.035, 0.12); c.add(b); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4), gm); sp.scale.set(0.035, 0.07, 0.035); sp.position.set(Math.sin(a) * 0.11, 0.05, Math.cos(a) * 0.11); c.add(sp); } return c; })(); tie.position.set(1.35, 0.97, 1.2); g.add(tie);
  const mag = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 10, 28), std([0.3, 0.2, 0.1])); const lens = new THREE.Mesh(new THREE.CircleGeometry(0.19, 24), new THREE.MeshBasicMaterial({ color: 0xaad4ff, transparent: true, opacity: 0.08 })); mag.add(ring, lens); g.add(mag);
  const needle = new THREE.Mesh(cylG, glow(2, 2, 2.3)); g.add(needle);
  S.sew.upd = (u, t) => {
    const P = sitP(1, t); const sw = Math.sin(t * 9); P.hip = [0, 0.52, 0]; P.lean = 0.5; P.tilt = -0.55; P.hands = [[-0.12, 0.98 + 0.02 * sw, 0.7], [0.12, 0.96 - 0.02 * sw, 0.72]]; P.feet = [[-0.1, 0, 0.45], [0.1, 0, 0.5]];
    DAD.pose(P); DAD.place(0.9, 0, 0.2, 0);
    // seated height: raise hip by moving whole fig? use root y offset
    DAD.root.position.y = 0.0;
    mag.position.set(0.84, 1.17, 0.95); mag.rotation.set(0, 0, 0); seg(needle, V3(0.78, 0.99, 1.0), V3(0.98 + 0.03 * sw, 1.0, 1.06), 0.006);
    mh.rotation.z = -u * 3; hh.rotation.z = -u * 0.25;
  };
  S.sew.cam = (u) => { if (u < 1.35) { const a = u / 1.35; return [V3(0.9, 1.3, 3.0 - 0.3 * a), V3(0.9, 1.15, 0.7), lerp(30, 26, a)]; } const b = eIO(rm(1.35, 3.0, u)); return [V3(lerp(1.3, 1.1, b), lerp(1.6, 1.5, b), lerp(3.6, 4.4, b)), V3(0.9, 1.1, 0.6), 40]; };
}
// ================= BAKERY =================
{
  const g = S.bake.g, tile = tex(128, 128, (c) => { c.fillStyle = '#e6d6b2'; c.fillRect(0, 0, 128, 128); c.strokeStyle = 'rgba(100,60,20,.4)'; c.lineWidth = 3; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, 128); c.moveTo(0, i * 32); c.lineTo(128, i * 32); c.stroke(); } }, [7, 3]);
  addBox(g, 9, 3.6, 0.2, std([0.9, 0.85, 0.75], 0.9, 0, { map: tile }), 0, 1.8, -3.1, false); addBox(g, 0.2, 3.6, 8, std([0.8, 0.72, 0.6]), -4.5, 1.8, 0, false); addBox(g, 0.2, 3.6, 8, std([0.8, 0.72, 0.6]), 4.5, 1.8, 0, false);
  addPlane(g, 9, 8, std([0.35, 0.25, 0.2], 0.5, 0, { map: tex(128, 128, (c) => { c.fillStyle = '#3a2a22'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#5a463a'; c.fillRect(0, 0, 64, 64); c.fillRect(64, 64, 64, 64); }, [8, 7]) }), 0, 0, 0, -Math.PI / 2);
  for (let r = 0; r < 3; r++) { addBox(g, 4.2, 0.06, 0.45, std([0.5, 0.34, 0.2]), -1.4, 1.0 + r * 0.7, -2.8); for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(sphG, std([0.85 - 0.1 * rnd(i + r), 0.55 - 0.1 * rnd(i), 0.25])); l.scale.set(0.17, 0.1, 0.12); l.position.set(-3.3 + i * 0.42, 1.12 + r * 0.7, -2.8); l.castShadow = true; g.add(l); } }
  addBox(g, 2.0, 2.3, 1.0, std([0.16, 0.16, 0.2]), 3.2, 1.15, -2.4); addBox(g, 1.3, 0.8, 0.05, glow(2.6, 1.1, 0.3), 3.2, 1.2, -1.88, false); sprite(g, 3.2, 1.2, -1.7, 3.5, [1.2, 0.5, 0.15], 0.5); const ov = new THREE.PointLight(0xff8a30, 3, 9); ov.position.set(3.0, 1.2, -1.2); g.add(ov);
  addBox(g, 2.4, 0.1, 0.9, std([0.55, 0.55, 0.6]), -0.8, 0.95, -1.4); [-1.1, 1.1].forEach(x => addBox(g, 0.08, 0.95, 0.8, std([0.4, 0.4, 0.45]), -0.8 + x, 0.47, -1.4));
  const ck = new THREE.Group(); ck.position.set(-2.2, 3.1, -2.98); g.add(ck); const cf = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 28), std([1, 0.97, 0.9])); cf.rotation.x = Math.PI / 2; ck.add(cf); const m1 = new THREE.Mesh(sphG, std([0.05, 0.05, 0.05])); m1.scale.set(0.025, 0.36, 0.02); m1.position.y = 0.18; const m2 = m1.clone(); m2.scale.set(0.03, 0.24, 0.02); m2.position.y = 0.12; const bmH = new THREE.Group(), bhH = new THREE.Group(); bmH.add(m1); bhH.add(m2); bmH.position.z = bhH.position.z = 0.07; ck.add(bmH, bhH);
  addBox(g, 1.1, 0.9, 0.06, std([0.55, 0.38, 0.2]), -0.4, 2.2, -2.98); const fly = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.65), std([1, 1, 1], 0.8, 0, { map: tex(128, 160, (c) => { c.fillStyle = '#f6f2e8'; c.fillRect(0, 0, 128, 160); c.fillStyle = '#6a2f2f'; c.font = '700 22px "Barlow Condensed"'; c.textAlign = 'center'; c.fillText('SCHOOL', 64, 34); c.fillText('PLAY', 64, 60); c.fillStyle = '#c0392b'; c.font = '700 50px "Barlow Condensed"'; c.fillText('7 PM', 64, 118); }), side: THREE.DoubleSide })); fly.position.set(-0.4, 2.2, -2.93); g.add(fly);
  addBox(g, 0.9, 2.2, 0.1, std([0.03, 0.03, 0.05]), -4.4, 1.1, 0.0); addBox(g, 0.7, 0.18, 0.04, glow(0.2, 1.4, 0.5), -4.3, 2.4, 0.0);
  g.add(new THREE.HemisphereLight(0xffe0b0, 0x2a1810, 0.45)); spot(g, V3(0, 3.5, 1), V3(-0.5, 0, -0.5), [1.5, 1.3, 1.0], 22, 0.9, true, 0.0);
  const tray = new THREE.Group(); addBox(tray, 0.7, 0.04, 0.45, std([0.6, 0.6, 0.65]), 0, 0, 0); for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(sphG, std([0.9, 0.58, 0.25])); l.scale.set(0.12, 0.08, 0.09); l.position.set(-0.24 + i * 0.16, 0.08, 0); tray.add(l); } g.add(tray);
  S.bake.upd = (u, t) => {
    // dad walks right with tray, stops at flyer (u 1.4), drops tray (u 2.0), runs left to exit (u 2.5+)
    let x, yaw, P, d;
    if (u < 1.4) { x = lerp(1.8, -0.4, u / 1.4); d = (1.8 - x); yaw = -Math.PI / 2; P = walkP(d, 1); P.hands = [[-0.2, 0.95, 0.4], [0.2, 0.95, 0.4]]; tray.position.set(x, 0.98, 0.4).add(V3(0, 0, 0)); tray.position.set(x - 0.42, 0.95, 0.0); tray.rotation.set(0, 0, 0); }
    else if (u < 2.5) { x = -0.4; yaw = -Math.PI * 0.8; P = idle(1, t); const w = rm(1.4, 1.9, u); P.tilt = 0.2 * w; P.hands = [[-0.2, 0.95 - 0.35 * eIn(rm(1.9, 2.2, u)), 0.4], [0.2, 0.95 - 0.35 * eIn(rm(1.9, 2.2, u)), 0.4]]; const fall = rm(1.9, 2.45, u); tray.position.set(-0.8, lerp(0.95, 0.03, eIn(fall)), 0.0 + 0.0); tray.rotation.set(0, 0, fall * 0.6); }
    else { const r = rm(2.5, 3.6, u); x = lerp(-0.4, -4.2, eIO(r)); P = walkP((x === -0.4 ? 0 : -0.4 - x) * 1.0, 1, true); yaw = -Math.PI / 2 * 0 + (-Math.PI / 2) * -1 * 0 + Math.PI / 2 * 0 + (-Math.PI / 2) * -1; yaw = Math.PI / 2 * -1 * -1; yaw = -Math.PI / 2 * -1; yaw = Math.PI / 2; yaw = -Math.PI / 2; tray.position.set(-0.8, 0.03, 0); tray.rotation.set(0, 0, 0.6); }
    // moving left means facing -x => yaw = -PI/2 ; earlier walk right was facing... swap: facing +x is yaw +PI/2
    const face = u < 1.4 ? -Math.PI / 2 : u < 2.5 ? -Math.PI * 0.55 : -Math.PI / 2;
    DAD.pose(P); DAD.place(x, 0, 0.3, face);
    const Pb = idle(1.05, t); Pb.hands = [[-0.12, 0.95, 0.2], [0.12, 0.95, 0.2]]; if (u > 2.1) { Pb.hands = [[0.0, 0.95, 0.3], [-0.2 + 0.08 * Math.sin(t * 9), 1.1, 0.3]]; } BOSS.pose(Pb); BOSS.place(1.9, 0, -0.6, Math.PI / 2 + 0.5);
    bmH.rotation.z = -u * 3.5; bhH.rotation.z = -u * 0.3;
  };
  S.bake.cam = (u) => [V3(lerp(0.2, -0.2, u / 3.6), 1.55, 5.3), V3(-0.3, 1.1, 0), 42];
}
// ================= RUN (snow street + school window) =================
{
  const g = S.run.g;
  addPlane(g, 60, 14, std([0.1, 0.12, 0.2], 0.3), 4, -0.01, -1, -Math.PI / 2); addPlane(g, 60, 3, std([0.16, 0.18, 0.28]), 4, 0.0, -2.2, -Math.PI / 2); addPlane(g, 60, 12, std([0.24, 0.28, 0.4]), 4, -0.02, 6, -Math.PI / 2);
  buildings(g, -8, 14, -12, 3.5, 3); buildings(g, -6.2, 14, -11, 3.6, 11, [0.07, 0.08, 0.16]);
  // school facade
  { const bm = std([0.3, 0.15, 0.13]); addBox(g, 2.25, 4.2, 0.3, bm, 3.825, 2.1, -3.4); addBox(g, 2.65, 4.2, 0.3, bm, 8.375, 2.1, -3.4); addBox(g, 2.1, 1.15, 0.3, bm, 6.0, 0.575, -3.4); addBox(g, 2.1, 1.35, 0.3, bm, 6.0, 3.525, -3.4); } addPlane(g, 2.1, 1.7, new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.12, depthWrite: false }), 6.0, 2.0, -3.17); addBox(g, 14, 8, 0.1, std([0.03, 0.03, 0.05]), 6.0, 3.0, -6.6, false); addBox(g, 0.1, 8, 3.4, std([0.03, 0.03, 0.05]), 3.6, 3.0, -4.9, false); addBox(g, 0.1, 8, 3.4, std([0.03, 0.03, 0.05]), 8.4, 3.0, -4.9, false); addBox(g, 3.8, 0.45, 3.6, std([0.42, 0.3, 0.2], 0.5, 0, { map: woodTex('rgb(150,105,70)', [2, 1]) }), 6.0, 0.28, -4.8);
  const cur = tex(256, 256, (c, w, h) => { c.fillStyle = '#6a1020'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { const gr = c.createLinearGradient(i * 16, 0, i * 16 + 16, 0); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(0.5, 'rgba(255,120,130,.16)'); gr.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = gr; c.fillRect(i * 16, 0, 16, h); } }, [2, 1]);
  addBox(g, 1.5, 2.7, 0.15, std([1, 1, 1], 0.9, 0, { map: cur }), 4.6, 1.6, -5.9, false); addBox(g, 1.5, 2.7, 0.15, std([1, 1, 1], 0.9, 0, { map: cur }), 7.4, 1.6, -5.9, false); addBox(g, 4.6, 0.5, 0.15, std([0.6, 0.08, 0.14]), 6.0, 3.3, -5.9, false);
  spot(g, V3(6.0, 3.4, -3.4), V3(6.1, 0.5, -4.5), [1.6, 1.4, 1.1], 38, 0.45, false, 0.06); spot(g, V3(6.0, 3.4, -3.4), V3(6.1, 0.5, -4.5), [1.6, 1.4, 1.1], 14, 0.45, false, 0); sprite(g, 6.1, 1.0, -4.2, 3.0, [1.3, 1.1, 0.8], 0.2); addBox(g, 0.06, 1.8, 0.1, std([0.2, 0.12, 0.08]), 6.0, 2.0, -3.1); addBox(g, 2.2, 0.06, 0.1, std([0.2, 0.12, 0.08]), 6.0, 2.0, -3.1);
  addBox(g, 2.3, 0.1, 0.4, std([0.6, 0.6, 0.65]), 6.0, 1.1, -3.1); sprite(g, 6.0, 1.6, -2.6, 4.0, [1.0, 0.75, 0.4], 0.15);
  addBox(g, 0.62, 0.8, 0.03, std([1, 1, 1], 0.7, 0, { map: tex(128, 160, (c) => { c.fillStyle = '#f2f2ec'; c.fillRect(0, 0, 128, 160); c.fillStyle = '#c52b2b'; c.font = '700 34px "Barlow Condensed"'; c.textAlign = 'center'; c.fillText('DOORS', 64, 36); c.fillText('CLOSED', 64, 72); c.strokeStyle = '#c52b2b'; c.lineWidth = 8; c.beginPath(); c.arc(64, 120, 28, 0, 7); c.moveTo(44, 140); c.lineTo(84, 100); c.stroke(); }) }), 4.3, 1.5, -3.1);
  [-1, 2.2, 10].forEach(x => lamp(g, x, -2.0)); [-3, 12].forEach(x => lamp(g, x, -2.0, 3.2, 50));
  g.add(new THREE.HemisphereLight(0x405080, 0x101018, 0.5)); const mn = new THREE.DirectionalLight(0x6a7ab0, 0.8); mn.position.set(-5, 8, 6); g.add(mn);
  S.run.snow = true; { const f = new THREE.PointLight(0xfff0d0, 6, 9); f.position.set(5.6, 1.6, 0.8); g.add(f); }
  S.run.upd = (u, t) => {
    const arrive = 2.1, x = u < arrive ? lerp(-3, 4.5, u / arrive) : 4.5;
    let P, yaw = Math.PI / 2;
    if (u < arrive) { P = walkP((x + 3), 1, true); }
    else { const w = rm(arrive, arrive + 0.4, u); P = idle(1, t); P.lean = 0.2; P.hands = [[-0.2, lerp(0.7, 1.45, w), 0.4], [0.2, lerp(0.7, 1.4, w), 0.4]]; if (u > arrive + 0.8) { const pump = Math.sin((u - arrive) * 11); P.hands = [[-0.2, 1.5 + 0.2 * pump, 0.3], [0.2, 1.5 - 0.2 * pump, 0.3]]; P.hip[1] += 0.05 * Math.abs(pump); } yaw = Math.PI / 2 + (Math.PI / 2 * 0.6 + 0.5) * eIO(w) * 1.0; yaw = lerp(Math.PI / 2, Math.PI, eIO(w)); }
    DAD.pose(P); DAD.place(x, 0, -2.4 + 0.0, yaw);
    const Ps = idle(0.72, t), pm = Math.sin(t * 8); Ps.hands = [[-0.22, 1.0 + 0.2 * pm, 0.25], [0.22, 1.0 - 0.2 * pm, 0.25]]; SON.setCrown(true); SON.pose(Ps); SON.place(6.1, 0.5, -4.3, 0);
  };
  S.run.cam = (u) => { const a = eIO(rm(2.0, 2.9, u)); const fx = u < 2.1 ? lerp(-3, 4.5, u / 2.1) : 4.5; return [V3(lerp(fx - 2.2, 6.6, a), lerp(1.5, 1.6, a), lerp(3.4, 1.9, a)), V3(lerp(fx + 0.8, 5.9, a), lerp(1.0, 1.5, a), -3.2), lerp(44, 40, a)]; };
}
// ================= MONTAGE =================
{
  const g = S.mont.g, A = new THREE.Group(), B = new THREE.Group(), C = new THREE.Group(); g.add(A, B, C);
  // A: fence at a snowy pitch
  addPlane(A, 40, 30, std([0.8, 0.85, 0.95]), 0, -0.02, -8, -Math.PI / 2); buildings(A, -14, 8, -12, 4, 21); addBox(A, 10, 3, 0.1, std([0.5, 0.55, 0.65]), 0, 1.5, -12, false);
  const fenceT = tex(128, 128, (c) => { c.strokeStyle = 'rgba(220,230,255,.95)'; c.lineWidth = 3; for (let i = -2; i < 6; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32 + 128, 128); c.moveTo(i * 32 + 128, 0); c.lineTo(i * 32, 128); c.stroke(); } }, [10, 3]);
  addPlane(A, 10, 3, new THREE.MeshBasicMaterial({ map: fenceT, transparent: true }), 0, 1.5, -1.0); [-5, 5].forEach(x => addBox(A, 0.1, 3.1, 0.1, std([0.4, 0.45, 0.55]), x, 1.55, -1.0)); addBox(A, 10, 0.1, 0.1, std([0.4, 0.45, 0.55]), 0, 3.0, -1.0);
  addBox(A, 0.1, 1.2, 0.1, std([1, 1, 1]), -3, 0.6, -9); addBox(A, 0.1, 1.2, 0.1, std([1, 1, 1]), 3, 0.6, -9); const ball = new THREE.Mesh(sphG, std([1, 1, 1])); ball.scale.setScalar(0.12); A.add(ball);
  const kids = []; for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(sphG, std([[0.7, 0.2, 0.2], [0.2, 0.4, 0.8]][i % 2])); f.scale.set(0.2, 0.4, 0.2); A.add(f); kids.push(f); const hd = new THREE.Mesh(sphG, std([0.85, 0.75, 0.68])); hd.scale.setScalar(0.12); f.userData.h = hd; A.add(hd); }
  A.add(new THREE.HemisphereLight(0xaab8e8, 0x303850, 0.7)); spot(A, V3(-3, 9, 1), V3(0, 0, -6), [1.2, 1.2, 1.4], 400, 0.7, false, 0);
  // B: lit window with cake
  addBox(B, 9, 5, 0.3, std([0.3, 0.14, 0.12]), 0, 2.5, -2.4); addBox(B, 2.8, 2.0, 0.14, std([0.2, 0.12, 0.08]), -0.2, 1.8, -2.2); addPlane(B, 2.5, 1.7, new THREE.MeshBasicMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.12, depthWrite: false }), -0.2, 1.8, -2.12); addBox(B, 3.2, 2.2, 0.1, glow(1.5, 1.05, 0.55), -0.2, 1.8, -3.4, false); addBox(B, 0.06, 1.8, 0.1, std([0.2, 0.12, 0.08]), -0.2, 1.8, -2.05); addBox(B, 2.6, 0.06, 0.1, std([0.2, 0.12, 0.08]), -0.2, 1.8, -2.05);
  addBox(B, 1.2, 0.5, 0.5, std([0.45, 0.3, 0.2]), -0.2, 1.05, -2.5); const cake = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.2, 20), std([1.1, 0.5, 0.6])); cake.position.set(-0.2, 1.4, -2.5); B.add(cake); const fl = new THREE.Mesh(sphG, glow(4, 2.5, 0.6)); fl.scale.set(0.03, 0.06, 0.03); fl.position.set(-0.2, 1.58, -2.5); B.add(fl); sprite(B, -0.2, 1.6, -2.4, 1.3, [1.2, 0.8, 0.3], 0.5);
  { const f = new THREE.PointLight(0xfff0d0, 5, 8); f.position.set(-0.2, 1.8, -0.8); B.add(f); } addPlane(B, 14, 8, std([0.12, 0.13, 0.2]), 0, -0.02, 0, -Math.PI / 2); B.add(new THREE.HemisphereLight(0x8090c0, 0x201820, 0.9)); spot(B, V3(0, 3, 3.5), V3(1.6, 0, 0.6), [0.9, 0.9, 1.0], 40, 0.7, true, 0); sprite(B, -0.2, 1.8, -2.0, 6, [1.0, 0.75, 0.4], 0.35);
  // C: bench under lamp
  addPlane(C, 20, 14, std([0.1, 0.12, 0.2]), 0, -0.02, 0, -Math.PI / 2); buildings(C, -6, 8, -10, 4, 31); lamp(C, -2.2, -0.6, 3.6, 120); spot(C, V3(0.6, 4, 3), V3(0.3, 0.5, 0.3), [1.0, 1.0, 1.3], 60, 0.5, false, 0); addBox(C, 2.0, 0.08, 0.5, std([0.4, 0.26, 0.14]), 0.2, 0.5, 0); addBox(C, 2.0, 0.5, 0.06, std([0.4, 0.26, 0.14]), 0.2, 0.85, -0.22); [-0.8, 0.8].forEach(x => addBox(C, 0.07, 0.5, 0.4, std([0.15, 0.15, 0.18]), 0.2 + x, 0.25, 0)); C.add(new THREE.HemisphereLight(0x8090c0, 0x201820, 0.9));
  const gift = new THREE.Group(); addBox(gift, 0.3, 0.26, 0.26, std([1.1, 0.2, 0.2]), 0, 0, 0); addBox(gift, 0.04, 0.28, 0.28, std([1.3, 1.0, 0.3]), 0, 0, 0); g.add(gift);
  S.mont.snow = true;
  S.mont.upd = (u, t) => {
    const sg = u < 1.15 ? 0 : u < 2.3 ? 1 : 2; A.visible = sg === 0; B.visible = sg === 1; C.visible = sg === 2; gift.visible = false;
    if (sg === 0) { const w = rm(0.5, 0.95, u); ball.position.set(lerp(-1.5, 2.9, w), 0.3 + 1.1 * Math.sin(Math.PI * w), -8); kids.forEach((f, i) => { const x = -3 + i * 1.5 + 0.6 * Math.sin(t * 2 + i), z = -7 - (i % 2) * 1.5; f.position.set(x, 0.45, z); f.userData.h.position.set(x, 0.95, z); });
      const P = idle(1, t), cheer = rm(0.65, 0.95, u); P.lean = 0.06; P.hands = [[-0.28, lerp(1.3, 2.0 + 0.1 * Math.sin(t * 12), cheer), 0.3], [0.28, lerp(1.25, 2.0 - 0.1 * Math.sin(t * 12), cheer), 0.3]]; P.hip[1] += 0.06 * Math.abs(Math.sin(t * 8)) * cheer; DAD.pose(P); DAD.place(0.3, 0, 0.0, Math.PI); }
    else if (sg === 1) { const P = idle(1, t); P.hands = [[-0.2, 0.75, 0.4], [0.2, 0.72, 0.4]]; DAD.pose(P); DAD.place(1.6, 0, 0.6, Math.PI * 0.85); gift.visible = true; gift.position.set(1.45, 0.78, 0.95); gift.rotation.y = 0.4; const Ps = idle(0.72, t); Ps.hands = [[-0.22, 0.85 + 0.2 * Math.abs(Math.sin(t * 6)), 0.2], [0.22, 0.85, 0.2]]; SON.setCrown(true); SON.pose(Ps); SON.place(-0.7, 0.55, -2.85, 0); fl.visible = (u - 1.15) < 1.2; }
    else { const P = sitP(1, t); const uc = u - 2.3; P.hip = [0, 0.5, 0]; P.lean = 0.35; P.tilt = lerp(-0.4, 0.1, bump(0.5, 1.1, uc)); P.hands = [[-0.18, 0.62, 0.45], [0.18, 0.6, 0.48]]; P.feet = [[-0.1, 0, 0.45], [0.1, 0, 0.5]]; DAD.pose(P); DAD.place(0.3, 0, 0.35 + 0.0, Math.PI); DAD.root.position.y = 0.0; gift.visible = true; gift.position.set(0.3 + 0.0, 0.7, 0.9); gift.position.set(0.28, 0.78, 0.68 + 0.0); gift.position.z = 0.35 - 0.62; }
  };

  S.mont.cam = (u) => u < 1.15 ? [V3(0.2, 1.5, 4.8), V3(0.1, 1.5, -2), 40] : u < 2.3 ? [V3(0.6 + 0.2 * (u - 1.15), 1.5, 5.6), V3(0.2, 1.5, -1), 40] : [V3(1.0, 1.1, 3.6), V3(0.2, 0.9, 0), 40];
}
// ================= TRAIN =================
{
  const g = S.train.g;
  addPlane(g, 50, 12, std([0.16, 0.18, 0.26], 0.3), 6, 0.0, 0, -Math.PI / 2); addBox(g, 50, 0.15, 3, std([0.5, 0.45, 0.2]), 6, 0.03, -2.2, false); addPlane(g, 50, 6, std([0.07, 0.08, 0.12]), 6, -0.3, -4.2, -Math.PI / 2);
  buildings(g, -12, 12, -10, 4, 41); addBox(g, 40, 0.3, 3, std([0.08, 0.1, 0.18]), 6, 4.2, 0.5); [-4, 0, 4, 8, 12].forEach(x => { addBox(g, 0.2, 4.2, 0.2, std([0.1, 0.12, 0.2]), x, 2.1, 0.2); addBox(g, 0.3, 0.1, 0.3, glow(3, 2.6, 1.6), x, 4.0, 0.2, false); spot(g, V3(x, 4.0, 0.2), V3(x, 0, 0.2), [1.2, 1.0, 0.7], 55, 0.6, false, 0.04); });
  addBox(g, 1.3, 0.6, 0.06, std([1, 1, 1], 0.5, 0, { map: txtTex('LAST TRAIN 23:40', '#ffd24a', '#10131c', 256, 80, 34, '#ffd24a') }), 4.4, 3.3, 0.1);
  const train = new THREE.Group(); g.add(train); for (let i = 0; i < 4; i++) { const cx = i * 4.4; addBox(train, 4.2, 2.1, 2.2, std([0.55, 0.12, 0.14]), cx, 1.5, -4, false); addBox(train, 4.2, 0.12, 2.22, std([1.2, 0.9, 0.3]), cx, 1.0, -4, false); for (let w = 0; w < 4; w++) addBox(train, 0.7, 0.7, 0.05, glow(2, 1.5, 0.9), cx - 1.4 + w * 0.95, 1.7, -2.88, false); }
  const tl = new THREE.Mesh(sphG, glow(4, 0.3, 0.2)); tl.scale.setScalar(0.12); g.add(tl); g.add(new THREE.HemisphereLight(0x405080, 0x101018, 0.5)); S.train.snow = true;
  S.train.upd = (u, t) => {
    const dep = Math.max(0, u - 0.9), tx = 0 + 1.2 * dep * dep * 2.5; train.position.x = -4 + tx; tl.position.set(-4 + tx + 3 * 4.4 + 2.1, 1.0, -2.8);
    let P, x, yaw = Math.PI / 2;
    if (u < 1.6) { x = lerp(-3.5, 3.4, u / 1.6); P = walkP(x + 3.5, 1, true); }
    else if (u < 2.9) { x = 3.4; P = idle(1, t); const b = bump(2.0, 2.9, u); P.lean = lerp(0.2, 0.9, eIO(rm(1.6, 2.1, u))) * (1 - 0.0); P.tilt = 0.1; P.hip[1] = lerp(0.82, 0.68, eIO(rm(1.7, 2.2, u))); P.hands = [[-0.1, 0.52, 0.2], [0.1, 0.5, 0.2]]; P.feet = [[-0.1, 0, 0.12], [0.1, 0, -0.12]]; if (u < 2.0) { P.hands = [[-0.1, 1.2, 0.5], [0.1, 1.15, 0.55]]; P.lean = 0.2; } }
    else { const r = rm(2.9, 3.2, u); x = 3.4 + 4 * (u - 2.9); P = walkP(x - 3.4, 1, true); }
    DAD.pose(P); DAD.place(x, 0, -1.2, yaw);
  };
  S.train.cam = (u) => { const cx = u < 1.6 ? lerp(-2.5, 4.4, u / 1.6) : u < 2.9 ? 4.4 : 4.4 + 4 * (u - 2.9); return [V3(cx - 0.4, 1.5, 5.6), V3(cx + 0.2, 1.1, -1.2), 42]; };
}
// ================= GRADUATION HALL (shared builder for GRAD + PHOTO scenes) =================
function gradHall(g, p) {
  addPlane(g, 30, 40, std([0.2, 0.22, 0.36], 0.25), 0, 0, -6, -Math.PI / 2); addBox(g, 30, 9, 0.3, std([0.12, 0.15, 0.3]), 0, 4.5, -17, false);
  for (let i = -3; i <= 3; i++) addBox(g, 0.8, 1.7, 0.05, glow(0.3, 0.45, 0.95), i * 3.3, 4.8, -16.8, false);
  addBox(g, 6.4, 1.0, 0.1, std([1, 1, 1], 0.6, 0, { map: txtTex('GRADUATION', '#e8f0ff', '#1d3a8a', 512, 96, 66, '#e8f0ff') }), 0, 7.2, -16.6, false);
  chairRows(g, 12, 10, -3.2, -2.5, 0.72, -1.15, 0.0, [0.3, 0.34, 0.56], 1.0);
  const dc = new THREE.Group(); const cc = std([0.3, 0.32, 0.5]); addBox(dc, 0.48, 0.06, 0.46, cc, 0.4, 0.45, 0); addBox(dc, 0.48, 0.55, 0.05, cc, 0.4, 0.75, -0.22); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => addBox(dc, 0.04, 0.42, 0.04, std([0.1, 0.1, 0.12]), 0.4 + a * 0.2, 0.21, b * 0.19)); g.add(dc);
  g.userData.sign = addBox(g, 0.5, 0.32, 0.03, std([1, 1, 1], 0.5, 0, { map: txtTex('DAD', '#1d4fd8', '#f5f6fa', 256, 160, 90, '#1d4fd8') }), 0.4, 0.95, 0.06);
  g.add(new THREE.HemisphereLight(0x5a6aa0, 0x10121c, 0.6)); spot(g, V3(0.1, 11, -2), V3(0.4, 0, 0.3), [1.4, 1.35, 1.2], 260, 0.26, true, 0.025); const P1 = new THREE.PointLight(0x8aa0ff, 8, 14); P1.position.set(0.4, 2, 4); g.add(P1);
}
{
  const g = S.grad.g;
  // remove the earlier static build: hide children and rebuild cleanly
  while (g.children.length) g.remove(g.children[0]);
  gradHall(g); const flyer = addBox(g, 0.28, 0.01, 0.2, std([1, 1, 1], 0.7, 0, { map: txtTex('7 PM', '#c0392b', '#f6f2e8', 128, 96, 44) }), 0, 5, 0, false); flyer.visible = false;
  S.grad.upd = (u, t) => {
    const arr = 1.7, x = u < arr ? lerp(-3.0, -0.35, eIO(u / arr)) : -0.35; let P, yaw = Math.PI / 2;
    if (u < arr) { P = walkP(((x + 3.0)) * 1.0, 1, false, {}); P.lean = 0.12; P.tilt = -0.3; P.hands[0][2] *= 0.5; P.hands[1][2] *= 0.5; }
    else { const kn = eIO(rm(2.0, 2.8, u)); P = idle(1, t); P.lean = lerp(0.12, 0.45, kn); P.tilt = -0.4; P.hip[1] = lerp(0.82, 0.62, kn); P.feet = [[-0.1, 0, 0.18], [0.1, 0, -0.1]]; P.hands = [[-0.2, lerp(0.55, 0.6, kn), 0.25], [0.2, lerp(0.5, 0.58, kn), 0.25]]; }
    DAD.pose(P); DAD.place(x, 0, 0.3, yaw);
    const dr = rm(1.9, 2.6, u); flyer.visible = u > 1.9; flyer.position.set(-0.2, lerp(0.6, 0.02, eIn(dr)), 0.55); flyer.rotation.set(0, 0.4, 0.3 * dr);
  };
  S.grad.cam = (u) => [V3(lerp(0.4, 0.6, u / 4), 1.25, lerp(7.2, 5.6, u / 4)), V3(0.3, 1.0, -2), 42];
}
// ================= PHOTO + HUG =================
{
  const g = S.photo.g; gradHall(g); const cap = addBox(g, 0.34, 0.04, 0.34, std([0.04, 0.06, 0.16]), -0.4, 0.03, 0.7, false); const fl2 = addBox(g, 0.28, 0.01, 0.2, std([1, 1, 1], 0.7, 0, { map: txtTex('7 PM', '#c0392b', '#f6f2e8', 128, 96, 44) }), -0.2, 0.02, 0.55, false); fl2.rotation.y = 0.4; cap.visible = false;
  const art = tex(1024, 800, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a1830'); gr.addColorStop(1, '#6b3d3a'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#4a0f1a'; c.fillRect(0, 0, 170, h); c.fillRect(w - 170, 0, 170, h); for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(255,240,200,.18)'; c.beginPath(); c.moveTo(260 + i * 160, 0); c.lineTo(200 + i * 160 + 60, h * 0.8); c.lineTo(340 + i * 160 + 60, h * 0.8); c.closePath(); c.fill(); } c.fillStyle = '#6b4a2e'; c.fillRect(0, h * 0.78, w, h * 0.22); c.fillStyle = '#5a3c88'; c.fillRect(430, h * 0.5, 28, h * 0.28); c.beginPath(); c.arc(444, h * 0.44, 28, 0, 7); c.fill(); c.fillStyle = '#d9a63c'; c.fillRect(436, h * 0.56, 18, 10); for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(10,10,20,.9)'; c.beginPath(); c.arc(rnd(i) * w, h * 0.64 + rnd(i + 5) * h * 0.12, 22, 0, 7); c.fill(); } c.fillStyle = '#10141f'; c.fillRect(w - 330, 80, 150, 190); c.fillStyle = '#ffd98a'; c.fillRect(w - 320, 90, 130, 170); c.fillStyle = '#e8c9a8'; c.beginPath(); c.arc(w - 255, 150, 17, 0, 7); c.fill(); c.fillStyle = '#c9892b'; c.fillRect(w - 272, 133, 34, 10); c.fillStyle = '#c9892b'; c.fillRect(w - 268, 170, 26, 64); c.strokeStyle = '#2f7bff'; c.lineWidth = 12; c.beginPath(); c.arc(w - 255, 165, 105, 0, 7); c.stroke(); c.fillStyle = '#2f7bff'; c.font = '700 80px "Barlow Condensed"'; c.textAlign = 'center'; c.fillText('DAD!', w - 255, 40); });
  const polar = new THREE.Group(); addBox(polar, 1.5, 1.75, 0.03, std([1.0, 0.98, 0.94], 0.8), 0, 0, 0, false); const ph = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 1.05), new THREE.MeshBasicMaterial({ map: art })); ph.position.set(0, 0.2, 0.02); polar.add(ph); const cap2 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.2), new THREE.MeshBasicMaterial({ map: txtTex('school play \u2665 7 PM', '#4a5a7a', '#f1ede4', 512, 90, 40) })); cap2.position.set(0, -0.62, 0.02); polar.add(cap2); polar.position.set(0.4, 1.2, 4.2); g.add(polar); polar.visible = false;
  S.photo.upd = (u, t) => {
    polar.visible = u >= 1.5 && u < 4.3; cap.visible = u < 4.3 || true; fl2.visible = true;
    const Pd = idle(1, t), Pg = idle(1.05, t);
    if (u < 1.6) { const kn = 1; Pd.hip[1] = 0.55; Pd.lean = 0.45; Pd.tilt = -0.4; Pd.feet = [[-0.1, 0, 0.2], [0.1, 0, -0.1]]; Pd.hands = [[-0.2, 0.6, 0.25], [0.2, 0.58, 0.25]]; const gx = lerp(3.4, 1.55, eIO(u / 1.4)); const PG = u < 1.4 ? walkP((3.4 - gx), 1.05) : idle(1.05, t); PG.hands = [[-0.2, 0.62, 0.3], [0.2, 0.9, 0.35]]; DAD.pose(Pd); DAD.place(-0.35, 0, 0.3, Math.PI / 2); GRAD.pose(PG); GRAD.place(gx, 0, 0.3, -Math.PI / 2); }
    else if (u < 4.3) { Pd.hip[1] = 0.6; Pd.lean = 0.35; DAD.pose(Pd); DAD.place(-0.35, 0, 0.3, Math.PI / 2); Pg.hands = [[-0.2, 0.62, 0.3], [0.2, 0.9, 0.35]]; GRAD.pose(Pg); GRAD.place(1.55, 0, 0.3, -Math.PI / 2); polar.position.set(lerp(1.0, 0.4, eIO(rm(1.5, 2.2, u))), 1.2, 4.2); }
    else { const h = eIO(rm(4.3, 5.1, u)); const dx = -0.35 + 0.55 * h, gx = 1.55 - 0.65 * h; Pd.hip[1] = lerp(0.6, 0.82, h); Pd.lean = 0.08 * h; Pd.hands = [[-0.3, lerp(0.6, 1.05, h), lerp(0.25, 0.35, h)], [0.3, lerp(0.6, 1.0, h), lerp(0.25, 0.35, h)]]; Pg.lean = 0.08 * h; Pg.hands = [[-0.3, lerp(0.9, 1.1, h), 0.35], [0.3, lerp(0.9, 1.05, h), 0.35]]; DAD.pose(Pd); DAD.place(dx, 0, 0.3, Math.PI / 2); GRAD.pose(Pg); GRAD.place(gx, 0, 0.3, -Math.PI / 2); }
  };
  S.photo.cam = (u) => { if (u < 1.5) return [V3(0.6, 1.2, 5.0), V3(0.7, 1.0, 0), 42]; if (u < 3.0) { const a = eIO(rm(1.5, 2.6, u)); return [V3(0.4, 1.15, 6.0), V3(0.4, 1.15, 4.2), lerp(50, 44, a)]; } if (u < 4.3) { const a = eIO(rm(3.0, 3.9, u)); return [V3(lerp(0.4, 0.735, a), lerp(1.2, 1.71, a), 5.0), V3(lerp(0.4, 0.735, a), lerp(1.2, 1.71, a), 4.2), lerp(44, 30, a)]; } const a = eIO(rm(4.3, 6, u)); return [V3(0.2, 1.2, lerp(5.8, 4.2, a)), V3(0.3, 1.0, 0.3), lerp(42, 34, a)]; };
}

// ================= hall + home: full animation =================
{
  const g = S.hall.g, sign = g.userData.sign, sx = g.userData.dadX, sz = g.userData.dadZ, HZ = -4.8;
  S.hall.upd = (u, t) => {
    const k = 0.72, P = idle(k, t), bow = Math.sin(t * 6.5) * 0.5 + 0.5, sad = eIO(rm(2.3, 3.2, u));
    P.lean = 0.02; P.tilt = lerp(0.1, -0.2, sad); P.hands = [[-0.25, lerp(1.0, 0.55, sad), 0.12], [0.3 + 0.03 * Math.sin(t * 5) * (1 - sad), lerp(1.5, 0.55, sad), lerp(0.1, 0.08, sad)]];
    SON.setCrown(true); SON.pose(P); SON.place(0, 0, HZ, 0);
    const vi = g.userData.violin; vi.visible = false; 
    const f = rm(3.5, 4.4, u); sign.position.set(sx - 0.4 * eIO(f), lerp(0.95, 0.04, eIn(f)), sz + 0.02 + 0.3 * f); sign.rotation.set(-1.4 * f * 0.6, 0, -0.14 - f * 1.3 + 0.1 * Math.sin(f * 8));
  };
  S.hall.cam = (u) => { if (u < 3.2) { const a = eIO(rm(1.0, 3.1, u)); return [V3(lerp(-1.2, 0.5, a), lerp(2.6, 1.7, a), lerp(0.6, -1.4, a)), V3(lerp(0, 0.1, a), lerp(1.1, 1.0, a), -4.8), lerp(40, 30, a)]; } const b = eIO(rm(3.1, 4.2, u)); return [V3(lerp(0.5, sx - 0.5, b), lerp(1.7, 3.4, b), lerp(-1.4, -0.3, b)), V3(lerp(0.1, sx, b), lerp(1.0, 0.45, b), lerp(-4.8, sz, b)), lerp(30, 34, b)]; };
}
{
  const g = S.home.g, bt = g.userData.bt;
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.3, 0.08), std([0.42, 0.26, 0.15])); leaf.geometry.translate(0.55, 0, 0); leaf.position.set(2.1, 1.15, -2.9); g.add(leaf); leaf.rotation.y = -1.45;
  const keep = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshBasicMaterial({ map: txtTex('KEEP OUT', '#fff', '#b8201e', 256, 128, 58, '#fff') })); keep.position.set(2.7, 1.3, -2.84); g.add(keep); keep.visible = false;
  S.home.shake = 0;
  S.home.upd = (u, t) => {
    // dad walks in 0-1.1, argues till 3.0; son throws tie at 2.4; son runs to door 3.0-3.8; slam 3.85; dad picks tie 4.0-4.6
    const dx = lerp(-3.6, -1.0, eIO(rm(0, 1.1, u))); let Pd; if (u < 1.1) Pd = walkP(dx + 3.6, 1); else { Pd = idle(1, t); const sw = Math.sin(t * 6) * 0.07, g1 = u < 3.0 ? 1 : 0; Pd.hands = [[-0.28, 1.12 + sw * g1, 0.38], [0.28, 0.95 - sw * g1, 0.32]]; Pd.lean = 0.07; Pd.tilt = 0.08; }
    const pick = u > 3.9 ? eIO(rm(3.9, 4.3, u)) * (1 - eIO(rm(4.4, 4.6, u))) : 0; if (u >= 3.0) { Pd = idle(1, t); Pd.hip[1] = lerp(0.82, 0.55, pick); Pd.lean = lerp(0.12, 0.55, pick); Pd.tilt = -0.3; Pd.hands = [[-0.2, lerp(0.5, 0.15, pick), lerp(0.2, 0.55, pick)], [0.2, lerp(0.5, 0.12, pick), lerp(0.2, 0.55, pick)]]; Pd.feet = [[-0.1, 0, 0.2], [0.1, 0, -0.1]]; }
    DAD.pose(Pd); DAD.place(dx, 0, -0.2, Math.PI / 2 + (u >= 3.0 && u < 3.9 ? 0.3 : 0));
    const run = rm(3.0, 3.8, u); let Ps; const sxp = lerp(1.0, 2.5, eIO(run)), szp = lerp(-0.2, -2.6, eIO(run));
    if (u < 3.0) { Ps = idle(0.72, t); const arg = u > 1.1 ? 1 : 0, sw = Math.sin(t * 9) * 0.1; Ps.hands = [[-0.25, 0.9 + 0.1 * Math.sin(t * 8) * arg, 0.3], [0.25 + sw, 0.82, 0.28]]; Ps.lean = 0.1; Ps.tilt = 0.05; }
    else { Ps = walkP(run * 3.3, 0.72, true); }
    SON.setCrown(u < 2.4); SON.pose(Ps); SON.place(sxp, 0, szp, u < 3.0 ? -Math.PI / 2 : yawTo(2.5 - 1.0, -2.6 + 0.2));
    SON.root.visible = u < 3.9;
    // bow tie
    bt.visible = u > 2.0; if (u > 2.0 && u < 3.0) { const w = eOut(rm(2.4, 3.0, u)); bt.position.set(lerp(0.7, -0.3, w), lerp(0.9, 0.04, eIn(w)) + 0.15 * Math.sin(Math.PI * w), 0.1); bt.rotation.z = w * 7; } else if (u >= 3.0 && u < 4.3) bt.position.set(-0.3, 0.04, 0.1); else if (u >= 4.3) { const q = eIO(rm(4.3, 4.6, u)); bt.position.set(lerp(-0.3, dx + 0.3, q), lerp(0.04, 0.8, q), 0.3); }
    const slam = rm(3.8, 3.95, u); leaf.rotation.y = lerp(-1.45, 0, eIO(slam)); keep.visible = u > 4.0; S.home.shake = u > 3.95 ? 0.05 * Math.exp(-(u - 3.95) * 12) * Math.sin(u * 80) : 0;
  };
  S.home.cam = (u) => [V3(1.4 - 0.5 * u / 4.6 + (S.home.shake || 0), 1.5 + (S.home.shake || 0), 6.4 - 0.6 * u / 4.6), V3(0, 1.1, -0.2), 40];
}

// ================= engine =================
const SUBS = [[0.3, 2.5, "DAD SAID HE'D COME."], [3.4, 4.9, "HE'S LATE AGAIN."], [6.4, 8.0, "YOU'RE NEVER THERE!"], [13.4, 15.4, 'I PROMISED HIM.'], [18.4, 19.9, "THAT'S MY BOY."], [24.6, 26.1, 'NOT TODAY.'], [28.0, 29.8, "I'M LATE AGAIN."], [33.2, 35.5, 'YOU WERE ALWAYS THERE.']];
window.EVENTS = { scenes: SCENES.map(s => ({ id: s.id, t0: s.t0, t1: s.t1 })), subs: SUBS };
const els = { fl: document.getElementById('fl'), blk: document.getElementById('blk'), sub: document.getElementById('sub'), subt: document.getElementById('subt'), stage: document.getElementById('stage') };
function frame(t) {
  const sc = SCENES.find(s => t >= s.t0 && t < s.t1) || SCENES[SCENES.length - 1], u = t - sc.t0;
  for (const s of SCENES) s.g.visible = s === sc; ALLF.forEach(f => f.root.visible = false);
  if (sc.upd) sc.upd(u, t);
  const [pos, look, fov] = sc.cam(u); camera.fov = fov; camera.position.copy(pos); camera.lookAt(look); camera.updateProjectionMatrix();
  snowPts.visible = !!sc.snow; if (sc.snow) updSnow(camera.position, t);
}
function overlay(t) {
  let a = 0, txt = ''; for (const [s, e, tx] of SUBS) if (t >= s && t < e) { a = clamp((t - s) / 0.15) * clamp((e - t) / 0.2); txt = tx; }
  els.sub.style.opacity = a; if (txt) els.subt.textContent = txt;
  let b = 0; for (const s of SCENES) { if (s.t0 === 0) continue; const d = t - s.t0; if (d > -0.12 && d < 0.16) b = Math.max(b, clamp(1 - Math.abs(d - 0.02) / 0.14)); } els.blk.style.opacity = clamp(b * 0.9); els.fl.style.opacity = 0;
}
window.NFRAMES = FPS * DUR;
window.setFrame = function (n) {
  const K = 3, acc = document.getElementById('acc'), g2 = acc.getContext('2d'), gl = document.getElementById('gl');
  for (let k = 0; k < K; k++) { frame(Math.min(DUR - 0.001, Math.max(0, (n + (k - 1) * 0.25) / FPS))); composer.render(); g2.globalAlpha = 1 / (k + 1); g2.drawImage(gl, 0, 0); }
  overlay(n / FPS);
};
window.setFrame(0); window.READY = true;


