import { Vector3 } from "three";
import { gold, KIND, StarShape, type Point } from "./builder";

/** Archa: asosi (0,0,0) da, uchi TREE_HEIGHT balandlikda. */
export const TREE_HEIGHT = 5;
const FOOT = 0.55;

/** Ustma-ust kiyilgan shox etaklari: har biri pastga qarab yoyiladi. */
export const TIERS = Array.from({ length: 6 }, (_, i) => ({
  base: FOOT + i * 0.68,
  height: 1.25 - i * 0.03,
  radius: 1.75 * (1 - i / 6.6),
}));

/** Berilgan balandlikdagi eng tashqi shox uzunligi. */
export function treeRadius(y: number) {
  let widest = 0.03;
  for (const { base, height, radius } of TIERS) {
    const s = (y - base) / height;
    if (s >= 0 && s <= 1) widest = Math.max(widest, radius * (1 - s));
  }
  return widest;
}

/** Chiroqlar pastdan tepaga qarab ketma-ket yonadi, yulduz eng oxirida. */
const climb = (p: Vector3) => Math.min(0.9, Math.max(0, (p.y - 0.2) / TREE_HEIGHT) * 0.9);

export function buildTree(light: boolean) {
  const shape = new StarShape(1225);
  const k = light ? 0.55 : 1;
  const n = (count: number) => Math.round(count * k);
  const { random } = shape;
  const p = new Vector3();
  const normal = new Vector3();

  // Ignabarglar: har etak alohida shoxlarga bo‘linadi, uchlari yorug‘, ichi to‘q
  const weight = TIERS.reduce((sum, { radius }) => sum + radius * radius, 0);
  TIERS.forEach(({ base, height, radius }, tier) => {
    const branches = Math.round(9 + radius * 6);
    const needles = n((15000 * radius * radius) / weight);
    for (let i = 0; i < needles; i++) {
      const s = random() < 0.25 ? random() * 0.14 : 1 - Math.sqrt(random());
      const off = random() - 0.5;
      const middle = 1 - Math.abs(off) * 2;
      const a = ((Math.floor(random() * branches) + 0.5 + off + tier * 0.5) / branches) * Math.PI * 2;
      const r = radius * (1 - s) * (0.84 + 0.16 * middle);
      p.set(Math.cos(a) * r, base + s * height - 0.12 * middle * (1 - s), Math.sin(a) * r);
      normal.set(Math.cos(a), 0.55, Math.sin(a)).normalize();
      const pick = random();
      const tip = s < 0.2;
      shape.put(p, normal, {
        colour: tip ? (pick < 0.7 ? gold.bright : gold.pale) : s < 0.5 ? (pick < 0.7 ? gold.warm : gold.bright) : gold.warm,
        size: tip ? 1.15 : 0.95,
        order: climb,
        kind: pick > 0.97 ? KIND.twinkle : KIND.surface,
      });
    }
  });
  shape.tube([[0, -0.1, 0], [0, 0.3, 0], [0, 0.75, 0]], 0.17, n(200), { colour: gold.amber, order: climb });

  // Chiroqli marjon: archani aylanib chiqadi
  const beads = n(420);
  for (let i = 0; i < beads; i++) {
    const t = i / beads;
    const y = 0.62 + t * 4;
    const a = Math.pow(t, 0.8) * Math.PI * 2 * 7;
    const r = treeRadius(y) * 1.04 + 0.03;
    const at: Point = [Math.cos(a) * r, y - 0.07 * Math.abs(Math.sin(i * 0.35)) - 0.12, Math.sin(a) * r];
    const out: Point = [Math.cos(a), 0.2, Math.sin(a)];
    shape.dot(at, { colour: gold.pale, size: i % 5 === 0 ? 3.4 : 1.7, kind: KIND.bulb, order: climb }, out);
    if (i % 10 === 0) shape.dot(at, { colour: gold.amber, size: 9, kind: KIND.lamp, order: climb }, out);
  }

  // O‘yinchoq sharlar: chaqnab turadigan nuqtasi oy va chiroqni aks ettiradi
  const balls = 44;
  for (let i = 0; i < balls; i++) {
    const t = Math.pow((i + 0.5) / balls, 1.25) * 0.86;
    const y = 0.62 + t * (TREE_HEIGHT - FOOT);
    const a = i * 2.39996;
    const r = treeRadius(y) * 1.02;
    const size = 0.135 - t * 0.06;
    const centre: Point = [Math.cos(a) * r, y - 0.2, Math.sin(a) * r];
    const colour = [gold.ember, gold.champagne, gold.silver, gold.amber][i % 4];
    shape.ellipsoid(centre, [size, size, size], n(66), { colour, size: 0.95, order: climb });
    shape.dot([centre[0] + Math.cos(a) * size, centre[1] + size * 0.5, centre[2] + Math.sin(a) * size], {
      colour: gold.pale,
      size: 3.6,
      kind: KIND.twinkle,
      order: climb,
    }, [Math.cos(a), 0.3, Math.sin(a)]);
  }

  const top: Point = [0, TREE_HEIGHT + 0.22, 0];
  shape
    .star(top, 0.42, n(620), { colour: gold.pale, size: 1.1, kind: KIND.bulb, order: 0.92 })
    .dot(top, { colour: gold.warm, size: 42, kind: KIND.lamp, order: 0.92 })
    .dot(top, { colour: gold.pale, size: 13, kind: KIND.lamp, order: 0.92 });
  return shape.build();
}
