// The ring: ELYSION's world, drawn with three.js. The inner surface of an orbital ring curves up
// into the sky ahead; on it stand the Akropolis and the five colonies, each on engineered marble
// terraces around its landmark. Every home on chain has a stable plot in its colony (plot 0 is
// nearest the landmark, like the NFT's plot number), its style sets its shape and its level sets
// its number of floors. Nothing here decides game state: it only draws what the store holds.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { DISTRICTS, levelForUsd } from "./config";
import type { Building } from "./store";

export type Theme = "light" | "dark";

export interface RingCallbacks {
  onSelect: (id: number | null) => void;
  onColony?: (colony: number | null) => void;
}

// ─────────── world layout ───────────
const R = 4800; // ring radius
const W = 4600; // habitable width along the ring's axis (z)
/** Height of the ring's surface at x (it curves up to both sides). */
const groundY = (x: number) => R - Math.sqrt(R * R - x * x);
/** Rotation about z that stands an object upright on the surface at x. */
const tiltAt = (x: number) => Math.asin(x / R);

/** Colony centres (index = contract colony id), the Akropolis at the origin. */
export const COLONY_POS: [number, number][] = [
  [-500, -330], // 0 Heliopolis
  [520, -350], // 1 Astropolis
  [-610, 230], // 2 Neapolis
  [610, 230], // 3 Kallipolis
  [0, 470], // 4 Thalassa
];
const AKRO: [number, number] = [0, -20];
const TERRACE = 74; // half-size of each colony's landmark terrace
const PLOT = 23; // plot grid spacing

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = Math.imul(s ^ (s >>> 15), 2246822519) ^ Math.imul(s ^ (s >>> 13), 3266489917);
    return (s >>> 0) / 4294967296;
  };
}

function distToSegment(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/** Plots of each colony, nearest its landmark first. Deterministic: never reshuffles. */
const PLOTS: [number, number][][] = (() => {
  const out: [number, number][][] = COLONY_POS.map(() => []);
  const jitter = rng(4242);
  const cells: { x: number; z: number; c: number; d: number }[] = [];
  for (let x = -1500; x <= 1500; x += PLOT) {
    for (let z = -1700; z <= 1700; z += PLOT) {
      if (Math.hypot(x - AKRO[0], z - AKRO[1]) < 240) continue; // the Akropolis and its plaza
      let best = 0, bd = Infinity;
      COLONY_POS.forEach(([cx, cz], i) => { const d = Math.hypot(x - cx, z - cz); if (d < bd) { bd = d; best = i; } });
      const [cx, cz] = COLONY_POS[best];
      if (Math.abs(x - cx) < TERRACE + 14 && Math.abs(z - cz) < TERRACE + 14) continue; // landmark terrace
      // keep the processional avenues clear
      if (COLONY_POS.some(([ax, az]) => distToSegment(x, z, AKRO[0], AKRO[1], ax, az) < 20)) continue;
      cells.push({ x: x + (jitter() - 0.5) * 3, z: z + (jitter() - 0.5) * 3, c: best, d: bd });
    }
  }
  cells.sort((a, b) => a.d - b.d);
  for (const k of cells) out[k.c].push([k.x, k.z]);
  return out;
})();

/** World position of plot `p` in colony `c` (beyond the grid, a spiral further out). */
function plotPos(c: number, p: number): [number, number] {
  const list = PLOTS[c];
  if (p < list.length) return list[p];
  const k = p - list.length, a = k * 2.399963, r = 700 + Math.sqrt(k) * 18, [cx, cz] = COLONY_POS[c];
  return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
}

// ─────────── textures and materials ───────────
function noiseTex(size: number, base: [number, number, number], vary: number, repeat: [number, number], seed = 7) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const img = g.createImageData(size, size), r = rng(seed);
  for (let i = 0; i < size * size; i++) {
    const v = (r() - 0.5) * vary;
    img.data[i * 4] = base[0] + v; img.data[i * 4 + 1] = base[1] + v; img.data[i * 4 + 2] = base[2] + v * 0.8; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 40; i++) {
    const x = r() * size, y = r() * size, rad = 10 + r() * size * 0.25, gr = g.createRadialGradient(x, y, 0, x, y, rad), a = r() * 0.08;
    gr.addColorStop(0, r() > 0.5 ? `rgba(255,255,240,${a})` : `rgba(40,50,30,${a})`);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function arcadeTex() {
  const c = document.createElement("canvas");
  c.width = 512; c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#e4e1d6"; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    g.fillStyle = "#d6d3c7"; g.fillRect(0, y + 56, 512, 8);
    for (let col = 0; col < 8; col++) {
      const x = col * 64 + 14;
      g.fillStyle = row % 3 === 2 ? "#5d7356" : "#8c9196";
      g.beginPath(); g.moveTo(x, y + 52); g.lineTo(x, y + 26); g.arc(x + 18, y + 26, 18, Math.PI, 0); g.lineTo(x + 36, y + 52); g.closePath(); g.fill();
      if (row % 3 === 2) { g.fillStyle = "#72895f"; g.fillRect(x - 6, y + 46, 48, 8); }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// ─────────── instanced kit ───────────
const tri = new THREE.Shape();
tri.moveTo(-0.5, 0); tri.lineTo(0.5, 0); tri.lineTo(0, 1); tri.closePath();
const UNIT = {
  box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  col: new THREE.CylinderGeometry(0.5, 0.56, 1, 10).translate(0, 0.5, 0),
  ped: new THREE.ExtrudeGeometry(tri, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5),
  dome: new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  drum: new THREE.CylinderGeometry(0.5, 0.5, 1, 24).translate(0, 0.5, 0),
  cone: new THREE.ConeGeometry(0.5, 1, 7).translate(0, 0.5, 0),
  blob: new THREE.IcosahedronGeometry(0.5, 0).translate(0, 0.5, 0),
  half: new THREE.CylinderGeometry(0.5, 0.5, 1, 20, 1, false, -Math.PI / 2, Math.PI).translate(0, 0.5, 0),
  torus: new THREE.TorusGeometry(0.5, 0.05, 8, 40),
  ball: new THREE.SphereGeometry(0.5, 10, 8),
};
type Geo = keyof typeof UNIT;

type MatKey = "marble" | "marbleWarm" | "stone" | "glass" | "lawn" | "cypress" | "olive" | "gold" | "water" | "greenhouse" | "roofTile" | "accent" | "lantern";

class Kit {
  list = new Map<string, { m: THREE.Matrix4; c?: THREE.Color }[]>();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  put(geo: Geo, mat: MatKey, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, tz = 0, color?: THREE.Color, rx = 0) {
    const key = geo + "|" + mat;
    if (!this.list.has(key)) this.list.set(key, []);
    this.e.set(rx, ry, tz, "ZYX");
    this.q.setFromEuler(this.e);
    this.list.get(key)!.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), this.q.clone(), new THREE.Vector3(sx, sy, sz)), c: color });
    return this.list.get(key)!.length - 1;
  }
  build(group: THREE.Group, mats: Record<MatKey, THREE.Material>, shadows = true) {
    const meshes: Record<string, THREE.InstancedMesh> = {};
    for (const [key, ms] of this.list) {
      const [g, m] = key.split("|") as [Geo, MatKey];
      const mesh = new THREE.InstancedMesh(UNIT[g], mats[m], ms.length);
      ms.forEach((it, i) => { mesh.setMatrixAt(i, it.m); if (it.c) mesh.setColorAt(i, it.c); });
      mesh.castShadow = shadows && m !== "water" && m !== "lawn" && m !== "lantern";
      mesh.receiveShadow = true;
      group.add(mesh);
      meshes[key] = mesh;
    }
    return meshes;
  }
}

