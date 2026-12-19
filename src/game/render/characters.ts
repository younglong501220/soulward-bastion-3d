// 士兵、民兵、英雄的人形模型：KayKit Adventurers（Kay Lousberg，CC0 授權，可免費商用）。
// 所有角色共用同一副骨架，動作只存一份（anims_hero.glb）。模型還沒載好時先用簡單的方塊人代替。
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

const BASE = `${import.meta.env.BASE_URL}models/`;

export type CharModel = "knight" | "barbarian";

export interface CharLook {
  model: CharModel;
  show: string[];
  /** 盔甲上色（乘上顏色） */
  tint?: number;
  metal?: boolean;
  height: number;
  attack: string;
}

const BODY = (p: string) => [`${p}_Body`, `${p}_Head`, `${p}_ArmLeft`, `${p}_ArmRight`, `${p}_LegLeft`, `${p}_LegRight`];

/** 兵營每一級、每條分支的士兵長相 */
export function soldierLook(look: string): CharLook {
  const [lvS, br] = look.split("-");
  const lv = Number(lvS) || 1;
  if (lv >= 4 && br === "0") {
    return { model: "knight", show: [...BODY("Knight"), "Knight_Helmet", "Knight_Cape", "1H_Sword", "Badge_Shield"], tint: 0xffe2a0, metal: true, height: 1.55, attack: "1H_Melee_Attack_Chop" };
  }
  if (lv >= 4) {
    return { model: "knight", show: [...BODY("Knight"), "Knight_Helmet", "1H_Sword", "1H_Sword_Offhand"], tint: 0xff9a8a, metal: true, height: 1.5, attack: "1H_Melee_Attack_Slice_Diagonal" };
  }
  if (lv === 3) {
    return { model: "knight", show: [...BODY("Knight"), "Knight_Helmet", "Knight_Cape", "1H_Sword", "Rectangle_Shield"], tint: 0xbcd0ff, metal: true, height: 1.5, attack: "1H_Melee_Attack_Chop" };
  }
  if (lv === 2) {
    return { model: "knight", show: [...BODY("Knight"), "Knight_Helmet", "1H_Sword", "Round_Shield"], tint: 0xc8c8c8, height: 1.42, attack: "1H_Melee_Attack_Chop" };
  }
  return { model: "barbarian", show: [...BODY("Barbarian"), "Barbarian_Hat", "1H_Axe"], tint: 0xc9b48a, height: 1.35, attack: "1H_Melee_Attack_Chop" };
}

export const MILITIA_LOOK: CharLook = { model: "barbarian", show: [...BODY("Barbarian"), "1H_Axe", "Barbarian_Round_Shield"], height: 1.3, attack: "1H_Melee_Attack_Chop" };

export const HERO_LOOK: CharLook = { model: "knight", show: [...BODY("Knight"), "Knight_Cape", "1H_Sword", "Badge_Shield"], height: 1.85, attack: "1H_Melee_Attack_Slice_Diagonal" };

interface Library {
  knight: GLTF;
  barbarian: GLTF;
  clips: THREE.AnimationClip[];
}

let lib: Library | null = null;
let loading: Promise<Library | null> | null = null;

/** 載入人物模型；失敗就回傳 null，畫面繼續用方塊人 */
export function loadCharacters(): Promise<Library | null> {
  if (loading) return loading;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const get = (f: string) => loader.loadAsync(BASE + f);
  loading = Promise.all([get("knight.glb"), get("barbarian_rena.glb"), get("anims_hero.glb")])
    .then(([knight, barbarian, anims]) => {
      lib = { knight, barbarian, clips: anims.animations };
      return lib;
    })
    .catch((err) => {
      console.warn("人物模型載入失敗，改用簡單模型", err);
      return null;
    });
  return loading;
}

export function charactersReady(): boolean {
  return lib !== null;
}

