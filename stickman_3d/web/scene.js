import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const W = 1080, H = 1920, FPS = 60, DUR = 50;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const eIn = t => { t = clamp(t); return t * t * t; };
const eOut = t => { t = clamp(t); return 1 - Math.pow(1 - t, 3); };
const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rm = (a, b, x) => clamp((x - a) / (b - a));

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 1200);
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.5, 0.7, 0.9);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// lights (shared, reconfigured per scene)
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
const key = new THREE.DirectionalLight(0xffffff, 2);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
const rim = new THREE.DirectionalLight(0xffffff, 1);
scene.add(hemi, key, key.target, rim, rim.target);

// ---------------------------------------------------------------- helpers
function tex(w, h, fn, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t;
}
function noiseTex(base, var1, rep, n = 3500) {
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { const a = rnd(i * 3.1) * 2 * var1 - var1; g.fillStyle = a > 0 ? `rgba(255,255,255,${a / 255})` : `rgba(0,0,0,${-a / 255})`; const s = 1 + rnd(i * 7.7) * 5; g.fillRect(rnd(i * 1.3) * w, rnd(i * 2.9) * h, s, s); }
  }, rep);
}
function skyTex(c0, c1, c2) {
  return tex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c0); gr.addColorStop(0.55, c1); gr.addColorStop(0.5 + 0.0001, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
}
const mat = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0 }, o));
const basic = (r, g, b, o = {}) => { const m = new THREE.MeshBasicMaterial(o); m.color.setRGB(r, g, b); return m; };
function mesh(geo, m, p, parent, cast = true, recv = true) { const o = new THREE.Mesh(geo, m); if (p) o.position.set(...p); o.castShadow = cast; o.receiveShadow = recv; if (parent) parent.add(o); return o; }
const glowTex = tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
function glow(col, size, p, parent, op = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: op, transparent: true }));
  s.scale.set(size, size, 1); s.position.set(...p); parent.add(s); return s;
}
const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false }));
sky.renderOrder = -10; scene.add(sky);

// ---------------------------------------------------------------- hero rig
const UP = V3(0, 1, 0);
function bone(m, a, b, rx, rz) {
  const d = b.clone().sub(a); const L = Math.max(d.length(), 1e-4);
  m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / L)); m.scale.set(rx, L, rz);
}
const cyl = new THREE.CylinderGeometry(1, 1, 1, 14), cylT = new THREE.CylinderGeometry(1, 0.8, 1, 18), sph = new THREE.SphereGeometry(1, 16, 12);
class Hero {
  constructor(col) {
    const c = Object.assign({ main: 0xf4f5fa, dark: 0x1a1c2a, acc: 0xe0243a, cap: 0x15172a }, col);
    this.g = new THREE.Group(); this.g.rotation.order = 'YXZ'; scene.add(this.g);
    const M = mat(c.main, { roughness: 0.55 }), D = mat(c.dark, { roughness: 0.6 }), R = mat(c.acc, { roughness: 0.4 });
    const add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; this.g.add(o); return o; };
    this.torso = add(cylT, M); this.pelvis = add(sph, D); this.belt = add(cyl, R);
    this.sh = [0, 1].map(() => add(sph, M)); this.ua = [0, 1].map(() => add(cyl, M)); this.fa = [0, 1].map(() => add(cyl, M));
    this.el = [0, 1].map(() => add(sph, M)); this.hd = [0, 1].map(() => add(sph, R));
    this.th = [0, 1].map(() => add(cyl, M)); this.sho = [0, 1].map(() => add(cyl, D)); this.sk = [0, 1].map(() => add(cyl, M));
    this.kn = [0, 1].map(() => add(sph, M)); this.ft = [0, 1].map(() => add(sph, D)); this.sole = [0, 1].map(() => add(sph, R));
    this.neck = add(cyl, M);
    this.head = new THREE.Group(); this.g.add(this.head);
    const hm = new THREE.Mesh(sph, M); hm.scale.setScalar(0.145); hm.castShadow = true; this.head.add(hm);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(c.cap, { roughness: 0.5 })); cap.scale.setScalar(0.155); cap.position.y = 0.012; cap.castShadow = true; this.head.add(cap);
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.012, 0.15), mat(c.cap)); bill.position.set(0.15, 0.045, 0); bill.rotation.z = -0.15; this.head.add(bill);
    const vis = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.19), new THREE.MeshStandardMaterial({ color: 0x06070d, roughness: 0.15, metalness: 0.6 })); vis.position.set(0.125, 0.0, 0); this.head.add(vis);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.156, 0.156, 0.022, 20), R); band.position.y = 0.03; this.head.add(band);
    this.J = { H: V3(), C: V3(), Hd: V3(), sh: [V3(), V3()], hp: [V3(), V3()], kn: [V3(), V3()], ft: [V3(), V3()], el: [V3(), V3()], hn: [V3(), V3()], ha: 0 };
  }
  place(x, y, z, yaw = 0, roll = 0) { this.g.position.set(x, y, z); this.g.rotation.set(roll, yaw, 0); }
  solveRel(p) { return this.solve(p, 0); }
  solve(p, hy) {
    const J = this.J, s = Math.sin(p.tor), c = Math.cos(p.tor);
    J.H.set(0, hy, 0); J.C.set(s * 0.5, hy + c * 0.5, 0);
    const ha = p.tor + p.tilt; J.ha = ha; J.Hd.set(J.C.x + Math.sin(ha) * 0.26, J.C.y + Math.cos(ha) * 0.26, 0);
    const hz = p.hz ?? 1.2;
    for (let i = 0; i < 2; i++) {
      const z = i ? -1 : 1, [a, k] = p.L[i], [b, e] = p.A[i];
      J.hp[i].set(0, hy, z * 0.09); J.sh[i].set(J.C.x - s * 0.05, J.C.y - c * 0.05, z * 0.19);
      J.kn[i].set(J.hp[i].x + 0.4 * Math.sin(a), hy - 0.4 * Math.cos(a), z * 0.1);
      J.ft[i].set(J.kn[i].x + 0.4 * Math.sin(a + k), J.kn[i].y - 0.4 * Math.cos(a + k), z * 0.1);
      const zh = z * 0.19 * hz;
      J.el[i].set(J.sh[i].x + 0.3 * Math.sin(b), J.sh[i].y - 0.3 * Math.cos(b), (z * 0.19 + zh) / 2);
      J.hn[i].set(J.el[i].x + 0.28 * Math.sin(b + e), J.el[i].y - 0.28 * Math.cos(b + e), zh);
      if (p.clamp) for (const q of [J.kn[i], J.ft[i], J.el[i], J.hn[i]]) q.y = Math.max(q.y, 0.06);
    }
    return J;
  }
  groundHip(p, gy) { const J = this.solve(p, 0); return gy + 0.075 - Math.min(J.ft[0].y, J.ft[1].y); }
  pose(p, gy) {
    p.hip = p.hip ?? [0, 0, 0];
    const hy = p.hipY ?? this.groundHip(p, gy ?? 0) + (p.lift ?? 0);
    const J = this.solve(p, hy), v = V3();
    bone(this.torso, J.H, J.C, 0.12, 0.19);
    this.torso.scale.x = 0.12; this.torso.scale.z = 0.19;
    this.pelvis.position.copy(J.H); this.pelvis.scale.set(0.12, 0.1, 0.17);
    bone(this.belt, J.H.clone().add(v.set(Math.sin(p.tor) * 0.07, Math.cos(p.tor) * 0.07, 0)), J.H.clone().add(v.set(Math.sin(p.tor) * 0.1, Math.cos(p.tor) * 0.1, 0)), 0.125, 0.18);
    const nk = J.C.clone(), nk2 = J.Hd.clone(); bone(this.neck, nk, nk2, 0.05, 0.05);
    this.head.position.copy(J.Hd); this.head.rotation.set(0, 0, -J.ha);
    for (let i = 0; i < 2; i++) {
      this.sh[i].position.copy(J.sh[i]); this.sh[i].scale.setScalar(0.075);
      bone(this.ua[i], J.sh[i], J.el[i], 0.055, 0.055); this.el[i].position.copy(J.el[i]); this.el[i].scale.setScalar(0.057);
      bone(this.fa[i], J.el[i], J.hn[i], 0.05, 0.05); this.hd[i].position.copy(J.hn[i]); this.hd[i].scale.setScalar(0.07);
      bone(this.th[i], J.hp[i], J.kn[i], 0.07, 0.07);
      const mid = J.hp[i].clone().lerp(J.kn[i], 0.62); bone(this.sho[i], J.hp[i], mid, 0.092, 0.092);
      bone(this.sk[i], J.kn[i], J.ft[i], 0.055, 0.055); this.kn[i].position.copy(J.kn[i]); this.kn[i].scale.setScalar(0.065);
      const sd = J.ft[i].clone().sub(J.kn[i]).normalize();
      this.ft[i].position.copy(J.ft[i]).add(v.set(0.06, -0.035, 0)); this.ft[i].scale.set(0.14, 0.055, 0.075);
      this.sole[i].position.copy(J.ft[i]).add(v.set(0.06, -0.075, 0)); this.sole[i].scale.set(0.145, 0.025, 0.078);
    }
    return J;
  }
}
function lerpPose(a, b, w) {
  const o = { tor: lerp(a.tor, b.tor, w), tilt: lerp(a.tilt, b.tilt, w), hz: lerp(a.hz ?? 1.2, b.hz ?? 1.2, w), clamp: w > 0.5 ? b.clamp : a.clamp };
  o.L = a.L.map((l, i) => [lerp(l[0], b.L[i][0], w), lerp(l[1], b.L[i][1], w)]);
  o.A = a.A.map((l, i) => [lerp(l[0], b.A[i][0], w), lerp(l[1], b.A[i][1], w)]);
  if (a.hipY != null && b.hipY != null) o.hipY = lerp(a.hipY, b.hipY, w);
  return o;
}
function runPose(ph, o = {}) {
  const A = o.amp ?? 0.85, lean = o.lean ?? 0.25, arm = o.arm ?? 0.95, e = o.e ?? 1.3;
  const leg = i => { const p = ph + i * Math.PI; return [A * Math.sin(p), -(0.18 + (o.knee ?? 1.35) * Math.max(0, Math.cos(p)))]; };
  const am = i => { const p = ph + i * Math.PI; return [-arm * Math.sin(p) + 0.15, e - 0.35 * Math.sin(p)]; };
  return { tor: lean, tilt: -lean * 0.8, L: [leg(0), leg(1)], A: [am(0), am(1)] };
}
const standPose = () => ({ tor: 0.03, tilt: 0, L: [[0.05, -0.04], [-0.05, -0.04]], A: [[0.12, 0.25], [-0.02, 0.25]], hz: 1.5 });

