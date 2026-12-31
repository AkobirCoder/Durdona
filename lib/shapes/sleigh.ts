import { Vector3 } from "three";
import { festive, gold, KIND, StarShape, type Paint, type Point, type Rgb } from "./builder";

/** Chana, Qorbobo va to‘rt kiyik. Old tomoni +x ga qaragan. */

const DEER: readonly (readonly [x: number, z: number])[] = [
  [2.75, -0.6],
  [2.75, 0.6],
  [4.75, -0.6],
  [4.75, 0.6],
];

const red = festive.red;
/** Kiyik mo‘ynasi va Qorboboning kiyimi. */
const fawn: Rgb = [0.72, 0.42, 0.2];
const cream: Rgb = [1, 0.86, 0.66];
const white: Rgb = [0.97, 0.98, 1];
const skin: Rgb = [1, 0.72, 0.54];
const night: Rgb = [0.1, 0.07, 0.1];

/** Yig‘ilish orqadan oldinga qarab boradi. */
const along = (p: Vector3) => Math.min(1, Math.max(0, (p.x + 1.4) / 7.8));

const paint = (colour: Paint["colour"], extra: Partial<Paint> = {}): Paint => ({ colour, order: along, ...extra });

function reindeer(shape: StarShape, x: number, z: number, leader: boolean, k: number) {
  const n = (count: number) => Math.round(count * k);
  const at = (px: number, py: number, pz = 0): Point => [x + px, py, z + pz];
  const coat = paint(fawn);
  const pale = paint(gold.bright);

  shape
    .tube([at(-0.62, 0.02), at(-0.2, 0), at(0.25, 0.02), at(0.6, 0.14)], (t) => 0.27 * Math.sin(Math.PI * (0.12 + t * 0.76)) + 0.02, n(620), coat)
    .tube([at(0.45, 0.16), at(0.68, 0.45), at(0.9, 0.78)], (t) => 0.18 - t * 0.075, n(230), coat)
    .tube([at(0.84, 0.82), at(1.05, 0.76), at(1.34, 0.62)], (t) => 0.125 - t * 0.06, n(200), paint(cream))
    .cone(at(0.86, 0.86, 0.08), at(0.74, 1, 0.24), 0.05, n(26), coat)
    .cone(at(0.86, 0.86, -0.08), at(0.74, 1, -0.24), 0.05, n(26), coat)
    .cone(at(-0.66, 0.08), at(-0.92, 0.2), 0.08, n(40), paint(cream))
    .tube([at(0.62, 0.02), at(0.66, 0.32, 0.19), at(0.56, 0.46), at(0.66, 0.32, -0.19), at(0.62, 0.02)], 0.03, n(110), paint(red.light, { size: 1.1 }));

  // Shoxlar
  for (const side of [-1, 1]) {
    const horn = (points: Point[], count: number) => shape.tube(points, 0.018, n(count), pale);
    horn([at(0.88, 0.9, side * 0.06), at(0.76, 1.15, side * 0.2), at(0.72, 1.42, side * 0.34), at(0.86, 1.66, side * 0.38)], 90);
    horn([at(0.76, 1.15, side * 0.2), at(0.92, 1.28, side * 0.24), at(1.02, 1.42, side * 0.22)], 40);
    horn([at(0.72, 1.4, side * 0.33), at(0.56, 1.52, side * 0.38), at(0.5, 1.68, side * 0.36)], 40);
  }

  // Oyoqlar: oldingi va orqadagilari navbat bilan harakatlanadi
  const legs: [number, number, number][] = [
    [0.46, 0.13, 0],
    [0.46, -0.13, 0.7],
    [-0.48, 0.13, Math.PI],
    [-0.48, -0.13, Math.PI + 0.7],
  ];
  for (const [lx, lz, phase] of legs) {
    const shift = phase + x;
    const back = lx < 0 ? -0.1 : 0.12;
    shape
      .tube([at(lx, -0.08, lz), at(lx + back * 0.6, -0.48, lz)], (t) => 0.1 - t * 0.055, n(80), { ...coat, limb: [shift, 0, 0.35] })
      .tube([at(lx + back * 0.6, -0.48, lz), at(lx + back * 0.2, -0.92, lz)], 0.038, n(70), { ...coat, limb: [shift, 0.35, 0.85] })
      .dot(at(lx + back * 0.2, -0.95, lz), { ...pale, size: 1.6, limb: [shift, 0.85, 0.85] });
  }

  shape.dot(at(1.05, 0.83, 0.1), paint(night, { size: 1.1 })).dot(at(1.05, 0.83, -0.1), paint(night, { size: 1.1 }));
  shape.dot(at(1.37, 0.62), paint(leader ? red.light : gold.amber, { size: leader ? 9 : 2, kind: KIND.lamp }));
  if (leader) shape.dot(at(1.37, 0.62), paint(red.light, { size: 3 }));
}

