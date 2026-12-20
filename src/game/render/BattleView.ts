// 3D 戰場：把 Battle 的狀態畫出來、處理點擊與鏡頭、播特效與音效。
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { gamePause } from "../../pauseControl";
import { sound } from "../../audio/kingdomSound";
import { Battle, TILE, type BattleEvent, type BurnZone, type Defender, type Enemy, type Projectile, type Tower, type Vec2 } from "../core/battle";
import type { LevelDef } from "../data/levels";
import { DIFFICULTIES, WEATHER_TEXT, type BattleOptions, type Weather } from "../data/meta";
import { ELITES } from "../data/enemies";
import { HERO, SPELLS, SPELL_ORDER, type SpellId } from "../data/spells";
import { TOWERS, type TowerKind } from "../data/towers";
import { buildBamboo, buildCamp, buildCastleGate, buildCrystal, buildDeadTree, buildEnemy, buildLantern, buildLava, buildMaple, buildPine, buildRock, buildShrine, buildSpawnGate, buildTomb, buildTorii, buildTower, buildTree, hpBar, mat, type EnemyVisual, type TowerVisual } from "./models";
import { THEMES, type ThemeLook } from "./themes";
import type { PropKind } from "../data/levels";
import { Character, HERO_LOOK, MILITIA_LOOK, charactersReady, loadCharacters, soldierLook } from "./characters";

export interface UpgradeOption {
  branch: 0 | 1 | null;
  name: string;
  cost: number;
  desc: string;
  affordable: boolean;
}

export interface SelectedTowerInfo {
  id: number;
  kind: TowerKind;
  level: number;
  branch: 0 | 1 | null;
  name: string;
  typeName: string;
  /** 數值說明，一行一條 */
  lines: string[];
  special: string | null;
  upgrades: UpgradeOption[];
  maxed: boolean;
  /** 場上有幾座可以跟它合體 */
  mergeCount: number;
  canMerge: boolean;
  sellValue: number;
  kills: number;
  isBarracks: boolean;
}

export interface SpellHud {
  id: SpellId;
  name: string;
  key: string;
  color: string;
  desc: string;
  cdLeft: number;
  /** 冷卻還剩幾成（0 = 可以用） */
  ratio: number;
  targeted: boolean;
  armed: boolean;
}

export interface HeroHud {
  name: string;
  hp: number;
  maxHp: number;
  dead: boolean;
  respawn: number;
  skillName: string;
  skillCd: number;
  skillRatio: number;
  selected: boolean;
}

export type InputMode = "build" | "spell" | "hero" | "rally" | "merge" | null;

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
  mode: InputMode;
  spells: SpellHud[];
  hero: HeroHud;
  weather: Weather;
  endless: boolean;
  difficulty: string;
  boss: { name: string; hp: number; maxHp: number; enraged: boolean } | null;
  /** 每秒格數（最近 2 秒） */
  fps: number;
  /** 目前實際用的畫質 */
  quality: QualityLevel;
}

export interface ViewCallbacks {
  onHud: (hud: HudSnapshot) => void;
  onToast: (text: string, alert?: boolean) => void;
  onResult: (won: boolean, lives: number, maxLives: number) => void;
  onWebglError: (reason: string) => void;
}

interface Vfx {
  kind: "ring" | "spark" | "pillar" | "flash" | "bolt" | "mark";
  mesh: THREE.Mesh;
  vel?: THREE.Vector3;
  age: number;
  life: number;
  grow?: number;
  base?: number;
}

interface TowerEntry {
  tower: Tower;
  vis: TowerVisual;
  level: number;
  bounce: number;
  recoil: number;
  pulse: number;
}

interface EnemyEntry {
  enemy: Enemy;
  vis: EnemyVisual;
  phase: number;
  heading: number;
}

interface DefEntry {
  def: Defender;
  group: THREE.Group;
  char: Character;
  lookKey: string;
  hpBar: THREE.Group;
  hpFill: THREE.Mesh;
  heading: number;
  lastSwing: number;
  wasMoving: boolean;
  dead: boolean;
  /** 倒下後幾秒藏起來 */
  fade: number;
  halo: THREE.Mesh | null;
}

/** 畫質設定：auto 依裝置決定，太卡時自動往下調 */
export type Quality = "auto" | "high" | "medium" | "low";
export type QualityLevel = "high" | "medium" | "low";
export const QUALITY_NAME: Record<QualityLevel, string> = { high: "高", medium: "中", low: "低" };

function guessQuality(): QualityLevel {
  const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const small = Math.min(window.screen?.width ?? 1200, window.screen?.height ?? 800) < 900;
  return coarse && small ? "medium" : "high";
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

/** 人物放大一點，跟敵人（1.35 倍）比例一致 */
const CHAR_SCALE = 1.3;
const _v = new THREE.Vector3();
const _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.2);
const _hit = new THREE.Vector3();

export class BattleView {
  readonly battle: Battle;
  private container: HTMLElement;
  private cb: ViewCallbacks;
  private soft: boolean;
  private qualitySetting: Quality;
  private quality: QualityLevel = "high";
  private fxScale = 1;
  private fpsFrames = 0;
  private fpsTime = 0;
  private fpsWarmup = 4;
  private slowWindows = 0;
  private fps = 60;
  private leafCount = 0;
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
  private defViews = new Map<number, DefEntry>();
  private burnViews = new Map<number, THREE.Mesh>();
  private meteorViews = new Map<object, THREE.Mesh>();
  private vfx: Vfx[] = [];

  private cursor: THREE.Mesh;
  private selectMarker: THREE.Mesh;
  private rangeRing: THREE.Mesh;
  private rangeDisc: THREE.Mesh;
  private rallyFlag: THREE.Group;
  private mergeMarks: THREE.Mesh[] = [];
  private castle: THREE.Group | null = null;
  private leafGeo = new THREE.BufferGeometry();
  private look: ThemeLook;
  private hemi: THREE.HemisphereLight | null = null;
  private sunLight: THREE.DirectionalLight | null = null;
  /** 濃霧、血月的程度（0–1，慢慢變化） */
  private fogK = 0;
  private moonK = 0;
  private leafMeta: Array<{ vy: number; phase: number }> = [];

  private sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
  private arrowGeo = new THREE.BoxGeometry(0.06, 0.06, 0.7);
  private orbGeo = new THREE.IcosahedronGeometry(0.22, 1);
  private shellGeo = new THREE.SphereGeometry(0.26, 10, 8);
  private ringGeo = new THREE.RingGeometry(0.4, 0.72, 32);
  private markGeo = new THREE.RingGeometry(0.9, 1, 48);
  private meteorGeo = new THREE.IcosahedronGeometry(0.55, 1);
  private burnGeo = new THREE.CircleGeometry(1, 32);

  private buildKind: TowerKind | null = null;
  private mode: InputMode = null;
  private armedSpell: SpellId | null = null;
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
  private lastIncomeSound = 0;
  private floatLayer: HTMLDivElement;
  private floatPool: HTMLDivElement[] = [];
  private floats: Array<{ el: HTMLDivElement; pos: THREE.Vector3; age: number; life: number }> = [];

  private difficultyName: string;