// ---------------------------------------------------------------- particles
const EV = [];
const ev = o => EV.push(Object.assign({ t: 0, n: 20, sp: 4, up: 0.8, col: [1, 1, 1], sz: 0.06, life: 0.8, g: 9.8, st: 1, ring: false, pos: [0, 0, 0], bias: [0, 0, 0], floor: -1e9, seed: EV.length * 977 + 13 }, o));
const MAXP = 4000;
const pm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ fog: true }), MAXP);
pm.instanceMatrix.setUsage(THREE.DynamicDrawUsage); pm.frustumCulled = false; scene.add(pm);
pm.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 3), 3);
const _m = new THREE.Matrix4(), _p = V3(), _q = new THREE.Quaternion(), _s = V3(), _c = new THREE.Color();
function updateParticles(t) {
  let idx = 0;
  for (const e of EV) {
    const age = t - e.t; if (age < 0 || age > e.life) continue;
    for (let k = 0; k < e.n && idx < MAXP; k++) {
      const r1 = rnd(e.seed + k * 3.1), r2 = rnd(e.seed + k * 5.7 + 1), r3 = rnd(e.seed + k * 9.3 + 2), th = r1 * Math.PI * 2, s = e.sp * (0.35 + 0.65 * r3);
      let vx, vy, vz;
      if (e.ring) { vx = Math.cos(th) * e.sp * (0.8 + 0.2 * r3); vz = Math.sin(th) * e.sp * (0.8 + 0.2 * r3); vy = 0.4 + r2 * 0.6; }
      else { const h = r2 * e.up; vy = s * h; const vh = s * Math.sqrt(1 - h * h); vx = Math.cos(th) * vh; vz = Math.sin(th) * vh; }
      vx += e.bias[0]; vy += e.bias[1]; vz += e.bias[2];
      _p.set(e.pos[0] + vx * age, Math.max(e.floor, e.pos[1] + vy * age - 0.5 * e.g * age * age), e.pos[2] + vz * age);
      const sc = e.sz * Math.sqrt(1 - age / e.life) * (0.6 + 0.8 * rnd(e.seed + k));
      _s.set(sc * e.st, sc, sc); _m.compose(_p, _q, _s); pm.setMatrixAt(idx, _m); _c.setRGB(e.col[0], e.col[1], e.col[2]); pm.setColorAt(idx, _c); idx++;
    }
  }
  pm.count = idx; pm.instanceMatrix.needsUpdate = true; if (pm.instanceColor) pm.instanceColor.needsUpdate = true;
}

// ---------------------------------------------------------------- timeline
const T = { beach: 0, swim: 3.4, rock: 11, pen: 19, run: 28, jump: 34.5, crawl: 42, end: 47.2 };
const SCN = [[0, 11], [11, 19], [19, 28], [28, 34.5], [34.5, 42], [42, 50]];
const CUTS = [[3.4, 0.9], [11, 1], [19, 1], [28, 1], [34.5, 1], [42, 1], [47.2, 0.8]];
const IMPACT = []; // [t, amp]
const hero = new Hero(), keeper = new Hero({ main: 0x30333f, dark: 0x0c0d14, acc: 0xf5bd45, cap: 0x0c0d14 }); keeper.g.visible = false;
const groups = SCN.map(() => { const g = new THREE.Group(); g.visible = false; scene.add(g); return g; });
const PRE = [
  { sky: ['#2b3a78', '#f08a6a', '#ffd9a0'], fog: [0xf2b58e, 0.006], key: [0xffc58a, 3.3, [60, 14, -20]], hemi: [0xffd7b0, 0x8a7a6a, 1.15], rim: [0x7fb4ff, 1.0, [-30, 10, 30]], expo: 1.0 },
  { sky: ['#37264f', '#e0703c', '#ffb257'], fog: [0xd98550, 0.02], key: [0xffa55a, 3.6, [-30, 10, 25]], hemi: [0xffb98a, 0x4b3a2e, 0.95], rim: [0x5a7fd0, 1.2, [30, 12, -30]], expo: 1.0 },
  { sky: ['#03060f', '#0a1230', '#17285a'], fog: [0x0a1230, 0.008], key: [0xdfe9ff, 3.4, [-12, 40, 14]], hemi: [0x5f7fb8, 0x0e2a14, 0.8], rim: [0x6f9bff, 1.0, [20, 15, -15]], expo: 1.05 },
  { sky: ['#34417e', '#ff8f6a', '#ffd89a'], fog: [0xffb98a, 0.008], key: [0xffc07a, 3.5, [80, 10, 8]], hemi: [0xffd0a8, 0x706050, 1.0], rim: [0x8aa8ff, 1.0, [-40, 12, 25]], expo: 1.0 },
  { sky: ['#6aa0e8', '#ffc59a', '#ffe8c0'], fog: [0xffd2b0, 0.007], key: [0xffe0b0, 3.4, [-25, 30, 25]], hemi: [0xbfd8ff, 0x9a8a80, 1.1], rim: [0xffa06a, 1.0, [60, 12, -20]], expo: 1.0 },
  { sky: ['#02040a', '#070d1a', '#142038'], fog: [0x0b1220, 0.03], key: [0xaec0ff, 3.0, [-10, 30, 12]], hemi: [0x6a7ab0, 0x2a2420, 1.5], rim: [0xffb02a, 2.5, [30, 8, -6]], expo: 1.2 },
];
let curSky = -1;
function applyPreset(i) {
  const P = PRE[i]; sky.material.map = skyTex(...P.sky); sky.material.needsUpdate = true;
  scene.fog = new THREE.FogExp2(P.fog[0], P.fog[1]);
  key.color.setHex(P.key[0]); key.intensity = P.key[1]; hemi.color.setHex(P.hemi[0]); hemi.groundColor.setHex(P.hemi[1]); hemi.intensity = P.hemi[2];
  rim.color.setHex(P.rim[0]); rim.intensity = P.rim[1]; renderer.toneMappingExposure = P.expo; curSky = i;
}
function setKey(i, fx, fy, fz, ext = 7) {
  const P = PRE[i], d = V3(...P.key[2]).normalize(); key.position.set(fx, fy, fz).addScaledVector(d, 40); key.target.position.set(fx, fy, fz);
  const s = key.shadow.camera; s.left = -ext; s.right = ext; s.top = ext; s.bottom = -ext; s.near = 1; s.far = 100; s.updateProjectionMatrix();
  const r = V3(...P.rim[2]).normalize(); rim.position.set(fx, fy, fz).addScaledVector(r, 40); rim.target.position.set(fx, fy, fz);
}
function cam(px, py, pz, tx, ty, tz, fov = 45) { camera.position.set(px, py, pz); camera.lookAt(tx, ty, tz); camera.fov = fov; camera.updateProjectionMatrix(); }
function pick(list, t) { let r = list[0]; for (const s of list) if (t >= s[0]) r = s; return r; }