// ─────────── components ───────────
function temple(k: Kit, x: number, y: number, z: number, w: number, d: number, colH: number, ry = 0, mat: MatKey = "marble", roof: MatKey = "roofTile", roofColor?: THREE.Color) {
  for (let i = 0; i < 3; i++) k.put("box", "stone", x, y + i * colH * 0.06, z, w + (3 - i) * colH * 0.14, colH * 0.06, d + (3 - i) * colH * 0.14, ry);
  const y0 = y + colH * 0.18, nx = Math.max(4, Math.round(w / (colH * 0.28))), nz = Math.max(6, Math.round(d / (colH * 0.28))), cr = colH * 0.085;
  const c = Math.cos(ry), s = Math.sin(ry), at = (lx: number, lz: number) => [x + lx * c + lz * s, z - lx * s + lz * c];
  for (let i = 0; i < nx; i++) for (const sz of [-1, 1]) { const [px, pz] = at(-w / 2 + cr + ((w - 2 * cr) * i) / (nx - 1), sz * (d / 2 - cr)); k.put("col", mat, px, y0, pz, cr * 2, colH, cr * 2); }
  for (let j = 1; j < nz - 1; j++) for (const sx of [-1, 1]) { const [px, pz] = at(sx * (w / 2 - cr), -d / 2 + cr + ((d - 2 * cr) * j) / (nz - 1)); k.put("col", mat, px, y0, pz, cr * 2, colH, cr * 2); }
  k.put("box", "stone", x, y0, z, w * 0.62, colH * 0.92, d * 0.72, ry);
  k.put("box", mat, x, y0 + colH, z, w + cr, colH * 0.16, d + cr, ry);
  k.put("ped", roofColor ? "accent" : roof, x, y0 + colH * 1.16, z, w + cr, colH * 0.26, d + cr, ry + Math.PI / 2, 0, roofColor);
}
function tholos(k: Kit, x: number, y: number, z: number, r: number, h: number, domeMat: MatKey = "marble", color?: THREE.Color) {
  k.put("drum", "stone", x, y, z, r * 2.4, h * 0.1, r * 2.4);
  const n = 12;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; k.put("col", "marble", x + Math.cos(a) * r, y + h * 0.1, z + Math.sin(a) * r, h * 0.09, h, h * 0.09); }
  k.put("drum", "stone", x, y + h * 0.1, z, r * 1.4, h * 0.9, r * 1.4);
  k.put("drum", "marble", x, y + h * 1.1, z, r * 2.25, h * 0.12, r * 2.25);
  k.put("dome", color ? "accent" : domeMat, x, y + h * 1.22, z, r * 2.1, r * 1.3, r * 2.1, 0, 0, color);
}
const cypress = (k: Kit, x: number, y: number, z: number, r: () => number, s = 1) => { const h = (12 + r() * 10) * s; k.put("cone", "cypress", x, y, z, h * 0.2, h, h * 0.2); };
const olive = (k: Kit, x: number, y: number, z: number, r: () => number, s = 1) => { const h = (6 + r() * 4) * s; k.put("blob", "olive", x, y + h * 0.35, z, h * 1.2, h * 0.9, h * 1.2, r() * 3); k.put("col", "stone", x, y, z, 0.6, h * 0.4, 0.6); };

/** Muted colony accents (the same as the NFT image and the site). */
export const ACCENTS = ["#c9a96a", "#8e97b8", "#c08f7c", "#7f9f82", "#6fa3a8"];

// ─────────── the scene ───────────
interface HomeRef { id: number; x: number; y: number; z: number; tilt: number; entries: { key: string; i: number; m: THREE.Matrix4 }[] }

export class RingScene {
  private renderer!: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private host!: HTMLElement;
  private mats!: Record<MatKey, THREE.Material>;
  private homesGroup = new THREE.Group();
  private homeMeshes: Record<string, THREE.InstancedMesh> = {};
  private homes = new Map<number, HomeRef>();
  private known = new Map<number, number>(); // id -> floors drawn
  private growing = new Map<number, { t: number; from: number }>();
  private pickIds: number[] = []; // instance index of the pick mesh -> building id
  private pickKey = "";
  private selected: number | null = null;
  private selRing!: THREE.Mesh;
  private mine = new THREE.Group();
  private fx: { obj: THREE.Object3D; t: number; life: number; step: (o: THREE.Object3D, p: number) => void }[] = [];
  private clouds: { s: THREE.Sprite; speed: number }[] = [];
  private birds!: { mesh: THREE.InstancedMesh; off: THREE.Vector3[]; n: number };
  private ship!: { g: THREE.Group; active: boolean; t: number; curve: THREE.CatmullRomCurve3; onArrive: () => void };
  private sun!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private skyMat!: THREE.ShaderMaterial;
  private colonyLights: THREE.PointLight[] = [];
  private fly: { p0: THREE.Vector3; t0: THREE.Vector3; p1: THREE.Vector3; t1: THREE.Vector3; start: number; dur: number } | null = null;
  private clock = new THREE.Clock();
  private raf = 0;
  private alive = true;
  private reduced = false;
  private phone = false;
  private labels: { el: HTMLElement; pos: THREE.Vector3 }[] = [];
  private me = "";
  private theme: Theme = "light";
  private lastBuildings: Building[] = [];
  private resizeObs?: ResizeObserver;

  constructor(private cb: RingCallbacks) {}

