import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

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
composer.addPass(new RenderPass(scene, camera)); composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.22, 0.5, 1.0)); composer.addPass(new OutputPass());
await document.fonts.load('700 40px "Barlow Condensed"'); await document.fonts.load('40px Anton');

// ---------------------------------------------------------------- helpers
function tex(w, h, fn, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
const gradTex = new THREE.DataTexture(new Uint8Array([60, 140, 255]), 3, 1, THREE.RedFormat); gradTex.minFilter = gradTex.magFilter = THREE.NearestFilter; gradTex.needsUpdate = true;
const std = (c, r = 0.8, m = 0, o = {}) => { const { emissiveIntensity, ...rest } = o; return new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: gradTex }, rest)); };
const outMat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { th: { value: 0.03 } }, vertexShader: 'uniform float th; void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vec3 wn = normalize(mat3(transpose(inverse(modelMatrix)))*normal); float d = length((viewMatrix*wp).xyz); wp.xyz += wn*th*(0.45+d*0.06); gl_Position = projectionMatrix*viewMatrix*wp; }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.015,0.015,0.03,1.0); }' });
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
const SKIN = [1.0, 0.93, 0.86];
class Fig {
  constructor(o) {
    this.k = o.k || 1; this.root = new THREE.Group(); this.o = o; const g = this.root;
    this.pairs = []; const mat = c => std(new THREE.Color(...c), 0.65), mk = (geo, m) => { const x = new THREE.Mesh(geo, m); x.castShadow = true; g.add(x); if (m.type !== 'MeshBasicMaterial') { const o = new THREE.Mesh(geo, outMat); g.add(o); this.pairs.push([x, o]); } return x; };
    const sh = mat(o.shirt), pa = mat(o.pants), sk = std(new THREE.Color(...SKIN), 0.55, 0, { emissive: new THREE.Color(0.1, 0.095, 0.09) }), shoe = std(new THREE.Color(...(o.shoe || [0.06, 0.05, 0.05])), 0.5);
    this.torso = mk(cylG, sh); this.pelvis = mk(sphG, pa); this.chest = mk(sphG, sh); this.neck = mk(cylG, sk); this.head = mk(sphG, sk);
    this.arm = [0, 1].map(() => [mk(cylG, sh), mk(cylG, o.sleeve ? sh : sk), mk(sphG, sh), mk(sphG, sk)]);
    this.leg = [0, 1].map(() => [mk(cylG, pa), mk(cylG, pa), mk(sphG, pa), mk(sphG, shoe)]);
    const eyeM = glow(0.02, 0.02, 0.03); this.eyes = [-1, 1].map(() => mk(sphG, eyeM));
    this.A = {}; const A = o.acc || {}, cm = c => std(new THREE.Color(...c), 0.7);
    if (A.beanie) { this.A.cap = mk(sphG, cm(A.beanie)); this.A.pom = mk(sphG, cm(A.pom || A.beanie)); }
    if (A.cap) { this.A.cap = mk(sphG, cm(A.cap)); this.A.brim = mk(cylG, cm(A.cap)); }
    if (A.hair) { this.A.hair = mk(sphG, cm(A.hair)); }
    if (A.scarf) { this.A.scarf = mk(cylG, cm(A.scarf)); this.A.tail = mk(cylG, cm(A.scarf)); }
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
    [sL, sR].forEach((s, i) => { const r = ik(s, T(P.hands[i]), 0.31 * k, 0.29 * k, V3(i ? 0.5 : -0.5, -0.3, -0.7)), a = this.arm[i]; seg(a[0], s, r.mid, R * 0.95); seg(a[1], r.mid, r.end, R * 0.85); a[2].position.copy(s); a[2].scale.setScalar(R * 1.15); a[3].position.copy(r.end); a[3].scale.setScalar(R * 1.4); });
    [V3(-0.09 * k, 0, 0), V3(0.09 * k, 0, 0)].forEach((o, i) => { const hp = hip.clone().add(o), r = ik(hp, T(P.feet[i]), 0.43 * k, 0.42 * k, V3(0, 0.2, 1)), l = this.leg[i]; seg(l[0], hp, r.mid, R * 1.2); seg(l[1], r.mid, r.end, R); l[2].position.copy(r.mid); l[2].scale.setScalar(R * 1.15); l[3].position.copy(r.end).add(V3(0, -0.02 * k, 0.07 * k)); l[3].scale.set(R * 1.5, R * 1.2, R * 2.8); });
    const A = this.A, a = P.lean || 0; this._post = true;
    if (A.cap && this.o.acc.beanie) { A.cap.position.copy(hd).add(V3(0, 0.05 * k, -0.01 * k)); A.cap.scale.set(0.16 * k, 0.12 * k, 0.17 * k); A.pom.position.copy(hd).add(V3(0, 0.2 * k, -0.01 * k)); A.pom.scale.setScalar(0.035 * k); }
    if (A.cap && this.o.acc.cap) { A.cap.position.copy(hd).add(V3(0, 0.07 * k, -0.01 * k)); A.cap.scale.set(0.158 * k, 0.12 * k, 0.165 * k); A.brim.position.copy(hd).add(V3(0, 0.05 * k, 0.15 * k)); A.brim.scale.set(0.13 * k, 0.014 * k, 0.09 * k); A.brim.rotation.x = 0; }
    if (A.hair) { A.hair.position.copy(hd).add(V3(0, 0.06 * k, -0.03 * k)); A.hair.scale.set(0.155 * k, 0.12 * k, 0.15 * k); }
    if (A.scarf) { A.scarf.position.copy(nk).add(V3(0, -0.02 * k, 0)); A.scarf.scale.set(0.085 * k, 0.04 * k, 0.085 * k); A.tail.position.copy(nk).add(V3(0.04 * k, -0.18 * k, 0.1 * k)); seg(A.tail, nk.clone().add(V3(0.04 * k, -0.03 * k, 0.09 * k)), nk.clone().add(V3(0.05 * k, -0.33 * k, 0.1 * k)), 0.032 * k); }
    if (A.b1) { const c = ch.clone().add(V3(0, 0.02 * k, 0.12 * k)); A.b1.position.copy(c).add(V3(-0.06 * k, 0, 0)); A.b1.scale.set(0.06 * k, 0.04 * k, 0.03 * k); A.b2.position.copy(c).add(V3(0.06 * k, 0, 0)); A.b2.scale.set(0.06 * k, 0.04 * k, 0.03 * k); A.b3.position.copy(c); A.b3.scale.setScalar(0.02 * k); }
    if (A.gc) { A.gc.position.copy(hd).add(V3(0, 0.17 * k, 0)); A.gc.scale.set(0.38 * k, 0.03 * k, 0.38 * k); A.gb.position.copy(hd).add(V3(0, 0.12 * k, 0)); A.gb.scale.set(0.14 * k, 0.07 * k, 0.14 * k); seg(A.gt, hd.clone().add(V3(0.13 * k, 0.15 * k, 0.1 * k)), hd.clone().add(V3(0.17 * k, 0.0, 0.1 * k)), 0.01 * k); }
    if (A.gown) { A.gown.position.copy(hip).add(V3(0, 0.0 * k, 0)); A.gown.scale.set(k, 0.95 * k, k); }
    if (A.coat) { A.coat.position.copy(hip).add(V3(0, 0.05 * k, 0)); A.coat.scale.set(k, 0.8 * k, k); }
  }
  sync() { for (const [m, o] of this.pairs) { o.position.copy(m.position); o.quaternion.copy(m.quaternion); o.scale.copy(m.scale); o.rotation.order = m.rotation.order; } }
  place(x, y, z, yaw) { this.sync(); this.root.position.set(x, y, z); this.root.rotation.y = yaw; this.root.visible = true; }
}
const idle = (k = 1, t = 0, o = {}) => ({ hip: [0, 0.83 * k + 0.004 * Math.sin(t * 2), 0], lean: 0.02, tilt: 0, yaw: 0, feet: [[-0.1, 0, 0.03], [0.1, 0, -0.03]], hands: o.hands || [[-0.2, 0.55 * k, 0.04], [0.2, 0.55 * k, 0.04]] });
const DAD = new Fig({ k: 1, shirt: [0.72, 0.5, 0.12], pants: [0.14, 0.15, 0.2], sleeve: true, acc: { cap: [0.85, 0.5, 0.1] } });
const SON = new Fig({ k: 0.72, shirt: [0.32, 0.25, 0.62], pants: [0.07, 0.07, 0.12], sleeve: true, acc: { bow: [1.1, 0.7, 0.15], hair: [0.1, 0.07, 0.06] } });
const GRAD = new Fig({ k: 1.05, shirt: [0.06, 0.1, 0.3], pants: [0.06, 0.07, 0.16], sleeve: true, acc: { grad: [0.04, 0.06, 0.16], gown: [0.07, 0.12, 0.38] } });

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
  spot(g, V3(-1.3, 9, -3.8), V3(0, 0, HZ), [1.3, 1.2, 1.0], 170, 0.30, true, 0);
  spot(g, V3(2.5, 8.5, -2), V3(1.5, 0, HZ), [0.7, 0.8, 1.2], 90, 0.28, false, 0.02);
  spot(g, V3(dadX + 0.6, 8, dadZ + 0.5), V3(dadX, 0.4, dadZ), [1.0, 0.95, 0.85], 120, 0.12, false, 0.03);
  [[-4.5, 8, -2], [4.5, 8, -2]].forEach(a => { addBox(g, 0.35, 0.35, 0.35, glow(2, 1.9, 1.6), a[0], a[1], a[2], false); });
  g.userData.violin = violin(g);
  S.hall.upd = (u, t) => {
    const k = 0.72, P = idle(k, t); P.hip[1] = 0.83 * k; const play = 1, bow = Math.sin(t * 6.5) * 0.5 + 0.5;
    P.lean = 0.04; P.tilt = 0.18; P.yaw = 0; P.feet = [[-0.13, 0, 0.0], [0.13, 0, -0.1]];
    const lh = [-0.05, 1.2 * k, 0.28], rh = [0.22 + 0.15 * (bow - 0.5), 1.04 * k, 0.4];
    P.hands = [[-0.12, 1.25 * k, 0.36], [0.2 + 0.18 * (bow - 0.5), 0.98 * k, 0.4]];
    SON.pose(P); SON.place(0, 0, HZ, 0);
    const vi = g.userData.violin; vi.scale.setScalar(0.62); vi.position.set(-0.02, 1.2 * k, HZ + 0.4); vi.rotation.set(0.15, 0, 1.25);
    const bm = g.userData.bow || (g.userData.bow = new THREE.Mesh(cylG, std([0.9, 0.8, 0.55]))); if (!bm.parent) g.add(bm); seg(bm, V3(0.15 + 0.12 * (bow - 0.5), 0.98 * k, HZ + 0.4), V3(-0.3 + 0.12 * (bow - 0.5), 1.15 * k, HZ + 0.42), 0.005);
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
  spot(g, V3(0, 2.5, -0.4), V3(0, 0, -0.2), [1.6, 1.15, 0.65], 14, 0.95, true, 0.03);
  const pl = new THREE.PointLight(0xff9a50, 4, 8); pl.position.set(-3, 1.4, -1); g.add(pl);
  addBox(g, 0.6, 0.06, 0.4, std([0.3, 0.2, 0.1]), 3.6, 0.9, -2.5); // side table
  const bt = new THREE.Group(); [-1, 1].forEach(s => { const m = new THREE.Mesh(sphG, std([1.1, 0.7, 0.15], 0.6)); m.scale.set(0.05, 0.035, 0.03); m.position.x = s * 0.05; bt.add(m); }); g.add(bt); g.userData.bt = bt; bt.position.set(0.6, 0.05, 0.6);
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
  addPlane(g, 30, 40, std([0.035, 0.04, 0.075], 0.25, 0.5), 0, 0, -6, -Math.PI / 2);
  addBox(g, 30, 9, 0.3, std([0.02, 0.03, 0.07], 0.9), 0, 4.5, -17);
  for (let i = -3; i <= 3; i++) addBox(g, 0.8, 1.7, 0.05, glow(0.3, 0.45, 0.95), i * 3.3, 4.8, -16.8);
  addBox(g, 6.4, 1.0, 0.1, std([1, 1, 1], 0.6, 0, { map: txtTex('GRADUATION', '#e8f0ff', '#1d3a8a', 512, 96, 66, '#e8f0ff') }), 0, 7.2, -16.6);
  const chairs = chairRows(g, 12, 10, -3.2, -2.5, 0.72, -1.15, 0.0, [0.16, 0.18, 0.3], 1.0);
  const dadX = 0.4, dadZ = 0.0;
  // aisle: place DAD chair at front on aisle
  g.userData.sign = addBox(g, 0.5, 0.32, 0.03, std([1, 1, 1], 0.5, 0, { map: txtTex('DAD', '#1d4fd8', '#f5f6fa', 256, 160, 90, '#1d4fd8') }), dadX, 0.95, dadZ + 0.02);
  const dc = new THREE.Group(); addBox(dc, 0.48, 0.06, 0.46, std([0.2, 0.22, 0.34], 0.5), dadX, 0.45, dadZ); addBox(dc, 0.48, 0.55, 0.05, std([0.2, 0.22, 0.34], 0.5), dadX, 0.75, dadZ - 0.22); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => addBox(dc, 0.04, 0.42, 0.04, std([0.1, 0.1, 0.12], 0.4, 0.5), dadX + a * 0.2, 0.21, dadZ + b * 0.19)); g.add(dc);
  g.add(new THREE.HemisphereLight(0x3a4a7a, 0x05060c, 0.18));
  spot(g, V3(dadX - 0.3, 11, dadZ - 2), V3(dadX, 0, dadZ + 0.3), [1.4, 1.35, 1.2], 170, 0.24, true, 0.025);
  spot(g, V3(-5, 6, 4), V3(-1, 1, -4), [0.5, 0.6, 1.0], 40, 0.5, false, 0.0);
  const P1 = new THREE.PointLight(0x8aa0ff, 8, 14); P1.position.set(0.4, 2, 4); g.add(P1);
  S.grad.upd = (u, t) => {
    const Pd = idle(1, t); Pd.lean = 0.12; Pd.tilt = 0.25; Pd.hands = [[-0.18, 0.62, 0.15], [0.2, 0.62, 0.15]]; Pd.feet = [[-0.12, 0, 0.08], [0.12, 0, -0.1]];
    const Pg = idle(1.05, t); Pg.hands = [[-0.18, 0.55, 0.08], [0.18, 0.55, 0.08]]; Pg.yaw = 0;
    DAD.pose(Pd); DAD.place(-0.75, 0, 0.7, 1.2); GRAD.pose(Pg); GRAD.place(1.5, 0, 0.7, -1.3);
  };
  S.grad.cam = (u) => [V3(lerp(0.4, 0.5, u / 4), 1.25, lerp(8.2, 6.6, u / 4)), V3(0.4, 1.1, -3), 44];
}