// ================================================================ SCENE 0: BEACH / SEA
const sandH = x => x < 5 ? 0 : Math.max(-3, -(x - 5) * 0.16);
const WAT = -0.1, waveH = (x, z, t) => WAT + 0.1 * Math.sin(x * 0.5 + t * 1.6) + 0.08 * Math.sin(z * 0.7 + t * 1.2) + 0.05 * Math.sin((x + z) * 1.3 + t * 2.1);
const G0 = groups[0];
{
  const sg = new THREE.PlaneGeometry(200, 140, 100, 56); sg.rotateX(-Math.PI / 2); sg.translate(60, 0, 0);
  const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, sandH(x) + (x < 5 ? 0.05 * Math.sin(p.getZ(i) * 0.4 + x * 0.3) : 0)); } sg.computeVertexNormals();
  const sand = new THREE.Mesh(sg, mat(0xe8c98f, { map: noiseTex('#e8c98f', 40, [30, 20]), roughness: 1 })); sand.receiveShadow = true; G0.add(sand);
  const wg = new THREE.PlaneGeometry(260, 160, 120, 70); wg.rotateX(-Math.PI / 2); wg.translate(100, 0, 0); G0.userData.wg = wg;
  const wat = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0x1593b8, roughness: 0.18, metalness: 0.15, flatShading: true, transparent: true, opacity: 0.9, emissive: 0x06324a, emissiveIntensity: 0.6 }));
  wat.receiveShadow = true; G0.add(wat);
  for (let i = 0; i < 9; i++) { // palms
    const px = -14 - rnd(i) * 12, pz = (i % 2 ? 1 : -1) * (7 + rnd(i + 5) * 14), h = 5 + rnd(i + 2) * 2.5, g = new THREE.Group(); g.position.set(px, 0, pz);
    const tr = mesh(new THREE.CylinderGeometry(0.16, 0.26, h, 7), mat(0x7a5a3a), [0, h / 2, 0], g); tr.rotation.z = 0.13 * (rnd(i + 9) - 0.5) * 3;
    for (let k = 0; k < 7; k++) { const lf = mesh(new THREE.BoxGeometry(3.2, 0.05, 0.7), mat(0x2f9a4a), [0, h, 0], g); lf.geometry.translate(1.6, 0, 0); lf.rotation.y = k * 0.9; lf.rotation.z = -0.35; }
    G0.add(g);
  }
  for (let i = 0; i < 5; i++) { const m = mesh(new THREE.ConeGeometry(30 + i * 8, 22 + i * 6, 7), mat(0x4a5a78, { fog: true }), [260 + i * 25, 6, -70 + i * 45], G0, false, false); }
  const sun = new THREE.Mesh(new THREE.CircleGeometry(16, 40), basic(3, 2.1, 1.0, { fog: false })); sun.position.set(300, 18, -30); sun.lookAt(0, 0, 0); G0.add(sun);
  glow(0xffa860, 150, [296, 18, -30], G0, 0.9);
}
// beach hero timeline
const B = { run0: 3.0, v: 5.8, x0: -4, xs: 7.2 }; B.tDive = B.run0 + (B.xs - B.x0) / B.v; B.dT = 0.5; B.tIn = B.tDive + B.dT; B.xIn = B.xs + B.v * B.dT; B.sv = 3.0;
const swimX = t => B.xIn + B.sv * (t - B.tIn);
function beachX(t) { return t < B.run0 ? B.x0 : t < B.tDive ? B.x0 + B.v * (t - B.run0) : t < B.tIn ? B.xs + B.v * (t - B.tDive) : swimX(t); }
function swimPose(t) {
  const f = 1.0, ph = 2 * Math.PI * f * t; const arm = i => { const p = (ph + i * Math.PI) % (2 * Math.PI), b = Math.PI / 2 - p; const pull = p < Math.PI; return [b, pull ? 0.25 + 0.5 * Math.sin(p) : -0.9 * Math.sin(p - Math.PI) * -1 + 0.2]; };
  const leg = i => [-Math.PI / 2 + 0.28 * Math.sin(ph * 3 + i * Math.PI), 0.25 * Math.sin(ph * 3 + i * Math.PI + 1)];
  return { tor: Math.PI / 2 - 0.05, tilt: 0.28, L: [leg(0), leg(1)], A: [arm(0), arm(1)], hz: 0.8 };
}
function divePose(q) {
  const e = sstep(q);
  return { tor: lerp(0.35, 1.45, e), tilt: lerp(0, 0.1, e), L: [[lerp(0.5, -1.25, e), lerp(-0.9, -0.1, e)], [lerp(-0.5, -1.4, e), lerp(-0.2, -0.05, e)]], A: [[lerp(0.8, 2.15, e), 0.05], [lerp(0.2, 2.1, e), 0.05]], hz: 0.5, hipY: lerp(0.58, -0.02, q) + 1.05 * 4 * q * (1 - q) * 1.0 };
}
function frameBeach(t) {
  const P = PRE[0]; const J = hero;
  if (t < B.run0) { // hook: heroic stand, turns toward the sea
    const tt = t, yaw = lerp(-Math.PI / 2, 0, sstep(rm(2.0, 3.0, tt)) ) ;
    const br = Math.sin(t * 2.6) * 0.012; const p = standPose(); p.tor += br; p.A = [[0.35, 0.9], [0.2, 0.9]]; p.hz = 1.9; p.tilt = -0.05 + 0.1 * rm(1.2, 3.0, t);
    if (t > 2.6) { const w = sstep(rm(2.6, 3.0, t)); const r = runPose(0, { lean: 0.5 }); r.L = [[0.9, -1.3], [-0.5, -0.4]]; Object.assign(p, lerpPose(p, r, w)); }
    J.place(B.x0, 0, 0, yaw); J.pose(p, 0); return;
  }
  const x = beachX(t);
  if (t < B.tDive) { const ph = (t - B.run0) * 2 * Math.PI * 1.5; J.place(x, 0, 0, 0); J.pose(runPose(ph, { lean: 0.32 }), sandH(x)); return; }
  if (t < B.tIn) { const q = (t - B.tDive) / B.dT, p = divePose(q); p.hipY += sandH(B.xs) * (1 - q) + 0.0; J.place(x, 0, 0, 0, 0); J.pose(p); return; }
  const ts = t - B.tIn; let p = swimPose(t); const w = 1 - sstep(ts / 0.35); if (w > 0) p = lerpPose(p, divePose(1), w);
  const hy = waveH(x, 0, t) + 0.0 - 0.02 + 0.06 * Math.sin(2 * Math.PI * t * 2); p.hipY = hy;
  J.place(x, 0, 0, 0, 0.55 * Math.sin(2 * Math.PI * t * 1.0 + 0.4) * sstep(ts / 0.5)); J.pose(p);
}
function camBeach(t) {
  const x = beachX(t), hy = 1.0;
  const S = [
    [0, () => { const a = lerp(-0.7, 0.35, t / 3.4); cam(B.x0 + 4.4 * Math.sin(a), 0.7 + 0.25 * t, 5.6 * Math.cos(a), B.x0, 1.55, 0, 46); }],
    [3.4, () => cam(x + 2.2, 1.1, 7.2, x + 1.2, 1.0, 0, 44)],
    [4.93, () => cam(x - 1.0, 1.4, 8.5, x + 1.3, 0.7, 0, 46)],
    [5.9, () => cam(x + 1.4, 1.5, 7.0, x + 0.6, 0.2, 0, 46)],
    [8.0, () => cam(x + 5.5, 0.55, 3.6, x - 0.2, 0.2, 0, 50)],
    [9.8, () => cam(x - 1.6, 6.2, 3.6, x + 1.4, 0, 0, 52)],
  ];
  pick(S, t)[1]();
}
const cutsBeach = [4.93, 5.9, 8.0, 9.8];

