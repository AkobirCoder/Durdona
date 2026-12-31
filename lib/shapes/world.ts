import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { festive, gold, KIND, StarShape, type Point, type Rgb } from "./builder";
import { addFir } from "./tree";

export interface House {
  at: Point;
  size: Point;
  turn: number;
}

export const HOUSES: readonly House[] = [
  { at: [-15, 0, -21], size: [3, 2.1, 2.6], turn: 0.5 },
  { at: [-9.5, 0, -25], size: [2.6, 1.9, 2.4], turn: 0.2 },
  { at: [-5, 0, -22], size: [2.2, 1.7, 2.2], turn: -0.3 },
  { at: [4.6, 0, -23], size: [2.6, 2, 2.4], turn: 0.35 },
  { at: [9.6, 0, -20], size: [2.8, 1.9, 2.6], turn: -0.4 },
  { at: [15.5, 0, -24], size: [3.2, 2.2, 2.8], turn: -0.6 },
];

export const ROOF = 0.75;

/** Fonarlar: archaga olib boradigan yo‘l chetida. */
export const LANTERNS: readonly Point[] = [
  [-8.6, 0, 0.2],
  [9.4, 0, -0.4],
  [-6.4, 0, -5.5],
  [6.2, 0, -6],
  [-3.4, 0, -12],
  [3.2, 0, -12.5],
];

/** Yog‘och va g‘isht uylar: har biri o‘z rangida. */
const WALLS: readonly Rgb[] = [
  [0.78, 0.36, 0.2],
  [0.72, 0.2, 0.18],
  [0.86, 0.56, 0.28],
  [0.74, 0.26, 0.2],
  [0.84, 0.5, 0.26],
  [0.66, 0.3, 0.2],
];
const SNOW: Rgb = [0.88, 0.95, 1];
const GARLAND = [festive.red.light, festive.gold.light, festive.emerald.light, festive.blue.light] as const;