function sleighBody(shape: StarShape, k: number) {
  const n = (count: number) => Math.round(count * k);
  const low = (x: number) => -0.42 + 0.06 * x * x;
  const high = (x: number) => (x < 0 ? 0.12 + 0.52 * (x / 1.25) ** 2 : 0.12 + 0.5 * (x / 1.3) ** 3);
  const trim = paint(gold.bright, { size: 1.15 });
  const p = new Vector3();
  const normal = new Vector3();

  for (const side of [-1, 1]) {
    const z = side * 0.56;
    normal.set(0, 0, side);
    for (let i = 0; i < n(900); i++) {
      const x = -1.25 + shape.random() * 2.55;
      p.set(x, low(x) + (high(x) - low(x)) * shape.random(), z);
      shape.put(p, normal, paint(red.main));
    }
    const curve = (f: (x: number) => number): Point[] =>
      Array.from({ length: 9 }, (_, i) => {
        const x = -1.25 + (i / 8) * 2.55;
        return [x, f(x), z];
      });
    shape.tube(curve(high), 0.035, n(300), trim).tube(curve(low), 0.025, n(160), trim);

    // Yon tomondagi gajak naqsh
    const scroll: Point[] = Array.from({ length: 12 }, (_, i) => {
      const a = i * 0.62;
      const r = 0.24 - i * 0.017;
      return [-0.62 + Math.cos(a) * r * 1.5, -0.08 + Math.sin(a) * r, z + side * 0.02];
    });
    shape.tube(scroll, 0.012, n(110), trim);
    shape.tube(scroll.map(([x, y, q]): Point => [-x * 0.8 + 0.12, y - 0.02, q]), 0.012, n(90), trim);

    // Chana oyog‘i
    shape.tube(
      [[-1.45, -0.86, z], [-0.6, -0.9, z], [0.6, -0.9, z], [1.35, -0.8, z], [1.72, -0.45, z], [1.6, -0.12, z], [1.4, -0.2, z]],
      0.032,
      n(420),
      paint(gold.bright, { size: 1.1 }),
    );
    for (const x of [-0.85, 0.05, 0.9]) shape.tube([[x, -0.9, z], [x + 0.05, low(x), z]], 0.025, n(46), paint(gold.bright));
  }

  shape
    .quad([-1.25, high(-1.25), -0.56], [0, 0, 1.12], [0, low(-1.25) - high(-1.25), 0], n(330), paint(red.main))
    .quad([1.3, low(1.3), -0.56], [0, 0, 1.12], [0, high(1.3) - low(1.3), 0], n(300), paint(red.main))
    .tube([[-1.25, high(-1.25), -0.56], [-1.3, high(-1.25) + 0.05, 0], [-1.25, high(-1.25), 0.56]], 0.035, n(110), trim)
    .tube([[1.3, high(1.3), -0.56], [1.34, high(1.3), 0], [1.3, high(1.3), 0.56]], 0.035, n(110), trim);

  // Sovg‘a to‘la qop
  shape
    .ellipsoid([-0.86, 0.62, 0], [0.42, 0.52, 0.46], n(620), paint(festive.emerald.main))
    .tube([[-0.98, 1.06, -0.1], [-0.88, 1.1, 0.06], [-0.78, 1.08, -0.08]], 0.05, n(60), trim)
    .cone([-0.88, 1.08, 0], [-0.9, 1.34, 0], 0.17, n(70), paint(festive.emerald.light));
  shape.dot([1.42, 0.52, 0], paint(gold.amber, { size: 12, kind: KIND.lamp })).dot([1.42, 0.52, 0], paint(gold.pale, { size: 3 }));
}

function santa(shape: StarShape, k: number) {
  const n = (count: number) => Math.round(count * k);
  const coat = paint(red.main, { size: 1.05 });
  const fur = paint(white, { size: 1.1 });
  const ring = (cx: number, cy: number, rx: number, rz: number, count: number, thick: number) =>
    shape.tube(
      Array.from({ length: 13 }, (_, i): Point => {
        const a = (i / 12) * Math.PI * 2;
        return [cx + Math.cos(a) * rx, cy, Math.sin(a) * rz];
      }),
      thick,
      n(count),
      fur,
    );

  shape
    .ellipsoid([-0.08, 0.46, 0], [0.4, 0.5, 0.42], n(760), coat)
    .ellipsoid([0, 1.12, 0], [0.2, 0.22, 0.2], n(210), paint(skin))
    .ellipsoid([0.1, 0.94, 0], [0.18, 0.26, 0.2], n(330), fur)
    .tube([[-0.02, 1.26, 0], [-0.14, 1.5, 0], [-0.36, 1.62, 0], [-0.54, 1.5, 0]], (t) => 0.21 * (1 - t) + 0.03, n(300), coat)
    .ellipsoid([-0.57, 1.45, 0], [0.075, 0.075, 0.075], n(70), fur);
  ring(0, 1.26, 0.22, 0.22, 130, 0.045);
  ring(-0.08, 0.34, 0.42, 0.44, 120, 0.03);
  shape.tube([[0.27, 0.86, 0], [0.34, 0.5, 0], [0.32, 0.2, 0]], 0.04, n(90), fur);
  for (const side of [-1, 1]) {
    shape
      .tube([[-0.05, 0.74, side * 0.34], [0.28, 0.5, side * 0.42], [0.62, 0.56, side * 0.26]], 0.105, n(200), coat)
      .ellipsoid([0.7, 0.58, side * 0.24], [0.08, 0.08, 0.08], n(60), fur)
      .dot([0.19, 1.17, side * 0.08], paint(night, { size: 0.9 }));
    const rein = DEER.filter(([, z]) => z * side > 0).map(([x, z]): Point => [x + 0.6, 0.34, z]);
    shape.tube([[0.72, 0.58, side * 0.24], [1.9, 0.12, side * 0.55], ...rein], 0.008, n(260), paint(gold.bright, { size: 0.8 }));
  }
}

export function buildSleigh(light: boolean) {
  const shape = new StarShape(2027);
  const k = light ? 0.8 : 1.5;
  sleighBody(shape, k);
  santa(shape, k);
  DEER.forEach(([x, z], i) => reindeer(shape, x, z, i === 3, k));
  return shape.build(true);
}
