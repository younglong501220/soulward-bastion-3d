// 王國邊城這一章的 3D 模型，全部用程式畫（幾何體＋顏色），不需要外部素材。
// 約定：模型正面朝 +z；塔的 head 群組會轉向目標；敵人的 legs／arms／wings 由畫面每格擺動。
import * as THREE from "three";
import type { EnemyKind } from "../data/enemies";
import type { TowerKind } from "../data/towers";

const matCache = new Map<string, THREE.MeshStandardMaterial>();

export function mat(color: number, opts: { rough?: number; metal?: number; emissive?: number; emissiveIntensity?: number; flat?: boolean } = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${opts.rough ?? 0.8}|${opts.metal ?? 0}|${opts.emissive ?? 0}|${opts.emissiveIntensity ?? 1}|${opts.flat ?? true}`;
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.rough ?? 0.8,
      metalness: opts.metal ?? 0,
      emissive: opts.emissive ?? 0,
      emissiveIntensity: opts.emissiveIntensity ?? 1,
      flatShading: opts.flat ?? true,
    });
    matCache.set(key, m);
  }
  return m;
}

function mesh(geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

const C = {
  stone: 0x9aa0a6,
  stoneDark: 0x6d737a,
  stoneLight: 0xc4c7c4,
  wood: 0x8a5a34,
  woodDark: 0x5d3a20,
  roofRed: 0xb03a2e,
  roofBlue: 0x3d5a9e,
  roofPurple: 0x5b3c8f,
  iron: 0x40454d,
  gold: 0xe8b84a,
  banner: 0x2f6fb4,
};

/* =============================== 塔 =============================== */

export interface TowerVisual {
  root: THREE.Group;
  /** 會轉向目標的部分 */
  head: THREE.Group;
  /** 法師塔的浮空水晶等會自轉的部分 */
  spin: THREE.Object3D | null;
  /** 開火時往後縮的砲管 */
  recoil: THREE.Object3D | null;
  /** 頂端高度（射程圈、升級特效用） */
  height: number;
}

function stoneBase(w: number, h: number): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(w, h, w), mat(C.stone), 0, h / 2, 0));
  // 石塊縫線
  const trim = mat(C.stoneDark);
  g.add(mesh(new THREE.BoxGeometry(w + 0.08, 0.12, w + 0.08), trim, 0, h, 0));
  g.add(mesh(new THREE.BoxGeometry(w + 0.12, 0.14, w + 0.12), trim, 0, 0.07, 0));
  return g;
}

function crenellations(radius: number, y: number, count: number, material: THREE.Material, size = 0.22): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    g.add(mesh(new THREE.BoxGeometry(size, size * 1.3, size), material, Math.cos(a) * radius, y, Math.sin(a) * radius));
  }
  return g;
}

function crossbow(scale = 1): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.12 * scale, 0.12 * scale, 0.9 * scale), mat(C.woodDark), 0, 0, 0.15 * scale));
  const bow = mesh(new THREE.TorusGeometry(0.42 * scale, 0.04 * scale, 4, 10, Math.PI), mat(C.wood), 0, 0, 0.5 * scale);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.z = Math.PI;
  g.add(bow);
  g.add(mesh(new THREE.BoxGeometry(0.03, 0.03, 0.7 * scale), mat(C.stoneLight), 0, 0.06 * scale, 0.35 * scale));
  return g;
}

function buildArcher(level: number): TowerVisual {
  const root = new THREE.Group();
  const head = new THREE.Group();
  let height = 0;
  if (level === 1) {
    root.add(stoneBase(1.5, 0.5));
    // 木造箭樓：四根柱子＋平台＋屋頂
    const post = new THREE.CylinderGeometry(0.09, 0.11, 1.7, 6);
    for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
      root.add(mesh(post, mat(C.wood), x, 1.35, z));
    }
    root.add(mesh(new THREE.BoxGeometry(1.4, 0.16, 1.4), mat(C.woodDark), 0, 2.2, 0));
    const rail = mat(C.wood);
    for (const [x, z, w, d] of [[0, -0.66, 1.3, 0.08], [0, 0.66, 1.3, 0.08], [-0.66, 0, 0.08, 1.3], [0.66, 0, 0.08, 1.3]]) {
      root.add(mesh(new THREE.BoxGeometry(w, 0.3, d), rail, x, 2.42, z));
    }
    const roof = mesh(new THREE.ConeGeometry(1.15, 0.8, 4), mat(C.roofRed), 0, 3.25, 0);
    roof.rotation.y = Math.PI / 4;
    root.add(roof);
    head.position.y = 2.55;
    head.add(crossbow(0.9));
    height = 3.7;
  } else if (level === 2) {
    root.add(stoneBase(1.6, 0.4));
    root.add(mesh(new THREE.CylinderGeometry(0.7, 0.82, 2.4, 8), mat(C.stone), 0, 1.6, 0));
    root.add(mesh(new THREE.CylinderGeometry(0.92, 0.78, 0.35, 8), mat(C.stoneDark), 0, 2.95, 0));
    root.add(crenellations(0.82, 3.25, 8, mat(C.stoneLight)));
    // 藍色旗幟
    root.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 4), mat(C.woodDark), -0.55, 3.75, -0.55));
    root.add(mesh(new THREE.BoxGeometry(0.03, 0.4, 0.55), mat(C.banner), -0.55, 4.15, -0.28));
    head.position.y = 3.25;
    head.add(crossbow(1.1));
    height = 4.4;
  } else {
    root.add(stoneBase(1.85, 0.45));
    root.add(mesh(new THREE.CylinderGeometry(0.85, 1.0, 3.0, 8), mat(C.stone), 0, 1.95, 0));
    root.add(mesh(new THREE.CylinderGeometry(1.08, 0.92, 0.4, 8), mat(C.stoneDark), 0, 3.6, 0));
    root.add(crenellations(0.98, 3.92, 10, mat(C.gold, { metal: 0.6, rough: 0.35 })));
    root.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 4), mat(C.woodDark), 0, 4.75, 0));
    root.add(mesh(new THREE.BoxGeometry(0.03, 0.5, 0.75), mat(C.banner), 0, 5.25, 0.38));
    head.position.y = 3.95;
    for (const x of [-0.45, 0, 0.45]) {
      const cb = crossbow(0.85);
      cb.position.x = x;
      cb.position.y = x === 0 ? 0.15 : 0;
      head.add(cb);
    }
    height = 5.5;
  }
  root.add(head);
  return { root, head, spin: null, recoil: null, height };
}

function buildMage(level: number): TowerVisual {
  const root = new THREE.Group();
  const head = new THREE.Group();
  const crystalMat = mat(0xd6b8ff, { emissive: 0x9b5cff, emissiveIntensity: 1.4, rough: 0.2 });
  const towerH = 2.2 + level * 0.5;
  root.add(stoneBase(1.5 + level * 0.1, 0.4));
  root.add(mesh(new THREE.CylinderGeometry(0.55, 0.75, towerH, 10), mat(C.stoneLight), 0, 0.4 + towerH / 2, 0));
  // 環繞的紫色法紋帶
  for (let i = 0; i < level; i++) {
    root.add(mesh(new THREE.CylinderGeometry(0.66 - i * 0.03, 0.66 - i * 0.03, 0.12, 10), mat(C.roofPurple), 0, 1.1 + i * 0.75, 0));
  }
  const top = 0.4 + towerH;
  root.add(mesh(new THREE.ConeGeometry(0.85, 1.1, 10), mat(C.roofPurple), 0, top + 0.5, 0));
  // 浮空水晶
  const spin = new THREE.Group();
  spin.position.y = top + 1.6;
  const crystal = mesh(new THREE.OctahedronGeometry(0.32 + level * 0.06, 0), crystalMat, 0, 0, 0, false);
  crystal.scale.y = 1.6;
  spin.add(crystal);
  if (level >= 2) {
    const ring = mesh(new THREE.TorusGeometry(0.62, 0.04, 6, 24), mat(C.gold, { metal: 0.7, rough: 0.3 }), 0, 0, 0, false);
    ring.rotation.x = Math.PI / 2.4;
    spin.add(ring);
  }
  if (level >= 3) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      spin.add(mesh(new THREE.OctahedronGeometry(0.12, 0), crystalMat, Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9, false));
    }
  }
  root.add(spin);
  head.position.y = top + 1.6;
  root.add(head);
  return { root, head, spin, recoil: null, height: top + 2.2 };
}

function buildCannon(level: number): TowerVisual {
  const root = new THREE.Group();
  const head = new THREE.Group();
  const w = 1.7 + level * 0.08;
  root.add(stoneBase(w, 0.55 + level * 0.15));
  const baseTop = 0.55 + level * 0.15;
  root.add(crenellations(w * 0.62, baseTop + 0.15, 8, mat(C.stoneDark), 0.26));
  head.position.y = baseTop + 0.35;
  // 轉台
  head.add(mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.3, 10), mat(C.woodDark), 0, 0, 0));
  const recoil = new THREE.Group();
  const barrelMat = mat(level >= 3 ? 0x2c2f35 : C.iron, { metal: 0.6, rough: 0.45 });
  const barrels = level >= 3 ? [-0.24, 0.24] : [0];
  const r = 0.2 + level * 0.04;
  for (const x of barrels) {
    const b = mesh(new THREE.CylinderGeometry(r * 0.85, r, 1.3 + level * 0.15, 10), barrelMat, x, 0.35, 0.35);
    b.rotation.x = Math.PI / 2 - 0.5;
    recoil.add(b);
    const ringM = mesh(new THREE.TorusGeometry(r * 0.95, 0.05, 6, 12), mat(C.gold, { metal: 0.6, rough: 0.4 }), x, 0.62, 0.86);
    ringM.rotation.x = -0.5;
    recoil.add(ringM);
  }
  head.add(recoil);
  // 木輪
  for (const x of [-0.5, 0.5]) {
    const wheel = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 10), mat(C.wood), x, 0.12, -0.1);
    wheel.rotation.z = Math.PI / 2;
    head.add(wheel);
  }
  root.add(head);
  return { root, head, spin: null, recoil, height: baseTop + 1.4 };
}

function buildBarracks(level: number): TowerVisual {
  const root = new THREE.Group();
  const head = new THREE.Group();
  const w = 1.6 + level * 0.06;
  root.add(stoneBase(w, 0.35));
  // 兵營：石牆屋＋屋頂＋門
  const wallMat = mat(level >= 3 ? C.stoneLight : level === 2 ? C.stone : 0xb08a5a);
  root.add(mesh(new THREE.BoxGeometry(w * 0.85, 1.0 + level * 0.15, w * 0.7), wallMat, 0, 0.85 + level * 0.07, 0));
  const roofH = 0.7 + level * 0.1;
  const roof = mesh(new THREE.ConeGeometry(w * 0.72, roofH, 4), mat(level >= 3 ? C.roofBlue : C.roofRed), 0, 1.4 + level * 0.15 + roofH / 2, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.z = 0.8;
  root.add(roof);
  root.add(mesh(new THREE.BoxGeometry(0.45, 0.7, 0.06), mat(C.woodDark), 0, 0.7, w * 0.36));
  // 盾牌徽章
  const shield = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 6), mat(level >= 3 ? C.gold : C.banner, { metal: 0.4, rough: 0.4 }), 0, 1.3 + level * 0.08, w * 0.36);
  shield.rotation.x = Math.PI / 2;
  root.add(shield);
  // 旗桿
  root.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 4), mat(C.woodDark), w * 0.4, 1.6, -w * 0.3));
  root.add(mesh(new THREE.BoxGeometry(0.03, 0.35, 0.5), mat(C.banner), w * 0.4, 2.1, -w * 0.3 + 0.25));
  root.add(head);
  return { root, head, spin: null, recoil: null, height: 2.4 + level * 0.2 };
}

function buildFrost(level: number): TowerVisual {
  const root = new THREE.Group();
  const head = new THREE.Group();
  root.add(stoneBase(1.5, 0.35));
  // 小神龕：石台＋白狐坐像＋冰晶
  root.add(mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.5, 8), mat(0xdfe8ee), 0, 0.6, 0));
  const fur = mat(0xf4f8fb);
  const body = new THREE.Group();
  body.position.y = 0.85;
  body.add(mesh(new THREE.BoxGeometry(0.42, 0.5, 0.55), fur, 0, 0.25, 0));
  body.add(mesh(new THREE.BoxGeometry(0.36, 0.32, 0.36), fur, 0, 0.62, 0.15));
  body.add(mesh(new THREE.ConeGeometry(0.1, 0.26, 4), fur, -0.11, 0.86, 0.12));
  body.add(mesh(new THREE.ConeGeometry(0.1, 0.26, 4), fur, 0.11, 0.86, 0.12));
  body.add(mesh(new THREE.BoxGeometry(0.16, 0.12, 0.16), fur, 0, 0.58, 0.38));
  for (const s of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.05, 0.04, 0.02), mat(0x2ad4ff, { emissive: 0x2ad4ff, emissiveIntensity: 1.2 }), s * 0.08, 0.66, 0.34, false));
  // 尾巴：等級越高越多條
  const tails = level === 1 ? 1 : level === 2 ? 3 : 9;
  for (let i = 0; i < tails; i++) {
    const a = (i / Math.max(1, tails - 1) - 0.5) * (tails > 1 ? 1.8 : 0);
    const tail = mesh(new THREE.ConeGeometry(0.12, 0.7, 5), fur, Math.sin(a) * 0.25, 0.35, -0.3 - Math.cos(a) * 0.1);
    tail.rotation.x = -0.9;
    tail.rotation.z = a * 0.6;
    body.add(tail);
  }
  head.add(body);
  head.position.y = 0;
  root.add(head);
  const spin = new THREE.Group();
  spin.position.y = 2.2;
  const ice = mat(0xbff4ff, { emissive: 0x4fd8ff, emissiveIntensity: 0.9, rough: 0.15 });
  for (let i = 0; i < 2 + level; i++) {
    const a = (i / (2 + level)) * Math.PI * 2;
    const shard = mesh(new THREE.OctahedronGeometry(0.12, 0), ice, Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55, false);
    shard.scale.y = 1.8;
    spin.add(shard);
  }
  root.add(spin);
  return { root, head, spin, recoil: null, height: 2.6 };
}

function buildGeneral(level: number): TowerVisual {
  const root = new THREE.Group();
  const head = new THREE.Group();
  root.add(stoneBase(1.7, 0.35));
  root.add(mesh(new THREE.BoxGeometry(1.5, 0.25, 1.1), mat(0x7a2a22), 0, 0.5, 0));
  // 七爺（白、高帽）與八爺（黑、矮）兩尊神將
  const armor = level >= 3 ? mat(C.gold, { metal: 0.6, rough: 0.35 }) : null;
  const pair: Array<[number, number, number, number]> = [
    [-0.4, 0xf2efe6, 1.25, 0x2a2a2a],
    [0.4, 0x2b2b30, 1.0, 0xf2efe6],
  ];
  for (const [x, robe, h, hat] of pair) {
    const g = new THREE.Group();
    g.position.set(x, 0.62, 0);
    g.add(mesh(new THREE.CylinderGeometry(0.2, 0.3, h * 0.7, 6), armor ?? mat(robe), 0, h * 0.35, 0));
    g.add(mesh(new THREE.BoxGeometry(0.28, 0.28, 0.26), mat(robe === 0xf2efe6 ? 0xf7f4ee : 0x3a3a40), 0, h * 0.7 + 0.14, 0));
    const hatM = mesh(new THREE.CylinderGeometry(0.1, 0.17, robe === 0xf2efe6 ? 0.55 : 0.2, 6), mat(hat), 0, h * 0.7 + 0.28 + (robe === 0xf2efe6 ? 0.27 : 0.1), 0);
    g.add(hatM);
    // 鎖鏈
    const chain = mesh(new THREE.TorusGeometry(0.22, 0.03, 4, 10), mat(0x8a8f96, { metal: 0.8, rough: 0.3 }), 0.1, h * 0.45, 0.22);
    chain.rotation.x = Math.PI / 2;
    g.add(chain);
    head.add(g);
  }
  // 香爐
  root.add(mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.18, 8), mat(0x9a6a2a, { metal: 0.5 }), 0, 0.72, 0.45));
  root.add(head);
  return { root, head, spin: null, recoil: null, height: 2.4 };
}

function buildBagua(level: number): TowerVisual {
  const root = new THREE.Group();
  const head = new THREE.Group();
  root.add(stoneBase(1.5, 0.3));
  root.add(mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.25, 8), mat(0x6b2b1d), 0, 0.42, 0));
  // 八卦盤：八邊形＋太極
  const spin = new THREE.Group();
  spin.position.y = 0.62;
  const discMat = mat(level >= 3 ? C.gold : level === 2 ? 0xd8dde2 : 0xc98a3a, { metal: 0.6, rough: 0.35 });
  spin.add(mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.1, 8), discMat, 0, 0, 0));
  spin.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 16, 1, false, 0, Math.PI), mat(0xf4f1e8), 0, 0.02, 0));
  spin.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 16, 1, false, Math.PI, Math.PI), mat(0x1d1d1d), 0, 0.02, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    spin.add(mesh(new THREE.BoxGeometry(0.22, 0.04, 0.06), mat(0x1d1d1d), Math.cos(a) * 0.5, 0.07, Math.sin(a) * 0.5));
  }
  root.add(spin);
  // 浮在上方的大銅錢
  const coin = new THREE.Group();
  coin.position.y = 1.5;
  const coinMesh = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 20), mat(0xffcf4d, { metal: 0.7, rough: 0.3, emissive: 0x6b4a00, emissiveIntensity: 0.5 }), 0, 0, 0, false);
  coinMesh.rotation.x = Math.PI / 2;
  coin.add(coinMesh);
  coin.add(mesh(new THREE.BoxGeometry(0.14, 0.14, 0.08), mat(0x6b2b1d), 0, 0, 0, false));
  head.add(coin);
  root.add(head);
  return { root, head, spin, recoil: null, height: 2.0 };
}

/** 第 4 級分支：在第 3 級模型上加一圈光環與頂飾，兩條分支用不同顏色 */
function addBranchCrown(v: TowerVisual, branch: 0 | 1): void {
  const color = branch === 0 ? 0xffd34d : 0x5df2c0;
  const ring = mesh(new THREE.TorusGeometry(0.95, 0.06, 6, 28), mat(color, { emissive: color, emissiveIntensity: 1.1, metal: 0.4, rough: 0.3 }), 0, 0.28, 0, false);
  ring.rotation.x = Math.PI / 2;
  v.root.add(ring);
  const gem = mesh(new THREE.OctahedronGeometry(0.2, 0), mat(color, { emissive: color, emissiveIntensity: 1.5, rough: 0.2 }), 0, v.height + 0.5, 0, false);
  gem.name = "crown";
  v.root.add(gem);
  v.height += 0.5;
}

export function buildTower(kind: TowerKind, level: number, branch: 0 | 1 | null = null): TowerVisual {
  const lv = Math.min(level, 3);
  let v: TowerVisual;
  if (kind === "archer") v = buildArcher(lv);
  else if (kind === "mage") v = buildMage(lv);
  else if (kind === "cannon") v = buildCannon(lv);
  else if (kind === "barracks") v = buildBarracks(lv);
  else if (kind === "frost") v = buildFrost(lv);
  else if (kind === "general") v = buildGeneral(lv);
  else v = buildBagua(lv);
  if (level >= 4) addBranchCrown(v, branch ?? 0);
  return v;
}

/* =============================== 敵人 =============================== */

export interface EnemyVisual {
  root: THREE.Group;
  /** 走路時上下跳動的身體 */
  body: THREE.Group;
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  wings: THREE.Object3D[];
  /** 受傷閃白用的材質（每隻敵人自己一份） */
  flashMats: THREE.MeshStandardMaterial[];
  hpBar: THREE.Group;
  hpFill: THREE.Mesh;
  /** 飛行高度 */
  hover: number;
}

function own(color: number, list: THREE.MeshStandardMaterial[], opts: Parameters<typeof mat>[1] = {}): THREE.MeshStandardMaterial {
  const m = mat(color, opts).clone();
  list.push(m);
  return m;
}

function limb(geo: THREE.BufferGeometry, material: THREE.Material, pivot: [number, number, number], offsetY: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(...pivot);
  g.add(mesh(geo, material, 0, offsetY, 0));
  return g;
}

export function hpBar(y: number, width: number): { bar: THREE.Group; fill: THREE.Mesh } {
  const bar = new THREE.Group();
  bar.position.y = y;
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(width + 0.08, 0.2), new THREE.MeshBasicMaterial({ color: 0x14080a, transparent: true, opacity: 0.85, depthWrite: false }));
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(width, 0.13), new THREE.MeshBasicMaterial({ color: 0x5ee06b, depthWrite: false, transparent: true }));
  fill.position.z = 0.01;
  fill.userData.width = width;
  bg.renderOrder = 10;
  fill.renderOrder = 11;
  bar.add(bg, fill);
  return { bar, fill };
}

export function buildEnemy(kind: EnemyKind): EnemyVisual {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const legs: THREE.Object3D[] = [];
  const arms: THREE.Object3D[] = [];
  const wings: THREE.Object3D[] = [];
  const flash: THREE.MeshStandardMaterial[] = [];
  let barY = 1.6;
  let barW = 0.9;
  let hover = 0;

  if (kind === "goblin") {
    const skin = own(0x6fb84a, flash);
    const cloth = own(0x6b4a2b, flash);
    body.add(mesh(new THREE.BoxGeometry(0.5, 0.5, 0.36), cloth, 0, 0.62, 0));
    const head = mesh(new THREE.BoxGeometry(0.5, 0.42, 0.44), skin, 0, 1.08, 0.02);
    body.add(head);
    for (const s of [-1, 1]) {
      const ear = mesh(new THREE.ConeGeometry(0.1, 0.42, 4), skin, s * 0.34, 1.14, 0);
      ear.rotation.z = -s * 1.2;
      body.add(ear);
      body.add(mesh(new THREE.BoxGeometry(0.07, 0.07, 0.04), mat(0xffe14d, { emissive: 0xffc400, emissiveIntensity: 0.8 }), s * 0.12, 1.12, 0.25, false));
    }
    const knife = limb(new THREE.BoxGeometry(0.08, 0.5, 0.08), skin, [0.32, 0.8, 0.05], -0.22);
    knife.add(mesh(new THREE.BoxGeometry(0.05, 0.36, 0.1), mat(C.stoneLight, { metal: 0.6, rough: 0.3 }), 0, -0.55, 0.08));
    arms.push(knife, limb(new THREE.BoxGeometry(0.08, 0.45, 0.08), skin, [-0.32, 0.8, 0], -0.2));
    for (const s of [-1, 1]) legs.push(limb(new THREE.BoxGeometry(0.14, 0.4, 0.14), skin, [s * 0.13, 0.4, 0], -0.2));
    barY = 1.6;
    barW = 0.7;
  } else if (kind === "worg") {
    const fur = own(0x7c7f86, flash);
    const dark = own(0x4b4e55, flash);
    body.add(mesh(new THREE.BoxGeometry(0.56, 0.5, 1.2), fur, 0, 0.78, 0));
    body.add(mesh(new THREE.BoxGeometry(0.6, 0.18, 0.9), dark, 0, 1.08, -0.05));
    const head = mesh(new THREE.BoxGeometry(0.44, 0.4, 0.5), fur, 0, 0.98, 0.78);
    body.add(head);
    body.add(mesh(new THREE.BoxGeometry(0.28, 0.22, 0.32), dark, 0, 0.88, 1.12));
    for (const s of [-1, 1]) {
      body.add(mesh(new THREE.ConeGeometry(0.08, 0.24, 4), dark, s * 0.15, 1.27, 0.7));
      body.add(mesh(new THREE.BoxGeometry(0.07, 0.06, 0.04), mat(0xff4d3d, { emissive: 0xff2200, emissiveIntensity: 1 }), s * 0.13, 1.03, 1.04, false));
    }
    const tail = mesh(new THREE.BoxGeometry(0.12, 0.12, 0.6), dark, 0, 1.0, -0.82);
    tail.rotation.x = 0.5;
    body.add(tail);
    for (const [x, z] of [[-0.2, 0.4], [0.2, -0.4], [0.2, 0.4], [-0.2, -0.4]]) legs.push(limb(new THREE.BoxGeometry(0.14, 0.55, 0.14), fur, [x, 0.55, z], -0.27));
    barY = 1.7;
    barW = 0.9;
  } else if (kind === "orc") {
    const skin = own(0x5f8a3a, flash);
    const leather = own(0x5b3b22, flash);
    body.add(mesh(new THREE.BoxGeometry(0.85, 0.75, 0.55), leather, 0, 1.0, 0));
    body.add(mesh(new THREE.BoxGeometry(0.95, 0.22, 0.62), own(0x3d3d3d, flash, { metal: 0.4 }), 0, 1.42, 0));
    body.add(mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), skin, 0, 1.75, 0.05));
    for (const s of [-1, 1]) {
      const tusk = mesh(new THREE.ConeGeometry(0.05, 0.18, 4), mat(0xf4ecd8), s * 0.13, 1.6, 0.3);
      tusk.rotation.x = -0.4;
      body.add(tusk);
    }
    const axeArm = limb(new THREE.BoxGeometry(0.2, 0.7, 0.2), skin, [0.55, 1.3, 0], -0.32);
    axeArm.add(mesh(new THREE.BoxGeometry(0.07, 0.9, 0.07), mat(C.woodDark), 0, -0.7, 0.2));
    axeArm.add(mesh(new THREE.BoxGeometry(0.05, 0.38, 0.4), mat(C.stoneLight, { metal: 0.6, rough: 0.35 }), 0, -0.4, 0.38));
    arms.push(axeArm, limb(new THREE.BoxGeometry(0.2, 0.7, 0.2), skin, [-0.55, 1.3, 0], -0.32));
    for (const s of [-1, 1]) legs.push(limb(new THREE.BoxGeometry(0.26, 0.62, 0.26), leather, [s * 0.22, 0.62, 0], -0.31));
    barY = 2.3;
    barW = 1.0;
  } else if (kind === "knight") {
    const armor = own(0x2e3138, flash, { metal: 0.7, rough: 0.35 });
    const trim = own(0x8a1c22, flash);
    body.add(mesh(new THREE.BoxGeometry(0.75, 0.85, 0.5), armor, 0, 1.15, 0));
    body.add(mesh(new THREE.BoxGeometry(0.8, 0.12, 0.55), trim, 0, 0.75, 0));
    body.add(mesh(new THREE.BoxGeometry(0.46, 0.5, 0.46), armor, 0, 1.85, 0));
    body.add(mesh(new THREE.BoxGeometry(0.34, 0.06, 0.02), mat(0xff3b30, { emissive: 0xff1a00, emissiveIntensity: 1.2 }), 0, 1.88, 0.24, false));
    const plume = mesh(new THREE.BoxGeometry(0.08, 0.3, 0.5), trim, 0, 2.2, -0.05);
    body.add(plume);
    for (const s of [-1, 1]) body.add(mesh(new THREE.SphereGeometry(0.2, 6, 4), armor, s * 0.48, 1.55, 0));
    const swordArm = limb(new THREE.BoxGeometry(0.18, 0.7, 0.18), armor, [0.5, 1.5, 0], -0.32);
    swordArm.add(mesh(new THREE.BoxGeometry(0.07, 1.0, 0.14), mat(0xcfd6de, { metal: 0.8, rough: 0.2 }), 0, -0.95, 0.12));
    const shieldArm = limb(new THREE.BoxGeometry(0.18, 0.7, 0.18), armor, [-0.5, 1.5, 0], -0.32);
    shieldArm.add(mesh(new THREE.BoxGeometry(0.08, 0.75, 0.6), trim, -0.08, -0.45, 0.15));
    arms.push(swordArm, shieldArm);
    for (const s of [-1, 1]) legs.push(limb(new THREE.BoxGeometry(0.24, 0.72, 0.26), armor, [s * 0.2, 0.72, 0], -0.36));
    barY = 2.55;
    barW = 1.0;
  } else if (kind === "gargoyle") {
    const stone = own(0x6b6478, flash);
    const darkStone = own(0x47405a, flash);
    hover = 2.0;
    body.add(mesh(new THREE.BoxGeometry(0.55, 0.65, 0.5), stone, 0, 0.6, 0));
    body.add(mesh(new THREE.BoxGeometry(0.42, 0.4, 0.42), stone, 0, 1.08, 0.12));
    for (const s of [-1, 1]) {
      const horn = mesh(new THREE.ConeGeometry(0.07, 0.3, 4), darkStone, s * 0.16, 1.36, 0.05);
      horn.rotation.z = -s * 0.4;
      body.add(horn);
      body.add(mesh(new THREE.BoxGeometry(0.07, 0.05, 0.04), mat(0x66ffd9, { emissive: 0x2affc0, emissiveIntensity: 1.3 }), s * 0.1, 1.12, 0.34, false));
      const wing = new THREE.Group();
      wing.position.set(s * 0.26, 0.85, -0.1);
      const membrane = mesh(new THREE.BoxGeometry(1.1, 0.05, 0.7), darkStone, s * 0.55, 0, -0.1);
      membrane.rotation.y = s * 0.25;
      wing.add(membrane);
      wing.userData.side = s;
      wings.push(wing);
    }
    for (const s of [-1, 1]) legs.push(limb(new THREE.BoxGeometry(0.14, 0.35, 0.14), stone, [s * 0.15, 0.3, 0.05], -0.17));
    barY = 1.75;
    barW = 0.9;
  } else if (kind === "necro") {
    const robe = own(0x3a1f5c, flash);
    const bone = own(0xe8e0cc, flash);
    body.add(mesh(new THREE.CylinderGeometry(0.28, 0.55, 1.3, 7), robe, 0, 0.75, 0));
    body.add(mesh(new THREE.BoxGeometry(0.42, 0.44, 0.4), bone, 0, 1.6, 0.02));
    const hood = mesh(new THREE.ConeGeometry(0.4, 0.7, 6), robe, 0, 1.85, -0.05);
    body.add(hood);
    for (const s of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.09, 0.07, 0.04), mat(0x9bff6a, { emissive: 0x5aff2a, emissiveIntensity: 1.4 }), s * 0.1, 1.62, 0.22, false));
    const staff = limb(new THREE.BoxGeometry(0.12, 0.55, 0.12), robe, [0.4, 1.3, 0], -0.25);
    staff.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 5), mat(0x2b2b2b), 0.05, -0.3, 0.15));
    staff.add(mesh(new THREE.OctahedronGeometry(0.16, 0), mat(0x7dff4a, { emissive: 0x3aff1a, emissiveIntensity: 1.6 }), 0.05, 0.6, 0.15, false));
    arms.push(staff, limb(new THREE.BoxGeometry(0.12, 0.55, 0.12), robe, [-0.4, 1.3, 0], -0.25));
    for (const s of [-1, 1]) legs.push(limb(new THREE.BoxGeometry(0.12, 0.3, 0.12), bone, [s * 0.14, 0.2, 0], -0.1));
    barY = 2.5;
    barW = 0.9;
  } else if (kind === "colossus") {
    const iron = own(0x5a5f68, flash, { metal: 0.75, rough: 0.35 });
    const dark = own(0x30333a, flash, { metal: 0.6, rough: 0.4 });
    const glow = mat(0xff6a1a, { emissive: 0xff4400, emissiveIntensity: 1.8 });
    body.add(mesh(new THREE.BoxGeometry(1.8, 1.6, 1.1), iron, 0, 2.3, 0));
    body.add(mesh(new THREE.BoxGeometry(0.9, 0.5, 0.1), glow, 0, 2.4, 0.56, false));
    body.add(mesh(new THREE.BoxGeometry(1.3, 0.5, 0.9), dark, 0, 1.35, 0));
    body.add(mesh(new THREE.BoxGeometry(0.8, 0.7, 0.8), iron, 0, 3.4, 0.1));
    body.add(mesh(new THREE.BoxGeometry(0.6, 0.12, 0.05), glow, 0, 3.45, 0.52, false));
    for (const s of [-1, 1]) {
      body.add(mesh(new THREE.BoxGeometry(0.7, 0.5, 0.9), dark, s * 1.15, 3.0, 0));
      body.add(mesh(new THREE.ConeGeometry(0.15, 0.5, 4), dark, s * 1.2, 3.45, 0));
    }
    const fistR = limb(new THREE.BoxGeometry(0.5, 1.5, 0.5), iron, [1.2, 2.7, 0], -0.75);
    fistR.add(mesh(new THREE.BoxGeometry(0.7, 0.6, 0.7), dark, 0, -1.6, 0));
    const fistL = limb(new THREE.BoxGeometry(0.5, 1.5, 0.5), iron, [-1.2, 2.7, 0], -0.75);
    fistL.add(mesh(new THREE.BoxGeometry(0.7, 0.6, 0.7), dark, 0, -1.6, 0));
    arms.push(fistR, fistL);
    for (const s of [-1, 1]) legs.push(limb(new THREE.BoxGeometry(0.6, 1.1, 0.7), dark, [s * 0.45, 1.1, 0], -0.55));
    barY = 4.3;
    barW = 2.0;
  } else if (kind === "imp") {
    const skin = own(0x4fd36a, flash);
    body.add(mesh(new THREE.SphereGeometry(0.48, 8, 6), skin, 0, 0.72, 0));
    body.add(mesh(new THREE.BoxGeometry(0.5, 0.18, 0.4), own(0x8a3b1f, flash), 0, 0.42, 0));
    for (const s of [-1, 1]) {
      const horn = mesh(new THREE.ConeGeometry(0.07, 0.3, 5), mat(0xf4f1e8), s * 0.2, 1.22, 0.05);
      horn.rotation.z = -s * 0.3;
      body.add(horn);
      body.add(mesh(new THREE.BoxGeometry(0.1, 0.1, 0.04), mat(0xffffff), s * 0.15, 0.85, 0.43, false));
      body.add(mesh(new THREE.BoxGeometry(0.05, 0.05, 0.02), mat(0x111111), s * 0.15, 0.85, 0.46, false));
      body.add(mesh(new THREE.ConeGeometry(0.04, 0.12, 4), mat(0xf4f1e8), s * 0.1, 0.6, 0.42, false));
    }
    arms.push(limb(new THREE.BoxGeometry(0.1, 0.34, 0.1), skin, [0.45, 0.8, 0], -0.17), limb(new THREE.BoxGeometry(0.1, 0.34, 0.1), skin, [-0.45, 0.8, 0], -0.17));
    for (const s of [-1, 1]) legs.push(limb(new THREE.BoxGeometry(0.14, 0.3, 0.14), skin, [s * 0.18, 0.32, 0], -0.15));
    barY = 1.6;
    barW = 0.75;
  } else if (kind === "fox") {
    const fur = own(0x37c7b4, flash);
    const pale = own(0xd8fff6, flash);
    body.add(mesh(new THREE.BoxGeometry(0.42, 0.4, 1.0), fur, 0, 0.7, 0));
    body.add(mesh(new THREE.BoxGeometry(0.38, 0.36, 0.42), fur, 0, 0.92, 0.62));
    body.add(mesh(new THREE.BoxGeometry(0.2, 0.16, 0.3), pale, 0, 0.84, 0.92));
    for (const s of [-1, 1]) {
      body.add(mesh(new THREE.ConeGeometry(0.09, 0.3, 4), fur, s * 0.13, 1.22, 0.58));
      body.add(mesh(new THREE.BoxGeometry(0.07, 0.04, 0.03), mat(0xffe14d, { emissive: 0xffc400, emissiveIntensity: 1.2 }), s * 0.1, 0.98, 0.84, false));
    }
    for (let i = 0; i < 3; i++) {
      const tail = mesh(new THREE.ConeGeometry(0.16, 0.9, 6), i === 1 ? pale : fur, (i - 1) * 0.18, 0.95, -0.85);
      tail.rotation.x = -1.0;
      tail.rotation.z = (i - 1) * 0.35;
      body.add(tail);
    }
    for (const [x, z] of [[-0.15, 0.35], [0.15, -0.35], [0.15, 0.35], [-0.15, -0.35]]) legs.push(limb(new THREE.BoxGeometry(0.1, 0.5, 0.1), fur, [x, 0.5, z], -0.25));
    barY = 1.55;
    barW = 0.8;
  } else if (kind === "eye") {
    const robe = own(0x6b4fc8, flash);
    hover = 1.7;
    body.add(mesh(new THREE.ConeGeometry(0.55, 1.4, 7), robe, 0, 0.5, 0));
    const head = mesh(new THREE.SphereGeometry(0.42, 10, 8), own(0xe8e2ff, flash), 0, 1.35, 0);
    body.add(head);
    body.add(mesh(new THREE.SphereGeometry(0.17, 8, 6), mat(0xff3b3b, { emissive: 0xff1a1a, emissiveIntensity: 1.2 }), 0, 1.38, 0.33, false));
    body.add(mesh(new THREE.BoxGeometry(0.22, 0.42, 0.02), mat(0xffd34d, { emissive: 0x6b4a00, emissiveIntensity: 0.6 }), 0, 1.72, 0.3, false));
    for (const s of [-1, 1]) {
      const wisp = new THREE.Group();
      wisp.position.set(s * 0.75, 1.0, 0);
      wisp.add(mesh(new THREE.SphereGeometry(0.14, 6, 5), mat(0x9b7dff, { emissive: 0x7b4dff, emissiveIntensity: 1.6 }), 0, 0, 0, false));
      wisp.userData.side = s;
      wings.push(wisp);
    }
    barY = 2.1;
    barW = 0.9;
  } else if (kind === "oniking") {
    const skin = own(0xd8394a, flash);
    const iron = own(0x26282e, flash, { metal: 0.6, rough: 0.4 });
    body.add(mesh(new THREE.BoxGeometry(1.5, 1.4, 0.95), skin, 0, 1.9, 0));
    body.add(mesh(new THREE.BoxGeometry(1.6, 0.5, 1.0), iron, 0, 1.2, 0));
    body.add(mesh(new THREE.BoxGeometry(0.75, 0.7, 0.7), skin, 0, 2.95, 0.1));
    for (const s of [-1, 1]) {
      const horn = mesh(new THREE.ConeGeometry(0.11, 0.6, 5), mat(0xffd34d, { metal: 0.5, rough: 0.3 }), s * 0.25, 3.5, 0.05);
      horn.rotation.z = -s * 0.25;
      body.add(horn);
      body.add(mesh(new THREE.BoxGeometry(0.75, 0.35, 0.9), iron, s * 0.95, 2.5, 0));
      for (let i = 0; i < 2; i++) body.add(mesh(new THREE.ConeGeometry(0.09, 0.35, 4), iron, s * (0.8 + i * 0.3), 2.8, 0));
      body.add(mesh(new THREE.BoxGeometry(0.12, 0.08, 0.05), mat(0xffe066, { emissive: 0xffc400, emissiveIntensity: 1.4 }), s * 0.17, 3.02, 0.46, false));
      body.add(mesh(new THREE.ConeGeometry(0.05, 0.18, 4), mat(0xf4f1e8), s * 0.15, 2.72, 0.46, false));
    }
    const clubArm = limb(new THREE.BoxGeometry(0.4, 1.2, 0.4), skin, [1.05, 2.3, 0], -0.55);
    const club = mesh(new THREE.CylinderGeometry(0.24, 0.12, 1.5, 6), iron, 0, -1.4, 0.35);
    club.rotation.x = 0.4;
    clubArm.add(club);
    arms.push(clubArm, limb(new THREE.BoxGeometry(0.4, 1.2, 0.4), skin, [-1.05, 2.3, 0], -0.55));
    for (const s of [-1, 1]) legs.push(limb(new THREE.BoxGeometry(0.5, 0.95, 0.5), iron, [s * 0.4, 0.95, 0], -0.45));
    barY = 4.0;
    barW = 1.8;
  } else if (kind === "soul") {
    const ghost = own(0xbfe8ff, flash);
    ghost.transparent = true;
    ghost.opacity = 0.72;
    hover = 0.25;
    body.add(mesh(new THREE.ConeGeometry(0.42, 1.2, 8), ghost, 0, 0.6, 0));
    body.add(mesh(new THREE.SphereGeometry(0.33, 8, 6), ghost, 0, 1.3, 0));
    for (const s of [-1, 1]) body.add(mesh(new THREE.SphereGeometry(0.06, 5, 4), mat(0x1a2a3a), s * 0.11, 1.34, 0.28, false));
    const tag = mesh(new THREE.BoxGeometry(0.16, 0.36, 0.02), mat(0xffd34d), 0, 1.22, 0.33, false);
    body.add(tag);
    arms.push(limb(new THREE.BoxGeometry(0.09, 0.4, 0.09), ghost, [0.3, 1.0, 0.15], -0.2), limb(new THREE.BoxGeometry(0.09, 0.4, 0.09), ghost, [-0.3, 1.0, 0.15], -0.2));
    for (const a of arms) a.rotation.x = -1.4;
    barY = 1.8;
    barW = 0.75;
  } else if (kind === "bride") {
    const red = own(0xc4161c, flash);
    const gold = own(0xffc94d, flash, { metal: 0.5, rough: 0.35 });
    body.add(mesh(new THREE.CylinderGeometry(0.3, 0.7, 1.6, 8), red, 0, 0.8, 0));
    body.add(mesh(new THREE.BoxGeometry(0.78, 0.12, 0.6), gold, 0, 1.1, 0));
    body.add(mesh(new THREE.SphereGeometry(0.3, 8, 6), own(0xf6ece2, flash), 0, 1.85, 0));
    body.add(mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.22, 8), gold, 0, 2.13, 0));
    const veil = mesh(new THREE.BoxGeometry(0.55, 0.55, 0.04), mat(0xe0141c), 0, 1.82, 0.3, false);
    body.add(veil);
    for (const s of [-1, 1]) body.add(mesh(new THREE.SphereGeometry(0.06, 5, 4), mat(0xffd34d, { emissive: 0xffaa00, emissiveIntensity: 1 }), s * 0.32, 2.15, 0, false));
    arms.push(limb(new THREE.BoxGeometry(0.16, 0.6, 0.16), red, [0.42, 1.5, 0], -0.3), limb(new THREE.BoxGeometry(0.16, 0.6, 0.16), red, [-0.42, 1.5, 0], -0.3));
    barY = 2.6;
    barW = 1.0;
  } else if (kind === "oxhead") {
    const skin = own(0x5b3a2a, flash);
    const armor = own(0x2a2420, flash, { metal: 0.5, rough: 0.45 });
    const gold = mat(0xc9a14d, { metal: 0.6, rough: 0.35 });
    body.add(mesh(new THREE.BoxGeometry(1.6, 1.5, 1.0), armor, 0, 2.0, 0));
    body.add(mesh(new THREE.BoxGeometry(1.7, 0.2, 1.05), gold, 0, 1.3, 0));
    body.add(mesh(new THREE.BoxGeometry(0.8, 0.75, 0.85), skin, 0, 3.1, 0.15));
    body.add(mesh(new THREE.BoxGeometry(0.5, 0.35, 0.3), own(0x7a5038, flash), 0, 2.95, 0.65));
    body.add(mesh(new THREE.TorusGeometry(0.12, 0.03, 4, 10), gold, 0, 2.86, 0.82, false));
    for (const s of [-1, 1]) {
      const horn = mesh(new THREE.ConeGeometry(0.12, 0.8, 6), mat(0xe8e0cc), s * 0.6, 3.5, 0.05);
      horn.rotation.z = -s * 1.1;
      body.add(horn);
      body.add(mesh(new THREE.BoxGeometry(0.12, 0.08, 0.05), mat(0xff3b30, { emissive: 0xff1a00, emissiveIntensity: 1.5 }), s * 0.22, 3.2, 0.58, false));
      body.add(mesh(new THREE.BoxGeometry(0.75, 0.4, 0.9), armor, s * 1.05, 2.6, 0));
    }
    const axeArm = limb(new THREE.BoxGeometry(0.42, 1.25, 0.42), skin, [1.1, 2.4, 0], -0.6);
    axeArm.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.0, 5), mat(C.woodDark), 0, -1.3, 0.3));
    axeArm.add(mesh(new THREE.BoxGeometry(0.08, 0.7, 0.8), mat(0x8a8f96, { metal: 0.7, rough: 0.3 }), 0, -0.5, 0.65));
    arms.push(axeArm, limb(new THREE.BoxGeometry(0.42, 1.25, 0.42), skin, [-1.1, 2.4, 0], -0.6));
    for (const s of [-1, 1]) legs.push(limb(new THREE.BoxGeometry(0.5, 1.0, 0.55), armor, [s * 0.42, 1.0, 0], -0.5));
    barY = 4.1;
    barW = 1.9;
  } else if (kind === "fiend") {
    const skin = own(0x8a1f2a, flash);
    const dark = own(0x2a1016, flash);
    body.add(mesh(new THREE.BoxGeometry(0.6, 0.6, 0.42), skin, 0, 0.75, 0));
    body.add(mesh(new THREE.BoxGeometry(0.46, 0.4, 0.42), dark, 0, 1.25, 0.02));
    body.add(mesh(new THREE.ConeGeometry(0.26, 0.55, 6), mat(0xff7a1a, { emissive: 0xff4a00, emissiveIntensity: 1.8 }), 0, 1.7, 0, false));
    for (const s of [-1, 1]) {
      const horn = mesh(new THREE.ConeGeometry(0.06, 0.26, 4), mat(0x1a1a1a), s * 0.2, 1.5, 0);
      horn.rotation.z = -s * 0.5;
      body.add(horn);
      body.add(mesh(new THREE.BoxGeometry(0.08, 0.05, 0.04), mat(0xffd34d, { emissive: 0xffaa00, emissiveIntensity: 1.4 }), s * 0.1, 1.28, 0.23, false));
    }
    const claw = limb(new THREE.BoxGeometry(0.13, 0.5, 0.13), skin, [0.38, 0.95, 0], -0.25);
    claw.add(mesh(new THREE.ConeGeometry(0.08, 0.3, 4), mat(0xe8e0cc), 0, -0.6, 0.05));
    arms.push(claw, limb(new THREE.BoxGeometry(0.13, 0.5, 0.13), skin, [-0.38, 0.95, 0], -0.25));
    for (const s of [-1, 1]) legs.push(limb(new THREE.BoxGeometry(0.16, 0.45, 0.16), dark, [s * 0.15, 0.45, 0], -0.22));
    barY = 2.05;
    barW = 0.8;
  } else if (kind === "shade") {
    const dark = own(0x2a1a3a, flash);
    const wingMat = own(0x4a2a6a, flash);
    hover = 2.0;
    body.add(mesh(new THREE.ConeGeometry(0.4, 1.2, 6), dark, 0, 0.5, 0));
    body.add(mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), dark, 0, 1.25, 0.08));
    for (const s of [-1, 1]) {
      body.add(mesh(new THREE.BoxGeometry(0.1, 0.05, 0.04), mat(0xff3bd8, { emissive: 0xff1ac0, emissiveIntensity: 1.6 }), s * 0.11, 1.3, 0.3, false));
      const horn = mesh(new THREE.ConeGeometry(0.05, 0.3, 4), mat(0x111111), s * 0.15, 1.55, 0.05);
      horn.rotation.z = -s * 0.5;
      body.add(horn);
      const wing = new THREE.Group();
      wing.position.set(s * 0.25, 0.95, -0.1);
      const m = mesh(new THREE.BoxGeometry(1.4, 0.04, 0.8), wingMat, s * 0.7, 0, -0.1);
      m.rotation.y = s * 0.35;
      wing.add(m);
      wing.userData.side = s;
      wings.push(wing);
    }
    barY = 1.9;
    barW = 1.0;
  } else if (kind === "demonlord") {
    const skin = own(0x3a0f1e, flash);
    const armor = own(0x1a1016, flash, { metal: 0.6, rough: 0.35 });
    const gold = mat(0xd8a43a, { metal: 0.7, rough: 0.3 });
    const glow = mat(0xff3bd8, { emissive: 0xd81aa8, emissiveIntensity: 1.6 });
    body.add(mesh(new THREE.BoxGeometry(1.8, 1.7, 1.1), armor, 0, 2.3, 0));
    body.add(mesh(new THREE.BoxGeometry(0.7, 0.7, 0.08), glow, 0, 2.4, 0.56, false));
    body.add(mesh(new THREE.BoxGeometry(1.9, 0.22, 1.15), gold, 0, 1.5, 0));
    body.add(mesh(new THREE.BoxGeometry(1.5, 0.8, 0.9), skin, 0, 1.1, 0));
    body.add(mesh(new THREE.BoxGeometry(0.85, 0.85, 0.8), skin, 0, 3.6, 0.1));
    for (let i = 0; i < 5; i++) body.add(mesh(new THREE.ConeGeometry(0.08, 0.4, 4), gold, -0.36 + i * 0.18, 4.15, 0.1));
    for (const s of [-1, 1]) {
      const horn = mesh(new THREE.ConeGeometry(0.13, 0.9, 6), mat(0x111111), s * 0.5, 4.1, 0);
      horn.rotation.z = -s * 0.6;
      body.add(horn);
      body.add(mesh(new THREE.BoxGeometry(0.14, 0.08, 0.05), glow, s * 0.2, 3.7, 0.51, false));
      body.add(mesh(new THREE.BoxGeometry(0.8, 0.5, 1.0), armor, s * 1.25, 3.0, 0));
      const wing = new THREE.Group();
      wing.position.set(s * 0.6, 2.9, -0.6);
      const m = mesh(new THREE.BoxGeometry(2.4, 0.06, 1.4), own(0x4a1030, flash), s * 1.2, 0.2, -0.2);
      m.rotation.y = s * 0.3;
      wing.add(m);
      wing.userData.side = s;
      wings.push(wing);
    }
    const swordArm = limb(new THREE.BoxGeometry(0.5, 1.5, 0.5), skin, [1.3, 2.8, 0], -0.7);
    swordArm.add(mesh(new THREE.BoxGeometry(0.12, 2.4, 0.3), glow, 0, -1.9, 0.35, false));
    arms.push(swordArm, limb(new THREE.BoxGeometry(0.5, 1.5, 0.5), skin, [-1.3, 2.8, 0], -0.7));
    for (const s of [-1, 1]) legs.push(limb(new THREE.BoxGeometry(0.6, 1.1, 0.65), armor, [s * 0.5, 1.1, 0], -0.55));
    barY = 4.9;
    barW = 2.2;
  } else {
    // troll
    const skin = own(0x4f8f82, flash);
    const dark = own(0x37675e, flash);
    body.add(mesh(new THREE.BoxGeometry(1.2, 1.1, 0.85), skin, 0, 1.45, 0));
    body.add(mesh(new THREE.BoxGeometry(1.25, 0.3, 0.9), own(0x6b4a2b, flash), 0, 0.92, 0));
    body.add(mesh(new THREE.BoxGeometry(0.6, 0.5, 0.55), skin, 0, 2.2, 0.25));
    body.add(mesh(new THREE.BoxGeometry(0.4, 0.14, 0.1), dark, 0, 2.06, 0.54));
    for (const s of [-1, 1]) body.add(mesh(new THREE.BoxGeometry(0.08, 0.06, 0.04), mat(0xffd14d, { emissive: 0xffaa00, emissiveIntensity: 1 }), s * 0.14, 2.3, 0.53, false));
    const clubArm = limb(new THREE.BoxGeometry(0.32, 1.0, 0.32), skin, [0.78, 1.8, 0], -0.45);
    clubArm.add(mesh(new THREE.CylinderGeometry(0.2, 0.1, 1.1, 6), mat(C.woodDark), 0, -1.1, 0.3));
    arms.push(clubArm, limb(new THREE.BoxGeometry(0.32, 1.0, 0.32), skin, [-0.78, 1.8, 0], -0.45));
    for (const s of [-1, 1]) legs.push(limb(new THREE.BoxGeometry(0.4, 0.8, 0.4), dark, [s * 0.32, 0.8, 0], -0.4));
    barY = 2.95;
    barW = 1.3;
  }

  for (const l of legs) body.add(l);
  for (const a of arms) body.add(a);
  for (const w of wings) body.add(w);

  const { bar, fill } = hpBar(barY + hover, barW);
  root.add(bar);
  // 地上的影子
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45 + barW * 0.25, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);
  body.position.y = hover;

  return { root, body, legs, arms, wings, flashMats: flash, hpBar: bar, hpFill: fill, hover };
}

/* =============================== 場景物件 =============================== */

export function buildTree(scale = 1, seed = 0): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.12 * scale, 0.18 * scale, 0.9 * scale, 6), mat(C.woodDark), 0, 0.45 * scale, 0));
  const greens = [0x2f7a3b, 0x3a8a45, 0x276b33];
  const leaf = mat(greens[seed % 3]);
  g.add(mesh(new THREE.ConeGeometry(0.85 * scale, 1.3 * scale, 7), leaf, 0, 1.3 * scale, 0));
  g.add(mesh(new THREE.ConeGeometry(0.65 * scale, 1.1 * scale, 7), leaf, 0, 1.9 * scale, 0));
  g.add(mesh(new THREE.ConeGeometry(0.42 * scale, 0.9 * scale, 7), leaf, 0, 2.45 * scale, 0));
  g.rotation.y = seed * 1.3;
  return g;
}

export function buildRock(scale = 1, seed = 0): THREE.Group {
  const g = new THREE.Group();
  const r = mesh(new THREE.DodecahedronGeometry(0.55 * scale, 0), mat(seed % 2 ? C.stoneDark : C.stone), 0, 0.3 * scale, 0);
  r.scale.set(1.2, 0.75, 1);
  r.rotation.y = seed;
  g.add(r);
  g.add(mesh(new THREE.DodecahedronGeometry(0.3 * scale, 0), mat(C.stone), 0.45 * scale, 0.18 * scale, 0.2 * scale));
  return g;
}

export function buildCamp(): THREE.Group {
  const g = new THREE.Group();
  const tent = mesh(new THREE.ConeGeometry(0.9, 1.3, 4), mat(0xc9a86b), 0, 0.65, -0.2);
  tent.rotation.y = Math.PI / 4;
  g.add(tent);
  g.add(mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.12, 8), mat(C.stoneDark), 0.6, 0.06, 0.55));
  g.add(mesh(new THREE.ConeGeometry(0.16, 0.36, 6), mat(0xff8a2b, { emissive: 0xff5500, emissiveIntensity: 1.5 }), 0.6, 0.3, 0.55, false));
  return g;
}

/** 敵人出口的木柵門 */
export function buildSpawnGate(): THREE.Group {
  const g = new THREE.Group();
  const wood = mat(C.woodDark);
  for (const x of [-1.0, 1.0]) g.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.6, 6), wood, x, 1.3, 0));
  g.add(mesh(new THREE.BoxGeometry(2.4, 0.3, 0.3), wood, 0, 2.5, 0));
  for (let i = 0; i < 4; i++) {
    const spike = mesh(new THREE.ConeGeometry(0.12, 0.45, 5), mat(C.wood), -0.9 + i * 0.6, 2.85, 0);
    g.add(spike);
  }
  g.add(mesh(new THREE.BoxGeometry(0.06, 0.6, 0.5), mat(0x8a1c22), 1.0, 2.0, 0.25));
  return g;
}

/** 我方城門（終點） */
export function buildCastleGate(): THREE.Group {
  const g = new THREE.Group();
  const stone = mat(C.stone);
  const dark = mat(C.stoneDark);
  for (const x of [-1.5, 1.5]) {
    g.add(mesh(new THREE.CylinderGeometry(0.75, 0.85, 3.6, 8), stone, x, 1.8, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.3, 8), dark, x, 3.7, 0));
    const cren = crenellations(0.82, 4.0, 8, mat(C.stoneLight), 0.24);
    cren.position.x = x;
    g.add(cren);
    g.add(mesh(new THREE.ConeGeometry(0.95, 1.3, 8), mat(C.roofBlue), x, 4.55, 0));
  }
  g.add(mesh(new THREE.BoxGeometry(2.3, 2.6, 0.9), stone, 0, 1.9, 0));
  g.add(mesh(new THREE.BoxGeometry(1.4, 1.8, 0.95), mat(C.woodDark), 0, 0.9, 0.02));
  for (let i = 0; i < 5; i++) g.add(mesh(new THREE.BoxGeometry(0.28, 0.36, 0.95), mat(C.stoneLight), -0.92 + i * 0.46, 3.35, 0));
  // 王國旗
  g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 4), mat(C.woodDark), 0, 4.1, 0));
  g.add(mesh(new THREE.BoxGeometry(0.04, 0.55, 0.8), mat(C.banner), 0, 4.55, 0.42));
  g.add(mesh(new THREE.BoxGeometry(0.05, 0.18, 0.18), mat(C.gold, { metal: 0.6, rough: 0.35 }), 0, 4.55, 0.42));
  return g;
}

/* =============================== 各章場景物件 =============================== */

/** 山上的松樹 */
export function buildPine(scale = 1, seed = 0): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.1 * scale, 0.16 * scale, 1.0 * scale, 6), mat(0x4a3220), 0, 0.5 * scale, 0));
  const leaf = mat([0x1f5a3a, 0x24663f, 0x1a4f35][seed % 3]);
  const snow = mat(0xf2f6f8);
  for (let i = 0; i < 4; i++) {
    const r = (0.8 - i * 0.16) * scale;
    g.add(mesh(new THREE.ConeGeometry(r, 0.9 * scale, 7), leaf, 0, (1.0 + i * 0.55) * scale, 0));
    if (i === 3) g.add(mesh(new THREE.ConeGeometry(r * 0.55, 0.4 * scale, 7), snow, 0, (1.0 + i * 0.55 + 0.3) * scale, 0));
  }
  g.rotation.y = seed;
  return g;
}

/** 熔岩池（不能蓋塔） */
export function buildLava(seed = 0): THREE.Group {
  const g = new THREE.Group();
  const pool = mesh(new THREE.CylinderGeometry(0.95, 1.0, 0.12, 9), mat(0xff5a1a, { emissive: 0xff3a00, emissiveIntensity: 1.4 }), 0, 0.02, 0, false);
  pool.rotation.y = seed;
  g.add(pool);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + seed;
    const rock = mesh(new THREE.DodecahedronGeometry(0.22, 0), mat(0x2a1d18), Math.cos(a) * 0.95, 0.08, Math.sin(a) * 0.95);
    g.add(rock);
  }
  g.userData.lava = true;
  return g;
}

/** 鳥居 */
export function buildTorii(): THREE.Group {
  const g = new THREE.Group();
  const red = mat(0xd2361f);
  const black = mat(0x1d1d1d);
  for (const x of [-0.8, 0.8]) g.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.4, 8), red, x, 1.2, 0));
  g.add(mesh(new THREE.BoxGeometry(2.3, 0.18, 0.24), black, 0, 2.5, 0));
  g.add(mesh(new THREE.BoxGeometry(2.0, 0.16, 0.2), red, 0, 2.3, 0));
  g.add(mesh(new THREE.BoxGeometry(1.8, 0.12, 0.16), red, 0, 1.85, 0));
  g.rotation.y = Math.PI / 2;
  return g;
}

/** 石燈籠（妖怪山道）或白燈籠（幽冥古鎮） */
export function buildLantern(ghost = false): THREE.Group {
  const g = new THREE.Group();
  const stone = mat(0x8f8f86);
  g.add(mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.2, 6), stone, 0, 0.1, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.9, 6), stone, 0, 0.65, 0));
  g.add(mesh(new THREE.BoxGeometry(0.45, 0.4, 0.45), mat(ghost ? 0xd8ffe8 : 0xffd27a, { emissive: ghost ? 0x55ff99 : 0xffaa33, emissiveIntensity: 1.3 }), 0, 1.3, 0, false));
  const roof = mesh(new THREE.ConeGeometry(0.45, 0.35, 4), stone, 0, 1.65, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  return g;
}

/** 楓樹（紅、橘） */
export function buildMaple(scale = 1, seed = 0): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.11 * scale, 0.17 * scale, 1.2 * scale, 6), mat(0x4a2e22), 0, 0.6 * scale, 0));
  const leaf = mat([0xd2452a, 0xe8792d, 0xc23050][seed % 3]);
  g.add(mesh(new THREE.DodecahedronGeometry(0.85 * scale, 0), leaf, 0, 1.55 * scale, 0));
  g.add(mesh(new THREE.DodecahedronGeometry(0.55 * scale, 0), leaf, 0.45 * scale, 1.9 * scale, 0.2 * scale));
  g.add(mesh(new THREE.DodecahedronGeometry(0.5 * scale, 0), leaf, -0.4 * scale, 1.85 * scale, -0.25 * scale));
  g.rotation.y = seed * 1.7;
  return g;
}

/** 墓碑 */
export function buildTomb(seed = 0): THREE.Group {
  const g = new THREE.Group();
  const stone = mat(seed % 2 ? 0x6e7378 : 0x5c6166);
  g.add(mesh(new THREE.BoxGeometry(0.9, 0.18, 0.6), mat(0x4a4e52), 0, 0.09, 0));
  const slab = mesh(new THREE.BoxGeometry(0.6, 1.0, 0.18), stone, 0, 0.65, -0.05);
  slab.rotation.z = ((seed % 3) - 1) * 0.08;
  g.add(slab);
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.18, 10, 1, false, 0, Math.PI), stone, 0, 1.15, -0.05));
  g.add(mesh(new THREE.BoxGeometry(0.12, 0.5, 0.02), mat(0xd2b35a), 0, 0.7, 0.05, false));
  g.rotation.y = seed * 0.6;
  return g;
}

/** 枯樹 */
export function buildDeadTree(scale = 1, seed = 0): THREE.Group {
  const g = new THREE.Group();
  const bark = mat(0x3a3330);
  g.add(mesh(new THREE.CylinderGeometry(0.12 * scale, 0.22 * scale, 2.0 * scale, 6), bark, 0, 1.0 * scale, 0));
  for (let i = 0; i < 4; i++) {
    const branch = mesh(new THREE.CylinderGeometry(0.04 * scale, 0.08 * scale, 0.9 * scale, 5), bark, 0, (1.2 + i * 0.25) * scale, 0);
    branch.rotation.z = (i % 2 ? 1 : -1) * (0.7 + i * 0.1);
    branch.rotation.y = i * 1.4;
    branch.position.x = (i % 2 ? -0.3 : 0.3) * scale;
    g.add(branch);
  }
  g.rotation.y = seed;
  return g;
}

/** 小神社（妖怪山道）或城隍小廟（幽冥古鎮） */
export function buildShrine(ghost = false): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(1.5, 0.25, 1.3), mat(0x6e6a62), 0, 0.12, 0));
  g.add(mesh(new THREE.BoxGeometry(1.1, 0.9, 0.9), mat(ghost ? 0x5a2a22 : 0xb5452a), 0, 0.7, 0));
  const roof = mesh(new THREE.ConeGeometry(1.05, 0.6, 4), mat(ghost ? 0x2a2a2e : 0x3a3a3a), 0, 1.45, 0);
  roof.rotation.y = Math.PI / 4;
  roof.scale.z = 0.85;
  g.add(roof);
  g.add(mesh(new THREE.BoxGeometry(0.4, 0.5, 0.05), mat(ghost ? 0x55ff99 : 0xffd27a, { emissive: ghost ? 0x22cc66 : 0xffaa33, emissiveIntensity: 1.1 }), 0, 0.65, 0.46, false));
  return g;
}

/** 竹叢 */
export function buildBamboo(scale = 1, seed = 0): THREE.Group {
  const g = new THREE.Group();
  const stalk = mat([0x5f9a3c, 0x4f8a34, 0x6aa848][seed % 3]);
  const leaf = mat(0x3f7a2e);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + seed;
    const h = (2.2 + ((seed + i * 3) % 4) * 0.35) * scale;
    const x = Math.cos(a) * 0.35 * scale;
    const z = Math.sin(a) * 0.35 * scale;
    const s = mesh(new THREE.CylinderGeometry(0.06 * scale, 0.07 * scale, h, 6), stalk, x, h / 2, z);
    s.rotation.z = Math.cos(a) * 0.06;
    g.add(s);
    g.add(mesh(new THREE.ConeGeometry(0.28 * scale, 0.7 * scale, 5), leaf, x, h, z));
  }
  return g;
}

/** 魔晶（天魔領域） */
export function buildCrystal(scale = 1, seed = 0): THREE.Group {
  const g = new THREE.Group();
  const glow = mat(seed % 2 ? 0xb06aff : 0xff5aa8, { emissive: seed % 2 ? 0x7a2aff : 0xd8206a, emissiveIntensity: 0.9, rough: 0.25 });
  g.add(mesh(new THREE.DodecahedronGeometry(0.45 * scale, 0), mat(0x2a1a22), 0, 0.15 * scale, 0));
  for (let i = 0; i < 4; i++) {
    const h = (1.0 + ((seed + i) % 3) * 0.45) * scale;
    const c = mesh(new THREE.OctahedronGeometry(0.28 * scale, 0), glow, (i - 1.5) * 0.25 * scale, h * 0.5, ((i * 7 + seed) % 3 - 1) * 0.2 * scale);
    c.scale.set(1, h / (0.56 * scale), 1);
    c.rotation.z = (i - 1.5) * 0.2;
    g.add(c);
  }
  g.rotation.y = seed;
  return g;
}