export function buildVillage(light: boolean) {
  const shape = new StarShape(404);
  const k = light ? 0.6 : 1;
  const n = (count: number) => Math.round(count * k);

  HOUSES.forEach(({ at, size: [w, h, d], turn }, index) => {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const place = (x: number, y: number, z: number): Point => [at[0] + x * cos + z * sin, y, at[2] - x * sin + z * cos];
    const span = (x: number, y: number, z: number): Point => [x * cos + z * sin, y, -x * sin + z * cos];
    const wall = { colour: WALLS[index % WALLS.length], size: 1.1 };
    const beam = { colour: [1, 0.8, 0.52] as Rgb, size: 0.9 };
    const snow = { colour: SNOW, size: 1.15 };
    const roof = h * ROOF;
    const hw = w / 2;
    const hd = d / 2;
    const eave = h * 0.96;

    shape
      .quad(place(-hw, 0, hd), span(w, 0, 0), [0, h, 0], n(1000), wall)
      .quad(place(hw, 0, hd), span(0, 0, -d), [0, h, 0], n(800), wall)
      .quad(place(-hw, 0, -hd), span(0, 0, d), [0, h, 0], n(800), wall)
      // Qor bosgan tom: ikkala qiyaligi ham bor
      .quad(place(-hw * 1.12, eave, hd * 1.14), span(w * 1.12, 0, 0), span(0, roof, -hd * 1.14), n(1500), snow)
      .quad(place(-hw * 1.12, eave, -hd * 1.14), span(w * 1.12, 0, 0), span(0, roof, hd * 1.14), n(700), snow)
      .tube([place(-hw * 1.12, h + roof, 0), place(hw * 1.12, h + roof, 0)], 0.09, n(220), snow)
      .tube([place(-hw * 1.12, eave, hd * 1.14), place(hw * 1.12, eave, hd * 1.14)], 0.07, n(220), snow)
      .tube([place(-hw, 0, hd), place(-hw, h, hd)], 0.04, n(90), beam)
      .tube([place(hw, 0, hd), place(hw, h, hd)], 0.04, n(90), beam)
      .box(place(hw * 0.5, h + roof * 0.9, -hd * 0.2), [0.34, 0.9, 0.34], n(260), wall, 0.3)
      .box(place(hw * 0.5, h + roof * 0.9 + 0.48, -hd * 0.2), [0.42, 0.1, 0.42], n(90), snow, 0.3)
      .quad(place(-0.09 * w, 0, hd * 1.02), span(w * 0.18, 0, 0), [0, h * 0.55, 0], n(160), { colour: [0.42, 0.2, 0.12], size: 1 })
      .dot(place(0, h * 0.6, hd * 1.25), { colour: gold.warm, size: 24, kind: KIND.lamp });

    // Tom chetidagi rangli chiroqlar
    const bulbs = 12;
    for (let i = 0; i <= bulbs; i++) {
      const t = i / bulbs;
      const sag = Math.abs(Math.sin(t * Math.PI * 3)) * 0.14;
      shape.dot(place((t - 0.5) * w * 1.12, eave - 0.08 - sag, hd * 1.2), {
        colour: GARLAND[(i + index) % GARLAND.length], size: 1.9, kind: KIND.bulb,
      });
    }
    // Iliq derazalar
    for (const x of [-0.29, 0.29]) {
      shape
        .quad(place((x - 0.1) * w, h * 0.32, hd * 1.03), span(w * 0.2, 0, 0), [0, h * 0.38, 0], n(150), { colour: [1, 0.86, 0.46], size: 1.25 })
        .dot(place(x * w, h * 0.5, hd * 1.1), { colour: gold.amber, size: 22, kind: KIND.lamp });
    }
    // Mo‘ridan chiqayotgan tutun
    for (let i = 0; i < n(30); i++) {
      const t = shape.random();
      const drift = t * t * 1.1;
      shape.dot(place(hw * 0.5 + drift + (shape.random() - 0.5) * t * 0.5, h + roof * 1.5 + t * 2.1, 0), {
        colour: gold.silver, size: 0.6 + t * 0.7, kind: KIND.twinkle,
      });
    }
  });

  for (const [x, , z] of LANTERNS) {
    const post = { colour: gold.warm, size: 0.6 };
    shape
      .tube([[x, 0, z], [x, 0.8, z], [x, 1.62, z]], 0.035, n(200), post)
      .box([x, 1.8, z], [0.24, 0.34, 0.24], n(170), post, 0.85)
      .cone([x, 1.98, z], [x, 2.18, z], 0.2, n(130), { colour: SNOW, size: 0.7 })
      .ellipsoid([x, 0.03, z], [0.16, 0.06, 0.16], n(60), { colour: SNOW, size: 0.7 })
      .dot([x, 1.8, z], { colour: gold.amber, size: 14, kind: KIND.lamp })
      .dot([x, 1.8, z], { colour: gold.pale, size: 4, kind: KIND.lamp });
  }
  return shape.build(true);
}

/** Qorli archazor: yaqin, o‘rta va uzoq qatlamlar. Uylar oldi ochiq qoladi. */
export function buildForest(light: boolean) {
  const shape = new StarShape(911);
  const p = shape.random;
  const rows = [
    { z: -9, depth: 3, reach: 17, clear: 6.5, trees: light ? 7 : 11, height: 2.5, count: light ? 420 : 760 },
    { z: -14, depth: 4, reach: 23, clear: 3.2, trees: light ? 9 : 16, height: 2.7, count: light ? 280 : 480 },
    { z: -27, depth: 5, reach: 34, clear: 0, trees: light ? 18 : 34, height: 3.6, count: light ? 190 : 320 },
  ];
  for (const { z, depth, reach, clear, trees, height, count } of rows) {
    for (let i = 0; i < trees; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (clear + ((i + p() * 0.9) / trees) * (reach - clear));
      const at: Point = [x, 0, z - p() * depth];
      const hidesHouse = HOUSES.some((house) => at[2] > house.at[2] && Math.abs((at[0] / (at[2] - 13)) * (house.at[2] - 13) - house.at[0]) < 2.4);
      if (hidesHouse) continue;
      addFir(shape, at, height * (0.75 + p() * 0.55), count, 1.25);
    }
  }
  return shape.build(true);
}

/** Tog‘ tizmalari: orqadagisi balandroq. */
const RIDGES = [
  { z: -38, base: 2.2, height: 6.5, seed: 1.7 },
  { z: -48, base: 4.5, height: 10, seed: 5.2 },
] as const;
const HALF = 62;