// ================= placeholders for scenes not yet built (still 3D) =================
for (const id of ['bake', 'run', 'mont', 'train', 'photo']) { S[id].g.add(new THREE.HemisphereLight(0x445577, 0x080810, 0.5)); S[id].cam = () => [V3(0, 1.4, 5), V3(0, 1.2, 0), 40]; }

{ const g = S.sew.g; addPlane(g, 12, 12, std([0.1, 0.1, 0.14], 0.6), 0, 0, 0, -Math.PI / 2); addBox(g, 12, 6, 0.2, std([0.12, 0.14, 0.22], 0.9), 0, 3, -2.5); g.add(new THREE.HemisphereLight(0x8899cc, 0x221818, 0.4)); spot(g, V3(1, 5, 4), V3(0, 1, 0), [1.4, 1.3, 1.2], 30, 0.7, true, 0); spot(g, V3(-3, 3, 3), V3(0, 1, 0), [0.6, 0.7, 1.0], 8, 0.7, false, 0);
  S.sew.upd = (u, t) => { const ps = [[DAD, -1.1, 1], [SON, 0, 0.72], [GRAD, 1.2, 1.05]]; ps.forEach(([f, x, k], i) => { const P = idle(k, t); P.hands = [[-0.24, 0.6 * k, 0.1], [0.24, 0.6 * k, 0.1]]; if (i === 1) { P.hands = [[-0.12, 1.1 * k, 0.3], [0.3, 0.95 * k, 0.3]]; } f.pose(P); f.place(x, 0, 0, i === 0 ? 0.35 : i === 2 ? -0.35 : 0); }); };
  S.sew.cam = () => [V3(0, 1.2, 4.6), V3(0, 0.95, 0), 38]; }