// ================================================================ SCENE 1: ROCKS
const G1 = groups[1];
const RK = { hits: [1.2, 3.0, 5.0], hx: -2.2, chunks: [] }; const ROCKC = 0x9b8878;
{
  const gr = mesh(new THREE.PlaneGeometry(120, 90, 1, 1), mat(0xb08a63, { map: noiseTex('#b08a63', 50, [18, 14]), roughness: 1 }), [0, 0, 0], G1, false, true); gr.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 22; i++) { const a = -Math.PI * (0.1 + 0.8 * i / 21), r = 22 + rnd(i) * 8; const h = 8 + rnd(i + 3) * 16; const m = mesh(new THREE.BoxGeometry(5 + rnd(i + 1) * 5, h, 5 + rnd(i + 2) * 5), mat(0x7a5d48, { map: noiseTex('#7a5d48', 40, [2, 3]) }), [-Math.cos(a) * r * 1.4 - 2, h / 2 - 1, -Math.abs(Math.sin(a)) * r - 6], G1); m.rotation.y = rnd(i) * 3; }
  for (let i = 0; i < 40; i++) { const s = 0.2 + rnd(i * 2) * 0.7; const m = mesh(new THREE.DodecahedronGeometry(s, 0), mat(0x8a7260), [-15 + rnd(i) * 30, s * 0.4, -10 + rnd(i + 70) * 17], G1); if (Math.abs(m.position.x) < 4 && Math.abs(m.position.z) < 3) m.position.z -= 4; }
  for (let i = 0; i < 14; i++) { const a = rnd(i * 4) * 6.28, c = new THREE.Group(); c.position.set(Math.cos(a) * 6, 0, Math.sin(a) * 5 - 5); mesh(new THREE.BoxGeometry(1, 1, 1), mat(0x7a5a3a), [0, 0.5, 0], c); if (i % 4 == 0) G1.add(c); }
  for (let i = 0; i < 20; i++) { // boulder chunks
    const a = rnd(i * 1.7) * 6.283, b = Math.acos(2 * rnd(i * 2.3 + 1) - 1), r = 0.55 + rnd(i) * 0.2;
    const d = V3(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)); const hit = d.x < -0.25 ? 0 : d.y > 0.2 ? 1 : 2; const hi = rnd(i * 3.3) < 0.25 ? 2 : hit;
    const s = 0.42 + rnd(i * 5.1) * 0.22; const m = mesh(new THREE.DodecahedronGeometry(s, 0), mat(ROCKC, { flatShading: true, roughness: 0.95 }), [d.x * r, 1.15 + d.y * r, d.z * r], G1);
    m.rotation.set(rnd(i) * 3, rnd(i + 1) * 3, rnd(i + 2) * 3); RK.chunks.push({ m, p0: m.position.clone(), r0: m.rotation.clone(), hit: hi, d, i });
  }
  for (let i = 0; i < 6; i++) { const m = mesh(new THREE.DodecahedronGeometry(0.5, 0), mat(0x6f6358, { flatShading: true }), [(rnd(i) - 0.5) * 0.6, 0.5 + rnd(i + 3) * 0.3, (rnd(i + 5) - 0.5) * 0.6], G1); RK.chunks.push({ m, p0: m.position.clone(), r0: m.rotation.clone(), hit: 2, d: V3(rnd(i) - 0.5, 0.3, rnd(i + 8) - 0.5).normalize(), i: i + 40 }); }
  RK.core = mesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: 0xffc83a, emissive: 0xffa000, emissiveIntensity: 2.5, roughness: 0.25, metalness: 0.8 }), [0, 1.15, 0], G1);
  RK.coreLight = new THREE.PointLight(0xffb020, 0, 14); RK.coreLight.position.set(0, 1.4, 0.5); G1.add(RK.coreLight);
  RK.hammer = new THREE.Group(); const hh = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.2, 8), mat(0x7a5530), [0, 0.6, 0], RK.hammer); const hd = mesh(new THREE.BoxGeometry(0.2, 0.2, 0.42), mat(0x3a3e48, { metalness: 0.8, roughness: 0.35 }), [0, 1.2, 0], RK.hammer); G1.add(RK.hammer);
  for (const h of RK.hits) { IMPACT.push([11 + h, h > 4 ? 0.28 : 0.15]); }
  const big = [11 + RK.hits[2]];
  RK.hits.forEach((h, i) => { const T0 = 11 + h, P0 = [-1.0, 1.1, 0]; ev({ t: T0, pos: P0, n: 60, sp: 5, up: 1, col: [4, 2.2, 0.6], sz: 0.04, life: 0.5, g: 6 }); ev({ t: T0, pos: [-1, 0.6, 0], n: 40, sp: 3 + i, up: 0.8, col: [0.65, 0.55, 0.45], sz: 0.18, life: 1.4, g: -0.3, bias: [0, 0.5, 0] }); });
  ev({ t: 11 + RK.hits[2] + 0.04, pos: [0, 1.2, 0], n: 120, sp: 8, up: 1, col: [4, 3, 0.8], sz: 0.05, life: 1.6, g: 5 }); ev({ t: 11 + RK.hits[2], pos: [0, 0.3, 0], n: 50, sp: 6, ring: true, col: [0.75, 0.62, 0.5], sz: 0.28, life: 1.6, g: -0.4 });
}
const RS = h => ({ // swing angle b(τ)
  w0: h - 1.0, w1: h - 0.35, h
});
function rockArm(τ) {
  let b = 0.7, e = 0.5, lean = 0.1, lunge = 0, big = false;
  for (let k = 0; k < 3; k++) {
    const h = RK.hits[k], bg = k === 2; const wmax = bg ? 3.9 : 3.5;
    if (τ >= h - 1.0 && τ < h - 0.35) { const w = sstep(rm(h - 1.0, h - 0.35, τ)); b = lerp(0.7, wmax, w); e = lerp(0.5, 0.7, w); lean = lerp(0.1, -0.3, w); }
    else if (τ >= h - 0.35 && τ < h) { const w = eIn(rm(h - 0.35, h, τ)); b = lerp(wmax, 1.2, w); e = lerp(0.7, 0.03, w); lean = lerp(-0.3, 0.65, w); lunge = w * 0.2; }
    else if (τ >= h && τ < h + 0.55) { const w = sstep(rm(h, h + 0.55, τ)); b = lerp(1.2, 0.7, w); e = lerp(0.03, 0.5, w); lean = lerp(0.65, 0.1, w); lunge = (1 - w) * 0.2; }
  }
  return { b, e, lean, lunge };
}
function frameRock(t) {
  const τ = t - T.rock, a = rockArm(τ);
  const p = { tor: a.lean, tilt: -0.15, L: [[0.5 + a.lunge * 1.5, -0.3], [-0.55, -0.15]], A: [[a.b, a.e], [a.b, a.e]], hz: 0.3 };
  if (τ > RK.hits[2] + 1.3) { // roar after the final hit
    const w = sstep(rm(RK.hits[2] + 1.3, RK.hits[2] + 1.9, τ)); const q = { tor: -0.15, tilt: -0.5, L: [[0.4, -0.2], [-0.4, -0.2]], A: [[2.9, 0.4], [2.7, 0.4]], hz: 1.6 }; Object.assign(p, lerpPose(p, q, w));
    RK.hammer.visible = w < 0.5;
  } else RK.hammer.visible = true;
  hero.place(RK.hx + a.lunge, 0, 0, 0); const J = hero.pose(p, 0);
  // hammer attached to hands
  const hp = J.hn[0].clone().add(J.hn[1]).multiplyScalar(0.5).add(hero.g.position);
  RK.hammer.position.set(hp.x, hp.y, 0); RK.hammer.rotation.z = Math.PI - (a.b + a.e * 0.4);
  if (τ > RK.hits[2] + 1.3) { const w = sstep(rm(RK.hits[2] + 1.3, RK.hits[2] + 1.9, τ)); RK.hammer.position.set(RK.hx + 0.6, 0.12 + 0.01, 0.9); RK.hammer.rotation.set(0, 0, Math.PI / 2 - 0.1); RK.hammer.position.lerp(RK.hammer.position, 0); RK.hammer.visible = true; if (w < 1) { RK.hammer.position.lerp(V3(hp.x, hp.y, 0), 1 - w); } }
  // chunks
  for (const c of RK.chunks) {
    const h = RK.hits[c.hit], age = τ - h;
    if (age < 0) { const sh = Math.max(0, 1 - Math.abs(τ - (h - 0.02)) * 8) * 0.03 * Math.sin(τ * 90 + c.i); c.m.position.copy(c.p0).x += sh; c.m.rotation.copy(c.r0); }
    else {
      const aa = Math.min(age, 1.2), v = c.d.clone().multiplyScalar(3.2 + rnd(c.i * 4) * 3); v.y = 2.0 + Math.abs(v.y) * 1.2 + rnd(c.i) * 2; v.x -= 0.5;
      c.m.position.set(c.p0.x + v.x * aa, Math.max(0.3, c.p0.y + v.y * aa - 4.9 * aa * aa), c.p0.z + v.z * aa); c.m.rotation.set(c.r0.x + aa * (3 + c.i % 4), c.r0.y + aa * 2, c.r0.z);
      if (age > 1.2) c.m.position.y = Math.max(0.3, c.m.position.y);
    }
  }
  const reveal = rm(RK.hits[0] + 0.2, RK.hits[1], τ), big = τ > RK.hits[2];
  RK.core.visible = true; RK.core.scale.setScalar(0.55 + 0.45 * reveal); RK.core.rotation.y = τ * 1.5;
  RK.core.position.y = 1.15 + (big ? Math.min(0.15, (τ - RK.hits[2]) * 0.5) : 0);
  RK.core.material.emissiveIntensity = 0.5 + 0.9 * reveal + (big ? 1.2 * Math.exp(-(τ - RK.hits[2]) * 1.5) : 0) + 0.1 * Math.sin(τ * 6);
  RK.coreLight.intensity = (1 + 5 * reveal + (big ? 10 * Math.exp(-(τ - RK.hits[2]) * 2) : 0));
  RK.core.position.y = big ? 1.15 + Math.min(0.5, (τ - RK.hits[2]) * 0.35) : 1.15;
}
function camRock(t) {
  const τ = t - T.rock;
  const S = [
    [0, () => cam(-1.0 + 0.4 * τ * 0.2, 1.2, 8.2, -1.1, 1.35, 0, 52)],
    [2.4, () => cam(2.6 - 0.2 * (τ - 2.4), 1.0, 4.4, -1.4, 1.2, 0, 50)],
    [4.1, () => cam(-4.0, 0.45, 4.6 + (τ - 4.1) * 0.15, -0.6, 1.5, 0, 56)],
    [5.9, () => cam(1.5 + (τ - 5.9) * 0.5, 0.7, 7.5, -0.8, 1.6 + (τ - 5.9) * 0.1, 0, 54)],
  ];
  pick(S, τ)[1]();
}
const cutsRock = [11 + 2.4, 11 + 4.1, 11 + 5.9];

