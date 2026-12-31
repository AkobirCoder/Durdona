import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Quaternion, Vector3 } from "three";
import { seededRandom } from "../random";

export type Rgb = readonly [number, number, number];
export type Point = readonly [number, number, number];

/** Zarracha turi: shader har birini boshqacha yoritadi. */
export const KIND = { surface: 0, bulb: 1, twinkle: 2, lamp: 3 } as const;

export const gold = {
  bright: [1, 0.86, 0.5],
  warm: [1, 0.72, 0.32],
  amber: [1, 0.52, 0.17],
  ember: [0.98, 0.36, 0.12],
  champagne: [1, 0.9, 0.7],
  pale: [1, 0.96, 0.86],
  silver: [0.72, 0.82, 1],
} satisfies Record<string, Rgb>;

/** Bayram ranglari. Har birida och, asosiy va to‘q tusi bor: hajm shu farqdan o‘qiladi. */
export const festive = {
  emerald: { light: [0.42, 1, 0.6], main: [0.08, 0.78, 0.38], deep: [0.03, 0.46, 0.27] },
  red: { light: [1, 0.46, 0.42], main: [0.96, 0.1, 0.16], deep: [0.62, 0.04, 0.12] },
  gold: { light: [1, 0.93, 0.62], main: [1, 0.72, 0.2], deep: [0.86, 0.46, 0.08] },
  silver: { light: [1, 1, 1], main: [0.76, 0.85, 0.98], deep: [0.48, 0.58, 0.82] },
  blue: { light: [0.55, 0.8, 1], main: [0.14, 0.42, 1], deep: [0.07, 0.2, 0.74] },
} satisfies Record<string, { light: Rgb; main: Rgb; deep: Rgb }>;

export type Festive = keyof typeof festive;

export interface Paint {
  colour: Rgb;
  size?: number;
  kind?: number;
  /** Yig‘ilish yoki yonish navbati: 0 birinchi, 1 oxirgi. */
  order?: number | ((p: Vector3) => number);
  /** Oyoq harakati: [fazasi, boshi va oxiridagi kuchi]. */
  limb?: readonly [phase: number, from: number, to: number];
}

type Radius = number | ((t: number) => number);

const UP = new Vector3(0, 1, 0);

/** Yulduzchalardan 3D shakl terib beradi: har bir nuqta sirt ustida va o‘z yo‘nalishiga ega. */
export class StarShape {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  private readonly meta: number[] = [];
  private readonly limbs: number[] = [];
  readonly random: () => number;

  constructor(seed: number) {
    this.random = seededRandom(seed);
  }

  get count() {
    return this.positions.length / 3;
  }

  put(p: Vector3, n: Vector3, paint: Paint, along = 0) {
    const { colour, size = 1, kind = KIND.surface, order = 0, limb } = paint;
    const shade = 0.82 + this.random() * 0.3;
    this.positions.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.colours.push(colour[0] * shade, colour[1] * shade, colour[2] * shade);
    this.meta.push(
      this.random(),
      typeof order === "function" ? order(p) : order,
      kind,
      size * (0.65 + this.random() * 0.7),
    );
    this.limbs.push(limb ? limb[0] : 0, limb ? limb[1] + (limb[2] - limb[1]) * along : 0);
    return this;
  }

  dot(at: Point, paint: Paint, normal: Point = [0, 0, 0]) {
    return this.put(new Vector3(...at), new Vector3(...normal), paint);
  }

  ellipsoid(centre: Point, radii: Point, count: number, paint: Paint) {
    const p = new Vector3();
    const n = new Vector3();
    for (let i = 0; i < count; i++) {
      this.direction(n);
      p.set(centre[0] + n.x * radii[0], centre[1] + n.y * radii[1], centre[2] + n.z * radii[2]);
      n.set(n.x / radii[0], n.y / radii[1], n.z / radii[2]).normalize();
      this.put(p, n, paint);
    }
    return this;
  }

  /** Nuqtalardan o‘tuvchi egri nay: oyoq, shox, chana izi va arqonlar shundan. */
  tube(points: readonly Point[], radius: Radius, count: number, paint: Paint) {
    const curve = new CatmullRomCurve3(points.map((q) => new Vector3(...q)));
    const p = new Vector3();
    const n = new Vector3();
    const side = new Vector3();
    const other = new Vector3();
    for (let i = 0; i < count; i++) {
      const t = (i + this.random()) / count;
      curve.getPointAt(Math.min(1, t), p);
      const tangent = curve.getTangentAt(Math.min(1, t));
      side.crossVectors(tangent, Math.abs(tangent.y) > 0.95 ? new Vector3(1, 0, 0) : UP).normalize();
      other.crossVectors(tangent, side);
      const angle = this.random() * Math.PI * 2;
      n.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(other, Math.sin(angle));
      p.addScaledVector(n, typeof radius === "function" ? radius(t) : radius);
      this.put(p, n, paint, t);
    }
    return this;
  }

