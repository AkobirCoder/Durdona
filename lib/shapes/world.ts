import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { seededRandom } from "../random";
import { gold, KIND, StarShape, type Point, type Rgb } from "./builder";

export interface Gift {
  at: Point;
  size: Point;
  colour: Rgb;
  ribbon: Rgb;
  spin: number;
}

/** Archa tagidagi sovg‘alar (archaga nisbatan). */
export const GIFTS: readonly Gift[] = [
  { at: [-1.75, 0, 1.25], size: [0.95, 0.8, 0.95], colour: gold.amber, ribbon: gold.pale, spin: 0.16 },
  { at: [-0.7, 0, 1.95], size: [0.6, 0.5, 0.6], colour: gold.champagne, ribbon: gold.ember, spin: -0.22 },
  { at: [0.95, 0, 1.9], size: [0.78, 1.05, 0.78], colour: gold.warm, ribbon: gold.silver, spin: 0.13 },
  { at: [2.05, 0, 1.15], size: [0.66, 0.46, 0.66], colour: gold.ember, ribbon: gold.pale, spin: -0.18 },
  { at: [-2.65, 0, 0.45], size: [0.5, 0.66, 0.5], colour: gold.bright, ribbon: gold.ember, spin: 0.2 },
  { at: [2.85, 0, 0.3], size: [0.42, 0.38, 0.42], colour: gold.champagne, ribbon: gold.amber, spin: 0.24 },
];

export function buildGift({ size: [w, h, d], colour, ribbon }: Gift, seed: number, light: boolean) {
  const shape = new StarShape(seed);
  const n = (count: number) => Math.round(count * (light ? 0.6 : 1) * (0.55 + w * h));
  const lid = h * 0.2;
  const tie = { colour: ribbon, size: 1.5 };
  const edge = { colour: gold.bright, size: 1.25 };
  const top = h - lid;
  shape
    .box([0, (h - lid) / 2, 0], [w, h - lid, d], n(1700), { colour, size: 1.15 }, 0.18)
    .box([0, h - lid / 2, 0], [w * 1.08, lid, d * 1.08], n(950), { colour, size: 1.2 }, 0.4)
    .box([0, h / 2, 0], [w * 1.1, h * 1.01, w * 0.13], n(760), tie, 0.3)
    .box([0, h / 2, 0], [w * 0.13, h * 1.01, d * 1.1], n(760), tie, 0.3);
  // Qirralar: qutining shakli uzoqdan ham o‘qilsin
  for (const [x, z, u, v] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
    const at = (sx: number, y: number, sz: number, grow = 1): Point => [(sx * w * grow) / 2, y, (sz * d * grow) / 2];
    shape
      .tube([at(x, 0, z), at(x, top, z)], 0.008, n(70), edge)
      .tube([at(x, 0.01, z), at(u, 0.01, v)], 0.008, n(70), edge)
      .tube([at(x, top, z, 1.08), at(u, top, v, 1.08)], 0.008, n(80), edge)
      .tube([at(x, h, z, 1.08), at(u, h, v, 1.08)], 0.008, n(100), edge);
  }
  // Bant
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.6;
    const out = (r: number, y: number, turn = 0): Point => [Math.cos(a + turn) * r * w, h + y * w, Math.sin(a + turn) * r * w];
    shape.tube([out(0, 0), out(0.22, 0.24, -0.25), out(0.4, 0.2), out(0.24, 0.05, 0.25), out(0, 0)], w * 0.045, n(240), tie);
  }
  shape.dot([0, h + w * 0.08, 0], { colour: gold.pale, size: 5, kind: KIND.twinkle });
  return shape.build();
}

/** Archa yonidagi maktub: katta maktub ochilishidan oldin ham ko‘rinib turadi. */
export function buildEnvelope(light: boolean) {
  const shape = new StarShape(77);
  const n = (count: number) => Math.round(count * (light ? 0.6 : 1));
  const edge = { colour: gold.pale, size: 0.9 };
  shape
    .box([0, 0, 0], [0.9, 0.58, 0.04], n(620), { colour: gold.champagne, size: 0.8 }, 0.35)
    .tube([[-0.45, 0.29, 0.03], [0, -0.04, 0.03], [0.45, 0.29, 0.03]], 0.008, n(120), edge)
    .ellipsoid([0, -0.02, 0.04], [0.1, 0.1, 0.04], n(150), { colour: gold.ember, size: 1 })
    .dot([0, -0.02, 0.1], { colour: gold.amber, size: 8, kind: KIND.lamp });
  return shape.build();
}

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
  [-4.3, 0, 0.6],
  [4.4, 0, 0.2],
  [-6.4, 0, -5.5],
  [6.2, 0, -6],
  [-3.4, 0, -12],
  [3.2, 0, -12.5],
];