// ================================================================ SCENE 2: PENALTIES
const G2 = groups[2];
const PN = { start: [0, 2.5, 5.0], goalX: 12, tgt: [[2.85, 2.0], [-2.9, 0.3], [0.5, 2.2]], keep: [[-1, 1.3], [1, 1.1], [-1, 1.35]] };
{
  const stripe = tex(256, 256, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#1f7a36' : '#27903f'; g.fillRect(0, i * 32, w, 32); } for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${rnd(i) * 0.06})`; g.fillRect(rnd(i + 1) * w, rnd(i + 2) * h, 2, 2); } }, [12, 5]);
  const p = mesh(new THREE.PlaneGeometry(160, 90), mat(0xffffff, { map: stripe, roughness: 0.95 }), [0, 0, 0], G2, false, true); p.rotation.x = -Math.PI / 2;
  const lm = basic(2.2, 2.2, 2.2); const line = (w, d, x, z) => { const m = mesh(new THREE.PlaneGeometry(w, d), lm, [x, 0.012, z], G2, false, false); m.rotation.x = -Math.PI / 2; };
  line(0.14, 40.3, PN.goalX, 0); line(0.14, 40.3, -4.5, 0); line(16.5, 0.14, 3.75, 20.15); line(16.5, 0.14, 3.75, -20.15); line(0.14, 18.3, PN.goalX - 5.5, 0);
  const spot = mesh(new THREE.CircleGeometry(0.16, 16), lm, [0, 0.013, 0], G2, false, false); spot.rotation.x = -Math.PI / 2;
  const pm2 = mat(0xffffff, { roughness: 0.3 }), X = PN.goalX;
  for (const z of [-3.66, 3.66]) mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.44, 10), pm2, [X, 1.22, z], G2);
  const cb = mesh(new THREE.CylinderGeometry(0.06, 0.06, 7.44, 10), pm2, [X, 2.44, 0], G2); cb.rotation.x = Math.PI / 2;
  const netT = tex(128, 128, (g, w, h) => { g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 16); g.lineTo(w, i * 16); g.stroke(); } });
  const nm = new THREE.MeshBasicMaterial({ map: netT, transparent: true, side: THREE.DoubleSide, alphaTest: 0.1, depthWrite: false, fog: true }); netT.wrapS = netT.wrapT = THREE.RepeatWrapping; netT.repeat.set(8, 3);
  const bg = new THREE.PlaneGeometry(7.32, 2.44, 28, 12); PN.net = bg; const back = new THREE.Mesh(bg, nm); back.rotation.y = -Math.PI / 2; back.position.set(X + 1.9, 1.22, 0); G2.add(back); PN.netBase = bg.attributes.position.array.slice();
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 7.32), nm); roof.rotation.x = Math.PI / 2; roof.rotation.z = Math.PI / 2; roof.position.set(X + 0.95, 2.44, 0); roof.rotation.set(-Math.PI / 2, 0, 0); roof.scale.set(1, 1, 1);
  const roofG = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 7.32), nm); roofG.rotation.set(-Math.PI / 2, 0, Math.PI / 2); roofG.position.set(X + 0.95, 2.44, 0); G2.add(roofG);
  for (const z of [-3.66, 3.66]) { const sd = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.44), nm); sd.position.set(X + 0.95, 1.22, z); G2.add(sd); }
  const ct = tex(512, 128, (g, w, h) => { g.fillStyle = '#0c0f1c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const c = ['#e83a4a', '#f2f2f2', '#3a74ff', '#ffc83a', '#2a2e44'][Math.floor(rnd(i) * 5)]; g.fillStyle = c; g.fillRect(rnd(i + 1) * w, rnd(i + 2) * h, 3, 4); } }, [6, 1]);
  const stand = mesh(new THREE.BoxGeometry(2, 14, 150), mat(0xffffff, { map: ct, emissive: 0x111118, roughness: 1 }), [X + 24, 7, 0], G2, false, false); stand.rotation.z = 0.0;
  const stand2 = mesh(new THREE.BoxGeometry(150, 14, 2), mat(0xffffff, { map: ct }), [0, 7, -38], G2, false, false); const stand3 = mesh(new THREE.BoxGeometry(150, 14, 2), mat(0xffffff, { map: ct }), [0, 7, 38], G2, false, false);
  for (const [fx, fz] of [[-30, -34], [-30, 34], [34, -34], [34, 34]]) { mesh(new THREE.CylinderGeometry(0.4, 0.5, 34, 8), mat(0x555a66), [fx, 17, fz], G2, false, false); const lh = mesh(new THREE.BoxGeometry(4, 2.5, 0.5), basic(7, 7, 6.2), [fx, 33, fz], G2, false, false); lh.lookAt(0, 0, 0); glow(0xffffff, 26, [fx, 33, fz], G2, 0.8); }
  PN.ball = mesh(new THREE.SphereGeometry(0.11, 20, 14), mat(0xffffff, { map: tex(128, 64, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#111'; for (let i = 0; i < 12; i++) { g.beginPath(); g.arc(rnd(i) * w, rnd(i + 4) * h, 9, 0, 6.3); g.fill(); } }), roughness: 0.4 }), [0, 0.11, 0], G2);
  PN.kpg = new THREE.Group(); G2.add(PN.kpg);
  // events
  PN.start.forEach((s, k) => {
    const sc = k === 2 ? 0.4 : 1, tc = k === 2 ? s + 1 + 0 : s + 1.0; // contact at s=1 (real time for kick3 slow after)
    const tc2 = s + 1.0; ev({ t: tc2, pos: [-0.15, 0.1, 0], n: 20, sp: 2.5, up: 0.8, col: [0.5, 0.75, 0.4], sz: 0.07, life: 0.7, g: 6 }); IMPACT.push([tc2, 0.04]);
    const ta = k === 2 ? s + 1 + 0.55 / 0.4 : s + 1.55;
    ev({ t: ta, pos: [PN.goalX + 1.8, PN.tgt[k][1], PN.tgt[k][0]], n: 50, sp: 4, up: 1, col: [3, 3, 3.4], sz: 0.04, life: 0.7, g: 4 }); IMPACT.push([ta, 0.07]);
  });
}
function kickS(τ, k) { const s0 = PN.start[k]; let s = τ - s0; if (k === 2) { s = s < 1.0 ? s : 1.0 + (s - 1.0) * 0.4; } return s; }
const smx = (k, s) => ({ 0: 0.55, 1: 0.55, 2: 0.55 }[k]);
function frameKick(t) {
  const τ = t - T.pen, k = τ < PN.start[1] ? 0 : τ < PN.start[2] ? 1 : 2, s = kickS(τ, k), gx = PN.goalX; const [tz, ty] = PN.tgt[k];
  hero.g.visible = true; keeper.g.visible = true;
  // hero
  let x = -3.3 + 2.4 * clamp(s), p, lift = 0;
  if (s < 0.78) { p = runPose(s * 2 * Math.PI * 1.75, { lean: 0.15, amp: 0.7, e: 1.2, knee: 1.2 }); }
  else {
    const bs = sstep(rm(0.78, 0.9, s)), ks = eIn(rm(0.9, 1.0, s)), ft = sstep(rm(1.0, 1.25, s));
    const run = runPose(0.78 * 2 * Math.PI * 1.75, { lean: 0.15, amp: 0.7, e: 1.2, knee: 1.2 });
    const kickA = lerp(lerp(run.L[0][0], -1.0, bs), 1.2, ks), kickK = lerp(lerp(run.L[0][1], -1.8, bs), -0.12, ks);
    p = { tor: lerp(0.15, -0.12, ks) , tilt: -0.1, L: [[ft > 0 ? lerp(1.2, 1.75, ft) : kickA, ft > 0 ? lerp(-0.12, -0.5, ft) : kickK], [lerp(run.L[1][0], 0.55, bs), -0.18]], A: [[lerp(run.A[0][0], -0.3, bs), 0.4], [lerp(run.A[1][0], 1.1, bs), 0.3]] };
    x = -3.3 + 2.4 + (s > 1 ? 1.6 * (s - 1) : 0);
  }
  if (s > 1.7 && !(k < 2 && false)) { const w = sstep(rm(1.7, 1.95, s)); const q = { tor: -0.1, tilt: -0.3, L: [[0.25, -0.5], [-0.25, -0.5]], A: [[2.8, 0.3], [2.6, 0.3]], hz: 1.7 }; p = lerpPose(p, q, w); lift = 0.35 * Math.abs(Math.sin((s - 1.7) * 4.5)) * w; x += (s - 1.7) * 0.9; }
  p.lift = lift; hero.place(x, 0, 0.05, 0); hero.pose(p, 0);
  // ball
  const B0 = V3(0, 0.11, 0), T1 = 1.0, FT = 0.55; let bx, by, bz, spin = 0;
  if (s < T1) { bx = 0; by = 0.11; bz = 0; }
  else { const q = (s - T1) / FT; if (q <= 1) { bx = lerp(0, gx + 1.7, q); bz = lerp(0, tz, q); by = 0.11 + (ty - 0.11) * q + 4 * 0.45 * q * (1 - q); spin = (s - T1) * 18; } else { const d = s - T1 - FT; bx = gx + 1.7 - 0.28 * (1 - Math.exp(-5 * d)); bz = tz; by = Math.max(0.11, ty - 4.9 * d * d * 1.0); if (by <= 0.11) by = 0.11 + 0.12 * Math.abs(Math.sin((d - Math.sqrt((ty - 0.11) / 4.9)) * 6)) * Math.exp(-(d - 0.5)) * (d > Math.sqrt((ty - 0.11) / 4.9) ? 1 : 0); spin = 10 + d; } }
  PN.ball.position.set(bx, by, bz); PN.ball.rotation.set(spin * 0.5, 0, -spin);
  // net bulge
  const arr = PN.net.attributes.position.array, base = PN.netBase; const dnet = Math.max(0, s - T1 - FT);
  for (let i = 0; i < arr.length; i += 3) { const gy = base[i + 1] + 1.22, gz = base[i]; const d2 = (gy - ty) * (gy - ty) + (gz - tz) * (gz - tz); arr[i + 2] = base[i + 2] + (dnet > 0 ? 0.6 * Math.exp(-dnet * 2.5) * Math.cos(dnet * 11) * Math.exp(-d2 / 1.4) : 0) * -1; }
  PN.net.attributes.position.needsUpdate = true;
  // keeper
  const [kd, kr] = PN.keep[k], ds = rm(1.02, 1.5, s), dv = sstep(ds); const kg = PN.kpg; kg.position.set(gx - 0.3, 0.95 + 0.5 * Math.sin(Math.PI * ds) - 0.65 * ds * (ds > 0 ? 1 : 0), kd * kr * 2.1 * eOut(ds)); kg.rotation.set(kd * 1.4 * dv, 0, 0);
  keeper.g.position.set(0, -0.95, 0); keeper.g.rotation.set(0, Math.PI, 0); if (keeper.g.parent !== kg) kg.add(keeper.g);
  const sway = Math.sin(s * 14) * 0.15;
  const kp = { tor: 0.2, tilt: -0.1, L: [[0.5, -0.8], [-0.5, -0.8]], A: [[lerp(0.9, 2.9, dv), 0.3], [lerp(0.7, 2.9, dv), 0.3]], hz: 2.2 }; if (s < 1) kp.A = [[1.0 + sway, 0.4], [0.8 - sway, 0.4]]; kp.hipY = 0.86 - 0.12 * (s < 1 ? 1 : 0);
  keeper.pose(kp, 0);
  // shoot-out slow-mo: shake
  IMPACT.length;
}
function camPen(t) {
  const τ = t - T.pen, k = τ < PN.start[1] ? 0 : τ < PN.start[2] ? 1 : 2, s = kickS(τ, k), bp = PN.ball.position, hx = hero.g.position.x;
  if (k < 2) {
    if (s < 1.0) cam(hx - 0.5 + 3.2, 1.25, 7.8, hx + 2.0, 0.85, 0, 50);
    else if (s < 1.0 + 0.25) cam(4.8, 1.4, 5.5, 3.5 + bp.x * 0.3, 0.95, bp.z * 0.4, 52);
    else cam(PN.goalX - 2.5 + 0.0, 1.4, (k ? -1 : 1) * 5.5, PN.goalX + 0.8, 1.15, tz0(k) * 0.4, 50);
  } else {
    if (s < 1.0) cam(hx - 3.2, 0.6 + 0.9 * s, 2.4 - 1.2 * s, hx + 2.5, 0.8, 0, 52);
    else { const q = clamp((s - 1.0) / 0.9); cam(lerp(-1.8, 7.0, sstep(q)), 0.5 + 0.8 * q, lerp(1.8, 4.2, q), Math.max(bp.x, 1.0) + 0.5, 0.9 + 0.4 * q, 0.4, lerp(45, 54, q)); }
    if (τ > 7.75) cam(5.5, 1.1, 6.5, hero.g.position.x + 1.5, 1.4, 0, 50);
  }
}
const tz0 = k => PN.tgt[k][0];
const cutsPen = [19 + 1.55 + 0.0, 19 + 4.05, 19 + 5.0 + 0];

// ================================================================ SCENE 3: ROAD
const G3 = groups[3]; const RUN = { v: 5.9 };
{
  const gr = mesh(new THREE.PlaneGeometry(700, 300), mat(0x7a6a3c, { map: noiseTex('#7a6a3c', 40, [60, 24]), roughness: 1 }), [150, -0.02, 0], G3, false, true); gr.rotation.x = -Math.PI / 2;
  const rd = mesh(new THREE.PlaneGeometry(700, 8), mat(0x2a2b33, { map: noiseTex('#2a2b33', 28, [70, 1]), roughness: 0.85 }), [150, 0, 0], G3, false, true); rd.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 60; i++) mesh(new THREE.PlaneGeometry(2.6, 0.18), basic(1.2, 1.1, 0.8), [-30 + i * 6, 0.012, 0], G3, false, false).rotation.x = -Math.PI / 2;
  for (const z of [-3.85, 3.85]) mesh(new THREE.PlaneGeometry(700, 0.16), basic(1.3, 1.3, 1.3), [150, 0.012, z], G3, false, false).rotation.x = -Math.PI / 2;
  for (let i = 0; i < 40; i++) for (const z of [-5.4, 5.4]) { mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.2, 6), mat(0x4a4a56), [-30 + i * 14, 1.6, z], G3); mesh(new THREE.BoxGeometry(0.6, 0.08, 0.1), mat(0xdddddd), [-30 + i * 14, 3.25, z], G3, false, false); }
  for (let i = 0; i < 70; i++) { const side = i % 2 ? 1 : -1, z = side * (9 + rnd(i) * 22), x = -30 + rnd(i + 3) * 400, h = 3 + rnd(i + 5) * 3; mesh(new THREE.CylinderGeometry(0.2, 0.3, h, 6), mat(0x5a4030), [x, h / 2, z], G3); mesh(new THREE.ConeGeometry(1.7 + rnd(i) * 0.8, h * 1.1, 8), mat(0x2b6a3c), [x, h + 0.8, z], G3); }
  for (let i = 0; i < 16; i++) mesh(new THREE.ConeGeometry(30 + rnd(i) * 30, 40 + rnd(i + 1) * 40, 7), mat(0x7a6a88), [-60 + i * 40, 18, (i % 2 ? 1 : -1) * (120 + rnd(i) * 40)], G3, false, false);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(22, 40), basic(3, 2.2, 1.2, { fog: false })); sun.position.set(420, 28, 0); sun.lookAt(0, 0, 0); G3.add(sun); glow(0xff9a50, 200, [415, 28, 0], G3, 0.9);
  for (let i = 0; i < 40; i++) { const t0 = 28 + i * 0.16; ev({ t: t0, pos: [RUN.v * (t0 - 28) - 0.3, 0.05, (i % 2 ? 1 : -1) * 0.08], n: 8, sp: 1.4, up: 0.7, col: [0.65, 0.55, 0.42], sz: 0.14, life: 0.6, g: -1 }); }
  for (let i = 0; i < 50; i++) { const t0 = 28 + i * 0.13; ev({ t: t0, pos: [RUN.v * (t0 - 28) + 3 + rnd(i) * 5, 0.3 + rnd(i + 2) * 2.2, (rnd(i + 4) - 0.5) * 6], n: 5, sp: 0.2, up: 0.1, col: [0.9, 0.8, 0.7], sz: 0.012, life: 0.35, g: 0, st: 18, bias: [-9, 0, 0] }); }
}
function frameRun(t) {
  const τ = t - T.run, x = RUN.v * τ, ph = τ * 2 * Math.PI * 1.55; hero.place(x, 0, 0, 0); hero.pose(runPose(ph, { lean: 0.33, amp: 0.95, arm: 1.05, knee: 1.5 }), 0);
}
function camRun(t) {
  const τ = t - T.run, x = RUN.v * τ;
  const S = [
    [0, () => cam(x + 3.4, 0.45, 2.3, x, 1.0, 0, 46)],
    [1.9, () => cam(x + 0.8 + 0.3 * (τ - 1.9), 1.0, 6.8, x + 1.1, 0.95, 0, 42)],
    [3.5, () => cam(x - 4.6 + 0.2 * (τ - 3.5), 0.8, 0.5, x + 5, 1.1, 0, 52)],
    [4.9, () => cam(x + 1.2, 6.5, 4.4, x + 2.2, 0.4, 0, 50)],
  ]; pick(S, τ)[1]();
}
const cutsRun = [28 + 1.9, 28 + 3.5, 28 + 4.9];

// ================================================================ SCENE 4: MOUNTAIN JUMPS
const G4 = groups[4];
const PIL = [{ c: 0, hw: 4, top: 0 }, { c: 15, hw: 3.5, top: 2.5 }, { c: 33, hw: 3.5, top: 1.0 }, { c: 54, hw: 6, top: 4.0 }];
const JP = { run0: [-2, 3], j: [[1.0, 2.0, 3, 0, 13, 2.5, 4.8], [3.0, 4.1, 17.5, 2.5, 31.5, 1.0, 4.5], [5.1, 6.4, 35.5, 1.0, 52, 4.0, 7.0]] };
{
  const rt2 = noiseTex('#8a6f5a', 45, [2, 6]), rm2 = mat(0xffffff, { map: rt2, roughness: 1, flatShading: true });
  for (const p of PIL) { const g = new THREE.CylinderGeometry(p.hw, p.hw * 1.35, 90 + p.top, 9, 1); const m = mesh(g, rm2, [p.c, p.top - (90 + p.top) / 2, 0], G4); m.rotation.y = p.c; const cap = mesh(new THREE.CylinderGeometry(p.hw * 0.98, p.hw * 1.02, 0.35, 12), mat(0x4f8a3a, { roughness: 1 }), [p.c, p.top - 0.12, 0], G4); }
  for (let i = 0; i < 34; i++) { const z = -18 - rnd(i) * 160, x = -40 + rnd(i + 3) * 200, h = 20 + rnd(i + 4) * 60; mesh(new THREE.CylinderGeometry(3 + rnd(i) * 7, 6 + rnd(i) * 9, h + 60, 8), mat(0x9a8aa0 - (i % 4) * 0x0a0604), [x, h - 30, z], G4, false, false); }
  for (let i = 0; i < 18; i++) { const z = 14 + rnd(i) * 40, x = -20 + rnd(i + 3) * 120; mesh(new THREE.CylinderGeometry(3 + rnd(i) * 5, 6 + rnd(i) * 6, 80, 7), mat(0x8a7a92), [x, -20 - rnd(i + 7) * 10, z], G4, false, false); }
  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(900, 500), new THREE.MeshBasicMaterial({ color: 0xffe2c8, transparent: true, opacity: 0.8, fog: true })); clouds.rotation.x = -Math.PI / 2; clouds.position.set(60, -22, 0); G4.add(clouds);
  for (let i = 0; i < 30; i++) { const c = mesh(new THREE.SphereGeometry(8 + rnd(i) * 10, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe8d4, transparent: true, opacity: 0.85 }), [-30 + rnd(i) * 160, -16 + rnd(i + 2) * 3, -30 + rnd(i + 4) * 70], G4, false, false); c.scale.y = 0.4; }
  const sun = new THREE.Mesh(new THREE.CircleGeometry(20, 40), basic(3, 2.4, 1.3, { fog: false })); sun.position.set(130, 36, -150); sun.lookAt(0, 0, 0); G4.add(sun); glow(0xffa860, 220, [128, 36, -148], G4, 0.85);
  JP.j.forEach((j, i) => { const [, ta, , , xe, ye] = j; const tl = 34.5 + ta; ev({ t: tl, pos: [xe + 0.5, ye + 0.05, 0], n: 40, sp: 7, ring: true, col: [0.9, 0.8, 0.65], sz: 0.2, life: 0.8, g: 0, floor: ye }); ev({ t: tl, pos: [xe + 0.5, ye + 0.1, 0], n: 50, sp: 5, up: 1, col: [3, 2.4, 1], sz: 0.05, life: 0.7, g: 8 }); IMPACT.push([tl, 0.22]); });
}
function frameJump(t) {
  const τ = t - T.jump; const seg = JP.j;
  const grd = x => { for (const p of PIL) if (Math.abs(x - p.c) <= p.hw + 0.3) return p.top; return 0; };
  let x, y = 0, p, yaw = 0, hipY = null;
  const [j1, j2, j3] = seg;
  const runTo = (a, b, ta, tb, tt) => lerp(a, b, clamp((tt - ta) / (tb - ta)));
  if (τ < j1[0]) { x = runTo(-2, 3, 0, 1, τ); y = 0; p = runPose(τ * 2 * Math.PI * 1.7, { lean: 0.3, amp: 0.9 }); }
  else {
    const inJ = seg.findIndex(j => τ >= j[0] && τ < j[1]);
    if (inJ >= 0) { const [ta, tb, x0, y0, x1, y1, pk] = seg[inJ]; const q = (τ - ta) / (tb - ta); x = lerp(x0, x1, q); y = lerp(y0, y1, q) + 4 * (pk - Math.max(y0, y1)) * q * (1 - q) * 1.0; const tuck = Math.sin(Math.PI * q);
      p = { tor: lerp(0.5, 0.2, q), tilt: -0.25, L: [[lerp(1.0, 0.45, q), lerp(-0.2, -0.6, tuck)], [lerp(-0.7, 0.1, q), lerp(-1.4, -0.9, q)]], A: [[lerp(2.4, 0.5, q), 0.15], [lerp(2.9, 1.9, q), 0.15]], hz: 1.7, hipY: 0.9 + 0.1 * tuck }; }
    else {
      let last = -1; for (let i = 0; i < 3; i++) if (τ >= seg[i][1]) last = i;
      const j = seg[last], tl = j[1], nxt = seg[last + 1], dt = τ - tl;
      const xl = j[4], yl = j[5];
      if (nxt && dt < nxt[0] - tl) {
        const runStart = nxt[0] - 0.5;
        if (τ < tl + 0.5) { const w = sstep(rm(0, 0.12, dt)) * (1 - sstep(rm(0.35, 0.5, dt))); const land = { tor: 0.95, tilt: -0.7, L: [[1.4, -2.2], [-0.9, -0.5]], A: [[0.35, 0.55], [-1.1, 0.3]], hz: 1.4 }; const r = runPose(0, { lean: 0.25 }); p = lerpPose(r, land, w); x = xl + 0.9 * eOut(dt / 0.5) * (1 - 0.4); y = yl; if (w > 0.2) p.hipY = undefined; }
        else { const tt = τ; x = lerp(xl + 0.5, nxt[2], clamp((tt - (tl + 0.5)) / (nxt[0] - tl - 0.5))); y = yl; p = runPose(τ * 2 * Math.PI * 1.7, { lean: 0.3, amp: 0.9 }); }
      } else { // final: land, rise, victory
        const land = { tor: 0.95, tilt: -0.7, L: [[1.4, -2.2], [-0.9, -0.5]], A: [[0.35, 0.55], [-1.1, 0.3]], hz: 1.4 }, vic = { tor: -0.08, tilt: -0.25, L: [[0.25, -0.1], [-0.25, -0.1]], A: [[2.85, 0.25], [2.65, 0.25]], hz: 1.8 };
        const w0 = 1 - sstep(rm(0.4, 0.95, dt)); p = lerpPose(vic, land, w0); x = xl + 0.6 + 0.7 * sstep(dt / 1.0); y = yl; if (dt < 0.15) p = lerpPose(runPose(0, {}), land, sstep(dt / 0.15));
      }
    }
  }
  hero.place(x, y, 0, 0); hero.pose(p, 0); JP.hx = x; JP.hy = y;
}
function camJump(t) {
  const τ = t - T.jump, x = hero.g.position.x, y = hero.g.position.y;
  const S = [
    [0, () => cam(x + 3.0, 0.8, 5.6, x + 1.2, 1.1, 0, 46)],
    [1.0, () => cam(x + 1.0, y + 1.4, 11, x + 1.5, y + 0.7, 0, 56)],
    [2.0, () => cam(x - 2.6, y + 0.55, 4.6, x + 0.4, y + 0.8, 0, 50)],
    [3.0, () => cam(x + 0.5, y + 1.2, 11, x + 1.5, y + 0.7, 0, 56)],
    [4.1, () => cam(x + 3.2, y + 0.4, 4.8, x, y + 0.7, 0, 50)],
    [5.1, () => cam(x - 6.5, y + 2.2, 5.5, x + 4, y + 0.3, 0, 56)],
    [6.4, () => cam(x + 4.2, y + 0.3, 5.2, x + 0.3, y + 1.35 + 0.15 * (τ - 6.4), 0, 54)],
  ]; pick(S, τ)[1]();
}
const cutsJump = [34.5 + 1.0, 34.5 + 2.0, 34.5 + 3.0, 34.5 + 4.1, 34.5 + 5.1, 34.5 + 6.4];