  /** Quti yuzalari; edges — nuqtalarning qirralarda turadigan ulushi. */
  box(centre: Point, size: Point, count: number, paint: Paint, edges = 0.25) {
    const [sx, sy, sz] = size;
    const areas = [sy * sz, sx * sz, sx * sy];
    const total = areas[0] + areas[1] + areas[2];
    const p = new Vector3();
    const n = new Vector3();
    for (let i = 0; i < count; i++) {
      let pick = this.random() * total;
      let axis = 0;
      while (axis < 2 && pick > areas[axis]) pick -= areas[axis++];
      const q = [this.random() - 0.5, this.random() - 0.5, this.random() - 0.5];
      q[axis] = this.random() < 0.5 ? -0.5 : 0.5;
      n.set(0, 0, 0).setComponent(axis, q[axis] * 2);
      if (this.random() < edges) {
        const next = (axis + (this.random() < 0.5 ? 1 : 2)) % 3;
        q[next] = q[next] < 0 ? -0.5 : 0.5;
      }
      p.set(centre[0] + q[0] * sx, centre[1] + q[1] * sy, centre[2] + q[2] * sz);
      this.put(p, n, paint);
    }
    return this;
  }

  /** To‘rtburchak yuza: a — burchak, u va v — tomonlari. */
  quad(a: Point, u: Point, v: Point, count: number, paint: Paint) {
    const ux = new Vector3(...u);
    const vx = new Vector3(...v);
    const n = new Vector3().crossVectors(ux, vx).normalize();
    const p = new Vector3();
    for (let i = 0; i < count; i++) {
      p.set(...a).addScaledVector(ux, this.random()).addScaledVector(vx, this.random());
      this.put(p, n, paint);
    }
    return this;
  }

  cone(base: Point, tip: Point, radius: number, count: number, paint: Paint) {
    const a = new Vector3(...base);
    const axis = new Vector3(...tip).sub(a);
    const height = axis.length();
    const turn = new Quaternion().setFromUnitVectors(UP, axis.clone().normalize());
    const p = new Vector3();
    const n = new Vector3();
    for (let i = 0; i < count; i++) {
      const t = 1 - Math.sqrt(this.random());
      const angle = this.random() * Math.PI * 2;
      p.set(Math.cos(angle) * radius * (1 - t), t * height, Math.sin(angle) * radius * (1 - t));
      n.set(Math.cos(angle) * height, radius, Math.sin(angle) * height).normalize();
      this.put(p.applyQuaternion(turn).add(a), n.applyQuaternion(turn), paint, t);
    }
    return this;
  }

  /** Besh qirrali yulduz (archaning uchi). */
  star(centre: Point, radius: number, count: number, paint: Paint) {
    const p = new Vector3();
    const n = new Vector3();
    for (let i = 0; i < count; i++) {
      const angle = this.random() * Math.PI * 2;
      const sector = Math.PI / 5;
      const local = Math.abs((((angle + sector) % (2 * sector)) + 2 * sector) % (2 * sector) - sector) / sector;
      const edge = radius * 0.42 / (0.42 * (1 - local) + local);
      const r = Math.sqrt(this.random()) * edge;
      const depth = (1 - r / edge) * radius * 0.2 * (this.random() < 0.5 ? -1 : 1);
      p.set(centre[0] + Math.sin(angle) * r, centre[1] + Math.cos(angle) * r, centre[2] + depth);
      this.put(p, n, paint);
    }
    return this;
  }

  direction(target: Vector3) {
    const y = this.random() * 2 - 1;
    const angle = this.random() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y);
    return target.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
  }

  /**
   * solid — sirt zarralari alohida guruhga ajraladi: ular chuqurlikka yoziladi va orqasini to‘sadi,
   * chiroq va shu’lalar esa ularning ustiga nur bo‘lib qo‘shiladi.
   */
  build(solid = false) {
    const geometry = new BufferGeometry();
    const total = this.count;
    const surface: number[] = [];
    const glow: number[] = [];
    for (let i = 0; i < total; i++) {
      (this.meta[i * 4 + 2] === KIND.surface ? surface : glow).push(i);
    }
    const sorted = solid ? surface.concat(glow) : null;
    const set = (name: string, values: number[], size: number) => {
      const out = new Float32Array(values.length);
      if (sorted) {
        sorted.forEach((from, to) => {
          for (let k = 0; k < size; k++) out[to * size + k] = values[from * size + k];
        });
      } else out.set(values);
      geometry.setAttribute(name, new BufferAttribute(out, size));
    };
    set("position", this.positions, 3);
    set("normal", this.normals, 3);
    set("aColour", this.colours, 3);
    set("aMeta", this.meta, 4);
    set("aLimb", this.limbs, 2);
    if (solid) {
      geometry.addGroup(0, surface.length, 0);
      geometry.addGroup(surface.length, glow.length, 1);
    }
    return geometry;
  }
}