// ================= engine =================
const SUBS = [[0.3, 2.5, "DAD SAID HE'D COME."], [3.4, 4.9, "HE'S LATE AGAIN."], [6.4, 8.0, "YOU'RE NEVER THERE!"], [13.4, 15.4, 'I PROMISED HIM.'], [18.4, 19.9, "THAT'S MY BOY."], [24.6, 26.1, 'NOT TODAY.'], [28.0, 29.8, "I'M LATE AGAIN."], [33.2, 35.5, 'YOU WERE ALWAYS THERE.']];
window.EVENTS = { scenes: SCENES.map(s => ({ id: s.id, t0: s.t0, t1: s.t1 })), subs: SUBS };
const els = { fl: document.getElementById('fl'), blk: document.getElementById('blk'), sub: document.getElementById('sub'), subt: document.getElementById('subt'), stage: document.getElementById('stage') };
function frame(t) {
  const sc = SCENES.find(s => t >= s.t0 && t < s.t1) || SCENES[SCENES.length - 1], u = t - sc.t0;
  for (const s of SCENES) s.g.visible = s === sc; [DAD, SON, GRAD].forEach(f => f.root.visible = false);
  if (sc.upd) sc.upd(u, t);
  const [pos, look, fov] = sc.cam(u); camera.fov = fov; camera.position.copy(pos); camera.lookAt(look); camera.updateProjectionMatrix();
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