// ================================================================ SCENE 5: CRAWL
const G5 = groups[5]; const CR = { v: 1.15, tEnd: 5.4, rise: [5.4, 6.6] }; CR.x = τ => CR.v * Math.min(τ, CR.tEnd) + (τ > CR.tEnd ? 0.7 * sstep((τ - CR.tEnd) / 1.0) : 0);
{
  const gr = mesh(new THREE.PlaneGeometry(300, 200), mat(0x6a5440, { map: noiseTex('#4a3a2c', 35, [50, 30]), roughness: 0.9, metalness: 0 }), [60, 0, 0], G5, false, true); gr.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 14; i++) { const m = mesh(new THREE.CircleGeometry(0.8 + rnd(i) * 1.6, 20), new THREE.MeshStandardMaterial({ color: 0x0c121e, roughness: 0.05, metalness: 0.9 }), [-2 + rnd(i + 1) * 30, 0.015, (rnd(i + 2) - 0.5) * 8], G5, false, true); m.rotation.x = -Math.PI / 2; m.scale.set(1.8, 1, 1); }
  for (let i = 0; i < 9; i++) { const x = 1.6 + i * 2.2; for (const z of [-3.2, 3.2]) mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.0, 6), mat(0x3a2d22), [x, 0.5, z], G5); const wm = new THREE.MeshStandardMaterial({ color: 0x9aa0aa, metalness: 0.9, roughness: 0.3 }); const w = mesh(new THREE.CylinderGeometry(0.012, 0.012, 6.4, 5), wm, [x, 0.9, 0], G5, true, false); w.rotation.x = Math.PI / 2; const w2 = mesh(new THREE.CylinderGeometry(0.012, 0.012, 6.4, 5), wm, [x + 0.12, 0.88, 0], G5, true, false); w2.rotation.x = Math.PI / 2; for (let k = 0; k < 14; k++) { const s = mesh(new THREE.ConeGeometry(0.018, 0.1, 4), wm, [x + (k % 2) * 0.04, 0.92, -3 + k * 0.46], G5, false, false); s.rotation.z = k * 1.3; } }
  for (let i = 0; i < 16; i++) { const m = mesh(new THREE.BoxGeometry(0.9 + rnd(i), 0.4, 0.4), mat(0x3d3226), [(rnd(i) * 60), 0.2, (i % 2 ? 1 : -1) * (2 + rnd(i + 3) * 8)], G5); m.rotation.y = rnd(i) * 3; }
  CR.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.7, 80, 24, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.2, 0.3), transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); CR.beam.position.set(24, 40, 0); G5.add(CR.beam);
  mesh(new THREE.CylinderGeometry(0.5, 0.7, 2.5, 8), mat(0x25252e, { metalness: 0.7, roughness: 0.4 }), [24, 1.25, 0], G5); const bo = mesh(new THREE.SphereGeometry(0.55, 20, 14), basic(5, 3.2, 0.6), [24, 3.0, 0], G5, false, false); glow(0xffb020, 9, [24, 3, 0], G5, 0.7);
  CR.bl = new THREE.PointLight(0xffb020, 60, 40, 1.6); CR.bl.position.set(24, 3, 0); G5.add(CR.bl); CR.lightning = new THREE.PointLight(0xaec4ff, 0, 80); CR.lightning.position.set(8, 20, 6); G5.add(CR.lightning);
  const N = 1400; CR.rain = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xaac4ff, transparent: true, opacity: 0.45, fog: false })); CR.rain.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); CR.rain.frustumCulled = false; CR.rainN = N; G5.add(CR.rain);
  for (let i = 0; i < 12; i++) { const t0 = 42 + 0.4 + i * 0.42, τ = t0 - 42; ev({ t: t0, pos: [CR.x(τ) + 0.95, 0.12, (i % 2 ? 1 : -1) * 0.2], n: 14, sp: 2.2, up: 1, col: [0.07, 0.045, 0.025], sz: 0.07, life: 0.55, g: 8 }); }
  for (let i = 0; i < 4; i++) ev({ t: 42 + 5.5 + i * 0.05, pos: [CR.x(5.5) + 0.2, 0.1, 0], n: 25, sp: 3, up: 1, col: [0.07, 0.045, 0.025], sz: 0.04, life: 0.9, g: 8 });
  ev({ t: 42 + 6.5, pos: [CR.x(6.6) + 0.1, 0.1, 0], n: 40, sp: 6, ring: true, col: [0.12, 0.08, 0.05], sz: 0.05, life: 0.9, g: 0, floor: 0.05 });
}
function frameCrawl(t) {
  const τ = t - T.crawl, x = CR.x(τ), ph = τ * 2 * Math.PI * 0.95;
  const arm = i => { const s = Math.sin(ph + i * Math.PI), b = 0.95 + 0.6 * s, c = 1.5 + 0.05 * s; return [b, c - b]; };
  const leg = i => { const q = Math.sin(ph + i * Math.PI); return [-1.1 + 0.45 * q, -0.1 - 0.55 * Math.max(0, q)]; };
  const crawl = { tor: Math.PI / 2 - 0.12, tilt: -0.2, L: [leg(0), leg(1)], A: [arm(0), arm(1)], hz: 0.9, hipY: 0.22, clamp: true };
  const vic = { tor: -0.06, tilt: -0.35, L: [[0.1, -0.1], [-0.1, -0.1]], A: [[2.9, 0.25], [2.7, 0.25]], hz: 1.9 };
  const kneel = { tor: 0.6, tilt: -0.5, L: [[1.2, -2.0], [-0.8, -0.4]], A: [[0.5, 0.5], [-0.3, 0.3]], hz: 1.3, hipY: 0.55 };
  let p = crawl, yaw = 0; const u = rm(CR.rise[0], CR.rise[1], τ), u2 = rm(CR.rise[1], 7.3, τ);
  if (u > 0) { const w = sstep(Math.min(u, 1)); p = lerpPose(crawl, kneel, w); p.hipY = lerp(0.22, 0.55, w); p.clamp = true; }
  if (τ > CR.rise[1]) { p = lerpPose(kneel, vic, sstep(u2)); p.hipY = undefined; p.clamp = false; p.lift = 0; hero.place(x, 0, 0, 0); hero.pose(p, 0); return; }
  hero.place(x, 0, 0.0, yaw); hero.pose(p, 0);
}
function camCrawl(t) {
  const τ = t - T.crawl, x = CR.x(τ), S = [
    [0, () => cam(x + 1.0, 0.45, 4.6, x + 0.9, 0.3, 0, 46)],
    [1.9, () => cam(x - 2.4, 0.45, 0.4, x + 5, 0.9, 0, 54)],
    [3.5, () => cam(x + 1.0, 4.8, 2.4, x + 0.8, 0.3, 0, 52)],
    [4.7, () => cam(x + 2.8, 0.25, 3.0, x, 0.9 + 0.5 * rm(5.4, 6.6, τ), 0, 50)],
    [6.2, () => cam(x - 6.0 + 0.4 * (τ - 6.2), 1.0, 0.8, x + 7, 1.7, 0, 52)],
  ]; pick(S, τ)[1]();
}
const cutsCrawl = [42 + 1.9, 42 + 3.5, 42 + 4.7, 42 + 6.2];
const LIGHT = [42 + 2.2, 42 + 5.9];

