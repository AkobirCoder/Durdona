import { Vector3 } from "three";
import { festive, gold, KIND, StarShape, type Point, type Rgb } from "./builder";

/** Archa: asosi (0,0,0) da, uchi TREE_HEIGHT balandlikda. */
export const TREE_HEIGHT = 5;
const FOOT = 0.5;
const REACH = 1.95;

/** Berilgan balandlikdagi shox uzunligi. */
export function treeRadius(y: number) {
  const t = Math.min(1, Math.max(0, (y - FOOT) / (TREE_HEIGHT - FOOT)));
  return REACH * Math.pow(1 - t, 0.92) + 0.04;
}

/** Yig‘ilish ham, chiroqlar ham pastdan tepaga boradi, yulduz eng oxirida. */
const climb = (p: Vector3) => Math.min(0.9, Math.max(0, (p.y - 0.2) / TREE_HEIGHT) * 0.9);

const { emerald } = festive;
const SNOW: Rgb = [0.86, 0.95, 1];
const BARK: Rgb = [0.5, 0.27, 0.12];

interface TreeOptions {
  seed?: number;
  /** Zarralar ulushi: yon va uzoqdagi archalarga kamroq yetadi. */
  density?: number;
}

/**
 * Haqiqiy shoxlardan terilgan archa: har bir shox tanadan chiqib, uchi pastga egiladi,
 * ignalari yelpig‘ich bo‘lib yoyiladi. Shoxlar orasidagi bo‘shliqdan orqadagisi ko‘rinadi.
 */
export function buildTree(light: boolean, { seed = 1225, density = 1 }: TreeOptions = {}) {
  const shape = new StarShape(seed);
  const { random } = shape;
  const n = (count: number) => Math.round(count * density * (light ? 0.55 : 1));
  const p = new Vector3();
  const normal = new Vector3();

  const whorls = 15;
  for (let w = 0; w < whorls; w++) {
    const y = FOOT + (w / whorls) * (TREE_HEIGHT - FOOT - 0.1);
    const reach = treeRadius(y);
    const branches = Math.round(6 + reach * 3.4);
    for (let b = 0; b < branches; b++) {
      const angle = ((b + (w % 2) * 0.5 + (random() - 0.5) * 0.45) / branches) * Math.PI * 2;
      const length = reach * (0.8 + random() * 0.26);
      const lift = y + (random() - 0.5) * 0.12;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const needles = n(26 + 118 * length);
      for (let i = 0; i < needles; i++) {
        const s = Math.pow(random(), 0.62);
        const off = (random() + random() - 1) * (0.1 + length * 0.34 * Math.sin(Math.PI * Math.min(1, s * 0.82 + 0.1)));
        const r = s * length;
        const top = random();
        // Shox avval biroz ko‘tariladi, so‘ng o‘z og‘irligidan egiladi
        const height = lift + 0.16 * r - 0.3 * s * s * length - Math.abs(off) * 0.32 + (top - 0.62) * 0.13;
        p.set(cos * r - sin * off, height, sin * r + cos * off);
        normal.set(cos * 0.6 - sin * off, 0.25 + top * 0.8, sin * 0.6 + cos * off).normalize();
        const pick = random();
        const colour =
          s > 0.62 && top > 0.86 ? SNOW
          : s > 0.8 ? (pick < 0.7 ? emerald.light : emerald.main)
          : s > 0.4 ? (pick < 0.75 ? emerald.main : emerald.light)
          : pick < 0.6 ? emerald.deep : emerald.main;
        shape.put(p, normal, { colour, size: s > 0.8 ? 0.92 : 1.12, order: climb });
      }
      // Shox uchidagi mayda uchqun
      if (random() < 0.5 * density) {
        shape.dot([cos * length, lift - 0.14 * length, sin * length], {
          colour: random() < 0.6 ? gold.bright : SNOW,
          size: 1.5,
          kind: KIND.twinkle,
          order: climb,
        }, [cos, 0.4, sin]);
      }
    }
  }
  shape.tube([[0, -0.1, 0], [0, 0.4, 0], [0, 1, 0]], (t) => 0.2 - t * 0.07, n(420), { colour: BARK, order: climb });

  // Uchidagi ignalar yulduzgacha yetadi: yulduz havoda osilib qolmaydi.
  for (let i = 0; i < n(620); i++) {
    const y = 4.4 + Math.pow(random(), 1.3) * 0.75;
    const a = random() * Math.PI * 2;
    const r = ((5.15 - y) * 0.42 + 0.03) * Math.sqrt(random());
    p.set(Math.cos(a) * r, y - r * 0.35, Math.sin(a) * r);
    normal.set(Math.cos(a), 0.5, Math.sin(a)).normalize();
    shape.put(p, normal, { colour: random() < 0.6 ? emerald.light : emerald.main, order: climb });
  }

  // Marjon chiroqlari: asosan oltin, orada qizil, ko‘k va kumush
  const bulbs = n(300);
  const hues: Rgb[] = [gold.warm, gold.bright, festive.red.light, gold.warm, gold.pale, festive.blue.light, gold.bright];
  for (let i = 0; i < bulbs; i++) {
    const t = i / bulbs;
    const y = 0.5 + t * 4.1;
    const a = Math.pow(t, 0.8) * Math.PI * 2 * 7 + seed;
    const r = treeRadius(y) * 1.0 + 0.04;
    const at: Point = [Math.cos(a) * r, y - 0.18 * Math.min(1, r) - 0.05 * Math.abs(Math.sin(i * 0.35)), Math.sin(a) * r];
    const out: Point = [Math.cos(a), 0.2, Math.sin(a)];
    const colour = hues[i % hues.length];
    shape.dot(at, { colour, size: i % 4 === 0 ? 3.4 : 2, kind: KIND.bulb, order: climb }, out);
    if (i % 12 === 0) shape.dot(at, { colour, size: 11, kind: KIND.lamp, order: climb }, out);
  }

  // O‘yinchoqlar: zich terilgan oltin, kumush, qizil va ko‘k sharlar
  const toys = [festive.gold, festive.red, festive.silver, festive.gold, festive.blue];
  const balls = Math.round(46 * (0.45 + density * 0.55));
  for (let i = 0; i < balls; i++) {
    const t = Math.pow((i + 0.5) / balls, 1.2) * 0.86;
    const y = 0.6 + t * (TREE_HEIGHT - FOOT);
    const a = i * 2.39996 + seed * 0.37;
    const r = treeRadius(y) * 0.99;
    const size = 0.145 - t * 0.06;
    const centre: Point = [Math.cos(a) * r, y - 0.2 - 0.1 * r, Math.sin(a) * r];
    const toy = toys[i % toys.length];
    shape.ellipsoid(centre, [size, size, size], n(130), { colour: toy.main, size: 0.85, order: climb });
    shape.dot([centre[0] + Math.cos(a) * size, centre[1] + size * 0.5, centre[2] + Math.sin(a) * size], {
      colour: toy.light,
      size: 3.4,
      kind: KIND.twinkle,
      order: climb,
    }, [Math.cos(a), 0.3, Math.sin(a)]);
  }

  // Archa ichidan taralgan nur: shoxlar orasi qora ko‘rinmaydi
  for (let i = 0; i < 7; i++) {
    const y = 0.8 + i * 0.6;
    const a = i * 2.4;
    const r = treeRadius(y) * 0.45;
    shape.dot([Math.cos(a) * r, y, Math.sin(a) * r], {
      colour: i % 2 ? emerald.main : gold.warm,
      size: 16 + r * 14,
      kind: KIND.lamp,
      order: climb,
    });
  }

  const top: Point = [0, TREE_HEIGHT + 0.24, 0];
  shape
    .star(top, 0.46, n(900), { colour: gold.bright, size: 1.15, order: 0.92 })
    .star(top, 0.44, n(160), { colour: gold.pale, size: 1.5, kind: KIND.bulb, order: 0.92 })
    .dot(top, { colour: gold.warm, size: 40, kind: KIND.lamp, order: 0.92 })
    .dot(top, { colour: gold.pale, size: 14, kind: KIND.lamp, order: 0.92 });
  return shape.build(true);
}