export function buildVillage(light: boolean) {
  const shape = new StarShape(404);
  const k = light ? 0.5 : 1;
  const n = (count: number) => Math.round(count * k);

  for (const { at, size: [w, h, d], turn } of HOUSES) {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const place = (x: number, y: number, z: number): Point => [at[0] + x * cos + z * sin, y, at[2] - x * sin + z * cos];
    const span = (x: number, y: number, z: number): Point => [x * cos + z * sin, y, -x * sin + z * cos];
    const wall = { colour: gold.amber, size: 1 };
    const line = { colour: gold.bright, size: 1.35 };
    const snow = { colour: gold.silver, size: 1.15 };
    const roof = h * ROOF;
    const hw = w / 2;
    const hd = d / 2;

    shape
      .quad(place(-hw, 0, hd), span(w, 0, 0), [0, h, 0], n(420), wall)
      .quad(place(hw, 0, hd), span(0, 0, -d), [0, h, 0], n(260), wall)
      .quad(place(-hw, 0, -hd), span(0, 0, d), [0, h, 0], n(260), wall)
      // Qor bosgan tom: tizmasi x o‘qi bo‘ylab
      .quad(place(-hw * 1.12, h * 0.96, hd * 1.14), span(w * 1.12, 0, 0), span(0, roof, -hd * 1.14), n(760), snow)
      .tube([place(-hw * 1.12, h + roof, 0), place(hw * 1.12, h + roof, 0)], 0.05, n(150), snow)
      .tube([place(-hw * 1.12, h * 0.96, hd * 1.14), place(hw * 1.12, h * 0.96, hd * 1.14)], 0.04, n(170), line)
      // Yulduzli hoshiya: burchaklar, poydevor va tom qiyaligi
      .tube([place(-hw, 0, hd), place(-hw, h, hd)], 0.02, n(60), line)
      .tube([place(hw, 0, hd), place(hw, h, hd)], 0.02, n(60), line)
      .tube([place(-hw, 0.02, hd), place(hw, 0.02, hd)], 0.02, n(90), line)
      .tube([place(-hw * 1.12, h * 0.96, hd * 1.14), place(-hw * 1.12, h + roof, 0)], 0.02, n(90), line)
      .tube([place(hw * 1.12, h * 0.96, hd * 1.14), place(hw * 1.12, h + roof, 0)], 0.02, n(90), line)
      .box(place(hw * 0.5, h + roof * 0.9, -hd * 0.2), [0.3, 0.8, 0.3], n(130), wall, 0.4);

    // Iliq derazalar
    for (const x of [-0.27, 0.27]) {
      shape
        .quad(place((x - 0.09) * w, h * 0.34, hd * 1.02), span(w * 0.18, 0, 0), [0, h * 0.34, 0], n(60), { colour: gold.warm, size: 1.5 })
        .dot(place(x * w, h * 0.5, hd * 1.1), { colour: gold.amber, size: 26, kind: KIND.lamp });
    }
    // Mo‘ridan chiqayotgan tutun
    for (let i = 0; i < n(36); i++) {
      const t = shape.random();
      const drift = t * t * 1.1;
      shape.dot(place(hw * 0.5 + drift + (shape.random() - 0.5) * t * 0.5, h + roof * 1.5 + t * 2.1, 0), {
        colour: gold.silver, size: 0.9 + t, kind: KIND.twinkle,
      });
    }
  }

  for (const [x, , z] of LANTERNS) {
    const post = { colour: gold.warm, size: 0.75 };
    shape
      .tube([[x, 0, z], [x, 0.8, z], [x, 1.62, z]], 0.035, n(130), post)
      .box([x, 1.8, z], [0.24, 0.34, 0.24], n(170), post, 0.75)
      .cone([x, 1.98, z], [x, 2.18, z], 0.2, n(70), post)
      .ellipsoid([x, 0.03, z], [0.16, 0.06, 0.16], n(40), { colour: gold.silver, size: 0.8 })
      .dot([x, 1.8, z], { colour: gold.amber, size: 30, kind: KIND.lamp })
      .dot([x, 1.8, z], { colour: gold.pale, size: 7, kind: KIND.lamp });
  }

  // Uzoqdagi kichik archalar
  const random = seededRandom(31);
  for (let i = 0; i < 18; i++) {
    const x = (random() - 0.5) * 46;
    const z = -15 - random() * 14;
    const h = 1.2 + random() * 1.7;
    if (Math.abs(x) < 3) continue;
    for (let tier = 0; tier < 3; tier++) {
      const y = h * (0.12 + tier * 0.26);
      shape.cone([x, y, z], [x, y + h * 0.42, z], h * (0.3 - tier * 0.07), n(70), {
        colour: tier === 2 ? gold.silver : gold.warm, size: 0.8,
      });
    }
  }
  return shape.build();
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