// ================================================================ master frame
const els = { fl: document.getElementById('fl'), title: document.getElementById('title'), day: document.getElementById('day'), dbar: document.getElementById('dbar'), dn: document.getElementById('dn'), dfill: document.getElementById('dfill'), chip: document.getElementById('chip'), cn: document.getElementById('cn'), ct: document.getElementById('ct'), end: document.getElementById('end') };
const tS = els.title.querySelector('.s'), tA = els.title.querySelector('.a'), tB = els.title.querySelector('.b');
const CHIP = [['01', 'SEA', 3.4, 11], ['02', 'ROCK', 11, 19], ['03', 'PITCH', 19, 28], ['04', 'ROAD', 28, 34.5], ['05', 'PEAK', 34.5, 42], ['06', 'MUD', 42, 47.2]];
const ALLCUTS = [...cutsBeach, ...cutsRock, ...cutsPen, ...cutsRun, ...cutsJump, ...cutsCrawl];
function hud(t) {
  let f = 0; for (const [c, a] of CUTS) if (t >= c) f = Math.max(f, a * Math.exp(-(t - c) * 11)); for (const c of ALLCUTS) if (t >= c) f = Math.max(f, 0.45 * Math.exp(-(t - c) * 14));
  for (const [c, a] of IMPACT) if (a > 0.1 && t >= c) f = Math.max(f, a * 1.2 * Math.exp(-(t - c) * 18)); for (const c of LIGHT) if (t >= c) f = Math.max(f, 0.6 * Math.exp(-(t - c) * 6) * (1 + Math.sin((t - c) * 50)) * 0.5);
  els.fl.style.opacity = clamp(f);
  const ti = clamp(t / 0.5) * (1 - rm(3.0, 3.4, t));
  tS.style.opacity = ti; tA.style.opacity = ti * sstep(rm(0.2, 0.7, t)); tA.style.transform = `translateY(${(1 - eOut(rm(0.2, 0.8, t))) * 40}px)`; tB.style.opacity = ti * sstep(rm(0.5, 1.0, t)); tB.style.transform = `skewX(-8deg) scale(${1.25 - 0.25 * eOut(rm(0.5, 1.2, t))})`;
  const dv = sstep(rm(3.4, 3.8, t)) * (1 - sstep(rm(47.0, 47.4, t))); els.day.style.opacity = dv; els.dbar.style.opacity = dv;
  const pr = clamp(t / 47.2), dn = Math.round(1 + 364 * pr); els.dn.textContent = dn; els.dfill.style.width = (pr * 100) + '%';
  let ch = null; for (const c of CHIP) if (t >= c[2] && t < c[3]) ch = c;
  if (ch) { els.chip.style.opacity = sstep(rm(ch[2], ch[2] + 0.3, t)) * (1 - sstep(rm(ch[3] - 0.2, ch[3], t))); els.cn.textContent = ch[0]; els.ct.textContent = ch[1]; } else els.chip.style.opacity = 0;
  const en = sstep(rm(T.end, T.end + 0.6, t)); els.end.style.opacity = en; els.end.style.transform = `translateY(${(1 - eOut(rm(T.end, T.end + 0.8, t))) * 30}px)`;
}
function shake(t) { let a = 0; for (const [c, A] of IMPACT) if (t >= c) a += A * Math.exp(-(t - c) * 8); const h = 0.012; return [Math.sin(t * 41) * (a + h * 0.3), Math.sin(t * 53 + 1) * (a + h * 0.3), Math.sin(t * 29 + 2) * (a * 0.5)]; }