/** O‘rmondagi kichik archa: qor bosgan zumrad etaklar. Mavjud shaklga qo‘shiladi. */
export function addFir(shape: StarShape, [x, y, z]: Point, height: number, count: number, size = 1) {
  const { random } = shape;
  const p = new Vector3();
  const normal = new Vector3();
  const skirts = 5;
  for (let i = 0; i < count; i++) {
    const tier = Math.floor(Math.pow(random(), 1.5) * skirts);
    const s = 1 - Math.sqrt(random());
    const width = height * 0.3 * (1 - tier / (skirts + 0.4));
    const a = random() * Math.PI * 2;
    const jag = 0.84 + 0.16 * Math.cos(a * 7 + tier * 2);
    const r = width * (1 - s) * jag;
    p.set(x + Math.cos(a) * r, y + height * (0.1 + tier * 0.165 + s * 0.24), z + Math.sin(a) * r);
    normal.set(Math.cos(a), 0.7, Math.sin(a)).normalize();
    const pick = random();
    const colour = s < 0.3 && pick < 0.3 ? SNOW : s < 0.35 ? emerald.light : pick < 0.6 ? emerald.main : emerald.deep;
    shape.put(p, normal, { colour, size });
  }
}

/** Archa atrofida suzib yuradigan oltin uchqunlar. */
export function buildFireflies(light: boolean) {
  const shape = new StarShape(612);
  const p = shape.random;
  const count = light ? 90 : 170;
  for (let i = 0; i < count; i++) {
    const y = 0.3 + p() * 5.2;
    const angle = p() * Math.PI * 2;
    const radius = treeRadius(y) + 0.3 + p() * 1.2;
    shape.dot([Math.cos(angle) * radius, y, Math.sin(angle) * radius], {
      colour: p() < 0.3 ? gold.pale : gold.bright,
      size: 1.6 + p() * 2.4,
      kind: KIND.twinkle,
    });
  }
  return shape.build();
}
