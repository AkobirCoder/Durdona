import { festive, gold, KIND, StarShape, type Festive, type Point } from "./builder";

export interface Gift {
  /** Archaga nisbatan o‘rni. */
  at: Point;
  size: Point;
  turn: number;
  colour: Festive;
  ribbon: Festive;
}

/** Archa tagidagi sovg‘alar. Tartibi config/durdona.ts dagi tilaklar bilan bir xil. */
export const GIFTS: readonly Gift[] = [
  { at: [-1.55, 0, 2.0], size: [1.05, 0.82, 0.95], turn: 0.42, colour: "red", ribbon: "gold" },
  { at: [-0.35, 0, 2.7], size: [0.72, 0.56, 0.72], turn: -0.35, colour: "gold", ribbon: "red" },
  { at: [1.15, 0, 2.15], size: [0.86, 1.08, 0.82], turn: -0.5, colour: "emerald", ribbon: "gold" },
  { at: [2.25, 0, 1.55], size: [0.8, 0.6, 0.74], turn: 0.38, colour: "silver", ribbon: "blue" },
  { at: [-2.6, 0, 1.3], size: [0.72, 0.92, 0.7], turn: 0.55, colour: "blue", ribbon: "silver" },
];

const LID = 0.2;

/**
 * Bitta sovg‘a ikki qismdan: quti (yerdan) va qopqoq. Qopqoqning sanoq boshi orqa qirrasida,
 * shu sabab u o‘sha yerdan burilib ochiladi.
 */
export function buildGift({ size: [w, h, d], colour, ribbon }: Gift, seed: number, light: boolean) {
  const n = (count: number) => Math.round(count * (light ? 0.6 : 1) * (0.5 + w * h));
  const paper = festive[colour];
  const tie = festive[ribbon];
  const lid = h * LID;
  const wall = h - lid;
  const ribbonPaint = { colour: tie.main, size: 1.05, order: 0.7 };
  const edgePaint = { colour: paper.light, size: 1.1, order: (p: { y: number }) => 0.1 + 0.4 * Math.max(0, p.y / h) };

  const body = new StarShape(seed);
  const band = w * 0.17;
  body.box([0, wall / 2, 0], [w, wall, d], n(4600), { colour: paper.main, size: 1.1, order: (p) => (p.y / h) * 0.5 }, 0.08);
  // Yon tomoni to‘qroq qatlam: old va yon yuzalar bir-biridan ajraladi
  for (const x of [-1, 1]) {
    body.quad([(x * w) / 2 + x * 0.004, 0, -d / 2], [0, 0, d], [0, wall, 0], n(620), { colour: paper.deep, size: 1.1, order: 0.3 });
    body.box([x * (w / 2 + 0.008), wall / 2, 0], [0.016, wall, band], n(300), ribbonPaint, 0.2);
  }
  for (const z of [-1, 1]) {
    body.box([0, wall / 2, z * (d / 2 + 0.008)], [band, wall, 0.016], n(300), ribbonPaint, 0.2);
  }
  // Ichki chuqurlik: qopqoq ochilganda oltin tub ko‘rinadi
  body.quad([-w * 0.46, h * 0.22, -d * 0.46], [0, 0, d * 0.92], [w * 0.92, 0, 0], n(420), { colour: gold.warm, size: 1.1, order: 0.2 });
  for (const [x, z, u, v] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
    const at = (sx: number, y: number, sz: number): Point => [(sx * w) / 2, y, (sz * d) / 2];
    body
      .tube([at(x, 0, z), at(x, wall, z)], 0.012, n(110), edgePaint)
      .tube([at(x, 0.012, z), at(u, 0.012, v)], 0.012, n(110), edgePaint)
      .tube([at(x, wall, z), at(u, wall, v)], 0.012, n(110), edgePaint);
  }
  for (let i = 0; i < 9; i++) {
    const { random } = body;
    const side = i % 3;
    const u = random() - 0.5;
    const y = 0.08 + random() * wall * 0.8;
    const at: Point = side === 0 ? [u * w * 0.9, y, d / 2 + 0.02] : side === 1 ? [w / 2 + 0.02, y, u * d * 0.9] : [-w / 2 - 0.02, y, u * d * 0.9];
    body.dot(at, { colour: paper.light, size: 2.6, kind: KIND.twinkle, order: 0.5 });
  }
  // Tagidagi qorga tushgan rangli nur
  body
    .dot([0, 0.06, d * 0.55], { colour: paper.main, size: 30 * w, kind: KIND.lamp, order: 0.4 })
    .dot([0, h * 0.5, 0], { colour: paper.main, size: 26 * w, kind: KIND.lamp, order: 0.4 });

  const cover = new StarShape(seed + 50);
  const cw = w * 1.09;
  const cd = d * 1.09;
  const back = d * 0.545;
  const lidPaint = { colour: paper.main, size: 1.1, order: 0.52 };
  const lidEdge = { colour: paper.light, size: 1.15, order: 0.55 };
  cover
    .box([0, lid / 2, back], [cw, lid, cd], n(2500), lidPaint, 0.06)
    .quad([-cw / 2, lid + 0.004, back - cd / 2], [0, 0, cd], [cw, 0, 0], n(420), { colour: paper.light, size: 0.95, order: 0.52 })
    .box([0, lid / 2 + 0.004, back], [cw + 0.02, lid + 0.02, band], n(560), { ...ribbonPaint, order: 0.78 }, 0.15)
    .box([0, lid / 2 + 0.004, back], [band, lid + 0.02, cd + 0.02], n(560), { ...ribbonPaint, order: 0.78 }, 0.15);
  for (const [x, z, u, v] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
    const at = (sx: number, y: number, sz: number): Point => [(sx * cw) / 2, y, back + (sz * cd) / 2];
    cover
      .tube([at(x, lid, z), at(u, lid, v)], 0.012, n(130), lidEdge)
      .tube([at(x, 0, z), at(u, 0, v)], 0.012, n(110), lidEdge)
      .tube([at(x, 0, z), at(x, lid, z)], 0.012, n(40), lidEdge);
  }
  // Bant: to‘rt halqa, ikki uchi va tuguni
  const scale = Math.min(w, d);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.75;
    const out = (r: number, y: number, turn = 0): Point => [
      Math.cos(a + turn) * r * scale,
      lid + y * scale,
      back + Math.sin(a + turn) * r * scale,
    ];
    cover.tube(
      [out(0.02, 0.05), out(0.2, 0.32, -0.32), out(0.42, 0.3), out(0.26, 0.08, 0.32), out(0.02, 0.05)],
      (t) => scale * (0.035 + 0.035 * Math.sin(Math.PI * t)),
      n(420),
      { colour: i % 2 ? tie.main : tie.light, size: 1, order: 0.92 },
    );
  }
  cover
    .ellipsoid([0, lid + 0.08 * scale, back], [0.085 * scale, 0.075 * scale, 0.085 * scale], n(220), { colour: tie.light, size: 1, order: 0.96 })
    .dot([0, lid + 0.2 * scale, back], { colour: tie.light, size: 5, kind: KIND.twinkle, order: 0.98 })
    .dot([0, lid + 0.2 * scale, back], { colour: tie.main, size: 13 * scale, kind: KIND.lamp, order: 0.98 });
  return { body: body.build(true), lid: cover.build(true), hinge: [0, wall, -back] as Point };
}

