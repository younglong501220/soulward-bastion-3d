// 3D 戰場：把 Battle 的狀態畫出來、處理點擊與鏡頭、播特效與音效。
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { gamePause } from "../../pauseControl";
import { sound } from "../../audio/kingdomSound";
import { Battle, TILE, type BattleEvent, type Enemy, type Projectile, type Tower } from "../core/battle";
import type { LevelDef } from "../data/levels";
import { TOWERS, type TowerKind } from "../data/towers";
import { buildCamp, buildCastleGate, buildEnemy, buildRock, buildSpawnGate, buildTower, buildTree, mat, type EnemyVisual, type TowerVisual } from "./models";

export interface SelectedTowerInfo {
  id: number;
  kind: TowerKind;
  level: number;
  name: string;
  damage: string;
  range: number;
  fireRate: number;
  upgradeCost: number | null;
  nextName: string | null;
  sellValue: number;
  kills: number;
}

export interface HudSnapshot {
  gold: number;
  lives: number;
  maxLives: number;
  wave: number;
  totalWaves: number;
  phase: Battle["phase"];
  nextWaveIn: number | null;
  earlyBonus: number;
  buildKind: TowerKind | null;
  selectedCell: { c: number; r: number } | null;
  selectedTower: SelectedTowerInfo | null;
  speed: 1 | 2 | 3;
  kills: number;
}

export interface ViewCallbacks {
  onHud: (hud: HudSnapshot) => void;
  onToast: (text: string, alert?: boolean) => void;
  onResult: (won: boolean, lives: number, maxLives: number) => void;
  onWebglError: (reason: string) => void;
}

interface Vfx {
  kind: "ring" | "spark" | "pillar" | "flash";
  mesh: THREE.Mesh;
  vel?: THREE.Vector3;
  age: number;
  life: number;
  grow?: number;
}

interface TowerEntry {
  tower: Tower;
  vis: TowerVisual;
  level: number;
  bounce: number;
  recoil: number;
}

interface EnemyEntry {
  enemy: Enemy;
  vis: EnemyVisual;
  phase: number;
  heading: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(name);
  } catch {
    return true;
  }
}

function disposeObject(obj: THREE.Object3D, sharedOk = true): void {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    if (!sharedOk && m.material) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((x) => x.dispose());
    }
  });
}

const _v = new THREE.Vector3();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.2);
const _hit = new THREE.Vector3();

export class BattleView {
  readonly battle: Battle;
  private container: HTMLElement;
  private cb: ViewCallbacks;
  private soft: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private timer = new THREE.Timer();
  private raf = 0;
  private disposed = false;
  private contextLost = false;
  private elapsed = 0;

  private towerViews = new Map<number, TowerEntry>();
  private enemyViews = new Map<number, EnemyEntry>();
  private projViews = new Map<number, THREE.Object3D>();
  private vfx: Vfx[] = [];

  private cursor: THREE.Mesh;
  private selectMarker: THREE.Mesh;
  private rangeRing: THREE.Mesh;
  private rangeDisc: THREE.Mesh;
  private castle: THREE.Group | null = null;
  private leafGeo = new THREE.BufferGeometry();
  private leafMeta: Array<{ vy: number; phase: number }> = [];

  private sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private arrowGeo = new THREE.BoxGeometry(0.06, 0.06, 0.7);
  private orbGeo = new THREE.IcosahedronGeometry(0.22, 1);
  private shellGeo = new THREE.SphereGeometry(0.26, 10, 8);
  private ringGeo = new THREE.RingGeometry(0.4, 0.72, 32);

  private buildKind: TowerKind | null = null;
  private selectedCell: { c: number; r: number } | null = null;
  private selectedTowerId: number | null = null;
  private speed: 1 | 2 | 3 = 1;
  private hudTimer = 0;
  private lastHudKey = "";
  private shake = 0;
  private downPos = { x: 0, y: 0, id: -1 };
  private baseDistance = 40;
  private portrait = false;
  private rotateLeft = 0;
  private floatLayer: HTMLDivElement;
  private floatPool: HTMLDivElement[] = [];
  private floats: Array<{ el: HTMLDivElement; pos: THREE.Vector3; age: number; life: number }> = [];

