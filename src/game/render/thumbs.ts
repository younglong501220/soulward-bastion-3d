// 圖鑑用的 3D 縮圖：用一個小的離屏畫布把敵人、塔各拍一張，存成圖片網址重複使用。
import * as THREE from "three";
import type { EnemyKind } from "../data/enemies";
import type { TowerKind } from "../data/towers";
import { buildEnemy, buildTower } from "./models";

const SIZE = 192;
const cache = new Map<string, string>();
let renderer: THREE.WebGLRenderer | null = null;
let failed = false;

function getRenderer(): THREE.WebGLRenderer | null {
  if (failed) return null;
  if (renderer) return renderer;
  try {
    const canvas = document.createElement("canvas");
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(SIZE, SIZE, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    return renderer;
  } catch {
    failed = true;
    return null;
  }
}

function snap(key: string, obj: THREE.Object3D, yaw: number): string | null {
  const hit = cache.get(key);
  if (hit) return hit;
  const r = getRenderer();
  if (!r) return null;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x3a2a1a, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(3, 6, 4);
  scene.add(sun);
  obj.rotation.y = yaw;
  scene.add(obj);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.y, size.z) * 0.62 + 0.05;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 100);
  const dist = radius / Math.tan(THREE.MathUtils.degToRad(15));
  cam.position.set(center.x + dist * 0.55, center.y + dist * 0.42, center.z + dist * 0.72);
  cam.lookAt(center);
  r.render(scene, cam);
  const url = r.domElement.toDataURL("image/png");
  cache.set(key, url);
  scene.remove(obj);
  return url;
}

export function enemyThumb(kind: EnemyKind): string | null {
  const key = `e:${kind}`;
  if (cache.has(key)) return cache.get(key)!;
  try {
    const v = buildEnemy(kind);
    v.hpBar.removeFromParent();
    // 地上的影子也拿掉
    v.root.children.filter((c) => (c as THREE.Mesh).isMesh && c !== v.body).forEach((c) => c.removeFromParent());
    return snap(key, v.root, -0.5);
  } catch {
    return null;
  }
}

export function towerThumb(kind: TowerKind, level = 3, branch: 0 | 1 | null = null): string | null {
  const key = `t:${kind}:${level}:${branch}`;
  if (cache.has(key)) return cache.get(key)!;
  try {
    const v = buildTower(kind, level, branch);
    return snap(key, v.root, -0.6);
  } catch {
    return null;
  }
}

export function hasThumb(key: string): boolean {
  return cache.has(key);
}

/** 圖鑑關掉時放掉 WebGL（縮圖留著） */
export function releaseThumbRenderer(): void {
  if (!renderer) return;
  renderer.dispose();
  renderer.forceContextLoss();
  renderer = null;
}