/** Archa yonida uchib turgan muhrli maktub: tanasi va tepasidan ochiladigan qopqog‘i. */
export function buildEnvelope(light: boolean) {
  const n = (count: number) => Math.round(count * (light ? 0.6 : 1));
  const edge = { colour: gold.warm, size: 1 };
  const body = new StarShape(77)
    .box([0, 0, 0], [1.2, 0.76, 0.07], n(3600), { colour: gold.champagne, size: 0.9 }, 0.1)
    .tube([[-0.6, -0.38, 0.045], [0, 0.03, 0.045], [0.6, -0.38, 0.045]], 0.01, n(260), edge)
    .tube([[-0.6, -0.38, 0.04], [0.6, -0.38, 0.04]], 0.012, n(180), edge)
    .tube([[-0.6, -0.38, 0.04], [-0.6, 0.38, 0.04]], 0.012, n(120), edge)
    .tube([[0.6, -0.38, 0.04], [0.6, 0.38, 0.04]], 0.012, n(120), edge)
    .dot([0, 0, 0], { colour: gold.warm, size: 34, kind: KIND.lamp });

  // Qopqoqning sanoq boshi tepa qirrasida
  const flap = new StarShape(78);
  const p = flap.random;
  const count = n(1100);
  for (let i = 0; i < count; i++) {
    const t = 1 - Math.sqrt(p());
    flap.dot([(p() - 0.5) * 1.2 * (1 - t), -0.44 * t, 0.05], { colour: gold.bright, size: 0.9 }, [0, 0.2, 1]);
  }
  flap
    .tube([[-0.6, 0, 0.055], [-0.3, -0.22, 0.055], [0, -0.44, 0.055]], 0.012, n(180), edge)
    .tube([[0.6, 0, 0.055], [0.3, -0.22, 0.055], [0, -0.44, 0.055]], 0.012, n(180), edge)
    .ellipsoid([0, -0.42, 0.08], [0.13, 0.13, 0.045], n(420), { colour: festive.red.main, size: 0.95 })
    .ellipsoid([0, -0.42, 0.11], [0.07, 0.07, 0.03], n(160), { colour: festive.gold.main, size: 0.9 })
    .dot([0.03, -0.39, 0.16], { colour: gold.pale, size: 3.6, kind: KIND.twinkle })
    .dot([0, -0.42, 0.14], { colour: festive.red.light, size: 11, kind: KIND.lamp });
  return { body: body.build(true), flap: flap.build(true) };
}

/** Konvertdan ko‘tariladigan maktub varag‘i: och tusli qog‘oz va oltin satrlar. */
export function buildPaper(light: boolean) {
  const n = (count: number) => Math.round(count * (light ? 0.6 : 1));
  const shape = new StarShape(79);
  shape.box([0, 0, 0], [1.05, 0.66, 0.012], n(2600), { colour: [1, 0.96, 0.86], size: 0.9 }, 0.12);
  const ink = { colour: gold.warm, size: 0.6 };
  for (let row = 0; row < 5; row++) {
    const y = 0.2 - row * 0.1;
    const half = row === 0 ? 0.2 : row === 4 ? 0.26 : 0.4;
    shape.tube([[-half, y, 0.018], [half, y, 0.018]], 0.007, n(row === 0 ? 70 : 120), ink);
  }
  return shape.build(true);
}