  /** Returns false when this device can't draw WebGL (the HTML game still works). */
  init(el: HTMLElement, theme: Theme): boolean {
    this.host = el;
    this.phone = el.clientWidth < 700;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      return false;
    }
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio, this.phone ? 1.5 : 2));
    r.setSize(el.clientWidth, el.clientHeight);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    el.appendChild(r.domElement);
    r.domElement.style.touchAction = "none";

    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.35;
    this.scene.fog = new THREE.FogExp2(0xdccfac, 0.00012);
    this.camera = new THREE.PerspectiveCamera(this.phone ? 50 : 36, el.clientWidth / el.clientHeight, 5, 60000);

    this.makeMaterials();
    this.makeRing();
    this.makeSky();
    this.makeLights();
    this.makeAkropolis();
    DISTRICTS.forEach((_, i) => this.makeColony(i));
    this.makeAvenues();
    this.makeDistant();
    this.makeLife();
    this.scene.add(this.homesGroup, this.mine);
    this.selRing = new THREE.Mesh(new THREE.RingGeometry(13, 15.5, 48), new THREE.MeshBasicMaterial({ color: 0xffe3a8, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }));
    this.selRing.visible = false;
    this.scene.add(this.selRing);

    this.controls = new OrbitControls(this.camera, r.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 60, maxDistance: 3200, minPolarAngle: 0.3, maxPolarAngle: 1.36, screenSpacePanning: false, panSpeed: 0.7, rotateSpeed: 0.5 });
    this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    const v = this.worldView();
    this.camera.position.copy(v.pos);
    this.controls.target.copy(v.tgt);
    this.controls.addEventListener("change", () => this.clampTarget());
    this.setTheme(theme);

    // taps select a home (or a colony); a drag never does
    let down: [number, number] | null = null;
    r.domElement.addEventListener("pointerdown", (e) => (down = [e.clientX, e.clientY]));
    r.domElement.addEventListener("pointerup", (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
      this.pick(e.clientX, e.clientY);
    });
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(el);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.loop();
    return true;
  }

  destroy() {
    this.alive = false;
    cancelAnimationFrame(this.raf);
    this.resizeObs?.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.controls?.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry && !Object.values(UNIT).includes(m.geometry as never)) m.geometry.dispose();
    });
    Object.values(this.mats ?? {}).forEach((m) => m.dispose());
    this.renderer?.dispose();
    this.renderer?.domElement.remove();
  }

  private onVisibility = () => {
    if (!document.hidden && this.alive) { this.clock.getDelta(); cancelAnimationFrame(this.raf); this.loop(); }
  };

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  // ─────────── building the world ───────────
  private makeMaterials() {
    const marbleTex = noiseTex(256, [231, 229, 220], 14, [1, 1]);
    this.mats = {
      marble: new THREE.MeshStandardMaterial({ color: 0xffffff, map: marbleTex, roughness: 0.62 }),
      marbleWarm: new THREE.MeshStandardMaterial({ color: 0xf3e8d2, map: marbleTex, roughness: 0.6 }),
      stone: new THREE.MeshStandardMaterial({ color: 0xcfcbbd, map: marbleTex, roughness: 0.8 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x3b4d55, roughness: 0.15, metalness: 0.4, emissive: 0xffc98a, emissiveIntensity: 0 }),
      lawn: new THREE.MeshStandardMaterial({ color: 0x7d9a62, roughness: 1 }),
      cypress: new THREE.MeshStandardMaterial({ color: 0x2f4a32, roughness: 0.95, flatShading: true }),
      olive: new THREE.MeshStandardMaterial({ color: 0x7f9672, roughness: 0.95, flatShading: true }),
      gold: new THREE.MeshStandardMaterial({ color: 0xc5b28a, roughness: 0.35, metalness: 0.85 }),
      water: new THREE.MeshStandardMaterial({ color: 0x4fa3a6, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.92 }),
      greenhouse: new THREE.MeshPhysicalMaterial({ color: 0xdfeee8, roughness: 0.1, transmission: 0.6, transparent: true, opacity: 0.55 }),
      roofTile: new THREE.MeshStandardMaterial({ color: 0xb9ab8f, roughness: 0.7 }),
      accent: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.2 }),
      lantern: new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffc46b, emissiveIntensity: 0.6 }),
    };
  }

  private makeRing() {
    const geo = new THREE.CylinderGeometry(R, R, W + 500, this.phone ? 480 : 720, 40, true);
    geo.rotateX(Math.PI / 2);
    geo.translate(0, R, 0);
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), r = rng(3);
    const a = new THREE.Color(0x5d7c41), b = new THREE.Color(0x86a356), c2 = new THREE.Color(0x48663a), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), ang = Math.atan2(x, R - y);
      const n = Math.sin(ang * 23 + z * 0.004) * 0.5 + Math.sin(ang * 61 - z * 0.011) * 0.3 + (r() - 0.5) * 0.3;
      tmp.copy(a).lerp(n > 0 ? b : c2, Math.min(1, Math.abs(n)));
      col.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.BackSide }));
    ground.receiveShadow = true;
    this.scene.add(ground);
    // monumental rim walls: tiers of arcades, curving up with the ring
    const t = arcadeTex();
    [[0, 700, 1], [1, 520, 0.95]].forEach(([tier, h, shade]) => {
      for (const side of [-1, 1]) {
        const ring = new THREE.RingGeometry(R - h - tier * 200, R, this.phone ? 480 : 720, 1);
        const p = ring.attributes.position, uv = ring.attributes.uv;
        for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); uv.setXY(i, (Math.atan2(y, x) / (Math.PI * 2)) * 26, (R - Math.hypot(x, y)) / 150); }
        const tex = t.clone(); tex.needsUpdate = true; tex.repeat.set(1, 1 / 8); tex.anisotropy = 8;
        const wall = new THREE.Mesh(ring, new THREE.MeshStandardMaterial({ color: new THREE.Color(shade * 0.92, shade * 0.86, shade * 0.74), map: tex, roughness: 0.86, side: THREE.DoubleSide }));
        wall.position.set(0, R, side * (W / 2 + 250 - tier * 140));
        wall.receiveShadow = true;
        this.scene.add(wall);
      }
    });
  }

  private makeSky() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sun: { value: new THREE.Vector3(-0.62, 0.3, -0.72).normalize() }, night: { value: 0 } },
      vertexShader: "varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `uniform vec3 sun; uniform float night; varying vec3 vd;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
        void main(){ float y = clamp(vd.y*.5+.5,0.,1.);
          vec3 day = mix(vec3(.97,.86,.66), vec3(.72,.74,.70), smoothstep(.48,.72,y));
          day = mix(day, vec3(.26,.35,.40), smoothstep(.76,1.,y));
          vec3 dusk = mix(vec3(.30,.27,.33), vec3(.09,.12,.20), smoothstep(.45,.8,y));
          dusk = mix(dusk, vec3(.03,.05,.09), smoothstep(.8,1.,y));
          vec3 c = mix(day, dusk, night);
          float s = max(dot(vd,sun),0.);
          c += mix(vec3(1.,.93,.8), vec3(.75,.82,1.), night) * (pow(s,600.)*2. + pow(s,12.)*mix(.18,.05,night));
          float st = step(.9985, h(floor(vd*420.))) * smoothstep(.55,.9,y) * night;
          c += vec3(st);
          gl_FragColor = vec4(c,1.); }`,
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(40000, 48, 24), this.skyMat));
  }

  private makeLights() {
    this.hemi = new THREE.HemisphereLight(0xf2e2c2, 0x485733, 0.62);
    // golden hour: a low warm sun from the far left, long soft shadows
    const sun = (this.sun = new THREE.DirectionalLight(0xffcf8c, 3.1));
    sun.position.set(-0.62, 0.3, -0.72).multiplyScalar(2600);
    sun.castShadow = true;
    const sz = this.phone ? 1024 : 2048;
    sun.shadow.mapSize.set(sz, sz);
    Object.assign(sun.shadow.camera, { left: -1100, right: 1100, top: 900, bottom: -900, near: 100, far: 6500 });
    sun.shadow.bias = -0.0018;
    sun.shadow.normalBias = 2.5;
    this.scene.add(this.hemi, sun, sun.target);
  }

  private groupAt(x: number, z: number) {
    const g = new THREE.Group();
    g.position.set(x, groundY(x) - 0.5, z);
    g.rotation.z = tiltAt(x);
    this.scene.add(g);
    return g;
  }

  private terrace(k: Kit, size: number, levels: number, lvH: number, shrink: number) {
    let top = 0;
    for (let i = 0; i < levels; i++) {
      const s = size * (1 - shrink * i), y = i * lvH;
      k.put("box", "stone", 0, y - (i ? 0 : 6), 0, s, lvH + (i ? 0 : 6), s * 0.86);
      k.put("box", "lawn", 0, y + lvH, 0, s - 7, 0.5, s * 0.86 - 7);
      for (const sz of [-1, 1]) k.put("box", "marble", 0, y + lvH, (sz * s * 0.86) / 2, s + 1.2, 1.1, 1.2);
      for (const sx of [-1, 1]) k.put("box", "marble", (sx * s) / 2, y + lvH, 0, 1.2, 1.1, s * 0.86);
      const sw = size > 200 ? 34 : 22;
      for (let st = 0; st < 8; st++) k.put("box", "marble", 0, y + (st * lvH) / 8, s * 0.43 + (8 - st) * 1.6, sw, lvH / 8, 1.8);
      top = y + lvH;
    }
    return top;
  }

  private makeAkropolis() {
    const k = new Kit(), g = this.groupAt(AKRO[0], AKRO[1]), r = rng(1);
    const y = this.terrace(k, 230, 5, 9, 0.16);
    temple(k, 0, y, -8, 50, 90, 24);
    temple(k, 0, y, 58, 32, 14, 14);
    for (const sx of [-1, 1]) { k.put("box", "stone", sx * 44, y, 34, 5, 5, 5); k.put("col", "gold", sx * 44, y + 5, 34, 2.4, 10, 2.4); }
    for (let i = 0; i < 10; i++) cypress(k, -66 + i * 14.5, y, -68, r, 1.1);
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; cypress(k, Math.cos(a) * 200, 0, Math.sin(a) * 175, r, 1.2); }
    k.build(g, this.mats);
    this.labels.push({ el: null as unknown as HTMLElement, pos: new THREE.Vector3(AKRO[0], groundY(AKRO[0]) + 150, AKRO[1]) });
  }

  private makeColony(i: number) {
    const [cx, cz] = COLONY_POS[i], k = new Kit(), g = this.groupAt(cx, cz), r = rng(100 + i);
    const acc = new THREE.Color(ACCENTS[i]);
    const warm: MatKey = i === 0 ? "marbleWarm" : "marble";
    const y = this.terrace(k, TERRACE * 2, 2, 7, 0.28);
    let lift = 70;
    if (i === 0) {
      k.put("box", warm, 0, y, 0, 26, 3, 26);
      k.put("box", warm, 0, y + 3, 0, 7, 64, 7, Math.PI / 4);
      k.put("cone", warm, 0, y + 67, 0, 9, 7, 9);
      k.put("torus", "gold", 0, y + 54, 0, 32, 32, 32);
      k.put("dome", "gold", 0, y + 74, 0, 6, 6, 6);
      temple(k, -38, y, 6, 18, 28, 10, Math.PI / 2, warm, "roofTile", acc);
      lift = 110;
    } else if (i === 1) {
      tholos(k, 0, y, 6, 15, 14, "marble", acc);
      ([[-36, -24, 70], [36, -22, 56], [0, -44, 86]] as const).forEach(([tx, tz, h]) => {
        k.put("drum", "marble", tx, y, tz, 7, h, 7); k.put("drum", "stone", tx, y + h, tz, 11, 3, 11); k.put("dome", "gold", tx, y + h + 3, tz, 10, 8, 10);
      });
      lift = 120;
    } else if (i === 2) {
      for (let s = 0; s < 6; s++) k.put("half", s % 2 ? "marble" : "stone", 0, y, -6, 70 - s * 9.5, 2.3 * (s + 1), 70 - s * 9.5, Math.PI);
      k.put("box", "marble", 0, y, 26, 44, 10, 7);
      k.put("ped", "accent", 0, y + 10, 26, 44, 5, 7, 0, 0, acc);
      for (let s = 0; s < 6; s++) olive(k, -42 + s * 17, y, 40, r);
      lift = 60;
    } else if (i === 3) {
      k.put("drum", "marble", 0, y, 0, 50, 4, 50);
      k.put("dome", "greenhouse", 0, y + 4, 0, 48, 36, 48);
      for (let s = 0; s < 9; s++) { const a = (s / 9) * Math.PI * 2; olive(k, Math.cos(a) * 13, y + 4, Math.sin(a) * 13, r, 0.8); }
      for (let s = 0; s < 8; s++) { const a = (s / 8) * Math.PI * 2; k.put("box", "stone", Math.cos(a) * 36, y, Math.sin(a) * 36, 3, 4, 3); k.put("col", "gold", Math.cos(a) * 36, y + 4, Math.sin(a) * 36, 1.6, 6, 1.6); }
      lift = 80;
    } else {
      k.put("box", "water", 0, y + 0.2, 0, 76, 0.5, 56);
      tholos(k, 0, y, 0, 9, 10, "marble", acc);
      for (let s = 0; s < 4; s++) k.put("box", "marble", -30 + s * 20, y, 32, 3, 1.4, 14);
      // canals around the terrace
      k.put("box", "water", 0, -0.2, TERRACE + 12, TERRACE * 2.6, 0.5, 9);
      for (const sx of [-1, 1]) k.put("box", "water", sx * (TERRACE + 12), -0.2, 0, 9, 0.5, TERRACE * 2.2);
      lift = 60;
    }
    for (let s = 0; s < 16; s++) cypress(k, -TERRACE + (TERRACE * 2 * s) / 15, 0, TERRACE * 0.86 + 12, r, 0.85);
    k.build(g, this.mats);
    const light = new THREE.PointLight(0xffd9a0, 0, 260, 1.6);
    light.position.set(0, y + 40, 0);
    g.add(light);
    this.colonyLights[i] = light;
    this.labels.push({ el: null as unknown as HTMLElement, pos: new THREE.Vector3(cx, groundY(cx) + lift, cz) });
  }

  private makeAvenues() {
    const k = new Kit(), g = new THREE.Group();
    for (const [cx, cz] of COLONY_POS) {
      const dx = cx - AKRO[0], dz = cz - AKRO[1], len = Math.hypot(dx, dz), ang = Math.atan2(dx, dz), n = Math.round(len / 18);
      for (let i = 0; i <= n; i++) {
        const t = i / n, px = AKRO[0] + dx * t, pz = AKRO[1] + dz * t;
        if (Math.hypot(px - AKRO[0], pz - AKRO[1]) < 125 || Math.hypot(px - cx, pz - cz) < TERRACE + 8) continue;
        const py = groundY(px);
        k.put("box", "marble", px, py - 0.6, pz, 13, 1, 19, ang, tiltAt(px));
        if (i % 2) for (const s of [-1, 1]) { const qx = px + Math.cos(ang) * s * 12; cypress(k, qx, groundY(qx), pz - Math.sin(ang) * s * 12, rng(i * 31 + (s > 0 ? 1 : 2)), 0.8); }
      }
    }
    k.build(g, this.mats);
    this.scene.add(g);
  }

  private makeDistant() {
    const k = new Kit(), g = new THREE.Group(), r = rng(99);
    for (let c = 0; c < (this.phone ? 50 : 80); c++) {
      const side = c % 2 ? 1 : -1, ang = side * (0.22 + r() * 0.9 * (c % 7 === 0 ? 1.8 : 1));
      const cz = (r() - 0.5) * (W - 300), size = 90 + r() * 240, count = 8 + Math.floor(r() * 26);
      const on = (a: number) => [R * Math.sin(a), R - Math.cos(a) * R] as const;
      for (let i = 0; i < count; i++) {
        const lz = cz + (r() - 0.5) * size, la = ang + ((r() - 0.5) * size) / R, h = r() < 0.08 ? 90 + r() * 170 : 8 + r() * 16;
        const [px, py] = on(la);
        if (h > 60) k.put("drum", "marble", px, py, lz, 8, h, 8, 0, la);
        else k.put("box", "marble", px, py, lz, 14 + r() * 16, h, 12 + r() * 14, r() * 3, la);
      }
      for (let i = 0; i < 10; i++) { const la = ang + ((r() - 0.5) * size * 1.4) / R, [px, py] = on(la); k.put("blob", "olive", px, py, cz + (r() - 0.5) * size * 1.4, 26, 22, 26, 0, la); }
    }
    k.build(g, this.mats, false);
    this.scene.add(g);
  }

  private makeLife() {
    const cloudTex = (() => {
      const c = document.createElement("canvas"); c.width = c.height = 256;
      const g = c.getContext("2d")!, r = rng(5);
      for (let i = 0; i < 26; i++) { const x = 60 + r() * 136, y = 90 + r() * 70, rad = 30 + r() * 50, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const r = rng(12);
    for (let i = 0; i < (this.phone ? 16 : 28); i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.5 + r() * 0.35 }));
      const ang = (r() - 0.5) * 1.4, alt = 300 + r() * 800;
      s.position.set(Math.sin(ang) * (R - alt), R - Math.cos(ang) * (R - alt), -W / 2 + r() * W * 0.9);
      const sc = 600 + r() * 1000;
      s.scale.set(sc, sc * 0.55, 1);
      this.scene.add(s);
      this.clouds.push({ s, speed: 4 + r() * 6 });
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, -1, 0.25, -0.4, 0, 0, 0.3, 0, 0, 0, 1, 0.25, -0.4, 0, 0, 0.3], 3));
    bg.computeVertexNormals();
    const n = 34, mesh = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0xf6f4ee, side: THREE.DoubleSide, fog: true }), n);
    this.scene.add(mesh);
    const off = [...Array(n)].map((_, i) => new THREE.Vector3((r() - 0.5) * 90, (r() - 0.5) * 30, (i / n) * 140 + r() * 20));
    this.birds = { mesh, off, n };
    // the supply ship: flies in when the city buys (decorative; the purchase itself is on chain)
    const sg = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CapsuleGeometry(4, 26, 6, 14), this.mats.marble); hull.rotation.x = Math.PI / 2; sg.add(hull);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(30, 0.8, 7), this.mats.marble); wing.position.z = 4; sg.add(wing);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.8, 6, 6), this.mats.gold); fin.position.set(0, 4, 10); sg.add(fin);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff3d6 })); glow.position.z = 18; sg.add(glow);
    sg.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
    sg.visible = false;
    this.scene.add(sg);
    this.ship = { g: sg, active: false, t: 0, curve: new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(1, 1, 1)]), onArrive: () => {} };
  }

  // ─────────── homes (from chain state) ───────────
  /** Draw every building the store holds. New homes rise; homes that gained a level grow. */
  sync(buildings: Building[], animate: boolean, me = this.me) {
    this.me = me;
    this.lastBuildings = buildings;
    if (animate && !this.reduced) {
      for (const b of buildings) {
        const floors = this.floorsOf(b), was = this.known.get(b.id);
        if (was === undefined) this.growing.set(b.id, { t: 0, from: 0 });
        else if (floors > was) { this.growing.set(b.id, { t: 0, from: was / floors }); this.sparkle(b.id, 0xffe3a8, 18); }
      }
    }
    this.known.clear();
    for (const b of buildings) this.known.set(b.id, this.floorsOf(b));
    this.rebuildHomes(buildings);
    if (this.selected) this.placeSelRing(this.selected);
  }

  reset() {
    this.known.clear();
    this.growing.clear();
    this.select(null);
    this.flyHome(true);
  }

  private floorsOf(b: Building) {
    return Math.min(10, levelForUsd(b.claimedUsd)); // every level adds a floor; drawn up to 10
  }

  private rebuildHomes(buildings: Building[]) {
    const k = new Kit(), refs = new Map<number, HomeRef>();
    const pickKey = "box|stone";
    const pickIds: number[] = [];
    const mine = new Kit();
    for (const b of buildings) {
      const [x, z] = plotPos(b.district, b.plot);
      const y = groundY(x), tilt = tiltAt(x);
      const ref: HomeRef = { id: b.id, x, y, z, tilt, entries: [] };
      const before = new Map([...k.list].map(([key, l]) => [key, l.length]));
      this.drawHome(k, b, x, y, z, tilt);
      for (const [key, l] of k.list) for (let i = before.get(key) ?? 0; i < l.length; i++) ref.entries.push({ key, i, m: l[i].m });
      pickIds.push(b.id);
      refs.set(b.id, ref);
      if (this.me && b.owner.toLowerCase() === this.me.toLowerCase()) mine.put("torus", "gold", x, y + 0.6, z, 30, 30, 30, 0, tilt, undefined, Math.PI / 2);
    }
    // swap in the new meshes
    this.homesGroup.children.forEach((m) => (m as THREE.InstancedMesh).dispose());
    this.homesGroup.clear();
    this.homeMeshes = k.build(this.homesGroup, this.mats);
    this.mine.children.forEach((m) => (m as THREE.InstancedMesh).dispose());
    this.mine.clear();
    mine.build(this.mine, this.mats, false);
    this.homes = refs;
    this.pickIds = pickIds;
    this.pickKey = pickKey;
    // homes still rising start from their animated scale
    for (const [id, g] of this.growing) this.applyGrow(id, g.from);
  }

  private drawHome(k: Kit, b: Building, x: number, y: number, z: number, tilt: number) {
    const r = rng(b.id * 7919);
    const floors = this.floorsOf(b), acc = new THREE.Color(ACCENTS[b.district]);
    const ry = Math.round(r() * 3) * (Math.PI / 2) + (r() - 0.5) * 0.08;
    const FH = 3.6;
    // local frame: up = ring normal at x
    const up = new THREE.Vector3(-Math.sin(tilt), Math.cos(tilt), 0);
    const at = (h: number) => [x + up.x * h, y + up.y * h, z + up.z * h] as const;
    const P = (geo: Geo, mat: MatKey, h: number, sx: number, sy: number, sz: number, rot = ry, c?: THREE.Color, dx = 0, dz = 0) => {
      const [px, py, pz] = at(h);
      const cs = Math.cos(rot), sn = Math.sin(rot), ox = dx * cs + dz * sn, oz = -dx * sn + dz * cs;
      // offsets lie in the tangent plane (the tilted x, and z)
      return k.put(geo, mat, px + ox * Math.cos(tilt), py + ox * Math.sin(tilt), pz + oz, sx, sy, sz, rot, tilt, c);
    };
    const style = b.style;
    const w = style === 1 ? 9 : style === 0 ? 15 : 12, d = style === 1 ? 9 : style === 0 ? 12 : 16;
    P("box", "stone", -0.4, w + 6, 1.4, d + 6); // podium (also the pick target)
    if (style === 2) {
      // temple: cella with a colonnade, one storey per level, pediment in the colony accent
      const H = floors * FH;
      P("box", "glass", 1, w - 4, H, d - 4);
      for (let f = 1; f <= floors; f++) P("box", "marble", 1 + f * FH - 0.7, w + 0.8, 0.9, d + 0.8);
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]) P("col", "marble", 1, 1.3, H, 1.3, ry, undefined, (cx * w) / 2, (cz * d) / 2);
      P("ped", "accent", 1 + H + 0.2, w + 1, 4.5, d + 1, ry + Math.PI / 2, acc);
    } else {
      const H = floors * FH;
      P("box", "glass", 1, w - 1.6, H, d - 1.6);
      for (let f = 0; f <= floors; f++) P("box", "marble", 1 + f * FH - (f ? 0.8 : 0), w + (f === floors ? 2.4 : 0.6), f === floors ? 1.2 : 0.8, d + (f === floors ? 2.4 : 0.6));
      for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P("box", "marble", 1, 1, H, 1, ry, undefined, (cx * (w - 1)) / 2, (cz * (d - 1)) / 2);
      if (style === 1) {
        P("drum", "marble", 1 + H + 1.2, 7, 2, 7);
        P("dome", "accent", 1 + H + 3.2, 7.4, 5.5, 7.4, ry, acc);
        P("col", "gold", 1 + H + 8, 0.3, 4, 0.3);
      } else {
        P("box", "accent", 1 + H + 1.2, w * 0.45, 0.6, d * 0.7, ry, acc, w * 0.18, 0); // roof canopy
        P("box", "water", 0.6, w * 0.5, 0.4, 4, ry, undefined, 0, d / 2 + 4); // pool
      }
    }
    // invites: gold lanterns along the podium (cosmetic)
    for (let i = 0; i < Math.min(3, b.invites); i++) {
      P("col", "gold", 1, 0.25, 4.5, 0.25, ry, undefined, -w / 2 - 2 + i * 3, d / 2 + 2.4);
      P("ball", "lantern", 5.6, 1.3, 1.3, 1.3, ry, undefined, -w / 2 - 2 + i * 3, d / 2 + 2.4);
    }
    // a garden for every home: olive trees and cypresses around the podium, a clipped hedge
    const plant = (dx: number, dz: number, kind: number, s = 1) => {
      const cs = Math.cos(ry), sn = Math.sin(ry), ox = dx * cs + dz * sn, oz = -dx * sn + dz * cs;
      const qx = x + ox * Math.cos(tilt), qy = y + ox * Math.sin(tilt), qz = z + oz;
      if (kind === 0) cypress(k, qx, qy, qz, r, 0.62 * s);
      else olive(k, qx, qy, qz, r, 0.75 * s);
    };
    plant(-w / 2 - 4.5, -d / 2 - 3, r() < 0.5 ? 0 : 1);
    if (r() < 0.75) plant(w / 2 + 4, d / 2 + 3.5, r() < 0.6 ? 1 : 0, 0.9);
    if (r() < 0.5) plant(w / 2 + 4.5, -d / 2 - 2, 0, 0.85);
    P("box", "lawn", -0.2, w + 5, 1.6, 1.4, ry, undefined, 0, -d / 2 - 2.4); // hedge
  }

  private applyGrow(id: number, s: number) {
    const ref = this.homes.get(id);
    if (!ref) return;
    const up = new THREE.Vector3(0, Math.cos(ref.tilt), Math.sin(ref.tilt));
    const base = new THREE.Vector3(ref.x, ref.y, ref.z);
    const m = new THREE.Matrix4(), t1 = new THREE.Matrix4(), sc = new THREE.Matrix4(), t2 = new THREE.Matrix4(), rot = new THREE.Matrix4(), irot = new THREE.Matrix4();
    rot.makeRotationZ(ref.tilt);
    irot.copy(rot).invert();
    const e = Math.max(0.001, s);
    sc.makeScale(1, e, 1);
    t1.makeTranslation(base.x, base.y, base.z);
    t2.makeTranslation(-base.x, -base.y, -base.z);
    const grow = new THREE.Matrix4().multiplyMatrices(t1, rot).multiply(sc).multiply(irot).multiply(t2);
    void up;
    const touched = new Set<string>();
    for (const en of ref.entries) {
      const mesh = this.homeMeshes[en.key];
      if (!mesh) continue;
      m.multiplyMatrices(grow, en.m);
      mesh.setMatrixAt(en.i, m);
      touched.add(en.key);
    }
    touched.forEach((key) => (this.homeMeshes[key].instanceMatrix.needsUpdate = true));
  }

  // ─────────── selection and camera ───────────
  private pick(cx: number, cy: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    // nearest home whose footprint is close to where the ray meets the ground (no precision taps)
    const hits = ray.intersectObjects(this.homesGroup.children, false);
    let best: number | null = null;
    if (hits.length) {
      const p = hits[0].point;
      let bd = 30;
      for (const ref of this.homes.values()) { const d = Math.hypot(ref.x - p.x, ref.z - p.z); if (d < bd) { bd = d; best = ref.id; } }
    }
    if (best) { this.select(best); this.cb.onSelect(best); return; }
    // otherwise a colony terrace or the Akropolis
    const plane = ray.ray;
    for (let i = 0; i < COLONY_POS.length; i++) {
      const [x, z] = COLONY_POS[i];
      const c = new THREE.Vector3(x, groundY(x) + 20, z);
      if (plane.distanceToPoint(c) < TERRACE * 1.2) { this.cb.onColony?.(i); return; }
    }
    this.select(null);
    this.cb.onSelect(null);
  }

  select(id: number | null) {
    this.selected = id;
    if (id) this.placeSelRing(id);
    else this.selRing.visible = false;
  }

  private placeSelRing(id: number) {
    const ref = this.homes.get(id);
    if (!ref) { this.selRing.visible = false; return; }
    this.selRing.position.set(ref.x - Math.sin(ref.tilt) * 1.2, ref.y + 1.2, ref.z);
    this.selRing.rotation.set(-Math.PI / 2, 0, ref.tilt, "ZYX");
    this.selRing.visible = true;
  }

  private worldView() {
    return this.phone
      ? { pos: new THREE.Vector3(0, 560, 1500), tgt: new THREE.Vector3(0, 40, -260) }
      : { pos: new THREE.Vector3(60, 330, 1420), tgt: new THREE.Vector3(0, 80, -330) };
  }

  private clampTarget() {
    const t = this.controls.target;
    t.x = Math.max(-1500, Math.min(1500, t.x));
    t.z = Math.max(-1900, Math.min(1900, t.z));
    t.y = groundY(t.x) + Math.min(90, Math.max(0, t.y - groundY(t.x)));
  }

  private flyToPoint(pos: THREE.Vector3, tgt: THREE.Vector3, dur = 1.6, instant = false) {
    if (instant || this.reduced) {
      this.camera.position.copy(pos);
      this.controls.target.copy(tgt);
      this.fly = null;
      return;
    }
    this.fly = { p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1: pos, t1: tgt, start: performance.now(), dur };
  }

  /** The whole ring. */
  flyHome(instant = false) {
    const v = this.worldView();
    this.flyToPoint(v.pos, v.tgt, 1.6, instant);
  }

  /** A colony's district. */
  flyToColony(i: number, instant = false) {
    const [x, z] = COLONY_POS[i];
    const c = new THREE.Vector3(x, groundY(x) + 20, z);
    const off = this.phone ? new THREE.Vector3(0, 420, 470) : new THREE.Vector3(-40, 230, 380);
    this.flyToPoint(c.clone().add(off), c.clone().add(new THREE.Vector3(this.phone ? 0 : 80, 0, this.phone ? 70 : 0)), 1.6, instant); // the card is on the right: the colony sits left of centre
  }

  /** One home, close up. */
  flyTo(id: number) {
    const ref = this.homes.get(id);
    if (!ref) return;
    const c = new THREE.Vector3(ref.x, ref.y + 12, ref.z);
    const off = this.phone ? new THREE.Vector3(0, 120, 150) : new THREE.Vector3(-50, 70, 110);
    this.flyToPoint(c.clone().add(off), c.clone().add(new THREE.Vector3(this.phone ? 0 : 28, 0, this.phone ? 30 : 0)));
  }

  getCamera() {
    return { pos: this.camera.position.toArray(), tgt: this.controls.target.toArray() };
  }
  setCamera(c: { pos: number[]; tgt: number[] }) {
    this.camera.position.fromArray(c.pos);
    this.controls.target.fromArray(c.tgt);
  }

  /** HTML labels that follow the colonies: [Akropolis, colony 0..4]. */
  /** Inscriptions: words that rise from a place in the world and fade (an event, seen where it
   *  happened). `host` is an HTML layer over the canvas. */
  private inscriptions: { el: HTMLElement; pos: THREE.Vector3; start: number; life: number }[] = [];
  private inscriptionHost: HTMLElement | null = null;
  setInscriptionHost(el: HTMLElement | null) {
    this.inscriptionHost = el;
  }
  inscribe(at: { colony: number } | { home: number }, title: string, sub: string, color: string) {
    if (!this.inscriptionHost) return;
    let pos: THREE.Vector3 | null = null;
    if ("colony" in at) {
      const [x, z] = COLONY_POS[at.colony];
      pos = new THREE.Vector3(x, groundY(x) + 34, z);
    } else {
      const ref = this.homes.get(at.home);
      if (ref) pos = new THREE.Vector3(ref.x, ref.y + 26, ref.z);
    }
    if (!pos) return;
    const el = document.createElement("div");
    el.className = "inscription";
    el.style.setProperty("--c", color);
    const t = document.createElement("b");
    t.textContent = title;
    const s = document.createElement("span");
    s.textContent = sub;
    el.append(t, s);
    this.inscriptionHost.appendChild(el);
    // several at one place stack upward
    const busy = this.inscriptions.filter((i) => i.pos.distanceTo(pos!) < 40).length;
    pos.y += busy * 18;
    this.inscriptions.push({ el, pos, start: performance.now(), life: this.reduced ? 2600 : 4200 });
  }

  setLabels(els: (HTMLElement | null)[]) {
    els.forEach((el, i) => { if (this.labels[i]) this.labels[i].el = el as HTMLElement; });
  }

  // ─────────── events ───────────
  /** A purchase: the supply ship flies to the first colony, light pulses on every colony that got the token. */
  celebrate(colonies: number[]) {
    if (this.reduced || !colonies.length) { colonies.forEach((c) => this.pulse(c)); return; }
    const [x, z] = COLONY_POS[colonies[0]];
    const end = new THREE.Vector3(x + 30, groundY(x) + 40, z - 10);
    this.ship.curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-300, 2200, -5200), new THREE.Vector3(-200, 1100, -2400), new THREE.Vector3((x - 60) / 2, 260, (z - 300) / 2), end.clone().add(new THREE.Vector3(0, 60, -40)), end,
    ]);
    this.ship.t = 0;
    this.ship.active = true;
    this.ship.g.visible = true;
    this.ship.onArrive = () => colonies.forEach((c) => this.pulse(c));
  }

  private pulse(c: number) {
    const [x, z] = COLONY_POS[c];
    const ring = new THREE.Mesh(new THREE.RingGeometry(20, 24, 64), new THREE.MeshBasicMaterial({ color: 0xfff1cf, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    ring.position.set(x, groundY(x) + 16, z);
    ring.rotation.set(-Math.PI / 2, 0, tiltAt(x), "ZYX");
    this.scene.add(ring);
    this.fx.push({ obj: ring, t: 0, life: 2.2, step: (o, p) => { o.scale.setScalar(1 + p * 6); ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - p); } });
    const light = this.colonyLights[c];
    if (light) { light.intensity = 1600; this.fx.push({ obj: light, t: 0, life: 2.5, step: (_, p) => (light.intensity = 1600 * (1 - p) + this.baseColonyLight(c)) }); }
    this.sparkleAt(new THREE.Vector3(x, groundY(x) + 30, z), 0xfff1cf, 40, 90);
  }

  /** Lantern sparks over a home that just invited someone. */
  burstAt(id: number) {
    this.sparkle(id, 0xffd58a, 30);
  }

  private sparkle(id: number, color: number, n: number) {
    const ref = this.homes.get(id);
    if (ref) this.sparkleAt(new THREE.Vector3(ref.x, ref.y + 20, ref.z), color, n, 26);
  }

  private sparkleAt(p: THREE.Vector3, color: number, n: number, spread: number) {
    if (this.reduced) return;
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), vel: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) { pos.set([p.x, p.y, p.z], i * 3); vel.push(new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * spread * 0.9, (Math.random() - 0.5) * spread)); }
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 3.2, transparent: true, depthWrite: false, sizeAttenuation: true }));
    this.scene.add(pts);
    this.fx.push({ obj: pts, t: 0, life: 1.6, step: (o, pr) => {
      const a = (o as THREE.Points).geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < n; i++) a.setXYZ(i, p.x + vel[i].x * pr, p.y + vel[i].y * pr - 20 * pr * pr, p.z + vel[i].z * pr);
      a.needsUpdate = true;
      ((o as THREE.Points).material as THREE.PointsMaterial).opacity = 1 - pr;
    } });
  }

  /** The colony leading the Games keeps a restrained gold light on its monument. */
  private leader = -1;
  setLeader(c: number) {
    this.leader = c;
    this.colonyLights.forEach((l, i) => (l.intensity = this.baseColonyLight(i)));
  }
  private baseColonyLight(i: number) {
    return i === this.leader ? 700 : this.theme === "dark" ? 250 : 0;
  }

  setTheme(theme: Theme) {
    this.theme = theme;
    const night = theme === "dark";
    this.skyMat.uniforms.night.value = night ? 1 : 0;
    this.sun.color.set(night ? 0xb8c8ff : 0xffcf8c);
    this.sun.intensity = night ? 0.55 : 3.1;
    this.hemi.color.set(night ? 0x3a4a66 : 0xf2e2c2);
    this.hemi.groundColor.set(night ? 0x1c2418 : 0x485733);
    this.hemi.intensity = night ? 0.5 : 0.62;
    (this.scene.fog as THREE.FogExp2).color.set(night ? 0x1d2532 : 0xdccfac);
    this.scene.environmentIntensity = night ? 0.12 : 0.35;
    (this.mats.glass as THREE.MeshStandardMaterial).emissiveIntensity = night ? 0.55 : 0;
    (this.mats.lantern as THREE.MeshStandardMaterial).emissiveIntensity = night ? 2.2 : 0.6;
    this.renderer.toneMappingExposure = night ? 1.25 : 1.12;
    this.setLeader(this.leader);
  }

  // ─────────── loop ───────────
  private loop = () => {
    if (!this.alive || document.hidden) return;
    const dt = Math.min(this.clock.getDelta(), 0.05), t = this.clock.elapsedTime;
    if (this.fly) {
      // timed by the clock, so a slow device still arrives on time
      const p = Math.min((performance.now() - this.fly.start) / 1000 / this.fly.dur, 1), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      this.camera.position.lerpVectors(this.fly.p0, this.fly.p1, e);
      this.controls.target.lerpVectors(this.fly.t0, this.fly.t1, e);
      if (p >= 1) this.fly = null;
    }
    this.controls.update();
    for (const [id, g] of this.growing) {
      g.t += dt / 0.9;
      const p = Math.min(1, g.t), back = 1.70158, ease = 1 + (back + 1) * Math.pow(p - 1, 3) + back * Math.pow(p - 1, 2);
      this.applyGrow(id, g.from + (1 - g.from) * ease);
      if (p >= 1) this.growing.delete(id);
    }
    if (!this.reduced) {
      for (const c of this.clouds) { c.s.position.z += c.speed * dt; if (c.s.position.z > W / 2) c.s.position.z = -W / 2; }
      const base = new THREE.Vector3(Math.sin(t * 0.05) * 600, 300 + Math.sin(t * 0.3) * 20, -1100 + ((t * 30) % 2200));
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0)), sc = new THREE.Vector3(), v = new THREE.Vector3();
      for (let i = 0; i < this.birds.n; i++) {
        const o = this.birds.off[i];
        v.set(base.x + o.x + Math.sin(t * 0.7 + i) * 6, base.y + o.y + Math.sin(t * 1.3 + i) * 3, base.z - o.z);
        const flap = 0.4 + Math.abs(Math.sin(t * 7 + i)) * 0.9;
        sc.set(3.2, 3.2 * flap, 3.2);
        this.birds.mesh.setMatrixAt(i, m4.compose(v, q, sc));
      }
      this.birds.mesh.instanceMatrix.needsUpdate = true;
      (this.mats.water as THREE.MeshStandardMaterial).color.setHSL(0.5, 0.36, 0.45 + Math.sin(t * 1.4) * 0.015);
    }
    if (this.ship.active) {
      this.ship.t += dt / 6;
      const u = Math.min(1, this.ship.t), e = 1 - Math.pow(1 - u, 2.2), p = this.ship.curve.getPointAt(e), p2 = this.ship.curve.getPointAt(Math.min(e + 0.01, 1));
      this.ship.g.position.copy(p);
      this.ship.g.lookAt(p2.x * 2 - p.x, p2.y * 2 - p.y, p2.z * 2 - p.z);
      if (u >= 1) { this.ship.active = false; this.ship.onArrive(); setTimeout(() => (this.ship.g.visible = false), 1500); }
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.t += dt;
      const p = Math.min(1, f.t / f.life);
      f.step(f.obj, p);
      if (p >= 1) {
        if (!(f.obj as THREE.Light).isLight) { this.scene.remove(f.obj); ((f.obj as THREE.Mesh).geometry as THREE.BufferGeometry | undefined)?.dispose(); }
        this.fx.splice(i, 1);
      }
    }
    this.renderer.render(this.scene, this.camera);
    // labels follow their places; fade when behind the camera or off screen
    const v = new THREE.Vector3(), w = this.host.clientWidth, h = this.host.clientHeight;
    const camD = this.camera.position.distanceTo(this.controls.target);
    for (const l of this.labels) {
      if (!l.el) continue;
      v.copy(l.pos).project(this.camera);
      // hidden behind the camera, off screen, or where they would run into the masthead
      const sy = (-v.y * 0.5 + 0.5) * h;
      const vis = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && sy > (w < 700 ? 230 : 250);
      l.el.style.opacity = vis ? (camD < 260 ? "0.25" : "1") : "0";
      l.el.style.pointerEvents = vis ? "auto" : "none";
      l.el.style.transform = `translate(${((v.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * h).toFixed(1)}px) translate(-50%, -100%)`;
    }
    const now = performance.now();
    for (let i = this.inscriptions.length - 1; i >= 0; i--) {
      const ins = this.inscriptions[i], p = (now - ins.start) / ins.life;
      if (p >= 1) { ins.el.remove(); this.inscriptions.splice(i, 1); continue; }
      v.copy(ins.pos).project(this.camera);
      const rise = this.reduced ? 0 : p * 46;
      const fade = p < 0.12 ? p / 0.12 : p > 0.75 ? (1 - p) / 0.25 : 1;
      ins.el.style.opacity = v.z < 1 ? fade.toFixed(3) : "0";
      ins.el.style.transform = `translate(${((v.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * h - rise).toFixed(1)}px) translate(-50%, -100%)`;
    }
    this.raf = requestAnimationFrame(this.loop);
  };
}