  constructor(container: HTMLElement, level: LevelDef, speed: 1 | 2 | 3, cb: ViewCallbacks) {
    this.container = container;
    this.cb = cb;
    this.speed = speed;
    this.battle = new Battle(level);
    this.soft = detectSoftwareWebGL();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    try {
      this.renderer = new THREE.WebGLRenderer({ antialias: !this.soft, powerPreference: "high-performance" });
    } catch {
      throw new Error("這台裝置開不了 3D 畫面（WebGL）。");
    }
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(this.soft ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.soft;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const dom = this.renderer.domElement;
    dom.style.display = "block";
    dom.style.width = "100%";
    dom.style.height = "100%";
    dom.style.touchAction = "none";
    container.appendChild(dom);

    this.floatLayer = document.createElement("div");
    this.floatLayer.className = "float-layer";
    container.appendChild(this.floatLayer);

    this.scene.background = new THREE.Color(0x9fd0ee);
    this.scene.fog = new THREE.Fog(0x9fd0ee, 60, 120);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.5, 260);
    this.controls = new OrbitControls(this.camera, dom);
    this.controls.enableDamping = !this.soft;
    this.controls.dampingFactor = 0.08;
    // 電腦：左鍵拖曳旋轉、右鍵（或 Shift＋左鍵）拖曳移動、滾輪縮放
    this.controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    this.controls.rotateSpeed = 0.8;
    this.controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    this.controls.screenSpacePanning = false;
    this.controls.minPolarAngle = 0.3;
    this.controls.maxPolarAngle = 1.12;

    // 選取與範圍提示
    this.cursor = new THREE.Mesh(
      new THREE.RingGeometry(TILE * 0.5, TILE * 0.62, 4, 1),
      new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    );
    this.cursor.rotation.x = -Math.PI / 2;
    this.cursor.rotation.z = Math.PI / 4;
    this.cursor.visible = false;
    this.scene.add(this.cursor);
    this.selectMarker = this.cursor.clone();
    this.selectMarker.material = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false });
    this.scene.add(this.selectMarker);
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    this.rangeRing.rotation.x = -Math.PI / 2;
    this.rangeRing.visible = false;
    this.scene.add(this.rangeRing);
    this.rangeDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false }));
    this.rangeDisc.rotation.x = -Math.PI / 2;
    this.rangeDisc.visible = false;
    this.scene.add(this.rangeDisc);

    this.setupLights();
    this.setupBoard(level);
    this.setupLeaves();
    this.frameCamera(true);

    dom.addEventListener("pointerdown", this.onDown);
    dom.addEventListener("pointermove", this.onMove);
    dom.addEventListener("pointerup", this.onUp);
    dom.addEventListener("pointerleave", this.onLeave);
    dom.addEventListener("contextmenu", this.onContext);
    dom.addEventListener("webglcontextlost", this.onLost);
    dom.addEventListener("webglcontextrestored", this.onRestored);
    window.addEventListener("resize", this.onResize);

    if (!this.soft) this.renderer.compile(this.scene, this.camera);
    this.emitHud(true);
    this.tick();
  }

  /* ------------------------------ 場景 ------------------------------ */

  private setupLights(): void {
    this.scene.add(new THREE.HemisphereLight(0xcfe9ff, 0x4d6b2f, 0.9));
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.8);
    sun.position.set(-22, 38, 18);
    sun.castShadow = !this.soft;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    const d = 30;
    Object.assign(sun.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 5, far: 100 });
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0xbfd8ff, 0.45);
    fill.position.set(20, 14, -16);
    this.scene.add(fill);
  }

  private setupBoard(level: LevelDef): void {
    const b = this.battle;
    // 外圍草地
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ color: 0x5f9a3c, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 格子：空地用草皮方塊、路用泥土方塊，一次畫完（InstancedMesh）
    const grassCells: Array<[number, number]> = [];
    const pathCells: Array<[number, number]> = [];
    for (let r = 0; r < b.rows; r++)
      for (let c = 0; c < b.cols; c++) {
        if (b.cellType(c, r) === 1) pathCells.push([c, r]);
        else grassCells.push([c, r]);
      }
    const grassGeo = new THREE.BoxGeometry(TILE * 0.95, 0.3, TILE * 0.95);
    const grass = new THREE.InstancedMesh(grassGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), grassCells.length);
    const pathGeo = new THREE.BoxGeometry(TILE, 0.22, TILE);
    const path = new THREE.InstancedMesh(pathGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), pathCells.length);
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    grassCells.forEach(([c, r], i) => {
      const p = b.cellCenter(c, r);
      m4.makeTranslation(p.x, 0.1, p.z);
      grass.setMatrixAt(i, m4);
      const shade = ((c * 7 + r * 13) % 5) * 0.02;
      col.setRGB(0.42 + shade, 0.62 + shade, 0.27 + shade * 0.5, THREE.SRGBColorSpace);
      grass.setColorAt(i, col);
    });
    pathCells.forEach(([c, r], i) => {
      const p = b.cellCenter(c, r);
      m4.makeTranslation(p.x, 0.04, p.z);
      path.setMatrixAt(i, m4);
      const shade = ((c * 5 + r * 3) % 4) * 0.025;
      col.setRGB(0.74 + shade, 0.6 + shade, 0.42 + shade, THREE.SRGBColorSpace);
      path.setColorAt(i, col);
    });
    grass.receiveShadow = true;
    path.receiveShadow = true;
    this.scene.add(grass, path);

    // 路上的小石子
    const pebbleGeo = new THREE.DodecahedronGeometry(0.12, 0);
    const pebbles = new THREE.InstancedMesh(pebbleGeo, mat(0x8c7a62), pathCells.length * 3);
    let k = 0;
    pathCells.forEach(([c, r]) => {
      const p = b.cellCenter(c, r);
      for (let j = 0; j < 3; j++) {
        const ox = (((c * 31 + r * 17 + j * 7) % 19) / 19 - 0.5) * TILE * 0.8;
        const oz = (((c * 13 + r * 29 + j * 11) % 23) / 23 - 0.5) * TILE * 0.8;
        m4.makeTranslation(p.x + ox, 0.17, p.z + oz);
        pebbles.setMatrixAt(k++, m4);
      }
    });
    this.scene.add(pebbles);

    // 裝飾格
    level.props.forEach(([c, r, kind], i) => {
      const p = b.cellCenter(c, r);
      const obj = kind === "tree" ? buildTree(1 + (i % 3) * 0.12, i) : kind === "rock" ? buildRock(1.1, i) : buildCamp();
      obj.position.set(p.x, 0.25, p.z);
      this.scene.add(obj);
    });

    // 地圖外圍的樹林
    const halfW = (b.cols * TILE) / 2;
    const halfD = (b.rows * TILE) / 2;
    let seed = 0;
    for (let x = -halfW - 6; x <= halfW + 6; x += 3.4) {
      for (const zSide of [-1, 1]) {
        // 靠鏡頭這一側只種一排、離遠一點，才不會擋住地圖
        for (let row = 0; row < (zSide < 0 ? 3 : 1); row++) {
          seed++;
          const z = zSide * (halfD + (zSide < 0 ? 2.4 : 5.5) + row * 3.2) + ((seed * 37) % 10) / 10 - 0.5;
          if (this.nearPathEnd(x, z)) continue;
          const t = buildTree(1.1 + ((seed * 13) % 7) * 0.08, seed);
          t.position.set(x + ((seed * 53) % 10) / 10 - 0.5, 0, z);
          this.scene.add(t);
        }
      }
    }
    for (let z = -halfD - 2; z <= halfD + 2; z += 3.4) {
      for (const xSide of [-1, 1]) {
        for (let row = 0; row < 2; row++) {
          seed++;
          const x = xSide * (halfW + 2.4 + row * 3.2);
          if (this.nearPathEnd(x, z)) continue;
          const t = buildTree(1.1 + ((seed * 13) % 7) * 0.08, seed);
          t.position.set(x, 0, z + ((seed * 29) % 10) / 10 - 0.5);
          this.scene.add(t);
        }
      }
    }

    // 出口與城門
    b.paths.forEach((pts, i) => {
      const first = level.paths[i][0];
      const p = b.cellCenter(first[0], first[1]);
      const gate = buildSpawnGate();
      const dir = Math.atan2(pts[2].x - pts[1].x, pts[2].z - pts[1].z);
      gate.position.set(p.x - Math.sin(dir) * TILE * 0.6, 0, p.z - Math.cos(dir) * TILE * 0.6);
      gate.rotation.y = dir;
      this.scene.add(gate);
      // 路延伸到地圖外
      const ext = new THREE.Mesh(new THREE.BoxGeometry(TILE, 0.2, TILE * 2.4), new THREE.MeshStandardMaterial({ color: 0xa8865a, roughness: 1 }));
      ext.position.set(p.x - Math.sin(dir) * TILE * 1.6, 0.02, p.z - Math.cos(dir) * TILE * 1.6);
      ext.rotation.y = dir;
      ext.receiveShadow = true;
      this.scene.add(ext);
    });
    const endCell = level.paths[0][level.paths[0].length - 1];
    const endP = b.cellCenter(endCell[0], endCell[1]);
    const mainPts = b.paths[0];
    const last = mainPts[mainPts.length - 1];
    const prev = mainPts[mainPts.length - 2];
    const dirEnd = Math.atan2(last.x - prev.x, last.z - prev.z);
    this.castle = buildCastleGate();
    this.castle.position.set(endP.x + Math.sin(dirEnd) * TILE * 1.1, 0, endP.z + Math.cos(dirEnd) * TILE * 1.1);
    this.castle.rotation.y = dirEnd + Math.PI;
    this.scene.add(this.castle);
    const extEnd = new THREE.Mesh(new THREE.BoxGeometry(TILE, 0.2, TILE * 1.4), new THREE.MeshStandardMaterial({ color: 0xa8865a, roughness: 1 }));
    extEnd.position.set(endP.x + Math.sin(dirEnd) * TILE * 0.9, 0.02, endP.z + Math.cos(dirEnd) * TILE * 0.9);
    extEnd.rotation.y = dirEnd;
    this.scene.add(extEnd);
  }

  private nearPathEnd(x: number, z: number): boolean {
    for (const pts of this.battle.paths) {
      for (const p of [pts[0], pts[pts.length - 1]]) {
        if (Math.hypot(p.x - x, p.z - z) < 5.5) return true;
      }
    }
    return false;
  }

  private setupLeaves(): void {
    const n = this.soft ? 60 : 160;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 60;
      pos[i * 3 + 1] = Math.random() * 14;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
      this.leafMeta.push({ vy: 0.5 + Math.random() * 0.7, phase: Math.random() * 6.28 });
    }
    this.leafGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(this.leafGeo, new THREE.PointsMaterial({ color: 0xe8c45a, size: 0.22, transparent: true, opacity: 0.85, depthWrite: false }));
    this.scene.add(pts);
  }

  /** 依畫面比例把整張地圖放進鏡頭；直放時鏡頭轉 90 度，讓地圖長邊直著擺 */
  frameCamera(reset: boolean): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / h;
    const portrait = aspect < 0.95;
    if (portrait !== this.portrait) reset = true;
    this.portrait = portrait;
    const vfov = (this.camera.fov * Math.PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const longSide = this.battle.cols * TILE + 9;
    const shortSide = this.battle.rows * TILE + 6;
    const across = portrait ? shortSide : longSide;
    const deep = portrait ? longSide : shortSide;
    const polar = portrait ? 0.5 : 0.62;
    const distW = across / 2 / Math.tan(hfov / 2);
    const distD = (deep * Math.cos(polar * 0.6)) / 2 / Math.tan(vfov / 2);
    // 上下有介面，多留一點空間
    this.baseDistance = Math.max(distW, distD) * (portrait ? 1.0 : 1.08) + 4;
    this.controls.minDistance = Math.max(10, this.baseDistance * 0.4);
    this.controls.maxDistance = this.baseDistance * 1.35;
    const fog = this.scene.fog as THREE.Fog;
    fog.near = this.baseDistance + 25;
    fog.far = this.baseDistance + 90;
    this.camera.far = this.baseDistance + 160;
    this.camera.updateProjectionMatrix();
    const azimuth = portrait ? Math.PI / 2 : 0;
    if (reset) {
      const tz = portrait ? 0 : 1.2;
      const tx = portrait ? 1.2 : 0;
      this.controls.target.set(tx, 0, tz);
      const r = this.baseDistance;
      this.camera.position.set(
        tx + r * Math.sin(polar) * Math.sin(azimuth),
        r * Math.cos(polar),
        tz + r * Math.sin(polar) * Math.cos(azimuth)
      );
      this.controls.update();
    }
  }

  /** 測試用：格子中心在畫面上的位置（client 座標） */
  projectCell(c: number, r: number): { x: number; y: number } {
    const p = this.battle.cellCenter(c, r);
    _v.set(p.x, 0.25, p.z).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((_v.x + 1) / 2) * rect.width, y: rect.top + ((1 - _v.y) / 2) * rect.height };
  }

  /** 測試用：直接推進戰局（不畫畫面），再同步一次畫面 */
  fastForward(seconds: number): void {
    let left = seconds;
    while (left > 1e-6 && this.battle.phase === "running") {
      const step = Math.min(0.05, left);
      this.battle.step(step);
      left -= step;
      this.flushEvents();
    }
    this.syncScene(0.016, 0.016);
    this.emitHud(true);
  }

  /** 鏡頭繞著地圖中心轉（按鈕、Q／E 鍵用），0.35 秒轉完 */
  rotateView(angle: number): void {
    this.rotateLeft += angle;
  }

  resetCamera(): void {
    this.frameCamera(true);
  }

  /* ------------------------------ 操作 ------------------------------ */

  private pickCell(e: PointerEvent): { c: number; r: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    // 先看有沒有點到塔的模型（塔比格子高，從斜角點比較準）
    let best: { id: number; d: number } | null = null;
    for (const [id, entry] of this.towerViews) {
      const hits = ray.intersectObject(entry.vis.root, true);
      if (hits.length && (!best || hits[0].distance < best.d)) best = { id, d: hits[0].distance };
    }
    if (best) {
      const t = this.battle.towers.find((x) => x.id === best!.id);
      if (t) return { c: t.c, r: t.r };
    }
    if (!ray.ray.intersectPlane(_plane, _hit)) return null;
    return this.battle.cellAt(_hit.x, _hit.z);
  }

  private onDown = (e: PointerEvent): void => {
    sound.unlock();
    if (e.isPrimary) this.downPos = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };

  private onMove = (e: PointerEvent): void => {
    if (e.pointerType !== "mouse") return;
    const cell = this.pickCell(e);
    if (!cell) {
      this.cursor.visible = false;
      return;
    }
    const p = this.battle.cellCenter(cell.c, cell.r);
    this.cursor.position.set(p.x, 0.3, p.z);
    const ok = this.battle.canBuildAt(cell.c, cell.r) || !!this.battle.towerAt(cell.c, cell.r);
    (this.cursor.material as THREE.MeshBasicMaterial).color.set(ok ? 0x7dffb0 : 0xff6b6b);
    this.cursor.visible = true;
    if (this.buildKind && this.battle.canBuildAt(cell.c, cell.r)) {
      this.showRange(p.x, p.z, TOWERS[this.buildKind].levels[0].range, TOWERS[this.buildKind].colorHex);
    } else if (this.buildKind) {
      this.hideRange();
    }
  };

  private onLeave = (): void => {
    this.cursor.visible = false;
  };

  private onUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.downPos.id) return;
    if (Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y) > 8) return;
    if (e.button === 2) return;
    if (this.battle.phase === "won" || this.battle.phase === "lost") return;
    const cell = this.pickCell(e);
    if (!cell) {
      this.deselect();
      return;
    }
    const tower = this.battle.towerAt(cell.c, cell.r);
    if (tower) {
      this.buildKind = null;
      this.selectedCell = null;
      this.selectedTowerId = this.selectedTowerId === tower.id ? null : tower.id;
      sound.hit();
    } else if (this.battle.canBuildAt(cell.c, cell.r)) {
      if (this.buildKind) {
        this.tryBuild(this.buildKind, cell.c, cell.r);
      } else {
        this.selectedTowerId = null;
        const same = this.selectedCell && this.selectedCell.c === cell.c && this.selectedCell.r === cell.r;
        this.selectedCell = same ? null : cell;
      }
    } else {
      this.deselect();
    }
    this.refreshSelection();
    this.emitHud(true);
  };

  private onContext = (e: MouseEvent): void => e.preventDefault();

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.frameCamera(false);
  };

  private onLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.cb.onWebglError("3D 畫面暫時中斷，正在等它恢復。");
  };

  private onRestored = (): void => {
    this.contextLost = false;
  };

  private tryBuild(kind: TowerKind, c: number, r: number): void {
    const t = this.battle.build(kind, c, r);
    if (t) {
      this.selectedCell = null;
      this.selectedTowerId = t.id;
      // 錢還夠就保持蓋塔模式，方便連續蓋
      if (this.battle.gold < TOWERS[kind].levels[0].cost) this.buildKind = null;
    }
  }

  /* ------------------------------ 給介面用的指令 ------------------------------ */

  setBuildKind(kind: TowerKind | null): void {
    sound.unlock();
    if (kind && this.selectedCell) {
      this.tryBuild(kind, this.selectedCell.c, this.selectedCell.r);
      this.refreshSelection();
      this.emitHud(true);
      this.flushEvents();
      return;
    }
    this.buildKind = this.buildKind === kind ? null : kind;
    if (this.buildKind) this.selectedTowerId = null;
    this.refreshSelection();
    this.emitHud(true);
  }

  upgradeSelected(): void {
    const t = this.battle.towers.find((x) => x.id === this.selectedTowerId);
    if (t) this.battle.upgrade(t);
    this.flushEvents();
    this.refreshSelection();
    this.emitHud(true);
  }

  sellSelected(): void {
    const t = this.battle.towers.find((x) => x.id === this.selectedTowerId);
    if (t) this.battle.sell(t);
    this.selectedTowerId = null;
    this.flushEvents();
    this.refreshSelection();
    this.emitHud(true);
  }

  deselect(): void {
    this.buildKind = null;
    this.selectedCell = null;
    this.selectedTowerId = null;
    this.refreshSelection();
    this.emitHud(true);
  }

  callNextWave(): void {
    sound.unlock();
    this.battle.callNextWave();
    this.flushEvents();
    this.emitHud(true);
  }

  setSpeed(s: 1 | 2 | 3): void {
    this.speed = s;
    this.emitHud(true);
  }

  isFinished(): boolean {
    return this.battle.phase === "won" || this.battle.phase === "lost";
  }

  private refreshSelection(): void {
    this.selectMarker.visible = false;
    this.hideRange();
    const t = this.battle.towers.find((x) => x.id === this.selectedTowerId);
    if (t) {
      const lv = TOWERS[t.kind].levels[t.level - 1];
      this.selectMarker.position.set(t.x, 0.3, t.z);
      this.selectMarker.visible = true;
      this.showRange(t.x, t.z, lv.range, TOWERS[t.kind].colorHex);
    } else if (this.selectedCell) {
      const p = this.battle.cellCenter(this.selectedCell.c, this.selectedCell.r);
      this.selectMarker.position.set(p.x, 0.3, p.z);
      this.selectMarker.visible = true;
    }
  }

  private showRange(x: number, z: number, r: number, color: number): void {
    this.rangeRing.position.set(x, 0.32, z);
    this.rangeRing.scale.setScalar(r);
    (this.rangeRing.material as THREE.MeshBasicMaterial).color.setHex(color);
    this.rangeDisc.position.set(x, 0.31, z);
    this.rangeDisc.scale.setScalar(r);
    (this.rangeDisc.material as THREE.MeshBasicMaterial).color.setHex(color);
    this.rangeRing.visible = true;
    this.rangeDisc.visible = true;
  }

  private hideRange(): void {
    this.rangeRing.visible = false;
    this.rangeDisc.visible = false;
  }

  /* ------------------------------ 介面資料 ------------------------------ */

  private emitHud(force = false): void {
    const b = this.battle;
    let sel: SelectedTowerInfo | null = null;
    const t = b.towers.find((x) => x.id === this.selectedTowerId);
    if (t) {
      const def = TOWERS[t.kind];
      const lv = def.levels[t.level - 1];
      const up = b.upgradeCost(t);
      sel = {
        id: t.id,
        kind: t.kind,
        level: t.level,
        name: lv.name,
        damage: `${lv.dmgMin}–${lv.dmgMax}`,
        range: lv.range,
        fireRate: lv.fireRate,
        upgradeCost: up,
        nextName: up !== null ? def.levels[t.level].name : null,
        sellValue: b.sellValue(t),
        kills: t.kills,
      };
    } else if (this.selectedTowerId !== null) {
      this.selectedTowerId = null;
    }
    const hud: HudSnapshot = {
      gold: b.gold,
      lives: b.lives,
      maxLives: b.maxLives,
      wave: b.wave,
      totalWaves: b.totalWaves,
      phase: b.phase,
      nextWaveIn: b.nextWaveIn === null ? null : Math.ceil(b.nextWaveIn),
      earlyBonus: b.nextWaveIn === null ? 0 : Math.ceil(b.nextWaveIn) * 2,
      buildKind: this.buildKind,
      selectedCell: this.selectedCell,
      selectedTower: sel,
      speed: this.speed,
      kills: b.kills,
    };
    const key = JSON.stringify(hud);
    if (!force && key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.cb.onHud(hud);
  }

  /* ------------------------------ 每格 ------------------------------ */

  private tick = (): void => {
    if (this.disposed) return;
    this.timer.update();
    const raw = Math.min(this.timer.getDelta(), 0.05);
    const paused = gamePause.isPaused();
    if (!paused) {
      this.elapsed += raw;
      const total = raw * this.speed;
      // 每次最多推進 0.05 秒，三倍速也不會穿透
      let left = total;
      while (left > 1e-6) {
        const step = Math.min(0.05, left);
        this.battle.step(step);
        left -= step;
      }
      this.flushEvents();
      this.syncScene(raw, total);
      this.hudTimer -= raw;
      if (this.hudTimer <= 0) {
        this.hudTimer = 0.1;
        this.emitHud();
      }
    }
    if (Math.abs(this.rotateLeft) > 1e-4) {
      const step = Math.abs(this.rotateLeft) < 0.02 ? this.rotateLeft : this.rotateLeft * Math.min(1, raw * 9);
      this.rotateLeft -= step;
      _v.copy(this.camera.position).sub(this.controls.target).applyAxisAngle(_up, step);
      this.camera.position.copy(this.controls.target).add(_v);
    }
    this.controls.update();
    this.clampTarget();

    let shaken = false;
    if (this.shake > 0 && !paused) {
      this.shake -= raw;
      _v.set((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.5);
      this.camera.position.add(_v);
      shaken = true;
    }
    if (!this.contextLost) this.renderer.render(this.scene, this.camera);
    if (shaken) this.camera.position.sub(_v);
    this.updateFloats(paused ? 0 : raw);

    if (this.soft) this.raf = window.setTimeout(this.tick, 60);
    else this.raf = requestAnimationFrame(this.tick);
  };

  private clampTarget(): void {
    const t = this.controls.target;
    const hw = (this.battle.cols * TILE) / 2;
    const hd = (this.battle.rows * TILE) / 2;
    t.x = Math.max(-hw, Math.min(hw, t.x));
    t.z = Math.max(-hd, Math.min(hd + 2, t.z));
    t.y = 0;
  }

  private flushEvents(): void {
    for (const ev of this.battle.drainEvents()) this.handleEvent(ev);
  }

  private handleEvent(ev: BattleEvent): void {
    switch (ev.t) {
      case "build": {
        this.addTowerView(ev.tower);
        sound.buildTower();
        this.burst(ev.tower.x, 0.6, ev.tower.z, 0xd9c48a, 14, 2.5, 3);
        this.ring(ev.tower.x, ev.tower.z, 2.2, 0xffe9a8, 0.5);
        break;
      }
      case "upgrade": {
        const entry = this.towerViews.get(ev.tower.id);
        if (entry) {
          this.scene.remove(entry.vis.root);
          disposeObject(entry.vis.root);
        }
        this.addTowerView(ev.tower);
        sound.upgradeTower();
        this.pillar(ev.tower.x, ev.tower.z, TOWERS[ev.tower.kind].colorHex);
        this.cb.onToast(`升級成「${TOWERS[ev.tower.kind].levels[ev.tower.level - 1].name}」！`);
        break;
      }
      case "sell": {
        const entry = this.towerViews.get(ev.tower.id);
        if (entry) {
          this.scene.remove(entry.vis.root);
          disposeObject(entry.vis.root);
          this.towerViews.delete(ev.tower.id);
        }
        sound.coin();
        this.burst(ev.tower.x, 0.8, ev.tower.z, 0xffd34d, 16, 2.5, 4);
        this.floatText(ev.tower.x, 1.6, ev.tower.z, `+${ev.refund}`, "gold");
        break;
      }
      case "spawn":
        this.addEnemyView(ev.enemy);
        break;
      case "die": {
        const entry = this.enemyViews.get(ev.enemy.id);
        const y = entry ? entry.vis.hover + 0.8 : 0.8;
        this.burst(ev.enemy.x, y, ev.enemy.z, 0xfff1b0, 10, 3, 3);
        this.floatText(ev.enemy.x, y + 1.2, ev.enemy.z, `+${ev.reward}`, "gold");
        this.removeEnemyView(ev.enemy.id);
        sound.enemyDeath(ev.enemy.kind === "troll");
        break;
      }
      case "leak": {
        this.removeEnemyView(ev.enemy.id);
        this.shake = 0.3;
        sound.defeat();
        if (this.castle) this.ring(this.castle.position.x, this.castle.position.z, 3.5, 0xff4040, 0.6);
        this.cb.onToast(`${ev.enemy.def.name}衝進城門！城門耐久 -${ev.enemy.def.livesCost}`, true);
        break;
      }
      case "fire": {
        this.addProjectileView(ev.proj);
        const entry = this.towerViews.get(ev.tower.id);
        if (entry) entry.recoil = 1;
        if (ev.proj.kind === "arrow") sound.arrow();
        else if (ev.proj.kind === "orb") sound.magic();
        break;
      }
      case "hit": {
        if (ev.proj.kind === "shell") {
          sound.bomb();
          this.ring(ev.x, ev.z, ev.proj.splash, 0xffa040, 0.45);
          this.burst(ev.x, 0.4, ev.z, 0xff8a2b, 18, 4.5, 4);
          this.burst(ev.x, 0.4, ev.z, 0x5a4a3a, 10, 2.5, 2.5);
          this.shake = Math.max(this.shake, 0.08);
        } else if (ev.proj.kind === "orb") {
          this.burst(ev.x, 1.0, ev.z, 0xc39bff, 8, 2.5, 2);
        }
        break;
      }
      case "damage": {
        const entry = this.enemyViews.get(ev.enemy.id);
        const y = (entry ? entry.vis.hover : 0) + ev.enemy.def.height + 0.3;
        this.floatText(ev.enemy.x, y, ev.enemy.z, String(ev.amount), ev.dmgType);
        break;
      }
      case "waveStart": {
        sound.horn();
        const extra = ev.early > 0 ? `（提早出兵 +${ev.early} 金幣）` : "";
        this.cb.onToast(`第 ${ev.wave} 波來襲${extra}：${ev.tip}`, true);
        break;
      }
      case "waveReward":
        sound.coin();
        this.cb.onToast(`守住第 ${ev.wave} 波！獎金 +${ev.gold}`);
        break;
      case "victory":
        sound.victory();
        this.cb.onResult(true, this.battle.lives, this.battle.maxLives);
        this.emitHud(true);
        break;
      case "defeat":
        sound.defeat();
        this.cb.onResult(false, 0, this.battle.maxLives);
        this.emitHud(true);
        break;
      case "toast":
        this.cb.onToast(ev.text, ev.alert);
        break;
    }
  }

  private addTowerView(t: Tower): void {
    const vis = buildTower(t.kind, t.level);
    vis.root.position.set(t.x, 0.25, t.z);
    vis.head.rotation.y = t.aim;
    vis.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.userData.towerId = t.id;
    });
    this.scene.add(vis.root);
    this.towerViews.set(t.id, { tower: t, vis, level: t.level, bounce: 0.45, recoil: 0 });
  }

  private addEnemyView(e: Enemy): void {
    const vis = buildEnemy(e.kind);
    vis.root.scale.setScalar(1.35);
    vis.root.position.set(e.x, 0.2, e.z);
    vis.root.rotation.y = e.heading;
    this.scene.add(vis.root);
    this.enemyViews.set(e.id, { enemy: e, vis, phase: Math.random() * 6.28, heading: e.heading });
  }

  private removeEnemyView(id: number): void {
    const entry = this.enemyViews.get(id);
    if (!entry) return;
    this.scene.remove(entry.vis.root);
    disposeObject(entry.vis.root);
    entry.vis.flashMats.forEach((m) => m.dispose());
    this.enemyViews.delete(id);
  }

  private addProjectileView(p: Projectile): void {
    let obj: THREE.Object3D;
    if (p.kind === "arrow") {
      obj = new THREE.Mesh(this.arrowGeo, mat(0xf2e2b6, { emissive: 0x6b5a2a, emissiveIntensity: 0.6 }));
    } else if (p.kind === "orb") {
      obj = new THREE.Mesh(this.orbGeo, new THREE.MeshBasicMaterial({ color: p.level >= 3 ? 0xf0d8ff : 0xc39bff }));
      obj.scale.setScalar(0.9 + p.level * 0.2);
    } else {
      obj = new THREE.Mesh(this.shellGeo, mat(0x26282c, { metal: 0.5, rough: 0.5 }));
      obj.scale.setScalar(0.8 + p.level * 0.15);
    }
    obj.position.set(p.x, p.y, p.z);
    this.scene.add(obj);
    this.projViews.set(p.id, obj);
  }

  private syncScene(raw: number, simDt: number): void {
    const b = this.battle;

    // 塔
    for (const [id, entry] of this.towerViews) {
      const t = entry.tower;
      if (!b.towers.includes(t)) continue;
      const v = entry.vis;
      // 轉向目標（平滑）
      let diff = t.aim - v.head.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      v.head.rotation.y += diff * Math.min(1, raw * 12);
      if (v.spin) v.spin.rotation.y += raw * 1.6;
      if (v.spin) v.spin.position.y = v.height - 0.6 + Math.sin(this.elapsed * 2 + id) * 0.12;
      if (entry.bounce > 0) {
        entry.bounce = Math.max(0, entry.bounce - raw);
        const k = 1 - entry.bounce / 0.45;
        v.root.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.18);
      }
      if (entry.recoil > 0) {
        entry.recoil = Math.max(0, entry.recoil - raw * 5);
        if (v.recoil) v.recoil.position.z = -entry.recoil * 0.25;
      }
    }

    // 敵人
    const camQ = this.camera.quaternion;
    for (const entry of this.enemyViews.values()) {
      const e = entry.enemy;
      const v = entry.vis;
      let diff = e.heading - entry.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      entry.heading += diff * Math.min(1, raw * 10);
      v.root.position.set(e.x, 0.2, e.z);
      v.root.rotation.y = entry.heading;
      const slow = e.slowTimer > 0 ? e.slowFactor : 1;
      entry.phase += simDt * e.def.speed * 2.6 * slow;
      const s = Math.sin(entry.phase);
      v.legs.forEach((leg, i) => (leg.rotation.x = s * 0.7 * (i % 2 === 0 ? 1 : -1)));
      v.arms.forEach((arm, i) => (arm.rotation.x = -s * 0.5 * (i % 2 === 0 ? 1 : -1)));
      v.wings.forEach((w) => (w.rotation.z = Math.sin(this.elapsed * 10 + entry.phase) * 0.6 * (w.userData.side as number)));
      v.body.position.y = v.hover + Math.abs(Math.sin(entry.phase)) * (v.hover > 0 ? 0.25 : 0.1);
      // 血條面向鏡頭
      v.hpBar.quaternion.copy(camQ);
      v.hpBar.quaternion.premultiply(_q.copy(v.root.quaternion).invert());
      const ratio = Math.max(0, e.hp / e.maxHp);
      const width = v.hpFill.userData.width as number;
      v.hpFill.scale.x = Math.max(0.001, ratio);
      v.hpFill.position.x = -(1 - ratio) * width * 0.5;
      (v.hpFill.material as THREE.MeshBasicMaterial).color.setHex(ratio > 0.55 ? 0x5ee06b : ratio > 0.25 ? 0xf5c542 : 0xf05454);
      const flash = e.hitFlash > 0 ? 0.9 : 0;
      for (const m of v.flashMats) {
        m.emissive.setRGB(flash, flash, flash);
      }
    }

    // 子彈
    const alive = new Set<number>();
    for (const p of b.projectiles) {
      alive.add(p.id);
      const obj = this.projViews.get(p.id);
      if (!obj) continue;
      const prevX = obj.position.x;
      const prevY = obj.position.y;
      const prevZ = obj.position.z;
      obj.position.set(p.x, p.y, p.z);
      if (p.kind === "arrow") {
        _v.set(p.x + (p.x - prevX) * 4, p.y + (p.y - prevY) * 4, p.z + (p.z - prevZ) * 4);
        if (_v.distanceToSquared(obj.position) > 1e-6) obj.lookAt(_v);
      } else if (p.kind === "orb") {
        obj.rotation.y += raw * 8;
      }
    }
    for (const [id, obj] of this.projViews) {
      if (!alive.has(id)) {
        this.scene.remove(obj);
        this.projViews.delete(id);
      }
    }

    // 落葉
    const arr = this.leafGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < this.leafMeta.length; i++) {
      const m = this.leafMeta[i];
      arr[i * 3 + 1] -= m.vy * raw;
      arr[i * 3] += Math.sin(this.elapsed * 1.3 + m.phase) * 0.6 * raw;
      if (arr[i * 3 + 1] < 0.1) {
        arr[i * 3 + 1] = 12 + Math.random() * 3;
        arr[i * 3] = (Math.random() - 0.5) * 60;
        arr[i * 3 + 2] = (Math.random() - 0.5) * 40;
      }
    }
    this.leafGeo.attributes.position.needsUpdate = true;

    this.updateVfx(raw);
  }

  /* ------------------------------ 特效 ------------------------------ */

  private ring(x: number, z: number, radius: number, color: number, life: number): void {
    const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.35, z);
    this.scene.add(m);
    this.vfx.push({ kind: "ring", mesh: m, age: 0, life, grow: radius / 0.7 });
  }

  private burst(x: number, y: number, z: number, color: number, count: number, speed: number, up: number): void {
    const n = this.soft ? Math.ceil(count / 3) : count;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(this.sparkGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
      m.position.set(x, y, z);
      this.scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.8) * speed;
      this.vfx.push({ kind: "spark", mesh: m, vel: new THREE.Vector3(Math.cos(a) * sp, up * (0.5 + Math.random()), Math.sin(a) * sp), age: 0, life: 0.45 + Math.random() * 0.35 });
    }
  }

  private pillar(x: number, z: number, color: number): void {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.1, 12, 16, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    m.position.set(x, 6, z);
    this.scene.add(m);
    this.vfx.push({ kind: "pillar", mesh: m, age: 0, life: 0.9 });
    this.ring(x, z, 3.5, color, 0.7);
    this.burst(x, 1, z, color, 24, 4, 5);
  }

  private updateVfx(raw: number): void {
    // 一格最多算 0.05 秒，手機卡頓時特效不會整段被跳過
    const dt = Math.min(raw, 0.05);
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      const v = this.vfx[i];
      v.age += dt;
      const k = v.age / v.life;
      const material = v.mesh.material as THREE.MeshBasicMaterial;
      if (k >= 1) {
        this.scene.remove(v.mesh);
        if (v.kind === "pillar") v.mesh.geometry.dispose();
        material.dispose();
        this.vfx.splice(i, 1);
        continue;
      }
      if (v.kind === "ring") {
        const s = 1 + k * (v.grow ?? 2);
        v.mesh.scale.set(s, s, 1);
        material.opacity = (1 - k) * 0.85;
      } else if (v.kind === "spark" && v.vel) {
        v.mesh.position.addScaledVector(v.vel, dt);
        v.vel.y -= 8 * dt;
        material.opacity = 1 - k;
      } else if (v.kind === "pillar") {
        material.opacity = (1 - k) * 0.45;
        v.mesh.scale.set(1 + k * 0.4, 1, 1 + k * 0.4);
      }
    }
  }

  /* ------------------------------ 跳出的數字 ------------------------------ */

  private floatText(x: number, y: number, z: number, text: string, kind: string): void {
    if (this.floats.length > 32) {
      const old = this.floats.shift()!;
      old.el.style.display = "none";
      this.floatPool.push(old.el);
    }
    const el = this.floatPool.pop() ?? document.createElement("div");
    if (!el.parentNode) this.floatLayer.appendChild(el);
    el.className = `float-num float-${kind}`;
    el.textContent = text;
    el.style.display = "block";
    this.floats.push({ el, pos: new THREE.Vector3(x, y, z), age: 0, life: kind === "gold" ? 1.1 : 0.75 });
  }

  private updateFloats(dt: number): void {
    const w = this.renderer.domElement.clientWidth;
    const h = this.renderer.domElement.clientHeight;
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.age += dt;
      const k = f.age / f.life;
      if (k >= 1) {
        f.el.style.display = "none";
        this.floatPool.push(f.el);
        this.floats.splice(i, 1);
        continue;
      }
      _v.copy(f.pos);
      _v.y += k * 1.2;
      _v.project(this.camera);
      if (_v.z > 1) {
        f.el.style.display = "none";
        continue;
      }
      f.el.style.display = "block";
      f.el.style.transform = `translate(${((_v.x + 1) / 2) * w}px, ${((1 - _v.y) / 2) * h}px) translate(-50%, -50%)`;
      f.el.style.opacity = String(k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3);
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.clearTimeout(this.raf);
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.onDown);
    dom.removeEventListener("pointermove", this.onMove);
    dom.removeEventListener("pointerup", this.onUp);
    dom.removeEventListener("pointerleave", this.onLeave);
    dom.removeEventListener("contextmenu", this.onContext);
    dom.removeEventListener("webglcontextlost", this.onLost);
    dom.removeEventListener("webglcontextrestored", this.onRestored);
    window.removeEventListener("resize", this.onResize);
    this.controls.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
    this.renderer.dispose();
    if (dom.parentNode === this.container) this.container.removeChild(dom);
    if (this.floatLayer.parentNode === this.container) this.container.removeChild(this.floatLayer);
  }
}

const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);
