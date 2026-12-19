// 五種地圖的配色與氣氛：天空、霧、地面、路、光線、飄落的粒子、地圖外圍種什麼。
import type { Theme } from "../data/levels";

export interface ThemeLook {
  sky: number;
  ground: number;
  /** 空地格子的顏色（sRGB 0–1） */
  grass: [number, number, number];
  path: [number, number, number];
  pathExt: number;
  pebble: number;
  hemiSky: number;
  hemiGround: number;
  hemi: number;
  sunColor: number;
  sun: number;
  /** 粒子：落葉、雪、火星、花瓣、鬼火 */
  particle: { color: number; size: number; rise: boolean; speed: number };
  /** 地圖外圍的樹 */
  border: "tree" | "pine" | "rock" | "maple" | "deadtree" | "bamboo" | "crystal";
}

export const THEMES: Record<Theme, ThemeLook> = {
  forest: {
    sky: 0x9fd0ee, ground: 0x5f9a3c, grass: [0.42, 0.62, 0.27], path: [0.74, 0.6, 0.42], pathExt: 0xa8865a, pebble: 0x8c7a62,
    hemiSky: 0xcfe9ff, hemiGround: 0x4d6b2f, hemi: 0.9, sunColor: 0xfff1d6, sun: 1.8,
    particle: { color: 0xe8c45a, size: 0.22, rise: false, speed: 1 }, border: "tree",
  },
  mountain: {
    sky: 0xb7c9d8, ground: 0x6a8058, grass: [0.46, 0.56, 0.4], path: [0.64, 0.6, 0.55], pathExt: 0x8c8378, pebble: 0x6e6a66,
    hemiSky: 0xdfeaf5, hemiGround: 0x4a5a44, hemi: 1.0, sunColor: 0xf6f8ff, sun: 1.6,
    particle: { color: 0xffffff, size: 0.2, rise: false, speed: 0.8 }, border: "pine",
  },
  volcano: {
    sky: 0x6a3d34, ground: 0x3a2a24, grass: [0.36, 0.28, 0.23], path: [0.56, 0.36, 0.24], pathExt: 0x6a4a34, pebble: 0x2a1d18,
    hemiSky: 0xffb08a, hemiGround: 0x3a1a12, hemi: 0.8, sunColor: 0xffc49a, sun: 1.7,
    particle: { color: 0xff8a2b, size: 0.18, rise: true, speed: 1.3 }, border: "rock",
  },
  yokai: {
    sky: 0xe6a58e, ground: 0x587843, grass: [0.44, 0.54, 0.31], path: [0.64, 0.52, 0.42], pathExt: 0x8a6a4a, pebble: 0x7a6656,
    hemiSky: 0xffd6c4, hemiGround: 0x4a3a52, hemi: 0.85, sunColor: 0xffc9a0, sun: 1.6,
    particle: { color: 0xffb0c8, size: 0.22, rise: false, speed: 0.7 }, border: "maple",
  },
  bamboo: {
    sky: 0x3b4f5c, ground: 0x3f5f3a, grass: [0.34, 0.47, 0.3], path: [0.55, 0.5, 0.4], pathExt: 0x6e6450, pebble: 0x5a5446,
    hemiSky: 0xb8d8e8, hemiGround: 0x2a3a2a, hemi: 0.8, sunColor: 0xd8e8ff, sun: 1.3,
    particle: { color: 0x6fe6ff, size: 0.26, rise: true, speed: 0.35 }, border: "bamboo",
  },
  demon: {
    sky: 0x2a1020, ground: 0x24141c, grass: [0.3, 0.2, 0.26], path: [0.36, 0.28, 0.32], pathExt: 0x3a2a30, pebble: 0x1a1016,
    hemiSky: 0xd88aff, hemiGround: 0x2a0a10, hemi: 0.8, sunColor: 0xff9a8a, sun: 1.4,
    particle: { color: 0xc06aff, size: 0.22, rise: true, speed: 0.9 }, border: "crystal",
  },
  ghost: {
    sky: 0x1e2636, ground: 0x283230, grass: [0.25, 0.32, 0.29], path: [0.44, 0.44, 0.46], pathExt: 0x55555c, pebble: 0x3a3a40,
    hemiSky: 0x8fa8d8, hemiGround: 0x1a2220, hemi: 0.75, sunColor: 0xb8ccff, sun: 1.2,
    particle: { color: 0x7dffb0, size: 0.26, rise: true, speed: 0.4 }, border: "deadtree",
  },
};