  constructor(container: HTMLElement, level: LevelDef, speed: 1 | 2 | 3, cb: ViewCallbacks, opts: BattleOptions = {}, quality: Quality = "auto") {
    this.container = container;
    this.cb = cb;
    this.speed = speed;
    this.battle = new Battle(level, opts);
    this.difficultyName = DIFFICULTIES[opts.difficulty ?? "normal"].name;
    this.soft = detectSoftwareWebGL();
    this.qualitySetting = quality;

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
    this.renderer.setPixelRatio(1);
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

    this.look = THEMES[level.theme];
    this.scene.background = new THREE.Color(this.look.sky);
    this.scene.fog = new THREE.Fog(this.look.sky, 60, 120);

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
    // 兵營集合點的小旗
    this.rallyFlag = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6), mat(0x5d3a20));
    pole.position.y = 0.65;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.55), new THREE.MeshBasicMaterial({ color: 0xffd34d }));
    cloth.position.set(0, 1.1, 0.28);
    this.rallyFlag.add(pole, cloth);
    this.rallyFlag.visible = false;
    this.scene.add(this.rallyFlag);

    this.setupLights();
    this.setupBoard(level);
    this.setupLeaves();
    this.frameCamera(true);
    this.addDefenderView(this.battle.hero);

    // 人物模型載好後，把方塊人換成正式模型
    loadCharacters().then(() => {
      if (this.disposed || !charactersReady()) return;
      for (const entry of this.defViews.values()) this.swapCharacter(entry, true);
    });

    dom.addEventListener("pointerdown", this.onDown);
    dom.addEventListener("pointermove", this.onMove);
    dom.addEventListener("pointerup", this.onUp);
    dom.addEventListener("pointerleave", this.onLeave);
    dom.addEventListener("contextmenu", this.onContext);
    dom.addEventListener("webglcontextlost", this.onLost);
    dom.addEventListener("webglcontextrestored", this.onRestored);
    window.addEventListener("resize", this.onResize);

    this.applyQuality(this.soft ? "low" : quality === "auto" ? guessQuality() : quality, true);
    if (!this.soft) this.renderer.compile(this.scene, this.camera);
    this.emitHud(true);
    this.tick();
  }

  /* ------------------------------ 畫質 ------------------------------ */

  /** 換畫質設定（設定視窗用） */
  setQuality(q: Quality): void {
    this.qualitySetting = q;
    this.slowWindows = 0;
    this.fpsWarmup = 3;
    this.applyQuality(this.soft ? "low" : q === "auto" ? (this.quality === "low" ? "low" : guessQuality()) : q);
  }

  private applyQuality(level: QualityLevel, first = false): void {
    const prevShadow = this.renderer.shadowMap.enabled;
    this.quality = level;
    const dpr = window.devicePixelRatio || 1;
    const ratio = level === "high" ? Math.min(dpr, 2) : level === "medium" ? Math.min(dpr, 1.5) : 1;
    this.renderer.setPixelRatio(this.soft ? 1 : ratio);
    const shadows = !this.soft && level !== "low";
    this.renderer.shadowMap.enabled = shadows;
    if (this.sunLight) {
      this.sunLight.castShadow = shadows;
      const size = level === "high" ? 2048 : 1024;
      if (this.sunLight.shadow.mapSize.x !== size) {
        this.sunLight.shadow.mapSize.set(size, size);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    // 開關陰影後材質要重新編譯
    if (!first && prevShadow !== shadows) {
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (!m) return;
        (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true));
      });
    }
    this.fxScale = this.soft ? 0.34 : level === "high" ? 1 : level === "medium" ? 0.7 : 0.4;
    if (this.leafCount) this.leafGeo.setDrawRange(0, Math.ceil(this.leafCount * (level === "high" ? 1 : level === "medium" ? 0.7 : 0.4)));
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
  }

  /** 每 2 秒量一次每秒格數；自動畫質時太卡就往下調一級 */
  private measureFps(rawDelta: number, paused: boolean): void {
    if (document.hidden) return;
    this.fpsFrames += 1;
    this.fpsTime += rawDelta;
    if (this.fpsTime < 2) return;
    this.fps = this.fpsFrames / this.fpsTime;
    this.fpsFrames = 0;
    this.fpsTime = 0;
    if (this.fpsWarmup > 0) {
      this.fpsWarmup -= 2;
      return;
    }
    if (this.qualitySetting !== "auto" || this.soft || paused || this.quality === "low") return;
    if (this.fps < 38) this.slowWindows += 1;
    else this.slowWindows = 0;
    if (this.slowWindows >= 2) {
      this.slowWindows = 0;
      this.fpsWarmup = 4;
      const next: QualityLevel = this.quality === "high" ? "medium" : "low";
      this.applyQuality(next);
      this.cb.onToast(`畫面有點卡，已自動把畫質調到「${QUALITY_NAME[next]}」。設定裡可以改回來。`);
    }
  }

  /* ------------------------------ 場景 ------------------------------ */

  private setupLights(): void {
    const L = this.look;
    this.hemi = new THREE.HemisphereLight(L.hemiSky, L.hemiGround, L.hemi);
    this.scene.add(this.hemi);
    const sun = new THREE.DirectionalLight(L.sunColor, L.sun);
    this.sunLight = sun;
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
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ color: this.look.ground, roughness: 1 }));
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
      const g = this.look.grass;
      col.setRGB(g[0] + shade, g[1] + shade, g[2] + shade * 0.5, THREE.SRGBColorSpace);
      grass.setColorAt(i, col);
    });
    pathCells.forEach(([c, r], i) => {
      const p = b.cellCenter(c, r);
      m4.makeTranslation(p.x, 0.04, p.z);
      path.setMatrixAt(i, m4);
      const shade = ((c * 5 + r * 3) % 4) * 0.025;
      const pc = this.look.path;
      col.setRGB(pc[0] + shade, pc[1] + shade, pc[2] + shade, THREE.SRGBColorSpace);
      path.setColorAt(i, col);
    });
    grass.receiveShadow = true;
    path.receiveShadow = true;
    this.scene.add(grass, path);

    // 路上的小石子
    const pebbleGeo = new THREE.DodecahedronGeometry(0.12, 0);
    const pebbles = new THREE.InstancedMesh(pebbleGeo, mat(this.look.pebble), pathCells.length * 3);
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
      const obj = this.buildProp(kind, i);
      obj.position.set(p.x, kind === "lava" ? 0.18 : 0.25, p.z);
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
          const t = this.borderTree(1.1 + ((seed * 13) % 7) * 0.08, seed);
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
          const t = this.borderTree(1.1 + ((seed * 13) % 7) * 0.08, seed);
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
      const ext = new THREE.Mesh(new THREE.BoxGeometry(TILE, 0.2, TILE * 2.4), new THREE.MeshStandardMaterial({ color: this.look.pathExt, roughness: 1 }));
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
    const extEnd = new THREE.Mesh(new THREE.BoxGeometry(TILE, 0.2, TILE * 1.4), new THREE.MeshStandardMaterial({ color: this.look.pathExt, roughness: 1 }));
    extEnd.position.set(endP.x + Math.sin(dirEnd) * TILE * 0.9, 0.02, endP.z + Math.cos(dirEnd) * TILE * 0.9);
    extEnd.rotation.y = dirEnd;
    this.scene.add(extEnd);
  }

  private buildProp(kind: PropKind, i: number): THREE.Object3D {
    const ghost = this.battle.level.theme === "ghost";
    switch (kind) {
      case "tree":
        return buildTree(1 + (i % 3) * 0.12, i);
      case "pine":
        return buildPine(1 + (i % 3) * 0.1, i);
      case "rock":
        return buildRock(1.1, i);
      case "camp":
        return buildCamp();
      case "lava":
        return buildLava(i);
      case "torii":
        return buildTorii();
      case "lantern":
        return buildLantern(ghost);
      case "maple":
        return buildMaple(1 + (i % 3) * 0.1, i);
      case "tomb":
        return buildTomb(i);
      case "deadtree":
        return buildDeadTree(1 + (i % 3) * 0.1, i);
      case "shrine":
        return buildShrine(ghost);
      case "bamboo":
        return buildBamboo(1 + (i % 3) * 0.1, i);
      case "crystal":
        return buildCrystal(1 + (i % 3) * 0.15, i);
    }
  }

  private borderTree(scale: number, seed: number): THREE.Object3D {
    switch (this.look.border) {
      case "pine":
        return buildPine(scale, seed);
      case "bamboo":
        return buildBamboo(scale, seed);
      case "crystal":
        return seed % 3 === 0 ? buildRock(scale * 1.5, seed) : buildCrystal(scale * 1.2, seed);
      case "maple":
        return seed % 3 === 0 ? buildTree(scale, seed) : buildMaple(scale, seed);
      case "deadtree":
        return seed % 4 === 0 ? buildTomb(seed) : buildDeadTree(scale, seed);
      case "rock": {
        const r = buildRock(scale * 1.6, seed);
        return r;
      }
      default:
        return buildTree(scale, seed);
    }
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
    this.leafCount = n;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 60;
      pos[i * 3 + 1] = Math.random() * 14;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
      this.leafMeta.push({ vy: (0.5 + Math.random() * 0.7) * this.look.particle.speed * (this.look.particle.rise ? -1 : 1), phase: Math.random() * 6.28 });
    }
    this.leafGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const pc = this.look.particle;
    const pts = new THREE.Points(this.leafGeo, new THREE.PointsMaterial({ color: pc.color, size: pc.size, transparent: true, opacity: 0.85, depthWrite: false, blending: pc.rise ? THREE.AdditiveBlending : THREE.NormalBlending }));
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
    this.atmosphere(0, true);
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

  private ray(e: PointerEvent): THREE.Raycaster {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    return ray;
  }

  private pickCell(e: PointerEvent): { c: number; r: number } | null {
    const ray = this.ray(e);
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

  private groundPoint(e: PointerEvent): Vec2 | null {
    const ray = this.ray(e);
    if (!ray.ray.intersectPlane(_plane, _hit)) return null;
    return { x: _hit.x, z: _hit.z };
  }

  /** 點到英雄了嗎？（英雄身邊 1.3 格內都算，手機比較好點） */
  private pickHero(e: PointerEvent): boolean {
    const h = this.battle.hero;
    if (h.dead) return false;
    const entry = this.defViews.get(h.id);
    if (entry && this.ray(e).intersectObject(entry.group, true).length) return true;
    const p = this.groundPoint(e);
    return !!p && Math.hypot(p.x - h.x, p.z - h.z) < 1.3;
  }

  private onDown = (e: PointerEvent): void => {
    sound.unlock();
    if (e.isPrimary) this.downPos = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };

  private onMove = (e: PointerEvent): void => {
    if (e.pointerType !== "mouse") return;
    if (this.mode === "spell" || this.mode === "hero" || this.mode === "rally") {
      const p = this.groundPoint(e);
      if (!p) {
        this.cursor.visible = false;
        return;
      }
      this.cursor.position.set(p.x, 0.3, p.z);
      (this.cursor.material as THREE.MeshBasicMaterial).color.set(this.mode === "spell" ? 0xff9a4d : 0x7dd8ff);
      this.cursor.visible = true;
      if (this.mode === "spell" && this.armedSpell === "meteor") this.showRange(p.x, p.z, 2.6, 0xff7a3d);
      return;
    }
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

    // 放法術、指揮英雄、改集合點：點的是地面上的位置
    if (this.mode === "spell" && this.armedSpell) {
      const p = this.groundPoint(e);
      if (p && this.battle.castSpell(this.armedSpell, p.x, p.z)) this.setMode(null);
      this.flushEvents();
      this.after();
      return;
    }
    if (this.mode === "hero") {
      if (this.pickHero(e)) {
        this.setMode(null);
        this.after();
        return;
      }
      const p = this.groundPoint(e);
      if (p && this.battle.commandHero(p.x, p.z)) {
        this.mark(p.x, p.z, 0x7dd8ff, 0.7, 0.8);
        sound.soldierReady();
      }
      this.setMode(null);
      this.flushEvents();
      this.after();
      return;
    }
    if (this.mode === "rally") {
      const t = this.selectedTower();
      const p = this.groundPoint(e);
      if (t && p && this.battle.setRally(t, p.x, p.z)) {
        this.mark(t.rally!.x, t.rally!.z, 0xffd34d, 0.7, 0.8);
        sound.soldierReady();
        this.setMode(null);
      }
      this.flushEvents();
      this.after();
      return;
    }

    const cell = this.pickCell(e);
    if (this.mode === "merge") {
      const src = this.selectedTower();
      const target = cell ? this.battle.towerAt(cell.c, cell.r) : undefined;
      if (src && target && target !== src) {
        if (this.battle.merge(src, target)) {
          this.selectedTowerId = target.id;
        } else {
          this.cb.onToast("要點一座同種類、同等級的塔才能合體。", true);
        }
      }
      this.setMode(null);
      this.flushEvents();
      this.after();
      return;
    }

    if (this.pickHero(e) && !(cell && this.battle.towerAt(cell.c, cell.r))) {
      this.selectedTowerId = null;
      this.selectedCell = null;
      this.buildKind = null;
      this.setMode("hero");
      sound.soldierReady();
      this.after();
      return;
    }
    if (!cell) {
      this.deselect();
      return;
    }
    const tower = this.battle.towerAt(cell.c, cell.r);
    if (tower) {
      this.buildKind = null;
      this.mode = null;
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
      return;
    }
    this.flushEvents();
    this.after();
  };

  private after(): void {
    this.refreshSelection();
    this.emitHud(true);
  }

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
      if (this.battle.gold < TOWERS[kind].levels[0].cost) {
        this.buildKind = null;
        this.mode = null;
      }
    }
  }

  private selectedTower(): Tower | undefined {
    return this.battle.towers.find((x) => x.id === this.selectedTowerId);
  }

  private setMode(mode: InputMode, spell: SpellId | null = null): void {
    this.mode = mode;
    this.armedSpell = mode === "spell" ? spell : null;
    if (mode !== "build") this.buildKind = null;
    if (mode === null) this.cursor.visible = false;
  }

  /* ------------------------------ 給介面用的指令 ------------------------------ */

  setBuildKind(kind: TowerKind | null): void {
    sound.unlock();
    if (kind && this.selectedCell) {
      this.tryBuild(kind, this.selectedCell.c, this.selectedCell.r);
      this.flushEvents();
      this.after();
      return;
    }
    const next = this.buildKind === kind ? null : kind;
    this.setMode(next ? "build" : null);
    this.buildKind = next;
    if (this.buildKind) this.selectedTowerId = null;
    this.after();
  }

  /** 升級；第 3 級要指定分支 */
  upgradeSelected(branch: 0 | 1 = 0): void {
    const t = this.selectedTower();
    if (t) this.battle.upgrade(t, branch);
    this.flushEvents();
    this.after();
  }

  sellSelected(): void {
    const t = this.selectedTower();
    if (t) this.battle.sell(t);
    this.selectedTowerId = null;
    this.setMode(null);
    this.flushEvents();
    this.after();
  }

  /** 按下「合體」：接著點另一座同種同級的塔 */
  startMerge(): void {
    const t = this.selectedTower();
    if (!t) return;
    if (this.mode === "merge") {
      this.setMode(null);
    } else if (this.battle.mergeTargets(t).length) {
      this.setMode("merge");
      this.cb.onToast("點另一座同種類、同等級的塔，兩座合成一座高一級的塔（不用花錢）。");
    } else {
      this.cb.onToast("場上沒有同種類、同等級的塔可以合體。", true);
    }
    this.after();
  }

  /** 按下「集合點」：接著點兵營範圍內的路 */
  startRally(): void {
    const t = this.selectedTower();
    if (!t || t.kind !== "barracks") return;
    this.setMode(this.mode === "rally" ? null : "rally");
    if (this.mode === "rally") this.cb.onToast("點兵營範圍內的路，士兵會移到那裡守。");
    this.after();
  }

  /** 選英雄（接著點地面就走過去）；再按一次取消 */
  selectHero(): void {
    sound.unlock();
    if (this.battle.hero.dead) {
      this.cb.onToast(`${HERO.name}倒下了，${Math.ceil(this.battle.hero.respawnIn)} 秒後回來。`, true);
      return;
    }
    this.selectedTowerId = null;
    this.selectedCell = null;
    this.setMode(this.mode === "hero" ? null : "hero");
    this.after();
  }

  heroSkill(): void {
    sound.unlock();
    const b = this.battle;
    if (b.phase !== "running") this.cb.onToast("開戰後才能用英雄技能。", true);
    else if (b.hero.dead) this.cb.onToast("英雄倒下了，還不能用技能。", true);
    else if (b.heroSkillCd > 0) this.cb.onToast(`${HERO.skillName}還要 ${Math.ceil(b.heroSkillCd)} 秒。`, true);
    else b.castHeroSkill();
    this.flushEvents();
    this.emitHud(true);
  }

  /** 法術按鈕：要選位置的先進入瞄準，其他直接放 */
  spell(id: SpellId): void {
    sound.unlock();
    const b = this.battle;
    if (b.phase !== "running") {
      this.cb.onToast("開戰後才能用法術。", true);
      return;
    }
    if (b.spellCd[id] > 0) {
      this.cb.onToast(`${SPELLS[id].name}還要 ${Math.ceil(b.spellCd[id])} 秒。`, true);
      return;
    }
    if (SPELLS[id].targeted) {
      if (this.mode === "spell" && this.armedSpell === id) this.setMode(null);
      else {
        this.selectedTowerId = null;
        this.selectedCell = null;
        this.setMode("spell", id);
        this.cb.onToast(id === "reinforce" ? "點路上的位置放下援軍。" : "點地圖上的位置降下火雨。");
      }
      this.after();
      return;
    }
    b.castSpell(id);
    this.flushEvents();
    this.emitHud(true);
  }

  /** 取消目前的瞄準或選取（Esc） */
  cancel(): void {
    if (this.mode && this.mode !== "build") {
      this.setMode(null);
      this.after();
    } else this.deselect();
  }

  deselect(): void {
    this.buildKind = null;
    this.setMode(null);
    this.selectedCell = null;
    this.selectedTowerId = null;
    this.after();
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
    this.rallyFlag.visible = false;
    this.hideRange();
    this.mergeMarks.forEach((m) => (m.visible = false));
    const t = this.selectedTower();
    if (t) {
      const lv = this.battle.stats(t);
      this.selectMarker.position.set(t.x, 0.3, t.z);
      this.selectMarker.visible = true;
      this.showRange(t.x, t.z, lv.range, TOWERS[t.kind].colorHex);
      if (t.rally) {
        this.rallyFlag.position.set(t.rally.x, 0.2, t.rally.z);
        this.rallyFlag.visible = true;
      }
      if (this.mode === "merge") {
        this.battle.mergeTargets(t).forEach((o, i) => {
          let m = this.mergeMarks[i];
          if (!m) {
            m = new THREE.Mesh(this.markGeo, new THREE.MeshBasicMaterial({ color: 0x7dffb0, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
            m.rotation.x = -Math.PI / 2;
            this.scene.add(m);
            this.mergeMarks.push(m);
          }
          m.position.set(o.x, 0.35, o.z);
          m.scale.setScalar(1.2);
          m.visible = true;
        });
      }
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

  private towerInfo(t: Tower): SelectedTowerInfo {
    const b = this.battle;
    const def = TOWERS[t.kind];
    const lv = b.stats(t);
    const lines: string[] = [];
    if (def.mode === "soldiers" && lv.soldiers) {
      const s = lv.soldiers;
      lines.push(`士兵 ×${s.count}　血量 ${s.hp}`, `攻擊 ${s.dmgMin}–${s.dmgMax}　減傷 ${Math.round(s.armor * 100)}%`, `倒下 ${s.respawn} 秒後補上`);
    } else if (def.mode === "income") {
      lines.push(`每 ${lv.fireRate} 秒 +${lv.income} 金幣`);
      if (lv.dmgMax > 0) lines.push(`順便打範圍 ${lv.range} 內敵人 ${lv.dmgMin}–${lv.dmgMax}`);
    } else {
      lines.push(`傷害 ${lv.dmgMin}–${lv.dmgMax}${lv.splash ? `（範圍 ${lv.splash}）` : ""}`, `射程 ${lv.range}　每 ${lv.fireRate} 秒一次`);
      if (lv.slow) lines.push(`減速 ${Math.round((1 - lv.slow.factor) * 100)}%，${lv.slow.dur} 秒`);
      if (lv.stun && !lv.stunChance) lines.push(`暈眩 ${lv.stun} 秒`);
    }
    const upgrades: UpgradeOption[] = [];
    if (t.level < 3) {
      const next = def.levels[t.level];
      upgrades.push({ branch: null, name: next.name, cost: next.cost, desc: next.desc, affordable: b.gold >= next.cost });
    } else if (t.level === 3) {
      def.branches.forEach((br, i) => upgrades.push({ branch: i as 0 | 1, name: br.name, cost: br.cost, desc: br.special ?? br.desc, affordable: b.gold >= br.cost }));
    }
    const mergeCount = b.mergeTargets(t).length;
    return {
      id: t.id,
      kind: t.kind,
      level: t.level,
      branch: t.branch,
      name: lv.name,
      typeName: def.name,
      lines,
      special: lv.special ?? null,
      upgrades,
      maxed: t.level >= 4,
      mergeCount,
      canMerge: t.level < 3,
      sellValue: b.sellValue(t),
      kills: t.kills,
      isBarracks: t.kind === "barracks",
    };
  }

  private emitHud(force = false): void {
    const b = this.battle;
    let sel: SelectedTowerInfo | null = null;
    const t = this.selectedTower();
    if (t) sel = this.towerInfo(t);
    else if (this.selectedTowerId !== null) {
      this.selectedTowerId = null;
      if (this.mode === "merge" || this.mode === "rally") this.mode = null;
    }
    const h = b.hero;
    const hud: HudSnapshot = {
      gold: b.gold,
      lives: b.lives,
      maxLives: b.maxLives,
      wave: b.wave,
      totalWaves: Number.isFinite(b.totalWaves) ? b.totalWaves : 0,
      phase: b.phase,
      nextWaveIn: b.nextWaveIn === null ? null : Math.ceil(b.nextWaveIn),
      earlyBonus: b.nextWaveIn === null ? 0 : Math.ceil(b.nextWaveIn) * 2,
      buildKind: this.buildKind,
      selectedCell: this.selectedCell,
      selectedTower: sel,
      speed: this.speed,
      kills: b.kills,
      mode: this.mode,
      spells: SPELL_ORDER.map((id) => {
        const s = SPELLS[id];
        const cd = b.spellCd[id];
        return {
          id,
          name: s.name,
          key: s.hotkey,
          color: s.color,
          desc: s.desc,
          cdLeft: Math.ceil(cd),
          ratio: Math.round((cd / s.cooldown) * 40) / 40,
          targeted: s.targeted,
          armed: this.mode === "spell" && this.armedSpell === id,
        };
      }),
      hero: {
        name: HERO.name,
        hp: Math.ceil(h.hp),
        maxHp: h.maxHp,
        dead: h.dead,
        respawn: Math.ceil(h.respawnIn),
        skillName: HERO.skillName,
        skillCd: Math.ceil(b.heroSkillCd),
        skillRatio: Math.round((b.heroSkillCd / HERO.skillCooldown) * 40) / 40,
        selected: this.mode === "hero",
      },
      weather: b.weather,
      endless: b.endless,
      difficulty: this.difficultyName,
      boss: (() => {
        const e = b.enemies.find((x) => x.def.boss && !x.dead && !x.leaked);
        return e ? { name: e.def.name, hp: Math.ceil(e.hp), maxHp: e.maxHp, enraged: e.enraged } : null;
      })(),
      fps: Math.round(this.fps),
      quality: this.quality,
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
    const delta = this.timer.getDelta();
    const raw = Math.min(delta, 0.05);
    const paused = gamePause.isPaused();
    this.measureFps(delta, paused);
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
      if (Math.abs(this.fogK - (this.battle.weather === "fog" ? 1 : 0)) > 0.002 || Math.abs(this.moonK - (this.battle.weather === "bloodmoon" ? 1 : 0)) > 0.002) this.atmosphere(raw);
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

  private replaceTowerView(t: Tower): void {
    const entry = this.towerViews.get(t.id);
    if (entry) {
      this.scene.remove(entry.vis.root);
      disposeObject(entry.vis.root);
    }
    this.addTowerView(t);
  }

  private removeTowerView(id: number): void {
    const entry = this.towerViews.get(id);
    if (!entry) return;
    this.scene.remove(entry.vis.root);
    disposeObject(entry.vis.root);
    this.towerViews.delete(id);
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
        this.replaceTowerView(ev.tower);
        sound.upgradeTower();
        this.pillar(ev.tower.x, ev.tower.z, ev.tower.level >= 4 ? (ev.tower.branch === 1 ? 0x5df2c0 : 0xffd34d) : TOWERS[ev.tower.kind].colorHex);
        this.cb.onToast(`升級成「${this.battle.stats(ev.tower).name}」！`);
        break;
      }
      case "merge": {
        const r = ev.removed;
        this.removeTowerView(r.id);
        this.replaceTowerView(ev.tower);
        this.bolt([{ x: r.x, z: r.z }, { x: ev.tower.x, z: ev.tower.z }], 0x7dffb0, 1.4);
        this.pillar(ev.tower.x, ev.tower.z, 0x7dffb0);
        sound.upgradeTower();
        this.cb.onToast(`合體成功，變成「${this.battle.stats(ev.tower).name}」！`);
        break;
      }
      case "sell": {
        this.removeTowerView(ev.tower.id);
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
        sound.enemyDeath(!!ev.enemy.def.big);
        break;
      }
      case "leak": {
        this.removeEnemyView(ev.enemy.id);
        this.shake = 0.3;
        sound.defeat();
        if (this.castle) this.ring(this.castle.position.x, this.castle.position.z, 3.5, 0xff4040, 0.6);
        this.cb.onToast(`${enemyName(ev.enemy)}衝進城門！城門耐久 -${ev.enemy.livesCost}`, true);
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
          const fire = !!ev.proj.stats.burn;
          this.ring(ev.x, ev.z, ev.proj.stats.splash, fire ? 0xff5a1f : ev.proj.stats.stun ? 0xffe066 : 0xffa040, 0.45);
          this.burst(ev.x, 0.4, ev.z, 0xff8a2b, 18, 4.5, 4);
          this.burst(ev.x, 0.4, ev.z, 0x5a4a3a, 10, 2.5, 2.5);
          this.shake = Math.max(this.shake, ev.proj.stats.stun ? 0.14 : 0.08);
        } else if (ev.proj.kind === "orb") {
          if (ev.proj.stats.splash) {
            this.ring(ev.x, ev.z, ev.proj.stats.splash, 0xc39bff, 0.4);
            this.burst(ev.x, 0.6, ev.z, 0xe2ccff, 14, 3.5, 3);
          } else this.burst(ev.x, 1.0, ev.z, 0xc39bff, 8, 2.5, 2);
        } else if (ev.proj.stats.poison) {
          this.burst(ev.x, 1.0, ev.z, 0x7ddf4a, 5, 1.5, 1.5);
        }
        break;
      }
      case "chain":
        this.bolt(ev.points, 0xa8d8ff, 1.1);
        sound.magic();
        break;
      case "pulse": {
        const t = ev.tower;
        const lv = this.battle.stats(t);
        const color = t.kind === "frost" ? 0x9fe8ff : t.kind === "general" ? 0xff5a4a : 0xffd34d;
        this.ring(t.x, t.z, lv.range, color, t.kind === "frost" ? 0.6 : 0.4);
        const entry = this.towerViews.get(t.id);
        if (entry) entry.pulse = 0.35;
        if (t.kind === "frost") {
          this.burst(t.x, 1.4, t.z, 0xdff8ff, 12, 4, 1.5);
          sound.magic();
        } else if (t.kind === "general") {
          this.burst(t.x, 1.0, t.z, 0xff8a5a, 10, 3.5, 2);
          sound.sword();
        } else {
          for (const e of this.battle.enemies) {
            if (e.dead || e.leaked) continue;
            if ((e.x - t.x) ** 2 + (e.z - t.z) ** 2 <= lv.range * lv.range) this.bolt([{ x: e.x, z: e.z, y: 9 } as Vec2, { x: e.x, z: e.z }], 0xffe680, 0.6);
          }
          sound.meteor();
        }
        break;
      }
      case "income": {
        const t = ev.tower;
        this.floatText(t.x, 2.4, t.z, `+${ev.gold}`, "gold");
        this.burst(t.x, 1.6, t.z, 0xffd34d, 8, 1.6, 4);
        if (this.elapsed - this.lastIncomeSound > 1.2) {
          this.lastIncomeSound = this.elapsed;
          sound.coin();
        }
        break;
      }
      case "damage": {
        const entry = this.enemyViews.get(ev.enemy.id);
        const y = (entry ? entry.vis.hover : 0) + ev.enemy.def.height + 0.3;
        this.floatText(ev.enemy.x, y, ev.enemy.z, String(ev.amount), ev.dmgType);
        break;
      }
      case "defSpawn": {
        const entry = this.defViews.get(ev.def.id);
        if (!entry) {
          this.addDefenderView(ev.def);
          if (ev.def.kind === "militia") this.burst(ev.def.x, 0.6, ev.def.z, 0x9fc8ff, 8, 2, 3);
        } else {
          if (entry.lookKey !== ev.def.look) this.swapCharacter(entry, false);
          if (entry.dead && !ev.def.dead) {
            entry.dead = false;
            entry.group.visible = true;
            entry.group.scale.setScalar(1);
            entry.char.revive();
            this.ring(ev.def.x, ev.def.z, 1.4, ev.def.kind === "hero" ? 0xffe066 : 0x9fc8ff, 0.5);
            if (ev.def.kind === "hero") this.cb.onToast(`${HERO.name}回來了！`);
          }
        }
        break;
      }
      case "defHurt": {
        this.defViews.get(ev.def.id)?.char.hurt();
        if (ev.def.kind === "hero") this.floatText(ev.def.x, 2.3, ev.def.z, `-${ev.amount}`, "hurt");
        break;
      }
      case "defDie": {
        const entry = this.defViews.get(ev.def.id);
        if (entry) {
          entry.dead = true;
          entry.fade = 1.6;
          entry.char.die();
        }
        sound.hit();
        break;
      }
      case "defRemove":
        this.removeDefenderView(ev.def.id);
        break;
      case "heroSkill": {
        this.ring(ev.x, ev.z, HERO.skillRadius, 0xffe066, 0.5);
        this.ring(ev.x, ev.z, HERO.skillRadius * 0.6, 0xffffff, 0.35);
        this.burst(ev.x, 1.0, ev.z, 0xfff1a8, 22, 6, 2);
        this.defViews.get(this.battle.hero.id)?.char.play("2H_Melee_Attack_Spin", true);
        this.shake = Math.max(this.shake, 0.12);
        sound.heroSkill();
        break;
      }
      case "spell":
        this.spellFx(ev.spell, ev.x, ev.z);
        break;
      case "meteor": {
        this.ring(ev.x, ev.z, 2.2, 0xff6a1f, 0.5);
        this.burst(ev.x, 0.5, ev.z, 0xff8a2b, 20, 5, 5);
        this.burst(ev.x, 0.5, ev.z, 0x4a3a2a, 10, 3, 3);
        this.shake = Math.max(this.shake, 0.15);
        sound.bomb();
        break;
      }
      case "thunder": {
        for (const p of ev.points) {
          this.bolt([{ x: p.x + (Math.random() - 0.5) * 2, z: p.z + (Math.random() - 0.5) * 2, y: 14 } as Vec2, { x: p.x, z: p.z }], 0xfff3a0, 0.7);
          this.ring(p.x, p.z, 1.4, 0xffe066, 0.4);
        }
        this.shake = Math.max(this.shake, 0.2);
        sound.meteor();
        break;
      }
      case "burn":
        this.addBurnView(ev.zone);
        break;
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
        this.defViews.get(this.battle.hero.id)?.char.play("Cheer", true);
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
      case "curse": {
        const e = ev.enemy;
        this.bolt([{ x: e.x, z: e.z, y: 2.2 } as Vec2, { x: ev.def.x, z: ev.def.z, y: 1.0 } as Vec2], 0x8dff5a, 1.3);
        this.burst(ev.def.x, 1.0, ev.def.z, 0x5aff2a, 6, 2, 2);
        sound.magic();
        break;
      }
      case "stomp": {
        const e = ev.enemy;
        if (e.def.ability === "deathburst") {
          this.ring(e.x, e.z, ev.r, 0xff6a1f, 0.4);
          this.burst(e.x, 0.8, e.z, 0xff8a2b, 14, 4, 3);
          sound.bomb();
          break;
        }
        this.ring(e.x, e.z, ev.r, 0xffa040, 0.6);
        this.ring(e.x, e.z, ev.r * 0.6, 0xffffff, 0.4);
        this.burst(e.x, 0.3, e.z, 0x8a7a66, 22, 5, 2);
        this.shake = Math.max(this.shake, 0.3);
        this.floatText(e.x, 4.5, e.z, "重踏！", "alert");
        sound.bomb();
        break;
      }
      case "shock": {
        const e = ev.enemy;
        this.ring(e.x, e.z, ev.r, 0xb07dff, 0.7);
        this.ring(e.x, e.z, ev.r * 0.7, 0xff5a8a, 0.5);
        this.burst(e.x, 1.5, e.z, 0xb07dff, 18, 5, 2);
        for (const t of this.battle.towers) if (t.silenced > 0) this.floatText(t.x, 3, t.z, "停火", "alert");
        this.shake = Math.max(this.shake, 0.2);
        sound.bomb();
        break;
      }
      case "dodge": {
        const entry = this.enemyViews.get(ev.enemy.id);
        this.floatText(ev.enemy.x, (entry ? entry.vis.hover : 0) + ev.enemy.def.height + 0.4, ev.enemy.z, "閃避", "dodge");
        break;
      }
      case "enrage":
        this.cb.onToast(`${ev.enemy.def.name}暴怒了！走路快了六成！`, true);
        this.burst(ev.enemy.x, 2, ev.enemy.z, 0xff3b30, 20, 4, 3);
        sound.horn();
        break;
      case "weather": {
        const w = WEATHER_TEXT[ev.weather];
        if (ev.weather !== "clear") this.cb.onToast(`${w.name}：${w.desc}`, true);
        else this.cb.onToast("天氣放晴了。");
        break;
      }
      case "boss":
        this.cb.onToast(`首領「${ev.enemy.def.name}」出現了！`, true);
        this.shake = Math.max(this.shake, 0.4);
        sound.horn();
        break;
    }
  }

  /** 天氣：濃霧把霧拉近變灰，血月把天空和光線染紅（慢慢變化） */
  private atmosphere(raw: number, snap = false): void {
    const w = this.battle.weather;
    const tf = w === "fog" ? 1 : 0;
    const tm = w === "bloodmoon" ? 1 : 0;
    const k = snap ? 1 : Math.min(1, raw * 1.5);
    this.fogK += (tf - this.fogK) * k;
    this.moonK += (tm - this.moonK) * k;
    const fog = this.scene.fog as THREE.Fog;
    const near = this.baseDistance + 25;
    const far = this.baseDistance + 90;
    fog.near = near + (this.baseDistance * 0.45 - near) * this.fogK;
    fog.far = far + (this.baseDistance + 22 - far) * this.fogK;
    const ghost = this.battle.level.theme === "ghost";
    _c.setHex(this.look.sky).lerp(_c2.setHex(ghost ? 0x55606e : 0xc4c8cc), this.fogK).lerp(_c2.setHex(0x5a1420), this.moonK * 0.85);
    fog.color.copy(_c);
    (this.scene.background as THREE.Color).copy(_c);
    if (this.hemi) {
      this.hemi.color.setHex(this.look.hemiSky).lerp(_c2.setHex(0xff7070), this.moonK * 0.7);
      this.hemi.intensity = this.look.hemi * (1 - this.fogK * 0.15);
    }
    if (this.sunLight) {
      this.sunLight.color.setHex(this.look.sunColor).lerp(_c2.setHex(0xff5a4a), this.moonK * 0.6);
      this.sunLight.intensity = this.look.sun * (1 - this.fogK * 0.35);
    }
  }

  private spellFx(id: SpellId, x: number, z: number): void {
    const b = this.battle;
    switch (id) {
      case "reinforce":
        this.ring(x, z, 1.8, 0x7fb4ff, 0.6);
        sound.reinforce();
        break;
      case "meteor":
        this.mark(x, z, 0xff6a1f, 2.6, 1.9);
        sound.meteor();
        break;
      case "freeze":
        this.ring(0, 0, (b.cols * TILE) / 2, 0x9fe8ff, 1.0);
        for (const e of b.enemies) if (!e.dead && !e.leaked) this.burst(e.x, 1.0, e.z, 0xdff8ff, 6, 2, 2);
        sound.magic();
        this.cb.onToast("全場冰凍！敵人慢下來了。");
        break;
      case "heal":
        if (this.castle) {
          this.pillar(this.castle.position.x, this.castle.position.z, 0x6dffb0);
          this.floatText(this.castle.position.x, 4, this.castle.position.z, "+3", "heal");
        }
        sound.upgradeTower();
        break;
      case "judge":
        this.cb.onToast("城隍判官翻開生死簿，天雷落下！");
        break;
    }
  }

  private addTowerView(t: Tower): void {
    const vis = buildTower(t.kind, t.level, t.branch);
    vis.root.position.set(t.x, 0.25, t.z);
    vis.head.rotation.y = t.aim;
    vis.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.userData.towerId = t.id;
    });
    this.scene.add(vis.root);
    this.towerViews.set(t.id, { tower: t, vis, level: t.level, bounce: 0.45, recoil: 0, pulse: 0 });
  }

  private addEnemyView(e: Enemy): void {
    const vis = buildEnemy(e.kind);
    vis.root.scale.setScalar(1.35 * e.scale);
    // 精英和首領腳下有一圈光
    if (e.elite || e.def.boss) {
      const color = e.elite ? ELITES[e.elite].color : 0xff3b30;
      const ring = new THREE.Mesh(this.markGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;
      ring.scale.setScalar(e.def.boss ? 1.4 : 0.75);
      vis.root.add(ring);
    }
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

  /* ------------------------------ 士兵與英雄 ------------------------------ */

  private lookFor(d: Defender) {
    if (d.kind === "hero") return HERO_LOOK;
    if (d.kind === "militia") return MILITIA_LOOK;
    return soldierLook(d.look);
  }

  private addDefenderView(d: Defender): void {
    const group = new THREE.Group();
    group.position.set(d.x, 0.22, d.z);
    group.rotation.y = d.facing;
    const look = this.lookFor(d);
    const char = new Character(look);
    char.root.scale.setScalar(CHAR_SCALE);
    group.add(char.root);
    const { bar, fill } = hpBar(look.height * CHAR_SCALE + 0.35, d.kind === "hero" ? 1.2 : 0.8);
    bar.visible = false;
    group.add(bar);
    let halo: THREE.Mesh | null = null;
    if (d.kind === "hero") {
      halo = new THREE.Mesh(this.markGeo, new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
      halo.rotation.x = -Math.PI / 2;
      halo.position.y = 0.1;
      halo.scale.setScalar(0.75);
      group.add(halo);
    }
    this.scene.add(group);
    this.defViews.set(d.id, { def: d, group, char, lookKey: d.look, hpBar: bar, hpFill: fill, heading: d.facing, lastSwing: 0, wasMoving: false, dead: d.dead, fade: 0, halo });
    if (d.dead) group.visible = false;
  }

  /** 換外觀（兵營升級）或把方塊人換成正式模型 */
  private swapCharacter(entry: DefEntry, onlyPlaceholder: boolean): void {
    if (onlyPlaceholder && !entry.char.placeholder) return;
    entry.group.remove(entry.char.root);
    disposeObject(entry.char.root);
    entry.char.dispose();
    entry.char = new Character(this.lookFor(entry.def));
    entry.char.root.scale.setScalar(CHAR_SCALE);
    entry.group.add(entry.char.root);
    entry.lookKey = entry.def.look;
    if (entry.dead) entry.char.die();
  }

  private removeDefenderView(id: number): void {
    const entry = this.defViews.get(id);
    if (!entry) return;
    this.burst(entry.group.position.x, 0.8, entry.group.position.z, 0xcfd8e8, 6, 1.5, 2);
    this.scene.remove(entry.group);
    disposeObject(entry.group);
    entry.char.dispose();
    this.defViews.delete(id);
  }

  private syncDefenders(raw: number, simDt: number, camQ: THREE.Quaternion): void {
    for (const entry of this.defViews.values()) {
      const d = entry.def;
      const g = entry.group;
      entry.char.update(simDt);
      if (entry.dead) {
        if (entry.fade > 0) {
          entry.fade -= simDt;
          if (entry.fade < 0.5) g.scale.setScalar(Math.max(0.01, entry.fade / 0.5));
          if (entry.fade <= 0) g.visible = false;
        }
        entry.hpBar.visible = false;
        continue;
      }
      g.visible = true;
      g.position.set(d.x, 0.22, d.z);
      let diff = d.facing - entry.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      entry.heading += diff * Math.min(1, raw * 12);
      g.rotation.y = entry.heading;
      if (d.swing > entry.lastSwing + 0.05) entry.char.play(d.kind === "hero" && d.swing > 0.5 ? "2H_Melee_Attack_Spin" : entry.char.look.attack, true);
      entry.lastSwing = d.swing;
      if (d.moving !== entry.wasMoving) {
        entry.char.loop(d.moving ? "Running_A" : "Idle");
        entry.wasMoving = d.moving;
      }
      const ratio = Math.max(0, d.hp / d.maxHp);
      entry.hpBar.visible = ratio < 0.999;
      if (entry.hpBar.visible) {
        entry.hpBar.quaternion.copy(camQ).premultiply(_q.copy(g.quaternion).invert());
        const width = entry.hpFill.userData.width as number;
        entry.hpFill.scale.x = Math.max(0.001, ratio);
        entry.hpFill.position.x = -(1 - ratio) * width * 0.5;
        (entry.hpFill.material as THREE.MeshBasicMaterial).color.setHex(d.kind === "hero" ? 0xffd34d : 0x6db8ff);
      }
      if (entry.halo) {
        const sel = this.mode === "hero";
        entry.halo.scale.setScalar(sel ? 0.85 + Math.sin(this.elapsed * 6) * 0.08 : 0.75);
        (entry.halo.material as THREE.MeshBasicMaterial).opacity = sel ? 0.95 : 0.45;
      }
    }
  }

  /* ------------------------------ 子彈、火、火球 ------------------------------ */

  private addProjectileView(p: Projectile): void {
    let obj: THREE.Object3D;
    if (p.kind === "arrow") {
      const color = p.stats.poison ? 0x9be36a : p.stats.armorPierce ? 0xffe9a0 : 0xf2e2b6;
      obj = new THREE.Mesh(this.arrowGeo, mat(color, { emissive: color, emissiveIntensity: p.level >= 4 ? 0.9 : 0.4 }));
    } else if (p.kind === "orb") {
      const color = p.stats.chain ? 0xa8e0ff : p.level >= 3 ? 0xf0d8ff : 0xc39bff;
      obj = new THREE.Mesh(this.orbGeo, new THREE.MeshBasicMaterial({ color }));
      obj.scale.setScalar(0.9 + Math.min(p.level, 4) * 0.2);
    } else {
      const color = p.stats.burn ? 0x8a2a10 : 0x26282c;
      obj = new THREE.Mesh(this.shellGeo, mat(color, { metal: 0.5, rough: 0.5, emissive: p.stats.burn ? 0xff4a10 : 0x000000, emissiveIntensity: 0.8 }));
      obj.scale.setScalar(0.8 + Math.min(p.level, 4) * 0.15);
    }
    obj.position.set(p.x, p.y, p.z);
    this.scene.add(obj);
    this.projViews.set(p.id, obj);
  }

  private addBurnView(z: BurnZone): void {
    const m = new THREE.Mesh(this.burnGeo, new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(z.x, 0.3, z.z);
    m.scale.setScalar(z.r);
    this.scene.add(m);
    this.burnViews.set(z.id, m);
  }

  private syncScene(raw: number, simDt: number): void {
    const b = this.battle;
    const camQ = this.camera.quaternion;

    // 塔
    for (const [id, entry] of this.towerViews) {
      const t = entry.tower;
      if (!b.towers.includes(t)) continue;
      const v = entry.vis;
      // 轉向目標（平滑）
      let diff = t.aim - v.head.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (t.kind === "archer" || t.kind === "mage" || t.kind === "cannon") v.head.rotation.y += diff * Math.min(1, raw * 12);
      if (v.spin) {
        v.spin.rotation.y += raw * (t.kind === "bagua" ? 0.8 : 1.6);
        if (t.kind !== "bagua") v.spin.position.y = v.height - 0.6 + Math.sin(this.elapsed * 2 + id) * 0.12;
      }
      if (t.kind === "bagua") v.head.rotation.y += raw * 1.5;
      if (entry.bounce > 0) {
        entry.bounce = Math.max(0, entry.bounce - raw);
        const k = 1 - entry.bounce / 0.45;
        v.root.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.18);
      } else if (entry.pulse > 0) {
        entry.pulse = Math.max(0, entry.pulse - raw);
        const k = 1 - entry.pulse / 0.35;
        v.root.scale.set(1 + Math.sin(k * Math.PI) * 0.08, 1 - Math.sin(k * Math.PI) * 0.06, 1 + Math.sin(k * Math.PI) * 0.08);
      }
      if (entry.recoil > 0) {
        entry.recoil = Math.max(0, entry.recoil - raw * 5);
        if (v.recoil) v.recoil.position.z = -entry.recoil * 0.25;
      }
      const crown = v.root.getObjectByName("crown");
      if (crown) {
        crown.rotation.y += raw * 2;
        crown.position.y = v.height + Math.sin(this.elapsed * 2.5 + id) * 0.12;
      }
    }

    // 敵人
    for (const entry of this.enemyViews.values()) {
      const e = entry.enemy;
      const v = entry.vis;
      let diff = e.heading - entry.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      entry.heading += diff * Math.min(1, raw * 10);
      v.root.position.set(e.x, 0.2, e.z);
      v.root.rotation.y = entry.heading;
      const stunned = e.stunTimer > 0;
      const blocked = e.blockedBy !== 0 && !stunned;
      const slow = e.slowTimer > 0 ? e.slowFactor : 1;
      if (!stunned && !blocked) entry.phase += simDt * e.def.speed * 2.6 * slow;
      const s = Math.sin(entry.phase);
      v.legs.forEach((leg, i) => (leg.rotation.x = blocked || stunned ? 0 : s * 0.7 * (i % 2 === 0 ? 1 : -1)));
      if (blocked) {
        const swing = Math.max(0, 1 - e.atkCd) ** 3;
        v.arms.forEach((arm, i) => (arm.rotation.x = -swing * 1.4 * (i === 0 ? 1 : 0.3)));
      } else v.arms.forEach((arm, i) => (arm.rotation.x = -s * 0.5 * (i % 2 === 0 ? 1 : -1)));
      v.wings.forEach((w) => (w.rotation.z = Math.sin(this.elapsed * 10 + entry.phase) * 0.6 * (w.userData.side as number)));
      v.body.position.y = v.hover + (stunned ? 0 : Math.abs(Math.sin(entry.phase)) * (v.hover > 0 ? 0.25 : 0.1));
      v.body.rotation.z = stunned ? Math.sin(this.elapsed * 14) * 0.12 : 0;
      // 血條面向鏡頭
      v.hpBar.quaternion.copy(camQ);
      v.hpBar.quaternion.premultiply(_q.copy(v.root.quaternion).invert());
      const ratio = Math.max(0, e.hp / e.maxHp);
      const width = v.hpFill.userData.width as number;
      v.hpFill.scale.x = Math.max(0.001, ratio);
      v.hpFill.position.x = -(1 - ratio) * width * 0.5;
      (v.hpFill.material as THREE.MeshBasicMaterial).color.setHex(ratio > 0.55 ? 0x5ee06b : ratio > 0.25 ? 0xf5c542 : 0xf05454);
      // 狀態顏色：受傷閃白、暈眩黃、冰凍藍、中毒綠
      if (e.hitFlash > 0) _c.setRGB(0.9, 0.9, 0.9);
      else if (stunned) _c.setRGB(0.55, 0.45, 0.05);
      else if (e.slowTimer > 0 && e.slowFactor < 0.75) _c.setRGB(0.05, 0.25, 0.55);
      else if (e.poisonTimer > 0) _c.setRGB(0.12, 0.38, 0.02);
      else if (e.enraged) _c.setRGB(0.45 + Math.sin(this.elapsed * 10) * 0.15, 0.02, 0);
      else _c.setRGB(0, 0, 0);
      for (const m of v.flashMats) m.emissive.copy(_c);
    }

    this.syncDefenders(raw, simDt, camQ);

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

    // 地上的火
    for (const [id, m] of this.burnViews) {
      const zone = b.burns.find((z) => z.id === id);
      if (!zone) {
        this.scene.remove(m);
        (m.material as THREE.Material).dispose();
        this.burnViews.delete(id);
        continue;
      }
      (m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, zone.t) * (0.4 + Math.sin(this.elapsed * 18 + id) * 0.12);
      if (Math.random() < raw * 6) this.burst(zone.x + (Math.random() - 0.5) * zone.r, 0.4, zone.z + (Math.random() - 0.5) * zone.r, 0xffa040, 1, 0.5, 2.5);
    }

    // 從天而降的火球
    const pending = new Set<object>(b.meteors);
    for (const m of b.meteors) {
      const left = m.at - b.time;
      let obj = this.meteorViews.get(m);
      if (left > 0.7) continue;
      if (!obj) {
        obj = new THREE.Mesh(this.meteorGeo, new THREE.MeshBasicMaterial({ color: 0xffa040 }));
        this.scene.add(obj);
        this.meteorViews.set(m, obj);
      }
      const k = Math.max(0, left / 0.7);
      obj.position.set(m.x - k * 6, 0.5 + k * 18, m.z - k * 3);
      obj.rotation.x += raw * 6;
      if (Math.random() < 0.6) this.burst(obj.position.x, obj.position.y, obj.position.z, 0xff6a1f, 1, 0.6, 0.5);
    }
    for (const [key, obj] of this.meteorViews) {
      if (!pending.has(key)) {
        this.scene.remove(obj);
        (obj.material as THREE.Material).dispose();
        this.meteorViews.delete(key);
      }
    }

    // 落葉
    const arr = this.leafGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < this.leafMeta.length; i++) {
      const m = this.leafMeta[i];
      arr[i * 3 + 1] -= m.vy * raw;
      arr[i * 3] += Math.sin(this.elapsed * 1.3 + m.phase) * 0.6 * raw;
      if (arr[i * 3 + 1] < 0.1 || arr[i * 3 + 1] > 15) {
        arr[i * 3 + 1] = m.vy < 0 ? 0.2 : 12 + Math.random() * 3;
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

  /** 地上不動、閃爍後淡出的圈（火雨落點、英雄目的地） */
  private mark(x: number, z: number, color: number, radius: number, life: number): void {
    const m = new THREE.Mesh(this.markGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.34, z);
    m.scale.setScalar(radius);
    this.scene.add(m);
    this.vfx.push({ kind: "mark", mesh: m, age: 0, life, base: radius });
  }

  /** 閃電：在點之間畫鋸齒狀的光（點的 y 沒給就是離地 1.2） */
  private bolt(points: Array<Vec2 & { y?: number }>, color: number, width: number): void {
    const n = this.fxScale < 0.5 ? 2 : 4;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const ay = a.y ?? 1.2;
      const by = b.y ?? 1.2;
      let px = a.x;
      let py = ay;
      let pz = a.z;
      for (let j = 1; j <= n; j++) {
        const k = j / n;
        const jitter = j < n ? 0.45 : 0;
        const nx = a.x + (b.x - a.x) * k + (Math.random() - 0.5) * jitter;
        const ny = ay + (by - ay) * k + (Math.random() - 0.5) * jitter;
        const nz = a.z + (b.z - a.z) * k + (Math.random() - 0.5) * jitter;
        const len = Math.hypot(nx - px, ny - py, nz - pz);
        const geo = new THREE.CylinderGeometry(0.05 * width, 0.05 * width, len, 4, 1, true);
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
        m.position.set((px + nx) / 2, (py + ny) / 2, (pz + nz) / 2);
        m.quaternion.setFromUnitVectors(_up, _v.set(nx - px, ny - py, nz - pz).normalize());
        this.scene.add(m);
        this.vfx.push({ kind: "bolt", mesh: m, age: 0, life: 0.28 });
        px = nx;
        py = ny;
        pz = nz;
      }
    }
  }

  private burst(x: number, y: number, z: number, color: number, count: number, speed: number, up: number): void {
    const n = Math.max(1, Math.ceil(count * this.fxScale));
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
    // 特效太多時先收掉最舊的火花，免得手機變慢
    if (this.vfx.length > 420) {
      for (let i = 0; i < this.vfx.length && this.vfx.length > 360; i++) {
        if (this.vfx[i].kind === "spark") this.vfx[i].age = this.vfx[i].life;
      }
    }
    for (let i = this.vfx.length - 1; i >= 0; i--) {
      const v = this.vfx[i];
      v.age += dt;
      const k = v.age / v.life;
      const material = v.mesh.material as THREE.MeshBasicMaterial;
      if (k >= 1) {
        this.scene.remove(v.mesh);
        if (v.kind === "pillar" || v.kind === "bolt") v.mesh.geometry.dispose();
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
      } else if (v.kind === "bolt") {
        material.opacity = k < 0.3 ? 1 : (1 - k) / 0.7;
      } else if (v.kind === "mark") {
        material.opacity = (0.55 + Math.sin(v.age * 18) * 0.35) * (k < 0.75 ? 1 : (1 - k) / 0.25);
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
    this.floats.push({ el, pos: new THREE.Vector3(x, y, z), age: 0, life: kind === "gold" || kind === "heal" ? 1.1 : 0.75 });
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

  /** 測試用：英雄在畫面上的位置 */
  projectHero(): { x: number; y: number } {
    const h = this.battle.hero;
    _v.set(h.x, 0.8, h.z).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((_v.x + 1) / 2) * rect.width, y: rect.top + ((1 - _v.y) / 2) * rect.height };
  }

  /** 測試用：世界座標在畫面上的位置 */
  projectPoint(x: number, z: number): { x: number; y: number } {
    _v.set(x, 0.25, z).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((_v.x + 1) / 2) * rect.width, y: rect.top + ((1 - _v.y) / 2) * rect.height };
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
    for (const entry of this.defViews.values()) entry.char.dispose();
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
const _c = new THREE.Color();
const _c2 = new THREE.Color();

function enemyName(e: Enemy): string {
  return (e.elite ? ELITES[e.elite].name : "") + e.def.name;
}