function ridgeHeight(x: number, { base, height, seed }: (typeof RIDGES)[number]) {
  const wave = (f: number, s: number) => 1 - Math.abs(Math.sin(x * f + seed * s));
  const peaks = wave(0.085, 1) * 0.62 + wave(0.21, 2.3) * 0.26 + wave(0.53, 3.1) * 0.12;
  return base + height * peaks * peaks;
}

export function buildMountains(light: boolean) {
  const shape = new StarShape(88);
  const { random } = shape;
  const p = new Vector3();
  const n = new Vector3();
  for (const ridge of RIDGES) {
    const count = light ? 1500 : 3000;
    for (let i = 0; i < count; i++) {
      const x = (random() * 2 - 1) * HALF;
      const top = ridgeHeight(x, ridge);
      // Zarralar cho‘qqi chizig‘iga yaqin joyda zichroq: qor yorishib turadi
      const down = random() < 0.4 ? random() * 0.02 : random() * random();
      p.set(x, top * (1 - down), ridge.z + 0.4 + down * 3);
      const slope = ridgeHeight(x + 0.5, ridge) - top;
      n.set(-slope * 1.6, 0.8, 0.7).normalize();
      shape.put(p, n, { colour: down < 0.25 ? gold.silver : random() < 0.3 ? gold.champagne : gold.silver, size: down < 0.03 ? 1.3 : 0.9, kind: random() < 0.04 ? KIND.twinkle : KIND.surface });
    }
  }
  return shape.build();
}

/** Tog‘larning qoramtir qiyofasi: orqasidagi yulduzlarni to‘sib turadi. */
export function buildRidgeSilhouettes() {
  const values: number[] = [];
  const steps = 160;
  for (const ridge of [...RIDGES].reverse()) {
    for (let i = 0; i < steps; i++) {
      const a = -HALF * 1.3 + (i / steps) * HALF * 2.6;
      const b = -HALF * 1.3 + ((i + 1) / steps) * HALF * 2.6;
      const ya = ridgeHeight(a, ridge);
      const yb = ridgeHeight(b, ridge);
      const { z } = ridge;
      values.push(a, -1, z, b, -1, z, b, yb, z, a, -1, z, b, yb, z, a, ya, z);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(values), 3));
  return geometry;
}

/** Oy: kumush zarralardan terilgan shar. */
export function buildMoon(light: boolean) {
  const shape = new StarShape(9);
  shape.ellipsoid([0, 0, 0], [2.7, 2.7, 2.7], light ? 900 : 1900, { colour: gold.pale, size: 1 });
  return shape.build();
}

/** Osmondagi oltin yulduzlar va yerdagi qor uchqunlari. */
export function buildStars(light: boolean) {
  const shape = new StarShape(365);
  const { random } = shape;
  const count = light ? 800 : 1500;
  for (let i = 0; i < count; i++) {
    const a = -Math.PI * random();
    const up = 0.05 + random() * 1.1;
    const r = 95;
    const colour = random() < 0.6 ? gold.bright : random() < 0.5 ? gold.pale : gold.silver;
    shape.dot([Math.cos(a) * Math.cos(up) * r, Math.sin(up) * r, Math.sin(a) * Math.cos(up) * r], {
      colour,
      size: random() < 0.04 ? 3.2 : 1,
      kind: random() < 0.6 ? KIND.twinkle : KIND.surface,
    });
  }
  return shape.build();
}

export function buildGlitter(light: boolean) {
  const shape = new StarShape(512);
  const { random } = shape;
  const count = light ? 1800 : 4000;
  for (let i = 0; i < count; i++) {
    const a = random() * Math.PI * 2;
    const r = 1 + Math.pow(random(), 0.7) * 17;
    const warm = r < 5 && random() < 0.7;
    shape.dot([Math.cos(a) * r, 0.02, Math.sin(a) * r], {
      colour: warm ? gold.warm : gold.silver,
      size: 0.6 + random() * 0.7,
      kind: random() < 0.35 ? KIND.twinkle : KIND.surface,
    });
  }
  return shape.build();
}