window.NFRAMES = FPS * DUR;
window.setFrame = function (n) {
  const t = n / FPS;
  const si = t < 11 ? 0 : t < 19 ? 1 : t < 28 ? 2 : t < 34.5 ? 3 : t < 42 ? 4 : 5;
  groups.forEach((g, i) => g.visible = i === si);
  if (si !== curSky) applyPreset(si);
  keeper.g.visible = si === 2; PN.kpg.visible = si === 2; RK.hammer.visible = si === 1;
  hero.g.visible = true;
  if (si === 0) {
    frameBeach(t); camBeach(t);
    const wg = G0.userData.wg, p = wg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, waveH(p.getX(i) + 100 - 100 + 0, p.getZ(i), t) - WAT * 0 - WAT + WAT); p.needsUpdate = true; wg.computeVertexNormals();
  }
  else if (si === 1) { frameRock(t); camRock(t); }
  else if (si === 2) { frameKick(t); camPen(t); }
  else if (si === 3) { frameRun(t); camRun(t); }
  else if (si === 4) { frameJump(t); camJump(t); }
  else {
    frameCrawl(t); camCrawl(t);
    const rp = CR.rain.geometry.attributes.position.array, c = camera.position;
    for (let i = 0; i < CR.rainN; i++) { const r1 = rnd(i * 1.3), r2 = rnd(i * 2.7), r3 = rnd(i * 5.1); const x = c.x + (r1 - 0.3) * 22, z = c.z + (r2 - 0.5) * 22 - 4, y = ((r3 * 14 - t * 16) % 14 + 14) % 14; rp[i * 6] = x; rp[i * 6 + 1] = y; rp[i * 6 + 2] = z; rp[i * 6 + 3] = x - 0.06; rp[i * 6 + 4] = y + 0.5; rp[i * 6 + 5] = z; }
    CR.rain.geometry.attributes.position.needsUpdate = true;
    const τ = t - 42; let L = 0; for (const c0 of LIGHT) if (t >= c0) L = Math.max(L, Math.exp(-(t - c0) * 7) * (1 + Math.sin((t - c0) * 60)) * 0.5); CR.lightning.intensity = L * 900; CR.beam.material.opacity = 0.22 + 0.05 * Math.sin(t * 5);
  }
  const hp = hero.g.position; setKey(si, hp.x, hp.y + 0.5, hp.z, si === 4 ? 14 : si === 2 ? 11 : 8);
  if (si === 2) { /* keep ball in light */ }
  const sh = shake(t); camera.position.x += sh[0]; camera.position.y += sh[1]; camera.rotation.z += sh[2] * 0.02;
  camera.position.x += 0; sky.position.copy(camera.position);
  updateParticles(t); hud(t);
  composer.render();
};
document.fonts.ready.then(() => { window.setFrame(0); window.READY = true; });