/** 一個會動的角色 */
export class Character {
  readonly root = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private clips: THREE.AnimationClip[] = [];
  private current: THREE.AnimationAction | null = null;
  private currentName = "";
  private once = 0;
  private mats: THREE.MeshStandardMaterial[] = [];
  private flash = 0;
  private flashColor = new THREE.Color(1, 0.3, 0.3);
  readonly look: CharLook;
  readonly placeholder: boolean;

  constructor(look: CharLook) {
    this.look = look;
    if (lib) {
      this.placeholder = false;
      const src = look.model === "knight" ? lib.knight : lib.barbarian;
      const obj = SkeletonUtils.clone(src.scene) as THREE.Object3D;
      const tint = look.tint !== undefined ? new THREE.Color(look.tint) : null;
      obj.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const names = [mesh.name, mesh.parent?.name ?? ""];
        if (!names.some((n) => look.show.includes(n))) {
          mesh.visible = false;
          return;
        }
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        const m = (mesh.material as THREE.MeshStandardMaterial).clone();
        if (tint && !names.some((n) => n.endsWith("_Head"))) m.color.multiply(tint);
        if (look.metal) {
          m.metalness = 0.5;
          m.roughness = 0.4;
        }
        mesh.material = m;
        this.mats.push(m);
      });
      obj.scale.setScalar(look.height / 2.35);
      this.root.add(obj);
      this.mixer = new THREE.AnimationMixer(obj);
      this.clips = lib.clips;
      this.play("Idle", false, Math.random() * 2);
    } else {
      this.placeholder = true;
      const h = look.height;
      const color = look.tint ?? (look.model === "knight" ? 0xb8c4d6 : 0xb0573a);
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
      this.mats.push(m);
      const body = new THREE.Mesh(new THREE.BoxGeometry(h * 0.32, h * 0.5, h * 0.22), m);
      body.position.y = h * 0.5;
      body.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(h * 0.26, h * 0.24, h * 0.24), new THREE.MeshStandardMaterial({ color: 0xf0c9a0 }));
      head.position.y = h * 0.88;
      this.root.add(body, head);
    }
  }

  /** 播一個動作；once = 播一次（攻擊、受傷），播完回到原本的循環動作 */
  play(name: string, once = false, startAt = 0): void {
    if (!this.mixer) return;
    if (!once && name === this.currentName && !this.once) return;
    const clip = this.clips.find((c) => c.name === name);
    if (!clip) return;
    const action = this.mixer.clipAction(clip);
    action.reset();
    action.setEffectiveWeight(1);
    action.setEffectiveTimeScale(1);
    if (once) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      this.once = clip.duration;
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
      this.once = 0;
      this.currentName = name;
    }
    if (this.current && this.current !== action) action.crossFadeFrom(this.current, 0.15, false);
    action.time = startAt;
    action.play();
    this.current = action;
  }

  /** 循環動作（待機／跑步）；正在播一次性動作時等它播完 */
  loop(name: string): void {
    if (this.once > 0) {
      this.currentName = name;
      return;
    }
    this.play(name);
  }

  hurt(): void {
    this.flash = 0.18;
  }

  /** 倒下：播死亡動作並停在最後一格 */
  die(): void {
    this.play("Death_A", true);
    this.once = 999;
  }

  revive(): void {
    this.once = 0;
    this.currentName = "";
    this.play("Idle");
  }

  update(dt: number): void {
    if (this.mixer) this.mixer.update(dt);
    if (this.once > 0 && this.once < 900) {
      this.once -= dt;
      if (this.once <= 0) {
        this.once = 0;
        const back = this.currentName || "Idle";
        this.currentName = "";
        this.play(back);
      }
    }
    if (this.flash > 0) {
      this.flash -= dt;
      const k = Math.max(0, this.flash / 0.18);
      for (const m of this.mats) m.emissive.copy(this.flashColor).multiplyScalar(k * 0.8);
    }
  }

  dispose(): void {
    this.mixer?.stopAllAction();
    this.mats.forEach((m) => m.dispose());
  }
}
